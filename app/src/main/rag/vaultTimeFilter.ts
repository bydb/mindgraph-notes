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
import { collectOverviewNotes, groupOverview, type VaultTimeOverview } from '../../shared/rag/timeOverview'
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
  /**
   * Für die Übersicht bei Fragen ohne Thema: Notizen des Index, deren EIGENES Datum (nie die
   * mtime) im Zeitraum liegt. Fehlt die Funktion, entsteht keine Übersicht.
   */
  datedFiles?(vaultPath: string, range: { from: number; to: number }): Promise<{ path: string; at: number }[]>
  /** Gibt es die Notiz noch? Das Protokoll kennt auch inzwischen gelöschte Pfade. */
  noteExists?(vaultPath: string, relPath: string): Promise<boolean>
}

export interface VaultQuestionTime {
  /** Zeitraum der Frage oder `null`: dann läuft alles wie ohne Zeitbezug. */
  info: VaultTimeScopeInfo | null
  filters: VaultQueryFilters | undefined
  /** Text für Einbettung und Wortabgleich (ohne die Zeitwendung). */
  searchText: string
  /** Zeitraum erkannt, aber kein Thema: keine Suche, kein Modell. */
  needsTopic: boolean
  /** Nur bei `needsTopic`: die Notizen des Zeitraums als Liste. Fehlt, wenn sie nicht erstellbar war. */
  overview?: VaultTimeOverview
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

export async function timeFilterFor(vaultPath: string, scope: Pick<TimeScope, 'from' | 'to' | 'label'>, deps: Pick<VaultTimeDeps, 'realpath' | 'readDayLog'>): Promise<{ info: VaultTimeScopeInfo; filters: VaultQueryFilters; events: DayLogEvent[] }> {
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
  return { info, filters: { timeScope: { from: scope.from, to: scope.to, touched } }, events: log.state === 'ok' ? log.events : [] }
}

/**
 * Mehr Pfade prüft die Übersicht nicht auf Vorhandensein. Was darüber liegt (die ältesten),
 * fällt weg statt ungeprüft nachzurücken (agy F40) — `total` ist dann eine Untergrenze.
 */
export const OVERVIEW_EXISTS_LIMIT = 2000
/** So viele Pfade prüft die Übersicht gleichzeitig; dazwischen kommt der Hauptprozess zum Zug. */
const OVERVIEW_EXISTS_BATCH = 50

/**
 * Die Notizen eines Zeitraums als Liste (Fragen ohne Thema). Nur Pfade und Zeitpunkte, kein
 * Inhalt; inzwischen gelöschte Notizen fallen heraus.
 */
export async function overviewFor(
  vaultPath: string,
  scope: { from: number; to: number },
  events: readonly DayLogEvent[],
  deps: Pick<VaultTimeDeps, 'datedFiles' | 'noteExists'>
): Promise<VaultTimeOverview | undefined> {
  if (!deps.datedFiles) return undefined
  const dated = await deps.datedFiles(vaultPath, scope)
  let notes = collectOverviewNotes(events, dated, scope)
  if (deps.noteExists) {
    const exists = deps.noteExists
    const head = notes.slice(0, OVERVIEW_EXISTS_LIMIT)
    const alive: typeof head = []
    for (let i = 0; i < head.length; i += OVERVIEW_EXISTS_BATCH) {
      const batch = head.slice(i, i + OVERVIEW_EXISTS_BATCH)
      const ok = await Promise.all(batch.map((n) => exists(vaultPath, n.path).catch(() => false)))
      alive.push(...batch.filter((_, j) => ok[j]))
    }
    notes = alive
  }
  return groupOverview(notes)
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
  const { info, filters, events } = await timeFilterFor(vaultPath, prepared.scope, deps)
  // Ohne Thema gibt es nichts zu suchen — stattdessen die Liste der Notizen des Zeitraums. Ein
  // Ausfall hier nimmt nur die Liste, nicht die Antwort.
  const overview = prepared.needsTopic ? await overviewFor(vaultPath, prepared.scope, events, deps).catch(() => undefined) : undefined
  return { info, filters, searchText: prepared.searchText, needsTopic: prepared.needsTopic, ...(overview ? { overview } : {}), now, policyOutdated: false }
}

/** Warum liegt dieser Treffer im Zeitraum, und wann? Für die Quellenliste der App. */
export function scopeReasonFor(hit: Pick<VaultHit, 'fileRel' | 'dateValue' | 'dateSource'>, filters: VaultQueryFilters | undefined): { scopeReason: VaultScopeReason; scopeAt: number } | null {
  if (!filters?.timeScope) return null
  const m = timeScopeMatch(hit.fileRel, hit, filters.timeScope)
  return m ? { scopeReason: m.reason, scopeAt: m.at } : null
}
