import { expect, it } from 'vitest'
import { buildAnalysisPrompt, describeSentAt } from './analysisPrompt'

const base = { now: new Date(2026, 11, 26, 0, 30), sentAt: new Date(2026, 11, 11, 9).toISOString(), fromName: 'E', fromAddress: 'e@example.org', subject: 'S', fresh: 'Neu', criteria: '' }

it('rechnet in Ortszeit und nennt den Sendetag mit Wochentag', () => {
  const p = buildAnalysisPrompt(base)
  expect(p).toContain('Heute ist 2026-12-26.')
  expect(p).toContain('Gesendet am: 2026-12-11 (Freitag)')
  expect(p).toContain('Tage nach dem Versand: Samstag 2026-12-12, Sonntag 2026-12-13')
  expect(p).toContain('Freitag 2026-12-18')
  expect(describeSentAt('kaputt')).toBe('unbekannt')
})
it('verlangt kein Ersatzdatum mehr', () => {
  const p = buildAnalysisPrompt(base)
  expect(p).not.toContain('2026-12-27')
  expect(p).toContain('Kein Datum genannt → date ist ""')
})
