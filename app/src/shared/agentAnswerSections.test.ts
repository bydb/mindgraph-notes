import { describe, expect, it } from 'vitest'
import { splitPlanAnswer } from './agentAnswerSections'

describe('splitPlanAnswer', () => {
  it('trennt Einleitung, Entwurf und Fragen an fett gesetzten Marken', () => {
    const res = splitPlanAnswer('Dein Hinweis ist eingearbeitet.\n\n**ENTWURF**\n\n1. Titelfolie\n2. Einstieg\n\n**FRAGEN**\n\n1. Phasen oder Regeln?\n\nSag Bescheid.')
    expect(res).toEqual({ intro: 'Dein Hinweis ist eingearbeitet.', draft: '1. Titelfolie\n2. Einstieg', questions: '1. Phasen oder Regeln?\n\nSag Bescheid.' })
  })

  it('erkennt Überschrift, Nummer und Doppelpunkt als Marke', () => {
    expect(splitPlanAnswer('## Entwurf\nA\n## Fragen\nB')?.draft).toBe('A')
    expect(splitPlanAnswer('1. ENTWURF:\nA\n2. FRAGEN:\nB')?.questions).toBe('B')
    expect(splitPlanAnswer('**Entwurf:**\nA\n**Fragen:**\nB')?.draft).toBe('A')
  })

  it('ein Satz mit dem Wort trennt nichts', () => {
    expect(splitPlanAnswer('Hier ist mein Entwurf für dich.\nA\nIch habe noch Fragen dazu.\nB')).toBeNull()
  })

  it('ohne beide Marken, verkehrt herum oder mit leerem Teil gibt es keine Zerlegung', () => {
    expect(splitPlanAnswer('**ENTWURF**\nA')).toBeNull()
    expect(splitPlanAnswer('**FRAGEN**\nB\n**ENTWURF**\nA')).toBeNull()
    expect(splitPlanAnswer('**ENTWURF**\n\n**FRAGEN**\nB')).toBeNull()
  })
})
