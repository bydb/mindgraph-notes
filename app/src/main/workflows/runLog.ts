// Workflow Canvas — Laufprotokoll auf der Platte (Teil A in
// docs/codex-collab/workflow-laufprotokoll-und-freigabe.md).
//
// Je Lauf eine Datei `<vault>/.mindgraph/workflow-runs/JJJJ-MM/<laufId>.json`. Geschrieben wird
// nur hier, im Main. Der Inhalt kommt aus shared/workflow/runRecord.ts und enthält keine
// Arbeitsinhalte. Geräte-lokal: sync/fileTracker.ts nimmt den Ordner vom Sync aus.
//
// Regeln aus der Prüfung (F01, F03):
// - `.mindgraph`, `workflow-runs` und die Monatsordner müssen echte Ordner sein, keine
//   Verknüpfungen — sonst würde außerhalb des Vaults geschrieben, gelesen oder gelöscht.
// - Angefasst werden nur Dateien `<gültige Laufkennung>.json`, die selbst keine Verknüpfung sind.
// - Aufräumen öffnet keine Datei: Der Beginn steht in der Kennung (`run-<ms>-…`).
// - Schreiben und Aufräumen laufen je Vault nacheinander.
import * as path from 'path'
import * as fs from 'fs/promises'
import { createHash, createHmac, randomBytes } from 'crypto'
import {
  RUN_RECORD_DIR, buildRunRecord, isValidRunId, runIdFromFileName, runRecordMonth, runRecordsToPrune,
  startedAtFromRunId, summarizeRunRecord, writtenNoteRels,
  type RunRecord, type RunRecordSummary, type StepObservation
} from '../../shared/workflow/runRecord'
import type { Workflow, WorkflowRun } from '../../shared/workflow/model'

export const sha256Hex = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex')
export const hmacHex = (key: Buffer, text: string): string => createHmac('sha256', key).update(text, 'utf8').digest('hex')

export type ValidatePath = (basePath: string, requestedPath: string) => string

const MONTH_DIR = /^\d{4}-\d{2}$/
/** Höchstens so viele Einträge liefert die Verlaufsliste. */
export const RUN_LOG_LIST_MAX = 100
/** Höchstens so viele Protokolle liest die Liste, um Treffer eines Ablaufs zu finden. */
export const RUN_LOG_SCAN_MAX = 400
/** Zwischendateien, die so alt sind, stammen aus einem abgebrochenen Schreiben. */
const STALE_TMP_MS = 60 * 60_000

// ── Geräteschlüssel für die Prüfsummen der Zwischenwerte ───────────────────────────────────

const keyCache = new Map<string, Promise<Buffer>>()

/**
 * Liest oder erzeugt den Schlüssel unter userData (nie im Vault, nie im Sync). Das laufende Laden
 * wird geteilt — zwei gleichzeitige Läufe auf einem frischen Gerät erzeugen nicht zwei Schlüssel
 * (Prüfung F08). Angelegt wird über eine Zwischendatei und `link`: die Schlüsseldatei ist nie mit
 * 0 Byte sichtbar. Eine Verknüpfung an ihrer Stelle wird nicht gelesen. Eine beschädigte Datei
 * (falsche Länge, etwa nach einem Absturz unter der alten Fassung) wird ersetzt — mit ihr wurde nie
 * ein Protokoll geschrieben.
 * Grenze: Der Schlüssel liegt unverschlüsselt im Profil (Rechte 600). Wer eine Sicherung von
 * Profil UND Vault hat, kann kurze Werte wieder durchprobieren.
 */
export function loadDeviceKey(userDataDir: string): Promise<Buffer> {
  const file = path.join(userDataDir, 'workflow-run-key')
  const cached = keyCache.get(file)
  if (cached) return cached
  const p = loadOrCreateKey(file)
  keyCache.set(file, p)
  p.catch(() => keyCache.delete(file))
  return p
}

async function readKeyFile(file: string): Promise<Buffer | null | 'bad'> {
  let st
  try { st = await fs.lstat(file) } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null; throw e }
  if (st.isSymbolicLink() || !st.isFile()) throw new Error('Laufprotokoll: Der Geräteschlüssel ist keine echte Datei.')
  const raw = await fs.readFile(file)
  return raw.length === 32 ? raw : 'bad'
}

async function loadOrCreateKey(file: string): Promise<Buffer> {
  const existing = await readKeyFile(file)
  if (existing instanceof Buffer) return existing
  await fs.mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.${randomBytes(6).toString('hex')}.tmp`
  const key = randomBytes(32)
  try {
    await fs.writeFile(tmp, key, { mode: 0o600, flag: 'wx' })
    if (existing === 'bad') {
      await fs.rename(tmp, file)
      return key
    }
    try {
      await fs.link(tmp, file)
      return key
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
      // Ein anderer Prozess war schneller: dessen vollständigen Schlüssel nehmen.
      const other = await readKeyFile(file)
      if (other instanceof Buffer) return other
      throw new Error('Laufprotokoll: Geräteschlüssel unlesbar.')
    }
  } finally {
    await fs.rm(tmp, { force: true }).catch(() => undefined)
  }
}

// ── Ordner prüfen ──────────────────────────────────────────────────────────────────────────

/** Echter Ordner (keine Verknüpfung)? `create`: fehlenden Ordner anlegen. Auch für pendingRuns.ts. */
export async function ensureRealDir(abs: string, create: boolean): Promise<boolean> {
  return realDir(abs, create)
}

async function realDir(abs: string, create: boolean): Promise<boolean> {
  try {
    const st = await fs.lstat(abs)
    if (st.isSymbolicLink() || !st.isDirectory()) throw new Error(`Laufprotokoll: „${path.basename(abs)}“ ist kein echter Ordner (Verknüpfung oder Datei) — es wird dort nichts gelesen oder geschrieben.`)
    return true
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    if (!create) return false
    await fs.mkdir(abs)
    return true
  }
}

/** Wurzel der Protokolle; prüft `.mindgraph` und `workflow-runs`. `null`, wenn (noch) keine da ist. */
async function runRoot(vaultPath: string, validatePath: ValidatePath, create: boolean): Promise<string | null> {
  const dot = validatePath(vaultPath, '.mindgraph')
  if (!(await realDir(dot, create))) return null
  const root = validatePath(vaultPath, RUN_RECORD_DIR)
  if (!(await realDir(root, create))) return null
  return root
}

async function listMonthDirs(root: string): Promise<string[]> {
  try {
    // isDirectory() eines Dirent ist für Verknüpfungen false — verknüpfte Monatsordner fallen weg.
    const entries = await fs.readdir(root, { withFileTypes: true })
    return entries.filter(e => e.isDirectory() && MONTH_DIR.test(e.name)).map(e => e.name).sort().reverse()
  } catch {
    return []
  }
}

/** Protokolldateien eines Monatsordners: nur `<Kennung>.json`, nur echte Dateien. */
async function recordFiles(dir: string): Promise<Array<{ runId: string; file: string }>> {
  let entries: Array<{ name: string; isFile: () => boolean }> = []
  try { entries = await fs.readdir(dir, { withFileTypes: true }) } catch { return [] }
  const out: Array<{ runId: string; file: string }> = []
  for (const e of entries) {
    const runId = runIdFromFileName(e.name)
    if (runId && e.isFile()) out.push({ runId, file: path.join(dir, e.name) })
  }
  return out
}

async function readRecord(file: string, expectedRunId: string): Promise<RunRecord | null> {
  try {
    const stat = await fs.lstat(file)
    if (!stat.isFile() || stat.size > 2 * 1024 * 1024) return null
    const data = JSON.parse(await fs.readFile(file, 'utf-8')) as RunRecord
    return data && typeof data === 'object' && data.runId === expectedRunId && Array.isArray(data.steps) ? data : null
  } catch {
    return null
  }
}

// ── Je Vault nacheinander ──────────────────────────────────────────────────────────────────

const queues = new Map<string, Promise<unknown>>()
function serialized<T>(vaultPath: string, fn: () => Promise<T>): Promise<T> {
  const key = path.resolve(vaultPath)
  const prev = queues.get(key) ?? Promise.resolve()
  const next = prev.catch(() => undefined).then(fn)
  queues.set(key, next.catch(() => undefined))
  return next
}

// ── Schreiben ──────────────────────────────────────────────────────────────────────────────

/**
 * Schreibt das Protokoll eines abgeschlossenen Laufs und räumt nach den Aufbewahrungsgrenzen auf.
 * Wirft bei einem Schreibfehler — der Aufrufer meldet das am Lauf, statt es zu verschlucken.
 * `readNote`: liest eine geschriebene Notiz über die abgesicherte Pfadprüfung des Main (löst
 * Verknüpfungen auf); `null`, wenn nicht lesbar.
 */
export async function writeRunRecord(input: {
  vaultPath: string
  workflow: Pick<Workflow, 'id' | 'name' | 'nodes' | 'edges'>
  run: WorkflowRun
  observations: StepObservation[]
  seedEmailId?: string
  validatePath: ValidatePath
  deviceKey: Buffer
  readNote: (noteRel: string) => Promise<string | null>
  now?: number
  definitionHash?: string
}): Promise<RunRecord> {
  const { vaultPath, run, validatePath } = input
  if (!isValidRunId(run.id)) throw new Error('Laufprotokoll: ungültige Lauf-Kennung.')

  // Stand der geschriebenen Notizen nach dem Lauf (für die offene Prüfsumme, nicht als Inhalt).
  const noteContents: Record<string, string> = {}
  for (const rel of writtenNoteRels(run)) {
    const text = await input.readNote(rel).catch(() => null)
    if (typeof text === 'string') noteContents[rel] = text
  }
  const record = buildRunRecord({
    workflow: input.workflow, run, observations: input.observations, seedEmailId: input.seedEmailId,
    noteContents, sha256: sha256Hex, hmac: t => hmacHex(input.deviceKey, t),
    ...(input.definitionHash ? { definitionHash: input.definitionHash } : {})
  })

  return serialized(vaultPath, async () => {
    const root = (await runRoot(vaultPath, validatePath, true))!
    const monthAbs = validatePath(vaultPath, `${RUN_RECORD_DIR}/${runRecordMonth(run.startedAt)}`)
    await realDir(monthAbs, true)
    const abs = path.join(monthAbs, `${run.id}.json`)
    if (path.dirname(abs) !== monthAbs || !abs.startsWith(root + path.sep)) throw new Error('Laufprotokoll: Pfad außerhalb der Ablage.')
    const tmp = `${abs}.${randomBytes(4).toString('hex')}.tmp`
    try {
      await fs.writeFile(tmp, JSON.stringify(record, null, 2), { encoding: 'utf-8', flag: 'wx' })
      await fs.rename(tmp, abs)
    } catch (e) {
      await fs.rm(tmp, { force: true }).catch(() => undefined)
      throw e
    }
    await pruneUnlocked(vaultPath, validatePath, input.now ?? Date.now()).catch(e => console.warn('[workflow] Laufprotokoll aufräumen:', e))
    return record
  })
}

// ── Aufräumen ──────────────────────────────────────────────────────────────────────────────

async function pruneUnlocked(vaultPath: string, validatePath: ValidatePath, now: number): Promise<number> {
  const root = await runRoot(vaultPath, validatePath, false)
  if (!root) return 0
  const entries: Array<{ file: string; startedAt: string }> = []
  const months = await listMonthDirs(root)
  for (const month of months) {
    const dir = path.join(root, month)
    for (const { runId, file } of await recordFiles(dir)) entries.push({ file, startedAt: startedAtFromRunId(runId, month) })
    // Reste eines abgebrochenen Schreibens (nur eigene Zwischendateien, nur echte Dateien).
    try {
      for (const e of await fs.readdir(dir, { withFileTypes: true })) {
        if (!e.isFile() || !/^run-[A-Za-z0-9-]{3,80}\.json\.[0-9a-f]{8}\.tmp$/.test(e.name)) continue
        const f = path.join(dir, e.name)
        const st = await fs.lstat(f).catch(() => null)
        if (st && now - st.mtimeMs > STALE_TMP_MS) await fs.rm(f, { force: true }).catch(() => undefined)
      }
    } catch { /* Ordner verschwunden */ }
  }
  const remove = runRecordsToPrune(entries, now)
  for (const file of remove) await fs.rm(file, { force: true }).catch(() => undefined)
  // Leer gewordene Monatsordner entfernen — sonst stimmt „aufbewahrt seit“ nicht mehr (F04).
  for (const month of months) await fs.rmdir(path.join(root, month)).catch(() => undefined)
  return remove.length
}

/** Entfernt Protokolle jenseits der Aufbewahrungsgrenzen. Gibt die Zahl entfernter Dateien zurück. */
export function pruneRunRecords(vaultPath: string, validatePath: ValidatePath, now: number): Promise<number> {
  return serialized(vaultPath, () => pruneUnlocked(vaultPath, validatePath, now))
}

// ── Lesen ──────────────────────────────────────────────────────────────────────────────────

/** Alle Protokolldateien, neueste zuerst — nur aus Ordner- und Dateinamen, ohne zu öffnen. */
async function allRecordFiles(root: string): Promise<Array<{ runId: string; file: string; startedAt: string }>> {
  const out: Array<{ runId: string; file: string; startedAt: string }> = []
  for (const month of await listMonthDirs(root)) {
    for (const r of await recordFiles(path.join(root, month))) out.push({ ...r, startedAt: startedAtFromRunId(r.runId, month) })
  }
  return out.sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.runId.localeCompare(a.runId))
}

/**
 * Die jüngsten Läufe, neueste zuerst; optional nur für einen Ablauf. Liest höchstens
 * `RUN_LOG_SCAN_MAX` Dateien; reicht das nicht, steht `more: true` da. `oldest` ist der Beginn des
 * ältesten aufbewahrten Protokolls im Vault (aller Abläufe), aus dem Dateinamen.
 */
export async function listRunRecords(
  vaultPath: string, validatePath: ValidatePath, opts: { workflowId?: string; limit?: number } = {}
): Promise<{ runs: RunRecordSummary[]; oldest: string | null; more: boolean }> {
  const raw = Number(opts.limit)
  const limit = Number.isFinite(raw) ? Math.min(RUN_LOG_LIST_MAX, Math.max(1, Math.floor(raw))) : 30
  const root = await runRoot(vaultPath, validatePath, false)
  if (!root) return { runs: [], oldest: null, more: false }
  const files = await allRecordFiles(root)
  const runs: RunRecordSummary[] = []
  let more = false
  let read = 0
  for (const f of files) {
    if (runs.length >= limit || read >= RUN_LOG_SCAN_MAX) { more = true; break }
    read++
    const rec = await readRecord(f.file, f.runId)
    if (rec && (!opts.workflowId || rec.workflowId === opts.workflowId)) runs.push(summarizeRunRecord(rec))
  }
  const oldest = files.length ? files[files.length - 1].startedAt : null
  return { runs, oldest, more }
}

/** Ein Protokoll nach Kennung. Die Kennung wird geprüft; gesucht wird nur in den Monatsordnern. */
export async function readRunRecord(vaultPath: string, validatePath: ValidatePath, runId: string): Promise<RunRecord | null> {
  if (!isValidRunId(runId)) return null
  const root = await runRoot(vaultPath, validatePath, false)
  if (!root) return null
  for (const month of await listMonthDirs(root)) {
    const match = (await recordFiles(path.join(root, month))).find(r => r.runId === runId)
    if (match) return readRecord(match.file, runId)
  }
  return null
}
