/**
 * Vault-RAG-Manager: Zustand pro aktivem Vault — Opt-in-Konfiguration, laufender
 * Job, Watcher-Warteschlange, geladener Container für Abfragen. `index.ts` bindet
 * nur IPC und Watcher-Fanout an (Vault-Chat-Plan Rev. 3, Entscheidungen 1, 8).
 *
 * Konfiguration liegt als `vaultRag` in `<vault>/.mindgraph/vault-settings.json`
 * (Vault-Eigenschaft, Main-seitig gelesen und per Read-Modify-Write geschrieben);
 * Build-Fortschritt und Staging liegen in userData (gerätelokal).
 */

import * as fs from 'fs/promises'
import { INDEX_POLICY_VERSION, isDerivedAiNote } from '../../shared/rag/indexPolicy'
import { diffIndexAgainstVault, diffSize, type ScannedHash } from '../../shared/rag/reconcile'
import { RAG_INDEX_VERSION } from '../../shared/rag/types'
import * as path from 'path'
import { readVaultSettings, updateVaultSettings } from '../vaultSettingsFile'
import { randomBytes } from 'crypto'
import type { VaultRagSettings } from '../../shared/types'
import { RAG_VAULT_FORMAT_VERSION, excludeKeyFor, isIndexable, normalizeRelPath, type VaultIndexContainer, type VaultQueryFilters } from '../../shared/rag/vaultIndex'
import { VaultIndexJob, estimateVault, scanVaultFiles, type VaultBuildProgress } from './vaultIndexer'
import { queryVaultIndex, type VaultQueryResult } from './vaultRetrieve'
import { listVaultIndexFiles, loadVaultIndexFile, vaultRagDir, cleanupVaultIndexTemps, readCanonicalFile } from './vaultStore'
import { ollamaForegroundCount, waitForOllamaIdle } from './ollamaActivity'
import { describeLocalModelError, resolveLocalModel } from './localModel'

type AssertSafePath = (p: string, op: string) => Promise<string>

export interface VaultRagStatus {
  vaultPath: string
  config: VaultRagSettings
  embedModel: string
  index: {
    exists: boolean
    file: string | null
    chunkCount: number
    fileCount: number
    generation: number
    createdAt: number | null
    model: string | null
    digest: string | null
    bytes: number
    /** Ausschlussliste weicht vom Index ab → Voll-Rebuild nötig. */
    excludeMismatch: boolean
    policyOutdated: boolean
  }
  build: VaultBuildProgress | null
  pendingChanges: number
  /** Letzter abgeschlossener Abgleich (Öffnen/Sync) — erst nach Ende gesetzt, nie beim Start. */
  lastReconcile: ReconcileOutcome | null
}

export type ReconcileReason = 'open' | 'sync'
export interface ReconcileOutcome {
  reason: ReconcileReason
  at: number
  status: 'unchanged' | 'started' | 'needs-rebuild' | 'no-index' | 'skipped' | 'error'
  changed?: number
  filesScanned?: number
  bytesRead?: number
  durationMs?: number
  error?: string
}

export interface VaultRagManagerDeps {
  userDataPath: string
  assertSafePath: AssertSafePath
  /** Aktuelles Embedding-Modell aus den UI-Einstellungen (Main-seitig gelesen). */
  getEmbedModel: () => Promise<string>
  /** Modul „Notizen befragen (RAG)" — Main-seitig aus ui-settings.json (Codex F33). */
  isModuleEnabled: () => Promise<boolean>
  onProgress: (p: VaultBuildProgress & { vaultPath: string }) => void
  now?: () => number
  /** Entprellung der Watcher-Warteschlange (Tests verkürzen sie). */
  queueDebounceMs?: number
  /** Obergrenze: spätestens danach wird geflusht, auch wenn weiter Ereignisse kommen. */
  queueMaxWaitMs?: number
}

const DEFAULT_CONFIG: VaultRagSettings = { enabled: false, excludeFolders: [] }
const QUEUE_DEBOUNCE_MS = 30_000
const QUEUE_MAX_WAIT_MS = 5 * 60_000
const MAX_PENDING_PATHS = 2000

function normalizeConfig(raw: unknown): VaultRagSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CONFIG }
  const r = raw as Partial<VaultRagSettings>
  return {
    enabled: r.enabled === true,
    excludeFolders: Array.isArray(r.excludeFolders) ? r.excludeFolders.filter((x): x is string => typeof x === 'string') : []
  }
}

export class VaultRagManager {
  private vaultPath: string | null = null
  private job: VaultIndexJob | null = null
  private jobPromise: Promise<void> | null = null
  private lastProgress: VaultBuildProgress | null = null
  private loaded: { file: string; mtime: number; container: VaultIndexContainer } | null = null
  private pendingChanged = new Set<string>()
  private queueTimer: ReturnType<typeof setTimeout> | null = null
  /** Wann das erste noch unverarbeitete Ereignis kam — Obergrenze gegen Verhungern. */
  private firstPendingAt: number | null = null
  /** Zuletzt gelesene Konfiguration des aktiven Vaults — für den Watcher-Fanout (synchron). */
  private configCache: VaultRagSettings | null = null
  /** Startphase eines Jobs (zwischen Prüfung und Zuweisung) — verhindert Doppelstart. */
  private starting = false
  /** Zuletzt bekanntes Modul-Flag; Watcher-Fanout entscheidet synchron. */
  private moduleOn = true
  /** Generation des Manager-Lebenszyklus: Vault-Wechsel, Abschalten und Shutdown zählen hoch;
   *  ein Start, der über einen Wartepunkt hinweg eine alte Generation trägt, wird verworfen (Codex F30). */
  private generation = 0
  private reconcileTimer: ReturnType<typeof setTimeout> | null = null
  private reconcileRunning = false
  private lastReconcile: ReconcileOutcome | null = null
  /** Identität der laufenden Änderungsmenge: wechselt NUR bei Vault-Wechsel, Opt-out, Modul-Aus
   *  und Shutdown — nicht beim Nutzer-Abbruch, der die Änderungen behalten muss (Codex F32). */
  private changeEpoch = 0
  /** Änderungsmenge des laufenden inkrementellen Jobs — bis zum Commit behalten (Codex F32). */
  private inFlightChanged: Set<string> | null = null
  private retryCount = 0
  /** Nutzer hat abgebrochen: keine automatische Wiederaufnahme aus der Warteschlange. */
  private cancelRequested = false
  /** Alle Schreibweisen des aktiven Vaults (resolve + realpath) — Symlink-sicherer Vergleich. */
  private vaultAliases = new Set<string>()
  private readonly now: () => number
  private readonly queueDebounceMs: number
  private readonly queueMaxWaitMs: number

  constructor(private readonly deps: VaultRagManagerDeps) {
    this.now = deps.now ?? Date.now
    this.queueDebounceMs = deps.queueDebounceMs ?? QUEUE_DEBOUNCE_MS
    this.queueMaxWaitMs = deps.queueMaxWaitMs ?? QUEUE_MAX_WAIT_MS
  }

  // ─── Vault-Lebenszyklus ─────────────────────────────────────────────────────

  /** Synchron: bekannte Schreibweisen des aktiven Vaults. */
  private sameVault(vaultPath: string): boolean {
    return this.vaultPath !== null && this.vaultAliases.has(path.resolve(vaultPath))
  }

  /** Asynchron: löst Symlinks auf und merkt sich die Schreibweise, damit ein Klick aus dem
   *  Renderer (gespeicherter Pfad) den Job des Watchers (Realpath) nicht abbricht. */
  private async isSameVault(vaultPath: string): Promise<boolean> {
    if (this.sameVault(vaultPath)) return true
    if (this.vaultPath === null) return false
    try {
      const real = await fs.realpath(vaultPath)
      if (this.vaultAliases.has(real)) {
        this.vaultAliases.add(path.resolve(vaultPath))
        return true
      }
    } catch {
      /* nicht auflösbar → anderer Vault */
    }
    return false
  }

  async setVault(vaultPath: string | null): Promise<void> {
    if (vaultPath === null ? this.vaultPath === null : await this.isSameVault(vaultPath)) return
    await this.shutdown()
    this.vaultAliases.clear()
    this.configCache = null
    this.vaultPath = vaultPath ? path.resolve(vaultPath) : null
    if (vaultPath) {
      this.vaultAliases.add(path.resolve(vaultPath))
      try {
        this.vaultAliases.add(await fs.realpath(vaultPath))
      } catch {
        /* Vault existiert (noch) nicht */
      }
      // Konfiguration und Modul-Flag eifrig laden: der Watcher-Fanout entscheidet synchron.
      await this.getConfig(vaultPath)
      await this.moduleEnabled()
      const dir = await this.safeRagDir(vaultPath, 'vault-rag-cleanup')
      if (dir) await cleanupVaultIndexTemps(dir, this.deps.assertSafePath).catch(() => undefined)
    }
  }

  async shutdown(): Promise<void> {
    this.generation++
    if (this.reconcileTimer) {
      clearTimeout(this.reconcileTimer)
      this.reconcileTimer = null
    }
    this.changeEpoch++
    if (this.queueTimer) {
      clearTimeout(this.queueTimer)
      this.queueTimer = null
    }
    this.pendingChanged.clear()
    this.firstPendingAt = null
    if (this.job) {
      this.job.cancel()
      await this.jobPromise?.catch(() => undefined)
    }
    this.job = null
    this.jobPromise = null
    this.loaded = null
    this.lastProgress = null
  }

  // ─── Konfiguration (vault-settings.json, Main-seitig) ───────────────────────

  // Jeder Dateizugriff läuft durch assertSafePath (Codex F34): ein Symlink auf
  // `.mindgraph/rag` oder `vault-settings.json` darf nicht nach außen führen. Nur die
  // geprüften (kanonischen) Pfade werden weiterverwendet.
  private async safeSettingsFile(vaultPath: string, op: string): Promise<string> {
    const mindgraphDir = await this.deps.assertSafePath(path.join(vaultPath, '.mindgraph'), op)
    return this.deps.assertSafePath(path.join(mindgraphDir, 'vault-settings.json'), op)
  }

  private async safeRagDir(vaultPath: string, op: string): Promise<string | null> {
    try {
      return await this.deps.assertSafePath(vaultRagDir(vaultPath), op)
    } catch {
      return null // Ordner fehlt oder zeigt nach außen → wie „kein Index"
    }
  }

  /** Modul-Flag von außen (save-ui-settings): aus → Job stoppen, Warteschlange leeren. */
  async setModuleEnabled(on: boolean): Promise<void> {
    this.moduleOn = on
    if (!on) {
      this.generation++
      this.changeEpoch++
      this.pendingChanged.clear()
      this.firstPendingAt = null
      if (this.vaultPath) await this.cancel(this.vaultPath)
    }
  }

  private async moduleEnabled(): Promise<boolean> {
    this.moduleOn = await this.deps.isModuleEnabled().catch(() => false)
    return this.moduleOn
  }

  async getConfig(vaultPath: string): Promise<VaultRagSettings> {
    let config: VaultRagSettings
    try {
      await this.safeSettingsFile(vaultPath, 'vault-rag-config-read')
      const raw = await readVaultSettings(vaultPath)
      config = normalizeConfig(raw?.vaultRag)
    } catch {
      config = { ...DEFAULT_CONFIG }
    }
    if (this.sameVault(vaultPath)) this.configCache = config
    return config
  }

  async setConfig(vaultPath: string, patch: Partial<VaultRagSettings>): Promise<VaultRagSettings> {
    // Freigabe- und Symlink-Prüfung wie bisher (Codex F34), geschrieben wird über die
    // gemeinsame Stelle: nur das eigene Feld, nacheinander, atomar. Eine unlesbare Datei wird
    // nicht mehr durch eine fast leere ersetzt, sondern der Aufruf scheitert (F12).
    const mindgraphDir = await this.deps.assertSafePath(path.join(vaultPath, '.mindgraph'), 'vault-rag-config-write')
    await this.deps.assertSafePath(path.join(mindgraphDir, 'vault-settings.json'), 'vault-rag-config-write')
    let merged: VaultRagSettings = { ...DEFAULT_CONFIG }
    await updateVaultSettings(vaultPath, (current) => {
      merged = normalizeConfig({ ...normalizeConfig(current.vaultRag), ...patch })
      if (patch.excludeFolders) merged.excludeFolders = patch.excludeFolders.map((f) => normalizeRelPath(f)).filter(Boolean)
      return {
        ...current,
        schemaVersion: current.schemaVersion ?? 1,
        features: current.features ?? {},
        vaultRag: merged
      }
    })
    if (this.sameVault(vaultPath)) this.configCache = merged
    if (!merged.enabled) {
      // Abschalten stoppt den Job und invalidiert vorbereitete Starts (F30).
      if (this.sameVault(vaultPath)) { this.generation++; this.changeEpoch++ }
      await this.cancel(vaultPath)
      this.pendingChanged.clear()
      this.firstPendingAt = null
    }
    return merged
  }

  // ─── Status ─────────────────────────────────────────────────────────────────

  async getStatus(vaultPath: string): Promise<VaultRagStatus> {
    const config = await this.getConfig(vaultPath)
    const embedModel = await this.deps.getEmbedModel()
    const index: VaultRagStatus['index'] = {
      exists: false, file: null, chunkCount: 0, fileCount: 0, generation: 0, createdAt: null, model: null, digest: null, bytes: 0, excludeMismatch: false, policyOutdated: false
    }
    const dir = await this.safeRagDir(vaultPath, 'vault-rag-status')
    const files = dir ? await listVaultIndexFiles(dir, this.deps.assertSafePath) : []
    if (files.length > 0) {
      // Der jüngste Container ist der gültige (nach einem Commit werden ältere entfernt).
      const newest = files.sort((a, b) => b.mtime - a.mtime)[0]
      const container = await this.loadContainer(newest.file)
      if (container) {
        index.exists = true
        index.file = newest.file
        index.chunkCount = container.meta.chunks.length
        index.fileCount = Object.keys(container.meta.files).length
        index.generation = container.generation
        index.createdAt = container.meta.createdAt
        index.model = container.meta.identity.model
        index.digest = container.meta.identity.digest
        index.bytes = newest.bytes
        index.excludeMismatch = container.meta.identity.excludeKey !== excludeKeyFor(config.excludeFolders)
        // Nach einem App-Update mit neuen Indexregeln: sichtbar machen, dass der Index veraltet ist
        // (die Abfrage filtert bereits, aber der Index enthält noch nicht mehr erlaubte Dateien).
        index.policyOutdated = (container.meta.identity.policyVersion ?? 1) !== INDEX_POLICY_VERSION
      }
    }
    return {
      vaultPath,
      config,
      embedModel,
      index,
      build: this.job && this.sameVault(vaultPath) ? this.job.snapshot : this.lastProgress,
      pendingChanges: this.pendingChanged.size,
      lastReconcile: this.sameVault(vaultPath) ? this.lastReconcile : null
    }
  }

  async estimate(vaultPath: string): Promise<{ files: number; bytes: number; chunksApprox: number }> {
    const config = await this.getConfig(vaultPath)
    return estimateVault(vaultPath, config.excludeFolders, this.deps.assertSafePath)
  }

  private async loadContainer(file: string): Promise<VaultIndexContainer | null> {
    try {
      const st = await fs.stat(file)
      if (this.loaded && this.loaded.file === file && this.loaded.mtime === st.mtimeMs) return this.loaded.container
      const container = await loadVaultIndexFile(file)
      if (container) this.loaded = { file, mtime: st.mtimeMs, container }
      return container
    } catch {
      return null
    }
  }

  // ─── Build ──────────────────────────────────────────────────────────────────

  async startBuild(vaultPath: string, mode: 'full' | 'incremental' = 'full', changed?: Set<string>, rescanAll = false): Promise<{ ok: boolean; jobId?: string; error?: string }> {
    if (!(await this.isSameVault(vaultPath))) await this.setVault(vaultPath)
    // Starttoken VOR allen weiteren Wartepunkten (Codex F30): Vault-Wechsel, Opt-out,
    // Modul-Aus und Abbruch zählen die Generation hoch und machen diesen Start ungültig.
    const gen = this.generation
    const stale = (): { ok: false; error: string } => ({ ok: false, error: 'Vault gewechselt oder abgeschaltet — Start verworfen' })
    if (!(await this.moduleEnabled())) return { ok: false, error: 'Modul „Notizen befragen (RAG)" ist ausgeschaltet' }
    if (gen !== this.generation) return stale()
    // Sperre über die GESAMTE Startphase: zwischen der Prüfung „läuft schon?" und der
    // Zuweisung liegen Wartepunkte — zwei schnelle Klicks starteten sonst zwei Jobs.
    if (this.job || this.starting) {
      return { ok: false, error: 'Es läuft bereits ein Index-Aufbau', jobId: this.job?.snapshot.jobId }
    }
    this.starting = true
    try {
      return await this.startBuildLocked(vaultPath, mode, changed, rescanAll, gen)
    } finally {
      this.starting = false
    }
  }

  private async startBuildLocked(vaultPath: string, mode: 'full' | 'incremental', changed: Set<string> | undefined, rescanAll: boolean, gen: number): Promise<{ ok: boolean; jobId?: string; error?: string }> {
    const stale = (): { ok: false; error: string } => ({ ok: false, error: 'Vault gewechselt oder abgeschaltet — Start verworfen' })
    const config = await this.getConfig(vaultPath)
    if (gen !== this.generation) return stale()
    if (!config.enabled) return { ok: false, error: 'Vault-Index ist für diesen Vault nicht eingeschaltet' }

    let embedModel: string
    try {
      embedModel = await this.deps.getEmbedModel()
    } catch (err) {
      return { ok: false, error: describeLocalModelError(err) }
    }
    // Nur für die GUI-Abnahme (F30/F38): die Startphase künstlich verlängern, damit ein
    // Vault-Wechsel von Hand genau in dieses Fenster fällt. Ohne Umgebungsvariable wirkungslos.
    const startDelay = Number(process.env.MINDGRAPH_VAULT_RAG_START_DELAY_MS ?? 0)
    if (startDelay > 0) await new Promise((resolve) => setTimeout(resolve, startDelay))
    if (gen !== this.generation || this.job || !this.sameVault(vaultPath)) return stale()
    const jobId = `build-${randomBytes(6).toString('hex')}`
    const existing = this.loaded?.container ?? null
    const job = new VaultIndexJob({
      jobId,
      vaultPath,
      userDataPath: this.deps.userDataPath,
      embedModel,
      excludeFolders: config.excludeFolders,
      mode,
      changed,
      rescanAll,
      existing,
      assertSafePath: this.deps.assertSafePath,
      onProgress: (p) => {
        this.lastProgress = p
        this.deps.onProgress({ ...p, vaultPath })
      },
      now: this.now
    })
    this.job = job
    this.cancelRequested = false
    this.inFlightChanged = mode === 'incremental' ? (rescanAll ? new Set(['*']) : changed ? new Set(changed) : null) : null
    const jobGen = this.generation
    const jobEpoch = this.changeEpoch
    this.jobPromise = job
      .run()
      .then(async (result) => {
        if (result.status === 'done' && result.file) {
          this.retryCount = 0
          this.inFlightChanged = null
          // Alten Snapshot freigeben und den frischen Container aus der Datei laden
          // (Validierung inklusive) — spart die Vollkopie im Job-Ergebnis.
          this.loaded = null
          const t0 = this.now()
          const loaded = await this.loadContainer(result.file)
          console.info(`[VaultRAG] Lauf ${jobId} fertig nach ${Math.round(result.durationMs / 1000)} s (${mode}); Index geladen in ${Math.round(this.now() - t0)} ms, ${loaded?.meta.chunks.length ?? 0} Chunks`)
        } else if (this.inFlightChanged && jobEpoch === this.changeEpoch) {
          // Fehler oder NUTZER-Abbruch im selben Vault: die Änderungsmenge zurücklegen, sonst
          // gilt die geänderte Datei beim nächsten inkrementellen Lauf als unverändert (Codex
          // F32). Der Abbruch zählt nur die Start-Generation hoch, nicht die Epoche der
          // Änderungsmenge; erst Vault-Wechsel/Opt-out/Modul-Aus verwerfen sie.
          for (const rel of this.inFlightChanged) this.pendingChanged.add(rel)
          if (this.firstPendingAt === null) this.firstPendingAt = this.now()
          this.inFlightChanged = null
          if (result.status === 'error') this.retryCount++
        } else {
          this.inFlightChanged = null
        }
      })
      .catch((err) => {
        console.error('[VaultRAG] Job-Fehler:', err)
      })
      .finally(() => {
        if (this.job === job) {
          this.job = null
          this.jobPromise = null
        }
        // Gesammelte Änderungen nachziehen — aber nicht nach einem Nutzer-Abbruch und nicht
        // für eine abgelaufene Generation; nach Fehlern mit begrenztem Backoff.
        if (this.pendingChanged.size > 0 && !this.cancelRequested && jobGen === this.generation) {
          const backoff = Math.min(this.queueMaxWaitMs, this.queueDebounceMs * 2 ** Math.min(this.retryCount, 4))
          this.scheduleFlush(this.retryCount > 0 ? backoff : 0)
        }
      })
    return { ok: true, jobId }
  }

  pause(vaultPath: string): boolean {
    if (!this.job || !this.sameVault(vaultPath)) return false
    this.job.pause()
    return true
  }

  resume(vaultPath: string): boolean {
    if (!this.job || !this.sameVault(vaultPath)) return false
    this.job.resume()
    return true
  }

  async cancel(vaultPath: string): Promise<boolean> {
    if (!this.sameVault(vaultPath)) return false
    // Abbruch invalidiert auch einen noch nicht zugewiesenen Start (F30).
    this.generation++
    if (!this.job) return false
    this.cancelRequested = true
    // Auch einen bereits geplanten Flush stoppen: „Abbrechen" darf nicht Sekunden später
    // aus der Warteschlange neu starten. Ein NEUES Dateiereignis plant wieder (F32).
    if (this.queueTimer) {
      clearTimeout(this.queueTimer)
      this.queueTimer = null
    }
    this.job.cancel()
    await this.jobPromise?.catch(() => undefined)
    return true
  }

  // ─── Watcher-Warteschlange ──────────────────────────────────────────────────

  /** Fanout des bestehenden Datei-Watchers; gesammelt und 30 s entprellt (F16). */
  noteFileEvent(vaultRoot: string, eventName: string, absPath: string): void {
    if (!this.vaultPath || !this.sameVault(vaultRoot)) return
    if (eventName !== 'add' && eventName !== 'change' && eventName !== 'unlink') return
    // Ohne (bekanntes) Opt-in und ohne Modul keine Warteschlange — sonst sammelt sich hier still ein Backlog.
    if (!this.moduleOn || !this.configCache?.enabled) return
    const rel = normalizeRelPath(path.relative(vaultRoot, absPath))
    if (!rel || rel.startsWith('..')) return
    // Gelöschte Dateien gehen auch durch: der inkrementelle Lauf scannt frisch und
    // lässt sie weg. Nicht indexierbare Pfade interessieren nur, wenn sie im Index waren.
    const exclude = this.configCache?.excludeFolders ?? []
    if (!isIndexable(rel, exclude) && !this.loaded?.container.meta.files[rel]) return
    // Mengenobergrenze (F32): ab MAX_PENDING_PATHS verdichten wir auf einen Rescan-Marker —
    // der nächste Lauf hasht jede Datei, statt eine unbegrenzte Pfadmenge zu halten.
    if (this.pendingChanged.has('*') || this.pendingChanged.size >= MAX_PENDING_PATHS) {
      this.pendingChanged.clear()
      this.pendingChanged.add('*')
    } else {
      this.pendingChanged.add(rel)
    }
    if (this.firstPendingAt === null) this.firstPendingAt = this.now()
    this.scheduleFlush(this.queueDebounceMs)
  }

  /**
   * Entprellt, aber mit Obergrenze: Wer eine Stunde durchgehend schreibt, setzt sonst
   * den Timer jedes Mal zurück und bekommt nie eine Aktualisierung.
   */
  private scheduleFlush(delayMs: number): void {
    if (this.queueTimer) clearTimeout(this.queueTimer)
    let delay = delayMs
    if (this.firstPendingAt !== null) {
      const untilMax = this.firstPendingAt + this.queueMaxWaitMs - this.now()
      delay = Math.max(0, Math.min(delayMs, untilMax))
    }
    this.queueTimer = setTimeout(() => {
      this.queueTimer = null
      void this.flushQueue()
    }, delay)
  }

  private async flushQueue(): Promise<void> {
    const vaultPath = this.vaultPath
    if (!vaultPath || this.pendingChanged.size === 0) return
    if (this.job) return // wird nach Jobende erneut geplant
    const config = await this.getConfig(vaultPath)
    if (!config.enabled) {
      this.pendingChanged.clear()
      return
    }
    if (!(await this.moduleEnabled())) {
      this.pendingChanged.clear()
      this.firstPendingAt = null
      return
    }
    // Der Watcher aktualisiert NUR einen bereits autorisierten Bestand (Codex F33): Ohne
    // vorhandenen Index gibt es keinen Erstaufbau aus der Warteschlange — den startet
    // ausschließlich der Klick „Vault-Index erstellen".
    const dir = await this.safeRagDir(vaultPath, 'vault-rag-flush')
    const hasIndex = dir ? (await listVaultIndexFiles(dir, this.deps.assertSafePath)).length > 0 : false
    if (!hasIndex) {
      this.pendingChanged.clear()
      this.firstPendingAt = null
      return
    }
    const changed = new Set(this.pendingChanged)
    this.pendingChanged.clear()
    this.firstPendingAt = null
    const rescanAll = changed.has('*')
    const res = await this.startBuild(vaultPath, 'incremental', rescanAll ? undefined : changed, rescanAll)
    if (!res.ok) {
      // Zurücklegen, damit nichts verloren geht (z.B. Ollama gerade nicht erreichbar).
      for (const rel of changed) this.pendingChanged.add(rel)
      if (this.firstPendingAt === null) this.firstPendingAt = this.now()
      this.scheduleFlush(this.queueDebounceMs * 2)
    }
  }

  // ─── Abgleich nach Öffnen und Sync (Paket 4, Codex F09–F12) ──────────────────

  /**
   * Plant EINEN Abgleich für genau diesen Vault. Mehrere Anlässe (Öffnen, Sync) fassen sich
   * zusammen; ein Vault-Wechsel verwirft den Plan (Generation). Kein stündlicher Takt: die
   * Anlässe sind Öffnen und erfolgreicher Sync, der Watcher deckt die laufende Sitzung ab.
   */
  scheduleReconcile(vaultPath: string, reason: ReconcileReason, delayMs: number): void {
    if (!this.vaultPath || !this.sameVault(vaultPath)) return
    if (this.reconcileTimer) clearTimeout(this.reconcileTimer)
    const gen = this.generation
    this.reconcileTimer = setTimeout(() => {
      this.reconcileTimer = null
      if (gen !== this.generation) return
      void this.reconcile(vaultPath, reason).catch((err) => console.warn('[VaultRAG] Abgleich fehlgeschlagen:', err))
    }, delayMs)
  }

  /**
   * Abgleich ohne Modell und ohne Neuschreiben: Prüfsummen aller indexierbaren Dateien gegen
   * den Bestand. Nur wenn sich etwas geändert hat, startet ein inkrementeller Lauf für GENAU
   * diese Dateien. Passt der Bestand nicht zum aktuellen Embedding-Modell, wird nichts gebaut
   * („Neuaufbau erforderlich“) — nie ein stiller Vollaufbau (F09).
   */
  async reconcile(vaultPath: string, reason: ReconcileReason): Promise<ReconcileOutcome> {
    const started = this.now()
    const done = (o: Omit<ReconcileOutcome, 'reason' | 'at' | 'durationMs'>): ReconcileOutcome => {
      const outcome: ReconcileOutcome = { reason, at: this.now(), durationMs: this.now() - started, ...o }
      if (this.sameVault(vaultPath)) this.lastReconcile = outcome
      console.info(`[VaultRAG] Abgleich (${reason}): ${outcome.status}` +
        (outcome.filesScanned !== undefined ? `, ${outcome.filesScanned} Dateien, ${Math.round((outcome.bytesRead ?? 0) / 1024)} KB gelesen` : '') +
        (outcome.changed !== undefined ? `, ${outcome.changed} geändert` : '') +
        `, ${outcome.durationMs} ms, RSS ${Math.round(process.memoryUsage().rss / 1048576)} MB`)
      return outcome
    }
    if (this.reconcileRunning || this.job || !this.sameVault(vaultPath)) return done({ status: 'skipped' })
    if (!(await this.moduleEnabled())) return done({ status: 'skipped' })
    const config = await this.getConfig(vaultPath)
    if (!config.enabled) return done({ status: 'skipped' })
    const gen = this.generation
    this.reconcileRunning = true
    try {
      const dir = await this.safeRagDir(vaultPath, 'vault-rag-reconcile')
      const files = dir ? await listVaultIndexFiles(dir, this.deps.assertSafePath) : []
      if (files.length === 0) return done({ status: 'no-index' })
      const newest = files.sort((a, b) => b.mtime - a.mtime)[0]
      const container = await this.loadContainer(newest.file)
      if (!container) return done({ status: 'needs-rebuild', error: 'Index unlesbar' })
      // Passt der Bestand zum aktuellen Embedding-Modell? Nur /api/tags, kein Laden des Modells.
      let model: { name: string; digest: string }
      try {
        model = await resolveLocalModel(await this.deps.getEmbedModel(), { fresh: true })
      } catch (err) {
        return done({ status: 'skipped', error: describeLocalModelError(err) })
      }
      const id = container.meta.identity
      if (id.model !== model.name || id.digest !== model.digest || id.formatVersion !== RAG_VAULT_FORMAT_VERSION || id.chunkingVersion !== RAG_INDEX_VERSION) {
        return done({ status: 'needs-rebuild' })
      }
      // Scannen und hashen — gedrosselt: wartet, solange ein Vordergrund-Lauf das lokale Modell
      // braucht, und gibt nach jeder Datei den Event-Loop frei.
      const scanned = await scanVaultFiles(vaultPath, config.excludeFolders, this.deps.assertSafePath)
      const hashes: ScannedHash[] = []
      let bytesRead = 0
      for (const f of scanned) {
        if (gen !== this.generation || !this.sameVault(vaultPath)) return done({ status: 'skipped' })
        if (ollamaForegroundCount() > 0) await waitForOllamaIdle()
        try {
          const file = await readCanonicalFile(f.abs)
          bytesRead += file.size
          hashes.push({ rel: f.rel, sourceHash: file.sourceHash, derived: isDerivedAiNote(file.canonical) })
        } catch {
          hashes.push({ rel: f.rel, sourceHash: null, derived: false })
        }
        await new Promise<void>((r) => setImmediate(r))
      }
      const diff = diffIndexAgainstVault(container.meta.files, hashes)
      const changed = diffSize(diff)
      if (changed === 0) return done({ status: 'unchanged', changed: 0, filesScanned: scanned.length, bytesRead })
      const set = new Set<string>([...diff.added, ...diff.modified, ...diff.removed])
      if (gen !== this.generation) return done({ status: 'skipped' })
      if (this.job) {
        // Ein Watcher-Lauf ist schneller gestartet: die Änderungen in dessen Warteschlange
        // legen, statt sie zu verlieren oder als Fehler zu melden.
        for (const rel of set) this.pendingChanged.add(rel)
        if (this.firstPendingAt === null) this.firstPendingAt = this.now()
        return done({ status: 'started', changed, filesScanned: scanned.length, bytesRead })
      }
      const res = await this.startBuild(vaultPath, 'incremental', set)
      if (!res.ok && this.job) {
        for (const rel of set) this.pendingChanged.add(rel)
        if (this.firstPendingAt === null) this.firstPendingAt = this.now()
        return done({ status: 'started', changed, filesScanned: scanned.length, bytesRead })
      }
      return done({ status: res.ok ? 'started' : 'error', error: res.ok ? undefined : res.error, changed, filesScanned: scanned.length, bytesRead })
    } catch (err) {
      return done({ status: 'error', error: err instanceof Error ? err.message : String(err) })
    } finally {
      this.reconcileRunning = false
    }
  }

  // ─── Abfrage ────────────────────────────────────────────────────────────────

  /**
   * Günstige Vorprüfung für den Notiz-Agenten (Werkzeug `vault_search`): Modul an, Opt-in für
   * diesen Vault, mindestens eine Indexdatei, Embedding-Modell nachweislich lokal. Lädt den
   * Container NICHT (Speicher/I/O, Codex F03) — Identitätsabweichungen meldet erst die
   * Abfrage, als klarer Fehler mit Ausweichhinweis.
   */
  async isQueryable(vaultPath: string): Promise<boolean> {
    if (!(await this.moduleEnabled())) return false
    const config = await this.getConfig(vaultPath)
    if (!config.enabled) return false
    const dir = await this.safeRagDir(vaultPath, 'vault-rag-queryable')
    const files = dir ? await listVaultIndexFiles(dir, this.deps.assertSafePath).catch(() => []) : []
    if (files.length === 0) return false
    try {
      await resolveLocalModel(await this.deps.getEmbedModel())
      return true
    } catch {
      return false
    }
  }

  /**
   * Ist der vorhandene Index nach älteren Regeln gebaut? Dann stimmen seine Notizdaten nicht
   * mit den heutigen überein, und Fragen mit Zeitbezug werten keinen Zeitraum aus. Ohne Index
   * `false` — die Abfrage meldet das Fehlen selbst.
   */
  async policyOutdated(vaultPath: string): Promise<boolean> {
    const dir = await this.safeRagDir(vaultPath, 'vault-rag-policy')
    const files = dir ? await listVaultIndexFiles(dir, this.deps.assertSafePath).catch(() => []) : []
    if (files.length === 0) return false
    const container = await this.loadContainer(files.sort((a, b) => b.mtime - a.mtime)[0].file)
    return container ? (container.meta.identity.policyVersion ?? 1) !== INDEX_POLICY_VERSION : false
  }

  /**
   * Notizen des Index, deren EIGENES Datum im Zeitraum liegt (Frontmatter oder Dateiname, nie die
   * mtime) — für die Übersicht bei Fragen ohne Thema. Ohne Index eine leere Liste.
   */
  async datedFiles(vaultPath: string, range: { from: number; to: number }): Promise<{ path: string; at: number }[]> {
    const dir = await this.safeRagDir(vaultPath, 'vault-rag-dated')
    const files = dir ? await listVaultIndexFiles(dir, this.deps.assertSafePath).catch(() => []) : []
    if (files.length === 0) return []
    const container = await this.loadContainer(files.sort((a, b) => b.mtime - a.mtime)[0].file)
    if (!container) return []
    const out: { path: string; at: number }[] = []
    for (const [path, f] of Object.entries(container.meta.files)) {
      if (f.dateSource !== 'mtime' && f.dateValue !== null && f.dateValue >= range.from && f.dateValue <= range.to) out.push({ path, at: f.dateValue })
    }
    return out
  }

  async query(
    vaultPath: string,
    query: string,
    filters: VaultQueryFilters | undefined,
    opts: { topK?: number; minScore?: number; perFileCap?: number; signal?: AbortSignal } = {}
  ): Promise<VaultQueryResult & { excludeMismatch: boolean }> {
    if (!(await this.moduleEnabled())) throw new Error('Modul „Notizen befragen (RAG)" ist ausgeschaltet')
    const config = await this.getConfig(vaultPath)
    if (!config.enabled) throw new Error('Vault-Index ist für diesen Vault nicht eingeschaltet')
    const dir = await this.safeRagDir(vaultPath, 'vault-rag-query')
    const files = dir ? await listVaultIndexFiles(dir, this.deps.assertSafePath) : []
    if (files.length === 0) throw new Error('Kein Vault-Index vorhanden — bitte zuerst „Vault-Index erstellen"')
    const newest = files.sort((a, b) => b.mtime - a.mtime)[0]
    const container = await this.loadContainer(newest.file)
    if (!container) throw new Error('Vault-Index unlesbar — bitte neu aufbauen')
    const embedModel = await this.deps.getEmbedModel()
    // Die AKTUELLE Ausschlussliste gilt sofort als Vorfilter; ein neu ausgeschlossener
    // Ordner erscheint nicht bis zum Neuaufbau weiter als Quelle. Neu freigegebene
    // Ordner kommen erst mit dem Neuaufbau in den Index — `excludeMismatch` sagt das.
    const result = await queryVaultIndex(
      container,
      vaultPath,
      { query, embedModel, filters, excludeFolders: config.excludeFolders, ...opts },
      this.deps.assertSafePath
    )
    const excludeMismatch = container.meta.identity.excludeKey !== excludeKeyFor(config.excludeFolders)
    if (result.staleFiles.length > 0 && (await this.isSameVault(vaultPath))) {
      for (const rel of result.staleFiles) this.pendingChanged.add(rel)
      if (this.firstPendingAt === null) this.firstPendingAt = this.now()
      this.scheduleFlush(this.queueDebounceMs)
    }
    return { ...result, excludeMismatch }
  }
}
