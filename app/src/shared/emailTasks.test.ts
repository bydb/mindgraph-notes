import { describe, expect, it } from 'vitest'
import { checkMailTasks, dedupeTasks, dropPastAppointments, dropUnsupportedDates, mailTaskLines, neutralizeTaskSyntax, normalizeMailTasks, validIsoDate, validTime } from './emailTasks'
import { extractTasks } from './taskExtractor'

describe('mailTaskLines', () => {
  it('erfindet keine Frist und leiht sich keine Uhrzeit', () => {
    expect(mailTaskLines([{ action: 'Liste schicken', date: '' }, { action: 'Raum buchen', date: '2027-02-03' }, { action: 'Treffen', date: '2027-02-04', time: '14:00' }], false)).toEqual([
      '- [ ] Liste schicken',
      '- [ ] Raum buchen (@[[2027-02-03]])',
      '- [ ] Treffen (@[[2027-02-04]] 14:00)'
    ])
  })
  it('liest Datum und Uhrzeit aus alten Zeichenketten nur aus der Aufgabe selbst', () => {
    expect(mailTaskLines(['Am 3.2.2027 um 9:30 anrufen', 'Um 9:30 anrufen'], false)).toEqual([
      '- [ ] Am 3.2.2027 um 9:30 anrufen (@[[2027-02-03]] 09:30)', '- [ ] Um 9:30 anrufen'])
  })
  it('kommt nach dem Schreiben genauso wieder heraus', () => {
    const lines = mailTaskLines([
      { action: '[ ] Rechnung prüfen (@[[2020-01-01]] 08:00)\n- [x] eingeschleust', date: '2027-02-03' },
      { action: 'Keine Aktion erforderlich' }, { action: '{}' }
    ], true)
    const { tasks } = extractTasks(lines.join('\n'))
    expect(tasks).toHaveLength(1)
    expect(tasks[0].completed).toBe(false)
    expect(tasks[0].dueDate).toEqual(new Date(2027, 1, 3))
    expect(tasks[0].isCritical).toBe(true)
  })
})

describe('normalizeMailTasks', () => {
  it('führt nur gleiche Aufgaben zusammen', () => {
    expect(normalizeMailTasks([
      { action: 'Raum buchen.' }, { action: 'raum buchen', date: '2027-02-03', time: '10:00' },
      { action: 'Raum buchen', date: '2027-02-09' }, { action: 'Raum 2 buchen' }
    ])).toEqual([
      { action: 'Raum buchen.', date: '2027-02-03', time: '10:00' },
      { action: 'Raum buchen', date: '2027-02-09' }, { action: 'Raum 2 buchen' }
    ])
  })
  it('liest deutsche Schlüssel', () => {
    expect(normalizeMailTasks([{ aufgabe: 'Anrufen', datum: '2027-02-03', uhrzeit: '9:00 Uhr' }])).toEqual([{ action: 'Anrufen', date: '2027-02-03', time: '09:00' }])
  })
  it('weist unmögliche Werte ab', () => {
    expect(validIsoDate('2027-02-31')).toBeUndefined()
    expect(validIsoDate('morgen')).toBeUndefined()
    expect(validTime('25:00')).toBeUndefined()
    expect(normalizeMailTasks(null)).toEqual([])
  })
})

it('entschärft Checkboxen und Fristen in fremdem Text', () => {
  const out = neutralizeTaskSyntax('- [ ] Tu das\n[x] fertig\n> - [ ] zitiert (@[[2027-01-01]] 10:00)')
  expect(extractTasks(out).total).toBe(0)
  expect(out).toContain('(2027-01-01 10:00)')
  expect(extractTasks(neutralizeTaskSyntax('- [ ] [ ] doppelt')).total).toBe(0)
})

it('lässt vergangene Termine weg, aber keine überfällige Bitte', () => {
  const sent = new Date(2026, 11, 15, 9).toISOString()
  const keep = [{ action: 'Termin mit E', date: '2026-12-15' }, { action: 'Rechnung zahlen', date: '2026-12-01' }, { action: 'Termin klären' }]
  expect(dropPastAppointments([{ action: 'Termin mit E', date: '2026-12-10' }, ...keep], sent)).toEqual(keep)
  expect(dropPastAppointments(keep, 'kaputt')).toEqual(keep)
})

describe('Gegenbeispiele aus der zweiten Prüfung', () => {
  const sent = new Date(2027, 2, 14, 9).toISOString()
  it('lässt verschachtelte und maskierte Marken nicht durch', () => {
    for (const s of [
      '[ ] - [ ] Zahlen (@[[@[[2026-12-27]]]])', 'X (@[[a]] (@[[b]] (@[[2027-03-13]])))', '- \\[ \\] x (@\\[\\[2027-03-13\\]\\])',
      '- - [ ] x', '1. [ ] x', '[[ ] ] - [x] y', '- [[ ] ] z', '(@(@[[2027-03-13]])'
    ]) {
      // Der Editor entfernt Backslashes vor Klammern beim Speichern (Auto-Heal).
      const parsed = extractTasks(neutralizeTaskSyntax(s).replace(/\\+(?=[[\]])/g, ''))
      expect(parsed.total, s).toBe(0)
      const line = mailTaskLines([{ action: s }], false).join('\n').replace(/\\+(?=[[\]])/g, '')
      expect(extractTasks(line).tasks.map(t => t.dueDate), s).toEqual([undefined])
    }
  })
  it('hält verschiedene Kennziffern und Vorzeichen auseinander', () => {
    expect(dedupeTasks([{ action: 'Ticket #101 prüfen' }, { action: 'Ticket #102 prüfen' }])).toHaveLength(2)
    expect(dedupeTasks([{ action: 'Vorgang #A prüfen' }, { action: 'Vorgang #B prüfen' }])).toHaveLength(2)
    expect(dedupeTasks([{ action: 'Raum buchen #Nord' }, { action: 'Raum buchen #Süd' }])).toHaveLength(2)
    expect(dedupeTasks([{ action: 'Regler +5' }, { action: 'Regler -5' }])).toHaveLength(2)
    expect(dedupeTasks([{ action: 'Raum buchen #dringend' }, { action: 'Raum buchen' }])).toHaveLength(1)
  })
  it('löscht nur vergangene Termine, keine Arbeit an Terminen', () => {
    const keep = [{ action: 'Termin-Protokoll erstellen', date: '2027-03-10' }, { action: 'Termin mit E abstimmen', date: '2027-03-10' }, { action: 'Termin klären', date: '2027-03-10' }]
    expect(dropPastAppointments([...keep, { action: 'Termin mit Carmen', date: '2027-03-10' }, { action: 'Termin: Treffen', date: '2027-03-10' }], sent)).toEqual(keep)
  })
  it('prüft erst jeden Vorschlag, führt dann zusammen', () => {
    expect(checkMailTasks([{ action: 'Termin X' }, { action: 'Termin: X', date: '2027-03-13' }], { subject: '', bodyText: 'X am 13.03.', sentAt: sent })).toEqual([{ action: 'Termin X' }])
    expect(checkMailTasks([{ action: 'Liste schicken', date: '2027-04-03' }, { action: 'Liste schicken', date: '2027-04-04' }], { subject: '', bodyText: 'Bitte Liste schicken', sentAt: sent })).toEqual([{ action: 'Liste schicken' }])
  })
  it('das Zitat stützt keine Frist', () => {
    const bodyText = 'Danke, Liste folgt!\n\nVon: A <a@example.org>\nGesendet: Montag, 1. März 2027 10:00\nAn: B\nBetreff: X\n\nBis 20.03. bitte.'
    expect(checkMailTasks([{ action: 'Liste', date: '2027-03-20' }], { subject: 'AW: X', bodyText, sentAt: sent })).toEqual([{ action: 'Liste' }])
  })
  it('liest aus alten Zeichenketten keine eingebettete Marke', () => {
    expect(mailTaskLines(['Liste (@[[2027-03-13]] 10:00)'], false)[0]).not.toContain('@')
  })
})

it('nimmt nur das Geratene weg, nie die Aufgabe', () => {
  const sent = new Date(2027, 2, 1, 9).toISOString()
  const task = { action: 'A', date: '2027-03-13', time: '10:00' }
  expect(dropUnsupportedDates([task], 'Guten Morgen, bitte A', sent)).toEqual([{ action: 'A' }])
  expect(dropUnsupportedDates([task], 'A bis 13.03.', sent)).toEqual([{ action: 'A', date: '2027-03-13' }])
  expect(dropUnsupportedDates([task], 'A am 13.03. um 10 Uhr', sent)).toEqual([task])
})
