import { describe, expect, it } from 'vitest'
import { OVERVIEW_NOTE_MAX, OVERVIEW_NOTE_OVERHEAD, OVERVIEW_SUMMARY_BUDGET, OVERVIEW_SUMMARY_MAX_NOTES, overviewBudgetFor, overviewExcerptSpan, overviewPlan, readOverviewHits } from './overviewHits'
import { sha256Hex } from './vaultStore'
import type { VaultTimeOverview } from '../../shared/rag/timeOverview'

describe('overviewPlan / overviewBudgetFor (agy F38)', () => {
  it('verteilt das Budget in festen Grenzen und rechnet die Quellenköpfe mit', () => {
    expect(overviewPlan(1)).toEqual({ count: 1, cap: OVERVIEW_NOTE_MAX })
    expect(overviewPlan(19)).toEqual({ count: 19, cap: 1123 })
    expect(overviewPlan(200)).toEqual({ count: 44, cap: 405 })
    expect(overviewPlan(0)).toEqual({ count: 0, cap: 0 })
  })

  it('der ganze Prompt bleibt im Budget', () => {
    for (const n of [1, 19, 44, 71, 200]) {
      const { count, cap } = overviewPlan(n)
      expect(count * (cap + OVERVIEW_NOTE_OVERHEAD)).toBeLessThanOrEqual(OVERVIEW_SUMMARY_BUDGET)
    }
  })

  it('ein 8k-Modell bekommt weniger, ein großes oder unbekanntes das volle Budget', () => {
    expect(overviewBudgetFor(8192, 3, 1536)).toBe(15468)
    expect(overviewBudgetFor(32768, 3, 1536)).toBe(OVERVIEW_SUMMARY_BUDGET)
    expect(overviewBudgetFor(null, 3, 1536)).toBe(OVERVIEW_SUMMARY_BUDGET)
    expect(overviewBudgetFor(2048, 3, 1536)).toBe(0)
    expect(overviewPlan(71, 15468)).toEqual({ count: 28, cap: 412 })
    expect(overviewPlan(5, 0)).toEqual({ count: 0, cap: 0 })
  })
})

describe('overviewExcerptSpan', () => {
  it('überspringt Frontmatter und Leerraum; der Auszug ist ein Schnitt der Datei', () => {
    const c = '---\ntitle: X\n---\n\n# Sitzung\nErster Punkt.\n'
    const span = overviewExcerptSpan(c, 100)!
    expect(c.slice(span.start, span.end)).toBe('# Sitzung\nErster Punkt.')
  })

  it('kürzt an einem Zeilenende, wenn dabei genug bleibt', () => {
    const c = `${'a'.repeat(30)}\n${'b'.repeat(30)}\n${'c'.repeat(30)}`
    const span = overviewExcerptSpan(c, 70)!
    expect(c.slice(span.start, span.end)).toBe(`${'a'.repeat(30)}\n${'b'.repeat(30)}`)
  })

  it('kürzt hart, wenn die Notiz eine einzige lange Zeile ist', () => {
    const span = overviewExcerptSpan('x'.repeat(500), 100)!
    expect(span).toEqual({ start: 0, end: 100 })
  })

  it('schneidet nicht mitten in einem Emoji', () => {
    const c = `${'a'.repeat(399)}\u{1F525}${'b'.repeat(50)}`
    const span = overviewExcerptSpan(c, 400)!
    expect(c.slice(span.start, span.end)).toBe('a'.repeat(399))
  })

  it('nur Frontmatter oder leer: kein Auszug', () => {
    expect(overviewExcerptSpan('---\ntitle: X\n---\n', 100)).toBeNull()
    expect(overviewExcerptSpan('  \n\n', 100)).toBeNull()
  })
})

describe('readOverviewHits', () => {
  const note = (path: string, at: number) => ({ path, reason: 'edited' as const, at })
  const overview = (paths: string[]): VaultTimeOverview => ({ days: [{ day: 0, notes: paths.map((p, i) => note(p, 1000 - i)) }], total: paths.length, cut: 0 })
  const files: Record<string, string> = { 'A.md': '---\ntitle: A\n---\nInhalt A', 'Leer.md': '---\ntitle: L\n---\n' }
  const deps = {
    readCanonical: async (_v: string, rel: string) => {
      if (!(rel in files)) throw new Error('ENOENT')
      return { canonical: files[rel], sourceHash: sha256Hex(files[rel]), mtime: 0, size: files[rel].length }
    }
  }

  it('je Notiz eine Quelle mit Spanne und Prüfsummen; leere und fehlende fallen heraus', async () => {
    const r = await readOverviewHits('/v', overview(['A.md', 'Leer.md', 'Weg.md']), deps)
    expect(r).toMatchObject({ read: 1, total: 3 })
    const h = r.hits[0]
    expect(h).toMatchObject({ fileRel: 'A.md', text: 'Inhalt A', startLine: 4, sourceHash: sha256Hex(files['A.md']), chunkHash: sha256Hex('Inhalt A'), dateSource: 'mtime' })
    expect(files['A.md'].slice(h.sourceStart, h.sourceEnd)).toBe(h.text)
  })

  it('liest höchstens so viele der jüngsten Notizen, wie ins Budget passen', async () => {
    const many = Array.from({ length: OVERVIEW_SUMMARY_MAX_NOTES + 5 }, (_, i) => `N${i}.md`)
    const seen: string[] = []
    const r = await readOverviewHits('/v', overview(many), { readCanonical: async (_v, rel) => { seen.push(rel); return { canonical: 'Text', sourceHash: 'h', mtime: 0, size: 4 } } })
    expect(seen).toHaveLength(44)
    expect(seen[0]).toBe('N0.md')
    expect(r).toMatchObject({ read: 44, total: OVERVIEW_SUMMARY_MAX_NOTES + 5 })
  })

  it('eine gespeicherte Chat-Antwort wird nie zur Quelle', async () => {
    const r = await readOverviewHits('/v', overview(['KI.md', 'A.md']), { readCanonical: async (v, rel) => rel === 'KI.md' ? { canonical: '---\nki-typ: vault-chat-antwort\n---\nAlte Antwort', sourceHash: 'k', mtime: 0, size: 1 } : deps.readCanonical(v, rel) })
    expect(r.hits.map((h) => h.fileRel)).toEqual(['A.md'])
  })

  it('ein eigenes Notizdatum bleibt als Zeitbeleg erkennbar', async () => {
    const o: VaultTimeOverview = { days: [{ day: 0, notes: [{ path: 'A.md', reason: 'note-date', at: 5 }] }], total: 1, cut: 0 }
    const r = await readOverviewHits('/v', o, deps)
    expect(r.hits[0]).toMatchObject({ dateSource: 'frontmatter', dateValue: 5 })
  })
})
