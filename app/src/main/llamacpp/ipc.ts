// Empfehlung für diesen Rechner und Ein-Klick-Einrichtung von llama.cpp (macOS; Linux x64 mit NVIDIA-Karte).
//
// Die Entscheidungen stehen pur und getestet in shared/llamacppSetup.ts. Hier nur, was den
// Rechner anfasst.
//
// SICHERHEIT (wie main/polystrata/ipc.ts):
// - Kein Pfad, keine Adresse und kein Argument kommt aus dem Renderer. Modell, Fassung und
//   Startangaben rechnet der Main aus der eigenen Messung des Rechners.
// - Das Skript läuft in einem SICHTBAREN Terminal-Fenster: der Nutzer sieht, was installiert und
//   geladen wird, und beendet den Server, indem er das Fenster schließt.
// - Der Server lauscht nur auf 127.0.0.1.
// - Neustart mit anderem Kontextfenster (13.12.2026): Das Fenster kommt aus den gespeicherten
//   Einstellungen und wird auf feste, gemessene Stufen gebracht (`llamacppContextFor`). Beendet
//   wird nur der Prozess, der auf unserem Port lauscht UND sich als unser Server ausweist
//   (`isOwnLlamaCppProcess`) — nie ein fremdes Programm.
//
// Handler werden erst in registerLlamaCppIpc() angemeldet, nicht beim Import.
import { app, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { execFile, spawn } from 'child_process'
import {
  classifyLlamaCppProbe, ollamaModelsToRelease, isOwnLlamaCppProcess, isOwnLlamaCppScript, llamacppCommandLine, llamacppContextFor, llamacppLegacyLayoutValid, llamacppLinuxBuildDir, llamacppLinuxStartScript, llamacppSetupStep, llamacppSetupSupported, llamacppStartScript, recommendLocalSetup,
  LINUX_TERMINALS, LLAMACPP_BINARY_PLACES, LLAMACPP_LINUX_SCRIPT_NAME, LLAMACPP_LOCAL_BUILD_DIR, LLAMACPP_LOCAL_DIR, LLAMACPP_SCRIPT_NAME,
  type LlamaCppActionResult, type LlamaCppPlan, type LlamaCppProbeResult, type LocalRecommendation, type LocalSetupFacts, type LocalSetupGpu
} from '../../shared/llamacppSetup'
import { parseNvidiaSmiGpus } from '../../shared/polystrataSetup'
import { LLAMACPP_DEFAULT_PORT, localServerBaseUrl } from '../../shared/localServer'
import { fetchLocalServerContext } from '../llm/localServerProps'
import { ollamaForegroundCount } from '../rag/ollamaActivity'

export interface LlamaCppIpcDeps {
  isTrustedSender: (event: IpcMainInvokeEvent) => boolean
  /** Gespeicherte Einstellungen; darf werfen — dann gilt das Standardfenster. */
  loadUISettings: () => Promise<Record<string, unknown>>
}

/** Programm ohne Shell ausführen; Fehler und Zeitüberschreitung heißen „nichts gefunden“. */
function run(file: string, args: string[]): Promise<string> {
  return new Promise(resolve => {
    execFile(file, args, { timeout: 5000 }, (err, stdout) => resolve(err ? '' : String(stdout)))
  })
}

const commandOf = async (pid: number): Promise<string> => (await run('/bin/ps', ['-o', 'args=', '-p', String(pid)])).trim()
// macOS legt lsof nach /usr/sbin, Linux nach /usr/bin. Fehlt es, heißt das „nichts gefunden“.
const LSOF = process.platform === 'darwin' ? '/usr/sbin/lsof' : '/usr/bin/lsof'

/** Unser Server auf unserem Port: PID des Servers und — falls er aus unserem Startskript läuft — die des Skripts. */
async function findOwnServer(): Promise<{ pid: number; scriptPid: number | null } | null> {
  const out = await run(LSOF, ['-nP', `-iTCP@127.0.0.1:${LLAMACPP_DEFAULT_PORT}`, '-sTCP:LISTEN', '-t'])
  for (const line of out.split('\n')) {
    const pid = Number(line.trim())
    if (!Number.isInteger(pid) || pid <= 1) continue
    if (!isOwnLlamaCppProcess(await commandOf(pid))) continue
    const parent = Number((await run('/bin/ps', ['-o', 'ppid=', '-p', String(pid)])).trim())
    const scriptPid = Number.isInteger(parent) && parent > 1 && isOwnLlamaCppScript(await commandOf(parent)) ? parent : null
    return { pid, scriptPid }
  }
  return null
}

const portFree = async (): Promise<boolean> => (await run(LSOF, ['-nP', `-iTCP:${LLAMACPP_DEFAULT_PORT}`, '-sTCP:LISTEN', '-t'])).trim() === ''
const wait = (ms: number): Promise<void> => new Promise(r => setTimeout(r, ms))

const scriptDir = (): string => path.join(app.getPath('userData'), 'llamacpp')

// Die Karte ändert sich im laufenden Programm nicht; nur ein Fund wird gemerkt (ein Treiber kann
// nachinstalliert werden, während die App offen ist).
let knownGpu: LocalSetupGpu | null = null

/** Linux: die NVIDIA-Karte mit dem meisten Grafikspeicher, wie `nvidia-smi` sie meldet. Liest nur. */
async function readLinuxGpu(): Promise<LocalSetupGpu | null> {
  if (knownGpu) return knownGpu
  for (const file of ['nvidia-smi', '/usr/bin/nvidia-smi']) {
    const gpus = parseNvidiaSmiGpus(await run(file, ['--query-gpu=name,memory.total,driver_version', '--format=csv,noheader,nounits']))
    if (gpus) {
      knownGpu = gpus.reduce((best, g) => (g.vramBytes > best.vramBytes ? g : best))
      return knownGpu
    }
  }
  return null
}

async function readFacts(): Promise<LocalSetupFacts> {
  const facts: LocalSetupFacts = { platform: process.platform, arch: process.arch, totalRamBytes: os.totalmem() }
  if (process.platform === 'linux') facts.gpu = await readLinuxGpu()
  return facts
}

/**
 * Skript in einem sichtbaren Terminal-Fenster öffnen (Linux). `shell.openPath` öffnete es dort im
 * Texteditor. Programm und Angaben sind fest (`LINUX_TERMINALS`), gestartet wird ohne Shell.
 */
async function openInLinuxTerminal(script: string): Promise<string> {
  // Die Snap-Fassung ist eingesperrt und darf kein Terminal des Rechners starten.
  if (process.env.SNAP) return 'Die Snap-Fassung von MindGraph kann kein Terminal-Fenster öffnen. Bitte die .deb-Fassung oder das AppImage verwenden.'
  // Suchweg der App nicht an den Modellserver vererben (AppImage setzt eigene Bibliothekswege).
  const env = { ...process.env }
  delete env.LD_LIBRARY_PATH
  delete env.LD_PRELOAD
  for (const terminal of LINUX_TERMINALS) {
    const file = ['/usr/bin', '/usr/local/bin', '/bin'].map(dir => path.join(dir, terminal.program)).find(f => fs.existsSync(f))
    if (!file) continue
    const started = await new Promise<boolean>(resolve => {
      const child = spawn(file, terminal.args(script), { detached: true, stdio: 'ignore', env })
      child.once('error', () => resolve(false))
      child.once('spawn', () => { child.unref(); resolve(true) })
    })
    if (started) return ''
  }
  return 'Es wurde kein Terminal-Programm gefunden (gesucht: x-terminal-emulator, gnome-terminal, konsole, xfce4-terminal, xterm).'
}

async function freeDisk(): Promise<number | null> {
  try {
    const s = await fs.promises.statfs(os.homedir())
    return s.bavail * s.bsize
  } catch {
    return null
  }
}

async function readServer(): Promise<LlamaCppProbeResult['server']> {
  try {
    const res = await fetch(`http://127.0.0.1:${LLAMACPP_DEFAULT_PORT}/v1/models`, { redirect: 'manual', signal: AbortSignal.timeout(1500) })
    return classifyLlamaCppProbe(res.status, (await res.text()).slice(0, 256 * 1024))
  } catch {
    return { reachable: false, models: [] }
  }
}

/** Liegt unter `dir` (höchstens vier Ebenen tief) ein `llama-server`? Der Ordner allein genügt nicht (agy F20). */
function hasServerBinary(dir: string, depth = 4, skip?: string): boolean {
  let entries: fs.Dirent[]
  try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return false }
  for (const e of entries) {
    if (e.isFile() && e.name === 'llama-server') return true
    if (e.isDirectory() && depth > 0 && !e.name.startsWith('.') && e.name !== skip && hasServerBinary(path.join(dir, e.name), depth - 1)) return true
  }
  return false
}

function isInstalled(recommendation: LocalRecommendation): boolean {
  if (process.platform === 'linux') {
    // Nur das Paket, das zum Treiber passt; ein llama-server aus dem Suchpfad zählt nicht (kann ohne CUDA gebaut sein).
    const build = recommendation.runtime === 'llamacpp' ? recommendation.plan.linuxBuild : undefined
    return !!build && hasServerBinary(path.join(scriptDir(), llamacppLinuxBuildDir(build)))
  }
  if (LLAMACPP_BINARY_PLACES.some(p => fs.existsSync(p))) return true
  if (hasServerBinary(path.join(scriptDir(), LLAMACPP_LOCAL_BUILD_DIR))) return true
  // Altbestand aus 1.4.26: ohne Stand-Ordner, nur solange der Stand derselbe ist.
  return llamacppLegacyLayoutValid() && hasServerBinary(path.join(scriptDir(), LLAMACPP_LOCAL_DIR))
}

// Zwischen dem Öffnen des Fensters und dem ersten Lauschen des Servers liegen Sekunden. In der
// Zeit kein zweites Fenster öffnen: zwei Skripte lüden in dieselbe Datei und stritten um den Port
// (agy F02). Die Sperre meldet sich als Fehler, nie als stiller Erfolg — sonst wartete die Karte
// auf ein Fenster, das nicht aufging (agy F18).
const START_GUARD_MS = 20_000

// Ollama dieses Rechners — fest, wie beim Gehirn; kommt nie aus dem Renderer.
const OLLAMA_LOCAL = 'http://127.0.0.1:11434'

/**
 * Vor dem Serverstart: in Ollama geladene Modelle freigeben (`keep_alive: 0`), damit nicht zwei
 * große Modelle gleichzeitig im Speicher liegen. Suchmodelle bleiben geladen. Bestes Bemühen —
 * läuft Ollama nicht oder antwortet es nicht rechtzeitig, startet der Server trotzdem.
 *
 * Grenzen (agy F31/F33, ki-einstellungen-logik.md):
 * - Arbeitet MindGraph gerade selbst über Ollama (Agentenlauf, Mail-Analyse, Chat), wird nichts
 *   freigegeben: der nächste Schritt lüde das Modell sofort wieder, neben dem startenden Server.
 * - Alle Modelle gleichzeitig, mit einer gemeinsamen Zeitgrenze — das Server-Fenster soll nicht
 *   auf ein träges Modell warten.
 * - Nur auf ausdrücklichen Klick, nie beim Mitstarten der App (dort träfe es still auch Modelle
 *   anderer Programme).
 */
const RELEASE_TIMEOUT_MS = 5000
async function releaseOllamaModels(keep: string[]): Promise<string[]> {
  if (ollamaForegroundCount() > 0) {
    console.log('[llamacpp] Ollama arbeitet gerade für MindGraph — vor dem Serverstart wird nichts freigegeben.')
    return []
  }
  const call = async (pathname: string, body: unknown | undefined, ms: number): Promise<unknown> => {
    const res = await fetch(`${OLLAMA_LOCAL}${pathname}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(ms)
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  }
  let loaded: string[] = []
  try {
    const ps = await call('/api/ps', undefined, 2000) as { models?: Array<{ name?: unknown; size?: unknown; remote_host?: unknown; remote_model?: unknown }> }
    // Cloud-Modelle belegen hier keinen Speicher; am Namen sind sie nicht immer zu erkennen.
    loaded = (ps.models ?? [])
      .filter(m => !(m.size === 0 || m.remote_host || m.remote_model))
      .map(m => m.name).filter((n): n is string => typeof n === 'string')
  } catch {
    return []
  }
  const wanted = ollamaModelsToRelease(loaded, keep)
  const results = await Promise.allSettled(wanted.map(model => call('/api/generate', { model, keep_alive: 0, stream: false }, RELEASE_TIMEOUT_MS)))
  const released = wanted.filter((_, i) => results[i].status === 'fulfilled')
  const failed = wanted.filter((_, i) => results[i].status === 'rejected')
  if (failed.length) console.warn(`[llamacpp] In Ollama nicht freigegeben (keine Antwort in ${RELEASE_TIMEOUT_MS / 1000} s): ${failed.join(', ')}`)
  if (released.length) console.log(`[llamacpp] Vor dem Serverstart in Ollama freigegeben: ${released.join(', ')}`)
  return released
}
let starting = false
// Ein Neustart beendet erst den alten Server (bis zu 15 s) — so lange darf kein zweiter Neustart
// und kein Start dazwischenkommen (agy F35).
let restarting = false
let lastStartAt = 0

export function registerLlamaCppIpc(deps: LlamaCppIpcDeps): void {
  /** Fenster laut Einstellung; unlesbare Einstellungen → Standard. */
  const wantedContext = async (): Promise<number> => {
    try {
      return llamacppContextFor((await deps.loadUISettings()).noteAgentLocalContextTokens)
    } catch {
      return llamacppContextFor(undefined)
    }
  }

  /** Skript mit dem gewünschten Fenster schreiben und im Terminal öffnen. */
  const openStartScript = async (plan: LlamaCppPlan, contextTokens: number, opts: { release: boolean; afterOwnStop?: boolean }): Promise<LlamaCppActionResult> => {
    // Die Wartezeit schützt vor zwei Fenstern kurz nacheinander. Nach einem Neustart, bei dem wir
    // den Server eben selbst beendet haben und der Port frei ist, gilt sie nicht — sonst blieb
    // nach dem Beenden gar kein Server übrig (agy F33).
    if (starting || (!opts.afterOwnStop && Date.now() - lastStartAt < START_GUARD_MS)) {
      return { ok: false, error: 'Das Server-Fenster wurde gerade erst geöffnet. Ist es nicht mehr offen, bitte in einer halben Minute erneut starten.' }
    }
    starting = true
    try {
      const dir = scriptDir()
      await fs.promises.mkdir(dir, { recursive: true })
      const linux = process.platform === 'linux'
      const script = path.join(dir, linux ? LLAMACPP_LINUX_SCRIPT_NAME : LLAMACPP_SCRIPT_NAME)
      await fs.promises.writeFile(script, linux ? llamacppLinuxStartScript(plan, contextTokens) : llamacppStartScript(plan, contextTokens), { mode: 0o755 })
      await fs.promises.chmod(script, 0o755)
      // Das eingestellte Suchmodell bleibt geladen; unlesbare Einstellungen → nur die Namensregel.
      const embedding = !opts.release ? undefined : await deps.loadUISettings().then(s => (s.ollama as { projectRagEmbeddingModel?: unknown } | undefined)?.projectRagEmbeddingModel).catch(() => undefined)
      if (opts.release) await releaseOllamaModels(typeof embedding === 'string' ? [embedding] : [])
      const failure = linux ? await openInLinuxTerminal(script) : await shell.openPath(script)
      if (failure) return { ok: false, error: failure }
      lastStartAt = Date.now()
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    } finally {
      starting = false
    }
  }

  ipcMain.handle('llamacpp-probe', async (event): Promise<LlamaCppProbeResult | null> => {
    if (!deps.isTrustedSender(event)) return null
    const facts = await readFacts()
    const recommendation = recommendLocalSetup(facts)
    const [freeDiskBytes, server, contextWanted] = await Promise.all([freeDisk(), readServer(), wantedContext()])
    // Nur bei unserem laufenden Server nachfragen — sonst hieße ein fremdes `/props` „unser Fenster“.
    const contextRunning = llamacppSetupStep(server) === 'connected' ? await fetchLocalServerContext(localServerBaseUrl(LLAMACPP_DEFAULT_PORT)) : null
    return {
      facts,
      recommendation,
      freeDiskBytes,
      installed: isInstalled(recommendation),
      port: LLAMACPP_DEFAULT_PORT,
      server,
      command: recommendation.runtime === 'llamacpp' ? llamacppCommandLine(recommendation.plan, contextWanted) : null,
      contextRunning,
      contextWanted
    }
  })

  // Ein Klick: Skript schreiben und im Terminal öffnen. Installiert llama.cpp, falls es fehlt,
  // lädt beim ersten Start das Modell und bleibt als Server offen.
  // `byUser`: true nur beim Klick in den Einstellungen. Beim Mitstarten der App fehlt es — dann
  // wird in Ollama nichts freigegeben.
  ipcMain.handle('llamacpp-setup', async (event, byUser?: unknown): Promise<LlamaCppActionResult> => {
    if (!deps.isTrustedSender(event)) return { ok: false, error: 'Nicht erlaubt.' }
    if (!llamacppSetupSupported(process.platform)) return { ok: false, error: 'Die Ein-Klick-Einrichtung von llama.cpp gibt es bisher nur für macOS und Linux.' }
    const recommendation = recommendLocalSetup(await readFacts())
    if (recommendation.runtime !== 'llamacpp') return { ok: false, error: 'Für diesen Rechner wird llama.cpp nicht empfohlen.' }
    const step = llamacppSetupStep(await readServer())
    if (step === 'foreign') {
      return { ok: false, error: `Auf Port ${LLAMACPP_DEFAULT_PORT} antwortet bereits ein anderes Programm. Bitte dieses beenden und erneut einrichten.` }
    }
    if (step !== 'start') return { ok: true }
    if (restarting) return { ok: false, error: 'Der Server wird gerade neu gestartet. Bitte einen Moment warten.' }
    return openStartScript(recommendation.plan, await wantedContext(), { release: byUser === true })
  })

  // Neustart mit dem Kontextfenster aus den Einstellungen. llama.cpp legt das Fenster beim Start
  // fest; ohne Neustart bleibt der Regler wirkungslos. Beendet wird nur unser eigener Server —
  // und vorher unser Startskript, das ihn sonst nach 15 Sekunden mit den alten Angaben neu startet.
  ipcMain.handle('llamacpp-restart', async (event): Promise<LlamaCppActionResult> => {
    if (!deps.isTrustedSender(event)) return { ok: false, error: 'Nicht erlaubt.' }
    if (!llamacppSetupSupported(process.platform)) return { ok: false, error: 'Den llama.cpp-Server kann die App bisher nur unter macOS und Linux neu starten.' }
    const recommendation = recommendLocalSetup(await readFacts())
    if (recommendation.runtime !== 'llamacpp') return { ok: false, error: 'Für diesen Rechner wird llama.cpp nicht empfohlen.' }
    const step = llamacppSetupStep(await readServer())
    if (step === 'foreign') return { ok: false, error: `Auf Port ${LLAMACPP_DEFAULT_PORT} antwortet ein anderes Programm, nicht der Server von MindGraph. Es wurde nichts beendet.` }
    if (step === 'loading') return { ok: false, error: 'Der Server lädt gerade sein Modell. Bitte warten, bis er bereit ist, und dann neu starten.' }
    // Vor dem Beenden prüfen, nicht danach: sonst ist der Server weg und der Start wird abgewiesen.
    if (starting || restarting) return { ok: false, error: 'Der Server wird gerade gestartet. Bitte kurz warten und dann neu starten.' }
    restarting = true
    try {
    const contextTokens = await wantedContext()
    if (step === 'connected') {
      const own = await findOwnServer()
      if (!own) return { ok: false, error: 'Der laufende Server ließ sich nicht als der von MindGraph gestartete erkennen. Es wurde nichts beendet — bitte das Server-Fenster selbst schließen und dann „Server starten“ wählen.' }
      try {
        if (own.scriptPid) process.kill(own.scriptPid, 'SIGTERM')
        process.kill(own.pid, 'SIGTERM')
      } catch (err) {
        return { ok: false, error: `Der Server ließ sich nicht beenden: ${err instanceof Error ? err.message : String(err)}` }
      }
      let free = false
      for (let i = 0; i < 30 && !free; i++) { await wait(500); free = await portFree() }
      if (!free) return { ok: false, error: 'Der Server hat sich nach 15 Sekunden nicht beendet. Bitte das Server-Fenster selbst schließen und dann „Server starten“ wählen.' }
    }
    return await openStartScript(recommendation.plan, contextTokens, { release: true, afterOwnStop: step === 'connected' })
    } finally {
      restarting = false
    }
  })
}
