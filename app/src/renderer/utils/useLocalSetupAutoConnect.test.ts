import { describe, it, expect, vi } from 'vitest'
vi.mock('../stores/uiStore', () => ({ useUIStore: Object.assign(() => undefined, { getState: () => ({ setOllama: () => undefined, ollama: {} }) }) }))
import { autoStartTarget, isLocalSetupPending, LOCAL_SETUP_PENDING_MAX_MS } from './useLocalSetupAutoConnect'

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
    expect(autoStartTarget({ ...base, localServer: 'lmstudio' }, 'darwin')).toBe(null)
  })
  it('startet nichts ohne Schalter, bei Ollama oder ausgeschalteter KI', () => {
    expect(autoStartTarget({ ...base, localServer: 'llamacpp', localServerAutoStart: false }, 'darwin')).toBe(null)
    expect(autoStartTarget({ ...base, backend: 'ollama', localServer: 'llamacpp' }, 'darwin')).toBe(null)
    expect(autoStartTarget({ ...base, enabled: false, localServer: 'llamacpp' }, 'darwin')).toBe(null)
    expect(autoStartTarget({ enabled: true, backend: 'lm-studio', localServer: 'llamacpp' }, 'darwin')).toBe(null)
  })
})
