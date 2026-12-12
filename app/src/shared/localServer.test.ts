import { describe, it, expect } from 'vitest'
import { localServerName, localRuntimeName, parseLlamaCppProps, parseLlamaCppIdentity, classifyModelsResponse, embeddingsOverOllama, resolveAgentModel } from './localServer'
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

describe('parseLlamaCppIdentity', () => {
  const props = { default_generation_settings: { n_ctx: 32768 }, model_path: '/Users/x/.cache/huggingface/hub/m/Qwen4-00001-of-00002.gguf', build_info: 'b12977-1579b0254' }
  it('erkennt llama.cpp mit lokaler Modelldatei', () => {
    expect(parseLlamaCppIdentity(props)).toEqual({ modelPath: props.model_path, build: 'b12977-1579b0254' })
    expect(parseLlamaCppIdentity({ ...props, model_path: 'C:\\Modelle\\qwen.GGUF' })?.modelPath).toBe('C:\\Modelle\\qwen.GGUF')
  })
  it('weist alles andere ab', () => {
    expect(parseLlamaCppIdentity({ error: { message: 'Unexpected endpoint' } })).toBeNull()           // LM Studio
    expect(parseLlamaCppIdentity({ model_path: props.model_path, build_info: 'b1' })).toBeNull()      // kein Kontextfenster
    expect(parseLlamaCppIdentity({ ...props, build_info: undefined })).toBeNull()
    expect(parseLlamaCppIdentity({ ...props, build_info: '  ' })).toBeNull()
    expect(parseLlamaCppIdentity({ ...props, model_path: 'modelle/qwen.gguf' })).toBeNull()           // nicht absolut
    expect(parseLlamaCppIdentity({ ...props, model_path: 'https://beispiel.de/qwen.gguf' })).toBeNull()
    expect(parseLlamaCppIdentity({ ...props, model_path: '/srv/x/https://a/qwen.gguf' })).toBeNull()
    expect(parseLlamaCppIdentity({ ...props, model_path: '/Users/x/modell.bin' })).toBeNull()
    expect(parseLlamaCppIdentity({ ...props, model_path: 42 })).toBeNull()
    expect(parseLlamaCppIdentity(null)).toBeNull()
  })
})

import { llamaCppServesModel, compatModulesForBackend, ollamaModulesWithoutOwnModel, agentOverrideCountsForRam } from './localServer'

describe('llamaCppServesModel (agy F01)', () => {
  const identity = { modelPath: '/Users/x/models/Qwen4-35B-A3B-UD-IQ4_XS.gguf', modelAlias: 'qwen4-35b-a3b' }
  it('erkennt Alias, Pfad und Dateinamen', () => {
    expect(llamaCppServesModel(identity, 'qwen4-35b-a3b')).toBe(true)
    expect(llamaCppServesModel(identity, identity.modelPath)).toBe(true)
    expect(llamaCppServesModel(identity, 'Qwen4-35B-A3B-UD-IQ4_XS.gguf')).toBe(true)
    expect(llamaCppServesModel(identity, 'Qwen4-35B-A3B-UD-IQ4_XS')).toBe(true)
  })
  it('lehnt ein anderes oder leeres Modell ab', () => {
    expect(llamaCppServesModel(identity, 'anderes-modell')).toBe(false)
    expect(llamaCppServesModel(identity, '')).toBe(false)
    expect(llamaCppServesModel({ modelPath: 'C:\\m\\a.gguf' }, 'a')).toBe(true)
  })
  it('liest den Alias aus /props', () => {
    const props = { default_generation_settings: { n_ctx: 32768 }, model_path: '/m/a.gguf', build_info: 'b1', model_alias: ' alias ' }
    expect(parseLlamaCppIdentity(props)?.modelAlias).toBe('alias')
  })
})

describe('compatModulesForBackend', () => {
  const all = ['brain', 'task-extraction', 'mail-summary', 'dashboard-snapshot', 'note-agent', 'project-status'] as const
  it('zeigt für Ollama alle Module', () => {
    expect(compatModulesForBackend('ollama', all)).toEqual([...all])
    expect(compatModulesForBackend(undefined, all)).toEqual([...all])
  })
  it('begrenzt lokale OpenAI-Server (llama.cpp, LM Studio, PolyStrata) auf den Notiz-Agenten', () => {
    expect(compatModulesForBackend('lm-studio', all)).toEqual(['note-agent'])
    expect(compatModulesForBackend('lmstudio', all)).toEqual(['note-agent'])
  })
})

describe('ollamaModulesWithoutOwnModel', () => {
  const base = { backend: 'lm-studio', serverModel: 'qwen4-35b-a3b', overrides: {} }
  it('ist bei Ollama als Laufzeit und ohne Servermodell leer', () => {
    expect(ollamaModulesWithoutOwnModel({ ...base, backend: 'ollama' })).toEqual([])
    expect(ollamaModulesWithoutOwnModel({ ...base, backend: undefined })).toEqual([])
    expect(ollamaModulesWithoutOwnModel({ ...base, serverModel: '' })).toEqual([])
  })
  it('nennt bei einem lokalen Server jede Ollama-Funktion ohne eigene Vorgabe', () => {
    expect(ollamaModulesWithoutOwnModel(base)).toEqual(['brain', 'task-extraction', 'project-status'])
    expect(ollamaModulesWithoutOwnModel({ ...base, overrides: { brain: 'qwen3.8:27b-mlx', 'project-status': '  ' } }))
      .toEqual(['task-extraction', 'project-status'])
  })
  it('wertet eine Vorgabe mit dem Servermodell nicht als Lösung (agy R01)', () => {
    expect(ollamaModulesWithoutOwnModel({ ...base, overrides: { brain: 'qwen4-35b-a3b', 'task-extraction': 'a', 'project-status': 'b' } }))
      .toEqual(['brain'])
  })
  it('schweigt, wenn Ollama das Servermodell selbst führt (agy R02)', () => {
    expect(ollamaModulesWithoutOwnModel({ ...base, ollamaModels: ['bge-m3', 'qwen4-35b-a3b'] })).toEqual([])
    expect(ollamaModulesWithoutOwnModel({ ...base, ollamaModels: ['bge-m3'] })).toHaveLength(3)
    expect(ollamaModulesWithoutOwnModel({ ...base, ollamaModels: ['qwen4-35b-a3b:latest'] })).toEqual([])
  })
  it('prüft die Mail-Analyse nur bei eingeschalteter Mail; lokales Mail-Modell zählt, Cloud-Platzhalter nicht', () => {
    const o = { brain: 'a', 'project-status': 'b' }
    expect(ollamaModulesWithoutOwnModel({ ...base, overrides: o, emailEnabled: false })).toEqual([])
    expect(ollamaModulesWithoutOwnModel({ ...base, overrides: o, emailEnabled: true, emailAnalysisModel: 'qwen3.5:4b' })).toEqual([])
    expect(ollamaModulesWithoutOwnModel({ ...base, overrides: o, emailEnabled: true, emailAnalysisModel: '__openrouter__' })).toEqual(['task-extraction'])
  })
})

describe('agentOverrideCountsForRam', () => {
  it('zählt die Agent-Vorgabe nur bei Ollama als Laufzeit (agy R04)', () => {
    expect(agentOverrideCountsForRam('ollama')).toBe(true)
    expect(agentOverrideCountsForRam(undefined)).toBe(true)
    expect(agentOverrideCountsForRam('lm-studio')).toBe(false)
    expect(agentOverrideCountsForRam('lmstudio')).toBe(false)
  })
})
