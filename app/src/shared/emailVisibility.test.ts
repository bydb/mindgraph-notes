import { describe, expect, it } from 'vitest'
import { buildAnswers } from './emailLabel'
import { visibleReason } from './emailVisibility'
import type { EmailAnalysis, EmailMessage } from './types'

const now = new Date(2026, 11, 27, 23, 30)
const mail = (score: number | null, a: Partial<EmailAnalysis> = {}, o: Partial<EmailMessage> = {}): EmailMessage => ({
  id: '<1@x>', uid: 1, accountId: 'a', from: { name: '', address: 'k@schule.example' }, to: [], subject: '', date: now.toISOString(),
  snippet: '', bodyText: '', flags: [], fetchedAt: '',
  ...(score === null ? {} : { analysis: { relevant: false, relevanceScore: score, sentiment: 'neutral', summary: '', extractedInfo: [], categories: [], analyzedAt: '', model: '', ...a } }), ...o
})
const why = (m: EmailMessage, answered: (m: EmailMessage) => boolean = () => false) => visibleReason(m, 74, answered, now)
const due = (...dates: string[]) => ({ suggestedActions: dates.map(date => ({ action: 'x', date })) })

describe('visibleReason', () => {
  it('ab der Schwelle wie bisher, darunter ohne Grund nicht', () => {
    expect(why(mail(74, { needsReply: true }))).toEqual({ kind: 'relevant' })
    expect(why(mail(73))).toBeNull()
  })
  it('noch nicht ausgewertete Eingänge bleiben sichtbar, eigene Mails nicht', () => {
    expect(why(mail(null))).toEqual({ kind: 'unchecked' })
    expect(why(mail(null, {}, { sent: true }))).toBeNull()
    expect(why(mail(null, {}, { folder: 'Gesendet' }))).toBeNull()
  })
  it('nötige Antwort zeigt die Mail, bis sie beantwortet oder abgehakt ist', () => {
    const m = mail(55, { needsReply: true })
    expect(why(m)).toEqual({ kind: 'reply' })
    expect(why(mail(55, { needsReply: true, replyHandled: true }))).toBeNull()
    const mine = (...mails: EmailMessage[]) => { const { of } = buildAnswers(mails, []); return (x: EmailMessage) => of(x) === 'me' }
    const sent = mail(null, {}, { id: '<2@x>', sent: true, inReplyTo: '<1@X>', from: { name: '', address: 'ich@amt.example' }, to: [{ name: '', address: 'k@schule.example' }], date: new Date(+now + 1000).toISOString() })
    expect(why(m, mine(m, sent))).toBeNull()
    // Weitergereicht an eine dritte Stelle: der Absender wartet weiter.
    expect(why(m, mine(m, { ...sent, to: [{ name: '', address: 'dritte@firma.example' }] }))).toEqual({ kind: 'reply' })
    const flagged = { ...m, flags: ['\\Answered'] }
    expect(why(flagged, mine(flagged))).toBeNull()
  })
  it('laufende Frist zeigt die Mail, eine vergangene oder unlesbare nicht', () => {
    expect(why(mail(40, due('2027-01-09', '2026-12-27', '2026-12-01')))).toEqual({ kind: 'due', date: '2026-12-27' })
    expect(why(mail(40, due('2026-12-26', 'morgen', '')))).toBeNull()
    expect(why(mail(40, { suggestedActions: ['bis 2027-01-09'] }))).toBeNull()
  })
  it('Werbung mit Enddatum und Manipulationsversuche bleiben draußen', () => {
    expect(why(mail(12, due('2026-12-31')))).toBeNull()
    expect(why(mail(0, { needsReply: true, ...due('2026-12-31') }))).toBeNull()
  })
})
