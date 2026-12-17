// Geführte PolyStrata-Einrichtung (Stufe 1): Rechner auslesen, PolyStrata laden, Setup starten.
//
// Die Entscheidungen (was passt, was fehlt, welche Angaben) stehen pur und getestet in
// shared/polystrataSetup.ts. Hier nur, was den Rechner anfasst.
//
// SICHERHEIT:
// - Kein Pfad, keine Adresse und kein Argument kommt aus dem Renderer. Ordner, Download-Adresse
//   und Setup-Angaben sind fest bzw. werden hier aus der eigenen Messung berechnet.
// - Geladen wird ein fest benannter PolyStrata-Stand (POLYSTRATA_TAG), nie „der neueste“.
//   PolyStratas eigenes Setup prüft danach die Modelldateien gegen seine SHA-256-Liste.
// - Das Setup läuft in einem SICHTBAREN Fenster: der Nutzer sieht, was installiert wird, und
//   beendet den Server, indem er das Fenster schließt. Stilles Installieren ist Stufe 2.
//
// Handler werden erst in registerPolystrataIpc() angemeldet, nicht beim Import.
import { ipcMain, net, type BrowserWindow, type IpcMainInvokeEvent } from 'electron'
import { execFile, spawn } from 'child_process'
import { releaseOllamaModels } from '../llm/ollamaRelease'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import {
  assessPolystrata, installedPolystrataTag, parseNvidiaSmiGpus, parsePolystrataMarker, plannedModelInstalled,
  polystrataCommandLine, polystrataSetupArgs,
  POLYSTRATA_DEFAULT_PORT, POLYSTRATA_TAG, POLYSTRATA_ZIP_URL,
  type PolystrataActionResult, type PolystrataFacts, type PolystrataMarker, type PolystrataModelPlan,
  type PolystrataProbeResult, type PolystrataProgress
} from '../../shared/polystrataSetup'
import {
  combinePolystrataStatus, healthFromResponse, needsSmiFallback, parsePolystrataStatus, safePort,
  type PolystrataLiveStatus
} from '../../shared/polystrataStatus'
import { nvidiaSmiMemory } from '../../shared/memoryPicture'

export interface PolystrataIpcDeps {
  isTrustedSender: (event: IpcMainInvokeEvent) => boolean
  getMainWindow: () => BrowserWindow | null
  loadUISettings: () => Promise<{ ollama?: unknown }>
}

// Im Benutzerordner, nicht unter AppData: Die Modelldateien (12 GB und mehr) legt PolyStrata
// als `PolyStrata-data` NEBEN seinen Programmordner — der Nutzer soll sie finden und löschen können.
const baseDir = (): string => path.join(os.homedir(), 'PolyStrata')
const programDir = (): string => path.join(baseDir(), 'app')
const startScript = (): string => path.join(programDir(), 'START-HERE.bat')
// Neben dem Programmordner, nicht darin: er überlebt das Ersetzen des Ordners und sagt, was davor lag.
const markerFile = (): string => path.join(baseDir(), 'mindgraph-setup.json')

async function readMarker(): Promise<PolystrataMarker | null> {
  try {
    return parsePolystrataMarker(await fs.promises.readFile(markerFile(), 'utf8'))
  } catch {
    return null
  }
}

async function writeMarker(tag: string, plan: PolystrataModelPlan): Promise<void> {
  const marker: PolystrataMarker = { tag, family: plan.family, size: plan.size }
  await fs.promises.writeFile(markerFile(), JSON.stringify(marker, null, 2), 'utf8')
}

const SMI_ARGS = ['--query-gpu=name,memory.total,driver_version', '--format=csv,noheader,nounits']

function run(file: string, args: string[], timeoutMs: number): Promise<string | null> {
  return new Promise(resolve => {
    execFile(file, args, { timeout: timeoutMs, windowsHide: true }, (err, stdout) => resolve(err ? null : String(stdout)))
  })
}

async function readGpus(): Promise<PolystrataFacts['gpus']> {
  for (const file of smiCandidates()) {
    const gpus = parseNvidiaSmiGpus(await run(file, SMI_ARGS, 5000))
    if (gpus) return gpus
  }
  return null
}

/** Dieselben Fundorte wie im Speicherbild (noteAgent/memoryPicture.ts): ältere Treiber legen nvidia-smi nicht in den Suchpfad. */
function smiCandidates(): string[] {
  return process.platform === 'win32'
    ? ['nvidia-smi.exe',
       path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'nvidia-smi.exe'),
       path.join(process.env.ProgramFiles || 'C:\\Program Files', 'NVIDIA Corporation', 'NVSMI', 'nvidia-smi.exe')]
    : ['nvidia-smi', '/usr/bin/nvidia-smi']
}

/** Ersatzwert, wenn PolyStrata keinen Grafikspeicher meldet. Mehrere Karten: Summe (Karte nennt das). */
async function readSmiMemory(): Promise<{ usedBytes: number; totalBytes: number; gpus: number } | null> {
  if (process.platform !== 'win32' && process.platform !== 'linux') return null
  for (const file of smiCandidates()) {
    const out = await run(file, ['--query-gpu=memory.total,memory.used', '--format=csv,noheader,nounits'], 5000)
    const mem = out ? nvidiaSmiMemory(out) : null
    if (mem) return mem
  }
  return null
}

const STATUS_MAX_BYTES = 64 * 1024

type LocalResponse = { reached: false } | { reached: true; ok: boolean; json: unknown }

/** Antwort höchstens bis `max` Bytes lesen; darüber abbrechen, statt alles in den Speicher zu holen (agy G01). */
async function readCapped(res: Response, max: number): Promise<string | null> {
  if (!res.body) return ''
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) { await reader.cancel().catch(() => {}); return null }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/**
 * GET 127.0.0.1:<port><pfad>. `reached: false` nur ohne Verbindung (oder Zeitüberschreitung) —
 * jede HTTP-Antwort zählt als erreicht, damit ein fremder Dienst nicht als „läuft nicht“ erscheint.
 * Weiterleitungen werden nicht verfolgt (agy G01).
 */
async function getLocal(port: number, pathname: '/health' | '/v1/status'): Promise<LocalResponse> {
  let res: Response
  try {
    res = await fetch(`http://127.0.0.1:${port}${pathname}`, { redirect: 'manual', signal: AbortSignal.timeout(2500) })
  } catch {
    return { reached: false }
  }
  if (!res.ok) {
    await res.body?.cancel().catch(() => {})
    return { reached: true, ok: false, json: null }
  }
  try {
    const text = await readCapped(res, STATUS_MAX_BYTES)
    return { reached: true, ok: true, json: text === null ? null : JSON.parse(text) }
  } catch {
    return { reached: true, ok: true, json: null }
  }
}

/**
 * Laufzustand für die Karten Kontextfenster und Speicherbild (docs/codex-collab/polystrata-agent-karten.md).
 * Erst /health (ohne Schlüssel, prüft `service === "strata"`), dann /v1/status. NIE /status.
 */
async function readLiveStatus(port: number): Promise<PolystrataLiveStatus> {
  const health = healthFromResponse(await getLocal(port, '/health'))
  let status = null
  if (health?.isStrata && !health.apiKey) {
    const res = await getLocal(port, '/v1/status')
    status = res.reached && res.ok ? parsePolystrataStatus(res.json) : null
  }
  const smi = needsSmiFallback(health, status) ? await readSmiMemory() : null
  // Unter Linux zählt os.freemem() den Dateicache als belegt (agy F09) — dort keinen Ersatz.
  const osRam = process.platform === 'win32' && health?.isStrata
    ? { usedBytes: os.totalmem() - os.freemem(), totalBytes: os.totalmem() }
    : null
  return combinePolystrataStatus({ port, health, status, smi, osRam })
}

/** Freier Platz dort, wo der Installationsordner liegt bzw. liegen wird. */
async function freeDiskBytes(): Promise<number | null> {
  for (const dir of [baseDir(), os.homedir()]) {
    try {
      const s = await fs.promises.statfs(dir)
      return Number(s.bavail) * Number(s.bsize)
    } catch { /* Ordner gibt es noch nicht → nächsthöheren versuchen */ }
  }
  return null
}

async function readFacts(): Promise<PolystrataFacts> {
  const [gpus, disk] = await Promise.all([readGpus(), freeDiskBytes()])
  return { platform: process.platform, gpus, ramBytes: os.totalmem(), freeDiskBytes: disk }
}

async function readServer(): Promise<PolystrataProbeResult['server']> {
  try {
    const res = await fetch(`http://127.0.0.1:${POLYSTRATA_DEFAULT_PORT}/v1/models`, { signal: AbortSignal.timeout(3000) })
    if (!res.ok) return { reachable: false, models: [] }
    const json = await res.json() as { data?: Array<{ id?: unknown }> }
    const models = (json.data ?? []).map(m => m.id).filter((id): id is string => typeof id === 'string' && id.length > 0)
    return { reachable: true, models }
  } catch {
    return { reachable: false, models: [] }
  }
}

let installing = false

function sendProgress(deps: PolystrataIpcDeps, progress: PolystrataProgress): void {
  const win = deps.getMainWindow()
  if (win && !win.isDestroyed()) win.webContents.send('polystrata-install-progress', progress)
}

async function downloadZip(deps: PolystrataIpcDeps, target: string): Promise<void> {
  const res = await net.fetch(POLYSTRATA_ZIP_URL)
  if (!res.ok || !res.body) throw new Error(`Download fehlgeschlagen (${res.status}). Internetverbindung, Proxy oder Virenschutz prüfen.`)
  const total = Number(res.headers.get('content-length')) || undefined
  const out = fs.createWriteStream(target)
  const reader = res.body.getReader()
  let received = 0
  let lastSent = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      received += value.byteLength
      if (!out.write(value)) await new Promise<void>(resolve => out.once('drain', () => resolve()))
      if (Date.now() - lastSent > 400) {
        lastSent = Date.now()
        sendProgress(deps, { phase: 'download', receivedBytes: received, totalBytes: total })
      }
    }
  } finally {
    await new Promise<void>(resolve => out.end(() => resolve()))
  }
}

/** Entpackt das Archiv und legt seinen einzigen Hauptordner (`PolyStrata-<tag>`) als `app` ab. */
async function unpack(zipPath: string): Promise<void> {
  const tmp = path.join(baseDir(), 'unpack-tmp')
  await fs.promises.rm(tmp, { recursive: true, force: true })
  const AdmZip = (await import('adm-zip')).default
  const zip = new AdmZip(zipPath)
  await new Promise<void>((resolve, reject) => {
    zip.extractAllToAsync(tmp, true, false, err => (err ? reject(err) : resolve()))
  })
  const entries = (await fs.promises.readdir(tmp, { withFileTypes: true })).filter(e => e.isDirectory())
  if (entries.length !== 1) throw new Error('Das geladene Archiv hat nicht den erwarteten Aufbau.')
  const root = path.join(tmp, entries[0].name)
  if (!fs.existsSync(path.join(root, 'START-HERE.bat')) || !fs.existsSync(path.join(root, 'terminal', 'setup.py'))) {
    throw new Error('Im geladenen Archiv fehlt START-HERE.bat oder terminal/setup.py.')
  }
  await fs.promises.rm(programDir(), { recursive: true, force: true })
  await fs.promises.rename(root, programDir())
  await fs.promises.rm(tmp, { recursive: true, force: true })
}

/**
 * START-HERE.bat in einem eigenen, sichtbaren Konsolenfenster. `detached` gibt dem Kind unter
 * Windows ein eigenes Fenster und lässt es weiterlaufen, wenn MindGraph beendet wird — der
 * Modellserver gehört dem Nutzer, nicht der App. `/k` hält das Fenster nach einem Fehler offen.
 */
function launchWindow(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('cmd.exe', ['/k', 'START-HERE.bat', ...args], {
      cwd: programDir(), detached: true, stdio: 'ignore', windowsHide: false
    })
    child.once('error', reject)
    child.once('spawn', () => { child.unref(); resolve() })
  })
}

/**
 * Nur auf ausdrücklichen Klick (`byUser`), nie beim Mitstarten der App: vor dem Start die in
 * Ollama geladenen Modelle freigeben; das eingestellte Suchmodell bleibt.
 */
async function releaseBeforeStart(deps: PolystrataIpcDeps, byUser: unknown): Promise<void> {
  if (byUser !== true) return
  const embedding = await deps.loadUISettings().then(s => (s.ollama as { projectRagEmbeddingModel?: unknown } | undefined)?.projectRagEmbeddingModel).catch(() => undefined)
  await releaseOllamaModels(typeof embedding === 'string' ? [embedding] : [], 'PolyStrata').catch(() => [])
}

const notWindows = (): PolystrataActionResult => ({ ok: false, error: 'Die geführte Einrichtung gibt es nur unter Windows.' })
const message = (err: unknown): string => (err instanceof Error ? err.message : String(err))

export function registerPolystrataIpc(deps: PolystrataIpcDeps): void {
  ipcMain.handle('polystrata-probe', async (event): Promise<PolystrataProbeResult | null> => {
    if (!deps.isTrustedSender(event)) return null
    const [facts, server, marker] = await Promise.all([readFacts(), readServer(), readMarker()])
    const assessment = assessPolystrata(facts)
    const installed = fs.existsSync(startScript())
    return {
      facts,
      assessment,
      installDir: baseDir(),
      installed,
      modelInstalled: plannedModelInstalled(installed, marker, assessment.plan),
      command: assessment.plan ? polystrataCommandLine(assessment.plan) : null,
      tag: POLYSTRATA_TAG,
      port: POLYSTRATA_DEFAULT_PORT,
      server
    }
  })

  // Laden (falls noch nicht da) und Setup starten. Die Angaben rechnet der Main selbst aus der
  // eigenen Messung — der Renderer löst nur aus.
  ipcMain.handle('polystrata-install', async (event, byUser?: unknown): Promise<PolystrataActionResult> => {
    if (!deps.isTrustedSender(event)) return { ok: false, error: 'Nicht autorisierter Aufrufer' }
    if (process.platform !== 'win32') return notWindows()
    if (installing) return { ok: false, error: 'Die Einrichtung läuft bereits.' }
    installing = true
    try {
      const { plan } = assessPolystrata(await readFacts())
      if (!plan) return { ok: false, error: 'Dieser Rechner erfüllt die Voraussetzungen noch nicht. Bitte zuerst die Punkte aus Schritt 1 beheben.' }
      // Der Ordner wird auch dann neu geladen, wenn er von einem älteren Stand stammt: der kennt
      // neuere Modelle nicht (Qwen 4 erst ab poly.10) und bräche mit „invalid choice“ ab.
      // Die Modelldateien liegen daneben in `PolyStrata-data` und bleiben erhalten.
      const present = fs.existsSync(startScript())
      let tag = present ? installedPolystrataTag(await readMarker()) : POLYSTRATA_TAG
      if (!present || tag !== POLYSTRATA_TAG) {
        // Unter Windows lässt sich ein Ordner nicht ersetzen, aus dem gerade ein Programm läuft.
        if (present && (await readServer()).reachable) {
          return { ok: false, error: 'PolyStrata läuft noch mit einem älteren Stand. Bitte das PolyStrata-Fenster schließen und erneut klicken.' }
        }
        await fs.promises.mkdir(baseDir(), { recursive: true })
        const zipPath = path.join(baseDir(), 'polystrata-download.zip')
        try {
          await downloadZip(deps, zipPath)
          sendProgress(deps, { phase: 'extract' })
          await unpack(zipPath)
        } finally {
          await fs.promises.rm(zipPath, { force: true })
        }
        tag = POLYSTRATA_TAG
      }
      sendProgress(deps, { phase: 'launch' })
      await releaseBeforeStart(deps, byUser)
      await launchWindow(polystrataSetupArgs(plan))
      // Vermerk erst nach dem Start des Setups: bricht es ab, kommt kein Server hoch, und
      // „Einrichtung erneut ausführen“ bleibt in der Karte sichtbar.
      await writeMarker(tag, plan).catch(err => console.warn('[PolyStrata] Vermerk nicht geschrieben:', err))
      return { ok: true }
    } catch (err) {
      console.error('[PolyStrata] Einrichtung fehlgeschlagen:', err)
      return { ok: false, error: message(err) }
    } finally {
      installing = false
    }
  })

  // Laufzustand für Kontextfenster- und Speicherbild-Karte. Der Port kommt aus den Einstellungen
  // (`ollama.lmStudioPort`) und wird hier streng geprüft; abgefragt wird nur 127.0.0.1.
  ipcMain.handle('polystrata-status', async (event, port: unknown): Promise<PolystrataLiveStatus | null> => {
    if (!deps.isTrustedSender(event)) return null
    return readLiveStatus(safePort(port, POLYSTRATA_DEFAULT_PORT))
  })

  // Bereits eingerichtet: nur den Server wieder starten (START-HERE.bat ohne Angaben).
  ipcMain.handle('polystrata-start', async (event, byUser?: unknown): Promise<PolystrataActionResult> => {
    if (!deps.isTrustedSender(event)) return { ok: false, error: 'Nicht autorisierter Aufrufer' }
    if (process.platform !== 'win32') return notWindows()
    if (!fs.existsSync(startScript())) return { ok: false, error: 'PolyStrata ist noch nicht eingerichtet.' }
    try {
      await releaseBeforeStart(deps, byUser)
      await launchWindow([])
      return { ok: true }
    } catch (err) {
      return { ok: false, error: message(err) }
    }
  })
}
