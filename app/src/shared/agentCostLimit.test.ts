import { describe, expect, it } from 'vitest'
import { AGENT_COST_LIMIT_DEFAULT_USD, AGENT_COST_LIMIT_STEPS_USD, costLimitMessage, costLimitReached, knownRunCostUsd, normalizeAgentCostLimit } from './agentCostLimit'
import type { RunCost } from './llmCost'

const cost = (reportedUsd: number, computedUsd = 0, unpricedCalls = 0): RunCost => ({
  reportedUsd, computedUsd, reportedCalls: 1, computedCalls: 0, unpricedCalls,
  promptTokens: 0, completionTokens: 0, cachedTokens: 0, reasoningTokens: 0
})

describe('normalizeAgentCostLimit', () => {
  it('nimmt die Voreinstellung, wenn nichts oder Unbrauchbares gespeichert ist', () => {
    for (const bad of [undefined, null, '2', Number.NaN, -1, Number.POSITIVE_INFINITY]) {
      expect(normalizeAgentCostLimit(bad)).toBe(AGENT_COST_LIMIT_DEFAULT_USD)
    }
  })

  it('schaltet nur bei ausdrücklicher 0 ab und übernimmt gültige Beträge', () => {
    expect(normalizeAgentCostLimit(0)).toBe(0)
    expect(normalizeAgentCostLimit(0.5)).toBe(0.5)
    expect(normalizeAgentCostLimit(1_000)).toBe(100)
    expect(AGENT_COST_LIMIT_STEPS_USD).toContain(AGENT_COST_LIMIT_DEFAULT_USD)
  })
})

describe('costLimitReached', () => {
  it('zählt gemeldete und gerechnete Kosten zusammen', () => {
    expect(knownRunCostUsd(cost(1.2, 0.9))).toBeCloseTo(2.1)
    expect(costLimitReached(cost(1.2, 0.9), 2)).toBe(true)
    expect(costLimitReached(cost(1.2, 0.7), 2)).toBe(false)
    expect(costLimitReached(cost(2), 2)).toBe(true)
  })

  it('greift nicht, wenn die Grenze aus ist oder keine Kosten bekannt sind', () => {
    expect(costLimitReached(cost(50), 0)).toBe(false)
    expect(costLimitReached(cost(50), undefined)).toBe(false)
    expect(costLimitReached(undefined, 2)).toBe(false)
    expect(costLimitReached(cost(0, 0, 9), 2)).toBe(false)
  })
})

describe('costLimitMessage', () => {
  it('nennt Betrag, Grenze, Geschriebenes und den Weg zum Weitermachen', () => {
    const text = costLimitMessage(2.137, 2, ['teil-1.html'])
    expect(text).toContain('2,14 USD')
    expect(text).toContain('2,00 USD')
    expect(text).toContain('„teil-1.html“')
    expect(text).toContain('Antworten und weitermachen')
    expect(costLimitMessage(2.1, 2, [])).toContain('bisher nichts')
  })

  // agy F22: Das Antwortfeld ist gesperrt, solange ein Ergebnis offen ist; Web-Läufe lassen sich nie fortsetzen.
  it('nennt bei fertigem Ergebnis den Zwischenschritt und verspricht im Web-Lauf kein Weitermachen', () => {
    expect(costLimitMessage(2.1, 2, ['a.html'])).toContain('Übernimm oder verwirf zuerst')
    expect(costLimitMessage(2.1, 2, [])).not.toContain('Übernimm oder verwirf')
    const web = costLimitMessage(2.1, 2, ['a.md'], { continuable: false })
    expect(web).not.toContain('Antworten und weitermachen')
    expect(web).toContain('lässt sich nicht fortsetzen')
    expect(web).toContain('„a.md“')
  })
})
