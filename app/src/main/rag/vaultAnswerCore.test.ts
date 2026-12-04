import { describe, it, expect } from 'vitest'
import { answerFromVault, normalizeVaultAnswer, VAULT_QUESTION_MAX, type VaultAnswerDeps } from './vaultAnswerCore'
import type { VaultHit, VaultQueryResult } from './vaultRetrieve'

// Kern der Vault-Antwort (Stufe 0 aus petrol-chat-vault-wissen.md): dieselbe Abfolge für den
// Notiz-Chat (Modus „Vault“) und den Petrol-Chat.

const hit = (text: string, n = 0): VaultHit => ({
  fileRel: `Ordner/Notiz${n}.md`, chunkIndex: 0, heading: 'Abschnitt', text, score: 0.8,
  sourceStart: 0, sourceEnd: text.length, startLine: 1, sourceHash: 'a'.repeat(64), chunkHash: 'b'.repeat(64),
  fresh: 'fresh', kind: null, dateValue: null
} as VaultHit)

const result = (over: Partial<VaultQueryResult & { excludeMismatch: boolean }> = {}): VaultQueryResult & { excludeMismatch: boolean } => ({
  hits: [hit('Der Vertrag läuft bis Ende 2027.')], belowFloor: false, noFreshSource: false, bestScore: 0.8,
  candidatesConsidered: 4, staleFiles: [], identity: { model: 'bge-m3', digest: 'd' }, excludeMismatch: false, ...over
})

function deps(over: Partial<VaultAnswerDeps> = {}): VaultAnswerDeps & { completes: number } {
  const d = {
    completes: 0,
    query: async () => result(),
    complete: async () => { d.completes++; return 'Der Vertrag läuft bis Ende 2027 [1].' },
    sanitize: (t: string) => t,
    ...over
  }
  return d as VaultAnswerDeps & { completes: number }
}

const signal = () => new AbortController().signal

describe('answerFromVault', () => {
  it('Antwort mit Satzprüfung gegen genau die Auszüge, die das Modell sah', async () => {
    const out = await answerFromVault('Wie lange läuft der Vertrag?', 'de', signal(), deps())
    expect(out.kind).toBe('answer')
    if (out.kind !== 'answer') return
    expect(out.answer).toBe('Der Vertrag läuft bis Ende 2027 [1].')
    expect(out.report.usedSources).toEqual([1])
    expect(out.hits).toHaveLength(1)
  })

  it('der Modellaufruf bekommt den vollständigen Block: Systemtext mit Auszügen + Frage', async () => {
    let seen: unknown
    await answerFromVault('Frage?', 'de', signal(), deps({ complete: async (m) => { seen = m; return 'ok [1].' } }))
    const m = seen as Array<{ role: string; content: string }>
    expect(m.map(x => x.role)).toEqual(['system', 'user'])
    expect(m[0].content).toContain('Der Vertrag läuft bis Ende 2027.')
    expect(m[0].content).toContain('BEGIN_UNTRUSTED_CONTEXT')
    expect(m[1].content).toBe('Frage?')
  })

  it('unter der Schwelle: nichts gefunden, kein Modellaufruf', async () => {
    const d = deps({ query: async () => result({ hits: [], belowFloor: true, bestScore: 0.3 }) })
    expect(await answerFromVault('Frage?', 'de', signal(), d)).toEqual({ kind: 'not-found', bestScore: 0.3, excludeMismatch: false })
    expect(d.completes).toBe(0)
  })

  it('keine frische Quelle: eigener Ausgang, kein Modellaufruf', async () => {
    const d = deps({ query: async () => result({ hits: [], noFreshSource: true, staleFiles: ['x.md'], excludeMismatch: true }) })
    expect(await answerFromVault('Frage?', 'de', signal(), d)).toEqual({ kind: 'no-fresh-source', staleFiles: ['x.md'], excludeMismatch: true })
    expect(d.completes).toBe(0)
  })

  it('Abbruch nach der Suche: kein Modellaufruf', async () => {
    const c = new AbortController()
    const d = deps({ query: async () => { c.abort(); return result() } })
    expect(await answerFromVault('Frage?', 'de', c.signal, d)).toEqual({ kind: 'cancelled' })
    expect(d.completes).toBe(0)
  })

  it('Abbruch im Modellaufruf gilt als Abbruch, ein anderer Fehler wird geworfen', async () => {
    const c = new AbortController()
    expect(await answerFromVault('Frage?', 'de', c.signal, deps({ complete: async () => { c.abort(); throw new Error('aborted') } }))).toEqual({ kind: 'cancelled' })
    await expect(answerFromVault('Frage?', 'de', signal(), deps({ complete: async () => { throw new Error('500') } }))).rejects.toThrow('500')
  })

  it('Fehler der Suche werden geworfen, nicht zu „nichts gefunden“', async () => {
    await expect(answerFromVault('Frage?', 'de', signal(), deps({ query: async () => { throw new Error('Index unlesbar') } }))).rejects.toThrow('Index unlesbar')
  })

  it('die Suche bekommt höchstens 2000 Zeichen, das Modell die ganze Frage', async () => {
    const long = 'x'.repeat(VAULT_QUESTION_MAX + 500)
    let searched = ''
    let asked = ''
    await answerFromVault(long, 'de', signal(), deps({
      query: async q => { searched = q; return result() },
      complete: async m => { asked = m[1].content; return 'ok [1].' }
    }))
    expect(searched).toHaveLength(VAULT_QUESTION_MAX)
    expect(asked).toHaveLength(long.length)
  })

  it('normalisiert Zeilenenden und entfernt Private-Use-Zeichen', () => {
    expect(normalizeVaultAnswer('a\r\nb\rcd')).toBe('a\nb\ncd')
  })
})
