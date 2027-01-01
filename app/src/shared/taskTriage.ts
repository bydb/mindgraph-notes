// „Einteilen“: Regeln für das Entscheiden von Aufgaben mit einem Wisch. Rein, ohne Speicher und Oberfläche.
// Grundsatz: nichts verschwindet. Jede Entscheidung hat ein Wiedervorlage-Datum, und im Zweifel
// (umbenannte Notiz, geänderter Text oder geänderte Frist) erscheint die Karte wieder.

import { looksRepeated } from './taskRepeats'

export type TriageAction = 'focus' | 'later' | 'done'

export interface TriageEntry {
  d: 'focus' | 'later'
  /** Zeitpunkt der Entscheidung. */
  at: number
  /** Ab dann kommt die Karte wieder. */
  until: number
  /** Frist zum Zeitpunkt der Entscheidung — hat sie sich geändert, wird neu gefragt. */
  due: number | null
  /** An so vielen verschiedenen Tagen nach links gewischt. */
  pushes: number
  /** Kleiner erster Schritt, vom Nutzer formuliert. */
  step?: string
  /** Worauf der Nutzer wartet. Eine neue Mail im Verlauf holt die Karte dann sofort zurück. */
  waitFor?: string
}

/** Verlauf der Entscheidungen für eine spätere Auswertung. Liegt nur auf diesem Gerät. */
export interface TriageLogEntry {
  at: number
  a: TriageAction
  sender?: string
}

export interface TriageState {
  entries: Record<string, TriageEntry>
  log: TriageLogEntry[]
  /** Paare, die der Nutzer ausdrücklich als verschiedene Aufgaben bestätigt hat. */
  apart?: string[]
}

export interface TriageTask {
  notePath: string
  noteTitle: string
  text: string
  line: number
  dueDate?: Date
  isCritical?: boolean
  noteModifiedAt?: Date
  emailId?: string
  /** Wievielte Aufgabe mit genau diesem Text in der Notiz, ab 0. */
  nth?: number
}

export interface TriageCard<T> {
  key: string
  lead: T
  /** Mail: vermutliche Wiederholungen von `lead`, sie gehen mit. Checkliste: die weiteren Punkte, sie warten. */
  rest: T[]
  /** Vermutlich dieselbe Aufgabe, über die schon entschieden ist. */
  known: T[]
  /** Andere offene Aufgaben desselben Verlaufs — nur zur Übersicht, sie haben eigene Karten. */
  others: T[]
  kind: 'mail' | 'checklist' | 'single'
  pushes: number
  /** Gesetzt, wenn die Karte wegen einer neuen Mail zurück ist: darauf hat der Nutzer gewartet. */
  arrived?: string
}

export const ROUND_SIZE = 20
/** So viele Einträge verträgt „Jetzt dran“, bevor getauscht wird — sonst ist es nur die nächste volle Liste. */
export const FOCUS_LIMIT = 5
export const STUCK_AFTER = 3
const LATER_DAYS = 7
const LEAVE_DAYS = 30
const LOG_LIMIT = 2000

export const emptyTriage = (): TriageState => ({ entries: {}, log: [] })

/** Tolerant lesen: ein beschädigter Speicher darf höchstens Entscheidungen kosten, nie Aufgaben. */
export function parseTriage(raw: string | null): TriageState {
  try {
    const data = JSON.parse(raw ?? '') as Partial<TriageState> | null
    const entries: Record<string, TriageEntry> = {}
    for (const [key, e] of Object.entries(data?.entries ?? {})) {
      if (e && (e.d === 'focus' || e.d === 'later') && Number.isFinite(e.until) && Number.isFinite(e.at)) {
        entries[key] = { ...e, due: typeof e.due === 'number' ? e.due : null, pushes: Number(e.pushes) || 0 }
      }
    }
    const apart = Array.isArray(data?.apart) ? data.apart.filter(p => typeof p === 'string') : []
    return {
      entries,
      log: Array.isArray(data?.log) ? data.log.filter(l => l && typeof l.a === 'string') : [],
      ...(apart.length > 0 ? { apart } : {})
    }
  } catch {
    return emptyTriage()
  }
}

/** Wortlaut für Schlüssel und Zählung; beide müssen Groß- und Kleinschreibung gleich behandeln. */
export const taskWording = (text: string): string => text.trim().toLowerCase()

/** Ohne Zeilennummer: eine eingefügte Zeile darüber macht aus der Aufgabe keine andere. */
export const triageKey = (task: Pick<TriageTask, 'notePath' | 'text' | 'nth'>): string =>
  `${task.notePath}\n${taskWording(task.text)}${task.nth ? `\n#${task.nth}` : ''}`

const dayStart = (ms: number, offset = 0): number => {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset).getTime()
}

/** Wiedervorlage: in `days` Tagen, bei einer kommenden Frist spätestens am Tag davor, nie in der Vergangenheit. */
export function returnAt(now: number, due: number | null, days: number): number {
  const regular = dayStart(now, days)
  if (due === null || due < dayStart(now)) return regular
  if (due < dayStart(now, 1)) return now + 3 * 3600_000
  return Math.min(regular, Math.max(dayStart(due, -1), dayStart(now, 1)))
}

/** Weggetauschtes kommt morgen wieder, nicht sofort: sonst liegt es gleich wieder obenauf. */
export const tomorrow = (now: number): number => dayStart(now, 1)

const dueOf = (task: TriageTask): number | null => task.dueDate?.getTime() ?? null

/** Wann im Verlauf zuletzt eine Mail ankam, aus Sicht des Zeitpunkts `since`; 0 wenn unbekannt. */
export type LastIncoming = (emailId: string, since: number) => number
const noMail: LastIncoming = () => 0

const hasArrived = (task: TriageTask, entry: TriageEntry | undefined, last: LastIncoming): boolean =>
  !!entry?.waitFor && !!task.emailId && last(task.emailId, entry.at) > entry.at

export function needsDecision(task: TriageTask, state: TriageState, now: number, last: LastIncoming = noMail): boolean {
  const entry = state.entries[triageKey(task)]
  return !entry || entry.due !== dueOf(task) || now >= entry.until || hasArrived(task, entry, last)
}

export const countDecisions = (tasks: TriageTask[], state: TriageState, now: number, last: LastIncoming = noMail): number =>
  tasks.filter(task => needsDecision(task, state, now, last)).length

/** Wann die ganze Karte nach „Nicht jetzt“ zuerst wiederkommt — steht vor dem Wischen auf dem Knopf. */
export const laterUntil = <T extends TriageTask>(card: TriageCard<T>, now: number): number =>
  Math.min(...[card.lead, ...card.rest].map(task => returnAt(now, dueOf(task), laterDays(card))))
const laterDays = (card: { pushes: number }): number => card.pushes >= STUCK_AFTER ? LEAVE_DAYS : LATER_DAYS

export const isFocused = (task: TriageTask, state: TriageState): boolean =>
  state.entries[triageKey(task)]?.d === 'focus'

/**
 * Fasst vermutliche Wiederholungen eines Mailverlaufs zusammen; alles andere bleibt einzeln.
 * Verglichen wird nur mit der ersten Aufgabe einer Gruppe, sonst wachsen Ketten zusammen, deren
 * Enden nichts mehr miteinander zu tun haben.
 */
function groupRepeats<T extends TriageTask>(tasks: T[], state: TriageState): T[][] {
  const apart = new Set(state.apart)
  const groups: T[][] = []
  for (const task of tasks) {
    const group = groups.find(g => looksRepeated(g[0], task) && g.every(m => !apart.has(pairKey(m, task))))
    if (group) group.push(task)
    else groups.push([task])
  }
  return groups
}

const FAR = Number.MAX_SAFE_INTEGER
const byDue = (a: TriageTask, b: TriageTask): number =>
  (dueOf(a) ?? FAR) - (dueOf(b) ?? FAR) || (a.notePath === b.notePath ? a.line - b.line : 0)

/**
 * Karten in der Reihenfolge der Entscheidung: zuerst Verläufe, in denen schon jemand geantwortet hat
 * (meist schnell entschieden), dann Überfälliges, dann Mails, auf die jemand wartet, dann nach Frist, zuletzt ohne Frist (dringend, dann zuletzt geänderte Notiz). Karten eines
 * Mailverlaufs stehen hintereinander, damit man sich nur einmal eindenken muss.
 */
export function buildCards<T extends TriageTask>(
  tasks: T[], state: TriageState, now: number,
  threadOf: (emailId: string) => string, waiting: (emailId: string) => boolean,
  last: LastIncoming = noMail, answered: (task: T) => boolean = () => false
): TriageCard<T>[] {
  const groups = new Map<string, T[]>()
  for (const task of tasks) {
    const thread = task.emailId ? threadOf(task.emailId) : ''
    const key = thread ? `mail:${thread}` : task.dueDate ? `task:${triageKey(task)}` : `note:${task.notePath}`
    const list = groups.get(key)
    if (list) list.push(task)
    else groups.set(key, [task])
  }
  const today = dayStart(now)
  const sorted = [...groups].flatMap(([key, all]) => {
    const undecided = all.filter(task => needsDecision(task, state, now, last)).sort(byDue)
    if (undecided.length === 0) return []
    const open = new Set(undecided)
    const due = dueOf(undecided[0])
    const arrivedFor = (list: T[]): string | undefined =>
      list.map(m => state.entries[triageKey(m)]).find((e, i) => hasArrived(list[i], e, last))?.waitFor
    let cards: TriageCard<T>[]
    if (key.startsWith('mail:')) {
      // Schon Entschiedenes zuerst: eine neue Mail zur selben Sache soll dagegen verglichen werden.
      const known = all.filter(task => !open.has(task)).sort(byDue)
      const repeats = groupRepeats([...known, ...undecided], state)
      cards = repeats.flatMap(group => {
        const [lead, ...rest] = group.filter(task => open.has(task))
        if (!lead) return []
        const arrived = arrivedFor([lead, ...rest])
        return [{
          key: `mail:${triageKey(lead)}`, lead, rest, kind: 'mail' as const,
          known: group.filter(task => !open.has(task)),
          others: repeats.filter(g => g !== group).map(g => g[0]),
          pushes: state.entries[triageKey(lead)]?.pushes ?? 0,
          ...(arrived ? { arrived } : {})
        }]
      }).sort((a, b) => Number(answered(b.lead)) - Number(answered(a.lead)) || byDue(a.lead, b.lead))
    } else {
      const [lead, ...rest] = undecided
      cards = [{ key, lead, rest, kind: key.startsWith('note:') ? 'checklist' : 'single', known: [], others: [], pushes: state.entries[triageKey(lead)]?.pushes ?? 0 }]
    }
    const rank = cards.some(c => answered(c.lead)) ? -1
      : due !== null && due < today ? 0
      : cards.some(c => c.arrived) || undecided.some(m => m.emailId && waiting(m.emailId)) ? 1
        : due !== null ? 2 : 3
    const changed = undecided[0].noteModifiedAt ? new Date(undecided[0].noteModifiedAt).getTime() || 0 : 0
    return [{ cards, rank, due: due ?? FAR, critical: undecided.some(m => m.isCritical), changed }]
  })
  return sorted
    .sort((a, b) => a.rank - b.rank || a.due - b.due || Number(b.critical) - Number(a.critical) || b.changed - a.changed)
    .flatMap(g => g.cards)
}

const pairKey = (a: TriageTask, b: TriageTask): string => [triageKey(a), triageKey(b)].sort().join('\n\n')

/** „Nicht dieselbe“: dieses Paar nie wieder vorschlagen. */
export function keepApart(state: TriageState, a: TriageTask, b: TriageTask): TriageState {
  return { ...state, apart: [...(state.apart ?? []), pairKey(a, b)].slice(-LOG_LIMIT) }
}

/** Nach Umbenennen oder Verschieben: die Entscheidungen ziehen mit der Notiz um. Unverändert derselbe Stand. */
export function moveTriage(state: TriageState, path: (notePath: string) => string): TriageState {
  const rekey = (key: string): string => {
    const end = key.indexOf('\n')
    return end < 0 ? key : path(key.slice(0, end)) + key.slice(end)
  }
  const all = Object.entries(state.entries)
  const moved = all.filter(([key]) => rekey(key) !== key)
  const apart = state.apart?.map(pair => pair.split('\n\n').map(rekey).sort().join('\n\n'))
  if (moved.length === 0 && !apart?.some((pair, i) => pair !== state.apart?.[i])) return state
  // Lag am Ziel noch ein alter Eintrag, gilt der der verschobenen Notiz.
  const entries = Object.fromEntries([...all.filter(([key]) => rekey(key) === key), ...moved.map(([key, entry]) => [rekey(key), entry] as const)])
  return { ...state, entries, ...(apart ? { apart } : {}) }
}

/** Welche der beiden abgehakt wird, wenn sie dieselbe sind: die schon entschiedene bleibt stehen. */
export const repeatToDrop = <T extends TriageTask>(card: TriageCard<T>, other: T): T =>
  card.known.includes(other) ? card.lead : other

/** Rechts oder links. Gibt einen neuen Stand zurück; der alte dient dem Rückgängigmachen. */
export function decide<T extends TriageTask>(
  state: TriageState, card: TriageCard<T>, action: 'focus' | 'later', now: number,
  opts: { step?: string; sender?: string } = {}
): TriageState {
  const entries = { ...state.entries }
  const set = (task: T, d: 'focus' | 'later', days: number, pushed: boolean, step?: string): void => {
    const key = triageKey(task)
    const due = dueOf(task)
    const old = entries[key]
    // Je Tag höchstens einmal zählen: kurz vor einer Frist kommt eine Karte am selben Tag mehrfach.
    const again = pushed && !(old?.pushes && old.d === 'later' && dayStart(old.at) === dayStart(now))
    // Aufschieben erledigt das Warten nicht: der Grund bleibt, bis er geändert oder die Aufgabe drangenommen wird.
    const reason = d === 'later' ? old?.waitFor : undefined
    entries[key] = {
      d, at: now, until: returnAt(now, due, days), due, pushes: (old?.pushes ?? 0) + (again ? 1 : 0),
      ...(step ? { step } : {}), ...(reason ? { waitFor: reason } : {})
    }
  }
  if (action === 'later') {
    for (const task of [card.lead, ...card.rest]) set(task, 'later', laterDays(card), true)
  } else {
    // „Jetzt dran“ verfällt nicht, wird nach einer Woche aber noch einmal vorgelegt.
    set(card.lead, 'focus', LATER_DAYS, false, opts.step?.trim())
    // Bei einer Checkliste käme sonst die ganze Liste nach vorn statt nur der nächste Schritt.
    for (const task of card.rest) set(task, card.kind === 'mail' ? 'focus' : 'later', LATER_DAYS, false)
  }
  return { ...state, entries, log: addLog(state.log, { at: now, a: action, sender: opts.sender }) }
}

/** Nach „Nicht jetzt“ freiwillig festhalten, woran es hängt. */
export function waitFor<T extends TriageTask>(state: TriageState, card: TriageCard<T>, text: string): TriageState {
  const entries = { ...state.entries }
  for (const task of [card.lead, ...card.rest]) {
    const key = triageKey(task)
    if (entries[key]?.d === 'later') entries[key] = { ...entries[key], waitFor: text.trim() || undefined }
  }
  return { ...state, entries }
}

/** Einträge in „Jetzt dran“: vermutliche Wiederholungen zählen einmal, verschiedene Aufgaben einzeln. */
export function focusLeads<T extends TriageTask>(tasks: T[], state: TriageState, threadOf: (emailId: string) => string): T[][] {
  const groups = new Map<string, T[]>()
  for (const task of tasks) {
    if (!isFocused(task, state)) continue
    const key = (task.emailId && threadOf(task.emailId)) || triageKey(task)
    groups.set(key, [...(groups.get(key) ?? []), task])
  }
  return [...groups.values()].flatMap(list => groupRepeats(list, state))
}

/** Erledigt gilt nur der vordersten Aufgabe; die übrigen der Karte werden weiter gefragt. */
export function recordDone(state: TriageState, task: TriageTask, now: number, sender?: string): TriageState {
  const entries = { ...state.entries }
  delete entries[triageKey(task)]
  return { ...state, entries, log: addLog(state.log, { at: now, a: 'done', sender }) }
}

/** Aus „Jetzt dran“ zurücklegen: die Karte wird ab `until` wieder gefragt, das Verschieben bleibt gezählt. */
export function putBack(state: TriageState, task: TriageTask, until: number): TriageState {
  const key = triageKey(task)
  const entry = state.entries[key]
  if (!entry) return state
  return { ...state, entries: { ...state.entries, [key]: { ...entry, d: 'later', until, step: undefined } } }
}

function addLog(log: TriageLogEntry[], entry: TriageLogEntry): TriageLogEntry[] {
  return [...log, entry.sender ? { ...entry, sender: entry.sender.toLowerCase() } : { at: entry.at, a: entry.a }].slice(-LOG_LIMIT)
}
