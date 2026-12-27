// Hat zu der Mail, aus der eine Aufgabe stammt, danach schon jemand von uns geantwortet?
//
// Eine Antwort ist KEIN Beleg für „erledigt“ („ich kümmere mich darum“). Hier wird nur festgestellt,
// wer wann geschrieben hat — abhaken muss der Mensch. Im Zweifel kein Hinweis: ein falsches
// „hat geantwortet“ lässt eine echte Aufgabe liegen, ein fehlendes kostet nur eine Nachfrage.
import { splitMailBody } from './emailQuote'
import { buildThreadLookup, normalizeMessageId, readEmailId } from './emailThreads'
import { isSentMail } from './emailRelevance'
import type { EmailMessage } from './types'

export interface TaskReply {
  /** Der Nutzer selbst; sonst jemand mit einer Adresse derselben Maildomain. */
  own: boolean
  name: string
  date: string
  text: string
  /** Letzte Post von außen NACH dieser Antwort: „danke, passt“ oder eine neue Bitte. */
  followUp?: EmailMessage
  /** Die Antwort selbst liegt nicht vor, sie steht nur als Zitat in `followUp`. */
  fromQuote?: boolean
}

/** Was eine Mail-Notiz über ihre Herkunft weiß — reicht auch, wenn die Mail selbst entfernt wurde. */
export interface TaskSource { emailId: string; title: string; date: string; addresses: string[]; sender?: string }

export function readTaskSource(content: string): TaskSource | undefined {
  const emailId = readEmailId(content)
  if (!emailId) return undefined
  return {
    emailId,
    title: content.match(/^#[ \t]+(.+)$/m)?.[1] ?? '',
    date: content.match(/^date:[ \t]*["']?(\d{4}-\d{2}-\d{2})/m)?.[1] ?? '',
    sender: content.match(/^von:[ \t]*["']?(?:\[\[)?(.+?)(?:\]\])?["']?[ \t]*\r?$/m)?.[1] ?? '',
    addresses: [...new Set((content.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) ?? []).map(a => a.toLowerCase()))]
  }
}

// Dieselbe Domain heißt bei Massenanbietern nichts über Zusammengehörigkeit.
const PUBLIC_DOMAIN = /^(?:gmail|googlemail|gmx|web|t-online|outlook|hotmail|live|msn|icloud|me|mac|yahoo|aol|freenet|arcor|posteo|mailbox|proton|protonmail|1und1|online|vodafone|ymail)\.[a-z.]+$/
const AUTO_REPLY = /^\s*(?:(?:re|aw)\s*:\s*)?(?:automatische antwort|automatic reply|auto(?:matic)?[- ]?reply|auto[- ]?antwort|abwesenheit|out of office|(?:eingangs|empfangs)bestätigung)/i
const FORWARD = /^\s*(?:wg|fwd?|weitergeleitet)\s*:/i
// Hinter solchen Adressen sitzen mehrere Menschen oder ein Automat: nie „du“, genannt wird das Postfach.
const SHARED = /^(?:info|kontakt|contact|mail|e?-?mail|post|poststelle|office|b(?:ü|ue)ro|verwaltung|sekretariat|zentrale|service|support|team|hallo|anfragen?|verleih|ausleihe|buchung|anmeldung|formular|webformular|website|web)@/
/** Sammelpostfach, hinter dem mehrere Menschen sitzen. */
export const isSharedMailbox = (a: string): boolean => SHARED.test(a)
export const ROBOT = /^(?:no-?reply|do-?not-?reply|mailer-daemon|postmaster)@/

const address = (a: { address?: string } | undefined): string => (a?.address ?? '').trim().toLowerCase()
const domain = (a: string): string => a.includes('@') ? a.slice(a.lastIndexOf('@') + 1) : ''
const time = (mail: EmailMessage): number => new Date(mail.date).getTime() || 0
const DAY = 24 * 60 * 60 * 1000
const FORM_WINDOW = 30 * DAY

const subjectCore = (subject: string): string =>
  subject.toLowerCase().replace(/^[^\p{L}\d]+/u, '').replace(/^(?:(?:re|aw|antw|wg|fwd?)\s*:\s*)+/, '').replace(/\s+/g, ' ').trim()

const MONTHS = ['jan', 'feb', 'mär', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez']
const MONTHS_EN = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

interface QuotedMoment { day: number; at?: number }

/** Tag und, wenn genannt, Uhrzeit aus einem Zitatkopf. */
function quotedMoment(line: string): QuotedMoment | undefined {
  const num = line.match(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/)
  const word = line.match(/\b(\d{1,2})\.?\s+(\p{L}{3})\p{L}*\.?,?\s+(\d{4})\b/u)
  const us = line.match(/\b(\p{L}{3})\p{L}*\.?\s+(\d{1,2}),\s*(\d{4})\b/u)
  const month = (m: string): number => Math.max(MONTHS.indexOf(m.toLowerCase()), MONTHS_EN.indexOf(m.toLowerCase()))
  const [d, m, y] = num ? [+num[1], +num[2] - 1, +num[3]] : word ? [+word[1], month(word[2]), +word[3]] : us ? [+us[2], month(us[1]), +us[3]] : [0, -1, 0]
  const day = new Date(y, m, d)
  // Der 31. Februar rollt sonst still in den März.
  if (m < 0 || day.getMonth() !== m || day.getDate() !== d) return undefined
  const clock = line.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*([ap])\.?m\b)?/i)
  if (!clock) return { day: day.getTime() }
  const hour = clock[3] ? (+clock[1] % 12) + (/p/i.test(clock[3]) ? 12 : 0) : +clock[1]
  return hour < 24 && +clock[2] < 60 ? { day: day.getTime(), at: new Date(y, m, d, hour, +clock[2]).getTime() } : { day: day.getTime() }
}

interface QuoteHead { start: number; end: number; from: string; name: string; when?: QuotedMoment }

const OUTLOOK_FROM = /^[*_]*(?:von|from)\s*:/i
const ADDRESS = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g

function quoteHeadAt(lines: string[], start: number): QuoteHead | undefined {
  const outlook = OUTLOOK_FROM.test(lines[start])
  if (!outlook && !/^(?:am|on)\s.*\d/i.test(lines[start])) return undefined
  const head = lines.slice(start, start + (outlook ? 8 : 3))
  // „Am … schrieb …:“ darf umbrochen sein; Outlook nennt Absender und Datum in eigenen Zeilen.
  const last = outlook ? head.findIndex(l => /^[*_]*(?:betreff|subject)\s*:/i.test(l)) : head.findIndex(l => /:\s*$/.test(l))
  if (last < 0) return undefined
  const joined = head.slice(0, last + 1).join(' ')
  if (!outlook && !/\b(?:schrieb|wrote)\b/i.test(joined)) return undefined
  const when = quotedMoment(outlook ? head.find(l => /^[*_]*(?:gesendet|sent|datum|date)\b[^:]*:/i.test(l)) ?? '' : joined)
  // Deutsch steht der Name hinter dem Verb, englisch zwischen Datum und Verb.
  const behind = joined.replace(/^.*?\b(?:schrieb|wrote)\b/i, '')
  const sender = outlook ? head[0].replace(/^[*_]*(?:von|from)\s*:[*_\s]*/i, '')
    : /\p{L}/u.test(behind) ? behind
      : joined.replace(/\bwrote\b.*$/i, '').replace(/^on\s.*?\d{4}(?:,?\s*(?:at\s+)?\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\b\.?)?)?(?:\s*(?:gmt|utc)?[+-]\d{4})?[\s,]*/i, '')
  const person = sender.split(/\s(?:im auftrag von|on behalf of)\s/i).at(-1)!
  const found = new Set((person.match(ADDRESS) ?? []).map(a => a.toLowerCase()))
  // Zwei verschiedene Adressen: nicht entscheiden, wer geschrieben hat.
  const from = found.size === 1 ? [...found][0] : ''
  return { start, end: start + last, from, name: person.replace(/[<[(].*$/, '').replace(/["']/g, '').trim() || from, when }
}

/** Der jüngste Zitatkopf einer Mail und der davor: wer schrieb das, und worauf antwortete er? */
function quoteChain(mail: EmailMessage): { reply: QuoteHead; text: string; before?: QuoteHead } | undefined {
  const lines = splitMailBody(mail.bodyText, mail.subject, !!mail.inReplyTo).quoted.split('\n').map(l => l.replace(/^[\s>]+/, ''))
  const heads: QuoteHead[] = []
  for (let i = 0; i < lines.length && heads.length < 2; i++) {
    // Der jüngste Kopf muss lesbar sein; sonst gälte ein älterer als direkte Antwort.
    const head = quoteHeadAt(lines, i)
    if (head) { heads.push(head); i = head.end } else if (!heads.length && OUTLOOK_FROM.test(lines[i])) return undefined
  }
  const [reply, before] = heads
  return reply && { reply, before, text: lines.slice(reply.end + 1, before?.start).join('\n').replace(/\n{3,}/g, '\n\n').trim() }
}

/** `ownAddresses`: Adressen der eingerichteten Konten; Absender gesendeter Mails kommen dazu. */
export interface ReplyLookup {
  replyTo: (source: TaskSource) => TaskReply | undefined
  /** Mail des Verlaufs, zu dem die Notiz gehört — auch wenn nur die Kundenadresse sie verbindet. */
  mailOf: (source: TaskSource) => string
}

export function buildReplyLookup(mails: EmailMessage[], ownAddresses: Iterable<string>): ReplyLookup {
  const ours = new Set([...ownAddresses].map(a => a.trim().toLowerCase()))
  for (const mail of mails) if (isSentMail(mail) && address(mail.from).includes('@')) ours.add(address(mail.from))
  const own = new Set([...ours].filter(a => !SHARED.test(a)))
  const team = new Set([...ours].map(domain).filter(d => d && !PUBLIC_DOMAIN.test(d)))
  const byMe = (mail: EmailMessage): boolean => own.has(address(mail.from)) || (isSentMail(mail) && !SHARED.test(address(mail.from)))
  const inside = (a: string): boolean => ours.has(a) || team.has(domain(a))

  const threadOf = buildThreadLookup(mails)
  const threads = new Map<string, EmailMessage[]>()
  const byId = new Map<string, EmailMessage>()
  for (const mail of mails) {
    const id = normalizeMessageId(mail.id || '')
    if (!id || byId.has(id)) continue
    byId.set(id, mail)
    const key = threadOf(id)
    const list = threads.get(key)
    if (list) list.push(mail)
    else threads.set(key, [mail])
  }

  const byOutsider = (mail: EmailMessage): boolean => !isSentMail(mail) && !inside(address(mail.from))
  const sourceMail = (source: TaskSource): EmailMessage | undefined => byId.get(normalizeMessageId(source.emailId))

  /** Wer eine Antwort bekommen muss, damit sie eine ist: der Fragende — beim Webformular der Kunde aus der Notiz. */
  const askers = (source: TaskSource, mail: EmailMessage): Set<string> => new Set([
    address(mail.from), ...(mail.replyTo ?? []).map(address),
    ...(byOutsider(mail) ? [] : source.addresses.filter(a => !inside(a)))
  ].filter(a => a.includes('@') && !ROBOT.test(a)))

  /** Antwort von uns, die der Fragende selbst zitiert. Von einer entfernten Anfrage ist nur der Tag bekannt. */
  const quotedReply = (mail: EmailMessage, since: { at?: number; day: number }, formRequest: boolean): TaskReply | undefined => {
    const chain = byOutsider(mail) ? quoteChain(mail) : undefined
    if (!chain?.text || !chain.reply.from || !inside(chain.reply.from) || !chain.reply.when) return undefined
    const { when, from, name } = chain.reply
    // Zitate aus der Zukunft gibt es nicht.
    if ((when.at ?? when.day) > time(mail)) return undefined
    if (when.day < since.day) return undefined
    if (formRequest) {
      // Mehrere Anfragen über dasselbe Formular sehen gleich aus. Erst das Zitat UNTER der Antwort
      // zeigt, auf welche sie sich bezieht — und dass sie danach kam.
      if (chain.before?.when?.day !== since.day) return undefined
      if (since.at && chain.before.when.at && Math.abs(chain.before.when.at - since.at) > 5 * 60 * 1000) return undefined
    } else if (when.day === since.day && !(when.at && since.at && when.at > since.at)) return undefined
    const shared = SHARED.test(from)
    return { own: own.has(from), name: shared ? from : name, date: new Date(when.at ?? when.day + DAY / 2).toISOString(), text: chain.text, followUp: mail, fromQuote: true }
  }
  const dayOf = (at: number): number => new Date(at).setHours(0, 0, 0, 0)

  /**
   * Anfragen über ein Webformular kommen von der eigenen Stelle; der Kunde steht nur im Text. Ist die
   * Kette abgerissen, verbindet ihn seine Adresse: gleiche Adresse UND gleicher Betreff, binnen 30 Tagen.
   */
  const formReply = (source: TaskSource): TaskReply | undefined => {
    const mail = sourceMail(source)
    const at = mail ? time(mail) : 0
    const day = at ? dayOf(at) : source.date ? new Date(`${source.date}T00:00:00`).getTime() || 0 : 0
    const subject = subjectCore(source.title)
    if ((mail && byOutsider(mail)) || !day || !subject) return undefined
    return [...byId.values()].filter(m => byOutsider(m) && source.addresses.includes(address(m.from)) &&
      subjectCore(m.subject || '') === subject && time(m) > (at || day) && time(m) - day < FORM_WINDOW && !AUTO_REPLY.test(m.subject || ''))
      .sort((a, b) => time(a) - time(b)).map(m => quotedReply(m, { at: at || undefined, day }, true)).filter(r => !!r).at(-1)
  }

  const asReply = (reply: EmailMessage, thread: EmailMessage[]): TaskReply => ({
    own: byMe(reply), name: SHARED.test(address(reply.from)) ? address(reply.from) : reply.from.name || reply.from.address, date: reply.date,
    text: splitMailBody(reply.bodyText, reply.subject, !!reply.inReplyTo).fresh || reply.snippet,
    followUp: thread.filter(m => time(m) > time(reply) && byOutsider(m) && !AUTO_REPLY.test(m.subject || '')).at(-1)
  })
  const fromUs = (m: EmailMessage): boolean => (byMe(m) || isSentMail(m) || inside(address(m.from))) && !ROBOT.test(address(m.from)) && !AUTO_REPLY.test(m.subject || '')
  const recipients = (m: EmailMessage): { name?: string; address?: string }[] => [...(m.to ?? []), ...(m.cc ?? [])]
  const threadMails = (id: string): EmailMessage[] => [...(threads.get(threadOf(id)) ?? [])].sort((a, b) => time(a) - time(b))

  const direct = (source: TaskSource, mail: EmailMessage): TaskReply | undefined => {
    if (byMe(mail) || isSentMail(mail) || !time(mail)) return undefined
    const targets = askers(source, mail)
    const later = threadMails(mail.id).filter(m => time(m) > time(mail))
    const reply = later.filter(m => {
      if (!fromUs(m)) return false
      // Wer die Bitte geschickt hat, beantwortet sie mit einer zweiten Mail nicht. Ein gemeinsames
      // Postfach schon — aber nur mit Bezug, sonst ist es die automatische Bestätigung des Formulars.
      if (!byMe(m) && address(m.from) === address(mail.from) && !(SHARED.test(address(m.from)) && m.inReplyTo)) return false
      // Weitergereicht, intern oder an eine dritte Stelle, ist keine Antwort an den Fragenden.
      return recipients(m).map(address).some(a => targets.has(a))
    }).at(-1)
    if (reply) return asReply(reply, later)
    const since = { at: time(mail), day: dayOf(time(mail)) }
    return later.filter(m => targets.has(address(m.from)) && !AUTO_REPLY.test(m.subject || '')).map(m => quotedReply(m, since, false)).filter(r => !!r).at(-1)
  }

  /** Anfrage entfernt: eine Antwort, die sich in den Kopfdaten auf sie bezieht und an ihren Absender geht. */
  const orphaned = (source: TaskSource): TaskReply | undefined => {
    const id = normalizeMessageId(source.emailId)
    const sender = source.sender?.trim().toLowerCase()
    if (!sender) return undefined
    const thread = threadMails(id)
    const reply = thread.filter(m => fromUs(m) && !FORWARD.test(m.subject || '') && normalizeMessageId(m.inReplyTo || '') === id &&
      recipients(m).some(a => address(a) === sender || a.name?.trim().toLowerCase() === sender)).at(-1)
    return reply && asReply(reply, thread)
  }

  return {
    replyTo: source => {
      const mail = sourceMail(source)
      return (mail ? direct(source, mail) : orphaned(source)) ?? formReply(source)
    },
    mailOf: source => formReply(source)?.followUp?.id ?? source.emailId
  }
}
