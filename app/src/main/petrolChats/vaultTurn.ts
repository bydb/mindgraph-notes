// Ein Notiz-Wechsel im Petrol-Chat: Frage an die eigenen Notizen über den Vault-Index
// (docs/codex-collab/petrol-chat-vault-wissen.md, Stufe 1 und 2).
//
// Abfolge wie im Notiz-Chat, Modus „Vault“ (`rag/vaultAnswerCore.ts`): suchen → Treffer
// einfrieren → Modell antwortet NUR aus den Auszügen, ohne Werkzeuge → Satzprüfung. Hier liegen
// die Grenzen dieses einen Weges:
//
// - **Modellweg.** Lokal nur Ollama mit `resolveLocalModel` (Cloud-Endung, `remote_host`,
//   fehlendes Modell → abgelehnt), zweimal geprüft: vor der Suche und unmittelbar vor dem Senden.
//   LM Studio ist nur über den Port als „lokal“ belegt, nicht über das Modell, und bleibt draußen
//   (Codex F10). Cloud nur mit der eigenen Freigabe 'petrol-vault' für genau diesen Anbieter und
//   dieses Modell — frisch aus den gespeicherten Einstellungen gelesen, ebenfalls zweimal
//   (Codex F09). Die Chat-Freigabe 'notes-chat' genügt nicht.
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

export interface VaultTurnInput {
  /** Kanonischer Vault des Gesprächs — vom Main, nie aus der Anfrage. */
  vault: string
  question: string
  model: string
  backend: 'ollama' | 'lm-studio'
  cloud: { model: string; provider: 'openrouter' | 'llmbase' } | null
  /**
   * Fragen früherer Notiz-Wechsel dieses Gesprächs (Stufe 3) — nur um eine Folgefrage eigenständig
   * zu machen. Nur die Fragen, nie die Antworten (Codex F18). Leer = erste Notiz-Frage oder Umschreiben ausgeschaltet: dann gilt die getippte Frage.
   */
  history?: VaultFollowUpTurn[]
}

export interface VaultTurnResult {
  success: boolean
  result?: VaultChatResult
  error?: string
}

export type VaultTurnRoute =
  | { kind: 'local'; model: string }
  | { kind: 'cloud'; cloud: { model: string; provider: 'openrouter' | 'llmbase' } }

export interface VaultTurnDeps {
  /** Günstige Vorprüfung: Modul an, Vault-Index eingeschaltet, Indexdatei da, Embedding lokal. */
  isQueryable(vault: string): Promise<boolean>
  query(vault: string, question: string, signal: AbortSignal): Promise<VaultQueryResult & { excludeMismatch: boolean }>
  /** Freigabe 'petrol-vault' — bei JEDEM Aufruf frisch aus den gespeicherten Einstellungen. */
  cloudAllowed(cloud: { model: string; provider: 'openrouter' | 'llmbase' }): Promise<boolean>
  /** Nachweislich lokales Ollama-Modell oder Fehler (`resolveLocalModel`, frisch). Liefert den Namen. */
  resolveLocal(model: string): Promise<string>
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
  lmStudio: 'Fragen an die Notizen laufen derzeit nur mit einem Ollama-Modell oder einem freigegebenen Cloud-Anbieter. Bitte in der Modellauswahl wechseln oder „Notizen“ ausschalten.',
  cloudNotAllowed: 'Fragen an die Notizen sind für diesen Cloud-Anbieter oder dieses Modell nicht (mehr) freigegeben (Einstellungen → KI & Modelle → Cloud-Anbieter → „Notizen im Chat“). Es wurde nichts gesendet.',
  notQueryable: 'Der Vault-Index ist für diesen Vault nicht eingerichtet oder nicht abfragbar (Einstellungen → KI & Modelle → Vault-Index).',
  empty: 'Das Modell hat keine Antwort geliefert.'
} as const

function toSource(hit: VaultHit, n: number): VaultChatSource {
  return {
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
  } else if (input.backend === 'lm-studio') {
    return { success: false, error: VAULT_TURN_ERRORS.lmStudio }
  } else {
    try {
      route = { kind: 'local', model: await deps.resolveLocal(input.model) }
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

  // 3. Folgefrage eigenständig machen (Stufe 3). Derselbe Modellweg, dieselbe Freigabe — `stream`
  // prüft sie beim Cloud-Weg unmittelbar vor dem Versand erneut. Jeder Ausfall heißt: mit der
  // getippten Frage weiter; nur ein Abbruch oder eine entzogene Freigabe beendet den Wechsel.
  let question = input.question
  let rewritten: string | undefined
  if (input.history?.length) {
    deps.onPhase?.('rewrite')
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
  const search = async (q: string, s: AbortSignal): Promise<VaultQueryResult & { excludeMismatch: boolean }> => {
    try {
      return await deps.query(input.vault, q.slice(0, VAULT_QUESTION_MAX), s)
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
  if (rewritten) {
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

  // 4. Suchen, einfrieren, antworten, prüfen.
  try {
    const language = await deps.language()
    const outcome = await answerFromVault(question, language, signal, {
      // Das Ergebnis der Probe wird wiederverwendet — keine dritte Suche.
      query: async (q, s) => prepared ?? search(q, s),
      sanitize: deps.sanitize,
      complete: async (messages, s) => {
        // Unmittelbar vor dem Senden noch einmal prüfen: zwischen Schalterklick, Suche und Versand
        // kann die Freigabe entzogen oder das Modell umgebogen worden sein (F09, F35).
        if (route.kind === 'cloud') {
          if (!(await deps.cloudAllowed(route.cloud))) throw new Error(VAULT_TURN_ERRORS.cloudNotAllowed)
        } else {
          route = { kind: 'local', model: await deps.resolveLocal(route.model) }
        }
        if (s.aborted) throw new Error('Abgebrochen.')
        return stripStrayThink(await deps.stream(route, messages, s, onDelta))
      }
    })
    if (outcome.kind === 'cancelled') return { success: false, error: 'Abgebrochen.' }
    if (outcome.kind === 'not-found') {
      return { success: true, result: { kind: 'not-found', sources: [], ...routeInfo, ...queryInfo, ...(outcome.excludeMismatch ? { excludeMismatch: true } : {}) } }
    }
    if (outcome.kind === 'no-fresh-source') {
      return { success: true, result: { kind: 'no-fresh-source', sources: [], ...routeInfo, ...queryInfo, staleFiles: outcome.staleFiles.length, ...(outcome.excludeMismatch ? { excludeMismatch: true } : {}) } }
    }
    if (!outcome.answer.trim()) return { success: false, error: VAULT_TURN_ERRORS.empty }
    return {
      success: true,
      result: {
        kind: 'answer',
        answer: outcome.answer,
        sources: outcome.hits.map((h, i) => toSource(h, i + 1)),
        report: outcome.report,
        ...routeInfo,
        ...queryInfo,
        ...(outcome.excludeMismatch ? { excludeMismatch: true } : {})
      }
    }
  } catch (err) {
    if (signal.aborted) return { success: false, error: 'Abgebrochen.' }
    if (err instanceof VaultQueryError) return { success: true, result: { kind: 'unavailable', sources: [], ...routeInfo, ...queryInfo, error: err.message } }
    return { success: false, error: deps.describeError(err) }
  }
}
