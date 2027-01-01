// „Jetzt wichtig“: höchstens sieben Vorgänge, je Mailverlauf eine Zeile. Reine Auswahl für die ANZEIGE —
// was hier nicht steht, bleibt in den Abschnitten darunter bzw. im Posteingang. Abgehakt wird nur von Hand.
import type { MailLabel } from './emailLabel'
import { DEFAULT_RELEVANCE_THRESHOLD, isSentMail } from './emailRelevance'
import { normalizeMessageId } from './emailThreads'
import { ROBOT, type TaskReply } from './taskReplies'
import { sameWording } from './taskRepeats'
import { decide, isFocused, laterUntil, recordDone, triageKey, type LastIncoming, type TriageCard, type TriageState, type TriageTask } from './taskTriage'
import type { EmailMessage } from './types'

export const NOW_LIMIT = 7

/** Nur für die Anzeige: von Hand gewählt, mit Frist, oder jemand wartet. */
export type NowGroup = 'picked' | 'due' | 'waiting'

export interface NowRow<T> {
  key: string
  group: NowGroup
  /** Betreff ohne AW/WG, sonst der Name der Notiz. */
  topic: string
  /** Offene Aufgaben des Vorgangs, die wichtigste zuerst. Leer, wenn nur eine Antwort aussteht. */
  tasks: T[]
  /** Unbeantwortete Mails des Vorgangs, neueste zuerst. */
  waiting: EmailMessage[]
  /** Darauf antwortet „Antworten“. */
  mail?: EmailMessage
  /** Jüngste Mail des Verlaufs, auch eine eigene. */
  latest?: EmailMessage
}

/** Wartende Mail, die oben nicht steht. */
export interface MoreMail {
  mail: EmailMessage
  /** Zurückgestellt bis. */
  until?: number
}

export interface NowInput<T> {
  tasks: T[]
  mails: EmailMessage[]
  state: TriageState
  now: number
  threadOf: (emailId: string) => string
  labelOf: (mail: EmailMessage, now: Date) => MailLabel | null
  replyTo: (task: T) => TaskReply | undefined
}

const DAY = 864e5
// Höflichkeit, kein Auftrag. Nur am Anfang: „Rechnung prüfen und bei Bedarf melden“ ist einer.
const OPTIONAL = /^\W*(?:optional\b|(?:falls|wenn|sofern) (?:gewünscht|gewollt|erwünscht|interesse)|bei (?:interesse|bedarf|wunsch)\b|if (?:desired|interested|you (?:like|wish))\b)/i
// Solche Links und Codes sind nach dem Tag wertlos.
const SHORT_LIVED = /(?:passwor[dt]|kennwort).{0,40}(?:zurück|reset|änder|neu)|(?:reset|zurücksetz).{0,40}(?:passwor[dt]|kennwort)|(?:bestätigungs|sicherheits|einmal|verifizierungs)code|verification code/i

const time = (mail: EmailMessage): number => new Date(mail.date).getTime() || 0
const topicOf = (subject: string): string => (subject || '').replace(/^(?:\s*(?:re|aw|antw|wg|fwd?)\s*(?:\[\d+\])?\s*:)+/i, '').trim()
const daysUntil = (due: Date, now: number): number =>
  Math.round((new Date(due).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY)

/** Eine wartende Mail hat keine Notizzeile; für die Wiedervorlage bekommt sie denselben Schlüsselaufbau. */
const mailTask = (mail: EmailMessage): TriageTask => ({ notePath: `mail:${normalizeMessageId(mail.id)}`, noteTitle: '', text: 'reply', line: 0, emailId: mail.id })

const voluntary = (mail: EmailMessage): boolean => {
  const texts = (mail.analysis?.suggestedActions ?? []).map(a => typeof a === 'string' ? a : String(a?.action || a?.beschreibung || ''))
  return texts.length > 0 && texts.every(text => OPTIONAL.test(text))
}

/** 0 = von Hand gewählt, 1 = drängt, 2 = jemand wartet, 3 = diese Woche, 4 = füllt nur auf, null = nicht hier. */
function tierOf(task: TriageTask, role: MailLabel['role'], reply: TaskReply | undefined, now: number): number | null {
  if (OPTIONAL.test(task.text)) return null
  if (!task.dueDate) return task.isCritical && !reply ? 2 : null
  const days = daysUntil(task.dueDate, now)
  if (days < 0 && SHORT_LIVED.test(task.text)) return null
  if (reply && !reply.followUp) {
    // Beantwortet heißt nicht erledigt: eine eigene Zusage bleibt stehen, überfällig erst recht.
    if (!reply.own || days > 7 || days < -60) return null
    return days >= 0 ? 3 : days >= -14 ? 1 : 4
  }
  if (role !== 'direct') return Math.abs(days) <= 14 ? 4 : null
  if (days >= -14 && days <= 2) return 1
  if (days > 2 && days <= 7) return 3
  return days < 0 && days >= -60 ? 4 : null
}

/** Wann eine Mail da war. Spät abgeholte zählen ab dem Abruf, aber nur frische: ein Neuabruf ist keine neue Post. */
const arrivedAt = (mail: EmailMessage, since: number): number =>
  since - time(mail) < 2 * DAY ? Math.max(time(mail), new Date(mail.fetchedAt).getTime() || 0) : time(mail)

/** Letzter Eingang je Verlauf, für „Einteilen“ und „Jetzt wichtig“ nach derselben Regel. */
export function buildLastIncoming(mails: EmailMessage[], threadOf: (emailId: string) => string): LastIncoming {
  const incoming = new Map<string, EmailMessage[]>()
  for (const mail of mails) {
    if (isSentMail(mail)) continue
    const thread = threadOf(mail.id)
    const list = incoming.get(thread)
    if (list) list.push(mail)
    else incoming.set(thread, [mail])
  }
  return (emailId, since) => (incoming.get(threadOf(emailId)) ?? []).reduce((last, mail) => Math.max(last, arrivedAt(mail, since)), 0)
}

const numbers = (text: string): string => (text.match(/\d+/g) ?? []).join(' ')

/** Dieselbe Sache in zwei Verläufen: gleicher Absender, gleiche Frist, gleiche Zahlen und gleiche Wörter. */
function sameMatter<T extends TriageTask>(a: NowRow<T>, b: NowRow<T>): boolean {
  const [x, y] = [a.tasks[0], b.tasks[0]]
  const [from, other] = [a, b].map(row => (row.mail?.from.address || '').trim().toLowerCase())
  return !!from && from === other && !!x.dueDate && !!y.dueDate && x.dueDate.toDateString() === y.dueDate.toDateString() &&
    numbers(x.text) === numbers(y.text) && sameWording(x, y)
}

/** Was in der Zeile außer dem Gezeigten noch steckt. Eine Mail und die Aufgabe daraus sind EINE Sache;
 *  eine andere wartende Mail zählt extra, sonst hakte ein Klick sie ungesehen mit ab. */
export function moreIn<T extends TriageTask>(row: Pick<NowRow<T>, 'tasks' | 'waiting'>): number {
  const from = new Set(row.tasks.map(task => normalizeMessageId(task.emailId ?? '')))
  return Math.max(0, row.tasks.length + row.waiting.filter(mail => !from.has(normalizeMessageId(mail.id))).length - 1)
}

interface Ranked<T> extends NowRow<T> { tier: number; critical: boolean; near: number; score: number }

export function buildNow<T extends TriageTask>({ tasks, mails, state, now, threadOf, labelOf, replyTo }: NowInput<T>): { rows: NowRow<T>[]; moreMails: MoreMail[] } {
  const today = new Date(now)
  const threads = new Map<string, { mails: EmailMessage[]; tasks: T[] }>()
  const thread = (key: string): { mails: EmailMessage[]; tasks: T[] } => {
    let found = threads.get(key)
    if (!found) threads.set(key, found = { mails: [], tasks: [] })
    return found
  }
  const byId = new Map<string, EmailMessage>()
  for (const mail of mails) {
    const id = normalizeMessageId(mail.id || '')
    if (!id || byId.has(id)) continue
    byId.set(id, mail)
    thread(`mail:${threadOf(id)}`).mails.push(mail)
  }
  for (const task of tasks) thread(task.emailId ? `mail:${threadOf(task.emailId)}` : `task:${triageKey(task)}\n${task.line}`).tasks.push(task)

  const ranked: Ranked<T>[] = []
  const parked: MoreMail[] = []
  for (const [key, group] of threads) {
    const sorted = [...group.mails].sort((a, b) => time(b) - time(a))
    const incoming = sorted.filter(m => !isSentMail(m))
    /** „Später“ gilt bis zum Datum, bis zu einer geänderten Frist oder bis zu einer neuen Mail. */
    const laterEnd = (task: TriageTask): number | undefined => {
      const entry = state.entries[triageKey(task)]
      if (entry?.d !== 'later' || now >= entry.until || entry.due !== (task.dueDate?.getTime() ?? null)) return undefined
      return incoming.some(m => arrivedAt(m, entry.at) > entry.at) ? undefined : entry.until
    }

    const waiting = sorted.filter(m => {
      if (isSentMail(m) || now - time(m) > 60 * DAY || (m.analysis?.relevanceScore ?? 0) < DEFAULT_RELEVANCE_THRESHOLD) return false
      if (ROBOT.test((m.from.address || '').toLowerCase()) || voluntary(m)) return false
      const label = labelOf(m, today)
      return label?.role === 'direct' && label.state === 'reply'
    })
    const waitingUntil = waiting[0] && laterEnd(mailTask(waiting[0]))
    const active = waitingUntil === undefined ? waiting : []

    const open = group.tasks.filter(task => laterEnd(task) === undefined).map(task => {
      const source = task.emailId ? byId.get(normalizeMessageId(task.emailId)) : undefined
      const role = (source && labelOf(source, today)?.role) || 'direct'
      return { task, tier: isFocused(task, state) ? 0 : tierOf(task, role, replyTo(task), now) }
    }).sort((a, b) => (a.tier ?? 9) - (b.tier ?? 9) || (a.task.dueDate?.getTime() ?? Infinity) - (b.task.dueDate?.getTime() ?? Infinity) || a.task.line - b.task.line)

    const waitTier = active[0] ? (now - time(active[0]) <= 14 * DAY ? 2 : 4) : null
    const base = {
      key, waiting: active, latest: sorted[0],
      mail: active[0] ?? (open[0]?.task.emailId ? byId.get(normalizeMessageId(open[0].task.emailId)) : undefined),
      topic: topicOf((active[0] ?? sorted[0])?.subject ?? '') || open[0]?.task.noteTitle || group.tasks[0]?.noteTitle || ''
    }
    if (waitingUntil !== undefined) parked.push(...waiting.map(mail => ({ mail, until: waitingUntil })))
    const tiers = [open[0]?.tier ?? null, waitTier].filter((x): x is number => x !== null)
    if (tiers.length === 0) continue
    const due = open[0]?.tier !== null ? open[0]?.task.dueDate : undefined
    ranked.push({
      ...base, tasks: open.map(o => o.task), tier: Math.min(...tiers),
      group: open[0]?.tier === 0 ? 'picked' : open[0] && open[0].tier !== null && (open[0].task.dueDate || !active[0]) ? 'due' : 'waiting',
      critical: open.some(o => o.task.isCritical),
      near: due ? Math.abs(daysUntil(due, now)) : active[0] ? Math.floor((now - time(active[0])) / DAY) : 99,
      score: active[0]?.analysis?.relevanceScore ?? base.mail?.analysis?.relevanceScore ?? 0
    })
  }

  ranked.sort((a, b) => a.tier - b.tier || Number(b.critical) - Number(a.critical) ||
    Number(b.waiting.length > 0) - Number(a.waiting.length > 0) || a.near - b.near || b.score - a.score || a.key.localeCompare(b.key))

  // Dieselbe Sache kommt manchmal in zwei getrennten Verläufen: eine Zeile, beide Aufgaben bleiben einzeln darin.
  const apart = new Set(state.apart)
  const merged: Ranked<T>[] = []
  for (const row of ranked) {
    const lead = row.tasks[0]
    const twin = lead && merged.find(m => m.tasks[0] && sameMatter(m, row) && !apart.has([triageKey(m.tasks[0]), triageKey(lead)].sort().join('\n\n')))
    if (!twin) { merged.push({ ...row }); continue }
    twin.tasks = [...twin.tasks, ...row.tasks]
    twin.waiting = [...twin.waiting, ...row.waiting]
    twin.mail ??= row.mail
    if (row.latest && (!twin.latest || time(row.latest) > time(twin.latest))) twin.latest = row.latest
  }
  const strip = ({ key, group, topic, tasks: t, waiting, mail, latest }: Ranked<T>): NowRow<T> => ({ key, group, topic, tasks: t, waiting, mail, latest })
  return {
    rows: merged.slice(0, NOW_LIMIT).map(strip),
    // Aufgaben jenseits der sieben stehen in ihren Zeitabschnitten. Dass jemand wartet, sagen die nicht.
    moreMails: [...merged.slice(NOW_LIMIT).flatMap(r => r.waiting.map(mail => ({ mail }))), ...parked]
  }
}

/** „Später“ für den ganzen Vorgang. Liefert den neuen Stand und wann er wiederkommt. */
export function postponeRow<T extends TriageTask>(row: NowRow<T>, state: TriageState, now: number): { state: TriageState; until: number } {
  const [lead, ...rest] = [...row.tasks, ...row.waiting.map(mailTask)] as TriageTask[]
  if (!lead) return { state, until: now }
  const card: TriageCard<TriageTask> = { key: row.key, lead, rest, known: [], others: [], kind: 'mail', pushes: state.entries[triageKey(lead)]?.pushes ?? 0 }
  const until = laterUntil(card, now)
  const next = decide(state, card, 'later', now, { sender: row.mail?.from.address })
  // Ein Termin für alles: sonst käme die Aufgabe heute zurück und die Mail dazu erst nächste Woche.
  const entries = { ...next.entries }
  for (const key of [lead, ...rest].map(triageKey)) entries[key] = { ...entries[key], until }
  return { state: { ...next, entries }, until }
}

export const finishTasks = <T extends TriageTask>(row: NowRow<T>, done: T[], state: TriageState, now: number): TriageState =>
  done.reduce((s, task) => recordDone(s, task, now, row.mail?.from.address), state)

/** Teilt die ausgewählten Zeilen auf. Die Auswahl bleibt; nur innerhalb der Gruppen zählt Datum bzw. Wartezeit. */
export function groupNow<T extends TriageTask>(rows: NowRow<T>[]): { id: NowGroup; rows: NowRow<T>[] }[] {
  const due = (row: NowRow<T>): number => row.tasks[0]?.dueDate?.getTime() ?? Infinity
  const since = (row: NowRow<T>): number => row.waiting[0] ? time(row.waiting[0]) : Infinity
  // Infinity - Infinity wäre NaN.
  const by = (value: (row: NowRow<T>) => number) => (a: NowRow<T>, b: NowRow<T>): number => value(a) === value(b) ? 0 : value(a) - value(b)
  const of = (id: NowGroup): NowRow<T>[] => rows.filter(row => row.group === id)
  return [
    { id: 'picked', rows: of('picked') },
    { id: 'due', rows: of('due').sort(by(due)) },
    { id: 'waiting', rows: of('waiting').sort(by(since)) }
  ]
}

/** Was zu tun ist: die Aufgabe, sonst der erste Vorschlag aus der Mail. Leer: dann steht der Betreff vorn. */
export const suggestedStep = (mail: EmailMessage | undefined): string =>
  (mail?.analysis?.suggestedActions ?? []).map(a => typeof a === 'string' ? a : String(a?.action || a?.beschreibung || '')).find(text => text.trim() && !OPTIONAL.test(text))?.trim() ?? ''
