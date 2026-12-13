// Notiz-Wechsel über die Cloud, Ende zu Ende gegen einen NACHGEBAUTEN Anbieter
// (docs/codex-collab/petrol-chat-vault-wissen.md, Stufe 2).
//
// Ein echter Lauf braucht einen Anbieter-Schlüssel des Nutzers. Dieser Test lässt deshalb alles
// Eigene echt laufen — `runVaultTurn`, den Antwort-Kern, den Vault-Prompt, `sendVaultToCloud` und
// den Cloud-Transport `streamCloudChat` — und ersetzt nur das Netz: `fetch` antwortet wie
// OpenRouter mit einem Ereignisstrom. Geprüft wird, WAS an den Anbieter ginge und was nicht.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('electron', () => ({ net: { fetch: vi.fn() } }))

import { streamCloudChat } from '../llm/chatClient'
import { runVaultTurn, sendVaultToCloud, VAULT_TURN_ERRORS, type VaultTurnDeps, type VaultTurnInput } from './vaultTurn'
import type { VaultHit, VaultQueryResult } from '../rag/vaultRetrieve'

const EXCERPT = 'Der Umzug des Serverraums ist für den 14. März 2027 geplant. Das Budget beträgt 48.500 Euro.'
const OTHER_NOTE = 'Die Kaffeemaschine kostet 349 Euro.'
const CLOUD = { model: 'anbieter/modell', provider: 'openrouter' as const }
const INPUT: VaultTurnInput = { vault: '/vault/a', question: 'Wie hoch ist das Budget für den Umzug?', model: 'qwen', backend: 'ollama', cloud: CLOUD }

const hit = (text: string, fileRel: string): VaultHit => ({
  fileRel, chunkIndex: 0, heading: 'Stand', text, score: 0.7, sourceStart: 0, sourceEnd: text.length, startLine: 1,
  sourceHash: 'a'.repeat(64), chunkHash: 'b'.repeat(64), fresh: 'fresh', kind: null, dateValue: null, dateSource: 'mtime' as const
} as VaultHit)
const found = (hits: VaultHit[], bestScore = 0.7): VaultQueryResult & { excludeMismatch: boolean } => ({
  hits, belowFloor: hits.length === 0, noFreshSource: false, bestScore, candidatesConsidered: 5, staleFiles: [],
  identity: { model: 'bge-m3', digest: 'd' }, excludeMismatch: false
})

const sse = (...texts: string[]): Response =>
  new Response([...texts.map(t => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`), 'data: [DONE]\n\n'].join(''), {
    status: 200, headers: { 'Content-Type': 'text/event-stream' }
  })

interface Sent { url: string; headers: Record<string, string>; body: { model: string; stream: boolean; messages: Array<{ role: string; content: unknown }>; [k: string]: unknown } }
let sent: Sent[]
let replies: string[][]
let allowed: boolean
let deps: VaultTurnDeps
let deltas: string[]

beforeEach(() => {
  sent = []
  replies = [['Das Budget beträgt 48.500 Euro ', '[1].']]
  allowed = true
  deltas = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    sent.push({ url: String(url), headers: Object.fromEntries(new Headers(init.headers as HeadersInit).entries()), body: JSON.parse(String(init.body)) })
    return sse(...(replies.shift() ?? ['']))
  }))
  deps = {
    isQueryable: async () => true,
    query: async () => found([hit(EXCERPT, 'Projekte/Umzug Serverraum.md')]),
    cloudAllowed: async () => allowed,
    resolveLocal: async m => ({ model: m }),
    describeError: e => (e instanceof Error ? e.message : String(e)),
    // Dieselbe Verdrahtung wie in main/index.ts (runPetrolVault), nur der Schlüssel ist ein Testwert.
    stream: (route, messages, signal, onDelta) => {
      if (route.kind !== 'cloud') throw new Error('nur Cloud in diesem Test')
      return sendVaultToCloud({
        resolveKey: async () => ({ backend: 'openrouter' as const, key: 'TESTSCHLUESSEL', model: route.cloud.model }),
        allowed: async () => allowed,
        aborted: () => signal.aborted,
        send: r => streamCloudChat(messages, { backend: r.backend, apiKey: r.key, model: r.model, signal, telemetryModule: 'chat', disableMiddleOut: true }, onDelta)
      })
    },
    routeLabel: r => (r.kind === 'cloud' ? `OpenRouter · ${r.cloud.model}` : r.model),
    sanitize: t => t,
    language: async () => 'de'
  }
})
afterEach(() => vi.unstubAllGlobals())

const run = (input: VaultTurnInput = INPUT) => runVaultTurn(input, new AbortController().signal, d => deltas.push(d), deps)

describe('Notiz-Wechsel über die Cloud (nachgebauter Anbieter)', () => {
  it('liefert die Antwort mit Quelle und Wegangabe; die Textstücke kommen einzeln an', async () => {
    const r = await run()
    expect(r.success).toBe(true)
    expect(r.result).toMatchObject({ kind: 'answer', answer: 'Das Budget beträgt 48.500 Euro [1].', route: 'cloud', routeLabel: 'OpenRouter · anbieter/modell' })
    expect(r.result!.report?.usedSources).toEqual([1])
    expect(r.result!.sources[0].fileRel).toBe('Projekte/Umzug Serverraum.md')
    expect(deltas).toEqual(['Das Budget beträgt 48.500 Euro ', '[1].'])
  })

  it('an den Anbieter gehen genau: Modell, Systemtext mit den Auszügen, die Frage — sonst nichts', async () => {
    await run()
    expect(sent).toHaveLength(1)
    const { url, headers, body } = sent[0]
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions')
    expect(headers.authorization).toBe('Bearer TESTSCHLUESSEL')
    expect(Object.keys(body).sort()).toEqual(['messages', 'model', 'stream', 'transforms'])
    expect(body.model).toBe('anbieter/modell')
    expect(body.stream).toBe(true)
    expect(body.messages.map(m => m.role)).toEqual(['system', 'user'])
    expect(body.messages[1].content).toBe(INPUT.question)
    const system = String(body.messages[0].content)
    expect(system).toContain(EXCERPT)
    expect(system).toContain('[1] Umzug Serverraum › Stand')
    // Kein Vault-Pfad, kein Werkzeug, kein Verlauf.
    expect(JSON.stringify(body)).not.toContain('/vault/a')
    expect(body).not.toHaveProperty('tools')
  })

  it('ohne Freigabe petrol-vault erreicht NICHTS den Anbieter', async () => {
    allowed = false
    const r = await run()
    expect(r).toEqual({ success: false, error: VAULT_TURN_ERRORS.cloudNotAllowed })
    expect(sent).toHaveLength(0)
  })

  it('wird die Freigabe nach der Suche entzogen, erreicht nichts den Anbieter', async () => {
    deps.query = async () => { allowed = false; return found([hit(EXCERPT, 'Projekte/Umzug Serverraum.md')]) }
    const r = await run()
    expect(r).toEqual({ success: false, error: VAULT_TURN_ERRORS.cloudNotAllowed })
    expect(sent).toHaveLength(0)
  })

  it('nichts gefunden: kein Aufruf beim Anbieter', async () => {
    deps.query = async () => found([], 0.2)
    const r = await run()
    expect(r.result?.kind).toBe('not-found')
    expect(sent).toHaveLength(0)
  })

  it('Fehler des Anbieters ist ein Fehler, keine Antwort', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: { message: 'Insufficient credits', code: 402 } }), { status: 402 })))
    const r = await run()
    expect(r.success).toBe(false)
    expect(r.result).toBeUndefined()
    expect(r.error).toBeTruthy()
  })
})

describe('Folgefrage über die Cloud (nachgebauter Anbieter)', () => {
  it('der Umschreib-Aufruf schickt nur die frühere FRAGE — keinen Auszug, keine Antwort', async () => {
    replies = [['Was kostet die Kaffeemaschine im Jour fixe?'], ['Sie kostet 349 Euro [1].']]
    deps.query = async (_v, q) => q.includes('Jour fixe')
      ? found([hit(OTHER_NOTE, 'Besprechungen/Jour fixe.md')], 0.8)
      : found([], 0.3)
    const r = await run({ ...INPUT, question: 'Was kostet die Kaffeemaschine dort?', history: [{ question: 'Was wurde im Jour fixe beschlossen?' }] })
    expect(r.result).toMatchObject({ kind: 'answer', query: 'Was kostet die Kaffeemaschine im Jour fixe?' })
    expect(sent).toHaveLength(2)
    const rewrite = JSON.stringify(sent[0].body.messages)
    expect(rewrite).toContain('Was wurde im Jour fixe beschlossen?')
    expect(rewrite).toContain('Was kostet die Kaffeemaschine dort?')
    // Im Umschreib-Aufruf steht kein Notizinhalt.
    expect(rewrite).not.toContain('349 Euro')
    expect(rewrite).not.toContain(EXCERPT)
    // Erst der Antwort-Aufruf trägt den Auszug.
    expect(String(sent[1].body.messages[0].content)).toContain(OTHER_NOTE)
    expect(sent[1].body.messages[1].content).toBe('Was kostet die Kaffeemaschine im Jour fixe?')
  })

  it('ohne Verlauf (Schalter aus) gibt es genau EINEN Aufruf beim Anbieter', async () => {
    await run({ ...INPUT, history: [] })
    expect(sent).toHaveLength(1)
  })
})
