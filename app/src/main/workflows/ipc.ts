// Workflow Canvas: IPC-Handler (workflow-load, workflow-save, workflow-run) samt der Dienste,
// die der Runner über Dependency Injection bekommt.
//
// Am 29.11.2026 unverändert aus main/index.ts herausgelöst (eine Stelle angepasst: die
// Ollama-Adresse kommt als Funktion herein, weil die Konstante in index.ts erst nach der
// Registrierung initialisiert wird). Die Handler werden erst in registerWorkflowIpc() angemeldet,
// nicht beim Import. Was der Block aus index.ts braucht (Pfadprüfung, die eine Schreibgrenze,
// Einstellungen), kommt über WorkflowIpcDeps herein — index.ts ist der Einstiegspunkt und lässt
// sich von hier aus nicht importieren.
import { app, ipcMain, dialog, safeStorage, BrowserWindow, type IpcMainInvokeEvent, type MessageBoxOptions } from 'electron'
import { createMcpFetch, assertMcpUrlAllowed } from '../mcp/httpFetch'
import { sendWebhook, WebhookError } from './webhookSend'
import { originNeedsPrivateApproval } from '../webResearch/egress'
import { createWebhookTargetStore, type WebhookTargetStore } from './webhookTargets'
import { normalizeWebhookInput, webhookTargetIdFromName, type WebhookTargetInput } from '../../shared/webhookTargets'

/** Antwort eines Webhooks höchstens 1 MB, Zeitgrenze 60 s (Plan Schritt 4, B). */
const WEBHOOK_MAX_RESPONSE_BYTES = 1024 * 1024
const WEBHOOK_TIMEOUT_MS = 60_000
// Die Socket-Grenze im Netzweg liegt 5 s darüber, damit allein die Zeitgrenze von sendWebhook
// entscheidet und die Meldung stimmt (Prüfung F10).
import * as path from 'path'
import * as fs from 'fs/promises'
import { setAiProvenanceInContent, todayIsoDate } from '../../shared/aiProvenance'
import { discoverProjects, parseStatusMarker } from '../projectStatus/discovery'
import { runWorkflow, isEventTrigger, type RunnerServices, type SeedEmail } from './runner'
import { matchEmailToProjects, gateProjectMatch } from '../../shared/projectMatch'
import { isHardLocked as isModelHardLocked, isCloudModel as isModelIsCloud } from '../../shared/modelCompatibility'
import { recordLlmRun } from '../llm/telemetry'
import { fromOllamaResponse, type OllamaTimings } from '../../shared/llmTelemetry'
import { workflowModuleGate } from '../../shared/workflow/registry'
import { activeServerRoute, serverComplete, type ServerRoute } from '../llm/localRuntime'
import type { Workflow, WorkflowFile, WorkflowRun, WorkflowRunTrigger } from '../../shared/workflow/model'
import type { StepObservation } from '../../shared/workflow/runRecord'
import { writeRunRecord, listRunRecords, readRunRecord, loadDeviceKey, sha256Hex } from './runLog'
import { savePendingRun, readPendingRun, listPendingRuns, approvalDeadline, claimPendingRun, releaseClaim, takeOrphanClaims, unclaimPendingRun, type PendingRun } from './pendingRuns'
import { definitionMaterial, isValidRunId } from '../../shared/workflow/runRecord'
import { ensureIndex as ragEnsureIndex, retrieve as ragRetrieve, chunksToContext as ragChunksToContext } from '../rag/retrieve'

export interface WorkflowIpcDeps {
  /** Nur das eigene Hauptfenster (Top-Frame) darf Webhook-Ziele verwalten (Prüfung F04). */
  isTrustedSender: (event: IpcMainInvokeEvent) => boolean
  assertApprovedVault: (vaultPath: string, op: string) => void
  assertSafePath: (requestedPath: string, op: string) => Promise<string>
  validatePath: (basePath: string, requestedPath: string) => string
  /** Die eine Schreibgrenze (Pfadprüfung + Sicherung + Schutz vor leerem Überschreiben). */
  writeFileSafe: (filePath: string, content: string) => Promise<void>
  updateMarkdownSafe: (filePath: string, change: (existing: string | null) => string) => Promise<void>
  loadUISettings: () => Promise<Record<string, unknown>>
  /** Als Funktion: Die Konstante in index.ts ist bei der Registrierung noch nicht initialisiert. */
  ollamaApiUrl: () => string
}

export function registerWorkflowIpc(deps: WorkflowIpcDeps): void {
const { assertApprovedVault, assertSafePath, validatePath, writeFileSafe, updateMarkdownSafe, loadUISettings, isTrustedSender } = deps
// Webhook-Ziele (Schritt 4): unter userData, Geheimnisse über safeStorage. Erst beim ersten Zugriff
// angelegt — die Registrierung läuft vor jedem userData-Zugriff (CLAUDE.md, Instanzsperre).
let webhookStoreCache: WebhookTargetStore | null = null
const webhookStore = (): WebhookTargetStore => (webhookStoreCache ??= createWebhookTargetStore(app.getPath('userData'), {
  available: () => safeStorage.isEncryptionAvailable(),
  encrypt: s => safeStorage.encryptString(s),
  decrypt: b => safeStorage.decryptString(b)
}))
function getWorkflowsPath(vaultPath: string): string {
  return path.join(vaultPath, '.mindgraph', 'workflows.json')
}

const WORKFLOW_NOTE_SEARCH_EXCLUDED_DIRS = new Set([
  '.git',
  '.hg',
  '.mindgraph',
  '.obsidian',
  '.trash',
  'node_modules',
  'dist',
  'build',
  'out'
])
const WORKFLOW_NOTE_SEARCH_MAX_FILES = 3000
const WORKFLOW_NOTE_SEARCH_MAX_FILE_CHARS = 200_000
const WORKFLOW_NOTE_SEARCH_MAX_RESULTS = 10

function normalizeSearchText(value: string): string {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
}

function workflowSearchTerms(query: string): string[] {
  return Array.from(new Set(
    normalizeSearchText(query)
      .split(/[^a-z0-9äöüß]+/i)
      .map(term => term.trim())
      .filter(term => term.length >= 2)
  ))
}

async function walkWorkflowMarkdownFiles(dir: string, vaultRoot: string, files: string[]): Promise<void> {
  if (files.length >= WORKFLOW_NOTE_SEARCH_MAX_FILES) return
  let entries: Array<import('fs').Dirent>
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    return
  }

  for (const entry of entries) {
    if (files.length >= WORKFLOW_NOTE_SEARCH_MAX_FILES) return
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (WORKFLOW_NOTE_SEARCH_EXCLUDED_DIRS.has(entry.name)) continue
      if (entry.name.startsWith('.')) continue
      await walkWorkflowMarkdownFiles(full, vaultRoot, files)
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      validatePath(vaultRoot, path.relative(vaultRoot, full))
      files.push(full)
    }
  }
}

function workflowNoteSearchScore(queryNorm: string, terms: string[], relPath: string, content: string): number {
  const title = path.basename(relPath, '.md')
  const titleNorm = normalizeSearchText(title)
  const pathNorm = normalizeSearchText(relPath)
  const contentNorm = normalizeSearchText(content)
  let score = 0

  if (titleNorm === queryNorm) score += 200
  if (titleNorm.includes(queryNorm)) score += 80
  if (pathNorm.includes(queryNorm)) score += 35
  if (contentNorm.includes(queryNorm)) score += 20

  for (const term of terms) {
    if (titleNorm.includes(term)) score += 30
    if (pathNorm.includes(term)) score += 12
    const first = contentNorm.indexOf(term)
    if (first >= 0) {
      score += 4
      if (first < 1000) score += 4
    }
  }

  return score
}

async function searchWorkflowNotes(vaultPath: string, query: string): Promise<string[]> {
  const trimmed = query.trim()
  if (!trimmed) return []
  const safeVault = await assertSafePath(vaultPath, 'workflow-notes-search')
  const queryNorm = normalizeSearchText(trimmed)
  const terms = workflowSearchTerms(trimmed)
  if (!queryNorm || terms.length === 0) return []

  const files: string[] = []
  await walkWorkflowMarkdownFiles(safeVault, safeVault, files)

  const hits: Array<{ rel: string; score: number; mtimeMs: number }> = []
  const CONCURRENCY = 32
  for (let i = 0; i < files.length; i += CONCURRENCY) {
    const batch = files.slice(i, i + CONCURRENCY)
    const scored = await Promise.all(batch.map(async (file) => {
      try {
        const stat = await fs.stat(file)
        if (stat.size > WORKFLOW_NOTE_SEARCH_MAX_FILE_CHARS) return null
        const content = await fs.readFile(file, 'utf-8')
        const rel = path.relative(safeVault, file)
        const score = workflowNoteSearchScore(queryNorm, terms, rel, content)
        return score > 0 ? { rel, score, mtimeMs: stat.mtimeMs } : null
      } catch {
        return null
      }
    }))
    for (const hit of scored) if (hit) hits.push(hit)
  }

  return hits
    .sort((a, b) => b.score - a.score || b.mtimeMs - a.mtimeMs || a.rel.localeCompare(b.rel))
    .slice(0, WORKFLOW_NOTE_SEARCH_MAX_RESULTS)
    .map(hit => hit.rel)
}

ipcMain.handle('workflow-load', async (_event, vaultPath: string): Promise<WorkflowFile | null> => {
  try {
    assertApprovedVault(vaultPath, 'workflow-load')
    try {
      const raw = await fs.readFile(getWorkflowsPath(vaultPath), 'utf-8')
      return JSON.parse(raw) as WorkflowFile
    } catch {
      return null
    }
  } catch (error) {
    console.error('[workflow-load]', error)
    return null
  }
})

ipcMain.handle('workflow-save', async (_event, vaultPath: string, file: WorkflowFile) => {
  try {
    assertApprovedVault(vaultPath, 'workflow-save')
    await fs.mkdir(path.join(vaultPath, '.mindgraph'), { recursive: true })
    await fs.writeFile(getWorkflowsPath(vaultPath), JSON.stringify(file, null, 2), 'utf-8')
    return { success: true }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error) }
  }
})

interface WorkflowRunPayload {
  workflow: Workflow
  vaultPath: string
  trigger?: WorkflowRunTrigger
  seed?: { email?: SeedEmail; text?: string; meta?: Record<string, unknown> } | null
  seedEmail?: SeedEmail | null
  models?: { selected: string; overrides: Record<string, string> }
  features?: Record<string, boolean>
  projectsFolderRel?: string
}

/** Was die Runner-Dienste je Lauf brauchen — für Start UND Fortsetzen nach einer Freigabe. */
interface RunContext {
  workflow: Workflow
  vaultPath: string
  runId: string
  models?: { selected: string; overrides: Record<string, string> }
  features?: Record<string, boolean>
  projectsFolderRel?: string
  /**
   * Die Laufzeit dieses Laufs, EINMAL beim Start bzw. Fortsetzen entschieden (`runServerNow`):
   * eine Route = lokaler Server, `null` = Ollama, `error` = ein Server ist gewählt, aber nicht
   * nutzbar. Sperrprüfung, Protokoll und Ausführung meinen damit dasselbe Modell (agy F06) —
   * vorher fragte jeder KI-Schritt neu, während die Sperre gegen einen älteren Stand lief.
   * Bei einer Route ruhen Knoten- und Modul-Vorgaben (Ollama-Namen).
   */
  server?: RunServer
}

type RunServer = { route: ServerRoute | null; error?: undefined } | { route?: undefined; error: string }

/** Nie werfen: ein Workflow ohne KI-Schritt läuft auch, wenn der Server fehlt; der KI-Schritt meldet den Grund. */
async function runServerNow(): Promise<RunServer> {
  try {
    return { route: await activeServerRoute('Der Workflow') }
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) }
  }
}

function buildServices(ctx: RunContext): RunnerServices {
  const { workflow, vaultPath, runId } = ctx
  const models = ctx.models || { selected: '', overrides: {} }
  const features = ctx.features || {}
  const projectsFolderRel = ctx.projectsFolderRel || '100 - ✅ Projekte'

  const ollamaGenerate = async (prompt: string, model: string): Promise<string> => {
    // Gewählte Laufzeit macht alles: bei einem lokalen Server dessen Standardmodell. Kein
    // stilles Ausweichen auf Ollama, wenn der Server gewählt, aber nicht nutzbar ist.
    if (ctx.server?.error) throw new Error(ctx.server.error)
    const route = ctx.server?.route
    if (route) {
      return serverComplete(route, [{ role: 'user', content: prompt }], { temperature: 0.4, maxTokens: 1200, telemetryModule: 'workflow', timeoutMs: 10 * 60 * 1000 })
    }
    if (!model) throw new Error('Kein Ollama-Modell konfiguriert.')
    const startedAt = Date.now()
    const res = await fetch(`${deps.ollamaApiUrl()}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt, stream: false, think: false, options: { temperature: 0.4, num_predict: 1200 } })
    })
    if (!res.ok) throw new Error(`Ollama Fehler: ${res.status}`)
    const data = await res.json() as { response?: string } & OllamaTimings
    recordLlmRun(fromOllamaResponse(data, { module: 'workflow', model, wallMs: Date.now() - startedAt, at: startedAt }))
    return (data.response || '').trim()
  }

  const services: RunnerServices = {
    resolveModel: (override, hint) =>
      // Server gewählt, aber nicht nutzbar: kein Modell — sonst scheiterte der Schritt an der
      // ruhenden Ollama-Vorgabe (Cloud-Tag, Sperre) statt an der Server-Meldung (agy F06).
      ctx.server?.error ? '' : ctx.server?.route ? ctx.server.route.model
        : (override && override.trim()) || (hint && models.overrides[hint]) || models.selected,
    isHardLocked: (model, moduleId) => isModelHardLocked(model, moduleId),
    isCloudModel: (model) => isModelIsCloud(model),
    isModuleActive: (workflowModuleId) => {
      const gate = workflowModuleGate(workflowModuleId)
      return gate ? Boolean(features[gate as keyof typeof features]) : true
    },
    ollamaGenerate,
    matchProject: async (email) => {
      try {
        const projects = await discoverProjects(vaultPath, projectsFolderRel)
        const matches = matchEmailToProjects({ subject: email.subject, bodyText: email.bodyText }, projects, {})
        // Konfidenz-Gate: autonome Event-Läufe ordnen nur bei eindeutigem Treffer zu —
        // ein falscher Projektkontext in einem automatisch erzeugten Entwurf ist schlimmer
        // als gar kein Kontext. Bei 'low'/'ambiguous'/'none' → null (Runner-Pfad ohne Synonyme,
        // daher bewusst strenger als die Inbox-Anzeige).
        const gate = gateProjectMatch(matches)
        const best = gate.confidence === 'high' ? gate.top?.project : null
        return best ? { folderName: best.folderName, folderRel: best.folderRel } : null
      } catch (e) {
        console.warn('[workflow] matchProject:', e)
        return null
      }
    },
    loadProjectContext: async (folderRel) => {
      // 1. Status-Kontext (wie bisher): bevorzugt neuesten Wochen-Draft.
      let statusContext = ''
      try {
        const abs = validatePath(vaultPath, folderRel)
        const entries = await fs.readdir(abs)
        const statusFiles = entries.filter(f => f.startsWith('_STATUS') && f.endsWith('.md')).sort().reverse()
        // Crystallisierte Wochen-Drafts (`_STATUS-<Woche>.md`) bevorzugen — der bloße
        // `_STATUS.md` ist nur der un-crystallisierte Stub, sortiert aber nach reverse()
        // fälschlich vor die echten Wochendateien. Stub nur als letzter Fallback.
        const weekly = statusFiles.filter(f => f !== '_STATUS.md')
        const pick = weekly[0] || statusFiles[0] || entries.find(f => f.endsWith('.md'))
        if (pick) statusContext = (await fs.readFile(path.join(abs, pick), 'utf-8')).slice(0, 1800)
      } catch {
        statusContext = ''
      }
      // Un-crystallisierten Stub als „kein Status" behandeln — sonst tript der
      // Runner-Check `isEffectivelyEmptyContext` (Stub-Regex) trotz RAG-Treffern.
      if (statusContext && /noch nicht crystallisiert|not yet crystallized/i.test(statusContext)) {
        statusContext = ''
      }

      // 2. RAG-Augmentierung (additiv, mit Fallback): die relevantesten Auszüge
      //    aus den Projektdateien anhängen, damit Antwortentwürfe echtes Projekt-
      //    wissen statt nur den _STATUS-Auszug bekommen. Embedding-Modell = zentrales
      //    Setting. Fehler (Ollama down / Modell fehlt) → nur Status-Kontext.
      let ragContext = ''
      try {
        const ui = await loadUISettings().catch(() => ({} as Record<string, unknown>))
        const embedModel = (ui.ollama as { projectRagEmbeddingModel?: string } | undefined)?.projectRagEmbeddingModel || 'bge-m3'
        let query = folderRel.split('/').pop() || folderRel
        try {
          const markerRaw = await fs.readFile(path.join(vaultPath, folderRel, '_STATUS.md'), 'utf-8')
          const marker = parseStatusMarker(markerRaw)
          if (marker?.keywords?.length) query = marker.keywords.join(' ')
        } catch { /* kein Marker — Ordnername als Query */ }
        const index = await ragEnsureIndex(vaultPath, folderRel, embedModel, assertSafePath)
        const retrieved = await ragRetrieve(index, query, embedModel, { topK: 5 })
        // Die Statusdatei steht schon vollständig oben — als RAG-Treffer wäre sie doppelt im
        // Prompt (real: 910 Zeichen Kontext, davon die Hälfte Wiederholung).
        const chunks = statusContext
          ? retrieved.filter(c => !/^_STATUS[^/]*\.md$/i.test(c.fileRel.split('/').pop() || ''))
          : retrieved
        if (chunks.length > 0) {
          ragContext = '## Relevante Projektquellen\n\n' + ragChunksToContext(chunks, 2500)
        }
      } catch {
        ragContext = ''
      }

      if (statusContext && ragContext) return `${statusContext}\n\n${ragContext}`
      return statusContext || ragContext
    },
    ragRetrieve: async (folderRel, query) => {
      // Embedding-Modell = zentrales Setting (alle Surfaces lesen dasselbe),
      // sonst Index-Rebuild-Mismatch. Persistierte UI-Settings lesen, Fallback bge-m3.
      const ui = await loadUISettings().catch(() => ({} as Record<string, unknown>))
      const ollamaSettings = ui.ollama as { projectRagEmbeddingModel?: string } | undefined
      const embedModel = ollamaSettings?.projectRagEmbeddingModel || 'bge-m3'
      const index = await ragEnsureIndex(vaultPath, folderRel, embedModel, assertSafePath)
      const chunks = await ragRetrieve(index, query, embedModel)
      return { contextText: ragChunksToContext(chunks), chunkCount: chunks.length }
    },
    createNote: async (folder, title, content, aiModel) => {
      // Vault-Konvention: Zettelkasten-ID `YYYYMMDDhhmm - Titel.md` + YAML-Frontmatter.
      const now = new Date()
      const p = (n: number) => String(n).padStart(2, '0')
      const id = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}${p(now.getHours())}${p(now.getMinutes())}`
      const dateHuman = `${p(now.getDate())}.${p(now.getMonth() + 1)}.${now.getFullYear()} um ${p(now.getHours())}:${p(now.getMinutes())}`
      const safeTitle = (title || 'Workflow-Notiz').replace(/[\\/:*?"<>|]/g, '-').slice(0, 80)
      const wfName = workflow.name || 'Workflow'

      // `folder` ist untrusted (verkettete Modell-/Port-Ausgabe) — vor dem mkdir
      // validieren, sonst Arbitrary-mkdir außerhalb des Vaults.
      const folderAbs = validatePath(vaultPath, folder)
      await fs.mkdir(folderAbs, { recursive: true })
      // Bestehende Notiz NIE überschreiben — bei Kollision " (n)" anhängen.
      let rel = `${folder}/${id} - ${safeTitle}.md`
      let n = 2
      // eslint-disable-next-line no-constant-condition
      while (true) {
        try {
          await fs.access(validatePath(vaultPath, rel))
          rel = `${folder}/${id} - ${safeTitle} (${n++}).md`
        } catch {
          break
        }
      }

      const fm = [
        '---',
        'type: Note',
        `date: ${id}`,
        'status: inbox',
        'source: workflow',
        `workflow: ${JSON.stringify(wfName)}`,
        // Verweis auf das Laufprotokoll (.mindgraph/workflow-runs) — damit von der Notiz aus
        // nachvollziehbar bleibt, welcher Lauf sie angelegt hat.
        `workflow-lauf: ${runId}`,
        'tags:',
        '  - Note',
        '  - inbox',
        '  - workflow',
        'cssclasses:',
        '  - note',
        '---'
      ].join('\n')
      const body = `${fm}\n\n# ${safeTitle}\n\n> 🔁 Erstellt am ${dateHuman} per Workflow „${wfName}"\n\n${content}\n`
      // KI-Provenienz nur, wenn im Lauf tatsächlich ein Modell gearbeitet hat — ein
      // Workflow, der Text bloß durchreicht, ist kein KI-Inhalt.
      await writeFileSafe(
        path.join(vaultPath, rel),
        aiModel ? setAiProvenanceInContent(body, aiModel, todayIsoDate()) : body
      )
      return rel
    },
    appendNote: async (noteRel, text, aiModel) => {
      // `noteRel` stammt aus untrusted Quellen (note-Port / verkettete Modell-Ausgabe).
      // Erst validieren (wirft bei Traversal), DANN lesen/mkdir — sonst Info-Disclosure
      // + Arbitrary-mkdir außerhalb des Vaults, bevor writeFileSafe greift.
      const abs = validatePath(vaultPath, noteRel)
      await fs.mkdir(path.dirname(abs), { recursive: true })
      await updateMarkdownSafe(abs, current => {
        const existing = current ?? ''
        const sep = existing.length === 0 || existing.endsWith('\n') ? '' : '\n'
        const next = existing + sep + text + '\n'
        return aiModel ? setAiProvenanceInContent(next, aiModel, todayIsoDate()) : next
      })
      return noteRel
    },
    searchNotes: async (query) => searchWorkflowNotes(vaultPath, query),
    callWebhook: async (targetId, body, idempotencyKey) => {
      const { entry, url: rawUrl, secret } = await webhookStore().resolve(targetId)
      const fail = (message: string, status = 0): never => {
        throw Object.assign(new Error(message), { external: { targetId, target: entry.name, origin: entry.origin, status } })
      }
      let url: URL
      try { url = assertMcpUrlAllowed(rawUrl, entry.approvedPrivateOrigin) } catch { return fail(`Webhook „${entry.name}“: Die Adresse ist nicht mehr zulässig. Bitte das Ziel neu anlegen.`) }
      if (url.origin !== entry.origin) fail(`Webhook „${entry.name}“: Die Adresse passt nicht mehr zum Ziel.`)
      try {
        const res = await sendWebhook({
          targetName: entry.name, url, body, idempotencyKey, timeoutMs: WEBHOOK_TIMEOUT_MS,
          headers: secret ? { [secret.name]: secret.value } : {},
          fetchFn: createMcpFetch({ approvedPrivateOrigin: entry.approvedPrivateOrigin, maxBytes: WEBHOOK_MAX_RESPONSE_BYTES, connectTimeoutMs: WEBHOOK_TIMEOUT_MS + 5_000 })
        })
        return { status: res.status, body: res.body, origin: entry.origin, targetName: entry.name }
      } catch (e) {
        return fail(e instanceof Error ? e.message : String(e), e instanceof WebhookError ? e.status : 0)
      }
    },
    createTask: async (taskLine) => {
      const rel = '000 - 📥 inbox/Workflow-Aufgaben.md'
      const abs = path.join(vaultPath, rel)
      await fs.mkdir(path.dirname(abs), { recursive: true })
      await updateMarkdownSafe(abs, current => {
        const existing = current ?? '# Workflow-Aufgaben\n\n'
        const sep = existing.endsWith('\n') ? '' : '\n'
        return existing + sep + taskLine + '\n'
      })
      return rel
    }
  }
  return services
}

/**
 * Laufprotokoll (29.11.2026): jeder echte Lauf hinterlässt einen Nachweis ohne Arbeitsinhalte —
 * auch der fehlgeschlagene und der angehaltene. Scheitert das Schreiben, läuft der Lauf trotzdem
 * als das zurück, was er war; der Fehler steht dabei, damit die Oberfläche nicht „protokolliert“
 * behauptet.
 */
async function recordRun(vaultPath: string, workflow: Pick<Workflow, 'id' | 'name' | 'nodes' | 'edges'>, run: WorkflowRun, observations: StepObservation[], seedEmailId?: string, definitionHash?: string): Promise<WorkflowRun> {
  try {
    const deviceKey = await loadDeviceKey(app.getPath('userData'))
    const readNote = async (noteRel: string): Promise<string | null> => {
      try {
        // Über die abgesicherte Prüfung des Main (löst Verknüpfungen auf, nur bestätigte Vaults).
        const safe = await assertSafePath(validatePath(vaultPath, noteRel), 'workflow-run-record')
        return await fs.readFile(safe, 'utf-8')
      } catch { return null }
    }
    await writeRunRecord({ vaultPath, workflow, run, observations, seedEmailId, validatePath, deviceKey, readNote, ...(definitionHash ? { definitionHash } : {}) })
    return { ...run, recorded: true }
  } catch (e) {
    console.error('[workflow] Laufprotokoll nicht geschrieben:', e)
    return { ...run, recorded: false, recordError: e instanceof Error ? e.message : String(e) }
  }
}

/** Modelle je Schritt aus den Beobachtungen (für das Protokoll nach dem Fortsetzen, F10). */
function stepModelsOf(observations: StepObservation[]): NonNullable<PendingRun['stepModels']> {
  const out: NonNullable<PendingRun['stepModels']> = {}
  for (const o of observations) {
    if (o.model || o.modelTried || o.external) out[o.nodeId] = { ...(o.model ? { model: o.model } : {}), ...(o.modelTried ? { modelTried: o.modelTried } : {}), ...(o.external ? { external: o.external } : {}) }
  }
  return out
}

/**
 * Lauf ist an einer Freigabe angehalten: Zwischenstand ablegen; erst DANACH (bei Auslöser-Läufen)
 * die Aufgabe „Freigabe nötig“ anlegen (F14). Scheitert das Ablegen, ehrlich als fehlgeschlagen
 * führen. Gilt für den ersten Halt UND für einen weiteren Halt nach einer Freigabe (F09).
 */
async function persistPause(input: {
  vaultPath: string; workflow: Workflow; run: WorkflowRun; trigger: WorkflowRunTrigger; seed: PendingRun['seed']
  pause: { outputs: Record<string, Record<string, unknown>>; aiLastModel: string | null } | null
  observations: StepObservation[]; priorStepModels?: PendingRun['stepModels']; services: RunnerServices
}): Promise<WorkflowRun> {
  const { vaultPath, workflow, run } = input
  if (run.status !== 'waiting' || !run.waiting) return run
  try {
    await savePendingRun(vaultPath, validatePath, {
      runId: run.id, workflowId: workflow.id, workflowName: workflow.name, definitionHash: sha256Hex(definitionMaterial(workflow)),
      trigger: input.trigger, seed: input.seed, startedAt: run.startedAt, pausedAt: new Date().toISOString(),
      expiresAt: run.waiting.expiresAt ?? approvalDeadline(), waiting: run.waiting,
      outputs: input.pause?.outputs ?? {}, steps: run.steps, aiLastModel: input.pause?.aiLastModel ?? null,
      stepModels: { ...(input.priorStepModels ?? {}), ...stepModelsOf(input.observations) },
      ...(run.approvals?.length ? { approvals: run.approvals } : {})
    })
  } catch (e) {
    return { ...run, status: 'failed', finishedAt: new Date().toISOString(), waiting: undefined, error: `Freigabe konnte nicht abgelegt werden: ${e instanceof Error ? e.message : String(e)}` }
  }
  if (isEventTrigger(input.trigger)) {
    await input.services.createTask(`- [ ] Freigabe nötig: ${workflow.name?.trim() || 'Ablauf ohne Namen'} (Workflow Canvas → Verlauf)`).catch(e => console.warn('[workflow] Aufgabe „Freigabe nötig“:', e))
  }
  return run
}

/** Beobachtungen der Schritte VOR dem Halt aus dem Zwischenstand (nur Modelle, keine Eingänge). */
function priorObservations(stepModels: PendingRun['stepModels']): StepObservation[] {
  return Object.entries(stepModels ?? {}).map(([nodeId, m]) => ({ nodeId, ...m }))
}

/**
 * Modul-Freigaben aus den Vault-Einstellungen — NIE vom Renderer (F14, F18). Fehlt die Datei oder
 * ein Schlüssel, gilt das Modul als aus (wie die Vorgaben im Renderer). Gilt für Start UND Fortsetzen.
 */
async function vaultFeatures(vaultPath: string): Promise<Record<string, boolean>> {
  const out: Record<string, boolean> = {}
  try {
    const safe = await assertSafePath(validatePath(vaultPath, '.mindgraph/vault-settings.json'), 'workflow-features')
    const raw = JSON.parse(await fs.readFile(safe, 'utf-8')) as { features?: Record<string, unknown> }
    if (raw && raw.features && typeof raw.features === 'object') {
      for (const [k, v] of Object.entries(raw.features)) if (v === true) out[k] = true
    }
  } catch { /* fehlt oder unlesbar: alles aus */ }
  return out
}

ipcMain.handle('workflow-run', async (_event, payload: WorkflowRunPayload) => {
  const { workflow, vaultPath } = payload
  assertApprovedVault(vaultPath, 'workflow-run')
  // Nebenbei: verfallene und verwaiste Freigaben aufräumen (nicht nur beim Öffnen des Verlaufs, F13).
  void housekeeping(vaultPath).catch(e => console.warn('[workflow] Freigaben aufräumen:', e))
  // Kennung vorab, weil die angelegte Notiz auf ihr Laufprotokoll verweist.
  const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const services = buildServices({ workflow, vaultPath, runId, models: payload.models, features: await vaultFeatures(vaultPath), projectsFolderRel: payload.projectsFolderRel, server: await runServerNow() })
  const seed = payload.seed ?? (payload.seedEmail ? { email: payload.seedEmail } : null)
  const trigger = payload.trigger || 'manual'
  const observations: StepObservation[] = []
  let pause: { outputs: Record<string, Record<string, unknown>>; aiLastModel: string | null } | null = null
  let run = await runWorkflow(workflow, {
    mode: 'execute', trigger, seed, services, runId,
    observe: info => { observations.push(info) },
    onPause: p => { pause = p },
    approvalExpiresAt: approvalDeadline()
  })
  run = await persistPause({ vaultPath, workflow, run, trigger, seed, pause, observations, services })
  return recordRun(vaultPath, workflow, run, observations, seed?.email?.id)
})

/** Kennungen, die gerade fortgesetzt oder als verfallen protokolliert werden (je Profil EINE Instanz). */
const resuming = new Set<string>()

ipcMain.handle('workflow-pending-list', async (_event, vaultPath: string, opts?: { workflowId?: string }) => {
  try {
    assertApprovedVault(vaultPath, 'workflow-pending-list')
    await housekeeping(vaultPath)
    const list = await listPendingRuns(vaultPath, validatePath)
    const workflowId = typeof opts?.workflowId === 'string' ? opts.workflowId : undefined
    return { success: true, pending: list.filter(p => !workflowId || p.workflowId === workflowId) }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error), pending: [] }
  }
})

ipcMain.handle('workflow-pending-get', async (_event, vaultPath: string, runId: string) => {
  try {
    assertApprovedVault(vaultPath, 'workflow-pending-get')
    await housekeeping(vaultPath)
    const p = await readPendingRun(vaultPath, validatePath, runId)
    if (!p) return { success: false, error: 'Dieser Lauf wartet nicht (mehr) auf eine Freigabe.', run: null }
    // Als Lauf zum Anzeigen im Lauf-Panel — mit dem Text, der freigegeben werden soll. `recorded`
    // nur, wenn es beim Anhalten wirklich geschrieben wurde.
    const run: WorkflowRun = {
      id: p.runId, workflowId: p.workflowId, mode: 'execute', trigger: p.trigger, status: 'waiting', startedAt: p.startedAt, steps: p.steps,
      waiting: { ...p.waiting, expiresAt: p.expiresAt }, ...(p.approvals?.length ? { approvals: p.approvals, approval: p.approvals[p.approvals.length - 1] } : {})
    }
    return { success: true, run }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error), run: null }
  }
})

/** Schritte für ein abgelehntes oder verfallenes Ende: der Freigabe-Schritt gilt nicht als erledigt. */
function stepsEndedAt(p: PendingRun, decision: 'rejected' | 'expired'): WorkflowRun['steps'] {
  return p.steps.map(st => (st.nodeId === p.waiting.nodeId
    ? { ...st, status: 'skipped' as const, log: [decision === 'rejected' ? 'Abgelehnt' : 'Freigabe verfallen'] }
    : st))
}

ipcMain.handle('workflow-resume', async (_event, req: {
  vaultPath: string; runId: string; decision: 'approve' | 'reject'; editedText?: string
  models?: RunContext['models']; features?: RunContext['features']; projectsFolderRel?: string
}) => {
  const { vaultPath, runId } = req ?? ({} as typeof req)
  let claimedBeforeSteps = false
  try {
    assertApprovedVault(vaultPath, 'workflow-resume')
    if (!isValidRunId(runId)) throw new Error('Ungültige Lauf-Kennung.')
    if (req.decision !== 'approve' && req.decision !== 'reject') throw new Error('Unbekannte Entscheidung.')
    if (resuming.has(runId)) throw new Error('Diese Freigabe wird gerade schon bearbeitet.')
    resuming.add(runId)
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error) }
  }
  try {
    await housekeeping(vaultPath)
    const preview = await readPendingRun(vaultPath, validatePath, runId)
    if (!preview) return { success: false, error: 'Dieser Lauf wartet nicht (mehr) auf eine Freigabe — vielleicht schon entschieden oder verfallen.' }
    if (Date.parse(preview.expiresAt) <= Date.now()) return { success: false, error: 'Die Frist dieser Freigabe ist abgelaufen.' }
    // Die Definition kommt aus der gespeicherten Ablage, NICHT vom Renderer — und muss dieselbe sein
    // wie beim Anhalten. Sonst liefen die restlichen Schritte gegen einen anderen Ablauf.
    const file = await readWorkflowsFile(vaultPath)
    const workflow = file?.workflows.find(w => w.id === preview.workflowId)
    const decidedAt = new Date().toISOString()
    const workflowForRecord = workflow ?? { id: preview.workflowId, name: preview.workflowName, nodes: [], edges: [] }

    if (req.decision === 'approve') {
      if (!workflow) return { success: false, error: 'Der Ablauf ist nicht mehr vorhanden. Die Freigabe lässt sich nur noch ablehnen.' }
      if (sha256Hex(definitionMaterial(workflow)) !== preview.definitionHash) {
        return { success: false, error: 'Der Ablauf wurde seit dem Anhalten geändert (Bausteine, Einstellungen oder Verbindungen). Fortsetzen würde andere Schritte ausführen als geplant — bitte ablehnen und den Lauf neu starten.' }
      }
      if (typeof req.editedText === 'string' && !req.editedText.trim()) return { success: false, error: 'Der freigegebene Text ist leer.' }
    }
    // Atomar nehmen (Umbenennen): ein zweites Fortsetzen findet ihn nicht mehr; bei Absturz bleibt er
    // als „in Arbeit“ liegen und wird beim nächsten Aufräumen ehrlich protokolliert (F13).
    const pending = await claimPendingRun(vaultPath, validatePath, runId)
    if (!pending) return { success: false, error: 'Diese Freigabe wurde gerade schon entschieden.' }
    claimedBeforeSteps = true
    const prior = priorObservations(pending.stepModels)

    if (req.decision === 'reject') {
      const run: WorkflowRun = {
        id: runId, workflowId: pending.workflowId, mode: 'execute', trigger: pending.trigger, status: 'cancelled', startedAt: pending.startedAt, finishedAt: decidedAt,
        steps: stepsEndedAt(pending, 'rejected'),
        approval: { nodeId: pending.waiting.nodeId, label: pending.waiting.label, decision: 'rejected', decidedAt },
        approvals: [...(pending.approvals ?? []), { nodeId: pending.waiting.nodeId, label: pending.waiting.label, decision: 'rejected', decidedAt }]
      }
      claimedBeforeSteps = false
      const recorded = await recordRun(vaultPath, workflowForRecord, run, prior, pending.seed?.email?.id, pending.definitionHash)
      await releaseClaim(vaultPath, validatePath, runId)
      return { success: true, run: recorded }
    }

    const value = typeof req.editedText === 'string' ? req.editedText : pending.waiting.value
    const decision: 'approved' | 'edited' = value !== pending.waiting.value ? 'edited' : 'approved'
    const features = await vaultFeatures(vaultPath)
    const services = buildServices({ workflow: workflow!, vaultPath, runId, models: req.models, features, projectsFolderRel: req.projectsFolderRel, server: await runServerNow() })
    const observations: StepObservation[] = []
    let pause: { outputs: Record<string, Record<string, unknown>>; aiLastModel: string | null } | null = null
    // Ab hier können Schritte etwas geschrieben haben: bei einem Fehler NICHT zurücknehmen, sondern
    // den „in Arbeit“-Eintrag fürs ehrliche Protokollieren als unterbrochen liegen lassen.
    claimedBeforeSteps = false
    let run = await runWorkflow(workflow!, {
      mode: 'execute', trigger: pending.trigger, seed: pending.seed, services, runId,
      observe: info => { observations.push(info) },
      onPause: p => { pause = p },
      approvalExpiresAt: approvalDeadline(),
      resume: {
        outputs: pending.outputs, steps: pending.steps, startedAt: pending.startedAt, aiLastModel: pending.aiLastModel ?? null,
        priorApprovals: pending.approvals ?? [],
        approval: { nodeId: pending.waiting.nodeId, port: pending.waiting.port, value, decision }
      }
    })
    // Ein weiterer Freigabe-Baustein: erneut anhalten und ablegen (F09).
    run = await persistPause({ vaultPath, workflow: workflow!, run, trigger: pending.trigger, seed: pending.seed, pause, observations, priorStepModels: pending.stepModels, services })
    const recorded = await recordRun(vaultPath, workflow!, run, [...prior, ...observations], pending.seed?.email?.id)
    await releaseClaim(vaultPath, validatePath, runId)
    return { success: true, run: recorded }
  } catch (error) {
    // Fehler nach dem Nehmen, aber BEVOR ein Schritt lief: zurückgeben, der Lauf wartet wieder (F17).
    if (claimedBeforeSteps) await unclaimPendingRun(vaultPath, validatePath, runId).catch(() => undefined)
    return { success: false, error: error instanceof Error ? error.message : String(error) }
  } finally {
    // Fehler NACH dem ersten Schritt: der „in Arbeit“-Eintrag bleibt liegen und wird beim nächsten
    // Aufräumen als unterbrochen protokolliert — nie still verworfen.
    resuming.delete(runId)
  }
})

/**
 * Aufräumen der Freigaben: verfallene als „verfallen“ protokollieren, nach Absturz verwaiste
 * „in Arbeit“-Einträge als abgebrochen. Je Lauf über `resuming` gegen gleichzeitiges Fortsetzen
 * gesperrt (F13).
 */
async function housekeeping(vaultPath: string): Promise<void> {
  const at = new Date().toISOString()
  const asRecordWorkflow = async (p: PendingRun) => {
    const file = await readWorkflowsFile(vaultPath).catch(() => null)
    return file?.workflows.find(w => w.id === p.workflowId) ?? { id: p.workflowId, name: p.workflowName, nodes: [], edges: [] }
  }
  for (const orphan of await takeOrphanClaims(vaultPath, validatePath, resuming)) {
    // Schon zu Ende protokolliert (Absturz nur zwischen Protokoll und Aufräumen), oder ein neuer
    // Halt an einer weiteren Freigabe liegt schon ab: dann nichts überschreiben (F17).
    const existing = await readRunRecord(vaultPath, validatePath, orphan.runId).catch(() => null)
    if (existing && existing.status !== 'waiting') continue
    if (await readPendingRun(vaultPath, validatePath, orphan.runId)) continue
    await recordRun(vaultPath, await asRecordWorkflow(orphan), {
      id: orphan.runId, workflowId: orphan.workflowId, mode: 'execute', trigger: orphan.trigger, status: 'failed', startedAt: orphan.startedAt, finishedAt: at,
      steps: orphan.steps, error: 'Fortsetzen nach der Freigabe wurde unterbrochen (App beendet oder abgestürzt). Ob die Schritte danach etwas geschrieben haben, ist nicht bekannt.',
      ...(orphan.approvals?.length ? { approvals: orphan.approvals } : {})
    }, priorObservations(orphan.stepModels), orphan.seed?.email?.id, orphan.definitionHash)
  }
  const now = Date.now()
  for (const p of await listPendingRuns(vaultPath, validatePath)) {
    if (Date.parse(p.expiresAt) > now || resuming.has(p.runId)) continue
    resuming.add(p.runId)
    try {
      const full = await claimPendingRun(vaultPath, validatePath, p.runId)
      if (!full) continue
      await recordRun(vaultPath, await asRecordWorkflow(full), {
        id: full.runId, workflowId: full.workflowId, mode: 'execute', trigger: full.trigger, status: 'cancelled', startedAt: full.startedAt, finishedAt: at,
        steps: stepsEndedAt(full, 'expired'),
        approval: { nodeId: full.waiting.nodeId, label: full.waiting.label, decision: 'expired', decidedAt: at },
        approvals: [...(full.approvals ?? []), { nodeId: full.waiting.nodeId, label: full.waiting.label, decision: 'expired', decidedAt: at }]
      }, priorObservations(full.stepModels), full.seed?.email?.id, full.definitionHash)
      await releaseClaim(vaultPath, validatePath, p.runId)
    } finally {
      resuming.delete(p.runId)
    }
  }
}

// ── Webhook-Ziele verwalten (Schritt 4) ────────────────────────────────────────────────────

// Ohne eigenes Fenster kein Dialog — dann gilt er als abgelehnt (Prüfung F04, wie mcpCallConfirmer).
async function confirmDialog(event: IpcMainInvokeEvent, opts: MessageBoxOptions): Promise<boolean> {
  if (event.sender.isDestroyed()) return false
  const win = BrowserWindow.fromWebContents(event.sender)
  if (!win || win.isDestroyed()) return false
  const { response } = await dialog.showMessageBox(win, opts)
  return response === 1
}
const UNTRUSTED = { success: false, error: 'Nicht autorisierter Aufrufer' }

ipcMain.handle('webhook-targets-list', async (event) => {
  if (!isTrustedSender(event)) return { ...UNTRUSTED, targets: [] }
  try { return { success: true, targets: await webhookStore().list() } } catch (e) { return { success: false, error: e instanceof Error ? e.message : String(e), targets: [] } }
})

ipcMain.handle('webhook-target-add', async (event, input: WebhookTargetInput) => {
  if (!isTrustedSender(event)) return UNTRUSTED
  try {
    const n = normalizeWebhookInput(input)
    let approvedPrivateOrigin: string | undefined
    if (await originNeedsPrivateApproval(n.url.toString())) {
      const yes = await confirmDialog(event, {
        type: 'warning', buttons: ['Abbrechen', 'Erlauben'], defaultId: 0, cancelId: 0,
        title: 'Adresse im eigenen Netz erlauben?', message: 'Das Webhook-Ziel liegt in deinem lokalen Netz.',
        detail: `Adresse: ${n.url.origin}\n\nNur erlauben, wenn du diesen Dienst selbst betreibst oder deine IT ihn bereitstellt.`
      })
      if (!yes) return { success: false, error: 'Adresse im eigenen Netz wurde nicht freigegeben.' }
      approvedPrivateOrigin = n.url.origin
    }
    // Prüft Schema und Ziel genauso wie beim späteren Senden (https, sonst nur freigegebenes Netz).
    assertMcpUrlAllowed(n.url.toString(), approvedPrivateOrigin)
    const yes = await confirmDialog(event, {
      type: 'question', buttons: ['Abbrechen', 'Anlegen'], defaultId: 0, cancelId: 0,
      title: 'Webhook-Ziel anlegen?', message: `„${n.name}“ als Ziel für Workflow-Abläufe anlegen?`,
      detail: [
        `Adresse: ${n.url.toString()}`,
        n.secretHeaderName ? `Geheime Kopfzeile: ${n.secretHeaderName} (verschlüsselt gespeichert, nur an diese Adresse)` : 'Ohne geheime Kopfzeile.',
        '',
        'Gesendet wird nur, wenn ein Ablauf es nach einer Freigabe tut: der freigegebene Text, die Lauf-Kennung und der Ablaufname; von einer Mail nur Kennung und Absender.'
      ].join('\n')
    })
    if (!yes) return { success: false, error: 'Nicht angelegt.' }
    const t = await webhookStore().add({
      idBase: webhookTargetIdFromName(n.name), name: n.name, url: n.url.toString(), origin: n.url.origin,
      ...(n.secretHeaderName ? { secretHeaderName: n.secretHeaderName } : {}),
      ...(approvedPrivateOrigin ? { approvedPrivateOrigin } : {})
    }, n.secretValue)
    return { success: true, target: t }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : String(e) }
  }
})

ipcMain.handle('webhook-target-remove', async (event, id: string) => {
  if (!isTrustedSender(event)) return UNTRUSTED
  try {
    const t = await webhookStore().get(id)
    if (!t) return { success: false, error: 'Unbekanntes Ziel.' }
    const yes = await confirmDialog(event, {
      type: 'warning', buttons: ['Abbrechen', 'Entfernen'], defaultId: 0, cancelId: 0,
      title: 'Webhook-Ziel entfernen?', message: `„${t.name}“ entfernen?`,
      detail: 'Abläufe, die dieses Ziel nutzen, können danach nichts mehr senden, bis ein anderes Ziel gewählt ist.'
    })
    if (!yes) return { success: false, error: 'Nicht entfernt.' }
    await webhookStore().remove(id)
    return { success: true }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : String(e) }
  }
})

async function readWorkflowsFile(vaultPath: string): Promise<WorkflowFile | null> {
  try { return JSON.parse(await fs.readFile(getWorkflowsPath(vaultPath), 'utf-8')) as WorkflowFile } catch { return null }
}

// Verlauf: Kurzliste der protokollierten Läufe (neueste zuerst) und ein einzelnes Protokoll.
ipcMain.handle('workflow-runs-list', async (_event, vaultPath: string, opts?: { workflowId?: string; limit?: number }) => {
  try {
    assertApprovedVault(vaultPath, 'workflow-runs-list')
    const workflowId = typeof opts?.workflowId === 'string' ? opts.workflowId : undefined
    const limit = typeof opts?.limit === 'number' && Number.isFinite(opts.limit) ? opts.limit : undefined
    return { success: true, ...(await listRunRecords(vaultPath, validatePath, { workflowId, limit })) }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error), runs: [], oldest: null, more: false }
  }
})

ipcMain.handle('workflow-run-record', async (_event, vaultPath: string, runId: string) => {
  try {
    assertApprovedVault(vaultPath, 'workflow-run-record')
    return { success: true, record: await readRunRecord(vaultPath, validatePath, runId) }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error), record: null }
  }
})
}
