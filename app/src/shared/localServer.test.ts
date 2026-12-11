import { describe, it, expect } from 'vitest'
import { localServerName, localRuntimeName, parseLlamaCppProps } from './localServer'
import { resolveContextWindow, ASSUMED_CONTEXT_WINDOW } from './contextBudget'

describe('localServerName', () => {
  it('benennt die drei Server und fällt auf LM Studio zurück', () => {
    expect(localServerName('llamacpp')).toBe('llama.cpp')
    expect(localServerName('polystrata')).toBe('PolyStrata')
    expect(localServerName('lmstudio')).toBe('LM Studio')
    expect(localServerName(undefined)).toBe('LM Studio')
    expect(localServerName('etwas-neues')).toBe('LM Studio')
  })

  it('nennt Ollama, wenn der OpenAI-kompatible Weg nicht gewählt ist', () => {
    expect(localRuntimeName('ollama', 'llamacpp')).toBe('Ollama')
    expect(localRuntimeName('lm-studio', 'llamacpp')).toBe('llama.cpp')
    expect(localRuntimeName('lmstudio', undefined)).toBe('LM Studio')
  })
})

describe('parseLlamaCppProps', () => {
  it('liest das Fenster eines Slots', () => {
    expect(parseLlamaCppProps({ default_generation_settings: { n_ctx: 32768 }, total_slots: 1 })).toBe(32768)
  })

  it('gibt bei fremden oder unsinnigen Antworten null zurück', () => {
    expect(parseLlamaCppProps(null)).toBeNull()
    expect(parseLlamaCppProps('ok')).toBeNull()
    expect(parseLlamaCppProps({})).toBeNull()
    expect(parseLlamaCppProps({ default_generation_settings: {} })).toBeNull()
    expect(parseLlamaCppProps({ default_generation_settings: { n_ctx: '32768' } })).toBeNull()
    expect(parseLlamaCppProps({ default_generation_settings: { n_ctx: 0 } })).toBeNull()
    expect(parseLlamaCppProps({ default_generation_settings: { n_ctx: 1.5 } })).toBeNull()
  })
})

describe('resolveContextWindow mit Serverangabe', () => {
  it('übernimmt ein kleineres Serverfenster', () => {
    expect(resolveContextWindow('lmstudio', undefined, null, 8192)).toEqual({ tokens: 8192, source: 'server' })
  })

  it('deckelt ein größeres Serverfenster auf die bisherige Annahme', () => {
    expect(resolveContextWindow('lmstudio', undefined, null, 1_048_576)).toEqual({ tokens: ASSUMED_CONTEXT_WINDOW, source: 'server' })
  })

  it('bleibt ohne Serverangabe bei der Annahme', () => {
    expect(resolveContextWindow('lmstudio', undefined, null, null)).toEqual({ tokens: ASSUMED_CONTEXT_WINDOW, source: 'assumed' })
    expect(resolveContextWindow('lmstudio', undefined)).toEqual({ tokens: ASSUMED_CONTEXT_WINDOW, source: 'assumed' })
  })

  it('wendet die Serverangabe nur auf den OpenAI-kompatiblen lokalen Weg an', () => {
    expect(resolveContextWindow('ollama', 65536, null, 8192)).toEqual({ tokens: 65536, source: 'num_ctx' })
    expect(resolveContextWindow('openrouter', undefined, null, 8192).source).toBe('assumed')
  })
})
