// Speicherbild für lokale Modelle: liest Belegung, Auslagerung, Programme und Ollamas eigene
// Vorausrechnung vom Rechner (Rechnung und Grenzen: shared/memoryPicture.ts).
//
// Nur Zahlen, keine Inhalte: `vm_stat`, `sysctl vm.swapusage`, `ps` (Größe und Programmname) und
// aus dem Ollama-Log allein die Zeile mit der Speicher-Vorausrechnung.
//
// Windows und Linux (01.12.2026): mit NVIDIA-Karte zählt der Grafikspeicher (`nvidia-smi`), denn
// dort liegt das Modell — was nicht hineinpasst, rechnet Ollama auf dem Prozessor (`/api/ps`:
// `size` gegen `size_vram`). Ohne erkannte Karte der Arbeitsspeicher. „Platz schaffen“ gibt es dort
// nicht: das Beenden von Programmen ist nur für macOS-Bündel gebaut und geprüft.

import os from 'os'
import path from 'path'
import { promises as fs } from 'fs'
import { execFile } from 'child_process'
import { app } from 'electron'
import { OLLAMA_LOCAL_URL } from '../rag/localModel'
import { loadedModelFromPs } from './localContext'
import { measuredModelMemory } from '../llm/modelMemory'
import { offerAppsForRelief, ownBundlePath, reopenableApps } from './memoryRelief'
import {
  footprintsFromTop, gpuLimitFromLog, groupProcesses, llamaServerBytes, otherOllamaModels, kvBytesPerTokenFromShow, latestContextProjection, memoryPicture, nvidiaSmiMemory, swapUsedBytes, usedBytesFromVmStat,
  type MemoryKind, type MemoryPicture, type OllamaContextProjection, type OtherLoadedModel, type ProcessGroup
} from '../../shared/memoryPicture'

const LOG_TAIL_BYTES = 2 * 1024 * 1024
const TOP_APPS = 10
const MIN_APP_BYTES = 100 * 1024 * 1024

function run(file: string, args: string[], timeout = 4000): Promise<string> {
  return new Promise(resolve => {
    // windowsHide: sonst blitzt unter Windows bei jeder Messung ein Konsolenfenster auf (agy F10).
    execFile(file, args, { timeout, maxBuffer: 4 * 1024 * 1024, windowsHide: true }, (err, stdout) => resolve(err ? '' : stdout))
  })
}

async function logTail(file: string): Promise<string> {
  try {
    const handle = await fs.open(file, 'r')
    try {
      const { size } = await handle.stat()
      const length = Math.min(size, LOG_TAIL_BYTES)
      const buffer = Buffer.alloc(length)
      await handle.read(buffer, 0, length, size - length)
      return buffer.toString('utf8')
    } finally {
      await handle.close()
    }
  } catch {
    return ''
  }
}

// Ollama dreht sein Log bei jedem Neustart weiter; die Vorausrechnung eines Modells steht dann
// im Vorgänger oder gar nicht mehr. Deshalb: aktuelles Log, sonst der Vorgänger, sonst der zuletzt
// gesehene Wert aus der eigenen Ablage (nur die drei Zahlen je Modellname).
function projectionCachePath(): string {
  return path.join(app.getPath('userData'), 'memory-projections.json')
}

async function readProjectionCache(): Promise<Record<string, OllamaContextProjection>> {
  try {
    const json = JSON.parse(await fs.readFile(projectionCachePath(), 'utf8')) as unknown
    return json && typeof json === 'object' ? json as Record<string, OllamaContextProjection> : {}
  } catch {
    return {}
  }
}

let lastGpuLimit: number | null = null

async function contextProjection(model: string): Promise<OllamaContextProjection | null> {
  const dir = path.join(os.homedir(), '.ollama', 'logs')
  const [current, previous] = await Promise.all([logTail(path.join(dir, 'server.log')), logTail(path.join(dir, 'server-1.log'))])
  // Grenze der Grafikeinheit steht in denselben Logs; nach einem Ollama-Neustart gilt der letzte bekannte Wert.
  // Größter gesehener Wert aus beiden Logs und dem bisherigen Stand: kleinere Werte sind nur der
  // Rest neben einem gerade geladenen Modell, keine Grenze.
  const limits = [gpuLimitFromLog(current), gpuLimitFromLog(previous), lastGpuLimit].filter((v): v is number => v != null)
  lastGpuLimit = limits.length ? Math.max(...limits) : null
  const found = latestContextProjection(current, model) ?? latestContextProjection(previous, model)
  const cache = await readProjectionCache()
  if (!found) {
    const kept = cache[model]
    return kept && kept.contextLength > 0 && kept.fullContextBytes > 0 ? kept : null
  }
  const before = cache[model]
  if (!before || before.contextLength !== found.contextLength || before.fullContextBytes !== found.fullContextBytes) {
    await fs.writeFile(projectionCachePath(), JSON.stringify({ ...cache, [model]: found }), 'utf8').catch(() => undefined)
  }
  return found
}

/** Größe der Modellgewichte laut `/api/tags`. null = nicht ermittelbar. */
async function modelWeightsBytes(model: string): Promise<number | null> {
  try {
    const res = await fetch(`${OLLAMA_LOCAL_URL}/api/tags`, { signal: AbortSignal.timeout(3000) })
    if (!res.ok) return null
    const json = await res.json() as { models?: Array<{ name?: string; model?: string; size?: number }> }
    const wanted = model.includes(':') ? model : `${model}:latest`
    const hit = (json.models ?? []).find(m => m.name === model || m.name === wanted || m.model === model || m.model === wanted)
    return typeof hit?.size === 'number' && hit.size > 0 ? hit.size : null
  } catch {
    return null
  }
}

/** Kosten je Token aus dem Modellaufbau (`/api/show`) — nur GGUF nennt die nötigen Angaben. */
async function architectureBytesPerToken(model: string): Promise<number | null> {
  try {
    const res = await fetch(`${OLLAMA_LOCAL_URL}/api/show`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model }),
      signal: AbortSignal.timeout(5000)
    })
    return res.ok ? kvBytesPerTokenFromShow(await res.json()) : null
  } catch {
    return null
  }
}

export type MemoryPictureResult =
  | { supported: false; reason?: 'platform' }
  | {
      supported: true
      picture: MemoryPicture
      /** Belegte Auslagerung; null = nicht lesbar. */
      swapUsedBytes: number | null
      /** Größte Programme außer Ollama. */
      apps: ProcessGroup[]
      /** Fenster, für das Ollamas Vorausrechnung gilt; null = keine gefunden. */
      projectionContext: number | null
      /** Programme, die über „Platz schaffen“ beendet wurden und sich wieder öffnen lassen. */
      reopenable: string[]
      /** `top` hat nicht geantwortet: die Programmgrößen zählen dann nur, was im Arbeitsspeicher liegt. */
      sizesPartial: boolean
      /** Welcher Speicher das Modell trägt. */
      kind: MemoryKind
      /** Geladen und teils auf dem Prozessor: dieser Anteil (Bytes) liegt nicht im Grafikspeicher. */
      offloadedBytes: number | null
      /** Zahl der NVIDIA-Karten, deren Speicher der Balken zusammenzählt (nur `kind: 'gpu'`). */
      gpuCount: number | null
      /** Weitere geladene Modelle, die im Anteil „System und Programme“ stecken. */
      otherModels: OtherLoadedModel[]
    }

const SMI_ARGS = ['--query-gpu=memory.total,memory.used', '--format=csv,noheader,nounits']
let smiFound: string | null = null

/**
 * `nvidia-smi` über den Suchpfad, sonst an den Orten, an denen die Treiber es ablegen — ältere
 * Windows-Treiber legen es nicht in den Suchpfad, WSL2 unter `/usr/lib/wsl/lib` (agy F10).
 * Der zuletzt funktionierende Ort wird gemerkt.
 */
async function readNvidiaSmi(): Promise<ReturnType<typeof nvidiaSmiMemory>> {
  const candidates = process.platform === 'win32'
    ? ['nvidia-smi.exe',
       path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'nvidia-smi.exe'),
       path.join(process.env.ProgramFiles || 'C:\\Program Files', 'NVIDIA Corporation', 'NVSMI', 'nvidia-smi.exe')]
    : ['nvidia-smi', '/usr/bin/nvidia-smi', '/usr/lib/wsl/lib/nvidia-smi']
  const order = smiFound ? [smiFound, ...candidates.filter(c => c !== smiFound)] : candidates
  for (const file of order) {
    const parsed = nvidiaSmiMemory(await run(file, SMI_ARGS, 5000))
    if (parsed) { smiFound = file; return parsed }
  }
  return null
}

/** `/api/ps` einmal lesen: das angefragte Modell und ob irgendein geladenes Modell Grafikspeicher belegt. */
async function ollamaPs(model: string): Promise<{ loaded: ReturnType<typeof loadedModelFromPs>; anyVram: boolean; json: unknown }> {
  try {
    const res = await fetch(`${OLLAMA_LOCAL_URL}/api/ps`, { signal: AbortSignal.timeout(3000) })
    if (!res.ok) return { loaded: null, anyVram: false, json: null }
    const json = await res.json() as { models?: Array<{ size_vram?: unknown }> }
    const anyVram = (json.models ?? []).some(m => typeof m.size_vram === 'number' && m.size_vram > 0)
    return { loaded: loadedModelFromPs(json, model), anyVram, json }
  } catch {
    return { loaded: null, anyVram: false, json: null }
  }
}

/**
 * Windows und Linux. Mit NVIDIA-Karte: Balken = Grafikspeicher. Was Ollama vom geladenen Modell
 * auf den Prozessor gelegt hat, zählt als „ragt über den Grafikspeicher hinaus“ — so zeigt der
 * Balken genau das, was die Antworten langsam macht. Ohne erkannte Karte: Arbeitsspeicher; meldet
 * Ollama dann trotzdem einen Grafikanteil (AMD, Intel), gibt es kein Bild statt eines falschen.
 */
async function readDiscreteMemoryPicture(model: string): Promise<MemoryPictureResult> {
  const [gpu, ps, weights, architecture] = await Promise.all([
    readNvidiaSmi(),
    ollamaPs(model),
    modelWeightsBytes(model),
    architectureBytesPerToken(model)
  ])
  const loaded = ps.loaded
  // Im Grafikspeicher-Balken zählt nur, was auf der Karte liegt; ohne Karte die ganze Größe.
  // Einen llama.cpp-Server erkennt dieser Zweig nicht (Windows, Linux) — bekannte Lücke.
  const base = { swapUsedBytes: null, apps: [], projectionContext: null, reopenable: [], sizesPartial: false, otherModels: otherOllamaModels(ps.json, model, gpu ? 'vram' : 'size') }
  // GGUF belegt das Fenster beim Laden: mit dem geladenen Fenster lässt sich der feste Anteil
  // (Gewichte + Puffer) herausrechnen — ein anderes Fenster lädt Ollama neu (agy F09).
  const loadedContextTokens = loaded?.contextLength ?? null
  if (gpu) {
    const offloaded = loaded ? Math.max(0, loaded.sizeBytes - loaded.vramBytes) : 0
    // `nvidia-smi` und `/api/ps` messen nicht im selben Augenblick: belegt sein, was das Modell laut
    // Ollama im Grafikspeicher hat, muss mindestens drin sein — sonst schrumpfte das Modell.
    const vramUsed = Math.max(gpu.usedBytes, loaded ? loaded.vramBytes : 0)
    return {
      supported: true,
      ...base,
      kind: 'gpu',
      gpuCount: gpu.gpus,
      offloadedBytes: loaded ? offloaded : null,
      // Der Prozessoranteil kommt zur Belegung dazu, damit „andere Programme“ stimmt und der Rest
      // als Überhang erscheint. Kein Mindestanteil für andere Programme: auf Laptops mit zwei
      // Grafikchips belegt der Desktop die NVIDIA-Karte gar nicht, ein fester Sockel zog dem
      // Modell Speicher ab („103 % auf dem Prozessor“, agy F05/F06).
      picture: memoryPicture({
        totalBytes: gpu.totalBytes, usedBytes: vramUsed + offloaded, modelBytes: weights,
        loadedBytes: loaded ? loaded.sizeBytes : null, projection: null,
        architectureBytesPerToken: architecture, measured: null, gpuLimitBytes: null, minOtherBytes: 0,
        loadedContextTokens
      })
    }
  }
  // Ohne NVIDIA-Karte, aber Ollama belegt Grafikspeicher (AMD, Intel, oder `nvidia-smi` fehlt):
  // ein Bild vom Arbeitsspeicher wäre falsch — auch für ein noch nicht geladenes Modell (agy F08).
  if (ps.anyVram) return { supported: false }
  const totalBytes = os.totalmem()
  return {
    supported: true,
    ...base,
    kind: 'ram',
    gpuCount: null,
    offloadedBytes: null,
    picture: memoryPicture({
      totalBytes, usedBytes: Math.max(0, totalBytes - os.freemem()), modelBytes: weights,
      loadedBytes: loaded ? loaded.sizeBytes : null, projection: null,
      architectureBytesPerToken: architecture, measured: null, gpuLimitBytes: null,
      loadedContextTokens
    })
  }
}

export async function readMemoryPicture(model: string): Promise<MemoryPictureResult> {
  if (process.platform === 'win32' || process.platform === 'linux') return readDiscreteMemoryPicture(model)
  if (process.platform !== 'darwin' || process.arch !== 'arm64') return { supported: false, reason: 'platform' }
  const [vm, swap, ps, top, projection, weights, architecture, measured, ollama] = await Promise.all([
    run('/usr/bin/vm_stat', []),
    run('/usr/sbin/sysctl', ['-n', 'vm.swapusage']),
    run('/bin/ps', ['-axo', 'pid=,rss=,comm=']),
    // Größe je Prozess einschließlich Ausgelagertem — `ps` allein sieht das nicht.
    run('/usr/bin/top', ['-l', '1', '-stats', 'pid,mem'], 8000),
    contextProjection(model),
    modelWeightsBytes(model),
    architectureBytesPerToken(model),
    measuredModelMemory(model),
    ollamaPs(model)
  ])
  const usedBytes = usedBytesFromVmStat(vm)
  if (usedBytes == null) return { supported: false }
  const footprints = footprintsFromTop(top)
  // Die App schlägt sich nicht selbst zum Schließen vor.
  const offered = groupProcesses(ps, ownBundlePath(), footprints).apps.filter(a => a.bytes >= MIN_APP_BYTES).slice(0, TOP_APPS)
  // Nur was hier angeboten wurde, darf der Renderer danach zum Beenden nennen.
  offerAppsForRelief(offered)
  // Geladen zählt Ollamas eigene Angabe. Die Prozessgröße taugt dafür nicht: `ps` sieht den
  // Grafikanteil nicht (0,3 GB bei 19 GB belegt), `top` rechnet Ausgelagertes mit ein, das in
  // der Belegung aus `vm_stat` nicht steckt (agy F05).
  const loaded = ollama.loaded
  const loadedBytes = loaded ? loaded.sizeBytes : null
  const picture = memoryPicture({
      totalBytes: os.totalmem(), usedBytes, modelBytes: weights, loadedBytes, projection,
      architectureBytesPerToken: architecture, measured, gpuLimitBytes: lastGpuLimit
  })
  const others = otherOllamaModels(ollama.json, model)
  // `top` zählt Ausgelagertes mit, die Belegung aus `vm_stat` nicht: mehr als der Anteil der
  // anderen Programme (abzüglich der Ollama-Modelle darin) kann der Server dort nicht belegen (agy F43).
  const llamaBytes = Math.min(llamaServerBytes(ps, footprints), Math.max(0, picture.otherBytes - others.reduce((sum, m) => sum + m.bytes, 0)))
  return {
    supported: true,
    picture,
    swapUsedBytes: swapUsedBytes(swap),
    apps: offered,
    projectionContext: projection?.contextLength ?? null,
    reopenable: reopenableApps(),
    sizesPartial: footprints.size === 0,
    kind: 'unified',
    offloadedBytes: null,
    gpuCount: null,
    otherModels: [...others, ...(llamaBytes >= MIN_APP_BYTES ? [{ name: 'llama.cpp', bytes: llamaBytes, server: 'llamacpp' as const }] : [])]
  }
}
