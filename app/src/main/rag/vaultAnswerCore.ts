/**
 * Kern einer Antwort aus dem Vault-Index: Suche → Prompt aus eingefrorenen Treffern →
 * Modellaufruf → Normalisierung → Satzprüfung.
 *
 * Herausgelöst aus dem Handler `vault-rag-answer` (docs/codex-collab/petrol-chat-vault-wissen.md,
 * Stufe 0), damit der Notiz-Chat (Modus „Vault“) und der Petrol-Chat (Wechselart „Notizen“)
 * dieselbe Abfolge nutzen. Der Kern kennt weder IPC noch Anbieter: Suche und Modellaufruf werden
 * eingespielt. Wer aufruft, verantwortet Lokalprüfung, Cloud-Freigabe, Abbruch-Anmeldung und
 * Telemetrie — diese Grenzen bleiben beim Aufrufer (Codex F11).
 *
 * Drei Ausgänge rufen KEIN Modell auf: nichts gefunden (unter der Schwelle), keine frische
 * Quelle, Abbruch. Fehler von Suche oder Modell werden geworfen, nie in einen Ausgang umgedeutet.
 */

import type { VaultHit, VaultQueryResult } from './vaultRetrieve'
import { buildVaultPrompt } from './vaultPrompt'
import { analyzeCitations, type CitationReport } from '../../shared/rag/citations'
import { formatToday, type VaultTimeScopeInfo } from '../../shared/rag/timeScope'

export type VaultAnswerMessages = [{ role: 'system'; content: string }, { role: 'user'; content: string }]

export type VaultAnswerOutcome =
  | { kind: 'answer'; answer: string; hits: VaultHit[]; report: CitationReport; excludeMismatch: boolean; timeScope?: VaultTimeScopeInfo }
  /**
   * `timeScope`: es wurde nur im Zeitraum gesucht — die Anzeige bietet „Ohne Zeitraum suchen“ an.
   * `reason: 'needs-topic'`: Zeitraum erkannt, aber kein Thema; es wurde gar nicht gesucht.
   */
  | { kind: 'not-found'; bestScore: number | null; excludeMismatch: boolean; timeScope?: VaultTimeScopeInfo; reason?: 'needs-topic' }
  | { kind: 'no-fresh-source'; staleFiles: string[]; excludeMismatch: boolean }
  | { kind: 'cancelled' }

export interface VaultAnswerDeps {
  /** Suche im Index (in der App `VaultRagManager.query`). */
  query(question: string, signal: AbortSignal): Promise<VaultQueryResult & { excludeMismatch: boolean }>
  /**
   * Modellaufruf mit dem VOLLSTÄNDIGEN Nachrichtenblock (Systemtext aus den Treffern + Frage).
   * Liefert den ganzen Antworttext; Textstücke meldet der Aufrufer selbst weiter.
   */
  complete(messages: VaultAnswerMessages, signal: AbortSignal, hits: VaultHit[]): Promise<string>
  /** Entschärft Fremdtext (Steuerzeichen u. a.) vor dem Einsetzen in den Prompt. */
  sanitize(text: string): string
}

/** Frage, wie sie an Suche und Modell geht. */
export const VAULT_QUESTION_MAX = 2000

/**
 * Prüfer, Anzeige und Export arbeiten auf demselben normalisierten Text: LF-Zeilenenden
 * (markdown-it-Zeilenkarten) und keine Private-Use-Zeichen (Marker der Anzeige, F25).
 */
export function normalizeVaultAnswer(raw: string): string {
  return raw.replace(/\r\n?/g, '\n').replace(/[-]/g, '')
}

/**
 * Zeitbezug einer Frage (docs/codex-collab/notizen-chat-zeitbezug.md). Der Aufrufer löst ihn auf
 * (`resolveQuestionTime`) und filtert in seinem `query` selbst; der Kern trägt ihn nur durch:
 * anderer Suchtext, zwei Zeilen im Prompt, Zeitraum am Ergebnis.
 */
export interface VaultAnswerTime {
  info: VaultTimeScopeInfo
  /** Suchtext ohne die Zeitwendung. Das Modell bekommt immer die unveränderte Frage. */
  searchText: string
  needsTopic: boolean
  /** Zeitpunkt der Auflösung, für „Heute ist …“. */
  now: number
  /** Die Quellen sind die Notizen des Zeitraums selbst, nicht Suchtreffer (Zusammenfassung). */
  overview?: boolean
}

export async function answerFromVault(
  question: string,
  language: 'de' | 'en',
  signal: AbortSignal,
  deps: VaultAnswerDeps,
  time?: VaultAnswerTime
): Promise<VaultAnswerOutcome> {
  const scoped = time ? { timeScope: time.info } : {}
  // Zeitraum ohne Thema: die Bedeutungssuche hätte nichts, wonach sie suchen könnte.
  if (time?.needsTopic) return { kind: 'not-found', bestScore: null, excludeMismatch: false, ...scoped, reason: 'needs-topic' }
  const retrieval = await deps.query((time ? time.searchText : question).slice(0, VAULT_QUESTION_MAX), signal)
  if (signal.aborted) return { kind: 'cancelled' }
  if (retrieval.belowFloor) {
    return { kind: 'not-found', bestScore: retrieval.bestScore, excludeMismatch: retrieval.excludeMismatch, ...scoped }
  }
  if (retrieval.noFreshSource || retrieval.hits.length === 0) {
    return { kind: 'no-fresh-source', staleFiles: retrieval.staleFiles, excludeMismatch: retrieval.excludeMismatch }
  }

  const systemPrompt = buildVaultPrompt(
    retrieval.hits, language, deps.sanitize,
    time ? { today: formatToday(time.now, language), scope: time.info.label, ...(time.overview ? { overview: true } : {}) } : undefined
  )
  let full: string
  try {
    full = await deps.complete(
      [{ role: 'system', content: systemPrompt }, { role: 'user', content: question }],
      signal,
      retrieval.hits
    )
  } catch (err) {
    if (signal.aborted) return { kind: 'cancelled' }
    throw err
  }
  if (signal.aborted) return { kind: 'cancelled' }

  const answer = normalizeVaultAnswer(full)
  const report = analyzeCitations(answer, retrieval.hits.map((h) => h.text), {
    sourceTitles: retrieval.hits.flatMap((h) => [h.heading, h.fileRel.split('/').pop()?.replace(/\.md$/i, '') ?? ''])
  })
  return { kind: 'answer', answer, hits: retrieval.hits, report, excludeMismatch: retrieval.excludeMismatch, ...scoped }
}
