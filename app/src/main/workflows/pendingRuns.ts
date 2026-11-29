// Workflow Canvas — Zwischenstand angehaltener Läufe (Teil B in
// docs/codex-collab/workflow-laufprotokoll-und-freigabe.md).
//
// Ein Lauf, der an einem Freigabe-Baustein anhält, legt hier ab, was zum Fortsetzen nötig ist:
// Ausgänge der erledigten Schritte, Auslöser-Daten, den vorzulegenden Text. Das SIND
// Arbeitsinhalte — deshalb nur lokal (`.mindgraph/workflow-runs/wartend/`, vom Sync ausgenommen),
// Rechte 600, und gelöscht nach Freigabe, Ablehnung oder Verfall. Im Laufprotokoll bleiben nur
// Prüfsummen, Zeiten und die Entscheidung.
//
// Dieselben Regeln wie das Laufprotokoll: echte Ordner, keine Verknüpfungen, nur Dateien mit
// gültiger Lauf-Kennung.
import * as path from 'path'
import * as fs from 'fs/promises'
import { randomBytes } from 'crypto'
import { RUN_RECORD_DIR, isValidRunId, runIdFromFileName } from '../../shared/workflow/runRecord'
import type { WorkflowApprovalDecision, WorkflowRunStep, WorkflowRunTrigger, WorkflowSeed, WorkflowWaiting } from '../../shared/workflow/model'
import { ensureRealDir, type ValidatePath } from './runLog'
import type { WebhookCallRecord } from '../../shared/workflow/runRecord'

/** Frist einer Freigabe (Plan: 14 Tage), danach verfällt der Lauf. */
export const APPROVAL_DAYS = 14
export const PENDING_DIR = `${RUN_RECORD_DIR}/wartend`
const PENDING_SCHEMA = 1
const MAX_PENDING_BYTES = 8 * 1024 * 1024

export function approvalDeadline(now = Date.now()): string {
  return new Date(now + APPROVAL_DAYS * 86_400_000).toISOString()
}

export interface PendingRun {
  schemaVersion?: number
  runId: string
  workflowId: string
  workflowName: string
  /** Prüfsumme der Definition beim Anhalten — Fortsetzen nur bei unveränderter Definition. */
  definitionHash: string
  trigger: WorkflowRunTrigger
  seed: WorkflowSeed | null
  startedAt: string
  pausedAt: string
  expiresAt: string
  waiting: WorkflowWaiting
  outputs: Record<string, Record<string, unknown>>
  steps: WorkflowRunStep[]
  /** Zuletzt arbeitendes Modell vor dem Anhalten — für die KI-Kennzeichnung danach (F10). */
  aiLastModel?: string | null
  /** Modelle je erledigtem Schritt — damit das endgültige Protokoll sie noch nennt (F10). */
  stepModels?: Record<string, { model?: string; modelTried?: string; external?: WebhookCallRecord }>
  /** Schon entschiedene frühere Freigaben dieses Laufs (F09). */
  approvals?: WorkflowApprovalDecision[]
  /** Wurde das Protokoll beim Anhalten geschrieben? */
  recorded?: boolean
}

/** Für Listen: ohne Arbeitsinhalt. */
export interface PendingRunSummary {
  runId: string
  workflowId: string
  workflowName: string
  trigger: WorkflowRunTrigger
  label: string
  pausedAt: string
  expiresAt: string
}

async function pendingDir(vaultPath: string, validatePath: ValidatePath, create: boolean): Promise<string | null> {
  for (const rel of ['.mindgraph', RUN_RECORD_DIR, PENDING_DIR]) {
    if (!(await ensureRealDir(validatePath(vaultPath, rel), create))) return null
  }
  return validatePath(vaultPath, PENDING_DIR)
}

function isPendingRun(v: unknown, runId: string): v is PendingRun {
  const p = v as PendingRun
  return !!p && typeof p === 'object' && p.runId === runId && typeof p.workflowId === 'string'
    && typeof p.definitionHash === 'string' && typeof p.expiresAt === 'string' && !!p.waiting
    && typeof p.waiting.value === 'string' && (p.waiting.port === 'text' || p.waiting.port === 'draft')
    && Array.isArray(p.steps) && !!p.outputs && typeof p.outputs === 'object'
}

export async function savePendingRun(vaultPath: string, validatePath: ValidatePath, pending: PendingRun): Promise<void> {
  if (!isValidRunId(pending.runId)) throw new Error('Ungültige Lauf-Kennung.')
  const dir = (await pendingDir(vaultPath, validatePath, true))!
  const file = path.join(dir, `${pending.runId}.json`)
  const tmp = `${file}.${randomBytes(4).toString('hex')}.tmp`
  try {
    await fs.writeFile(tmp, JSON.stringify({ ...pending, schemaVersion: PENDING_SCHEMA }), { encoding: 'utf-8', flag: 'wx', mode: 0o600 })
    await fs.rename(tmp, file)
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => undefined)
    throw e
  }
}

export async function readPendingRun(vaultPath: string, validatePath: ValidatePath, runId: string): Promise<PendingRun | null> {
  if (!isValidRunId(runId)) return null
  const dir = await pendingDir(vaultPath, validatePath, false)
  if (!dir) return null
  const file = path.join(dir, `${runId}.json`)
  try {
    const st = await fs.lstat(file)
    if (!st.isFile() || st.size > MAX_PENDING_BYTES) return null
    const data = JSON.parse(await fs.readFile(file, 'utf-8')) as unknown
    return isPendingRun(data, runId) ? data : null
  } catch {
    return null
  }
}

export async function deletePendingRun(vaultPath: string, validatePath: ValidatePath, runId: string): Promise<void> {
  if (!isValidRunId(runId)) return
  const dir = await pendingDir(vaultPath, validatePath, false)
  if (!dir) return
  const file = path.join(dir, `${runId}.json`)
  const st = await fs.lstat(file).catch(() => null)
  if (st && st.isFile()) await fs.rm(file, { force: true })
}

/** Wartende Läufe, älteste zuerst — ohne den vorzulegenden Text. */
export async function listPendingRuns(vaultPath: string, validatePath: ValidatePath): Promise<PendingRunSummary[]> {
  const dir = await pendingDir(vaultPath, validatePath, false)
  if (!dir) return []
  let entries: Array<{ name: string; isFile: () => boolean }> = []
  try { entries = await fs.readdir(dir, { withFileTypes: true }) } catch { return [] }
  const out: PendingRunSummary[] = []
  for (const e of entries) {
    const runId = runIdFromFileName(e.name)
    if (!runId || !e.isFile()) continue
    const p = await readPendingRun(vaultPath, validatePath, runId)
    if (p) out.push({ runId, workflowId: p.workflowId, workflowName: p.workflowName, trigger: p.trigger, label: p.waiting.label, pausedAt: p.pausedAt, expiresAt: p.expiresAt })
  }
  return out.sort((a, b) => a.pausedAt.localeCompare(b.pausedAt))
}

// ── In Arbeit: Fortsetzen ohne Verlust bei Absturz (Prüfung F13) ──────────────────────────

const CLAIM_SUFFIX = '.in-arbeit'
const STALE_TMP_MS = 60 * 60_000

/**
 * Nimmt einen wartenden Lauf zum Fortsetzen: benennt die Datei atomar in `<id>.json.in-arbeit` um.
 * Gelingt das nicht, hat ein anderer Aufruf ihn schon genommen (oder er existiert nicht) → `null`.
 * Der Zwischenstand bleibt erhalten, bis das Ergebnis protokolliert ist (`releaseClaim`).
 */
export async function claimPendingRun(vaultPath: string, validatePath: ValidatePath, runId: string): Promise<PendingRun | null> {
  const p = await readPendingRun(vaultPath, validatePath, runId)
  if (!p) return null
  const dir = (await pendingDir(vaultPath, validatePath, false))!
  try {
    await fs.rename(path.join(dir, `${runId}.json`), path.join(dir, `${runId}.json${CLAIM_SUFFIX}`))
    return p
  } catch {
    return null
  }
}

/** Entfernt einen genommenen Zwischenstand, nachdem das Ergebnis protokolliert ist. */
export async function releaseClaim(vaultPath: string, validatePath: ValidatePath, runId: string): Promise<void> {
  if (!isValidRunId(runId)) return
  const dir = await pendingDir(vaultPath, validatePath, false)
  if (!dir) return
  const file = path.join(dir, `${runId}.json${CLAIM_SUFFIX}`)
  const st = await fs.lstat(file).catch(() => null)
  if (st && st.isFile()) await fs.rm(file, { force: true })
}

/**
 * Genommene Zwischenstände, die kein laufendes Fortsetzen mehr haben — nach einem Absturz oder
 * Beenden mitten im Fortsetzen. `active`: Kennungen, die dieser Prozess gerade fortsetzt (es gibt
 * je Profil nur eine Instanz). Gibt sie zum Protokollieren zurück und räumt sie weg; räumt dabei
 * auch alte eigene Zwischendateien (`.tmp`) auf.
 */
export async function takeOrphanClaims(vaultPath: string, validatePath: ValidatePath, active: ReadonlySet<string>, now = Date.now()): Promise<PendingRun[]> {
  const dir = await pendingDir(vaultPath, validatePath, false)
  if (!dir) return []
  let entries: Array<{ name: string; isFile: () => boolean }> = []
  try { entries = await fs.readdir(dir, { withFileTypes: true }) } catch { return [] }
  const orphans: PendingRun[] = []
  for (const e of entries) {
    if (!e.isFile()) continue
    const f = path.join(dir, e.name)
    if (/^run-[A-Za-z0-9-]{3,80}\.json\.[0-9a-f]{8}\.tmp$/.test(e.name)) {
      const st = await fs.lstat(f).catch(() => null)
      if (st && now - st.mtimeMs > STALE_TMP_MS) await fs.rm(f, { force: true }).catch(() => undefined)
      continue
    }
    if (!e.name.endsWith(`.json${CLAIM_SUFFIX}`)) continue
    const runId = e.name.slice(0, -(`.json${CLAIM_SUFFIX}`).length)
    if (!isValidRunId(runId) || active.has(runId)) continue
    try {
      const st = await fs.lstat(f)
      if (st.isFile() && st.size <= MAX_PENDING_BYTES) {
        const data = JSON.parse(await fs.readFile(f, 'utf-8')) as unknown
        if (isPendingRun(data, runId)) orphans.push(data)
      }
    } catch { /* unlesbar — trotzdem entfernen */ }
    await fs.rm(f, { force: true }).catch(() => undefined)
  }
  return orphans
}

/** Macht ein Nehmen rückgängig (Fehler, BEVOR ein Schritt lief): der Lauf wartet wieder. */
export async function unclaimPendingRun(vaultPath: string, validatePath: ValidatePath, runId: string): Promise<void> {
  if (!isValidRunId(runId)) return
  const dir = await pendingDir(vaultPath, validatePath, false)
  if (!dir) return
  const from = path.join(dir, `${runId}.json${CLAIM_SUFFIX}`)
  const st = await fs.lstat(from).catch(() => null)
  if (st && st.isFile()) await fs.rename(from, path.join(dir, `${runId}.json`))
}

