import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const chat = vi.fn()
vi.mock('./chatClient', () => ({ chat: (...a: unknown[]) => chat(...a), friendlyLmStudioError: (status: number, _b: string, model: string, name: string) => `${name} ${status} ${model}` }))

import { activeServerRoute, selectedServerRuntime, serverNameForUrl, configureLocalRuntime, serverComplete, serverStream, sameServerRoute, assertRuntimeUnchanged, LocalRuntimeError } from './localRuntime'

const llamacpp = { ollama: { backend: 'lm-studio', localServer: 'llamacpp', lmStudioPort: 8080, selectedModel: 'qwen4-35b-a3b' } }
const lmstudio = { ollama: { backend: 'lm-studio', localServer: 'lmstudio', lmStudioPort: 1234, selectedModel: 'qwen/qwen3.5-4b' } }
const polystrata = { ollama: { backend: 'lm-studio', localServer: 'polystrata', lmStudioPort: 8080, selectedModel: 'inkling-2-mini', localOnly: true } }

beforeEach(() => { chat.mockReset() })
afterEach(() => { configureLocalRuntime(null) })

describe('activeServerRoute', () => {
  it('ist ohne Konfiguration und bei Ollama null', async () => {
    expect(await activeServerRoute('Test')).toBeNull()
    configureLocalRuntime(async () => ({ ollama: { backend: 'ollama', selectedModel: 'qwen3.8:27b-mlx' } }))
    expect(await activeServerRoute('Test')).toBeNull()
  })

  it('liefert für einen lokalen Server dessen Standardmodell auf 127.0.0.1', async () => {
    configureLocalRuntime(async () => lmstudio)
    const route = await activeServerRoute('Die Mail-Analyse')
    expect(route?.model).toBe('qwen/qwen3.5-4b')
    expect(route?.chatOptions).toMatchObject({ backend: 'lmstudio', lmstudioUrl: 'http://127.0.0.1:1234', lmstudioModel: 'qwen/qwen3.5-4b', lmstudioServerName: 'LM Studio' })
  })

  it('trägt mit PolyStrata auch das Gehirn, auch bei „KI nur auf diesem Rechner“', async () => {
    configureLocalRuntime(async () => polystrata)
    const route = await activeServerRoute('Das Gehirn')
    expect(route?.runtime.kind).toBe('polystrata')
    expect(route?.chatOptions.lmstudioUrl).toBe('http://127.0.0.1:8080')
  })

  it('schickt jedem Server nur, was er versteht', async () => {
    configureLocalRuntime(async () => llamacpp)
    expect((await activeServerRoute('Test'))?.chatOptions).toMatchObject({ lmstudioNoThink: true, lmstudioJsonMode: true, lmstudioExtraTokens: 0 })
    configureLocalRuntime(async () => polystrata)
    const ps = (await activeServerRoute('Test'))!.chatOptions
    expect(ps).toMatchObject({ lmstudioNoThink: true, lmstudioJsonMode: true })
    expect(ps.lmstudioExtraTokens).toBeGreaterThan(0)
    configureLocalRuntime(async () => lmstudio)
    const lm = (await activeServerRoute('Test'))!.chatOptions
    // LM Studio lehnt response_format json_object mit 400 ab (agy F03).
    expect(lm).toMatchObject({ lmstudioNoThink: false, lmstudioJsonMode: false })
    expect(lm.lmstudioExtraTokens).toBeGreaterThan(0)
  })

  it('meldet einen gewählten Server ohne Modell, statt Ollama zu nehmen', async () => {
    configureLocalRuntime(async () => ({ ollama: { backend: 'lm-studio', localServer: 'llamacpp', lmStudioPort: 8080, selectedModel: '' } }))
    await expect(activeServerRoute('Das Gehirn')).rejects.toBeInstanceOf(LocalRuntimeError)
  })

  it('nimmt bei unlesbaren Einstellungen nicht Ollama an (agy F01)', async () => {
    configureLocalRuntime(async () => { throw new Error('EACCES') })
    await expect(activeServerRoute('Das Gehirn')).rejects.toThrow(/nicht lesen/)
    await expect(selectedServerRuntime('Die Plugin-Aktion')).rejects.toBeInstanceOf(LocalRuntimeError)
  })
})

describe('serverComplete', () => {
  it('schickt die Optionen der Route mit und wirft bei leerer Antwort', async () => {
    configureLocalRuntime(async () => llamacpp)
    const route = (await activeServerRoute('Test'))!
    chat.mockResolvedValue({ text: '  Antwort ', backend: 'lmstudio' })
    expect(await serverComplete(route, [{ role: 'user', content: 'x' }], { telemetryModule: 'brain', maxTokens: 800 })).toBe('Antwort')
    expect(chat.mock.calls[0][1]).toMatchObject({ backend: 'lmstudio', lmstudioModel: 'qwen4-35b-a3b', maxTokens: 800, telemetryModule: 'brain' })
    // Denktext fällt weg, bevor ein Aufrufer Werte daraus lesen kann (agy G01).
    chat.mockResolvedValue({ text: '<think>Relevanz ist nicht 1, eher 0.15</think>\n{"relevance": 0.15}', backend: 'lmstudio' })
    expect(await serverComplete(route, [{ role: 'user', content: 'x' }], { telemetryModule: 'brain' })).toBe('{"relevance": 0.15}')
    chat.mockResolvedValue({ text: '<think>nur gedacht</think>', backend: 'lmstudio' })
    await expect(serverComplete(route, [{ role: 'user', content: 'x' }], { telemetryModule: 'brain' })).rejects.toThrow(/leere Antwort/)
    chat.mockResolvedValue({ text: '   ', backend: 'lmstudio' })
    await expect(serverComplete(route, [{ role: 'user', content: 'x' }], { telemetryModule: 'brain' })).rejects.toThrow(/leere Antwort/)
  })
})

// Fragen an die Notizen und an ein Projekt (13.12.2026): Antwort als Textstrom über den Serverweg.
describe('serverStream', () => {
  const sse = (...lines: string[]) => new Response(lines.map(l => `data: ${l}\n\n`).join(''), { status: 200 })
  afterEach(() => { vi.unstubAllGlobals() })

  it('sendet an 127.0.0.1 ohne Weiterleitung, stellt das Nachdenken ab und liefert die Textstücke', async () => {
    const fetchMock = vi.fn(async () => sse('{"choices":[{"delta":{"reasoning_content":"denke"}}]}', '{"choices":[{"delta":{"content":"Am 12. "}}]}', '{"choices":[{"delta":{"content":"März [1]."}}]}', '[DONE]'))
    vi.stubGlobal('fetch', fetchMock)
    configureLocalRuntime(async () => llamacpp)
    const route = (await activeServerRoute('Fragen an die Notizen'))!
    const deltas: string[] = []
    const text = await serverStream(route, [{ role: 'user', content: 'Wann?' }], { signal: new AbortController().signal, onDelta: d => deltas.push(d), telemetryModule: 'vault-rag' })
    expect(text).toBe('Am 12. März [1].')
    expect(deltas).toEqual(['Am 12. ', 'März [1].'])
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('http://127.0.0.1:8080/v1/chat/completions')
    expect(init.redirect).toBe('error')
    expect(JSON.parse(String(init.body))).toMatchObject({ model: 'qwen4-35b-a3b', stream: true, chat_template_kwargs: { enable_thinking: false } })
  })

  it('schickt LM Studio den Abschalter nicht und meldet einen Serverfehler mit Namen', async () => {
    const fetchMock = vi.fn(async () => new Response('kaputt', { status: 500 }))
    vi.stubGlobal('fetch', fetchMock)
    configureLocalRuntime(async () => lmstudio)
    const route = (await activeServerRoute('Fragen an die Notizen'))!
    await expect(serverStream(route, [{ role: 'user', content: 'x' }], { signal: new AbortController().signal, onDelta: () => undefined, telemetryModule: 'vault-rag' })).rejects.toThrow('LM Studio 500')
    expect(JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body))).not.toHaveProperty('chat_template_kwargs')
  })

  const ask = async (settings: Record<string, unknown>, onDelta: (d: string) => void = () => undefined, signal = new AbortController().signal) => {
    configureLocalRuntime(async () => settings)
    const route = (await activeServerRoute('Fragen an die Notizen'))!
    return serverStream(route, [{ role: 'user', content: 'x' }], { signal, onDelta, telemetryModule: 'vault-rag' })
  }

  it('hält Denktext im Strom zurück und liefert den bereinigten Text (agy H01)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => sse('{"choices":[{"delta":{"content":"<thi"}}]}', '{"choices":[{"delta":{"content":"nk>geheim</think>Antwort"}}]}', '{"choices":[{"delta":{"content":" [1]."}}]}', '[DONE]')))
    const deltas: string[] = []
    expect(await ask(lmstudio, d => deltas.push(d))).toBe('Antwort [1].')
    expect(deltas.join('')).toBe('Antwort [1].')
  })

  it('eine Antwort nur aus Denktext ist ein Fehler, kein leerer Erfolg (agy H04)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => sse('{"choices":[{"delta":{"reasoning_content":"denke"}}]}', '{"choices":[{"delta":{"content":"<think>nur das</think>"}}]}', '[DONE]')))
    const deltas: string[] = []
    await expect(ask(lmstudio, d => deltas.push(d))).rejects.toThrow('leere Antwort')
    expect(deltas).toEqual([])
  })

  it('nicht erreichbarer Server: Meldung nennt Server und Port statt „fetch failed“ (agy H04)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed') }))
    const err = await ask(polystrata).catch(e => e)
    expect(err).toBeInstanceOf(LocalRuntimeError)
    expect(err.message).toContain('PolyStrata')
    expect(err.message).toContain('8080')
    expect(err.message).not.toContain('fetch failed')
  })

  it('beendet den Strom, wenn der Aufrufer mittendrin wirft (agy H02)', async () => {
    let cancelled = false
    const body = new ReadableStream<Uint8Array>({
      pull(c) { c.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"Wort "}}]}\n\n')) },
      cancel() { cancelled = true }
    })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status: 200 })))
    await expect(ask(llamacpp, () => { throw new Error('Object has been destroyed') })).rejects.toThrow('destroyed')
    expect(cancelled).toBe(true)
  })

  it('ein Abbruch des Aufrufers bleibt ein Abbruch, keine „nicht erreichbar“-Meldung', async () => {
    const c = new AbortController()
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => { c.abort(); init.signal?.throwIfAborted(); return sse('[DONE]') }))
    const err = await ask(llamacpp, () => undefined, c.signal).catch(e => e)
    expect(err).not.toBeInstanceOf(LocalRuntimeError)
  })
})

describe('Laufzeit zwischen Entscheidung und Versand', () => {
  it('sameServerRoute: Ollama = Ollama, sonst Server, Adresse und Modell', async () => {
    configureLocalRuntime(async () => llamacpp)
    const a = await activeServerRoute('Test')
    configureLocalRuntime(async () => polystrata)
    const b = await activeServerRoute('Test')
    expect(sameServerRoute(null, null)).toBe(true)
    expect(sameServerRoute(a, a)).toBe(true)
    expect(sameServerRoute(a, null)).toBe(false)
    expect(sameServerRoute(null, a)).toBe(false)
    expect(sameServerRoute(a, b)).toBe(false)
  })

  it('assertRuntimeUnchanged wirft, wenn inzwischen gewechselt wurde — in beide Richtungen', async () => {
    configureLocalRuntime(async () => llamacpp)
    const decided = await activeServerRoute('Test')
    await expect(assertRuntimeUnchanged(decided, 'Fragen an die Notizen')).resolves.toBeUndefined()
    await expect(assertRuntimeUnchanged(null, 'Fragen an die Notizen')).rejects.toBeInstanceOf(LocalRuntimeError)
    configureLocalRuntime(async () => ({ ollama: { backend: 'ollama', selectedModel: 'qwen3.8:27b-mlx' } }))
    await expect(assertRuntimeUnchanged(decided, 'Fragen an die Notizen')).rejects.toBeInstanceOf(LocalRuntimeError)
    await expect(assertRuntimeUnchanged(null, 'Fragen an die Notizen')).resolves.toBeUndefined()
  })
})

describe('serverNameForUrl', () => {
  it('nennt den gewählten Server, wenn die Adresse passt', async () => {
    configureLocalRuntime(async () => llamacpp)
    const runtime = await selectedServerRuntime('Test')
    expect(await serverNameForUrl(runtime!.url)).toBe(runtime!.name)
    expect(runtime!.name).not.toBe('LM Studio')
  })

  it('bleibt offen bei fremder Adresse, bei Ollama und bei unlesbaren Einstellungen', async () => {
    configureLocalRuntime(async () => llamacpp)
    expect(await serverNameForUrl('http://127.0.0.1:1')).toBeUndefined()
    configureLocalRuntime(async () => ({}))
    expect(await serverNameForUrl('http://127.0.0.1:8080')).toBeUndefined()
    configureLocalRuntime(async () => { throw new Error('kaputt') })
    expect(await serverNameForUrl('http://127.0.0.1:8080')).toBeUndefined()
  })
})
