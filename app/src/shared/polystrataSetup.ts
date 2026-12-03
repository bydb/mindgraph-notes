// Geführte PolyStrata-Einrichtung für Windows-Rechner mit NVIDIA-Karte (Stufe 1, 02.12.2026).
//
// PolyStrata (github.com/simplexai-labs/PolyStrata, MIT) ist eine zweite lokale Laufzeit neben
// Ollama und LM Studio: Sie hält bei Mixture-of-Experts-Modellen die meistgenutzten Experten auf
// der Grafikkarte und spricht die OpenAI-Schnittstelle auf 127.0.0.1:8080/v1. Die App bindet sie
// über denselben Weg an wie LM Studio (Backend `lm-studio`, anderer Port).
//
// Hier steht nur die pure Entscheidung: Was hat der Rechner, was fehlt, welche Modellfassung passt,
// mit welchen Angaben wird das Setup gestartet. Messen und Starten liegt in `main/polystrata/ipc.ts`.
//
// HERKUNFT DER ZAHLEN: aus `terminal/setup.py` und `docs/models/inkling.md` des unten festgelegten
// PolyStrata-Stands (Dateigrößen, „passt ganz in 12- und 16-GB-Karten“, Treiber 580). Auf einem
// echten Windows-Rechner mit RTX 4080 ist davon noch NICHTS gemessen — bei einer Messung hier
// anpassen.

/** Fest gewählter PolyStrata-Stand. Nie „neuester Stand“: was die App lädt, soll geprüft sein. */
export const POLYSTRATA_TAG = 'v0.2.20-poly.9'
export const POLYSTRATA_ZIP_URL = `https://github.com/simplexai-labs/PolyStrata/archive/refs/tags/${POLYSTRATA_TAG}.zip`
export const POLYSTRATA_REPO_URL = 'https://github.com/simplexai-labs/PolyStrata'
export const POLYSTRATA_DEFAULT_PORT = 8080
/** PolyStratas vorgebaute Laufzeit braucht CUDA 13, also NVIDIA-Treiber 580 oder neuer. */
export const POLYSTRATA_MIN_DRIVER = 580
export const NVIDIA_DRIVER_URL = 'https://www.nvidia.com/drivers'

const GIB = 1024 ** 3

export interface PolystrataGpu {
  name: string
  vramBytes: number
  /** Wie `nvidia-smi` sie meldet, z. B. „581.29“; leer = nicht lesbar. */
  driverVersion: string
}

export interface PolystrataFacts {
  platform: string
  /** null = `nvidia-smi` nicht gefunden oder ohne Antwort. */
  gpus: PolystrataGpu[] | null
  ramBytes: number
  /** Freier Platz auf dem Laufwerk des Installationsordners; null = nicht lesbar. */
  freeDiskBytes: number | null
}

export interface PolystrataModelPlan {
  family: 'inkling'
  /** Wert für `--model`. */
  size: 'IQ3_S' | 'UD-Q4_K_XL'
  label: string
  downloadGb: number
  /** Platz, den die Einrichtung insgesamt braucht (Modell, Entwurfsmodell, Laufzeit, Python). */
  diskNeededGb: number
  context: number
}

export type PolystrataCheckId = 'platform' | 'gpu' | 'driver' | 'vram' | 'ram' | 'disk'
export type PolystrataCheckStatus = 'ok' | 'warn' | 'fail'

export interface PolystrataCheck {
  id: PolystrataCheckId
  status: PolystrataCheckStatus
  /** Übersetzungsschlüssel-Endung, z. B. `driver.old` → `polystrata.check.driver.old`. */
  code: string
  /** Platzhalterwerte für den Text. */
  values: Record<string, string | number>
}

export interface PolystrataAssessment {
  checks: PolystrataCheck[]
  /** null, solange ein Punkt auf „fail“ steht. */
  plan: PolystrataModelPlan | null
  gpu: PolystrataGpu | null
}

// ── Was Main und Renderer austauschen ──

export interface PolystrataProbeResult {
  facts: PolystrataFacts
  assessment: PolystrataAssessment
  /** Ordner, in den die Einrichtung PolyStrata legt. */
  installDir: string
  /** PolyStrata liegt dort schon (START-HERE.bat vorhanden). */
  installed: boolean
  /** Die Zeile, die das Setup-Fenster ausführt; null ohne Plan. */
  command: string | null
  tag: string
  port: number
  server: { reachable: boolean; models: string[] }
}

export type PolystrataActionResult = { ok: true } | { ok: false; error: string }

export interface PolystrataProgress {
  phase: 'download' | 'extract' | 'launch'
  receivedBytes?: number
  totalBytes?: number
}

/**
 * Ausgabe von `nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader,nounits`.
 * Eine Zeile je Karte: „NVIDIA GeForce RTX 4080, 16376, 581.29“. Unlesbare Zeilen fallen weg;
 * null, wenn keine einzige Karte übrig bleibt.
 */
export function parseNvidiaSmiGpus(stdout: string | null | undefined): PolystrataGpu[] | null {
  if (!stdout) return null
  const gpus: PolystrataGpu[] = []
  for (const line of stdout.split(/\r?\n/)) {
    const parts = line.split(',').map(p => p.trim())
    if (parts.length < 2) continue
    const mib = Number(parts[1])
    if (!parts[0] || !Number.isFinite(mib) || mib <= 0) continue
    gpus.push({ name: parts[0], vramBytes: mib * 1024 * 1024, driverVersion: parts[2] ?? '' })
  }
  return gpus.length > 0 ? gpus : null
}

/** Hauptnummer des Treibers („581.29“ → 581); null = nicht lesbar. */
export function driverMajor(version: string): number | null {
  const m = /^\s*(\d{3,})(?:\.\d+)*\s*$/.exec(version)
  return m ? Number(m[1]) : null
}

function gb(bytes: number): number {
  return Math.round((bytes / GIB) * 10) / 10
}

// Karten melden etwas weniger als ihren Nennwert (16 GB → 16 376 MiB, 12 GB → 12 282 MiB) —
// die Schwellen liegen deshalb knapp unter der runden Zahl.
const VRAM_12 = 11.5 * GIB
const VRAM_24 = 23.5 * GIB
// Ein „16-GB-Rechner“ meldet 15,x GiB nutzbaren Arbeitsspeicher.
const RAM_16 = 15 * GIB

/** Welche Inkling-Fassung auf die Karte passt; null = keine der hier angebotenen. */
export function planForVram(vramBytes: number): PolystrataModelPlan | null {
  if (vramBytes >= VRAM_24) {
    // setup.py: 15,8 GB Experten + 3,7 GB daneben — passt ganz in eine 24-GB-Karte.
    return { family: 'inkling', size: 'UD-Q4_K_XL', label: 'Inkling 2 Mini · UD-Q4_K_XL', downloadGb: 18.2, diskNeededGb: 26, context: 32768 }
  }
  if (vramBytes >= VRAM_12) {
    // setup.py: „fits 12/16 GB cards whole“ (9,5 GB Experten + 3,5 GB daneben).
    return { family: 'inkling', size: 'IQ3_S', label: 'Inkling 2 Mini · IQ3_S', downloadGb: 12.0, diskNeededGb: 20, context: 32768 }
  }
  return null
}

export function assessPolystrata(facts: PolystrataFacts): PolystrataAssessment {
  const checks: PolystrataCheck[] = []
  const add = (id: PolystrataCheckId, status: PolystrataCheckStatus, code: string, values: Record<string, string | number> = {}) =>
    checks.push({ id, status, code, values })

  if (facts.platform !== 'win32') {
    add('platform', 'fail', 'platform.unsupported')
    return { checks, plan: null, gpu: null }
  }

  // Die Karte mit dem meisten Grafikspeicher trägt das Modell (Inkling läuft auf EINER Karte).
  const gpu = facts.gpus && facts.gpus.length > 0
    ? [...facts.gpus].sort((a, b) => b.vramBytes - a.vramBytes)[0]
    : null
  if (!gpu) {
    add('gpu', 'fail', 'gpu.none')
    return { checks, plan: null, gpu: null }
  }
  add('gpu', 'ok', 'gpu.found', { name: gpu.name })

  const major = driverMajor(gpu.driverVersion)
  if (major === null) add('driver', 'warn', 'driver.unknown', { min: POLYSTRATA_MIN_DRIVER })
  else if (major < POLYSTRATA_MIN_DRIVER) add('driver', 'fail', 'driver.old', { version: gpu.driverVersion, min: POLYSTRATA_MIN_DRIVER })
  else add('driver', 'ok', 'driver.ok', { version: gpu.driverVersion })

  const plan = planForVram(gpu.vramBytes)
  if (!plan) add('vram', 'fail', 'vram.small', { gb: gb(gpu.vramBytes) })
  else add('vram', 'ok', 'vram.ok', { gb: gb(gpu.vramBytes), model: plan.label })

  // Das Modell liegt ganz auf der Karte; der Arbeitsspeicher trägt nur Laufzeit und Ladevorgang.
  // Unter 16 GB ist das laut Doku nicht belegt — warnen, nicht sperren.
  if (facts.ramBytes < RAM_16) add('ram', 'warn', 'ram.low', { gb: gb(facts.ramBytes) })
  else add('ram', 'ok', 'ram.ok', { gb: gb(facts.ramBytes) })

  if (plan) {
    if (facts.freeDiskBytes === null) add('disk', 'warn', 'disk.unknown', { need: plan.diskNeededGb })
    else if (facts.freeDiskBytes < plan.diskNeededGb * GIB) add('disk', 'fail', 'disk.low', { free: gb(facts.freeDiskBytes), need: plan.diskNeededGb })
    else add('disk', 'ok', 'disk.ok', { free: gb(facts.freeDiskBytes), need: plan.diskNeededGb })
  }

  const blocked = checks.some(c => c.status === 'fail')
  return { checks, plan: blocked ? null : plan, gpu }
}

/**
 * Angaben für `START-HERE.bat`: Setup ohne Rückfragen, danach startet PolyStrata das Modell.
 * `--vision no`: Bilder gehen über diesen Weg nicht ans Modell, der Bildleser kostete nur Speicher.
 * Nur feste Werte aus dem Plan — nichts davon kommt aus dem Renderer.
 */
export function polystrataSetupArgs(plan: PolystrataModelPlan): string[] {
  return ['--setup', '--family', plan.family, '--model', plan.size, '--context', String(plan.context), '--vision', 'no', '--yes']
}

/** Die Zeile, die das Setup-Fenster ausführt — zum Anzeigen und Nachmachen von Hand. */
export function polystrataCommandLine(plan: PolystrataModelPlan): string {
  return ['START-HERE.bat', ...polystrataSetupArgs(plan)].join(' ')
}
