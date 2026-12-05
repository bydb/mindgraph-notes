/**
 * Zeitraum einer Frage → Filter für die Suche im Vault-Index.
 *
 * Verbindet die pure Erkennung (`shared/rag/timeScope.ts`) mit dem Tagesprotokoll
 * (`main/dayLog.ts`). Das Protokoll wird nur gelesen; es enthält keinen Notizinhalt, und seine
 * Pfade verlassen den Rechner nicht — sie wirken ausschließlich als Filter.
 *
 * Alles Äußere wird eingespielt, damit der Notiz-Chat, der Petrol-Chat und die Tests dieselbe
 * Abfolge nutzen (docs/codex-collab/notizen-chat-zeitbezug.md, Plan Rev. 3).
 */

import type { DayLogEvent, DayLogGap } from '../../shared/dayLog'
import { foldPathForMatch, timeScopeMatch, type VaultQueryFilters } from '../../shared/rag/vaultIndex'
import { prepareVaultQuestion, type TimeScope, type VaultScopeReason, type VaultTimeScopeInfo } from '../../shared/rag/timeScope'
import type { VaultHit } from './vaultRetrieve'

export interface DayLogReadLike {
  state: 'ok' | 'missing' | 'broken'
  since: number | null
  events: DayLogEvent[]
  gaps: DayLogGap[]
}

export interface VaultTimeDeps {
  /** In der App `fs.realpath`: das Protokoll hängt am aufgelösten Vault-Pfad (agy F15). */
  realpath(vaultPath: string): Promise<string>
  /** In der App `readDayLog` — filtert halboffen (`at < to`). */
  readDayLog(vaultPath: string, range: { from: number; to: number }): Promise<DayLogReadLike>
  /** Index nach alten Regeln gebaut: seine Notizdaten sind unzuverlässig, es gibt keinen Zeitfilter. */
  policyOutdated(vaultPath: string): Promise<boolean>
  now(): number
}

export interface VaultQuestionTime {
  /** Zeitraum der Frage oder `null`: dann läuft alles wie ohne Zeitbezug. */
  info: VaultTimeScopeInfo | null
  filters: VaultQueryFilters | undefined
  /** Text für Einbettung und Wortabgleich (ohne die Zeitwendung). */
  searchText: string
  /** Zeitraum erkannt, aber kein Thema: keine Suche, kein Modell. */
  needsTopic: boolean
  /** Zeitpunkt der Auflösung — für „Heute ist …“ im Prompt. */
  now: number
  /** Der Index ist nach alten Regeln gebaut; deshalb wurde kein Zeitraum ausgewertet. */
  policyOutdated: boolean
}

/** Jüngstes Ereignis je Notiz, Schlüssel in der Vergleichsform der Indexpfade. */
export function touchedFromEvents(events: readonly DayLogEvent[]): Map<string, number> {
  const touched = new Map<string, number>()
  for (const e of events) {
    const key = foldPathForMatch(e.note)
    if (!key) continue
    const prev = touched.get(key)
    if (prev === undefined || e.at > prev) touched.set(key, e.at)
  }
  return touched
}

export async function timeFilterFor(vaultPath: string, scope: Pick<TimeScope, 'from' | 'to' | 'label'>, deps: Pick<VaultTimeDeps, 'realpath' | 'readDayLog'>): Promise<{ info: VaultTimeScopeInfo; filters: VaultQueryFilters }> {
  let log: DayLogReadLike
  try {
    const real = await deps.realpath(vaultPath).catch(() => vaultPath)
    // `to` ist inklusiv (Tagesende ,999), das Protokoll schneidet halboffen.
    const range = { from: scope.from, to: scope.to + 1 }
    log = await deps.readDayLog(real, range)
    // Das Protokoll hängt an der Schreibweise des Pfads, unter der geschrieben wurde. Findet sich
    // unter dem aufgelösten Pfad nichts, zählt der gegebene (Vault hinter einem Symlink geöffnet).
    if (log.state === 'missing' && real !== vaultPath) log = await deps.readDayLog(vaultPath, range)
  } catch {
    log = { state: 'broken', since: null, events: [], gaps: [] }
  }
  const info: VaultTimeScopeInfo = { from: scope.from, to: scope.to, label: scope.label, dayLog: log.state }
  if (log.state === 'ok') {
    if (log.since !== null && log.since > scope.from) info.loggedSince = log.since
    if (log.gaps.length > 0) info.gaps = true
  }
  const touched = log.state === 'ok' ? touchedFromEvents(log.events) : new Map<string, number>()
  return { info, filters: { timeScope: { from: scope.from, to: scope.to, touched } } }
}

/**
 * Eine getippte Frage vorbereiten. `ignoreTimeScope` (Knopf „Ohne Zeitraum suchen“) und ein
 * veralteter Index schalten die Erkennung ganz aus: nichts wird gekürzt, nichts gefiltert.
 */
export async function resolveQuestionTime(
  vaultPath: string,
  question: string,
  language: 'de' | 'en',
  opts: { ignoreTimeScope?: boolean },
  deps: VaultTimeDeps
): Promise<VaultQuestionTime> {
  const now = deps.now()
  const none = (policyOutdated: boolean): VaultQuestionTime => ({ info: null, filters: undefined, searchText: question, needsTopic: false, now, policyOutdated })
  // Zuerst der Indexstand: mit Notizdaten nach alten Regeln (Wochenberichte ohne Datum,
  // Zeitstempel falsch umgerechnet) blendete der Filter richtige Notizen aus.
  const outdated = await deps.policyOutdated(vaultPath).catch(() => false)
  if (outdated) return none(true)
  if (opts.ignoreTimeScope) return none(false)
  const prepared = prepareVaultQuestion(question, new Date(now), language)
  if (!prepared.scope) return none(false)
  const { info, filters } = await timeFilterFor(vaultPath, prepared.scope, deps)
  return { info, filters, searchText: prepared.searchText, needsTopic: prepared.needsTopic, now, policyOutdated: false }
}

/** Warum liegt dieser Treffer im Zeitraum, und wann? Für die Quellenliste der App. */
export function scopeReasonFor(hit: Pick<VaultHit, 'fileRel' | 'dateValue' | 'dateSource'>, filters: VaultQueryFilters | undefined): { scopeReason: VaultScopeReason; scopeAt: number } | null {
  if (!filters?.timeScope) return null
  const m = timeScopeMatch(hit.fileRel, hit, filters.timeScope)
  return m ? { scopeReason: m.reason, scopeAt: m.at } : null
}
