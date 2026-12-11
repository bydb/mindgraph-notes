// Empfehlung für diesen Rechner und Ein-Klick-Einrichtung von llama.cpp (macOS).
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
//
// Handler werden erst in registerLlamaCppIpc() angemeldet, nicht beim Import.
import { app, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import {
  classifyLlamaCppProbe, llamacppCommandLine, llamacppLegacyLayoutValid, llamacppSetupStep, llamacppStartScript, recommendLocalSetup,
  LLAMACPP_BINARY_PLACES, LLAMACPP_LOCAL_BUILD_DIR, LLAMACPP_LOCAL_DIR,
  type LlamaCppActionResult, type LlamaCppProbeResult, type LocalSetupFacts
} from '../../shared/llamacppSetup'
import { LLAMACPP_DEFAULT_PORT } from '../../shared/localServer'

export interface LlamaCppIpcDeps {
  isTrustedSender: (event: IpcMainInvokeEvent) => boolean
}

const scriptDir = (): string => path.join(app.getPath('userData'), 'llamacpp')

function readFacts(): LocalSetupFacts {
  return { platform: process.platform, arch: process.arch, totalRamBytes: os.totalmem() }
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

function isInstalled(): boolean {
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
let starting = false
let lastStartAt = 0

export function registerLlamaCppIpc(deps: LlamaCppIpcDeps): void {
  ipcMain.handle('llamacpp-probe', async (event): Promise<LlamaCppProbeResult | null> => {
    if (!deps.isTrustedSender(event)) return null
    const facts = readFacts()
    const recommendation = recommendLocalSetup(facts)
    const [freeDiskBytes, server] = await Promise.all([freeDisk(), readServer()])
    return {
      facts,
      recommendation,
      freeDiskBytes,
      installed: isInstalled(),
      port: LLAMACPP_DEFAULT_PORT,
      server,
      command: recommendation.runtime === 'llamacpp' ? llamacppCommandLine(recommendation.plan) : null
    }
  })

  // Ein Klick: Skript schreiben und im Terminal öffnen. Installiert llama.cpp, falls es fehlt,
  // lädt beim ersten Start das Modell und bleibt als Server offen.
  ipcMain.handle('llamacpp-setup', async (event): Promise<LlamaCppActionResult> => {
    if (!deps.isTrustedSender(event)) return { ok: false, error: 'Nicht erlaubt.' }
    if (process.platform !== 'darwin') return { ok: false, error: 'Die Ein-Klick-Einrichtung von llama.cpp gibt es bisher nur für macOS.' }
    const recommendation = recommendLocalSetup(readFacts())
    if (recommendation.runtime !== 'llamacpp') return { ok: false, error: 'Für diesen Rechner wird llama.cpp nicht empfohlen.' }
    const step = llamacppSetupStep(await readServer())
    if (step === 'foreign') {
      return { ok: false, error: `Auf Port ${LLAMACPP_DEFAULT_PORT} antwortet bereits ein anderes Programm. Bitte dieses beenden und erneut einrichten.` }
    }
    if (step !== 'start') return { ok: true }
    if (starting || Date.now() - lastStartAt < START_GUARD_MS) {
      return { ok: false, error: 'Das Server-Fenster wurde gerade erst geöffnet. Ist es nicht mehr offen, bitte in einer halben Minute erneut starten.' }
    }
    starting = true
    try {
      const dir = scriptDir()
      await fs.promises.mkdir(dir, { recursive: true })
      const script = path.join(dir, 'MindGraph-llama-cpp-starten.command')
      await fs.promises.writeFile(script, llamacppStartScript(recommendation.plan), { mode: 0o755 })
      await fs.promises.chmod(script, 0o755)
      const failure = await shell.openPath(script)
      if (failure) return { ok: false, error: failure }
      lastStartAt = Date.now()
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    } finally {
      starting = false
    }
  })
}
