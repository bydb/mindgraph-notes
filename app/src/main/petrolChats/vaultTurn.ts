// Ein Notiz-Wechsel im Petrol-Chat: Frage an die eigenen Notizen über den Vault-Index
// (docs/codex-collab/petrol-chat-vault-wissen.md, Stufe 1 und 2).
//
// Abfolge wie im Notiz-Chat, Modus „Vault“ (`rag/vaultAnswerCore.ts`): suchen → Treffer
// einfrieren → Modell antwortet NUR aus den Auszügen, ohne Werkzeuge → Satzprüfung. Hier liegen
// die Grenzen dieses einen Weges:
//
// - **Modellweg.** Lokal über die gewählte Laufzeit (Nutzerentscheidung 12.12.2026, „die gewählte
//   Laufzeit macht alles“): Ollama mit `resolveLocalModel` (Cloud-Endung, `remote_host`,
//   fehlendes Modell → abgelehnt) oder der gewählte lokale Server (llama.cpp, PolyStrata,
//   LM Studio) auf fest 127.0.0.1. Welcher von beiden, liest der Main aus den gespeicherten
//   Einstellungen — nie aus der Anfrage. Zweimal geprüft: vor der Suche und unmittelbar vor dem
//   Senden; wechselt die Laufzeit dazwischen, wird nichts gesendet. Bis 12.12.2026 blieb jeder
//   lokale Server draußen (Codex F10). Cloud nur mit der eigenen Freigabe 'petrol-vault' für
//   genau diesen Anbieter und dieses Modell — frisch aus den gespeicherten Einstellungen
//   gelesen, ebenfalls zweimal (Codex F09). Die Chat-Freigabe 'notes-chat' genügt nicht.
// - **Drei Ausgänge ohne Modellaufruf** (F08): nichts gefunden, keine frische Quelle, Index nicht
//   abfragbar. Keiner wird still zu einer Antwort aus Modellwissen.
// - **Keine Werkzeuge, kein Verlauf.** Jede Frage steht für sich. Ein präparierter Auszug (Mail
//   eines Dritten) kann nichts auslösen außer einer schlechten Antwort.
//
// Alles Äußere wird eingespielt (Suche, Modellaufruf, Einstellungen) — in der App aus index.ts,
// in Tests als Attrappen.

import type { VaultChatResult, VaultChatSource } from '../../shared/petrolChat'
import type { VaultHit, VaultQueryResult } from '../rag/vaultRetrieve'
import { answerFromVault, VAULT_QUESTION_MAX, type VaultAnswerMessages } from '../rag/vaultAnswerCore'
import { stripStrayThink } from '../../shared/webChat'
import { buildVaultFollowUpMessages, parseVaultFollowUpReply, type VaultFollowUpTurn } from '../../shared/vaultFollowUp'
import type { VaultQueryFilters } from '../../shared/rag/vaultIndex'
import { asksForChanges, asksForOverview, prepareVaultQuestion, topicWordCount } from '../../shared/rag/timeScope'
import { scopeReasonFor, type VaultQuestionTime } from '../rag/vaultTimeFilter'
import type { OverviewHits } from '../rag/overviewHits'
import type { VaultTimeOverview } from '../../shared/rag/timeOverview'
import type { ServerRoute } from '../llm/localRuntime'

export interface VaultTurnInput {
  /** Kanonischer Vault des Gesprächs — vom Main, nie aus der Anfrage. */
  vault: string
  question: string
  model: string
  /** Angabe des Fensters, nur noch zur Auskunft: die Laufzeit liest der Main selbst (`resolveLocal`). */
  backend: 'ollama' | 'lm-studio'
  cloud: { model: string; provider: 'openrouter' | 'llmbase' } | null
  /**
   * Fragen früherer Notiz-Wechsel dieses Gesprächs (Stufe 3) — nur um eine Folgefrage eigenständig
   * zu machen. Nur die Fragen, nie die Antworten (Codex F18). Leer = erste Notiz-Frage oder Umschreiben ausgeschaltet: dann gilt die getippte Frage.
   */
  history?: VaultFollowUpTurn[]
  /** Knopf „Ohne Zeitraum suchen“: ein Zeitraum in der Frage wird nicht ausgewertet. */
  ignoreTimeScope?: boolean
}

export interface VaultTurnResult {
  success: boolean
  result?: VaultChatResult
  error?: string
}

/** Lokales Ziel einer Notiz-Frage: Ollama-Modell, oder mit `server` der gewählte lokale Server. */
export interface VaultLocalTarget {
  model: string
  server?: ServerRoute
}

export type VaultTurnRoute =
  | ({ kind: 'local' } & VaultLocalTarget)
  | { kind: 'cloud'; cloud: { model: string; provider: 'openrouter' | 'llmbase' } }

export interface VaultTurnDeps {
  /** Günstige Vorprüfung: Modul an, Vault-Index eingeschaltet, Indexdatei da, Embedding lokal. */
  isQueryable(vault: string): Promise<boolean>
  query(vault: string, question: string, signal: AbortSignal, filters?: VaultQueryFilters): Promise<VaultQueryResult & { excludeMismatch: boolean }>
  /**
   * Zeitbezug der GETIPPTEN Frage („diese Woche“) → Filter aus Notizdatum und Tagesprotokoll
   * (`rag/vaultTimeFilter.ts`). Fehlt die Funktion, gibt es keinen Zeitbezug. Die Umschreibung
   * einer Folgefrage erbt keinen Zeitraum (Plan Rev. 3, Punkt 3).
   */
  questionTime?(vault: string, question: string, language: 'de' | 'en', ignoreTimeScope: boolean): Promise<VaultQuestionTime>
  /**
   * Zusammenfassung eines Zeitraums (Frage ohne Thema): liest die Anfänge der Notizen der Übersicht.
   * Wird NUR auf dem lokalen Weg aufgerufen — die Übersicht kennt Mail-Notizen, und deren Inhalt
   * geht nie an einen Cloud-Anbieter (Nutzerentscheidung 10.12.2026). Fehlt die Funktion, bleibt
   * es bei der Liste.
   */
  readOverviewHits?(vault: string, overview: VaultTimeOverview, local: VaultLocalTarget): Promise<OverviewHits>
  /** Freigabe 'petrol-vault' — bei JEDEM Aufruf frisch aus den gespeicherten Einstellungen. */
  cloudAllowed(cloud: { model: string; provider: 'openrouter' | 'llmbase' }): Promise<boolean>
  /**
   * Lokales Ziel oder Fehler, bei JEDEM Aufruf frisch: ist ein lokaler Server die gewählte Laufzeit,
   * dessen Weg (das Modell der Anfrage ruht dann); sonst das nachweislich lokale Ollama-Modell
   * (`resolveLocalModel`).
   */
  resolveLocal(model: string): Promise<VaultLocalTarget>
  /** Fehlertext für einen Fehler aus `resolveLocal`. */
  describeError(err: unknown): string
  /** Der eigentliche Modellaufruf; Textstücke über `onDelta`. */
  stream(route: VaultTurnRoute, messages: VaultAnswerMessages, signal: AbortSignal, onDelta: (delta: string) => void): Promise<string>
  /** Anzeige des Weges an der Antwort („qwen3.8:27b“, „OpenRouter · …“). */
  routeLabel(route: VaultTurnRoute): string
  sanitize(text: string): string
  language(): Promise<'de' | 'en'>
  /** Fortschritt für die Anzeige: 'rewrite' = Folgefrage wird eigenständig gemacht, 'search' = Suche läuft. */
  onPhase?(phase: 'rewrite' | 'search'): void
  log?(message: string): void
}

export const VAULT_TURN_ERRORS = {
  runtimeChanged: 'Die Laufzeit oder das Modell wurde während der Frage gewechselt. Es wurde nichts gesendet — bitte die Frage noch einmal stellen.',
  cloudNotAllowed: 'Fragen an die Notizen sind für diesen Cloud-Anbieter oder dieses Modell nicht (mehr) freigegeben (Einstellungen → KI & Modelle → Cloud-Anbieter → „Notizen im Chat“). Es wurde nichts gesendet.',
  notQueryable: 'Der Vault-Index ist für diesen Vault nicht eingerichtet oder nicht abfragbar (Einstellungen → KI & Modelle → Vault-Index).',
  empty: 'Das Modell hat keine Antwort geliefert.'
} as const

function toSource(hit: VaultHit, n: number, filters?: VaultQueryFilters): VaultChatSource {
  return {
    ...(scopeReasonFor(hit, filters) ?? {}),
    n,
    fileRel: hit.fileRel,
    heading: hit.heading,
    sourceHash: hit.sourceHash,
    chunkHash: hit.chunkHash,
    sourceStart: hit.sourceStart,
    sourceEnd: hit.sourceEnd,
    startLine: hit.startLine,
    score: hit.score,
    excerpt: hit.text
  }
}

/**
 * Cloud-Versand eines Notiz-Wechsels in fester Reihenfolge (Codex F14): erst den Schlüssel laden,
 * DANN die Freigabe 'petrol-vault' noch einmal lesen, dann senden. Vorher lag das Laden des
 * Schlüssels zwischen letzter Prüfung und Versand. Zwischen Prüfung und `send` steht hier kein
 * weiteres Warten.
 */
export async function sendVaultToCloud<K, R>(steps: {
  resolveKey(): Promise<K | null>
  allowed(): Promise<boolean>
  send(key: K): Promise<R>
  aborted?(): boolean
}): Promise<R> {
  const key = await steps.resolveKey()
  if (!key) throw new Error('Cloud ist gewählt, aber kein API-Key hinterlegt (Einstellungen → KI → Cloud-Provider).')
  if (!(await steps.allowed())) throw new Error(VAULT_TURN_ERRORS.cloudNotAllowed)
  if (steps.aborted?.()) throw new Error('Abgebrochen.')
  return steps.send(key)
}

/** Frist für das Umschreiben einer Folgefrage. Großzügig: sie schließt das Laden des Modells ein. */
export const REWRITE_TIMEOUT_MS = 120_000

/**
 * Soll trotz Umschreiben die GETIPPTE Frage gelten? Ja, wenn sie selbst etwas findet und dabei
 * mindestens so gut passt wie die umgeschriebene. Eine echte Folgefrage („und wann war das?“)
 * findet für sich nichts oder passt schlechter — dann gilt die umgeschriebene. Rein, getestet.
 */
export function preferTypedQuestion(
  typed: Pick<VaultQueryResult, 'belowFloor' | 'noFreshSource' | 'hits' | 'bestScore'>,
  rewritten: Pick<VaultQueryResult, 'belowFloor' | 'noFreshSource' | 'hits' | 'bestScore'>
): boolean {
  const finds = (r: typeof typed) => !r.belowFloor && !r.noFreshSource && r.hits.length > 0
  if (!finds(typed)) return false
  if (!finds(rewritten)) return true
  return (typed.bestScore ?? 0) >= (rewritten.bestScore ?? 0)
}

/** Woran zwei lokale Ziele als derselbe Weg gelten: Ollama, oder Server + Adresse + Modell. */
function localTargetKey(t: VaultLocalTarget): string {
  return t.server ? `${t.server.runtime.kind}|${t.server.runtime.url}|${t.server.model}` : 'ollama'
}

/** Fehler der Suche — getrennt von Modellfehlern, damit er als „Index nicht abfragbar“ endet. */
class VaultQueryError extends Error {}

export async function runVaultTurn(
  input: VaultTurnInput,
  signal: AbortSignal,
  onDelta: (delta: string) => void,
  deps: VaultTurnDeps
): Promise<VaultTurnResult> {
  // 1. Modellweg festlegen und prüfen — VOR der Suche, damit bei fehlender Freigabe nichts läuft.
  let route: VaultTurnRoute
  if (input.cloud) {
    if (!(await deps.cloudAllowed(input.cloud))) return { success: false, error: VAULT_TURN_ERRORS.cloudNotAllowed }
    route = { kind: 'cloud', cloud: input.cloud }
  } else {
    try {
      route = { kind: 'local', ...(await deps.resolveLocal(input.model)) }
    } catch (err) {
      return { success: false, error: deps.describeError(err) }
    }
  }
  const routeInfo = { route: route.kind, routeLabel: deps.routeLabel(route) } as const
  if (signal.aborted) return { success: false, error: 'Abgebrochen.' }

  // 2. Index abfragbar? Sonst eigene Meldung, kein Modellaufruf.
  let queryable = false
  try {
    queryable = await deps.isQueryable(input.vault)
  } catch {
    queryable = false
  }
  if (!queryable) return { success: true, result: { kind: 'unavailable', sources: [], ...routeInfo, error: VAULT_TURN_ERRORS.notQueryable } }

  // Zeitbezug: nur aus der getippten Frage, und VOR dem Umschreiben (agy F36) — eine ausdrückliche
  // Überblicksfrage darf gar nicht erst an ein Modell gehen, um umgeschrieben zu werden. Ein Ausfall (Protokoll, Indexstand) heißt: ohne
  // Zeitbezug weiter, wie vor dieser Funktion.
  const language = await deps.language()
  let time: VaultQuestionTime | null = null
  if (deps.questionTime) {
    try {
      time = await deps.questionTime(input.vault, input.question, language, input.ignoreTimeScope === true)
    } catch (err) {
      deps.log?.(`[petrol-vault] Zeitbezug nicht auflösbar, es wird ohne Zeitraum gesucht: ${err instanceof Error ? err.message : String(err)}`)
    }
    if (signal.aborted) return { success: false, error: 'Abgebrochen.' }
  }
  // „Was ist gestern alles vorgefallen?“ ist keine Folgefrage: umgeschrieben bekäme sie das Thema
  // der Vorfrage angehängt und liefe still als thematische Suche. Ein knappes „Und diese Woche?“
  // wird weiter umgeschrieben (agy F30).
  const explicitOverview = time?.needsTopic === true && asksForOverview(input.question)

  // 3. Folgefrage eigenständig machen (Stufe 3). Derselbe Modellweg, dieselbe Freigabe — `stream`
  // prüft sie beim Cloud-Weg unmittelbar vor dem Versand erneut. Jeder Ausfall heißt: mit der
  // getippten Frage weiter; nur ein Abbruch oder eine entzogene Freigabe beendet den Wechsel.
  let question = input.question
  let rewritten: string | undefined
  if (input.history?.length && !explicitOverview) {
    deps.onPhase?.('rewrite')
    // Auch dieser Aufruf geht an ein Modell: lokal vorher erneut lesen, wie vor der Antwort (agy
    // H03). Der Cloud-Weg prüft seine Freigabe in `stream` selbst.
    if (route.kind === 'local') {
      try {
        const fresh = await deps.resolveLocal(route.model)
        if (localTargetKey(fresh) !== localTargetKey(route)) return { success: false, error: VAULT_TURN_ERRORS.runtimeChanged }
        route = { kind: 'local', ...fresh }
      } catch (err) {
        return { success: false, error: deps.describeError(err) }
      }
      if (signal.aborted) return { success: false, error: 'Abgebrochen.' }
    }
    try {
      const reply = await deps.stream(route, buildVaultFollowUpMessages(input.question, input.history, deps.sanitize), AbortSignal.any([signal, AbortSignal.timeout(REWRITE_TIMEOUT_MS)]), () => undefined)
      const parsed = parseVaultFollowUpReply(stripStrayThink(reply), input.question)
      if (parsed) { question = parsed; rewritten = parsed }
    } catch (err) {
      if (signal.aborted) return { success: false, error: 'Abgebrochen.' }
      if (err instanceof Error && err.message === VAULT_TURN_ERRORS.cloudNotAllowed) return { success: false, error: err.message }
      deps.log?.(`[petrol-vault] Umschreiben der Folgefrage fehlgeschlagen, es gilt die getippte Frage: ${err instanceof Error ? err.message : String(err)}`)
    }
    if (signal.aborted) return { success: false, error: 'Abgebrochen.' }
  }
  deps.onPhase?.('search')
  const scope = time?.info ?? null
  const filters = scope ? time?.filters : undefined
  // Suchtext je Fassung: mit Zeitraum ohne die Zeitwendung — sie zöge sonst Abschnitte nach
  // oben, die „Diese Woche“ heißen. Das Modell bekommt immer die Frage, wie sie gilt.
  const searchTextFor = (q: string): string => {
    if (!scope || !time) return q
    return q === input.question ? time.searchText : prepareVaultQuestion(q, new Date(time.now), language).searchText
  }
  const timeInfo = { ...(scope ? { timeScope: scope } : {}), ...(time?.policyOutdated ? { policyOutdated: true } : {}) }
  const search = async (q: string, s: AbortSignal): Promise<VaultQueryResult & { excludeMismatch: boolean }> => {
    try {
      return await deps.query(input.vault, searchTextFor(q).slice(0, VAULT_QUESTION_MAX), s, filters)
    } catch (err) {
      if (s.aborted) throw err
      throw new VaultQueryError(deps.describeError(err))
    }
  }
  // Absicherung der umgeschriebenen Frage, ohne Modell: mit BEIDEN Fassungen suchen und die
  // umgeschriebene nur nehmen, wenn sie besser zu den Notizen passt als die getippte. Gemessen
  // (04.12.2026): ohne diese Probe zog das Umschreiben bei einer Frage zu einem NEUEN Thema das
  // alte Thema hinein und traf die falsche Notiz. Die Probe kostet eine zweite Einbettung.
  let prepared: (VaultQueryResult & { excludeMismatch: boolean }) | null = null
  // Getippte Frage ohne Thema („Und diese Woche?“): die Probe hätte nichts zu vergleichen — es
  // gilt die Umschreibung, die das Thema aus der Vorfrage mitbringt.
  const typedNeedsTopic = scope !== null && time?.needsTopic === true
  // Eine Umschreibung, die selbst kein Thema trägt, ist wertlos: sie nähme einer Frage mit Thema
  // das Thema und endete als „brauche ein Thema“, obwohl der Nutzer eines genannt hat (agy F30).
  if (rewritten && scope && topicWordCount(searchTextFor(rewritten)) < 1) {
    question = input.question
    rewritten = undefined
  }
  if (rewritten && !typedNeedsTopic) {
    let typed: (VaultQueryResult & { excludeMismatch: boolean }) | null = null
    try {
      typed = await search(input.question, signal)
      const changed = await search(rewritten, signal)
      if (signal.aborted) return { success: false, error: 'Abgebrochen.' }
      if (preferTypedQuestion(typed, changed)) { question = input.question; rewritten = undefined; prepared = typed }
      else prepared = changed
    } catch (err) {
      if (signal.aborted) return { success: false, error: 'Abgebrochen.' }
      if (!(err instanceof VaultQueryError)) throw err
      // Scheitert nur die zweite Suche, gilt die Ausfallregel: mit der getippten Frage weiter —
      // ihr Ergebnis liegt schon vor (Codex F19). Scheitert schon die erste, ist der Index nicht abfragbar.
      if (!typed) return { success: true, result: { kind: 'unavailable', sources: [], ...routeInfo, error: err.message } }
      deps.log?.(`[petrol-vault] Suche mit der umgeschriebenen Frage fehlgeschlagen, es gilt die getippte: ${err.message}`)
      question = input.question
      rewritten = undefined
      prepared = typed
    }
  }
  const queryInfo = rewritten ? { query: rewritten } : {}
  const finalSearchText = searchTextFor(question)
  const answerTime: { info: NonNullable<typeof scope>; searchText: string; needsTopic: boolean; now: number; overview?: boolean } | undefined = scope && time
    ? { info: scope, searchText: finalSearchText, needsTopic: topicWordCount(finalSearchText) < 1, now: time.now }
    : undefined

  // Frage ohne Thema („Was ist gestern alles vorgefallen?“): die App kennt die Notizen des
  // Zeitraums. Auf dem LOKALEN Weg liest sie deren Anfänge und lässt daraus zusammenfassen; auf dem
  // Cloud-Weg bleibt es bei der Liste — die Übersicht enthält Mail-Notizen, und die gehen nie an
  // einen Anbieter. `route.kind` ist hier schon geprüft; `complete` prüft das Modell erneut.
  const overview = answerTime?.needsTopic && time?.overview && time.overview.total > 0 ? time.overview : null
  let summary: { read: number; total: number } | null = null
  if (overview && answerTime && route.kind === 'local' && deps.readOverviewHits) {
    try {
      const got = await deps.readOverviewHits(input.vault, overview, { model: route.model, ...(route.server ? { server: route.server } : {}) })
      if (signal.aborted) return { success: false, error: 'Abgebrochen.' }
      if (got.hits.length > 0) {
        prepared = { hits: got.hits, belowFloor: false, noFreshSource: false, bestScore: null, candidatesConsidered: got.hits.length, staleFiles: [], identity: { model: '', digest: '' }, excludeMismatch: false }
        answerTime.needsTopic = false
        answerTime.overview = true
        summary = { read: got.read, total: got.total }
      }
    } catch (err) {
      if (signal.aborted) return { success: false, error: 'Abgebrochen.' }
      deps.log?.(`[petrol-vault] Notizen des Zeitraums nicht lesbar, es bleibt bei der Liste: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
  const summaryLocalOnly = overview !== null && route.kind === 'cloud'

  // 4. Suchen, einfrieren, antworten, prüfen.
  try {
    const outcome = await answerFromVault(question, language, signal, {
      // Das Ergebnis der Probe wird wiederverwendet — keine dritte Suche. Der Kern reicht schon
      // den Suchtext herein; `search` kürzt selbst, deshalb geht hier die Frage hinein.
      query: async (_q, s) => prepared ?? search(question, s),
      sanitize: deps.sanitize,
      complete: async (messages, s) => {
        // Unmittelbar vor dem Senden noch einmal prüfen: zwischen Schalterklick, Suche und Versand
        // kann die Freigabe entzogen oder das Modell umgebogen worden sein (F09, F35).
        if (route.kind === 'cloud') {
          if (!(await deps.cloudAllowed(route.cloud))) throw new Error(VAULT_TURN_ERRORS.cloudNotAllowed)
        } else {
          const fresh = await deps.resolveLocal(route.model)
          if (localTargetKey(fresh) !== localTargetKey(route)) throw new Error(VAULT_TURN_ERRORS.runtimeChanged)
          route = { kind: 'local', ...fresh }
        }
        if (s.aborted) throw new Error('Abgebrochen.')
        return stripStrayThink(await deps.stream(route, messages, s, onDelta))
      }
    }, answerTime)
    if (outcome.kind === 'cancelled') return { success: false, error: 'Abgebrochen.' }
    if (outcome.kind === 'not-found') {
      return { success: true, result: { kind: 'not-found', sources: [], ...routeInfo, ...queryInfo, ...timeInfo, ...(outcome.reason ? { reason: outcome.reason } : {}), ...(outcome.reason === 'needs-topic' && time?.overview ? { overview: time.overview } : {}), ...(outcome.reason === 'needs-topic' && summaryLocalOnly ? { summaryLocalOnly: true } : {}), ...(outcome.excludeMismatch ? { excludeMismatch: true } : {}) } }
    }
    if (outcome.kind === 'no-fresh-source') {
      return { success: true, result: { kind: 'no-fresh-source', sources: [], ...routeInfo, ...queryInfo, ...timeInfo, staleFiles: outcome.staleFiles.length, ...(outcome.excludeMismatch ? { excludeMismatch: true } : {}) } }
    }
    if (!outcome.answer.trim()) return { success: false, error: VAULT_TURN_ERRORS.empty }
    const sources = outcome.hits.map((h, i) => toSource(h, i + 1, filters))
    return {
      success: true,
      result: {
        kind: 'answer',
        answer: outcome.answer,
        sources,
        report: outcome.report,
        ...routeInfo,
        ...queryInfo,
        ...timeInfo,
        // Zusammenfassung eines Zeitraums: die Liste und „n von m gelesen“ reisen mit.
        ...(summary && overview ? { overview, overviewRead: summary } : {}),
        // Die Quellen zeigen den heutigen Stand einer Notiz, nicht, was sich geändert hat — das
        // sagt die App selbst, keine Modellregel.
        ...(scope && asksForChanges(input.question) && sources.some((s) => s.scopeReason === 'edited') ? { changeNote: true } : {}),
        ...(outcome.excludeMismatch ? { excludeMismatch: true } : {})
      }
    }
  } catch (err) {
    if (signal.aborted) return { success: false, error: 'Abgebrochen.' }
    if (err instanceof VaultQueryError) return { success: true, result: { kind: 'unavailable', sources: [], ...routeInfo, ...queryInfo, error: err.message } }
    return { success: false, error: deps.describeError(err) }
  }
}
