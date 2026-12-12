import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const chat = vi.fn()
vi.mock('./chatClient', () => ({ chat: (...a: unknown[]) => chat(...a) }))

import { activeServerRoute, selectedServerRuntime, configureLocalRuntime, serverComplete, LocalRuntimeError } from './localRuntime'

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
