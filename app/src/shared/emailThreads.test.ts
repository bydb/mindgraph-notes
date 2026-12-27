import { describe, expect, it } from 'vitest'
import { mailsOfThread, buildThreadLookup, groupTasksByThread, isThreadOpen, setThreadOpen, threadSignature } from './emailThreads'

describe('buildThreadLookup', () => {
  it('verbindet über inReplyTo und references, auch mit verschiedener Schreibweise', () => {
    const of = buildThreadLookup([{ id: '<A@x>' }, { id: 'b@x', inReplyTo: '<a@X>' }, { id: '<c@x>', references: ['<b@x>'] }, { id: '<d@x>' }])
    expect(of('<c@x>')).toBe(of('a@x'))
    expect(of('<d@x>')).not.toBe(of('a@x'))
  })
  it('verbindet zwei Antworten auf eine Mail, die nicht im Bestand liegt', () => {
    const of = buildThreadLookup([{ id: 'b', inReplyTo: 'fehlt@x' }, { id: 'c', inReplyTo: 'fehlt@x' }])
    expect(of('b')).toBe(of('c'))
  })
  it('hängt nicht von der Reihenfolge ab und übersteht Kreise und kaputte Felder', () => {
    const mails = [{ id: 'c@x', inReplyTo: 'b@x' }, { id: 'a@x' }, { id: 'b@x', references: ['a@x', 'c@x'] }]
    expect(buildThreadLookup(mails)('c@x')).toBe('a@x')
    expect(buildThreadLookup([...mails].reverse())('c@x')).toBe('a@x')
    const of = buildThreadLookup([{ id: '' }, { id: 'z', inReplyTo: '', references: 'z' }])
    expect(of('z')).toBe('z')
    expect(of('unbekannt')).toBe('unbekannt')
  })
  it('übersteht sehr lange Verläufe', () => {
    const mails = Array.from({ length: 20000 }, (_, i) => ({ id: `m${i}@x`, inReplyTo: i ? `m${i - 1}@x` : undefined }))
    const of = buildThreadLookup(mails)
    expect(of('m19999@x')).toBe(of('m0@x'))
  })
  it('ignoriert Platzhalter und liest mehrere Kennungen in einem Feld', () => {
    for (const junk of ['none', '-', 'null', '<>', ' ', 'konto-42', '@', 'x@', '@y']) {
      const of = buildThreadLookup([{ id: '<1@x>', inReplyTo: junk }, { id: '<2@y>', references: [junk] }])
      expect(of('1@x'), junk).not.toBe(of('2@y'))
    }
    const of = buildThreadLookup([{ id: '<a@x>' }, { id: '<b@x>' }, { id: '<c@x>', inReplyTo: '<a@x> <b@x>' }, { id: '<d@x>', references: ['<c@x>\r\n <e@x>'] }])
    expect(new Set(['a@x', 'b@x', 'c@x', 'd@x', 'e@x'].map(of)).size).toBe(1)
  })
})

it('threadSignature ändert sich nur mit den Bezügen, nicht mit Flags', () => {
  const mail = { id: 'a@x', inReplyTo: 'b@x', flags: [] as string[] }
  const read = { ...mail, flags: ['gelesen'] }
  expect(threadSignature([read])).toBe(threadSignature([mail]))
  expect(threadSignature([{ ...mail, inReplyTo: 'c@x' }])).not.toBe(threadSignature([mail]))
  expect(threadSignature([mail, { id: 'z@x' }])).not.toBe(threadSignature([mail]))
})

describe('groupTasksByThread', () => {
  const of = buildThreadLookup([{ id: 'a@x' }, { id: 'b@x', inReplyTo: 'a@x' }, { id: 'c@x' }])
  it('gruppiert nach Verlauf, verliert nichts und behält die Reihenfolge', () => {
    const tasks = [{ n: 1, emailId: 'a@x' }, { n: 2 }, { n: 3, emailId: 'c@x' }, { n: 4, emailId: 'b@x' }, { n: 5 }, { n: 6, emailId: '<A@x>' }]
    expect(groupTasksByThread(tasks, of).map(g => [g.lead.n, ...g.rest.map(r => r.n)])).toEqual([[1, 4, 6], [2], [3], [5]])
  })
  it('lässt die früheste Frist vorn und meldet Dringendes im zugeklappten Teil', () => {
    const [g] = groupTasksByThread([{ n: 8, emailId: 'a@x' }, { n: 11, emailId: 'b@x', isCritical: true }, { n: 17, emailId: 'b@x', isCritical: true }], of)
    expect([g.lead.n, g.rest.length, g.hiddenCritical]).toEqual([8, 2, 2])
  })
  it('lässt Aufgaben mit leerer Mail-Kennung einzeln', () => {
    expect(groupTasksByThread([{ emailId: '<>' }, { emailId: ' ' }, { emailId: '' }], of)).toHaveLength(3)
  })
  it('hält eine Gruppe offen, wenn sich Schlüssel oder erste Aufgabe ändern', () => {
    const tasks = [{ emailId: 'b@x' }, { emailId: 'c@x' }]
    const before = groupTasksByThread(tasks, buildThreadLookup([{ id: 'c@x', inReplyTo: 'b@x' }]))[0]
    const later = buildThreadLookup([{ id: 'c@x', inReplyTo: 'b@x' }, { id: 'b@x', inReplyTo: 'a@x' }])
    const after = groupTasksByThread([...tasks, { emailId: 'a@x' }], later)[0]
    expect(after.key).not.toBe(before.key)
    const open = setThreadOpen(new Set(), 'heute', before, true)
    expect(isThreadOpen(open, 'heute', after)).toBe(true)
    expect(isThreadOpen(open, 'morgen', after)).toBe(false)
    expect(isThreadOpen(open, 'heute', groupTasksByThread(tasks.slice(1), later)[0])).toBe(true)
    expect(isThreadOpen(setThreadOpen(open, 'heute', after, false), 'heute', before)).toBe(false)
  })
})

describe('mailsOfThread', () => {
  const m = (id: string, date: string, inReplyTo?: string) => ({ id, date, inReplyTo })
  it('liefert den Verlauf älteste zuerst, jede Kennung einmal und nichts Fremdes', () => {
    const mails = [m('<c@x>', '2026-12-03', '<b@x>'), m('<a@x>', '2026-12-01'), m('<z@x>', '2026-12-02'), m('b@x', '2026-12-02', '<a@x>'), m('<B@x>', '2026-12-02', '<a@x>')]
    expect(mailsOfThread(mails, '<b@x>').map(e => e.id)).toEqual(['<a@x>', 'b@x', '<c@x>'])
    expect(mailsOfThread(mails, '<z@x>').map(e => e.id)).toEqual(['<z@x>'])
  })
  it('verbindet über eine fehlende Zwischenmail und stellt unlesbare Daten ans Ende', () => {
    const mails = [m('<k@x>', 'kaputt', '<weg@x>'), m('<l@x>', '2026-12-05', '<weg@x>')]
    expect(mailsOfThread(mails, '<k@x>').map(e => e.id)).toEqual(['<l@x>', '<k@x>'])
  })
})
