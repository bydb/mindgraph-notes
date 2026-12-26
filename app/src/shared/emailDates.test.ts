import { describe, expect, it } from 'vitest'
import { isDateSupported, isTimeSupported } from './emailDates'

// Versand Donnerstag, 11.03.2027, 12 Uhr. Der 13.03.2027 ist ein Samstag.
const SENT = new Date(2027, 2, 11, 12).toISOString()
const ok = (date: string, text: string, sent = SENT): void => expect(isDateSupported(date, text, sent), `${date} ← ${text}`).toBe(true)
const no = (date: string, text: string, sent = SENT): void => expect(isDateSupported(date, text, sent), `${date} ← ${text}`).toBe(false)

describe('isDateSupported', () => {
  it('erkennt ausgeschriebene Daten', () => {
    for (const s of ['am 13.03. um 10', '13.3.2027', '13.03.27', '13. März', '13 Mar 2027', 'March 13', 'March 13th, 2027', '13th March 2027', '2027-03-13', '12. bis 13. März', '13. und 14. März', '13-14.03.2027', 'bis zum 13. zurückmelden', 'am Samstag, den 13. bitte', '13. März 14 Uhr']) ok('2027-03-13', s)
    ok('2027-03-12', '12-14.03.2027')
    ok('2027-03-12', '12. bis 14. März')
  })
  it('lehnt falsche Jahre, Grüße und Zufallswörter ab', () => {
    for (const s of ['13.03.2026', '13. März 2026', '13.03.26', 'Guten Morgen', 'Guten Morgen, bitte schicken Sie die Liste.', 'Morgen zusammen,', 'Schönes Wochenende!', 'Einen schönen Samstag noch', 'Sonntagskind', 'Guten Morgenstern', 'Bitte schicken Sie mir die Liste.', 'sofort, zeitnah, kurzfristig', 'Tel. 0641 1303 22', 'am 3.03. und 13.05.', 'Rechnung 2027-0313', 'in den nächsten Tagen', 'vor 2 Tagen', 'am Samstagen vorbei', 'Raum 13, am 14.03.']) no('2027-03-13', s)
    no('2027-03-13', 'letzten Samstag war es voll')
  })
  it('rechnet relative Angaben ab dem Versandtag nach', () => {
    ok('2027-03-11', 'noch heute'); no('2027-03-12', 'noch heute')
    ok('2027-03-12', 'bis morgen'); no('2027-03-13', 'bis morgen'); ok('2027-03-12', 'für den morgigen Termin')
    ok('2027-03-13', 'übermorgen'); no('2027-03-12', 'übermorgen'); ok('2027-03-13', 'the day after tomorrow')
    ok('2027-03-12', 'bis Freitag'); ok('2027-03-19', 'nächsten Freitag'); no('2027-03-13', 'bis Freitag'); no('2027-04-02', 'bis Freitag'); ok('2027-03-12', 'by Friday')
    ok('2027-03-12', 'Freitagvormittag')
    ok('2027-03-13', 'bis in 48 Stunden'); ok('2027-03-21', 'innerhalb von 10 Kalendertagen'); ok('2027-03-21', 'zahlbar 10 Tage nach Erhalt'); no('2027-03-13', 'zahlbar 10 Tage nach Erhalt')
    ok('2027-03-25', 'in zwei Wochen'); ok('2027-03-25', 'binnen 10 Werktagen'); ok('2027-04-11', 'in einem Monat')
    ok('2027-03-17', 'nächste Woche'); no('2027-03-24', 'nächste Woche'); ok('2027-03-26', 'übernächste Woche'); no('2027-03-17', 'übernächste Woche')
    ok('2027-03-12', 'diese Woche'); ok('2027-03-12', 'bis Ende der Woche'); ok('2027-03-13', 'am Wochenende')
    ok('2027-03-31', 'bis Monatsende'); ok('2027-03-31', 'Ende März'); no('2027-03-13', 'Ende März'); ok('2027-03-31', 'Ende des Monats'); ok('2027-04-30', 'Ende nächsten Monats')
    ok('2027-03-18', 'in KW 11'); no('2027-03-18', 'in KW 12'); ok('2027-12-31', 'zum Jahresende'); ok('2027-12-31', 'bis Silvester')
  })
  it('stützt ohne Versanddatum nur Daten, die wörtlich dastehen', () => {
    ok('2027-03-13', '13.03.', 'kaputt'); no('2027-03-12', 'morgen', 'kaputt')
  })
})

describe('isTimeSupported', () => {
  const yes: [string, string][] = [['14:00', 'um 14 Uhr'], ['14:00', '14-16 Uhr'], ['16:00', '14-16 Uhr'], ['14:00', '14 bis 16 Uhr'], ['14:30', '14.30 Uhr'], ['14:30', '14:30'], ['14:30', '14.30-16.00 Uhr'], ['14:00', 'at 2 pm'], ['14:30', '2:30 p.m.'], ['14:00', 'from 2-4pm'], ['09:00', '9 am'], ['09:00', 'um 9'], ['09:00', 'um 9 im Haus'], ['14:30', 'um halb 3'], ['14:30', 'um halb drei'], ['08:30', 'um halb neun'], ['14:15', 'um Viertel 3'], ['14:15', 'Viertel nach zwei'], ['14:45', 'Viertel vor 3'], ['14:45', 'um dreiviertel drei'], ['14:30', '14 Uhr 30'], ['14:30', 'at 14h30'], ['15:00', 'um 3 Uhr'], ['14:00', '2 Uhr nachmittags'], ['10:00', 'am 13.03. um 10 Uhr'], ['12:00', '12 Uhr'], ['14:30', '13.03.2027 14:30']]
  const nope: [string, string][] = [['13:03', '13.03.2027'], ['13:03', 'am 13.03. bitte'], ['03:00', '2027-03-13'], ['21:00', 'um 09:00 Uhr'], ['21:00', 'um 9 Uhr'], ['14:30', 'um halb neun'], ['14:30', 'Das ist halb so schlimm'], ['14:00', '2 bis 4 Tage'], ['09:00', 'am 9.3. im Haus'], ['10:00', 'Bitte melden'], ['09:00', '9 pm'], ['09:00', 'um 9 Prozent'], ['14:15', 'ein Viertel aller Kinder']]
  it('erkennt übliche Schreibweisen', () => { for (const [t, s] of yes) expect(isTimeSupported(t, s), `${t} ← ${s}`).toBe(true) })
  it('verwechselt weder Daten noch Mengen mit Uhrzeiten', () => { for (const [t, s] of nope) expect(isTimeSupported(t, s), `${t} ← ${s}`).toBe(false) })
})
