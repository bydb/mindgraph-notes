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
  llamacppCommandLine, llamacppStartScript, recommendLocalSetup, LLAMACPP_LOCAL_DIR,
  type LlamaCppActionResult, type LlamaCppProbeResult, type LocalSetupFacts
} from '../../shared/llamacppSetup'
import { LLAMACPP_DEFAULT_PORT } from '../../shared/localServer'

export interface LlamaCppIpcDeps {
  isTrustedSender: (event: IpcMainInvokeEvent) => boolean
}

const BINARY_PLACES = ['/opt/homebrew/bin/llama-server', '/usr/local/bin/llama-server']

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

async function readServer(): Promise<{ reachable: boolean; models: string[] }> {
  try {
    const res = await fetch(`http://127.0.0.1:${LLAMACPP_DEFAULT_PORT}/v1/models`, { signal: AbortSignal.timeout(1500) })
    if (!res.ok) return { reachable: false, models: [] }
    const data = await res.json() as { data?: Array<{ id?: unknown }> }
    const models = (data.data ?? []).map(m => m.id).filter((id): id is string => typeof id === 'string')
    return { reachable: true, models }
  } catch {
    return { reachable: false, models: [] }
  }
}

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
      installed: BINARY_PLACES.some(p => fs.existsSync(p)) || fs.existsSync(path.join(scriptDir(), LLAMACPP_LOCAL_DIR)),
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
    if ((await readServer()).reachable) return { ok: true }
    try {
      const dir = scriptDir()
      await fs.promises.mkdir(dir, { recursive: true })
      const script = path.join(dir, 'MindGraph-llama-cpp-starten.command')
      await fs.promises.writeFile(script, llamacppStartScript(recommendation.plan), { mode: 0o755 })
      await fs.promises.chmod(script, 0o755)
      const failure = await shell.openPath(script)
      return failure ? { ok: false, error: failure } : { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })
}
