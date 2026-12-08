// Gestreamte Cloud-Werkzeugaufrufe (agy F05, docs/codex-collab/agent-ausgabegrenze.md).
//
// Vorher lief der Notiz-Agent über die Cloud mit `stream: false`: bis zu 20 Minuten ohne ein
// Byte auf der Leitung, ohne Fortschritt, und „Abbrechen“ schloss nur den lokalen Socket.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const netFetch = vi.fn()
vi.mock('electron', () => ({
  net: { fetch: (...args: unknown[]) => netFetch(...args) },
  BrowserWindow: { getAllWindows: () => [] }
}))

import { chatWithTools, readToolCallStream, CHAT_RETRY_DELAY_MS, STREAM_IDLE_LIMIT_MS, StreamStalledError, StreamIncompleteError } from './chatClient'

const OPTS = { telemetryModule: 'chat' as const, backend: 'openrouter' as const, openrouterApiKey: 'k', openrouterModel: 'v/m' }
const MSGS = [{ role: 'user' as const, content: 'Los' }]
const TOOLS = [{ name: 'write_note', description: 'schreibt', parameters: { type: 'object', properties: {} } }]

const ev = (o: unknown) => `data: ${JSON.stringify(o)}\n\n`
const delta = (d: unknown, finish?: string) => ev({ choices: [{ delta: d, ...(finish ? { finish_reason: finish } : {}) }] })

/** Ereignisstrom; `chunkSize` zerteilt ihn absichtlich mitten in Zeilen. */
function sse(text: string, chunkSize = 0, failAfter = -1, failWith = 'net::ERR_CONNECTION_RESET'): Response {
  const bytes = new TextEncoder().encode(text)
  const size = chunkSize || bytes.length
  let pos = 0
  let sent = 0
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (failAfter >= 0 && sent >= failAfter) { controller.error(new Error(failWith)); return }
      if (pos >= bytes.length) { controller.close(); return }
      controller.enqueue(bytes.slice(pos, pos + size))
      pos += size
      sent++
    }
  })
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
}

const TOOL_STREAM =
  ': OPENROUTER PROCESSING\n\n' +
  delta({ role: 'assistant', content: '' }) +
  delta({ tool_calls: [{ index: 0, id: 'call_1', function: { name: 'write_note', arguments: '' } }] }) +
  delta({ tool_calls: [{ index: 0, function: { arguments: '{"title":"Über' } }] }) +
  delta({ tool_calls: [{ index: 0, function: { arguments: 'sicht","content":"Zeile 1\\nZeile 2"}' } }] }) +
  delta({}, 'tool_calls') +
  ev({ choices: [], usage: { prompt_tokens: 120, completion_tokens: 40 } }) +
  'data: [DONE]\n\n'

beforeEach(() => {
  netFetch.mockReset()
  vi.useRealTimers()
})

describe('readToolCallStream', () => {
  it('setzt Werkzeugaufruf, Abschlussgrund und Verbrauch aus den Stücken zusammen', async () => {
    const body = await readToolCallStream(sse(TOOL_STREAM))
    expect(body.choices?.[0].finish_reason).toBe('tool_calls')
    expect(body.usage).toEqual({ prompt_tokens: 120, completion_tokens: 40 })
    const call = body.choices?.[0].message?.tool_calls?.[0]
    expect(call?.id).toBe('call_1')
    expect(call?.function?.name).toBe('write_note')
    expect(JSON.parse(call!.function!.arguments!)).toEqual({ title: 'Übersicht', content: 'Zeile 1\nZeile 2' })
  })

  it('übersteht Stücke, die mitten in einer Zeile und mitten in einem Umlaut enden', async () => {
    const body = await readToolCallStream(sse(TOOL_STREAM, 7))
    expect(JSON.parse(body.choices![0].message!.tool_calls![0].function!.arguments!).title).toBe('Übersicht')
  })

  it('hält zwei Werkzeugaufrufe über ihren Index auseinander', async () => {
    const body = await readToolCallStream(sse(
      delta({ tool_calls: [{ index: 0, id: 'a', function: { name: 'read_note', arguments: '{"p":' } }] }) +
      delta({ tool_calls: [{ index: 1, id: 'b', function: { name: 'write_note', arguments: '{"t":' } }] }) +
      delta({ tool_calls: [{ index: 0, function: { arguments: '1}' } }] }) +
      delta({ tool_calls: [{ index: 1, function: { arguments: '2}' } }] }) + 'data: [DONE]\n\n'
    ))
    const calls = body.choices![0].message!.tool_calls!
    expect(calls.map(c => [c.id, c.function?.name, c.function?.arguments])).toEqual([
      ['a', 'read_note', '{"p":1}'], ['b', 'write_note', '{"t":2}']
    ])
  })

  it('sammelt Text und Denktext getrennt und meldet den Fortschritt', async () => {
    const seen: number[] = []
    const body = await readToolCallStream(
      sse(delta({ reasoning: 'überlege' }) + delta({ content: 'Hallo ' }) + delta({ content: 'Welt' }, 'stop'), 40),
      p => seen.push(p.receivedChars)
    )
    expect(body.choices![0].message).toMatchObject({ content: 'Hallo Welt', reasoning: 'überlege' })
    expect(seen.at(-1)).toBe('überlegeHallo Welt'.length)
  })

  it('macht aus einem Fehler-Ereignis einen Fehlerkörper und behält den Verbrauch', async () => {
    const body = await readToolCallStream(sse(
      delta({ content: 'halb' }) +
      ev({ error: { code: 429, message: 'temporarily rate-limited upstream' }, usage: { prompt_tokens: 9, completion_tokens: 1 } })
    ))
    expect(body.choices).toBeUndefined()
    expect(body.error).toMatchObject({ code: 429 })
    expect(body.usage).toEqual({ prompt_tokens: 9, completion_tokens: 1 })
  })
})

/** Strom, der nach dem ersten Stück verstummt, ohne zu enden. `cancelled` zeigt, ob er geschlossen wurde. */
function stalling(first: string): { res: Response; cancelled: () => boolean } {
  let cancelled = false
  let sent = false
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (!sent) { sent = true; controller.enqueue(new TextEncoder().encode(first)); return }
      return new Promise<void>(() => {})
    },
    cancel() { cancelled = true }
  })
  return { res: new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }), cancelled: () => cancelled }
}

describe('readToolCallStream — andere Stückelung als OpenAI (agy F17)', () => {
  it('trennt Aufrufe ohne index an der neuen Kennung', async () => {
    const body = await readToolCallStream(sse(
      delta({ tool_calls: [{ id: 'a', function: { name: 'read_note', arguments: '{"p":1}' } }] }) +
      delta({ tool_calls: [{ id: 'b', function: { name: 'write_note', arguments: '{"t":' } }] }) +
      delta({ tool_calls: [{ function: { arguments: '2}' } }] }, 'tool_calls')
    ))
    expect(body.choices![0].message!.tool_calls!.map(c => [c.id, c.function?.name, c.function?.arguments])).toEqual([
      ['a', 'read_note', '{"p":1}'], ['b', 'write_note', '{"t":2}']
    ])
  })

  it('trennt Aufrufe ohne index und ohne Kennung am neuen Namen', async () => {
    const body = await readToolCallStream(sse(
      delta({ tool_calls: [{ function: { name: 'read_note', arguments: '{"p":1}' } }, { function: { name: 'read_note', arguments: '{"p":2}' } }] }, 'tool_calls')
    ))
    expect(body.choices![0].message!.tool_calls!.map(c => c.function?.arguments)).toEqual(['{"p":1}', '{"p":2}'])
  })

  // agy F25: beides ist EIN Aufruf.
  it('hält eine spät gelieferte Kennung und einen Namen in zwei Stücken beim selben Aufruf', async () => {
    const late = await readToolCallStream(sse(
      delta({ tool_calls: [{ function: { name: 'write_note', arguments: '{"t":' } }] }) +
      delta({ tool_calls: [{ id: 'call_1', function: { arguments: '"A"}' } }] }, 'tool_calls')
    ))
    expect(late.choices![0].message!.tool_calls!.map(c => [c.id, c.function?.name, c.function?.arguments])).toEqual([['call_1', 'write_note', '{"t":"A"}']])
    const split = await readToolCallStream(sse(
      delta({ tool_calls: [{ id: 'call_1', function: { name: 'write' } }] }) +
      delta({ tool_calls: [{ function: { name: '_note', arguments: '{}' } }] }, 'tool_calls')
    ))
    expect(split.choices![0].message!.tool_calls!.map(c => [c.function?.name, c.function?.arguments])).toEqual([['write_note', '{}']])
  })

  it('nimmt Argumente als Objekt an und zählt den Fortschritt weiter als Zahl', async () => {
    const seen: number[] = []
    const body = await readToolCallStream(sse(
      delta({ tool_calls: [{ index: 0, id: 'a', function: { name: 'write_note', arguments: { title: 'T' } } }] }, 'tool_calls')
    ), p => seen.push(p.receivedChars))
    expect(body.choices![0].message!.tool_calls![0].function!.arguments).toBe('{"title":"T"}')
    expect(Number.isFinite(seen.at(-1))).toBe(true)
  })

  it('lässt ein leeres reasoning das gefüllte reasoning_content nicht verdecken', async () => {
    const body = await readToolCallStream(sse(delta({ reasoning: '', reasoning_content: 'gedacht' }) + delta({ content: 'x' }, 'stop')))
    expect(body.choices![0].message!.reasoning).toBe('gedacht')
  })
})

describe('vorzeitiges Strom-Ende (agy F18)', () => {
  it('ist ein Fehler, keine fertige Antwort', async () => {
    const half = delta({ tool_calls: [{ index: 0, id: 'c', function: { name: 'write_note', arguments: '{"title":"halb' } }] })
    await expect(readToolCallStream(sse(half))).rejects.toBeInstanceOf(StreamIncompleteError)
    await expect(readToolCallStream(sse(''))).rejects.toBeInstanceOf(StreamIncompleteError)
  })

  it('gilt mit [DONE] auch ohne Abschlussgrund als fertig', async () => {
    await expect(readToolCallStream(sse(delta({ content: 'fertig' }) + 'data: [DONE]\n\n'))).resolves.toMatchObject({ choices: [{ message: { content: 'fertig' } }] })
  })

  it('führt im Aufruf zu einer Wiederholung statt zu einem Werkzeugaufruf mit leeren Angaben', async () => {
    vi.useFakeTimers()
    let attempts = 0
    const half = delta({ tool_calls: [{ index: 0, id: 'c', function: { name: 'write_note', arguments: '{"title":"halb' } }] })
    netFetch.mockImplementation(async () => (++attempts === 1 ? sse(half) : sse(TOOL_STREAM)))
    const p = chatWithTools(MSGS, TOOLS, { ...OPTS, timeoutMs: 600_000 })
    await vi.advanceTimersByTimeAsync(CHAT_RETRY_DELAY_MS + 10)
    const res = await p
    expect(attempts).toBe(2)
    expect(res.toolCalls[0].arguments).toMatchObject({ title: 'Übersicht' })
  })
})

describe('eine Wiederholung über Aufbau und Strom (agy F19)', () => {
  it('macht nach Abriss vor den Kopfzeilen und Abriss im Strom keinen dritten Versuch', async () => {
    vi.useFakeTimers()
    let attempts = 0
    netFetch.mockImplementation(async () => {
      if (++attempts === 1) throw new Error('net::ERR_CONNECTION_RESET')
      return sse(TOOL_STREAM, 20, 2)
    })
    const p = chatWithTools(MSGS, TOOLS, { ...OPTS, timeoutMs: 600_000 })
    const failed = expect(p).rejects.toThrow(/auch der Wiederholungsversuch schlug fehl/)
    await vi.advanceTimersByTimeAsync(10_000)
    await failed
    expect(attempts).toBe(2)
  })

  it('nennt den Stillstand beim Namen statt eines Netzausfalls', async () => {
    vi.useFakeTimers()
    netFetch.mockImplementation(async () => stalling(delta({ content: 'halb' })).res)
    const p = chatWithTools(MSGS, TOOLS, { ...OPTS, timeoutMs: 1_200_000 })
    const failed = expect(p).rejects.toThrow(/Anbieter hat 120 Sekunden lang keine Daten mehr gesendet — auch der Wiederholungsversuch/)
    await vi.advanceTimersByTimeAsync(2 * STREAM_IDLE_LIMIT_MS + CHAT_RETRY_DELAY_MS + 1000)
    await failed
  })

  // agy F27: Die Petrol-Websuche ruft mit 120 s auf — genau der Stillstandsgrenze.
  it('lässt bei kurzer Zeitgrenze des Aufrufs noch Zeit für die Wiederholung nach einem Stillstand', async () => {
    vi.useFakeTimers()
    let attempts = 0
    netFetch.mockImplementation(async () => (++attempts === 1 ? stalling(delta({ content: 'halb' })).res : sse(TOOL_STREAM)))
    const p = chatWithTools(MSGS, TOOLS, { ...OPTS, timeoutMs: 120_000 })
    await vi.advanceTimersByTimeAsync(40_000 + CHAT_RETRY_DELAY_MS + 100)
    await expect(p).resolves.toMatchObject({ toolCalls: [{ name: 'write_note' }] })
    expect(attempts).toBe(2)
  })

  it('bricht die Pause vor der Wiederholung beim Abbrechen sofort ab', async () => {
    vi.useFakeTimers()
    const abort = new AbortController()
    let attempts = 0
    netFetch.mockImplementation(async () => { attempts++; return sse(TOOL_STREAM, 20, 2) })
    const p = chatWithTools(MSGS, TOOLS, { ...OPTS, timeoutMs: 600_000, signal: abort.signal })
    const failed = expect(p).rejects.toThrow()
    await vi.advanceTimersByTimeAsync(100)
    abort.abort()
    await vi.advanceTimersByTimeAsync(1)
    await failed
    expect(attempts).toBe(1)
  })
})

describe('stream_options abgelehnt (agy F21)', () => {
  it('sendet einmal ohne und merkt es sich für das Modell', async () => {
    const o = { ...OPTS, openrouterModel: 'v/ohne-usage-option' }
    const bodies = () => netFetch.mock.calls.map(c => JSON.parse((c[1] as RequestInit).body as string))
    netFetch.mockImplementation(async (_u: string, init: RequestInit) =>
      JSON.parse(init.body as string).stream_options
        ? new Response(JSON.stringify({ error: { message: 'Unsupported parameter: stream_options' } }), { status: 400 })
        : sse(delta({ content: 'fertig' }, 'stop'))
    )
    const first = await chatWithTools(MSGS, [], o)
    expect(first.text).toBe('fertig')
    expect(first.usage).toBeUndefined()
    await chatWithTools(MSGS, [], o)
    expect(bodies().map(b => !!b.stream_options)).toEqual([true, false, false])
  })
})

// Gemessen 08.12.2026, google/gemini-4-neon über OpenRouter: rund 200 s nur Lebenszeichen, dann
// das Fehler-Ereignis 504/timeout — das Modell liefert den Werkzeugaufruf erst am Stück.
describe('Modell liefert im Strom nichts bis zur Zeitüberschreitung', () => {
  const timeoutEvent = ': OPENROUTER PROCESSING\n\n' + ev({ choices: [], error: { code: 504, message: 'The operation was aborted', metadata: { error_type: 'timeout' } } })
  const plain = () => new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: 'am Stück' } }], usage: { prompt_tokens: 5, completion_tokens: 3 } }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  const bodies = () => netFetch.mock.calls.map(c => JSON.parse((c[1] as RequestInit).body as string))

  it('wiederholt einmal ohne Strom, meldet es und bleibt für das Modell dabei', async () => {
    const o = { ...OPTS, openrouterModel: 'v/liefert-am-stueck', timeoutMs: 600_000 }
    netFetch.mockImplementation(async (_u: string, init: RequestInit) => (JSON.parse(init.body as string).stream ? sse(timeoutEvent) : plain()))
    const progress: Array<{ unstreamed?: boolean }> = []
    const res = await chatWithTools(MSGS, TOOLS, { ...o, onStreamProgress: x => progress.push(x) })
    expect(res.text).toBe('am Stück')
    expect(res.promptTokens).toBe(5)
    expect(progress.some(x => x.unstreamed)).toBe(true)
    await chatWithTools(MSGS, TOOLS, o)
    expect(bodies().map(b => b.stream)).toEqual([true, false, false])
    expect(bodies()[1].stream_options).toBeUndefined()
  })

  it('fällt nicht zurück, wenn vor dem Fehler schon Inhalt kam', async () => {
    const o = { ...OPTS, openrouterModel: 'v/bricht-mittendrin', timeoutMs: 600_000 }
    netFetch.mockImplementation(async () => sse(delta({ content: 'halb' }) + ev({ choices: [], error: { code: 504, message: 'aborted', metadata: { error_type: 'timeout' } } })))
    await expect(chatWithTools(MSGS, TOOLS, o)).rejects.toThrow(/504/)
    expect(netFetch).toHaveBeenCalledTimes(1)
  })

  it('fällt bei anderen Fehlern im Strom nicht zurück', async () => {
    const o = { ...OPTS, openrouterModel: 'v/gedrosselt', timeoutMs: 600_000 }
    netFetch.mockImplementation(async () => sse(ev({ error: { code: 429, message: 'rate-limited' } })))
    await expect(chatWithTools(MSGS, TOOLS, o)).rejects.toThrow(/429/)
    expect(netFetch).toHaveBeenCalledTimes(1)
  })
})

describe('Stillstandsgrenze im Antwortstrom', () => {
  it('bricht ab und schließt den Strom, wenn kein Byte mehr kommt', async () => {
    vi.useFakeTimers()
    const s = stalling(delta({ content: 'halb' }))
    const p = readToolCallStream(s.res, undefined, 5_000)
    const failed = expect(p).rejects.toBeInstanceOf(StreamStalledError)
    await vi.advanceTimersByTimeAsync(5_100)
    await failed
    expect(s.cancelled()).toBe(true)
  })

  it('lässt einen langsamen Strom durch, solange Lebenszeichen kommen', async () => {
    vi.useFakeTimers()
    const parts = [': OPENROUTER PROCESSING\n\n', ': OPENROUTER PROCESSING\n\n', delta({ content: 'fertig' }, 'stop')]
    let i = 0
    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        if (i >= parts.length) { controller.close(); return }
        await new Promise(r => setTimeout(r, 4_000))
        controller.enqueue(new TextEncoder().encode(parts[i++]))
      }
    })
    const p = readToolCallStream(new Response(body, { status: 200 }), undefined, 5_000)
    await vi.advanceTimersByTimeAsync(20_000)
    await expect(p).resolves.toMatchObject({ choices: [{ message: { content: 'fertig' } }] })
  })

  it('führt im Aufruf zu genau einer Wiederholung', async () => {
    vi.useFakeTimers()
    let attempts = 0
    netFetch.mockImplementation(async () => (++attempts === 1 ? stalling(delta({ content: 'halb' })).res : sse(TOOL_STREAM)))
    const progress: Array<{ retry?: boolean }> = []
    const p = chatWithTools(MSGS, TOOLS, { ...OPTS, timeoutMs: 1_200_000, onStreamProgress: x => progress.push(x) })
    await vi.advanceTimersByTimeAsync(STREAM_IDLE_LIMIT_MS + CHAT_RETRY_DELAY_MS + 100)
    await expect(p).resolves.toMatchObject({ toolCalls: [{ name: 'write_note' }] })
    expect(attempts).toBe(2)
    expect(progress.some(x => x.retry)).toBe(true)
  })
})

describe('chatWithTools über die Cloud, gestreamt', () => {
  const bodyOf = (i: number) => JSON.parse((netFetch.mock.calls[i][1] as RequestInit).body as string)

  it('fordert den Strom samt Verbrauch an und liefert den Werkzeugaufruf wie bisher', async () => {
    netFetch.mockResolvedValue(sse(TOOL_STREAM, 11))
    const res = await chatWithTools(MSGS, TOOLS, { ...OPTS, maxTokens: 8192 })
    expect(bodyOf(0)).toMatchObject({ stream: true, stream_options: { include_usage: true } })
    expect(res.toolCalls).toEqual([{ id: 'call_1', name: 'write_note', arguments: { title: 'Übersicht', content: 'Zeile 1\nZeile 2' } }])
    expect(res.promptTokens).toBe(120)
    expect(res.outputCut).toBe(false)
  })

  it('erkennt die abgeschnittene Antwort auch im Strom', async () => {
    netFetch.mockResolvedValue(sse(
      delta({ tool_calls: [{ index: 0, id: 'c', function: { name: 'write_note', arguments: '{"title":"halb' } }] }) +
      delta({}, 'length') + ev({ choices: [], usage: { prompt_tokens: 5, completion_tokens: 8192 } })
    ))
    const res = await chatWithTools(MSGS, TOOLS, { ...OPTS, maxTokens: 8192 })
    expect(res.outputCut).toBe(true)
    expect(res.toolCalls[0]).toMatchObject({ name: 'write_note', arguments: {} })
  })

  it('liest auch einen Anbieter, der trotz Anforderung gewöhnliches JSON schickt', async () => {
    netFetch.mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: 'fertig' } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    await expect(chatWithTools(MSGS, [], OPTS)).resolves.toMatchObject({ text: 'fertig' })
  })

  it('meldet einen Fehler mitten im Strom verständlich statt eine halbe Antwort zu liefern', async () => {
    netFetch.mockResolvedValue(sse(delta({ content: 'halb' }) + ev({ error: { code: 429, message: 'temporarily rate-limited upstream' } })))
    await expect(chatWithTools(MSGS, [], OPTS)).rejects.toThrow(/429/)
  })

  it('streamt LM Studio nicht', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"data":[]}', { status: 200 })))
    netFetch.mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: 'lokal' } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    await chatWithTools(MSGS, [], { telemetryModule: 'chat', backend: 'lmstudio', lmstudioModel: 'm' })
    expect(bodyOf(0).stream).toBe(false)
    expect(bodyOf(0).stream_options).toBeUndefined()
    vi.unstubAllGlobals()
  })

  describe('Abriss mitten im Strom', () => {
    it('wiederholt genau einmal, meldet es und liefert die zweite Antwort', async () => {
      vi.useFakeTimers()
      let attempts = 0
      netFetch.mockImplementation(async () => (++attempts === 1 ? sse(TOOL_STREAM, 20, 2) : sse(TOOL_STREAM)))
      const progress: Array<{ retry?: boolean }> = []
      const p = chatWithTools(MSGS, TOOLS, { ...OPTS, timeoutMs: 600_000, onStreamProgress: x => progress.push(x) })
      await vi.advanceTimersByTimeAsync(CHAT_RETRY_DELAY_MS + 10)
      const res = await p
      expect(attempts).toBe(2)
      expect(progress.some(x => x.retry)).toBe(true)
      expect(res.toolCalls[0].name).toBe('write_note')
    })

    // Real, 08.12.2026: OpenRouter-Strom starb nach 190 s mit diesem Fehler, der Lauf war verloren.
    it('wiederholt auch nach einem Protokollfehler der langlebigen Verbindung', async () => {
      vi.useFakeTimers()
      let attempts = 0
      netFetch.mockImplementation(async () => (++attempts === 1 ? sse(TOOL_STREAM, 20, 2, 'net::ERR_QUIC_PROTOCOL_ERROR') : sse(TOOL_STREAM)))
      const p = chatWithTools(MSGS, TOOLS, { ...OPTS, timeoutMs: 600_000 })
      await vi.advanceTimersByTimeAsync(CHAT_RETRY_DELAY_MS + 10)
      await expect(p).resolves.toMatchObject({ toolCalls: [{ name: 'write_note' }] })
      expect(attempts).toBe(2)
    })

    it('wiederholt nicht, wenn vom Zeitfenster des Aufrufs kaum etwas übrig ist', async () => {
      let attempts = 0
      netFetch.mockImplementation(async () => { attempts++; return sse(TOOL_STREAM, 20, 2) })
      await expect(chatWithTools(MSGS, TOOLS, { ...OPTS, timeoutMs: 10_000 })).rejects.toThrow(/während der Anfrage unterbrochen \(.*\)\. Bitte/)
      expect(attempts).toBe(1)
    })

    it('wiederholt nicht nach einem Abbruch durch den Nutzer', async () => {
      const abort = new AbortController()
      let attempts = 0
      netFetch.mockImplementation(async () => { attempts++; abort.abort(); return sse(TOOL_STREAM, 20, 2) })
      await expect(chatWithTools(MSGS, TOOLS, { ...OPTS, timeoutMs: 600_000, signal: abort.signal })).rejects.toThrow()
      expect(attempts).toBe(1)
    })

    it('gibt nach dem zweiten Abriss eine verständliche Meldung', async () => {
      vi.useFakeTimers()
      netFetch.mockImplementation(async () => sse(TOOL_STREAM, 20, 2))
      const p = chatWithTools(MSGS, TOOLS, { ...OPTS, timeoutMs: 600_000 })
      const failed = expect(p).rejects.toThrow(/auch der Wiederholungsversuch schlug fehl/)
      await vi.advanceTimersByTimeAsync(CHAT_RETRY_DELAY_MS + 10)
      await failed
      expect(netFetch).toHaveBeenCalledTimes(2)
    })
  })
})
