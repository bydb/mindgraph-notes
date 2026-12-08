// Ausgabegrenze je Modell aus dem Anbieterkatalog (agy F09: das Auslesen war ungetestet).
// Feldnamen am Livekatalog geprüft (07.12.2026): OpenRouter und LLMBase nennen
// `top_provider.max_completion_tokens`, LLMBase zusätzlich `max_output_length`.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearPricingCache, getModelContextLength, getModelMaxOutput, getModelReasoningParam } from './cloudPricing'

const catalog = {
  data: [
    { id: 'a/haupt', supported_parameters: ['max_tokens', 'reasoning', 'tools'], context_length: 1_048_576, top_provider: { max_completion_tokens: 943_718 }, max_output_length: 384_000 },
    { id: 'a/nur-laenge', supported_parameters: ['max_tokens', 'reasoning_effort'], context_length: 200_000, max_output_length: 64_000 },
    { id: 'a/ohne-angabe', context_length: 200_000, top_provider: { max_completion_tokens: null } },
    { id: 'a/unsinn', context_length: 200_000, top_provider: { max_completion_tokens: -5 } },
    // agy F12: `??` fiele bei 0, negativ oder String nicht auf das zweite Feld zurück.
    { id: 'a/null-dann-laenge', context_length: 200_000, top_provider: { max_completion_tokens: 0 }, max_output_length: 48_000 },
    { id: 'a/text-dann-laenge', context_length: 200_000, top_provider: { max_completion_tokens: '65536' }, max_output_length: 32_000 }
  ]
}

beforeEach(() => {
  clearPricingCache()
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(catalog), { status: 200 })))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getModelMaxOutput', () => {
  it('liest den Wert des Hauptanbieters, sonst max_output_length', async () => {
    await expect(getModelMaxOutput('openrouter', 'https://x/v1', 'a/haupt')).resolves.toBe(943_718)
    await expect(getModelMaxOutput('llmbase', 'https://y/v1', 'a/nur-laenge')).resolves.toBe(64_000)
  })

  it('fällt bei unbrauchbarem Hauptwert (0, Text) auf max_output_length zurück', async () => {
    await expect(getModelMaxOutput('openrouter', 'https://x/v1', 'a/null-dann-laenge')).resolves.toBe(48_000)
    await expect(getModelMaxOutput('openrouter', 'https://x/v1', 'a/text-dann-laenge')).resolves.toBe(32_000)
  })

  it('gibt null zurück, wenn der Katalog nichts Brauchbares nennt oder das Modell nicht kennt', async () => {
    await expect(getModelMaxOutput('openrouter', 'https://x/v1', 'a/ohne-angabe')).resolves.toBeNull()
    await expect(getModelMaxOutput('openrouter', 'https://x/v1', 'a/unsinn')).resolves.toBeNull()
    await expect(getModelMaxOutput('openrouter', 'https://x/v1', 'a/fehlt')).resolves.toBeNull()
  })

  it('nutzt denselben Abruf wie das Kontextfenster — kein zweiter Request', async () => {
    await getModelContextLength('openrouter', 'https://x/v1', 'a/haupt')
    await getModelMaxOutput('openrouter', 'https://x/v1', 'a/haupt')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('bleibt null, wenn der Katalog nicht erreichbar ist', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    await expect(getModelMaxOutput('openrouter', 'https://x/v1', 'a/haupt')).resolves.toBeNull()
  })
})

// agy F23: Der Agent fragt die Kosten vor jeder Runde ab — ein toter Katalog darf nicht jedes Mal 10 s kosten.
describe('gescheiterter Katalogabruf', () => {
  it('wird eine Minute lang nicht wiederholt', async () => {
    vi.useFakeTimers()
    const offline = vi.fn(async () => { throw new Error('offline') })
    vi.stubGlobal('fetch', offline)
    await getModelMaxOutput('openrouter', 'https://x/v1', 'a/haupt')
    await getModelMaxOutput('openrouter', 'https://x/v1', 'a/haupt')
    expect(offline).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(61_000)
    await getModelMaxOutput('openrouter', 'https://x/v1', 'a/haupt')
    expect(offline).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })
})

// F08: Das Denkbudget geht nur an Modelle, die den Parameter laut Katalog annehmen.
describe('getModelReasoningParam', () => {
  it('liest das Kennzeichen aus supported_parameters — reasoning_effort allein zählt nicht', async () => {
    await expect(getModelReasoningParam('openrouter', 'https://x/v1', 'a/haupt')).resolves.toBe(true)
    await expect(getModelReasoningParam('openrouter', 'https://x/v1', 'a/nur-laenge')).resolves.toBe(false)
    await expect(getModelReasoningParam('openrouter', 'https://x/v1', 'a/ohne-angabe')).resolves.toBe(false)
    await expect(getModelReasoningParam('openrouter', 'https://x/v1', 'a/fehlt')).resolves.toBe(false)
  })

  it('bleibt false, wenn der Katalog nicht erreichbar ist', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    await expect(getModelReasoningParam('openrouter', 'https://x/v1', 'a/haupt')).resolves.toBe(false)
  })
})
