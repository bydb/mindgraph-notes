import { describe, it, expect } from 'vitest'
import { INTERJECTION_MAX_CHARS, interjectionMessage, interjectionStepSummary, normalizeInterjection } from './agentInterjection'

describe('Dazwischenreden: Hinweis bereinigen', () => {
  it('weist Leeres und Nicht-Text ab', () => {
    expect(normalizeInterjection('  \n ')).toEqual({ ok: false, reason: 'empty' })
    expect(normalizeInterjection(42)).toEqual({ ok: false, reason: 'empty' })
  })
  it('weist zu Langes ab statt zu kürzen', () => {
    expect(normalizeInterjection('x'.repeat(INTERJECTION_MAX_CHARS + 1))).toEqual({ ok: false, reason: 'too-long' })
  })
  it('behält Zeilenumbrüche', () => {
    expect(normalizeInterjection(' a\r\nb ')).toEqual({ ok: true, text: 'a\nb' })
  })
})

describe('Dazwischenreden: Nachricht ans Modell', () => {
  it('nennt einen Hinweis wörtlich', () => {
    expect(interjectionMessage(['Weniger Text je Folie'])).toContain('\n\nWeniger Text je Folie\n\n')
  })
  it('nummeriert mehrere in der Reihenfolge des Eingangs', () => {
    const m = interjectionMessage(['erst', 'dann'])
    expect(m.indexOf('1. erst')).toBeLessThan(m.indexOf('2. dann'))
  })
  it('kürzt nur die Protokollzeile', () => {
    expect(interjectionStepSummary('a\n\nb')).toBe('a b')
    expect(interjectionStepSummary('x'.repeat(300)).length).toBe(198)
  })
})
