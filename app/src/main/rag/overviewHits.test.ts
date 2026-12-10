import { describe, expect, it } from 'vitest'
import { OVERVIEW_NOTE_MAX, OVERVIEW_NOTE_MIN, OVERVIEW_SUMMARY_MAX_NOTES, overviewExcerptSpan, overviewNoteCap, readOverviewHits } from './overviewHits'
import { sha256Hex } from './vaultStore'
import type { VaultTimeOverview } from '../../shared/rag/timeOverview'

describe('overviewNoteCap', () => {
  it('verteilt das Budget in festen Grenzen', () => {
    expect(overviewNoteCap(1)).toBe(OVERVIEW_NOTE_MAX)
    expect(overviewNoteCap(19)).toBe(1263)
    expect(overviewNoteCap(60)).toBe(OVERVIEW_NOTE_MIN)
    expect(overviewNoteCap(0)).toBe(OVERVIEW_NOTE_MAX)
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

  it('liest höchstens die jüngsten Notizen bis zur Obergrenze', async () => {
    const many = Array.from({ length: OVERVIEW_SUMMARY_MAX_NOTES + 5 }, (_, i) => `N${i}.md`)
    const seen: string[] = []
    const r = await readOverviewHits('/v', overview(many), { readCanonical: async (_v, rel) => { seen.push(rel); return { canonical: 'Text', sourceHash: 'h', mtime: 0, size: 4 } } })
    expect(seen).toHaveLength(OVERVIEW_SUMMARY_MAX_NOTES)
    expect(r).toMatchObject({ read: OVERVIEW_SUMMARY_MAX_NOTES, total: OVERVIEW_SUMMARY_MAX_NOTES + 5 })
  })

  it('ein eigenes Notizdatum bleibt als Zeitbeleg erkennbar', async () => {
    const o: VaultTimeOverview = { days: [{ day: 0, notes: [{ path: 'A.md', reason: 'note-date', at: 5 }] }], total: 1, cut: 0 }
    const r = await readOverviewHits('/v', o, deps)
    expect(r.hits[0]).toMatchObject({ dateSource: 'frontmatter', dateValue: 5 })
  })
})
