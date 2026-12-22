import { describe, it, expect } from 'vitest'
import { getModelVendor } from './modelCompatibility'

describe('getModelVendor', () => {
  const cases: Array<[string, string]> = [
    ['qwen3.6:27b-mlx', 'qwen'],
    ['qwen3.5:4b', 'qwen'],
    ['qwq:32b', 'qwen'],
    ['gemma4:latest', 'gemma'],
    ['gemma4:12b-mlx', 'gemma'],
    ['mistral-nemo:latest', 'mistral'],
    ['ministral-3:8b', 'mistral'],
    ['mixtral:8x7b', 'mistral'],
    ['llama3.1:8b', 'llama'],
    ['codellama:13b', 'llama'],
    ['phi-4:latest', 'phi'],
    ['deepseek-r1:14b', 'deepseek'],
    ['inkling-2-mini:26b-a5b-nvfp4', 'inkling'],
    ['openrouter/thinkingmachines/inkling-2-small', 'inkling'],
    ['muse-glimmer-1.5:30b-nvfp4', 'meta'],
    ['meta-models/Muse-Glimmer-1.5-30B-NVFP4', 'meta'],
    ['glm-ocr:latest', 'glm'],
    ['glm-5:cloud', 'glm'],
    ['openrouter/z-ai/glm-5', 'glm'],
    ['kimi-k2.5:cloud', 'kimi'],
    ['moonshotai/kimi-k3', 'kimi'],
    ['gpt-oss:120b-cloud', 'openai'],
    ['Claude (Fable 5)', 'anthropic'],
    // Cloud-Route: der echte Vendor gewinnt vor dem Provider-Sentinel.
    ['openrouter/anthropic/claude-sonnet-4', 'anthropic'],
    ['granite3.2:8b', 'granite'],
    ['command-r:35b', 'cohere'],
    ['bge-m3:latest', 'bge'],
    ['nomic-embed-text:latest', 'nomic'],
  ]

  it.each(cases)('maps %s → %s', (model, vendorId) => {
    expect(getModelVendor(model).id).toBe(vendorId)
  })

  it('falls back to generic for unknown / empty', () => {
    expect(getModelVendor('some-random-model:1b').id).toBe('generic')
    expect(getModelVendor('').id).toBe('generic')
  })
})
