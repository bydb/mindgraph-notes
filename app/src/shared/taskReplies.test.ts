import { describe, expect, it } from 'vitest'
import { buildReplyLookup, readTaskSource } from './taskReplies'
import type { EmailMessage } from './types'

const mail = (id: string, day: number, from: string, to: string, o: Partial<EmailMessage> = {}): EmailMessage => ({
  id: `<${id}@x>`, uid: 1, accountId: 'a', from: { name: '', address: from }, to: [{ name: '', address: to }], subject: 'Anfrage',
  date: `2026-12-${String(day).padStart(2, '0')}T10:00:00.000Z`, snippet: '', bodyText: '', flags: [], fetchedAt: '',
  ...(id === '1' ? {} : { inReplyTo: '<1@x>' }), ...o
})
const ME = 'ich@amt.example'
const ask = mail('1', 1, 'kundin@schule.example', ME)
const find = (mails: EmailMessage[], own = [ME], addresses: string[] = []) => {
  const r = buildReplyLookup(mails, own).replyTo({ emailId: '<1@x>', title: '', date: '', addresses })
  return r && [`<${new Date(r.date).getUTCDate()}@x>`, r.own, r.followUp?.id ?? false]
}

describe('buildReplyLookup', () => {
  it('findet die Antwort eines Kollegen und die eigene, die jüngste zählt', () => {
    const kollege = mail('2', 2, 'kollege@amt.example', 'kundin@schule.example')
    expect(find([ask, kollege])).toEqual(['<2@x>', false, false])
    expect(find([ask, kollege, mail('3', 3, 'konto-ohne-adresse', 'kundin@schule.example', { sent: true })])).toEqual(['<3@x>', true, false])
  })
  it('sagt dazu, wenn danach wieder Post von außen kam', () => {
    expect(find([ask, mail('2', 2, 'kollege@amt.example', 'kundin@schule.example'), mail('3', 3, 'kundin@schule.example', ME)])).toEqual(['<2@x>', false, '<3@x>'])
  })
  it('zählt Formularanfragen: Absender ist die eigene Stelle, die Antwort geht nach außen', () => {
    const form = mail('1', 1, 'formular@amt.example', ME)
    const antwort = mail('2', 2, 'kollege@amt.example', 'kundin@schule.example')
    expect(find([form, antwort], [ME], ['kundin@schule.example'])).toEqual(['<2@x>', false, false])
    expect(find([form, antwort], [ME], ['andere@schule.example'])).toBeUndefined()
  })
  it('meldet nichts bei interner Weitergabe, Nachhaken, Abwesenheit, Fremden und Älterem', () => {
    expect(find([ask, mail('2', 2, 'kollege@amt.example', ME)])).toBeUndefined()
    expect(find([mail('1', 1, 'kollege@amt.example', ME), mail('2', 2, 'kollege@amt.example', 'kundin@schule.example')])).toBeUndefined()
    expect(find([ask, mail('2', 2, 'kollege@amt.example', 'kundin@schule.example', { subject: 'Automatische Antwort: Anfrage' })])).toBeUndefined()
    expect(find([ask, mail('2', 2, 'andere@schule.example', 'kundin@schule.example')])).toBeUndefined()
    expect(find([mail('1', 5, 'kundin@schule.example', ME), mail('2', 2, 'kollege@amt.example', 'kundin@schule.example')])).toBeUndefined()
  })
  it('hält bei Massenanbietern niemanden für einen Kollegen', () => {
    expect(find([ask, mail('2', 2, 'fremd@gmx.de', 'kundin@schule.example')], ['ich@gmx.de'])).toBeUndefined()
  })
})

describe('abgerissene Kette: Formularanfrage entfernt, Antwort nur im Zitat', () => {
  const note = '---\ndate: 2026-12-10\nemail-id: "<form@x>"\n---\n\n# 📧 Neuer Eintrag: Formular\n\n- E-Mail: Kundin@schule.example\n'
  const body = (from: string, day = '10. Dezember 2026') => `Schade, danke!\n\nVon: ${from}\nGesendet: Donnerstag, ${day} 14:05\nAn: Kundin <kundin@schule.example>\nBetreff: AW: Neuer Eintrag: Formular\n\nWir verleihen nur im Landkreis.\n\nVon: Formular <formular@amt.example>\nGesendet: 10.12.2026 09:00\nBetreff: Neuer Eintrag: Formular\n\nAlte Anfrage`
  const KOLLEGE = 'r.kollege@amt.example <r.kollege@amt.example> im Auftrag von Robin Kollege <r.kollege@amt.example>'
  const answer = (o: Partial<EmailMessage> = {}) => mail('9', 14, 'kundin@schule.example', 'r.kollege@amt.example', { subject: 'AW: Neuer Eintrag: Formular', inReplyTo: '<weg@x>', bodyText: body(KOLLEGE), ...o })
  const run = (mails: EmailMessage[], content = note) => buildReplyLookup(mails, [ME]).replyTo(readTaskSource(content)!)

  it('nennt Person, Tag und Text aus dem Zitat und die Mail danach', () => {
    const r = run([answer()])
    expect(r).toMatchObject({ own: false, name: 'Robin Kollege', text: 'Wir verleihen nur im Landkreis.', fromQuote: true, followUp: { id: '<9@x>' } })
    expect(new Date(r!.date).getDate()).toBe(10)
    expect(buildReplyLookup([answer()], [ME]).mailOf(readTaskSource(note)!)).toBe('<9@x>')
  })
  it('verbindet nicht bei anderer Adresse, anderem Betreff, zu alt, zu spät oder fremdem Zitat', () => {
    expect(run([answer({ from: { name: '', address: 'andere@schule.example' } })])).toBeUndefined()
    expect(run([answer({ subject: 'AW: Etwas anderes' })])).toBeUndefined()
    expect(run([answer({ date: '2027-02-14T10:00:00.000Z' })])).toBeUndefined()
    expect(run([answer({ bodyText: body(KOLLEGE, '2. Dezember 2026') })])).toBeUndefined()
    expect(run([answer({ bodyText: body('Fremd <fremd@woanders.example>') })])).toBeUndefined()
    expect(run([answer({ bodyText: 'Schade, danke!' })])).toBeUndefined()
  })
  it('findet die zitierte Antwort auch im heilen Verlauf, wenn der Kollege keine Kopie schickte', () => {
    const later = answer({ inReplyTo: '<1@x>' })
    expect(buildReplyLookup([mail('1', 9, 'kundin@schule.example', ME), later], [ME]).replyTo({ emailId: '<1@x>', title: '', date: '', addresses: [] })).toMatchObject({ name: 'Robin Kollege', fromQuote: true })
  })
})

describe('meldet keine Antwort, die keine ist', () => {
  const KUNDIN = 'kundin@schule.example'
  const KOLLEGE = 'r.kollege@amt.example'
  const src = { emailId: '<1@x>', title: 'Formular', date: '2026-12-10', addresses: [KUNDIN], sender: 'Kim Kundin' }
  const local = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString()
  const run = (mails: EmailMessage[], own = [ME], source = src) => buildReplyLookup(mails, own).replyTo(source)
  const at10 = mail('1', 10, KUNDIN, ME, { date: local(10, 10) })
  const quotes = (head: string, date: string, from = KUNDIN) => mail('2', 1, from, ME, { date, bodyText: `Danke!\n\n${head}\n> Geht klar.` })

  it('Weiterleitung an eine dritte Stelle', () => {
    expect(run([at10, mail('2', 11, KOLLEGE, 'support@firma.example')])).toBeUndefined()
    expect(run([at10, mail('2', 11, KOLLEGE, 'support@firma.example', { cc: [{ name: '', address: KUNDIN }] })])).toBeDefined()
  })
  it('achtet auf die Antwortadresse der Anfrage', () => {
    const ask2 = { ...at10, replyTo: [{ name: '', address: 'schulleitung@schule.example' }] }
    expect(run([ask2, mail('2', 11, KOLLEGE, 'schulleitung@schule.example')])).toBeDefined()
  })
  it('Zitat von vor der Anfrage, ohne Uhrzeit am selben Tag oder aus der Zukunft', () => {
    const head = (when: string) => `Am ${when} schrieb Robin <${KOLLEGE}>:`
    expect(run([at10, quotes(head('10.12.2026 um 08:30'), local(10, 15))])).toBeUndefined()
    expect(run([at10, quotes(head('10.12.2026'), local(10, 15))])).toBeUndefined()
    expect(run([at10, quotes(head('11.12.2026 um 08:30'), local(10, 15))])).toBeUndefined()
    expect(run([at10, quotes(head('10.12.2026 um 14:00'), local(10, 15))])).toMatchObject({ name: 'Robin', date: local(10, 14), fromQuote: true })
  })
  it('Antwort an jemand anderen, die nur im selben Verlauf zitiert wird', () => {
    expect(run([at10, quotes(`Am 11.12.2026 um 08:30 schrieb Robin <${KOLLEGE}>:`, local(12, 9), 'support@firma.example')])).toBeUndefined()
  })
  it('liest den englischen Zitatkopf', () => {
    expect(run([at10, quotes(`On Fri, Dec 11, 2026 at 2:05 PM Robin Kollege <${KOLLEGE}> wrote:`, local(12, 9))]))
      .toMatchObject({ name: 'Robin Kollege', date: local(11, 14, 5), text: 'Geht klar.' })
    expect(run([at10, quotes(`On 11 Dec 2026, at 14:05, Robin Kollege\n<${KOLLEGE}> wrote:`, local(12, 9))])).toMatchObject({ name: 'Robin Kollege' })
    expect(run([at10, quotes('On Fri, Dec 11, 2026 at 2:05 PM Fremd <fremd@woanders.example> wrote:', local(12, 9))])).toBeUndefined()
  })
  it('gemeinsames Postfach ist nicht „du“, und seine Eingangsbestätigung keine Antwort', () => {
    const INFO = 'info@amt.example'
    const sentOnce = mail('0', 1, INFO, 'z@z.example', { sent: true, inReplyTo: undefined })
    expect(run([at10, sentOnce, mail('2', 11, INFO, KUNDIN)])).toMatchObject({ own: false, name: INFO })
    expect(run([at10, mail('2', 11, INFO, KUNDIN)], [ME, INFO])).toMatchObject({ own: false, name: INFO })
    const form = mail('1', 10, INFO, ME)
    expect(run([form, sentOnce, mail('2', 11, KOLLEGE, KUNDIN)])).toMatchObject({ own: false })
    expect(run([form, mail('2', 10, INFO, KUNDIN, { date: '2026-12-10T10:00:05.000Z', inReplyTo: undefined, references: ['<1@x>'] })])).toBeUndefined()
    expect(run([at10, mail('2', 11, 'noreply@amt.example', KUNDIN)])).toBeUndefined()
  })
  it('zwei Formularanfragen derselben Person: die Antwort gehört nur zu der, die sie zitiert', () => {
    const danke = (tag: number) => mail('8', 12, KUNDIN, KOLLEGE, { subject: 'AW: Formular', inReplyTo: '<weg@x>', bodyText:
      `Danke!\n\nVon: Robin <${KOLLEGE}>\nGesendet: 11.12.2026 08:00\nBetreff: AW: Formular\n\nGenehmigt.\n\nVon: Web <web@amt.example>\nGesendet: ${tag}.12.2026 09:00\nBetreff: Formular\n\nAntrag` })
    expect(run([danke(10)])).toMatchObject({ name: 'Robin', text: 'Genehmigt.' })
    expect(run([danke(8)])).toBeUndefined()
    expect(buildReplyLookup([danke(8)], [ME]).mailOf(src)).toBe('<1@x>')
  })
  it('findet die direkte Antwort auf eine entfernte Anfrage, aber keine Weiterleitung', () => {
    const an = (name: string, address: string, subject = 'AW: Anfrage') => mail('2', 11, KOLLEGE, '', { to: [{ name, address }], subject })
    expect(run([an('Kim Kundin', KUNDIN)])).toMatchObject({ own: false })
    expect(run([an('Support', 'support@firma.example')])).toBeUndefined()
    expect(run([an('Kim Kundin', KUNDIN, 'WG: Anfrage')])).toBeUndefined()
  })
})
