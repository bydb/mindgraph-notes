import { expect, it } from 'vitest'
import { looksRepeated } from './taskRepeats'

const t = (text: string, notePath: string, day?: number) => ({ text, notePath, dueDate: day ? new Date(2027, 0, day) : undefined })

it('erkennt Umformulierungen und verschobene Fristen', () => {
  expect(looksRepeated(t('Geräteliste an Schule schicken', 'a', 3), t('Bitte die Geräteliste schicken', 'b', 9))).toBe(true)
  expect(looksRepeated(t('Termin mit Schule: Planung', 'a', 3), t('Teilnahme Planung Medientag', 'b', 3))).toBe(true)
})
it('hält Verschiedenes auseinander', () => {
  expect(looksRepeated(t('Raum buchen', 'a'), t('Technik klären', 'b'))).toBe(false)
  expect(looksRepeated(t('Raum buchen', 'a'), t('Raum stornieren', 'b'))).toBe(false)
  expect(looksRepeated(t('Anmelden', 'a'), t('Anmelden', 'b', 4))).toBe(false)
  expect(looksRepeated(t('Raum 1 buchen', 'a'), t('Raum 1 buchen', 'a'))).toBe(false)
  expect(looksRepeated(t('Termin', 'a', 3), t('Termin', 'b', 3))).toBe(false)
})
