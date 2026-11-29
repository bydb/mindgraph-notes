// Workflow Canvas: IPC-Handler (workflow-load, workflow-save, workflow-run) samt der Dienste,
// die der Runner über Dependency Injection bekommt.
//
// Am 29.11.2026 unverändert aus main/index.ts herausgelöst (eine Stelle angepasst: die
// Ollama-Adresse kommt als Funktion herein, weil die Konstante in index.ts erst nach der
// Registrierung initialisiert wird). Die Handler werden erst in registerWorkflowIpc() angemeldet,
// nicht beim Import. Was der Block aus index.ts braucht (Pfadprüfung, die eine Schreibgrenze,
// Einstellungen), kommt über WorkflowIpcDeps herein — index.ts ist der Einstiegspunkt und lässt
// sich von hier aus nicht importieren.
import { app, ipcMain } from 'electron'
import * as path from 'path'
import * as fs from 'fs/promises'
import { setAiProvenanceInContent, todayIsoDate } from '../../shared/aiProvenance'
import { discoverProjects, parseStatusMarker } from '../projectStatus/discovery'
import { runWorkflow, type RunnerServices, type SeedEmail } from './runner'
import { matchEmailToProjects, gateProjectMatch } from '../../shared/projectMatch'
import { isHardLocked as isModelHardLocked, isCloudModel as isModelIsCloud } from '../../shared/modelCompatibility'
import { recordLlmRun } from '../llm/telemetry'
import { fromOllamaResponse, type OllamaTimings } from '../../shared/llmTelemetry'
import { workflowModuleGate } from '../../shared/workflow/registry'
import type { Workflow, WorkflowFile, WorkflowRunTrigger } from '../../shared/workflow/model'
import type { StepObservation } from '../../shared/workflow/runRecord'
import { writeRunRecord, listRunRecords, readRunRecord, loadDeviceKey } from './runLog'
import { ensureIndex as ragEnsureIndex, retrieve as ragRetrieve, chunksToContext as ragChunksToContext } from '../rag/retrieve'

export interface WorkflowIpcDeps {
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
const { assertApprovedVault, assertSafePath, validatePath, writeFileSafe, updateMarkdownSafe, loadUISettings } = deps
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

ipcMain.handle('workflow-run', async (_event, payload: WorkflowRunPayload) => {
  const { workflow, vaultPath } = payload
  assertApprovedVault(vaultPath, 'workflow-run')
  const models = payload.models || { selected: '', overrides: {} }
  const features = payload.features || {}
  const projectsFolderRel = payload.projectsFolderRel || '100 - ✅ Projekte'
  // Kennung vorab, weil die angelegte Notiz auf ihr Laufprotokoll verweist.
  const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  const ollamaGenerate = async (prompt: string, model: string): Promise<string> => {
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
      (override && override.trim()) || (hint && models.overrides[hint]) || models.selected,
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

  const seed = payload.seed ?? (payload.seedEmail ? { email: payload.seedEmail } : null)
  const observations: StepObservation[] = []
  const run = await runWorkflow(workflow, {
    mode: 'execute',
    trigger: payload.trigger || 'manual',
    seed,
    services,
    runId,
    observe: info => { observations.push(info) }
  })
  // Laufprotokoll (29.11.2026): jeder echte Lauf hinterlässt einen Nachweis ohne Arbeitsinhalte —
  // auch der fehlgeschlagene. Scheitert das Schreiben, läuft der Lauf trotzdem als das zurück, was
  // er war; der Fehler steht dabei, damit die Oberfläche nicht „protokolliert“ behauptet.
  try {
    const deviceKey = await loadDeviceKey(app.getPath('userData'))
    const readNote = async (noteRel: string): Promise<string | null> => {
      try {
        // Über die abgesicherte Prüfung des Main (löst Verknüpfungen auf, nur bestätigte Vaults).
        const safe = await assertSafePath(validatePath(vaultPath, noteRel), 'workflow-run-record')
        return await fs.readFile(safe, 'utf-8')
      } catch { return null }
    }
    await writeRunRecord({ vaultPath, workflow, run, observations, seedEmailId: seed?.email?.id, validatePath, deviceKey, readNote })
    return { ...run, recorded: true }
  } catch (e) {
    console.error('[workflow] Laufprotokoll nicht geschrieben:', e)
    return { ...run, recorded: false, recordError: e instanceof Error ? e.message : String(e) }
  }
})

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
