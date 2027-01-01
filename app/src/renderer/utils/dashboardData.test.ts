import { expect, it } from 'vitest'
import type { EmailMessage } from '../../shared/types'
import { collectEmailActions } from './dashboardData'
import { computeEmailRevision } from './dashboardSnapshotProvider'

const ME = 'ich@amt.example'
const at = (hour: number): string => `2026-12-30T${String(hour).padStart(2, '0')}:00:00.000Z`
const mail = (id: string, hour: number, over: Record<string, unknown> = {}): EmailMessage => ({
  id: `${id}@x`, uid: 1, accountId: 'a', folder: 'INBOX', from: { name: id, address: 'frage@schule.example' }, to: [{ name: '', address: ME }],
  subject: `Thema ${id}`, date: at(hour), snippet: '', bodyText: '', flags: [], fetchedAt: at(hour),
  analysis: { relevanceScore: 80, needsReply: true, suggestedActions: [] }, ...over
} as unknown as EmailMessage)
const reply = (from: string, hour: number, to: string): EmailMessage =>
  mail(`r${hour}`, hour, { from: { name: '', address: from }, to: [{ name: '', address: 'frage@schule.example' }], inReplyTo: `${to}@x`, analysis: undefined })
const open = (...mails: EmailMessage[]): string[] => collectEmailActions(mails, [ME]).map(item => item.email.id)

it('eine unbeantwortete Mail zählt', () => {
  expect(open(mail('a', 8))).toEqual(['a@x'])
})

it('beantwortet zählt nicht: in der App, in einem anderen Programm, im Team, von Hand erledigt', () => {
  expect(open(mail('a', 8), { ...reply(ME, 9, 'a'), sent: true })).toEqual([])
  expect(open(mail('a', 8, { flags: ['\\Answered'] }))).toEqual([])
  expect(open(mail('a', 8), reply('kollegin@amt.example', 9, 'a'))).toEqual([])
  expect(open(mail('a', 8, { analysis: { relevanceScore: 80, needsReply: true, replyHandled: true } }))).toEqual([])
})

it('eine neue Rückfrage nach der Antwort zählt wieder, die alte nicht', () => {
  expect(open(mail('a', 8), { ...reply(ME, 9, 'a'), sent: true }, mail('b', 10, { inReplyTo: 'r9@x' }))).toEqual(['b@x'])
})

it('Manipulationsverdacht, Gesendetes ohne Kennzeichen und reine Aufgaben zählen nicht', () => {
  expect(open(
    mail('verdacht', 8, { analysis: { relevanceScore: 0, needsReply: true } }),
    mail('eigen', 8, { folder: 'Gesendet', from: { name: '', address: ME } }),
    mail('aufgabe', 8, { analysis: { relevanceScore: 80, needsReply: false, suggestedActions: [{ action: 'Liste schicken' }] } })
  )).toEqual([])
})

it('gleich viele, aber andere offene Mails ergeben eine andere Revision (F21)', () => {
  const rev = (...open: string[]) => computeEmailRevision(open.map(id => ({ email: { id }, urgency: 'medium' })))
  expect(rev('a')).toBe(rev('a'))
  expect(new Set([rev(), rev('a'), rev('b'), rev('a', 'b'), rev('b', 'a')]).size).toBe(5)
})
