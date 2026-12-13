import { ipcMain } from 'electron'
import type { VaultRagManager } from './vaultRagManager'
import { locateSource, type SourceRef } from './vaultRetrieve'
import { withOllamaActivity } from './ollamaActivity'
import { resolveLocalModel, describeLocalModelError } from './localModel'
import { resolveQuestionTime, scopeReasonFor, type VaultQuestionTime, type VaultTimeDeps } from './vaultTimeFilter'
import { asksForChanges } from '../../shared/rag/timeScope'
import { answerFromVault } from './vaultAnswerCore'
import type { VaultQueryFilters } from '../../shared/rag/vaultIndex'
import { friendlyOllamaError } from '../../shared/ollamaError'
import { fromOllamaResponse, type OllamaTimings } from '../../shared/llmTelemetry'
import { recordLlmRun } from '../llm/telemetry'
import { activeServerRoute, assertRuntimeUnchanged, serverStream } from '../llm/localRuntime'

// Vault-Index: Einstellungen, Aufbau, Abfrage und Antwort (Notiz-Chat, Modus „Vault“).
// Aus main/index.ts ausgelagert (index.ts wird bereichsweise zerlegt, siehe CLAUDE.md).
// Handler werden NUR in registerVaultRagIpc angemeldet, nie beim Import.
//
// Die Abfolge der Antwort (Suche → Prompt → Modell → Satzprüfung) liegt in
// vaultAnswerCore.ts und wird auch vom Petrol-Chat genutzt. Hier bleiben die Grenzen dieses
// einen Weges: Lauf je Fenster + Kennung, Abbruch, nachweislich lokales Modell (zweimal
// geprüft), Textstücke an den Absender, Telemetrie.

export interface VaultRagIpcDeps {
  assertApprovedVault: (vaultPath: string, op: string) => void
  assertSafePath: (requestedPath: string, op: string) => Promise<string>
  getVaultRagManager: () => VaultRagManager
  loadUISettings: () => Promise<Record<string, unknown>>
  sanitizeUntrustedText: (text: string) => string
  ollamaApiUrl: string
  /** Zeitbezug einer Frage („diese Woche“): Tagesprotokoll und Indexstand, von index.ts eingespielt. */
  vaultTimeDeps: () => VaultTimeDeps
}

export function registerVaultRagIpc(deps: VaultRagIpcDeps): void {
  const { assertApprovedVault, assertSafePath, getVaultRagManager, loadUISettings, sanitizeUntrustedText } = deps
  const OLLAMA_API_URL = deps.ollamaApiUrl
  // ─── Vault-RAG (Phase 1): Opt-in, Index-Aufbau, Abfrage ───────────────────────
  // Konfiguration ist Vault-Eigenschaft (vault-settings.json), Build und Staging sind
  // gerätelokal. Alle Handler prüfen den Vault-Root; Modelle werden Main-seitig aus
  // den UI-Einstellungen gelesen und an der Embedding-Grenze auf „lokal" geprüft.

  ipcMain.handle('vault-rag-status', async (_event, vaultPath: string) => {
    try {
      assertApprovedVault(vaultPath, 'vault-rag-status')
      return { success: true, status: await getVaultRagManager().getStatus(vaultPath) }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('vault-rag-config-set', async (_event, vaultPath: string, patch: { enabled?: boolean; excludeFolders?: string[] }) => {
    try {
      assertApprovedVault(vaultPath, 'vault-rag-config-set')
      const safePatch: { enabled?: boolean; excludeFolders?: string[] } = {}
      if (typeof patch?.enabled === 'boolean') safePatch.enabled = patch.enabled
      if (Array.isArray(patch?.excludeFolders)) safePatch.excludeFolders = patch.excludeFolders.filter((x): x is string => typeof x === 'string').slice(0, 200)
      return { success: true, config: await getVaultRagManager().setConfig(vaultPath, safePatch) }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('vault-rag-estimate', async (_event, vaultPath: string) => {
    try {
      assertApprovedVault(vaultPath, 'vault-rag-estimate')
      return { success: true, estimate: await getVaultRagManager().estimate(vaultPath) }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('vault-rag-build', async (_event, vaultPath: string) => {
    try {
      assertApprovedVault(vaultPath, 'vault-rag-build')
      const res = await getVaultRagManager().startBuild(vaultPath, 'full')
      return res.ok ? { success: true, jobId: res.jobId } : { success: false, error: res.error, jobId: res.jobId }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('vault-rag-build-control', async (_event, vaultPath: string, action: 'pause' | 'resume' | 'cancel') => {
    try {
      assertApprovedVault(vaultPath, 'vault-rag-build-control')
      const m = getVaultRagManager()
      const ok = action === 'pause' ? m.pause(vaultPath) : action === 'resume' ? m.resume(vaultPath) : await m.cancel(vaultPath)
      return { success: ok, error: ok ? undefined : 'Kein laufender Index-Aufbau' }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('vault-rag-query', async (_event, vaultPath: string, query: string, filters: VaultQueryFilters | undefined, opts: { topK?: number; minScore?: number; perFileCap?: number } | undefined, requestId: string) => {
    try {
      assertApprovedVault(vaultPath, 'vault-rag-query')
      if (typeof query !== 'string' || !query.trim()) return { success: false, requestId, error: 'Leere Frage' }
      const safeOpts = {
        topK: typeof opts?.topK === 'number' ? Math.max(1, Math.min(20, Math.floor(opts.topK))) : undefined,
        minScore: typeof opts?.minScore === 'number' ? Math.max(0, Math.min(1, opts.minScore)) : undefined,
        perFileCap: typeof opts?.perFileCap === 'number' ? Math.max(1, Math.min(10, Math.floor(opts.perFileCap))) : undefined
      }
      const result = await withOllamaActivity('vault-query', () => getVaultRagManager().query(vaultPath, query.slice(0, 2000), filters, safeOpts))
      return { success: true, requestId, ...result }
    } catch (err) {
      return { success: false, requestId, error: describeLocalModelError(err) }
    }
  })

  // ─── Vault-RAG (Phase 2, klein): Antwort mit Nummern-Zitaten + Zitatprüfung ────
  // Chat-Modell kommt Main-seitig aus ui-settings.json (Override `vault-rag`, sonst
  // selectedModel) und muss nachweislich lokal sein — der Vault enthält Mail-Notizen.
  // Jedes Ereignis trägt die requestId; Abbruch über eigenen IPC mit AbortController.

  const vaultAnswerControllers = new Map<string, AbortController>()

  async function resolveVaultChatModel(): Promise<string> {
    const ui = await loadUISettings().catch(() => ({} as Record<string, unknown>))
    const ollama = ui.ollama as { selectedModel?: string; moduleModelOverrides?: Record<string, string> } | undefined
    return ollama?.moduleModelOverrides?.['vault-rag'] || ollama?.selectedModel || ''
  }

  ipcMain.handle('vault-rag-answer', async (event, vaultPath: string, query: string, requestId: string, language: 'de' | 'en' = 'de', options?: { ignoreTimeScope?: boolean }) => {
    const sendDone = (payload: Record<string, unknown>) => {
      if (!event.sender.isDestroyed()) event.sender.send('vault-rag-answer-done', { requestId, ...payload })
    }
    // Lauf VOR dem ersten await registrieren, an Sender + ID gebunden (Codex F29): Abbruch
    // greift damit schon während Modellauflösung und Retrieval; Duplikate werden abgelehnt;
    // ein zerstörtes Fenster beendet den Lauf.
    if (typeof requestId !== 'string' || !requestId) return { success: false, error: 'requestId fehlt' }
    const runKey = `${event.sender.id}:${requestId}`
    if (vaultAnswerControllers.has(runKey)) return { success: false, requestId, error: 'requestId bereits in Gebrauch' }
    const controller = new AbortController()
    vaultAnswerControllers.set(runKey, controller)
    const onDestroyed = () => controller.abort()
    event.sender.once('destroyed', onDestroyed)
    const cleanup = () => {
      vaultAnswerControllers.delete(runKey)
      if (!event.sender.isDestroyed()) event.sender.removeListener('destroyed', onDestroyed)
    }
    const cancelled = () => {
      sendDone({ kind: 'cancelled' })
      return { success: false, requestId, error: 'abgebrochen' }
    }
    try {
      assertApprovedVault(vaultPath, 'vault-rag-answer')
      if (typeof query !== 'string' || !query.trim()) {
        sendDone({ kind: 'error', error: 'Leere Frage' })
        return { success: false, requestId, error: 'Leere Frage' }
      }
      // Gewählte Laufzeit macht alles (12.12.2026): ist ein lokaler Server gewählt, antwortet dessen
      // Modell auf fest 127.0.0.1; die Modul-Vorgabe `vault-rag` (ein Ollama-Name) ruht dann. Die
      // Einbettung der Frage bleibt bei Ollama. Einmal entschieden, vor dem Senden erneut geprüft.
      let chatModel: string
      let server: Awaited<ReturnType<typeof activeServerRoute>> = null
      // Was die Einstellungen zu Beginn als Ollama-Modell nannten — vor dem Senden erneut gelesen (agy H03).
      let wantedModel = ''
      try {
        server = await activeServerRoute('Fragen an die Notizen')
        if (!server) wantedModel = await resolveVaultChatModel()
        chatModel = server ? server.model : (await resolveLocalModel(wantedModel)).name
      } catch (err) {
        const error = describeLocalModelError(err)
        sendDone({ kind: 'error', error })
        return { success: false, requestId, error }
      }
      if (controller.signal.aborted) return cancelled()

      // Zeitbezug der Frage („diese Woche“) → Filter aus Notizdatum und Tagesprotokoll. Ein
      // Ausfall heißt: ohne Zeitraum weiter, wie vor dieser Funktion.
      const lang = language === 'en' ? 'en' : 'de'
      let time: VaultQuestionTime | null = null
      try {
        time = await resolveQuestionTime(vaultPath, query, lang, { ignoreTimeScope: options?.ignoreTimeScope === true }, deps.vaultTimeDeps())
      } catch (err) {
        console.warn('[vault-rag] Zeitbezug nicht auflösbar, es wird ohne Zeitraum gesucht:', err instanceof Error ? err.message : err)
      }
      if (controller.signal.aborted) return cancelled()
      const scope = time?.info ?? null
      const filters = scope ? time?.filters : undefined
      const timeInfo = { ...(scope ? { timeScope: scope } : {}), ...(time?.policyOutdated ? { policyOutdated: true } : {}) }

      return await withOllamaActivity('vault-answer', async () => {
        const outcome = await answerFromVault(query, lang, controller.signal, {
          query: (q, signal) => getVaultRagManager().query(vaultPath, q, filters, { signal }),
          sanitize: sanitizeUntrustedText,
          complete: async (messages, signal) => {
            // Frisch prüfen unmittelbar vor dem Senden (Codex F35), nicht nur vor dem Retrieval.
            await assertRuntimeUnchanged(server, 'Fragen an die Notizen')
            if (server) {
              return serverStream(server, messages, {
                signal,
                telemetryModule: 'vault-rag',
                onDelta: chunk => { if (!event.sender.isDestroyed()) event.sender.send('vault-rag-answer-chunk', { requestId, chunk }) }
              })
            }
            if ((await resolveVaultChatModel()) !== wantedModel) {
              throw new Error('Das Modell wurde während der Frage gewechselt. Es wurde nichts gesendet — bitte die Frage noch einmal stellen.')
            }
            await resolveLocalModel(chatModel, { fresh: true })
            const timeout = setTimeout(() => controller.abort(), 300000)
            const startedAt = Date.now()
            let firstTokenMs: number | undefined
            let full = ''
            try {
              const response = await fetch(`${OLLAMA_API_URL}/api/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ model: chatModel, messages, stream: true, think: false }),
                signal
              })
              if (!response.ok || !response.body) {
                throw new Error(friendlyOllamaError(response.status, await response.text().catch(() => ''), chatModel))
              }
              const reader = response.body.getReader()
              const decoder = new TextDecoder()
              let buffer = ''
              for (;;) {
                const { done, value } = await reader.read()
                if (done) break
                buffer += decoder.decode(value, { stream: true })
                const lines = buffer.split('\n')
                buffer = lines.pop() || ''
                for (const line of lines) {
                  const t = line.trim()
                  if (!t) continue
                  try {
                    const json = JSON.parse(t) as { message?: { content?: string }; done?: boolean } & OllamaTimings
                    if (json.message?.content) {
                      if (firstTokenMs === undefined) firstTokenMs = Date.now() - startedAt
                      full += json.message.content
                      if (!event.sender.isDestroyed()) event.sender.send('vault-rag-answer-chunk', { requestId, chunk: json.message.content })
                    }
                    if (json.done) {
                      recordLlmRun(fromOllamaResponse(json, { module: 'vault-rag', model: chatModel, wallMs: Date.now() - startedAt, at: startedAt, firstTokenMs }))
                    }
                  } catch {
                    // ungültige JSON-Zeile ignorieren
                  }
                }
              }
            } finally {
              clearTimeout(timeout)
            }
            return full
          }
        }, scope && time ? { info: scope, searchText: time.searchText, needsTopic: time.needsTopic, now: time.now } : undefined)
        if (outcome.kind === 'cancelled') return cancelled()
        if (outcome.kind === 'not-found') {
          sendDone({ kind: 'not-found', bestScore: outcome.bestScore, excludeMismatch: outcome.excludeMismatch, model: chatModel, ...timeInfo, ...(outcome.reason ? { reason: outcome.reason } : {}), ...(outcome.reason === 'needs-topic' && time?.overview ? { overview: time.overview } : {}) })
          return { success: true, requestId, kind: 'not-found' }
        }
        if (outcome.kind === 'no-fresh-source') {
          sendDone({ kind: 'no-fresh-source', staleFiles: outcome.staleFiles, excludeMismatch: outcome.excludeMismatch, model: chatModel, ...timeInfo })
          return { success: true, requestId, kind: 'no-fresh-source' }
        }
        // Eine leere Antwort ist ein Fehler, kein stiller Erfolg mit leerem Prüfbericht (agy H04).
        if (!outcome.answer.trim()) {
          const error = `Das Modell „${chatModel}“ hat keine Antwort geliefert.`
          sendDone({ kind: 'error', error })
          return { success: false, requestId, error }
        }
        // Je Quelle der Grund, aus dem sie im Zeitraum liegt — die Daten zeigt die Quellenliste
        // der App, nicht der Prompt.
        const hits = outcome.hits.map((h) => ({ ...h, ...(scopeReasonFor(h, filters) ?? {}) }))
        sendDone({
          kind: 'answer',
          answer: outcome.answer,
          hits,
          report: outcome.report,
          excludeMismatch: outcome.excludeMismatch,
          model: chatModel,
          ...timeInfo,
          ...(scope && asksForChanges(query) && hits.some((h) => 'scopeReason' in h && h.scopeReason === 'edited') ? { changeNote: true } : {})
        })
        return { success: true, requestId, kind: 'answer' }
      })
    } catch (err) {
      if (controller.signal.aborted) return cancelled()
      const error = describeLocalModelError(err)
      sendDone({ kind: 'error', error })
      return { success: false, requestId, error }
    } finally {
      cleanup()
    }
  })

  // Quellenklick (F28): Frischeprüfung im Main, nie stiller Sprung auf alte Offsets.
  ipcMain.handle('vault-rag-locate-source', async (_event, vaultPath: string, ref: SourceRef) => {
    try {
      assertApprovedVault(vaultPath, 'vault-rag-locate-source')
      if (!ref || typeof ref.fileRel !== 'string' || typeof ref.sourceHash !== 'string' || typeof ref.chunkHash !== 'string') {
        return { success: false, error: 'Ungültige Quellenreferenz' }
      }
      return { success: true, result: await locateSource(vaultPath, ref, assertSafePath) }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('vault-rag-answer-cancel', async (event, requestId: string) => {
    // Nur der eigene Sender darf seine Läufe abbrechen.
    const c = vaultAnswerControllers.get(`${event.sender.id}:${requestId}`)
    if (!c) return { success: false }
    c.abort()
    return { success: true }
  })
}
