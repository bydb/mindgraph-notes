// Laufzustand eines PolyStrata-Servers für die Karten „Kontextfenster“ und „Speicherbild“
// (Einstellungen → KI → Agent-Fähigkeiten). Plan und Prüfung: docs/codex-collab/polystrata-agent-karten.md.
//
// Quelle sind PolyStratas eigene Endpunkte (Stand v0.2.20-poly.9, `terminal/serve/server.py`):
// - `GET /health` antwortet immer ohne Schlüssel: `service`, `loaded`, `max_context`, `api_key`, `model`.
// - `GET /v1/status` (mit Schlüssel geschützt, sonst 401): zusätzlich `machine.gpu` und `machine.ram`.
// - `GET /status` NIE abfragen — liefert Text aus der letzten Antwort.
//
// Alles hier ist pur: die Antworten werden streng nach einer Liste erlaubter Felder gelesen, alles
// andere ignoriert (agy F02, Frage 4). Abfragen und nvidia-smi liegen in `main/polystrata/ipc.ts`.

import { ASSUMED_CONTEXT_WINDOW } from './contextBudget'

const MIB = 1024 ** 2
const GIB = 1024 ** 3

/** Mit diesem Fenster rechnet der Agent auf dem LM-Studio-Weg (`ASSUMED_CONTEXT_WINDOW`). */
export const AGENT_ASSUMED_WINDOW = ASSUMED_CONTEXT_WINDOW

export interface PolystrataHealth {
  /** `service === "strata"` — sonst antwortet auf dem Port ein anderer Dienst. */
  isStrata: boolean
  loaded: boolean | null
  /** Vom Server gemeldetes Fenster; null bei 0 (vor dem ersten Laden) oder unlesbar. */
  context: number | null
  apiKey: boolean
  model: string | null
}

export interface PolystrataMemoryReading { usedBytes: number; totalBytes: number }

export interface PolystrataStatusFields {
  loaded: boolean | null
  context: number | null
  model: string | null
  gpuName: string | null
  gpu: PolystrataMemoryReading | null
  ram: PolystrataMemoryReading | null
  elastic: boolean
}

export type PolystrataLiveState =
  | 'offline'     // nichts erreichbar
  | 'foreign'     // Port antwortet, ist aber nicht PolyStrata
  | 'loading'     // PolyStrata erreichbar, Modell nicht geladen
  | 'ready'

export interface PolystrataLiveStatus {
  state: PolystrataLiveState
  port: number
  /** PolyStrata verlangt einen Schlüssel: Speicherwerte fehlen, Fenster aus /health ist trotzdem da. */
  needsKey: boolean
  context: number | null
  model: string | null
  gpuName: string | null
  gpu: PolystrataMemoryReading | null
  /** Woher der Grafikspeicher stammt; nvidia-smi nur, wenn der Server keinen Wert liefert. */
  gpuSource: 'server' | 'nvidia-smi' | null
  /** Zahl der Karten im nvidia-smi-Ersatzwert (>1: Summe über alle Karten). */
  gpuCount: number | null
  ram: PolystrataMemoryReading | null
  elastic: boolean
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function posInt(v: unknown): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= 16_777_216 ? v : null
}

/** Kurzer, druckbarer Text für die Anzeige (React-Text, nie HTML). */
export function safeLabel(v: unknown, max = 80): string | null {
  if (typeof v !== 'string') return null
  // Steuerzeichen raus (C0, DEL, C1), Leerraum zusammenziehen.
  // eslint-disable-next-line no-control-regex
  const s = v.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!s) return null
  return s.length > max ? s.slice(0, max - 1) + '…' : s
}

function reading(used: unknown, total: unknown, unit: number): PolystrataMemoryReading | null {
  if (typeof used !== 'number' || typeof total !== 'number') return null
  if (!Number.isFinite(used) || !Number.isFinite(total) || !(total > 0)) return null
  const u = Math.min(Math.max(used, 0), total)
  return { usedBytes: Math.round(u * unit), totalBytes: Math.round(total * unit) }
}

export function parsePolystrataHealth(json: unknown): PolystrataHealth | null {
  if (!isObj(json)) return null
  return {
    isStrata: json.service === 'strata',
    loaded: typeof json.loaded === 'boolean' ? json.loaded : null,
    context: posInt(json.max_context),
    apiKey: json.api_key === true,
    model: safeLabel(json.model)
  }
}

/**
 * /health-Ergebnis aus dem, was der Port geantwortet hat (agy G01). Keine Verbindung → null
 * („läuft nicht“). Hat der Port geantwortet, aber nicht mit PolyStratas /health (404, HTML,
 * Weiterleitung, fremdes JSON), ist es ein anderer Dienst — nicht „läuft nicht“.
 */
export function healthFromResponse(res: { reached: false } | { reached: true; ok: boolean; json: unknown }): PolystrataHealth | null {
  if (!res.reached) return null
  const parsed = res.ok ? parsePolystrataHealth(res.json) : null
  return parsed ?? { isStrata: false, loaded: null, context: null, apiKey: false, model: null }
}

export function parsePolystrataStatus(json: unknown): PolystrataStatusFields | null {
  if (!isObj(json) || json.service !== 'strata') return null
  const ctxObj = isObj(json.context) ? json.context : {}
  const machine = isObj(json.machine) ? json.machine : {}
  const gpu = isObj(machine.gpu) ? machine.gpu : null
  const ram = isObj(machine.ram) ? machine.ram : null
  const vram = isObj(json.vram) ? json.vram : {}
  return {
    loaded: typeof json.loaded === 'boolean' ? json.loaded : null,
    context: posInt(json.cache_max_tokens) ?? posInt(ctxObj.max_positions),
    model: safeLabel(json.model),
    gpuName: gpu ? safeLabel(gpu.name) : null,
    gpu: gpu ? reading(gpu.used_mib, gpu.total_mib, MIB) : null,
    ram: ram ? reading(ram.used_gib, ram.total_gib, GIB) : null,
    elastic: vram.elastic === true
  }
}

export interface CombineInput {
  port: number
  /** null = /health nicht erreichbar oder kein JSON. */
  health: PolystrataHealth | null
  /** null = nicht abgefragt, 401 oder unlesbar. */
  status: PolystrataStatusFields | null
  /** Ersatz aus nvidia-smi, nur abgefragt, wenn der Server keinen Grafikspeicher meldet. */
  smi: { usedBytes: number; totalBytes: number; gpus: number } | null
  /** Ersatz für den Arbeitsspeicher (nur Windows: os.totalmem/os.freemem). */
  osRam: PolystrataMemoryReading | null
}

/** Modell geladen? `loaded` fehlt (ältere Fassung): mit gemeldetem Fenster als geladen werten. */
function isReady(health: PolystrataHealth, status: PolystrataStatusFields | null): boolean {
  const loaded = status?.loaded ?? health.loaded
  const context = status?.context ?? health.context
  return !(loaded === false || (loaded === null && context === null))
}

/**
 * Braucht der Main den nvidia-smi-Ersatz? Nur wenn PolyStrata bereit ist und selbst keinen Wert hat —
 * während des Ladens zeigt die Karte keinen Speicher, nvidia-smi wäre umsonst gestartet (agy G04).
 */
export function needsSmiFallback(health: PolystrataHealth | null, status: PolystrataStatusFields | null): boolean {
  return !!health?.isStrata && !status?.gpu && isReady(health, status)
}

export function combinePolystrataStatus(input: CombineInput): PolystrataLiveStatus {
  const { port, health, status, smi, osRam } = input
  const base: PolystrataLiveStatus = {
    state: 'offline', port, needsKey: false, context: null, model: null, gpuName: null,
    gpu: null, gpuSource: null, gpuCount: null, ram: null, elastic: false
  }
  if (!health) return base
  if (!health.isStrata) return { ...base, state: 'foreign' }
  const context = status?.context ?? health.context
  const gpu = status?.gpu ?? (smi ? { usedBytes: smi.usedBytes, totalBytes: smi.totalBytes } : null)
  return {
    ...base,
    state: isReady(health, status) ? 'ready' : 'loading',
    needsKey: health.apiKey && !status,
    context,
    model: status?.model ?? health.model,
    gpuName: status?.gpuName ?? null,
    gpu,
    gpuSource: status?.gpu ? 'server' : smi ? 'nvidia-smi' : null,
    gpuCount: status?.gpu ? null : smi?.gpus ?? null,
    ram: status?.ram ?? osRam,
    elastic: status?.elastic ?? false
  }
}

/** Abweichung zwischen gemeldetem Fenster und dem, womit der Agent rechnet (agy, Frage 2). */
export function contextMismatch(reported: number | null): 'smaller' | 'larger' | null {
  if (reported === null) return null
  if (reported < AGENT_ASSUMED_WINDOW) return 'smaller'
  if (reported > AGENT_ASSUMED_WINDOW) return 'larger'
  return null
}

/** Port aus dem Renderer: nur Ganzzahl 1–65535, sonst die Vorgabe (agy F01). */
export function safePort(port: unknown, fallback: number): number {
  return typeof port === 'number' && Number.isInteger(port) && port >= 1 && port <= 65535 ? port : fallback
}
