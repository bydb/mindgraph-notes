import { describe, it, expect } from 'vitest'
import { localServerName, localRuntimeName, parseLlamaCppProps, classifyModelsResponse, embeddingsOverOllama, resolveAgentModel } from './localServer'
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

describe('classifyModelsResponse', () => {
  it('trennt „nicht erreichbar / lädt noch“ von „läuft ohne Modell“', () => {
    expect(classifyModelsResponse(false, null).state).toBe('unreachable') // HTTP 503 „Loading model“
    // HTTP 200 ohne Modellliste = anderes Programm auf dem Port: nicht endlos nachfragen.
    expect(classifyModelsResponse(true, null).state).toBe('empty')
    expect(classifyModelsResponse(true, { error: 'x' }).state).toBe('empty')
    expect(classifyModelsResponse(true, { data: [] })).toEqual({ state: 'empty', models: [] })
  })
  it('liest die Modellnamen und überspringt Unbrauchbares', () => {
    expect(classifyModelsResponse(true, { data: [{ id: 'qwen4-35b-a3b' }, { id: 7 }, null, { id: '' }] }))
      .toEqual({ state: 'ready', models: [{ name: 'qwen4-35b-a3b', size: 0 }] })
  })
})

describe('embeddingsOverOllama', () => {
  it('lässt nur ein echtes LM Studio selbst einbetten', () => {
    expect(embeddingsOverOllama('ollama', undefined)).toBe(true)
    expect(embeddingsOverOllama('lm-studio', 'llamacpp')).toBe(true)
    expect(embeddingsOverOllama('lm-studio', 'polystrata')).toBe(true)
    expect(embeddingsOverOllama('lm-studio', 'lmstudio')).toBe(false)
    expect(embeddingsOverOllama('lm-studio', undefined)).toBe(false)
  })
})

describe('resolveAgentModel', () => {
  const base = { override: 'qwen3.8:27b-mlx', selected: 'qwen4-35b-a3b' }
  it('überspringt eine Modul-Vorgabe, die der lokale Server nicht anbietet', () => {
    expect(resolveAgentModel({ ...base, backend: 'lm-studio', available: ['qwen4-35b-a3b'] }))
      .toEqual({ model: 'qwen4-35b-a3b', skippedOverride: 'qwen3.8:27b-mlx' })
  })
  it('lässt die Vorgabe gelten bei Ollama, bei unbekannter Liste und wenn der Server sie anbietet', () => {
    expect(resolveAgentModel({ ...base, backend: 'ollama', available: ['qwen4-35b-a3b'] }).model).toBe('qwen3.8:27b-mlx')
    expect(resolveAgentModel({ ...base, backend: 'lm-studio', available: [] }).model).toBe('qwen3.8:27b-mlx')
    expect(resolveAgentModel({ ...base, backend: 'lm-studio', available: null }).model).toBe('qwen3.8:27b-mlx')
    expect(resolveAgentModel({ ...base, backend: 'lm-studio', available: ['qwen3.8:27b-mlx'] }))
      .toEqual({ model: 'qwen3.8:27b-mlx', skippedOverride: null })
  })
  it('gibt der Auswahl im Tab immer Vorrang und kommt ohne Vorgabe aus', () => {
    expect(resolveAgentModel({ ...base, tabModel: 'x', backend: 'lm-studio', available: ['y'] })).toEqual({ model: 'x', skippedOverride: null })
    expect(resolveAgentModel({ selected: 'a', backend: 'lm-studio', available: ['a'] })).toEqual({ model: 'a', skippedOverride: null })
    expect(resolveAgentModel({})).toEqual({ model: '', skippedOverride: null })
  })
})
