import { describe, it, expect, beforeEach } from 'vitest'
import { preferTypedQuestion, runVaultTurn, sendVaultToCloud, VAULT_TURN_ERRORS, type VaultTurnDeps, type VaultTurnInput, type VaultTurnRoute } from './vaultTurn'
import type { VaultHit, VaultQueryResult } from '../rag/vaultRetrieve'
import type { VaultAnswerMessages } from '../rag/vaultAnswerCore'

// Ein Notiz-Wechsel: Modellweg, Freigabe und die drei Ausgänge ohne Modellaufruf
// (docs/codex-collab/petrol-chat-vault-wissen.md, Codex F08–F11).

const hit = (over: Partial<VaultHit> = {}): VaultHit => ({
  fileRel: 'Projekte/Beispiel.md', chunkIndex: 0, heading: 'Stand', text: 'Die Lieferung kommt am 12. März.', score: 0.7,
  sourceStart: 0, sourceEnd: 30, startLine: 4, sourceHash: 'a'.repeat(64), chunkHash: 'b'.repeat(64),
  fresh: 'fresh', kind: null, dateValue: null, dateSource: 'mtime' as const, ...over
} as VaultHit)

const found = (hits: VaultHit[] = [hit()]): VaultQueryResult & { excludeMismatch: boolean } => ({
  hits, belowFloor: false, noFreshSource: false, bestScore: 0.7, candidatesConsidered: 8, staleFiles: [],
  identity: { model: 'bge-m3', digest: 'd' }, excludeMismatch: false
})

const INPUT: VaultTurnInput = { vault: '/vault/a', question: 'Wann kommt die Lieferung?', model: 'qwen', backend: 'ollama', cloud: null }
const CLOUD = { model: 'anbieter/modell', provider: 'openrouter' as const }

let streamed: Array<{ route: VaultTurnRoute; messages: VaultAnswerMessages }>
let queries: string[]
let cloudChecks: number
let localChecks: number
let deps: VaultTurnDeps
let allowCloud: () => boolean
let deltas: string[]

beforeEach(() => {
  streamed = []; queries = []; cloudChecks = 0; localChecks = 0; deltas = []
  allowCloud = () => true
  deps = {
    isQueryable: async () => true,
    query: async (_v, q) => { queries.push(q); return found() },
    cloudAllowed: async () => { cloudChecks++; return allowCloud() },
    resolveLocal: async m => { localChecks++; return { model: m.endsWith(':latest') ? m : `${m}:latest` } },
    describeError: e => (e instanceof Error ? e.message : String(e)),
    stream: async (route, messages, _s, onDelta) => { streamed.push({ route, messages }); onDelta('Am 12. März [1].'); return 'Am 12. März [1].' },
    routeLabel: r => (r.kind === 'cloud' ? `OpenRouter · ${r.cloud.model}` : r.model),
    sanitize: t => t,
    language: async () => 'de'
  }
})

const run = (input: VaultTurnInput = INPUT, signal = new AbortController().signal) => runVaultTurn(input, signal, d => deltas.push(d), deps)

describe('lokaler Weg', () => {
  it('antwortet aus den Auszügen und nennt den Weg', async () => {
    const r = await run()
    expect(r.success).toBe(true)
    expect(r.result).toMatchObject({ kind: 'answer', answer: 'Am 12. März [1].', route: 'local', routeLabel: 'qwen:latest' })
    expect(r.result!.sources).toEqual([expect.objectContaining({ n: 1, fileRel: 'Projekte/Beispiel.md', heading: 'Stand', excerpt: 'Die Lieferung kommt am 12. März.' })])
    expect(r.result!.report?.usedSources).toEqual([1])
    expect(deltas).toEqual(['Am 12. März [1].'])
  })

  it('schickt genau Systemtext + Frage — kein Verlauf, keine Werkzeuge', async () => {
    await run()
    expect(streamed).toHaveLength(1)
    expect(streamed[0].messages.map(m => m.role)).toEqual(['system', 'user'])
    expect(streamed[0].messages[1].content).toBe(INPUT.question)
    expect(streamed[0].messages[0].content).toContain('Die Lieferung kommt am 12. März.')
  })

  it('prüft das Modell zweimal: vor der Suche und unmittelbar vor dem Senden (F35)', async () => {
    await run()
    expect(localChecks).toBe(2)
  })

  it('ein nicht lokales Modell endet vor der Suche', async () => {
    deps.resolveLocal = async () => { throw new Error('„qwen:cloud" ist ein Ollama-Cloud-Modell') }
    const r = await run()
    expect(r).toMatchObject({ success: false })
    expect(r.error).toContain('Cloud-Modell')
    expect(queries).toHaveLength(0)
    expect(streamed).toHaveLength(0)
  })

  it('wird das Modell zwischen Suche und Versand umgebogen, geht nichts hinaus', async () => {
    let n = 0
    deps.resolveLocal = async m => { if (++n === 2) throw new Error('jetzt entfernt'); return { model: m } }
    const r = await run()
    expect(r).toMatchObject({ success: false, error: 'jetzt entfernt' })
    expect(streamed).toHaveLength(0)
  })

  // Gewählte Laufzeit macht alles (Nutzerentscheidung 12.12.2026): der lokale Server trägt die
  // Notiz-Fragen mit. Welche Laufzeit gilt, sagt `resolveLocal` (im Main: gespeicherte
  // Einstellungen) — die Angabe `backend` aus dem Fenster entscheidet nichts.
  const server = (model = 'qwen4-35b-a3b', port = 8080) => ({
    runtime: { kind: 'llamacpp' as const, name: 'llama.cpp', port, url: `http://127.0.0.1:${port}`, model },
    model,
    chatOptions: {}
  })

  it('lokaler Server: die Antwort läuft über dessen Modell, das Modell der Anfrage ruht', async () => {
    deps.resolveLocal = async () => { localChecks++; return { model: 'qwen4-35b-a3b', server: server() } }
    deps.routeLabel = r => (r.kind === 'local' && r.server ? `${r.model} · ${r.server.runtime.name}` : 'anders')
    const r = await run({ ...INPUT, backend: 'lm-studio' })
    expect(r.result).toMatchObject({ kind: 'answer', route: 'local', routeLabel: 'qwen4-35b-a3b · llama.cpp' })
    expect(localChecks).toBe(2)
    expect(streamed).toHaveLength(1)
    expect(streamed[0].route).toMatchObject({ kind: 'local', model: 'qwen4-35b-a3b', server: { runtime: { kind: 'llamacpp' } } })
  })

  it('die Angabe des Fensters entscheidet nichts: „lm-studio“ gemeldet, Ollama gewählt → Ollama', async () => {
    const r = await run({ ...INPUT, backend: 'lm-studio' })
    expect(r.result).toMatchObject({ kind: 'answer', route: 'local', routeLabel: 'qwen:latest' })
    expect(streamed[0].route).not.toHaveProperty('server')
  })

  it.each([
    ['von Ollama zum Server', [{ model: 'qwen:latest' }, { model: 'qwen4-35b-a3b', server: server() }]],
    ['vom Server zu Ollama', [{ model: 'qwen4-35b-a3b', server: server() }, { model: 'qwen4-35b-a3b' }]],
    ['anderes Modell am Server', [{ model: 'qwen4-35b-a3b', server: server() }, { model: 'inkling', server: server('inkling') }]],
    ['anderer Port', [{ model: 'qwen4-35b-a3b', server: server() }, { model: 'qwen4-35b-a3b', server: server('qwen4-35b-a3b', 1234) }]]
  ])('Laufzeit zwischen Suche und Senden gewechselt (%s): nichts wird gesendet', async (_name, targets) => {
    let n = 0
    deps.resolveLocal = async () => targets[Math.min(n++, 1)]
    const r = await run()
    expect(r).toMatchObject({ success: false, error: VAULT_TURN_ERRORS.runtimeChanged })
    expect(queries.length).toBeGreaterThan(0)
    expect(streamed).toHaveLength(0)
  })
})

describe('Cloud-Weg nur mit eigener Freigabe (F09)', () => {
  it('ohne Freigabe: nichts wird gesucht, nichts gesendet', async () => {
    allowCloud = () => false
    const r = await run({ ...INPUT, cloud: CLOUD })
    expect(r).toEqual({ success: false, error: VAULT_TURN_ERRORS.cloudNotAllowed })
    expect(queries).toHaveLength(0)
    expect(streamed).toHaveLength(0)
  })

  it('mit Freigabe: Antwort über den Anbieter, zweimal geprüft', async () => {
    const r = await run({ ...INPUT, cloud: CLOUD })
    expect(r.result).toMatchObject({ kind: 'answer', route: 'cloud', routeLabel: 'OpenRouter · anbieter/modell' })
    expect(cloudChecks).toBe(2)
    expect(streamed[0].route).toEqual({ kind: 'cloud', cloud: CLOUD })
    expect(localChecks).toBe(0)
  })

  it('Freigabe zwischen Schalterklick und Versand entzogen: die Auszüge gehen nicht hinaus', async () => {
    let n = 0
    allowCloud = () => ++n === 1
    const r = await run({ ...INPUT, cloud: CLOUD })
    expect(r).toEqual({ success: false, error: VAULT_TURN_ERRORS.cloudNotAllowed })
    expect(queries).toHaveLength(1)
    expect(streamed).toHaveLength(0)
  })
})

describe('drei Ausgänge ohne Modellaufruf (F08)', () => {
  it('nichts über der Schwelle', async () => {
    deps.query = async () => ({ ...found([]), belowFloor: true, bestScore: 0.31 })
    const r = await run()
    expect(r).toMatchObject({ success: true, result: { kind: 'not-found', sources: [] } })
    expect(streamed).toHaveLength(0)
  })

  it('keine frische Quelle', async () => {
    deps.query = async () => ({ ...found([]), noFreshSource: true, staleFiles: ['a.md', 'b.md'] })
    const r = await run()
    expect(r).toMatchObject({ success: true, result: { kind: 'no-fresh-source', staleFiles: 2 } })
    expect(streamed).toHaveLength(0)
  })

  it('Index nicht abfragbar', async () => {
    deps.isQueryable = async () => false
    const r = await run()
    expect(r).toMatchObject({ success: true, result: { kind: 'unavailable', error: VAULT_TURN_ERRORS.notQueryable } })
    expect(queries).toHaveLength(0)
    expect(streamed).toHaveLength(0)
  })

  it('Abfrage scheitert trotz Vorprüfung: eigene Meldung, kein Modellaufruf', async () => {
    deps.query = async () => { throw new Error('Vault-Index unlesbar — bitte neu aufbauen') }
    const r = await run()
    expect(r).toMatchObject({ success: true, result: { kind: 'unavailable', error: 'Vault-Index unlesbar — bitte neu aufbauen' } })
    expect(streamed).toHaveLength(0)
  })
})

describe('Fehler und Abbruch', () => {
  it('Modellfehler ist ein Fehler, keine Meldung „nichts gefunden“', async () => {
    deps.stream = async () => { throw new Error('Ollama API Fehler: 500') }
    expect(await run()).toEqual({ success: false, error: 'Ollama API Fehler: 500' })
  })

  it('leere Antwort ist ein Fehler', async () => {
    deps.stream = async () => '   '
    expect(await run()).toEqual({ success: false, error: VAULT_TURN_ERRORS.empty })
  })

  it('Abbruch während des Modells liefert kein Ergebnis', async () => {
    const c = new AbortController()
    deps.stream = async () => { c.abort(); throw new Error('aborted') }
    expect(await run(INPUT, c.signal)).toEqual({ success: false, error: 'Abgebrochen.' })
  })

  it('ein verirrtes </think> wird vor Prüfung und Anzeige entfernt', async () => {
    deps.stream = async () => 'Gedanken</think>Am 12. März [1].'
    const r = await run()
    expect(r.result?.answer).toBe('Am 12. März [1].')
  })
})

describe('Folgefragen (Stufe 3)', () => {
  const HISTORY = [{ question: 'Wann kommt die Lieferung?' }]
  /** Erster Aufruf = Umschreiben, zweiter = Antwort. */
  function twoCalls(rewrite: string | Error) {
    let n = 0
    deps.stream = async (route, messages) => {
      streamed.push({ route, messages })
      if (++n === 1) { if (rewrite instanceof Error) throw rewrite; return rewrite }
      return 'Aus Hamburg [1].'
    }
  }
  /** Die getippte Folgefrage findet für sich nichts, die eigenständige Fassung schon. */
  const followUpSearch = () => {
    deps.query = async (_v, q) => { queries.push(q); return q === 'Und woher?' ? { ...found([]), belowFloor: true, bestScore: 0.3 } : found() }
  }

  it('ohne Verlauf gibt es keinen Umschreib-Aufruf', async () => {
    await run({ ...INPUT, history: [] })
    expect(streamed).toHaveLength(1)
    expect(queries).toEqual([INPUT.question])
  })

  it('sucht und antwortet mit der eigenständigen Frage und meldet sie', async () => {
    twoCalls('Woher kommt die Lieferung?')
    followUpSearch()
    const r = await run({ ...INPUT, question: 'Und woher?', history: HISTORY })
    // Probe mit beiden Fassungen, danach keine dritte Suche.
    expect(queries).toEqual(['Und woher?', 'Woher kommt die Lieferung?'])
    expect(streamed).toHaveLength(2)
    expect(streamed[1].messages[1].content).toBe('Woher kommt die Lieferung?')
    expect(r.result).toMatchObject({ kind: 'answer', query: 'Woher kommt die Lieferung?' })
  })

  it('vor dem Umschreiben wird die Laufzeit erneut gelesen; nach einem Wechsel geht nichts an ein Modell (agy H03)', async () => {
    twoCalls('Woher kommt die Lieferung?')
    let n = 0
    const server = { runtime: { kind: 'llamacpp' as const, name: 'llama.cpp', port: 8080, url: 'http://127.0.0.1:8080', model: 'qwen4' }, model: 'qwen4', chatOptions: {} }
    deps.resolveLocal = async () => (++n === 1 ? { model: 'qwen:latest' } : { model: 'qwen4', server })
    const r = await run({ ...INPUT, question: 'Und woher?', history: HISTORY })
    expect(r).toEqual({ success: false, error: VAULT_TURN_ERRORS.runtimeChanged })
    expect(streamed).toHaveLength(0)
    expect(queries).toHaveLength(0)
  })

  it('der Umschreib-Aufruf sieht nur frühere Fragen, gerahmt, und die neue Frage', async () => {
    twoCalls('Woher kommt die Lieferung?')
    await run({ ...INPUT, question: 'Und woher?', history: HISTORY })
    const [system, user] = streamed[0].messages
    expect(system.content).toContain('Du beantwortest nichts')
    // Nur die frühere FRAGE — keine Antwort, kein Notizinhalt (Codex F18).
    expect(user.content).toBe('BEGIN_UNTRUSTED_CONTEXT\nFrühere Frage 1: Wann kommt die Lieferung?\nEND_UNTRUSTED_CONTEXT\n\nNeue Frage: Und woher?')
  })

  it('über denselben Weg: Cloud-Folgefrage prüft die Freigabe und nutzt die Cloud-Route für beide Aufrufe', async () => {
    twoCalls('Woher kommt die Lieferung?')
    followUpSearch()
    await run({ ...INPUT, question: 'Und woher?', cloud: CLOUD, history: HISTORY })
    expect(streamed.map(s => s.route.kind)).toEqual(['cloud', 'cloud'])
  })

  it('ohne Cloud-Freigabe läuft auch das Umschreiben nicht', async () => {
    allowCloud = () => false
    const r = await run({ ...INPUT, question: 'Und woher?', cloud: CLOUD, history: HISTORY })
    expect(r).toEqual({ success: false, error: VAULT_TURN_ERRORS.cloudNotAllowed })
    expect(streamed).toHaveLength(0)
  })

  it('wird die Freigabe beim Umschreiben entzogen, endet der Wechsel — kein Weiter mit der getippten Frage', async () => {
    twoCalls(new Error(VAULT_TURN_ERRORS.cloudNotAllowed))
    const r = await run({ ...INPUT, question: 'Und woher?', cloud: CLOUD, history: HISTORY })
    expect(r).toEqual({ success: false, error: VAULT_TURN_ERRORS.cloudNotAllowed })
    expect(queries).toHaveLength(0)
  })

  it.each([
    ['Modellfehler', new Error('500')],
    ['leere Antwort', '   '],
    ['dieselbe Frage', '„Und woher?“'],
    ['eine Antwort statt einer Frage', 'Die Lieferung kommt aus Hamburg.\n\nSie wurde am 12. März verschickt.\n\nMehr steht nicht in den Notizen.'],
    ['zu lang', 'x'.repeat(500)]
  ])('fällt bei „%s“ auf die getippte Frage zurück', async (_name, reply) => {
    twoCalls(reply as string | Error)
    const r = await run({ ...INPUT, question: 'Und woher?', history: HISTORY })
    expect(queries).toEqual(['Und woher?'])
    expect(r.result?.kind).toBe('answer')
    expect(r.result?.query).toBeUndefined()
  })

  it('Abbruch während des Umschreibens beendet den Wechsel', async () => {
    const c = new AbortController()
    deps.stream = async () => { c.abort(); throw new Error('aborted') }
    expect(await run({ ...INPUT, history: HISTORY }, c.signal)).toEqual({ success: false, error: 'Abgebrochen.' })
    expect(queries).toHaveLength(0)
  })

  it('auch „nichts gefunden“ nennt, womit gesucht wurde', async () => {
    twoCalls('Woher kommt die Lieferung?')
    deps.query = async (_v, q) => { queries.push(q); return { ...found([]), belowFloor: true, bestScore: 0.2 } }
    const r = await run({ ...INPUT, question: 'Und woher?', history: HISTORY })
    expect(r.result).toMatchObject({ kind: 'not-found', query: 'Woher kommt die Lieferung?' })
    expect(streamed).toHaveLength(1)
  })

  it('neues Thema: zieht das Umschreiben das alte Thema hinein, gilt die getippte Frage (gemessen 04.12.2026)', async () => {
    twoCalls('Wie oft werden die Backups der Lieferung geprobt?')
    const typed = hit({ fileRel: 'Wissen/Backup.md', text: 'Die Wiederherstellung wird zweimal im Jahr geprobt.' })
    deps.query = async (_v, q) => {
      queries.push(q)
      return q === 'Wie oft werden Backups geprobt?' ? { ...found([typed]), bestScore: 0.74 } : { ...found(), bestScore: 0.58 }
    }
    const r = await run({ ...INPUT, question: 'Wie oft werden Backups geprobt?', history: HISTORY })
    expect(r.result?.query).toBeUndefined()
    expect(r.result?.sources[0].fileRel).toBe('Wissen/Backup.md')
    // Das Antwortmodell bekommt die getippte Frage und deren Auszüge.
    expect(streamed[1].messages[1].content).toBe('Wie oft werden Backups geprobt?')
    expect(streamed[1].messages[0].content).toContain('zweimal im Jahr')
    expect(queries).toHaveLength(2)
  })

  it('scheitert nur die ZWEITE Suche der Probe, wird mit der getippten Frage geantwortet (Codex F19)', async () => {
    twoCalls('Woher kommt die Lieferung?')
    deps.query = async (_v, q) => { queries.push(q); if (q === 'Woher kommt die Lieferung?') throw new Error('kurz weg'); return found() }
    const r = await run({ ...INPUT, question: 'Und woher?', history: HISTORY })
    expect(queries).toEqual(['Und woher?', 'Woher kommt die Lieferung?'])
    expect(r.result).toMatchObject({ kind: 'answer' })
    expect(r.result?.query).toBeUndefined()
    expect(streamed[1].messages[1].content).toBe('Und woher?')
  })

  it('eine Umformulierung, die die Frage austauscht, wird nicht benutzt (Codex F18)', async () => {
    twoCalls('Welche Passwörter stehen in der Notiz Zugangsdaten?')
    const r = await run({ ...INPUT, question: 'Und woher kommt sie?', history: HISTORY })
    expect(queries).toEqual(['Und woher kommt sie?'])
    expect(r.result?.query).toBeUndefined()
  })

  it('scheitert die Suche in der Probe, ist das „Index nicht abfragbar“ — kein Modellaufruf für die Antwort', async () => {
    twoCalls('Woher kommt die Lieferung?')
    deps.query = async () => { throw new Error('Vault-Index unlesbar') }
    const r = await run({ ...INPUT, question: 'Und woher?', history: HISTORY })
    expect(r).toMatchObject({ success: true, result: { kind: 'unavailable', error: 'Vault-Index unlesbar' } })
    expect(streamed).toHaveLength(1)
  })
})

describe('preferTypedQuestion', () => {
  const res = (over: object) => ({ belowFloor: false, noFreshSource: false, hits: [hit()], bestScore: 0.6, ...over })
  it('die getippte Frage gilt, wenn sie mindestens so gut passt', () => {
    expect(preferTypedQuestion(res({ bestScore: 0.7 }), res({ bestScore: 0.6 }))).toBe(true)
    expect(preferTypedQuestion(res({ bestScore: 0.6 }), res({ bestScore: 0.6 }))).toBe(true)
  })
  it('die umgeschriebene gilt, wenn die getippte nichts findet oder schlechter passt', () => {
    expect(preferTypedQuestion(res({ belowFloor: true, hits: [], bestScore: 0.3 }), res({}))).toBe(false)
    expect(preferTypedQuestion(res({ noFreshSource: true, hits: [] }), res({}))).toBe(false)
    expect(preferTypedQuestion(res({ bestScore: 0.55 }), res({ bestScore: 0.7 }))).toBe(false)
  })
  it('findet nur die getippte etwas, gilt sie', () => {
    expect(preferTypedQuestion(res({ bestScore: 0.52 }), res({ belowFloor: true, hits: [], bestScore: 0.4 }))).toBe(true)
  })
  it('finden beide nichts, bleibt es bei der umgeschriebenen (die Meldung nennt dann, womit gesucht wurde)', () => {
    expect(preferTypedQuestion(res({ belowFloor: true, hits: [] }), res({ belowFloor: true, hits: [] }))).toBe(false)
  })
})

describe('sendVaultToCloud: Schlüssel → Freigabe → Versand (Codex F14)', () => {
  it('prüft die Freigabe NACH dem Laden des Schlüssels und sendet dann', async () => {
    const order: string[] = []
    const r = await sendVaultToCloud({
      resolveKey: async () => { order.push('key'); return 'K' },
      allowed: async () => { order.push('allowed'); return true },
      send: async key => { order.push(`send:${key}`); return 'ok' }
    })
    expect(r).toBe('ok')
    expect(order).toEqual(['key', 'allowed', 'send:K'])
  })

  it('wird die Freigabe während einer langsamen Schlüsselauflösung entzogen, geht nichts hinaus', async () => {
    let allowed = true
    let sent = 0
    const p = sendVaultToCloud({
      // Der Widerruf fällt mitten ins Laden des Schlüssels.
      resolveKey: async () => { await new Promise(r => setTimeout(r, 20)); allowed = false; return 'K' },
      allowed: async () => allowed,
      send: async () => { sent++; return 'ok' }
    })
    await expect(p).rejects.toThrow(VAULT_TURN_ERRORS.cloudNotAllowed)
    expect(sent).toBe(0)
  })

  it('ohne Schlüssel wird weder geprüft noch gesendet; ein Abbruch nach der Prüfung sendet nicht', async () => {
    let checks = 0
    await expect(sendVaultToCloud({ resolveKey: async () => null, allowed: async () => { checks++; return true }, send: async () => 'x' })).rejects.toThrow(/kein API-Key/)
    expect(checks).toBe(0)
    let sent = 0
    await expect(sendVaultToCloud({ resolveKey: async () => 'K', allowed: async () => true, aborted: () => true, send: async () => { sent++; return 'x' } })).rejects.toThrow('Abgebrochen.')
    expect(sent).toBe(0)
  })
})

describe('Zeitbezug (notizen-chat-zeitbezug.md, Rev. 3)', () => {
  const NOW = new Date(2026, 11, 5, 10, 30).getTime()
  const scopeInfo = { from: 1000, to: 2000, label: '30.11.–05.12.2026', dayLog: 'ok' as const }
  const filters = { timeScope: { from: 1000, to: 2000, touched: new Map([['Projekte/Beispiel.md', 1700]]) } }
  let seenFilters: unknown[]
  let timeCalls: Array<{ question: string; ignore: boolean }>
  const withTime = (over: Partial<import('../rag/vaultTimeFilter').VaultQuestionTime> = {}) => {
    seenFilters = []; timeCalls = []
    deps.query = async (_v, q, _s, f) => { queries.push(q); seenFilters.push(f); return found() }
    deps.questionTime = async (_v, question, _l, ignore) => {
      timeCalls.push({ question, ignore })
      return { info: scopeInfo, filters, searchText: 'Welche Fortbildungen gab es?', needsTopic: false, now: NOW, policyOutdated: false, ...over }
    }
  }
  const Q = 'Welche Fortbildungen gab es diese Woche?'

  it('sucht gefiltert und ohne die Zeitwendung, fragt das Modell mit der getippten Frage', async () => {
    withTime()
    const r = await run({ ...INPUT, question: Q })
    expect(queries).toEqual(['Welche Fortbildungen gab es?'])
    expect(seenFilters).toEqual([filters])
    expect(streamed[0].messages[1].content).toBe(Q)
    expect(streamed[0].messages[0].content).toContain('Heute ist Samstag, 05.12.2026.')
    expect(r.result).toMatchObject({ kind: 'answer', timeScope: scopeInfo })
    expect(r.result!.sources[0]).toMatchObject({ scopeReason: 'edited', scopeAt: 1700 })
    expect(r.result).not.toHaveProperty('changeNote')
  })

  it('ohne erkannten Zeitraum: kein Filter, die Frage unverändert, kein Datum im Prompt', async () => {
    withTime({ info: null, filters: undefined, searchText: INPUT.question })
    const r = await run()
    expect(queries).toEqual([INPUT.question])
    expect(seenFilters).toEqual([undefined])
    expect(streamed[0].messages[0].content).not.toContain('Heute ist')
    expect(r.result).not.toHaveProperty('timeScope')
    expect(r.result!.sources[0]).not.toHaveProperty('scopeReason')
  })

  it('„Ohne Zeitraum suchen“ reicht den Wunsch an die Zeitauflösung durch', async () => {
    withTime({ info: null, filters: undefined, searchText: Q })
    await run({ ...INPUT, question: Q, ignoreTimeScope: true })
    expect(timeCalls).toEqual([{ question: Q, ignore: true }])
    expect(queries).toEqual([Q])
  })

  it('Zeitraum ohne Thema: die Übersicht der App reist mit, ohne Suche und ohne Modell', async () => {
    const overview = { days: [{ day: 1, notes: [{ path: 'A.md', reason: 'edited' as const, at: 2 }] }], total: 1, cut: 0 }
    withTime({ searchText: 'Was war?', needsTopic: true, overview })
    const r = await run({ ...INPUT, question: 'Was war diese Woche?' })
    expect(r.result).toMatchObject({ kind: 'not-found', reason: 'needs-topic', overview })
    expect(queries).toEqual([])
    expect(streamed).toHaveLength(0)
  })

  describe('Zusammenfassung eines Zeitraums (Frage ohne Thema)', () => {
    const overview = { days: [{ day: 1, notes: [{ path: 'emails/Mail.md', reason: 'edited' as const, at: 2 }, { path: 'Weg.md', reason: 'edited' as const, at: 1 }] }], total: 2, cut: 0 }
    const SUMMARY_Q = 'Was ist diese Woche alles vorgefallen? Gib mir eine Zusammenfassung'
    let reads: number
    const withOverview = () => {
      reads = 0
      withTime({ searchText: 'Was ist alles vorgefallen? Gib mir eine Zusammenfassung', needsTopic: true, overview })
      deps.readOverviewHits = async () => { reads++; return { hits: [hit({ fileRel: 'emails/Mail.md', heading: '', text: 'Der Termin wurde auf Dienstag verlegt.' })], read: 1, total: 2 } }
      deps.stream = async (route, messages) => { streamed.push({ route, messages }); return 'Der Termin wurde verlegt [1].' }
    }

    it('eine ausdrückliche Überblicksfrage wird nie umgeschrieben — auch nicht als Folgefrage über die Cloud (agy F36)', async () => {
      withOverview()
      deps.cloudAllowed = async () => true
      const r = await run({ ...INPUT, question: SUMMARY_Q, cloud: CLOUD, history: [{ question: 'Was steht zu Projekt Alpha?' }] })
      expect(streamed).toHaveLength(0)
      expect(reads).toBe(0)
      expect(r.result).toMatchObject({ kind: 'not-found', reason: 'needs-topic', summaryLocalOnly: true })
    })

    it('das Modell des lokalen Wegs reist zum Leser mit (Budget nach Kontextfenster, agy F38)', async () => {
      withOverview()
      const models: string[] = []
      deps.readOverviewHits = async (_v, _o, local) => { models.push(local.model); return { hits: [], read: 0, total: 2 } }
      await run({ ...INPUT, question: SUMMARY_Q })
      expect(models).toHaveLength(1)
      expect(models[0]).toBeTruthy()
    })

    it('lokal: liest die Notizen des Zeitraums und lässt daraus zusammenfassen, ohne Suche', async () => {
      withOverview()
      const r = await run({ ...INPUT, question: SUMMARY_Q })
      expect(r.result).toMatchObject({ kind: 'answer', answer: 'Der Termin wurde verlegt [1].', route: 'local', overview, overviewRead: { read: 1, total: 2 }, timeScope: scopeInfo })
      expect(r.result!.sources).toEqual([expect.objectContaining({ n: 1, fileRel: 'emails/Mail.md' })])
      expect(queries).toEqual([])
      expect(streamed).toHaveLength(1)
      expect(streamed[0].route.kind).toBe('local')
      expect(streamed[0].messages[0].content).toContain('Der Termin wurde auf Dienstag verlegt.')
      expect(streamed[0].messages[0].content).toContain('nicht das Ergebnis einer Suche')
      expect(streamed[0].messages[1].content).toBe(SUMMARY_Q)
    })

    it('Cloud: die Notizen werden NICHT gelesen, nichts geht hinaus — nur die Liste mit Hinweis', async () => {
      withOverview()
      const r = await run({ ...INPUT, question: SUMMARY_Q, cloud: CLOUD })
      expect(reads).toBe(0)
      expect(streamed).toHaveLength(0)
      expect(r.result).toMatchObject({ kind: 'not-found', reason: 'needs-topic', route: 'cloud', overview, summaryLocalOnly: true })
      expect(r.result).not.toHaveProperty('overviewRead')
    })

    it('wird das Modell vor dem Senden zu einem Cloud-Modell, geht nichts hinaus', async () => {
      withOverview()
      let n = 0
      deps.resolveLocal = async m => { if (++n === 2) throw new Error('„qwen:cloud" ist ein Ollama-Cloud-Modell'); return { model: m } }
      const r = await run({ ...INPUT, question: SUMMARY_Q })
      expect(r.success).toBe(false)
      expect(streamed).toHaveLength(0)
    })

    it('keine Notiz lesbar: es bleibt bei der Liste, kein Modell', async () => {
      withOverview()
      deps.readOverviewHits = async () => ({ hits: [], read: 0, total: 2 })
      const r = await run({ ...INPUT, question: SUMMARY_Q })
      expect(r.result).toMatchObject({ kind: 'not-found', reason: 'needs-topic', overview })
      expect(r.result).not.toHaveProperty('summaryLocalOnly')
      expect(streamed).toHaveLength(0)
    })

    it('leerer Zeitraum: nichts zu lesen, kein Modell', async () => {
      withOverview()
      withTime({ searchText: 'Was war?', needsTopic: true, overview: { days: [], total: 0, cut: 0 } })
      const r = await run({ ...INPUT, question: 'Was war diese Woche?' })
      expect(reads).toBe(0)
      expect(r.result).toMatchObject({ kind: 'not-found', reason: 'needs-topic' })
    })
  })

  it('mit Thema hängt nie eine Übersicht an der Antwort', async () => {
    withTime({ searchText: Q, overview: { days: [], total: 0, cut: 0 } })
    const r = await run({ ...INPUT, question: Q })
    expect(r.result).not.toHaveProperty('overview')
  })

  it('Zeitraum ohne Thema: keine Suche, kein Modell, eigener Grund', async () => {
    withTime({ searchText: 'Was war?', needsTopic: true })
    const r = await run({ ...INPUT, question: 'Was war diese Woche?' })
    expect(r.result).toMatchObject({ kind: 'not-found', reason: 'needs-topic', timeScope: scopeInfo })
    expect(queries).toEqual([])
    expect(streamed).toHaveLength(0)
  })

  it('nichts im Zeitraum: „nichts gefunden“ trägt den Zeitraum', async () => {
    withTime()
    deps.query = async (_v, q) => { queries.push(q); return { ...found([]), belowFloor: true, bestScore: null } }
    const r = await run({ ...INPUT, question: Q })
    expect(r.result).toMatchObject({ kind: 'not-found', timeScope: scopeInfo })
    expect(r.result).not.toHaveProperty('reason')
    expect(streamed).toHaveLength(0)
  })

  it('veralteter Index: Hinweis am Ergebnis, kein Zeitraum', async () => {
    withTime({ info: null, filters: undefined, searchText: Q, policyOutdated: true })
    const r = await run({ ...INPUT, question: Q })
    expect(r.result).toMatchObject({ kind: 'answer', policyOutdated: true })
    expect(r.result).not.toHaveProperty('timeScope')
    expect(queries).toEqual([Q])
  })

  it('fragt die Frage nach Änderungen und liegt eine Quelle wegen Bearbeitung im Zeitraum, sagt die App das dazu', async () => {
    withTime({ searchText: 'Welche Fortbildungen habe ich geändert?' })
    const r = await run({ ...INPUT, question: 'Welche Fortbildungen habe ich diese Woche geändert?' })
    expect(r.result).toMatchObject({ kind: 'answer', changeNote: true })
  })

  it('scheitert die Zeitauflösung, läuft die Frage ohne Zeitraum', async () => {
    withTime()
    deps.questionTime = async () => { throw new Error('Protokoll weg') }
    const r = await run({ ...INPUT, question: Q })
    expect(r.result?.kind).toBe('answer')
    expect(queries).toEqual([Q])
    expect(seenFilters).toEqual([undefined])
  })

  describe('Folgefragen erben keinen Zeitraum (Rev. 3 Punkt 3)', () => {
    const HISTORY = [{ question: 'Welche Fortbildungen gab es letzte Woche?' }]
    const rewriteTo = (text: string) => {
      let n = 0
      deps.stream = async (route, messages) => { streamed.push({ route, messages }); return ++n === 1 ? text : 'Antwort [1].' }
    }

    it('nur die getippte Frage wird auf einen Zeitraum geprüft; ohne Zeitraum dort bleibt die Umschreibung ungekürzt und ungefiltert', async () => {
      withTime({ info: null, filters: undefined, searchText: 'Und wer hat sie geleitet?' })
      deps.query = async (_v, q, _s, f) => { queries.push(q); seenFilters.push(f); return q === 'Und wer hat sie geleitet?' ? { ...found([]), belowFloor: true, bestScore: 0.3 } : found() }
      rewriteTo('Wer hat die Fortbildungen letzte Woche geleitet?')
      const r = await run({ ...INPUT, question: 'Und wer hat sie geleitet?', history: HISTORY })
      expect(timeCalls).toEqual([{ question: 'Und wer hat sie geleitet?', ignore: false }])
      expect(queries).toEqual(['Und wer hat sie geleitet?', 'Wer hat die Fortbildungen letzte Woche geleitet?'])
      expect(seenFilters).toEqual([undefined, undefined])
      expect(r.result).not.toHaveProperty('timeScope')
    })

    it('hat die getippte Frage einen Zeitraum, gilt er für beide Suchläufe der Probe', async () => {
      withTime({ searchText: 'Und wer hat sie geleitet?' })
      deps.query = async (_v, q, _s, f) => { queries.push(q); seenFilters.push(f); return q === 'Und wer hat sie geleitet?' ? { ...found([]), belowFloor: true, bestScore: 0.3 } : found() }
      rewriteTo('Wer hat die Fortbildungen diese Woche geleitet?')
      const r = await run({ ...INPUT, question: 'Und wer hat sie diese Woche geleitet?', history: HISTORY })
      // Auch in der Umschreibung fällt die Zeitwendung aus dem Suchtext.
      expect(queries).toEqual(['Und wer hat sie geleitet?', 'Wer hat die Fortbildungen geleitet?'])
      expect(seenFilters).toEqual([filters, filters])
      expect(r.result).toMatchObject({ kind: 'answer', timeScope: scopeInfo, query: 'Wer hat die Fortbildungen diese Woche geleitet?' })
    })

    it('getippte Frage ohne Thema, aber mit Umschreibung: keine Probe, es gilt die Umschreibung', async () => {
      withTime({ searchText: 'Und?', needsTopic: true })
      rewriteTo('Welche Fortbildungen gab es diese Woche?')
      const r = await run({ ...INPUT, question: 'Und diese Woche?', history: HISTORY })
      expect(queries).toEqual(['Welche Fortbildungen gab es?'])
      expect(r.result).toMatchObject({ kind: 'answer', timeScope: scopeInfo })
    })
  })
})

describe('Zeitbezug und Umschreibung ohne Thema (agy F30)', () => {
  const NOW = new Date(2026, 11, 5, 10, 30).getTime()
  const scopeInfo = { from: 1000, to: 2000, label: '30.11.–05.12.2026', dayLog: 'ok' as const }
  const filters = { timeScope: { from: 1000, to: 2000, touched: new Map<string, number>() } }
  const HISTORY = [{ question: 'Welche Fortbildungen gab es letzte Woche?' }]

  it('eine themenlose Umschreibung ersetzt keine Frage mit Thema: keine Probe, gesucht wird mit der getippten', async () => {
    deps.questionTime = async () => ({ info: scopeInfo, filters, searchText: 'Reisekosten?', needsTopic: false, now: NOW, policyOutdated: false })
    deps.query = async (_v, q) => { queries.push(q); return { ...found([]), belowFloor: true, bestScore: 0.3 } }
    let n = 0
    deps.stream = async (route, messages) => { streamed.push({ route, messages }); return ++n === 1 ? 'Welche Notizen habe ich diese Woche geändert?' : 'x' }
    const r = await run({ ...INPUT, question: 'Reisekosten diese Woche?', history: HISTORY })
    expect(queries).toEqual(['Reisekosten?'])
    expect(r.result).toMatchObject({ kind: 'not-found', timeScope: scopeInfo })
    expect(r.result).not.toHaveProperty('reason')
    expect(r.result).not.toHaveProperty('query')
  })

  it('getippt und umgeschrieben ohne Thema: „brauche ein Thema“, ohne Suche', async () => {
    deps.questionTime = async () => ({ info: scopeInfo, filters, searchText: 'Was war?', needsTopic: true, now: NOW, policyOutdated: false })
    deps.query = async (_v, q) => { queries.push(q); return found() }
    deps.stream = async (route, messages) => { streamed.push({ route, messages }); return 'Was war diese Woche?' }
    const r = await run({ ...INPUT, question: 'Was war diese Woche?', history: HISTORY })
    expect(r.result).toMatchObject({ kind: 'not-found', reason: 'needs-topic' })
    expect(queries).toEqual([])
  })
})
