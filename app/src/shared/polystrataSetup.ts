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
// HERKUNFT DER ZAHLEN: aus `terminal/setup.py`, `docs/models/inkling.md` und `docs/models/qwen4.md`
// des unten festgelegten PolyStrata-Stands (Dateigrößen, „passt ganz in 12- und 16-GB-Karten“,
// Treiber 580). Auf einem echten Windows-Rechner ist davon noch NICHTS selbst gemessen — bei einer
// Messung hier anpassen.
//
// QWEN 4 (14.12.2026): PolyStrata kennt `--family qwen4` seit poly.10. Es gibt dort KEINE festen
// Einstellungen je Grafikkarte: das Setup wählt die Fassung nach Arbeitsspeicher, und die Laufzeit
// verteilt die Experten beim Start selbst auf Karte und Arbeitsspeicher. Die App legt sich auf
// `UD-IQ4_XS` fest — die Fassung, mit der die Matrix-Einträge (über llama.cpp, M2 Max) gemessen
// sind. Experten 17,45 GB + feste Teile 2,46 GB: auf einer 24-GB-Karte ganz im Grafikspeicher, auf
// einer 16-GB-Karte zu rund zwei Dritteln, der Rest und die 11,5-GB-Wortfolgen-Tabelle liegen im
// Arbeitsspeicher (PolyStrata nennt 24 GB als Untergrenze; die App verlangt 32 GB).
// Fremdmessungen (docs/COMMUNITY_BENCHMARKS.md, keine eigene): RTX 4090 D 24 GB 161–225 Tok/s mit
// UD-Q4_K_XL, RTX A5000 Laptop 16 GB (Windows) 75–95 Tok/s. RTX 3090 und Desktop-4080: keine Messung.

/** Fest gewählter PolyStrata-Stand. Nie „neuester Stand“: was die App lädt, soll geprüft sein. */
export const POLYSTRATA_TAG = 'v0.2.20-poly.14'
/** Stand, den App-Versionen bis 1.4.31 luden; sie schrieben noch keinen Vermerk (siehe `PolystrataMarker`). */
export const POLYSTRATA_LEGACY_TAG = 'v0.2.20-poly.9'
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
  family: 'inkling' | 'qwen4'
  /** Wert für `--model`. */
  size: 'IQ3_S' | 'UD-Q4_K_XL' | 'UD-IQ4_XS'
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
  /** Das Modell aus dem Plan ist dort schon eingerichtet worden (`plannedModelInstalled`). */
  modelInstalled: boolean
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

// Eine 16-GB-Karte meldet 16 376 MiB, ein „32-GB-Rechner“ 31,x GiB nutzbaren Arbeitsspeicher.
const VRAM_16 = 15.5 * GIB
const RAM_32 = 30 * GIB

/** Qwen 4 braucht eine Karte ab 16 GB UND 32 GB Arbeitsspeicher (Begründung im Dateikopf). */
export function qwen4Fits(vramBytes: number, ramBytes: number): boolean {
  return vramBytes >= VRAM_16 && ramBytes >= RAM_32
}

/**
 * Welches Modell zu Karte und Arbeitsspeicher passt; null = keins der hier angebotenen.
 * Qwen 4, wo es passt; sonst Inkling 2 Mini nach Grafikspeicher wie bisher.
 */
export function planFor(vramBytes: number, ramBytes: number): PolystrataModelPlan | null {
  if (qwen4Fits(vramBytes, ramBytes)) {
    // setup.py (poly.14): Download 32,0 GB in zwei Dateien; dazu Laufzeit, Python und Wortliste.
    return { family: 'qwen4', size: 'UD-IQ4_XS', label: 'Qwen4-35B-A3B · UD-IQ4_XS', downloadGb: 32.0, diskNeededGb: 40, context: 32768 }
  }
  return planForVram(vramBytes)
}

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

/**
 * Trägt dieser Rechner PolyStrata grundsätzlich nicht (keine NVIDIA-Karte oder zu wenig
 * Grafikspeicher)? Nur dann darf die Karte sagen „läuft hier nicht, nimm Ollama“. Ein alter
 * Treiber oder eine volle Platte sperren zwar die Einrichtung, sind aber behebbar — und nach der
 * Installation eines 35-GB-Modells ist die Platte oft voll, während PolyStrata läuft (agy F41).
 */
export function polystrataHardwareBlocked(assessment: PolystrataAssessment): boolean {
  return assessment.checks.some(c => c.status === 'fail' && (c.code === 'gpu.none' || c.code === 'vram.small'))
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

  const plan = planFor(gpu.vramBytes, facts.ramBytes)
  if (!plan) add('vram', 'fail', 'vram.small', { gb: gb(gpu.vramBytes) })
  // Qwen 4 liegt nur auf einer 24-GB-Karte ganz im Grafikspeicher; darunter teilt PolyStrata auf.
  else if (plan.family === 'qwen4' && gpu.vramBytes < VRAM_24) add('vram', 'ok', 'vram.okPartial', { gb: gb(gpu.vramBytes), model: plan.label })
  else add('vram', 'ok', 'vram.ok', { gb: gb(gpu.vramBytes), model: plan.label })

  // Inkling liegt ganz auf der Karte; der Arbeitsspeicher trägt nur Laufzeit und Ladevorgang.
  // Unter 16 GB ist das laut Doku nicht belegt — warnen, nicht sperren. Qwen 4 hält dagegen seine
  // Wortfolgen-Tabelle (11,5 GB) und, was nicht auf die Karte passt, im Arbeitsspeicher.
  // Karte reicht für Qwen 4, der Arbeitsspeicher nicht: sagen, warum es bei Inkling bleibt.
  if (plan?.family === 'qwen4') add('ram', 'ok', 'ram.okQwen4', { gb: gb(facts.ramBytes) })
  else if (facts.ramBytes < RAM_16) add('ram', 'warn', 'ram.low', { gb: gb(facts.ramBytes) })
  else if (gpu.vramBytes >= VRAM_16 && facts.ramBytes < RAM_32) add('ram', 'ok', 'ram.okNoQwen4', { gb: gb(facts.ramBytes) })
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

// ── Vermerk: was diese App zuletzt eingerichtet hat ──

/**
 * Liegt als `mindgraph-setup.json` neben dem Programmordner. Ohne ihn wüsste die App nach einem
 * Wechsel der Empfehlung (Inkling → Qwen 4) oder des festen Stands nicht, dass der vorhandene
 * Ordner ein anderes Modell bzw. ein älteres PolyStrata enthält, und böte nur „Starten“ an.
 */
export interface PolystrataMarker {
  tag: string
  family: string
  size: string
}

export function parsePolystrataMarker(text: string | null | undefined): PolystrataMarker | null {
  if (!text) return null
  try {
    const v = JSON.parse(text) as Record<string, unknown>
    if (typeof v?.tag !== 'string' || typeof v.family !== 'string' || typeof v.size !== 'string') return null
    return { tag: v.tag, family: v.family, size: v.size }
  } catch {
    return null
  }
}

/** Stand des vorhandenen Programmordners. Ohne Vermerk: der Stand, den ältere App-Versionen luden. */
export function installedPolystrataTag(marker: PolystrataMarker | null): string {
  return marker?.tag ?? POLYSTRATA_LEGACY_TAG
}

/**
 * Ist das Modell aus dem Plan schon eingerichtet? Ohne Vermerk gilt ein vorhandener Ordner als
 * Inkling-Einrichtung — etwas anderes konnten App-Versionen ohne Vermerk nicht einrichten.
 */
export function plannedModelInstalled(programPresent: boolean, marker: PolystrataMarker | null, plan: PolystrataModelPlan | null): boolean {
  if (!programPresent || !plan) return false
  if (!marker) return plan.family === 'inkling'
  return marker.family === plan.family && marker.size === plan.size
}
