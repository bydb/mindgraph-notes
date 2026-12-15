import { describe, it, expect, vi, beforeEach } from 'vitest'
const store = vi.hoisted(() => ({ patches: [] as Array<Record<string, unknown>>, ollama: {} as Record<string, unknown> }))
vi.mock('../stores/uiStore', () => ({
  useUIStore: Object.assign(() => undefined, {
    getState: () => ({ setOllama: (p: Record<string, unknown>) => { store.patches.push(p) }, ollama: store.ollama })
  })
}))
import { autoStartTarget, clearLocalSetupPending, connectLlamaCpp, isLocalSetupPending, LOCAL_SETUP_PENDING_MAX_MS } from './useLocalSetupAutoConnect'
import { LLAMACPP_MODEL_ALIAS, type LlamaCppProbeResult } from '../../shared/llamacppSetup'

beforeEach(() => { store.patches.length = 0; store.ollama = {} })

describe('isLocalSetupPending', () => {
  it('gilt einen Tag lang und danach nicht mehr', () => {
    expect(isLocalSetupPending(1000, 1000 + 3 * 60 * 60 * 1000)).toBe(true)
    expect(isLocalSetupPending(1000, 1000 + LOCAL_SETUP_PENDING_MAX_MS)).toBe(false)
    expect(isLocalSetupPending(undefined)).toBe(false)
    expect(isLocalSetupPending(5000, 1000)).toBe(false)
  })
})

describe('autoStartTarget', () => {
  const base = { enabled: true, backend: 'lm-studio', localServerAutoStart: true }
  it('startet nur den selbst eingerichteten, noch gewählten Server auf der passenden Plattform', () => {
    expect(autoStartTarget({ ...base, localServer: 'llamacpp' }, 'darwin')).toBe('llamacpp')
    expect(autoStartTarget({ ...base, localServer: 'polystrata' }, 'win32')).toBe('polystrata')
    expect(autoStartTarget({ ...base, localServer: 'llamacpp' }, 'win32')).toBe(null)
    expect(autoStartTarget({ ...base, localServer: 'llamacpp' }, 'linux')).toBe('llamacpp')
    expect(autoStartTarget({ ...base, localServer: 'lmstudio' }, 'darwin')).toBe(null)
  })
  it('startet nichts ohne Schalter, bei Ollama oder ausgeschalteter KI', () => {
    expect(autoStartTarget({ ...base, localServer: 'llamacpp', localServerAutoStart: false }, 'darwin')).toBe(null)
    expect(autoStartTarget({ ...base, backend: 'ollama', localServer: 'llamacpp' }, 'darwin')).toBe(null)
    expect(autoStartTarget({ ...base, enabled: false, localServer: 'llamacpp' }, 'darwin')).toBe(null)
    expect(autoStartTarget({ enabled: true, backend: 'lm-studio', localServer: 'llamacpp' }, 'darwin')).toBe(null)
  })
})

describe('connectLlamaCpp (agy F03)', () => {
  const probe = (server: LlamaCppProbeResult['server']) => ({ port: 8080, server }) as LlamaCppProbeResult

  it('verbindet mit dem eigenen Server unter dem festen Modellnamen', () => {
    expect(connectLlamaCpp(probe({ reachable: true, models: ['bge-m3', LLAMACPP_MODEL_ALIAS] }), { ownServerOnly: true })).toBe(true)
    expect(store.patches[0]).toMatchObject({ backend: 'lm-studio', localServer: 'llamacpp', lmStudioPort: 8080, selectedModel: LLAMACPP_MODEL_ALIAS, localSetupPendingSince: undefined })
  })

  it('verbindet von selbst nicht mit einem fremden Programm auf dem Port', () => {
    expect(connectLlamaCpp(probe({ reachable: true, models: ['inkling-2-mini'] }), { ownServerOnly: true })).toBe(false)
    expect(store.patches).toHaveLength(0)
  })

  it('nimmt beim ausdrücklichen Klick das erste Chat-Modell, kein Einbettungsmodell', () => {
    expect(connectLlamaCpp(probe({ reachable: true, models: ['text-embedding-nomic-embed-text-v1.5', 'inkling-2-mini'] }))).toBe(true)
    expect(store.patches[0]).toMatchObject({ selectedModel: 'inkling-2-mini' })
  })

  it('verbindet nicht, solange der Server nicht bereit ist oder nur ein Einbettungsmodell meldet', () => {
    expect(connectLlamaCpp(probe({ reachable: false, models: [], loading: true }))).toBe(false)
    expect(connectLlamaCpp(probe({ reachable: true, models: ['text-embedding-nomic-embed-text-v1.5'] }))).toBe(false)
    expect(connectLlamaCpp(null)).toBe(false)
    expect(store.patches).toHaveLength(0)
  })
})

describe('clearLocalSetupPending', () => {
  it('beendet das Warten auf beide Einrichtungen', () => {
    store.ollama = { localSetupPendingSince: 5, polystrataPendingSince: undefined }
    clearLocalSetupPending()
    expect(store.patches).toEqual([{ localSetupPendingSince: undefined, polystrataPendingSince: undefined }])
  })
  it('schreibt nichts, wenn niemand wartet', () => {
    clearLocalSetupPending()
    expect(store.patches).toHaveLength(0)
  })
})
