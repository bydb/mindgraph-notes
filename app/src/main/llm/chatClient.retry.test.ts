// Vertragstest des Netz-Retrys in chatFetch (30.07.2026).
//
// Anlass: ein `net::ERR_NETWORK_IO_SUSPENDED` mitten in einem Notiz-Agent-Lauf (OpenRouter)
// hat die komplette Recherche gekostet — Chromium räumt Verbindungen ab, wenn der Rechner
// schläft oder das Netz wechselt. Genau EIN Wiederholungsversuch, und nur bei eindeutigen
// Verbindungsabbrüchen: HTTP-Antworten (429/402) müssen im normalen Fehlerpfad bleiben,
// sonst verdoppelt ein Rate-Limit still die Kosten.
//
// vitest-v4-Falle (im Projekt schon einmal getroffen): ein vi.fn(), dessen gespeichertes
// Ergebnis eine Rejection ist, meldet vitest als unhandled rejection — und zwar auch dann,
// wenn der Code sie sauber fängt. Deshalb hier KEIN geteiltes Mock-State: jeder Test setzt
// seine eigene Implementierung, und gezählt wird über einen lokalen Zähler statt über
// `netFetch.mock.calls`.

import { describe, it, expect, vi, afterEach } from 'vitest'

const netFetch = vi.fn()
vi.mock('electron', () => ({ net: { fetch: (...args: unknown[]) => netFetch(...args) } }))

import { chat, chatWithTools, streamCloudChat, CHAT_RETRY_DELAY_MS, errorChainText, errorInOkBody } from './chatClient'

const OPTS = { telemetryModule: 'chat' as const, backend: 'openrouter' as const, openrouterApiKey: 'k', openrouterModel: 'moonshotai/kimi-k3' }
const MSGS = [{ role: 'user' as const, content: 'hi' }]

function okResponse(text = 'fertig'): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content: text } }] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  })
}

function errorResponse(status: number, body: string): Response {
  return new Response(body, { status, headers: { 'Content-Type': 'application/json' } })
}

const call = (opts: Record<string, unknown> = {}) => chatWithTools(MSGS, [], { ...OPTS, ...opts })

/**
 * Verdrahtet net.fetch für EINEN Test und liefert den Aufrufzähler.
 * `respond` bekommt die 1-basierte Versuchsnummer und wirft oder antwortet.
 */
function arm(respond: (attempt: number) => Response): { attempts: () => number } {
  let attempts = 0
  netFetch.mockImplementation(async () => respond(++attempts))
  return { attempts: () => attempts }
}

const netError = (message: string, cause?: unknown): never => {
  throw Object.assign(new Error(message), cause ? { cause } : {})
}

afterEach(() => vi.useRealTimers())

describe('chatFetch — Retry bei transienten Netzabbrüchen', () => {
  it('wiederholt EINMAL und liefert dann das Ergebnis', async () => {
    const net = arm(a => (a === 1 ? netError('net::ERR_NETWORK_IO_SUSPENDED') : okResponse('nach dem Aussetzer')))

    vi.useFakeTimers()
    const p = call()
    await vi.advanceTimersByTimeAsync(CHAT_RETRY_DELAY_MS + 10)
    const res = await p

    expect(res.text).toBe('nach dem Aussetzer')
    expect(net.attempts()).toBe(2)
  })

  it('wiederholt NICHT mehr als einmal und erklärt den zweiten Fehlschlag verständlich', async () => {
    const net = arm(() => netError('net::ERR_NETWORK_CHANGED'))

    vi.useFakeTimers()
    const p = call()
    // Die Erwartung VOR dem Timer-Vorlauf verdrahten, sonst gilt die Rejection als unhandled.
    const assertion = expect(p).rejects.toThrow(/Netzwerkverbindung wurde während der Anfrage unterbrochen/)
    await vi.advanceTimersByTimeAsync(CHAT_RETRY_DELAY_MS + 10)
    await assertion

    expect(net.attempts()).toBe(2)
  })

  it('erkennt den Abbruchgrund auch in error.cause', async () => {
    const net = arm(a => (a === 1 ? netError('fetch failed', 'ECONNRESET') : okResponse()))

    vi.useFakeTimers()
    const p = call()
    await vi.advanceTimersByTimeAsync(CHAT_RETRY_DELAY_MS + 10)
    await p

    expect(net.attempts()).toBe(2)
  })
})

// Der Grund liegt bei fetch fast nie oben: `TypeError: fetch failed` mit dem echten
// Chromium-/Socket-Fehler als cause, teils zwei Ebenen tief oder als AggregateError.
// Genau hier hätte die erste Fassung (nur eine cause-Ebene) den Retry verpasst.
describe('errorChainText — der Grund steckt in der Kette', () => {
  it('findet den Grund zwei cause-Ebenen tief', () => {
    const inner = new Error('net::ERR_NETWORK_IO_SUSPENDED')
    const mid = Object.assign(new Error('fetch failed'), { cause: inner })
    const outer = Object.assign(new TypeError('fetch failed'), { cause: mid })
    expect(errorChainText(outer)).toContain('ERR_NETWORK_IO_SUSPENDED')
  })

  it('findet den Grund in AggregateError.errors', () => {
    const agg = Object.assign(new AggregateError([new Error('ECONNREFUSED'), new Error('ECONNRESET')], 'alle Adressen'), {})
    expect(errorChainText(agg)).toContain('ECONNRESET')
  })

  it('bricht bei zyklischer cause-Kette ab, statt zu hängen', () => {
    const a = new Error('a') as Error & { cause?: unknown }
    const b = Object.assign(new Error('b'), { cause: a })
    a.cause = b
    expect(errorChainText(a)).toBe('a | b')
  })

  it('verträgt Nicht-Error-Werte', () => {
    expect(errorChainText('net::ERR_NETWORK_CHANGED')).toBe('net::ERR_NETWORK_CHANGED')
    expect(errorChainText(null)).toBe('')
  })
})

describe('chatFetch — Retry greift auch bei verschachteltem Grund', () => {
  it('wiederholt, wenn der Abbruchgrund zwei Ebenen tief liegt', async () => {
    const net = arm(a => {
      if (a > 1) return okResponse()
      const inner = new Error('net::ERR_NETWORK_IO_SUSPENDED')
      const mid = Object.assign(new Error('fetch failed'), { cause: inner })
      throw Object.assign(new TypeError('fetch failed'), { cause: mid })
    })

    vi.useFakeTimers()
    const p = call()
    await vi.advanceTimersByTimeAsync(CHAT_RETRY_DELAY_MS + 10)
    await p

    expect(net.attempts()).toBe(2)
  })
})

// DER Fehler aus 0.10.31 (Praxistest 30.07., kimi-k3): Der Retry prüfte das KOMBINIERTE
// Signal aus Nutzer-Abbruch UND internem Timeout. Schläft der Rechner länger als das
// Zeitfenster (Notiz-Agent: 10 Minuten), ist das Timeout beim Aufwachen längst abgelaufen —
// der Retry sprang nie an, und der rohe `net::ERR_NETWORK_IO_SUSPENDED` landete beim Nutzer.
// Nur der NUTZER-Abbruch darf die Wiederholung verhindern; das Zeitfenster wird pro Versuch
// neu aufgezogen.
describe('chatFetch — abgelaufenes Timeout blockiert den Retry NICHT', () => {
  it('wiederholt nach einem Netzabbruch, obwohl das Zeitfenster verstrichen ist', async () => {
    const signals: AbortSignal[] = []
    let attempts = 0
    netFetch.mockImplementation(async (_url: string, init: RequestInit) => {
      signals.push(init.signal as AbortSignal)
      if (++attempts === 1) throw new Error('net::ERR_NETWORK_IO_SUSPENDED')
      return okResponse('nach dem Aufwachen')
    })

    // timeoutMs bewusst winzig: das Zeitfenster des ERSTEN Versuchs ist beim Retry sicher
    // abgelaufen — genau die Lage nach einem Ruhezustand.
    const p = chatWithTools(MSGS, [], { ...OPTS, timeoutMs: 5 })
    const res = await p

    expect(res.text).toBe('nach dem Aufwachen')
    expect(attempts).toBe(2)
    // Beweis, dass der zweite Versuch ein FRISCHES Zeitfenster bekam:
    expect(signals[1]).not.toBe(signals[0])
    expect(signals[1].aborted).toBe(false)
  })
})

describe('chatFetch — was NICHT wiederholt wird', () => {
  it('ein Rate-Limit (429) ist eine HTTP-Antwort — genau ein Request, klare Meldung', async () => {
    const net = arm(() => errorResponse(429, JSON.stringify({ error: { message: 'rate limited' } })))
    await expect(call()).rejects.toThrow(/rate-limitiert \(429\)/)
    expect(net.attempts()).toBe(1)
  })

  it('ein Rate-Limit im KÖRPER einer 200-Antwort ist ein Fehler, keine leere Modellantwort', async () => {
    // So meldet OpenRouter eine Drosselung beim Modellanbieter (real, 12.11.2026).
    const body = JSON.stringify({ id: 'gen-1', error: { message: 'temporarily rate-limited upstream', code: 429, metadata: { error_type: 'rate_limit_exceeded' } } })
    const net = arm(() => errorResponse(200, body))
    await expect(call()).rejects.toThrow(/rate-limitiert \(429\)/)
    expect(net.attempts()).toBe(1)
    arm(() => errorResponse(200, body))
    await expect(chat(MSGS, OPTS)).rejects.toThrow(/rate-limitiert \(429\)/)
  })

  it('andere Fehler im Körper nennen die Meldung des Anbieters; eine Antwort mit Inhalt bleibt eine Antwort', async () => {
    arm(() => errorResponse(200, JSON.stringify({ error: { message: 'Provider returned error', code: 503 } })))
    await expect(call()).rejects.toThrow(/503: Provider returned error/)
    arm(() => errorResponse(200, JSON.stringify({ error: 'kaputt' })))
    await expect(call()).rejects.toThrow(/502/)
    expect(errorInOkBody({ choices: [{ message: { content: 'x' } }] })).toBeNull()
    expect(errorInOkBody({ error: { code: 429 }, choices: [{ message: { content: 'x' } }] })).toBeNull()
    expect(errorInOkBody({ error: null, choices: [] })).toBeNull()
    expect(errorInOkBody({ error: { code: 'abc' } })?.status).toBe(502)
  })

  it('erschöpftes Guthaben (402) wird nicht wiederholt', async () => {
    const net = arm(() => errorResponse(402, '{}'))
    await expect(call()).rejects.toThrow(/402/)
    expect(net.attempts()).toBe(1)
  })

  it('ein nicht-transienter Netzfehler wird durchgereicht, nicht wiederholt', async () => {
    const net = arm(() => netError('net::ERR_CERT_AUTHORITY_INVALID'))
    await expect(call()).rejects.toThrow(/ERR_CERT_AUTHORITY_INVALID/)
    expect(net.attempts()).toBe(1)
  })

  it('bereits abgebrochenes Signal: kein zweiter Versuch', async () => {
    const ac = new AbortController()
    ac.abort()
    const net = arm(() => netError('net::ERR_NETWORK_IO_SUSPENDED'))
    await expect(call({ signal: ac.signal })).rejects.toThrow(/ERR_NETWORK_IO_SUSPENDED/)
    expect(net.attempts()).toBe(1)
  })

  it('Abbruch WÄHREND der Wartezeit verhindert den zweiten Versuch', async () => {
    const ac = new AbortController()
    const net = arm(() => netError('net::ERR_NETWORK_IO_SUSPENDED'))

    vi.useFakeTimers()
    const p = call({ signal: ac.signal })
    const assertion = expect(p).rejects.toThrow(/ERR_NETWORK_IO_SUSPENDED/)
    // Erster Versuch ist gescheitert, die 1,5 s laufen — jetzt bricht der Nutzer ab.
    await vi.advanceTimersByTimeAsync(CHAT_RETRY_DELAY_MS / 2)
    ac.abort()
    await vi.advanceTimersByTimeAsync(CHAT_RETRY_DELAY_MS)
    await assertion

    expect(net.attempts()).toBe(1)
  })
})

describe('Cloud-Streaming — Fehler im Strom (Codex F12)', () => {
  const sse = (...events: string[]): Response =>
    new Response(events.map(e => `data: ${e}\n\n`).join(''), { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
  const piece = (t: string) => JSON.stringify({ choices: [{ delta: { content: t } }] })
  const limited = JSON.stringify({ error: { code: 429, message: 'temporarily rate-limited upstream' } })
  const stream = (res: Response) => {
    vi.stubGlobal('fetch', vi.fn(async () => res))
    const tokens: string[] = []
    const p = streamCloudChat([{ role: 'user', content: 'hi' }], { backend: 'openrouter', apiKey: 'k', model: 'm/x', telemetryModule: 'chat' }, t => tokens.push(t))
    return { p, tokens }
  }
  afterEach(() => vi.unstubAllGlobals())

  it('ein Fehler-Ereignis ohne Text ist ein Fehler, keine leere Antwort', async () => {
    await expect(stream(sse(limited)).p).rejects.toThrow(/rate-limitiert \(429\)/)
  })

  it('ein Fehler NACH Textstücken meldet die Antwort als unvollständig', async () => {
    const { p, tokens } = stream(sse(piece('Hallo '), piece('Welt'), limited))
    await expect(p).rejects.toThrow(/rate-limitiert \(429\).*unvollständig/)
    expect(tokens.join('')).toBe('Hallo Welt') // was schon kam, wurde gezeigt — aber nicht als fertig gemeldet
  })

  it('ein JSON-Körper mit Fehler statt eines Stroms wird erkannt', async () => {
    const res = new Response(JSON.stringify({ id: 'gen', error: { code: 503, message: 'Provider returned error' } }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    await expect(stream(res).p).rejects.toThrow(/503: Provider returned error/)
  })

  it('ein gewöhnlicher Strom bleibt eine Antwort', async () => {
    await expect(stream(sse(piece('Hallo '), piece('Welt'), '[DONE]')).p).resolves.toBe('Hallo Welt')
  })
})

describe('LLMBase: 503 model_temporarily_unavailable', () => {
  const LLMBASE = { backend: 'llmbase' as const, llmbaseApiKey: 'k', llmbaseModel: 'deepseek/deepseek-v4.1-flash' }
  const body = JSON.stringify({ error: { message: 'The requested model is temporarily unavailable. Please retry shortly.', type: 'server_error', code: 'model_temporarily_unavailable' } })

  it('nennt den möglichen Überlauf statt nur „gleich nochmal" — und wiederholt nicht still', async () => {
    const net = arm(() => errorResponse(503, body))
    await expect(call(LLMBASE)).rejects.toThrow(/größer als das Kontextfenster/)
    expect(net.attempts()).toBe(1)
  })

  it('andere 503 und OpenRouter bleiben beim allgemeinen Text', async () => {
    arm(() => errorResponse(503, body))
    await expect(call()).rejects.toThrow(/OpenRouter API 503: The requested model is temporarily unavailable/)
    arm(() => errorResponse(503, JSON.stringify({ error: { message: 'Wartung' } })))
    await expect(call(LLMBASE)).rejects.toThrow(/LLMBase API 503: Wartung/)
  })
})

// Prüfung vor JEDEM Sendeversuch (petrol-chat-vault-wissen.md, Codex F16): Lernkarten aus
// Notiz-Antworten hängen hier die Freigabe 'petrol-vault' ein. Ohne sie ging der schon gebaute
// Request nach einem Verbindungsabbruch 1,5 s später erneut hinaus — auch nach einem Widerruf.
describe('chatFetch — beforeEachSend', () => {
  it('läuft vor dem ersten Versuch UND vor der Wiederholung', async () => {
    const net = arm(a => (a === 1 ? netError('net::ERR_NETWORK_IO_SUSPENDED') : okResponse('zweiter Versuch')))
    let checks = 0
    vi.useFakeTimers()
    const p = chat(MSGS, { ...OPTS, beforeEachSend: async () => { checks++ } })
    await vi.advanceTimersByTimeAsync(CHAT_RETRY_DELAY_MS + 10)
    expect((await p).text).toBe('zweiter Versuch')
    expect(checks).toBe(2)
    expect(net.attempts()).toBe(2)
  })

  it('wird die Freigabe in der Wiederholungspause entzogen, gibt es keinen zweiten Versand', async () => {
    const net = arm(() => netError('net::ERR_NETWORK_IO_SUSPENDED'))
    let allowed = true
    vi.useFakeTimers()
    const p = chat(MSGS, { ...OPTS, beforeEachSend: async () => { if (!allowed) throw new Error('nicht mehr freigegeben') } })
    const settled = p.then(() => 'ok', e => (e as Error).message)
    // Erster Versuch scheitert am Netz; in der Pause wird widerrufen.
    await vi.advanceTimersByTimeAsync(10)
    allowed = false
    await vi.advanceTimersByTimeAsync(CHAT_RETRY_DELAY_MS + 10)
    expect(await settled).toBe('nicht mehr freigegeben')
    expect(net.attempts()).toBe(1)
  })

  it('wirft sie schon vor dem ersten Versuch, geht gar nichts hinaus', async () => {
    const net = arm(() => okResponse())
    await expect(chat(MSGS, { ...OPTS, beforeEachSend: async () => { throw new Error('gesperrt') } })).rejects.toThrow('gesperrt')
    expect(net.attempts()).toBe(0)
  })
})
