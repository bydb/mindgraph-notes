import { describe, expect, it } from 'vitest'
import { buildMailLabels } from './emailLabel'
import type { EmailAnalysis, EmailMessage } from './types'

const ME = 'ich@amt.example', KUNDE = 'k@schule.example', now = new Date(2026, 11, 27, 12)
const adr = (...a: string[]) => a.map(address => ({ name: '', address }))
const mail = (a: Partial<EmailAnalysis> | null, o: Partial<EmailMessage> = {}): EmailMessage => ({
  id: '<1@x>', uid: 1, accountId: 'a', from: adr(KUNDE)[0], to: adr(ME), subject: 'Geräte', date: '2026-12-20T09:00:00.000Z',
  snippet: '', bodyText: '', flags: [], fetchedAt: '',
  ...(a ? { analysis: { relevant: true, relevanceScore: 80, sentiment: 'neutral', summary: '', extractedInfo: [], categories: [], analyzedAt: '', model: '', ...a } } : {}), ...o
})
const sent = (o: Partial<EmailMessage> = {}) => mail(null, { id: '<2@x>', sent: true, from: adr(ME)[0], to: adr(KUNDE), subject: 'AW: Geräte', date: '2026-12-21T09:00:00.000Z', ...o })
const label = (m: EmailMessage, more: EmailMessage[] = [], own = [ME]) => buildMailLabels([m, ...more], own)(m, now)
const task = { suggestedActions: [{ action: 'x', date: '2027-01-09' }] }

describe('buildMailLabels', () => {
  it('direkt angeschrieben: Antworten, Aufgabe oder nur lesen', () => {
    expect(label(mail({ needsReply: true }))).toEqual({ role: 'direct', state: 'reply' })
    expect(label(mail(task))).toEqual({ role: 'direct', state: 'task', date: '2027-01-09' })
    expect(label(mail({}))).toEqual({ role: 'direct', state: 'read' })
  })
  it('Kopie und Verteiler behalten die erkannte Bitte', () => {
    expect(label(mail({ needsReply: true, ...task }, { to: adr('kollege@amt.example'), cc: adr('ICH@amt.example') }))).toEqual({ role: 'cc', state: 'reply', date: '2027-01-09' })
    expect(label(mail(task, { to: adr('alle@amt.example') }))?.role).toBe('list')
    expect(label(mail({}, { to: [] }))?.role).toBe('list')
  })
  it('eigene Adresse auch aus gesendeten Mails, ohne jede Adresse keine Behauptung', () => {
    expect(label(mail({}), [sent({ subject: 'Neu' })], [])?.role).toBe('direct')
    expect(label(mail({}, { to: adr('alle@amt.example') }), [], [])?.role).toBe('direct')
  })
  it('eine Antwort über das Sammelpostfach macht dessen Post nicht zu eigener', () => {
    const viaInfo = sent({ from: adr('info@amt.example')[0], subject: 'Neu' })
    expect(label(mail({}, { to: adr('info@amt.example') }), [viaInfo])?.role).toBe('list')
    expect(label(mail({}, { to: adr('info@amt.example') }), [], ['info@amt.example'])?.role).toBe('direct')
  })
  it('beantwortet mit Bezug, über den Betreff oder von Hand erledigt; die Frist bleibt stehen', () => {
    const m = mail({ needsReply: true, ...task })
    expect(label(m, [sent({ inReplyTo: '<1@x>' })])).toEqual({ role: 'direct', state: 'answered', date: '2027-01-09' })
    expect(label(m, [sent()])?.state).toBe('answered')
    expect(label(mail({ needsReply: true, replyHandled: true }))?.state).toBe('handled')
  })
  it('Betreff-Abgleich nur bei Antwort an den Absender, danach und zeitnah', () => {
    const m = mail({ needsReply: true })
    expect(label(m, [sent({ to: adr('fremd@andere.example') })])?.state).toBe('reply')
    expect(label(m, [sent({ date: '2026-12-19T09:00:00.000Z' })])?.state).toBe('reply')
    expect(label(m, [sent({ subject: 'Geräte' })])?.state).toBe('reply')
    const newer = mail({ needsReply: true }, { id: '<3@x>', date: '2026-12-20T20:00:00.000Z' })
    expect(label(m, [newer, sent()])?.state).toBe('reply')
    expect(label(newer, [m, sent()])?.state).toBe('answered')
  })
  it('Antwort aus dem eigenen Haus', () => {
    const team = mail(null, { id: '<4@x>', from: adr('kollege@amt.example')[0], to: adr(KUNDE), cc: adr(ME), subject: 'AW: Geräte', date: '2026-12-21T09:00:00.000Z', inReplyTo: '<1@x>' })
    expect(label(mail({ needsReply: true }), [team])?.state).toBe('team')
  })
  it('kein Wort bei ungeprüften, eigenen und verdächtigen Mails; Werbung ist nur lesen', () => {
    expect(label(mail(null))).toBeNull()
    expect(label(mail({ relevanceScore: 0, needsReply: true }))).toBeNull()
    expect(label(mail({ relevanceScore: 12, ...task }))).toEqual({ role: 'direct', state: 'read' })
  })
})
