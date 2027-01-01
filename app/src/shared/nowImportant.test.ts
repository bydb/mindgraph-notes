import { describe, expect, it } from 'vitest'
import { buildMailLabels } from './emailLabel'
import { buildThreadLookup } from './emailThreads'
import { NOW_LIMIT, buildLastIncoming, buildNow, finishTasks, groupNow, moreIn, postponeRow, suggestedStep } from './nowImportant'
import { buildReplyLookup } from './taskReplies'
import { decide, emptyTriage, triageKey, waitFor, type TriageState, type TriageTask } from './taskTriage'
import type { EmailMessage } from './types'

const NOW = new Date(2026, 5, 15, 10).getTime()
const at = (days: number): Date => new Date(2026, 5, 15 + days, 9)
const ME = 'ich@amt.example'
const mail = (id: string, days: number, over: Partial<EmailMessage> = {}, needsReply = true): EmailMessage => ({
  id: `${id}@x`, uid: 1, accountId: 'a', from: { name: `Person ${id}`, address: `${id}@schule.example` }, to: [{ name: '', address: ME }],
  subject: `Thema ${id}`, date: at(days).toISOString(), snippet: '', bodyText: '', flags: [], fetchedAt: '',
  analysis: { relevant: true, relevanceScore: 70, needsReply, suggestedActions: [] } as unknown as EmailMessage['analysis'], ...over
})
const sent = (id: string, days: number, to: string): EmailMessage =>
  mail(id, days, { sent: true, from: { name: 'Ich', address: ME }, to: [{ name: '', address: `${to}@schule.example` }], inReplyTo: `${to}@x`, analysis: undefined })
const task = (text: string, days: number | null, from?: string, over: Partial<TriageTask> = {}): TriageTask => ({
  notePath: `${from ?? 'n'}-${text}.md`, noteTitle: 'Notiz', text, line: 1, dueDate: days === null ? undefined : at(days), emailId: from && `${from}@x`, ...over
})
const run = (tasks: TriageTask[], mails: EmailMessage[] = [], state: TriageState = emptyTriage(), now = NOW) => {
  const lookup = buildReplyLookup(mails, [ME])
  return buildNow({
    tasks, mails, state, now, threadOf: buildThreadLookup(mails), labelOf: buildMailLabels(mails, [ME]),
    replyTo: t => t.emailId ? lookup.replyTo({ emailId: t.emailId, title: '', date: '', addresses: [] }) : undefined
  })
}

describe('Jetzt wichtig', () => {
  it('fasst Mails und Aufgaben eines Verlaufs zu einer Zeile zusammen', () => {
    const { rows } = run([task('Angebot prüfen', 1, 'a'), task('Raum buchen', null, 'b')], [mail('a', -3), mail('b', -1, { subject: 'AW: Thema a', inReplyTo: 'a@x' })])
    expect(rows).toHaveLength(1)
    expect(rows[0].topic).toBe('Thema a')
    expect(rows[0].tasks.map(t => t.text)).toEqual(['Angebot prüfen', 'Raum buchen'])
    expect(rows[0].mail?.id).toBe('b@x')
  })

  it('zeigt höchstens sieben; reine Mails darüber hinaus stehen in moreMails', () => {
    const { rows, moreMails } = run([], Array.from({ length: 10 }, (_, i) => mail(`m${i}`, -i)))
    expect(rows).toHaveLength(NOW_LIMIT)
    expect(moreMails).toHaveLength(3)
  })

  it('ordnet: Drängendes, dann Wartende, dann diese Woche', () => {
    const { rows } = run([task('Bericht abgeben', 5), task('Vertrag senden', 0)], [mail('a', -1)])
    expect(rows.map(r => r.tasks[0]?.text ?? r.topic)).toEqual(['Vertrag senden', 'Thema a', 'Bericht abgeben'])
  })

  it('lässt Freiwilliges, Abgelaufenes, Fernes und Fristloses unten', () => {
    expect(run([
      task('Falls gewünscht, Grüße erwidern', -3), task('Passwort zurücksetzen', -2), task('Planung', 30), task('Idee', null)
    ]).rows).toEqual([])
    expect(run([task('Passwort zurücksetzen', 0), task('Rechnung prüfen und bei Bedarf melden', 0)]).rows).toHaveLength(2)
  })

  it('wertet eine rein freiwillige Mail nicht als Warten', () => {
    const m = mail('a', -1)
    m.analysis!.suggestedActions = [{ action: 'Falls gewünscht, kurz danken' }]
    expect(run([], [m]).rows).toEqual([])
  })

  it('Kopien, Automaten und Verdachtsfälle warten nicht', () => {
    const cc = mail('a', -1, { to: [{ name: '', address: 'wer@schule.example' }], cc: [{ name: '', address: ME }] })
    const bot = mail('b', -1, { from: { name: 'Shop', address: 'noreply@shop.example' } })
    const bad = mail('c', -1); bad.analysis!.relevanceScore = 0
    expect(run([], [cc, bot, bad]).rows).toEqual([])
  })

  it('nach eigener Antwort bleibt die Zusage stehen, überfällig vor den übrigen', () => {
    const mails = [mail('a', -3), sent('s', -1, 'a')]
    const { rows } = run([task('Bericht abgeben', 5), task('Unterlagen schicken', -2, 'a')], mails)
    expect(rows.map(r => r.tasks[0].text)).toEqual(['Unterlagen schicken', 'Bericht abgeben'])
    expect(run([task('Unterlagen schicken', -61, 'a')], mails).rows).toEqual([])
    expect(run([task('Unterlagen schicken', 8, 'a')], mails).rows).toEqual([])
    expect(run([task('Unterlagen schicken', 2, 'a')], mails).rows).toHaveLength(1)
  })

  it('Gleichlautendes desselben Absenders mit gleicher Frist wird eine Zeile, beide Aufgaben bleiben', () => {
    const from = { name: 'Amt', address: 'amt@schule.example' }
    const { rows } = run([task('Rechnungsportal Zugang einrichten', 1, 'a'), task('Zugang Rechnungsportal einrichten', 1, 'b')], [mail('a', -3, { from }), mail('b', -2, { from })])
    expect(rows).toHaveLength(1)
    expect(rows[0].tasks).toHaveLength(2)
    expect(rows[0].waiting).toHaveLength(2)
  })

  it('verschiedene Nummern, Absender oder Fristen bleiben getrennt', () => {
    const from = { name: 'Amt', address: 'amt@schule.example' }
    const same = [mail('a', -3, { from }), mail('b', -2, { from })]
    expect(run([task('Raum 101 buchen', 1, 'a'), task('Raum 202 buchen', 1, 'b')], same).rows).toHaveLength(2)
    expect(run([task('Raum Nord buchen', 1, 'a'), task('Raum Süd buchen', 1, 'b')], same).rows).toHaveLength(2)
    expect(run([task('Vorgang A prüfen', 1, 'a'), task('Vorgang B prüfen', 1, 'b')], same).rows).toHaveLength(2)
    expect(run([task('Raum Nord buchen', 1, 'a'), task('Raum Nord buchen', 2, 'b')], same).rows).toHaveLength(2)
    expect(run([task('Raum Nord buchen', 1, 'a'), task('Raum Nord buchen', 1, 'b')], [mail('a', -3), mail('b', -2)]).rows).toHaveLength(2)
  })

  it('eine wartende Mail fehlt nie, auch wenn ihre Aufgabe unten steht', () => {
    const seven = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta'].map(x => task(x, 0))
    const { rows, moreMails } = run([...seven, task('Liste senden', 5, 'a')], [mail('a', -2)])
    expect(rows.some(r => r.waiting.length > 0)).toBe(false)
    expect(moreMails.map(m => m.mail.id)).toEqual(['a@x'])
    // Zurückgestellt, danach kommt eine fristlose Aufgabe im selben Verlauf dazu.
    const later = postponeRow(run([], [mail('a', -2)]).rows[0], emptyTriage(), NOW)
    expect(run([task('Irgendwann ansehen', null, 'a')], [mail('a', -2)], later.state).moreMails).toHaveLength(1)
  })

  it('nach Später kommt der Vorgang vollständig zurück', () => {
    const mails = [mail('a', -1)]
    const tasks = [task('Heute senden', 0, 'a')]
    const later = postponeRow(run(tasks, mails).rows[0], emptyTriage(), NOW)
    const [row] = run(tasks, mails, later.state, later.until).rows
    expect([row.tasks.length, row.waiting.length]).toEqual([1, 1])
  })

  it('eine früher geschriebene, erst danach abgeholte Mail holt den Vorgang zurück', () => {
    const mails = [mail('a', -1)]
    const later = postponeRow(run([], mails).rows[0], emptyTriage(), NOW)
    const late = mail('b', 0, { inReplyTo: 'a@x', date: new Date(NOW - 1000).toISOString(), fetchedAt: new Date(NOW + 1000).toISOString() })
    expect(run([], [...mails, late], later.state, NOW + 2000).rows).toHaveLength(1)
  })

  it('zweimal derselbe Text in einer Notiz: Später trifft nur die eine', () => {
    const [x, y] = [task('Anrufen', 0), task('Anrufen', 0, undefined, { line: 2, nth: 1 })]
    const [first] = run([x, y]).rows
    const left = run([x, y], [], postponeRow(first, emptyTriage(), NOW).state).rows
    expect(left.map(r => r.tasks[0])).toEqual([first.tasks[0] === x ? y : x])
  })

  it('eine andere wartende Mail zählt neben der Aufgabe extra', () => {
    const own = run([task('Liste senden', 1, 'a')], [mail('a', -2)]).rows[0]
    expect([own.waiting.length, moreIn(own)]).toEqual([1, 0])
    const [other] = run([task('Liste senden', 1, 'a')], [mail('a', -3, {}, false), mail('b', -1, { inReplyTo: 'a@x' })]).rows
    expect([other.tasks.length, other.waiting.length, moreIn(other)]).toEqual([1, 1, 1])
  })

  it('beantwortet und noch einmal nachgefragt: nur die neue Mail wartet', () => {
    const { rows } = run([], [mail('a', -5), sent('s', -4, 'a'), mail('b', -1, { from: { name: 'Person a', address: 'a@schule.example' }, inReplyTo: 's@x' })])
    expect(rows.map(r => r.waiting.map(m => m.id))).toEqual([['b@x']])
  })

  it('gleiche Frist allein verbindet zwei Verläufe nicht', () => {
    expect(run([task('Raum Nord buchen', 1, 'a'), task('Raum Süd reinigen', 1, 'b')], [mail('a', -3), mail('b', -2)]).rows).toHaveLength(2)
  })

  it('Später nimmt den ganzen Vorgang weg, bis Datum oder neue Mail ihn zurückholen', () => {
    const mails = [mail('a', -1)]
    const tasks = [task('Angebot prüfen', -1, 'a')]
    const later = postponeRow(run(tasks, mails).rows[0], emptyTriage(), NOW)
    expect(run(tasks, mails, later.state).rows).toEqual([])
    expect(run(tasks, mails, later.state, later.until).rows).toHaveLength(1)
    const answer = mail('b', 0, { inReplyTo: 'a@x', date: new Date(NOW + 1000).toISOString() })
    expect(run(tasks, [...mails, answer], later.state, NOW + 2000).rows).toHaveLength(1)
  })

  it('zurückgestellte Mails ohne Aufgabe bleiben auffindbar', () => {
    const mails = [mail('a', -1)]
    const later = postponeRow(run([], mails).rows[0], emptyTriage(), NOW)
    const { rows, moreMails } = run([], mails, later.state)
    expect(rows).toEqual([])
    expect(moreMails[0].until).toBe(later.until)
  })

  it('von Hand Gewähltes steht vorn, auch ohne Frist', () => {
    const idea = task('Konzept schreiben', null)
    const state = decide(emptyTriage(), { key: 'k', lead: idea, rest: [], known: [], others: [], kind: 'single', pushes: 0 }, 'focus', NOW)
    expect(run([task('Vertrag senden', 0), idea], [], state).rows[0].tasks[0]).toBe(idea)
  })

  it('Erledigt räumt die Entscheidung weg', () => {
    const t = task('Vertrag senden', 0)
    const { rows } = run([t])
    const later = postponeRow(rows[0], emptyTriage(), NOW)
    expect(finishTasks(rows[0], [t], later.state, NOW).entries).toEqual({})
  })
})

describe('Gruppen der Anzeige', () => {
  const texts = (tasks: TriageTask[], mails: EmailMessage[] = [], state?: TriageState) =>
    groupNow(run(tasks, mails, state).rows).map(g => `${g.id}: ${g.rows.map(r => r.tasks[0]?.text ?? r.topic).join(', ')}`)

  it('Fristen nach Datum, Wartende nach Wartezeit, nichts geht verloren', () => {
    expect(texts([task('Später', 5), task('Alt', -9), task('Morgen', 1)], [mail('a', -1), mail('b', -6)]))
      .toEqual(['picked: ', 'due: Alt, Morgen, Später', 'waiting: Thema b, Thema a'])
  })

  it('ferne Frist mit wartender Mail steht bei den Wartenden, dringend ohne Datum bei den Fristen', () => {
    expect(texts([task('Stellungnahme', 40, 'a'), task('Dringend', null, undefined, { isCritical: true })], [mail('a', -2)]))
      .toEqual(['picked: ', 'due: Dringend', 'waiting: Stellungnahme'])
  })

  it('von Hand Gewähltes steht für sich', () => {
    const chosen = task('Konzept', 50)
    const card = { key: 'k', lead: chosen, rest: [], known: [], others: [], kind: 'single' as const, pushes: 0 }
    expect(texts([chosen, task('Morgen', 1)], [], decide(emptyTriage(), card, 'focus', NOW))[0]).toBe('picked: Konzept')
  })

  it('nimmt den ersten verbindlichen Vorschlag der Mail', () => {
    const m = mail('a', -1)
    m.analysis!.suggestedActions = [{ action: 'Falls gewünscht, danken' }, { action: 'Raum bestätigen' }]
    expect(suggestedStep(m)).toBe('Raum bestätigen')
    expect(suggestedStep(undefined)).toBe('')
  })
})

describe('Eingangsregel für „Einteilen“ (F06)', () => {
  const since = NOW
  it('zählt spät abgeholte frische Mails ab dem Abruf, alte nicht', () => {
    const fetchedAt = new Date(NOW + 36e5).toISOString()
    const last = (days: number): number => buildLastIncoming([mail('a', days, { fetchedAt })], id => id)('a@x', since)
    expect(last(-1)).toBe(NOW + 36e5)
    expect(last(-5)).toBe(at(-5).getTime())
  })
  it('hält ältere Mails aus dem Gesendet-Ordner ohne Kennzeichen nicht für Eingang', () => {
    expect(buildLastIncoming([mail('a', 1, { folder: 'Gesendet' })], id => id)('a@x', since)).toBe(0)
  })
})

it('F05: „Später“ in „Jetzt wichtig“ behält den Wartegrund', () => {
  const t = task('Liste prüfen', 1), row = run([t]).rows[0]
  const card = { key: '', lead: t, rest: [], known: [], others: [], kind: 'single' as const, pushes: 0 }
  const state = waitFor(decide(emptyTriage(), card, 'later', NOW), card, 'Liste')
  expect(postponeRow(row, state, NOW + 864e5).state.entries[triageKey(t)].waitFor).toBe('Liste')
})
