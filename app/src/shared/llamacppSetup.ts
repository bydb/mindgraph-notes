// Empfehlung „welches lokale Modell passt auf diesen Rechner“ und Ein-Klick-Einrichtung von llama.cpp.
//
// Pur und getestet; was den Rechner anfasst, steht in main/llamacpp/ipc.ts. Die Empfehlung nennt
// nur, was gemessen ist oder vom Hersteller der Fassung ausdrücklich so angegeben wird — und sagt,
// welches von beidem gilt (`measured`). Messung: 11.12.2026, M2 Max 32 GB, llama.cpp 1.1.1,
// siehe .claude/rules/local-servers.md.
import { LLAMACPP_DEFAULT_PORT } from './localServer'
import { AGENT_CONTEXT_DEFAULT, AGENT_CONTEXT_STEPS, normalizeAgentContextSetting } from './agentContext'
import { driverMajor } from './polystrataSetup'
import { isNonGenerativeModel, isCloudModel } from './modelCompatibility'

/**
 * Welche in Ollama geladenen Modelle vor dem Start des llama.cpp-Servers freigegeben werden.
 *
 * Anlass (16.12.2026): Ollama hält ein Textmodell nach der letzten Anfrage noch minutenlang im
 * Speicher. Startete in dieser Zeit der llama.cpp-Server, lagen bei 32 GB rund 17 GB und rund
 * 20 GB gleichzeitig im Speicher. Einbettungs- und Bewertungsmodelle bleiben: sie sind klein und
 * werden bei llama.cpp weiter über Ollama gebraucht. Cloud-Modelle belegen hier keinen Speicher.
 */
export function ollamaModelsToRelease(loaded: readonly string[], keep: readonly string[] = []): string[] {
  const bare = (n: string) => n.trim().toLowerCase().replace(/:latest$/, '')
  const kept = new Set(keep.filter(n => typeof n === 'string' && n.trim() !== '').map(bare))
  return [...new Set(loaded.filter(name =>
    typeof name === 'string' && name.trim() !== '' &&
    !kept.has(bare(name)) && !isNonGenerativeModel(name) && !EMBEDDING_NAME.test(name) && !isCloudModel(name)
  ))]
}
// Einbettungsmodelle tragen „embed“ oft nicht im Namen (bge-m3). Angelehnt an die Auswahl
// des Suchmodells in den Einstellungen.
// Kurze Kürzel nur als eigener Namensteil — sonst bliebe ein Textmodell namens „longterm“ geladen (agy F32).
const EMBEDDING_NAME = /embed|minilm|rerank|paraphrase-multilingual|(?:^|[^a-z0-9])(?:bge|gte|e5)(?:[^a-z0-9]|$)/i

export const LLAMACPP_HF_REPO = 'unsloth/Qwen4-35B-A3B-GGUF'
/** Name, unter dem der Server das Modell meldet — fest, damit die App es nach dem Start wiederfindet. */
export const LLAMACPP_MODEL_ALIAS = 'qwen4-35b-a3b'

/** NVIDIA-Karte, wie `nvidia-smi` sie meldet (nur Linux ausgelesen). */
export interface LocalSetupGpu {
  name: string
  vramBytes: number
  /** z. B. „580.95“; leer = nicht lesbar. */
  driverVersion: string
}

export interface LocalSetupFacts {
  platform: string
  arch: string
  totalRamBytes: number
  /** Linux: die Karte mit dem meisten Grafikspeicher; null/fehlend = keine NVIDIA-Karte gefunden. */
  gpu?: LocalSetupGpu | null
}

/** Programmpaket von llama.cpp für Linux; die Zahl ist die CUDA-Fassung, für die es gebaut ist. */
export type LlamaCppLinuxBuild = 'cuda-13.5' | 'cuda-12.8'

export interface LlamaCppPlan {
  /** Fassung im Hugging-Face-Paket, z.B. UD-IQ4_XS. */
  variant: 'UD-IQ4_XS' | 'UD-Q4_K_XL'
  downloadGb: number
  /** true = auf dieser Geräteklasse selbst gemessen, false = Angabe des Herstellers der Fassung. */
  measured: boolean
  /** Nur Linux: welches Programmpaket zum Treiber der Karte passt. */
  linuxBuild?: LlamaCppLinuxBuild
}

export type LocalRecommendation =
  | { runtime: 'llamacpp'; model: string; plan: LlamaCppPlan }
  | { runtime: 'polystrata' }
  /** `model` null = kein einzelnes Modell gemessen; die Eignungsübersicht in den Einstellungen hilft weiter. */
  | { runtime: 'ollama'; model: string | null; reason: 'small-mac' | 'intel-mac' | 'linux-small' | 'linux-driver' | 'other' }

const GB = 1024 ** 3
/** Für Rechner mit wenig Arbeitsspeicher gemessen (Mail-Auswertung auf 8 GB). */
const SMALL_OLLAMA_MODEL = 'qwen3.5:4b'

/**
 * Apple-Chips: Die Grafikeinheit darf rund drei Viertel des Arbeitsspeichers nutzen. Bei 32 GB
 * passt deshalb nur die 20,5-GB-Fassung (die 24,7-GB-Fassung brach mit „Insufficient Memory“ ab).
 * Ab 48 GB passt die größere Fassung rechnerisch; das ist die Angabe von Unsloth, nicht gemessen.
 * Unter 32 GB bleibt es bei Ollama mit einem kleinen Modell. Schwelle 30 statt 32: Rechner melden
 * je nach Bauart etwas weniger als den Nennwert.
 */
export function recommendLocalSetup(facts: LocalSetupFacts): LocalRecommendation {
  const ramGb = facts.totalRamBytes / GB
  if (facts.platform === 'win32') return { runtime: 'polystrata' }
  if (facts.platform === 'darwin' && facts.arch === 'arm64') {
    if (ramGb >= 46) return { runtime: 'llamacpp', model: 'Qwen4-35B-A3B', plan: { variant: 'UD-Q4_K_XL', downloadGb: 36.2, measured: false } }
    if (ramGb >= 30) return { runtime: 'llamacpp', model: 'Qwen4-35B-A3B', plan: { variant: 'UD-IQ4_XS', downloadGb: 32, measured: true } }
    return { runtime: 'ollama', model: ramGb >= 15 ? null : SMALL_OLLAMA_MODEL, reason: 'small-mac' }
  }
  if (facts.platform === 'darwin') return { runtime: 'ollama', model: ramGb >= 15 ? null : SMALL_OLLAMA_MODEL, reason: 'intel-mac' }
  if (facts.platform === 'linux' && facts.arch === 'x64' && facts.gpu) {
    const small = { runtime: 'ollama' as const, model: ramGb >= 15 ? null : SMALL_OLLAMA_MODEL }
    if (!linuxQwen4Fits(facts.gpu.vramBytes, facts.totalRamBytes)) return { ...small, reason: 'linux-small' }
    const linuxBuild = llamacppLinuxBuildFor(facts.gpu.driverVersion)
    if (!linuxBuild) return { ...small, reason: 'linux-driver' }
    return { runtime: 'llamacpp', model: 'Qwen4-35B-A3B', plan: { variant: 'UD-IQ4_XS', downloadGb: 32, measured: false, linuxBuild } }
  }
  return { runtime: 'ollama', model: ramGb >= 15 ? null : SMALL_OLLAMA_MODEL, reason: 'other' }
}

// ── Linux mit NVIDIA-Karte (15.12.2026, Anlass: Schulung auf Linux-Mint-Rechnern) ──
//
// NICHT auf Linux gemessen. Dieselbe Fassung und dieselben Startangaben wie auf dem Mac; wie viel
// des Modells auf die Karte kommt, entscheidet llama.cpp beim Start selbst (`--fit on` ist die
// Vorgabe: was nicht in den Grafikspeicher passt, rechnet der Prozessor aus dem Arbeitsspeicher).
// Deshalb gibt es keine Einstellungen je Karte, nur die Frage „passt das Modell überhaupt“.

/** Kleinster Treiber, mit dem das CUDA-12-Paket läuft (NVIDIA: CUDA 12.x ab 525.60.13; 535 ist der erste verbreitete Zweig darüber). */
export const LLAMACPP_LINUX_MIN_DRIVER = 535
/** CUDA 13 verlangt Treiber 580 oder neuer (wie bei PolyStrata). */
const CUDA13_MIN_DRIVER = 580
// Eine 24-GB-Karte meldet 24 564 MiB; ein „16-GB-Rechner“ 15,x GiB Arbeitsspeicher.
const VRAM_24 = 23.5 * GB
const RAM_16 = 15 * GB
// Eine 12-GB-Karte meldet 12 282 MiB; ein „32-GB-Rechner“ 31,x GiB Arbeitsspeicher.
const VRAM_12 = 11.5 * GB
const RAM_32 = 30 * GB

/**
 * Passt Qwen 4 (17,5 GB Modell + 2,5 GB Bilddatei)? Entweder ganz auf eine 24-GB-Karte, oder auf
 * eine Karte ab 12 GB mit 32 GB Arbeitsspeicher für den Rest. Bei 12 GB liegt gut die Hälfte auf
 * der Karte, den Rest rechnet der Prozessor — bei diesem Modell tragbar, weil je Wort nur ein
 * kleiner Teil der Experten gebraucht wird. Die 12-GB-Stufe kam am 15.12.2026 dazu (Schulungsrechner
 * mit RTX 3500 Ada); PolyStrata verlangt für Qwen 4 weiter 16 GB (`qwen4Fits`). Nicht gemessen.
 */
export function linuxQwen4Fits(vramBytes: number, ramBytes: number): boolean {
  return (vramBytes >= VRAM_24 && ramBytes >= RAM_16) || (vramBytes >= VRAM_12 && ramBytes >= RAM_32)
}

/** Welches Programmpaket zum Treiber passt; null = Treiber zu alt oder nicht lesbar. */
export function llamacppLinuxBuildFor(driverVersion: string): LlamaCppLinuxBuild | null {
  const major = driverMajor(driverVersion)
  if (major === null || major < LLAMACPP_LINUX_MIN_DRIVER) return null
  return major >= CUDA13_MIN_DRIVER ? 'cuda-13.5' : 'cuda-12.8'
}

/**
 * Größtes Kontextfenster, mit dem die App llama.cpp startet. llama.cpp legt das Fenster beim Start
 * fest (`-c`), nicht je Anfrage — der Regler „Kontextfenster lokaler Läufe“ wirkt hier über einen
 * Neustart des Servers.
 *
 * Gemessen 13.12.2026, M2 Max 32 GB, UD-IQ4_XS: 65 536 läuft (60 927 Token in 109 s gelesen, 557
 * Token/s, Schreiben 51 statt 57 Token/s, rund 1 GB mehr Speicher). Mit 131 072 startet der Server
 * und meldet sich als bereit, aber JEDE Anfrage scheitert mit „Insufficient Memory“ der
 * Grafikeinheit. 98 304 ist nicht gemessen. Deshalb endet der Regler hier bei 65 536 — auch für
 * die größere Fassung ab 48 GB, die nicht gemessen ist. Vor dem Anheben messen (volles Fenster,
 * nicht nur der Start).
 */
export const LLAMACPP_CONTEXT_MAX = 65_536

/** Stufen des Reglers, die für llama.cpp wählbar sind. */
export function llamacppContextSteps(): number[] {
  return AGENT_CONTEXT_STEPS.filter(s => s <= LLAMACPP_CONTEXT_MAX)
}

/** Gespeicherte Einstellung → Fenster für den Serverstart: eine feste Stufe, nie über dem Maximum. */
export function llamacppContextFor(setting: unknown): number {
  const wanted = normalizeAgentContextSetting(setting)
  const steps = llamacppContextSteps().filter(s => s <= wanted)
  return steps.length ? steps[steps.length - 1] : AGENT_CONTEXT_DEFAULT
}

/** Feste Startangaben. Nichts davon kommt aus dem Renderer; `contextTokens` läuft durch `llamacppContextFor`. */
export function llamacppServeArgs(plan: LlamaCppPlan, contextTokens: unknown = AGENT_CONTEXT_DEFAULT): string[] {
  return [
    '-hf', `${LLAMACPP_HF_REPO}:${plan.variant}`,
    '--alias', LLAMACPP_MODEL_ALIAS,
    // Die große Nachschlagetabelle bleibt auf der SSD — sonst passt das Modell nicht in den Speicher.
    '--load-mode', 'mmap', '--lazy-mode', 'on', '-ot', 'per_layer_token_embd=CPU',
    '-c', String(llamacppContextFor(contextTokens)), '--parallel', '1',
    '--host', '127.0.0.1', '--port', String(LLAMACPP_DEFAULT_PORT),
    // Eingebauter Beschleuniger: +23 % Schreibtempo bei gleichen Ergebnissen (gemessen 11.12.2026).
    '--spec-type', 'draft-mtp', '--spec-draft-n-max', '2'
  ]
}

export function llamacppCommandLine(plan: LlamaCppPlan, contextTokens: unknown = AGENT_CONTEXT_DEFAULT): string {
  return `llama-server ${llamacppServeArgs(plan, contextTokens).join(' ')}`
}

/**
 * Fester Stand von llama.cpp — derselbe Build, mit dem gemessen wurde (Homebrew 1.1.1 = b12977).
 * Nie „der neueste“: Schalter wie `--lazy-mode` ändern sich zwischen Ständen. Prüfsumme laut
 * GitHub-Veröffentlichung; beim Anheben beides zusammen ändern und einmal durchlaufen lassen.
 */
export const LLAMACPP_TAG = 'b12977'
export const LLAMACPP_MAC_ARCHIVE = `llama-${LLAMACPP_TAG}-bin-macos-arm64.tar.gz`
export const LLAMACPP_MAC_URL = `https://github.com/ggml-org/llama.cpp/releases/download/${LLAMACPP_TAG}/${LLAMACPP_MAC_ARCHIVE}`
export const LLAMACPP_MAC_SHA256 = '3eca6041c3a4e1a42c56136c34b88c55f5dc52028b8947f3e688548de1d7b1c9'
/**
 * Ordner neben dem Skript, in den das Programmpaket entpackt wird — je Stand ein eigener
 * Unterordner. Ohne die Stand-Nummer startete nach dem Anheben von `LLAMACPP_TAG` weiter das alte
 * Programm mit den neuen Schaltern (agy F01).
 */
export const LLAMACPP_LOCAL_DIR = 'llama'
export const LLAMACPP_LOCAL_BUILD_DIR = `${LLAMACPP_LOCAL_DIR}/${LLAMACPP_TAG}`
/**
 * 1.4.26 entpackte ohne Stand-Ordner direkt nach `llama/`, und zwar genau diesen Stand. Solange
 * `LLAMACPP_TAG` noch derselbe ist, gilt dieser Altbestand weiter — sonst startete der Server nach
 * dem Update nicht mehr mit (agy F20). Mit dem nächsten Stand entfällt die Ausnahme von selbst.
 */
export const LLAMACPP_LEGACY_LAYOUT_TAG = 'b12977'
export const llamacppLegacyLayoutValid = (): boolean => LLAMACPP_TAG === LLAMACPP_LEGACY_LAYOUT_TAG
/** Die beiden festen Homebrew-Orte. Nicht der ganze Suchpfad des Nutzers (agy F01). */
export const LLAMACPP_BINARY_PLACES = ['/opt/homebrew/bin/llama-server', '/usr/local/bin/llama-server'] as const

/** Für die Shell: unverdächtige Angaben bleiben lesbar, alles andere kommt in einfache Anführungszeichen. */
export function shellQuote(arg: string): string {
  return /^[A-Za-z0-9_./:=,@%+-]+$/.test(arg) ? arg : `'${arg.replace(/'/g, `'\\''`)}'`
}

/**
 * Skript für das sichtbare Terminal-Fenster (macOS). Nimmt ein vorhandenes `llama-server`
 * (Homebrew) oder lädt sonst das feste Programmpaket von GitHub, prüft dessen SHA-256 und entpackt
 * es neben das Skript — ohne Homebrew, ohne Administratorrechte. Danach lädt llama.cpp beim ersten
 * Start das Modell und bleibt als Server offen. Fenster schließen = Server aus.
 * Die Angaben sind fest; es wird kein Text von außen eingesetzt.
 */
export function llamacppStartScript(plan: LlamaCppPlan, contextTokens: unknown = AGENT_CONTEXT_DEFAULT): string {
  const args = llamacppServeArgs(plan, contextTokens).map(shellQuote).join(' ')
  const places = LLAMACPP_BINARY_PLACES.map(shellQuote).join(' ')
  return `#!/bin/bash
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
HERE="$(cd "$(dirname "$0")" && pwd)"
stop() { echo; echo "$1"; read -r -p "Eingabetaste zum Schliessen " _; exit 1; }
echo "MindGraph Notes · llama.cpp einrichten und starten"
echo "Dieses Fenster ist der Modellserver. Offen lassen; Schliessen beendet ihn."
echo
LOCAL="$HERE/${LLAMACPP_LOCAL_BUILD_DIR}"
SERVER=""
for P in ${places}; do
  if [ -x "$P" ]; then SERVER="$P"; break; fi
done
if [ -z "$SERVER" ]; then
  SERVER="$(/usr/bin/find "$LOCAL" -name llama-server -type f -perm -u+x 2>/dev/null | head -1)"
fi
${llamacppLegacyLayoutValid() ? `# Altbestand aus 1.4.26 (ohne Stand-Ordner, derselbe Stand): weiterverwenden.
if [ -z "$SERVER" ]; then
  SERVER="$(/usr/bin/find "$HERE/${LLAMACPP_LOCAL_DIR}" -name llama-server -type f -perm -u+x -not -path "*/.entpacken-*" 2>/dev/null | head -1)"
fi
` : ''}if [ -z "$SERVER" ]; then
  echo "llama.cpp wird geladen (Stand ${LLAMACPP_TAG}, etwa 17 MB) ..."
  ARCHIVE="$HERE/${LLAMACPP_MAC_ARCHIVE}"
  /usr/bin/curl -fL --retry 3 -o "$ARCHIVE" "${LLAMACPP_MAC_URL}" || stop "Der Download von llama.cpp ist fehlgeschlagen. Bitte die Internetverbindung pruefen und erneut auf Einrichten klicken."
  echo "${LLAMACPP_MAC_SHA256}  $ARCHIVE" | /usr/bin/shasum -a 256 -c - >/dev/null 2>&1 || { rm -f "$ARCHIVE"; stop "Die geladene Datei stimmt nicht mit der erwarteten Pruefsumme ueberein und wurde geloescht."; }
  # Erst in einen Zwischenordner, dann umbenennen: ein abgebrochenes Entpacken hinterlaesst
  # keinen halben Ordner, der als eingerichtet gilt.
  TMP="$HERE/${LLAMACPP_LOCAL_DIR}/.entpacken-$$"
  rm -rf "$TMP"
  mkdir -p "$TMP"
  /usr/bin/tar -xzf "$ARCHIVE" -C "$TMP" || { rm -rf "$TMP"; stop "Das Entpacken ist fehlgeschlagen."; }
  rm -f "$ARCHIVE"
  # Erst pruefen, dann ablegen: ein Paket ohne Programm darf nicht als eingerichtet gelten.
  if [ -z "$(/usr/bin/find "$TMP" -name llama-server -type f -perm -u+x | head -1)" ]; then
    rm -rf "$TMP"
    stop "llama-server wurde im geladenen Paket nicht gefunden."
  fi
  rm -rf "$LOCAL"
  mv "$TMP" "$LOCAL" || stop "Das Programmpaket konnte nicht abgelegt werden."
  SERVER="$(/usr/bin/find "$LOCAL" -name llama-server -type f -perm -u+x | head -1)"
  [ -n "$SERVER" ] || stop "llama-server wurde im geladenen Paket nicht gefunden."
fi
echo "Beim ersten Start wird das Modell geladen (etwa ${plan.downloadGb.toLocaleString('de-DE')} GB). Das dauert je nach Leitung."
echo
# Bricht die Verbindung beim Laden ab, beendet sich llama-server mit einem Fehler. Dann von selbst
# neu ansetzen (real, 09.12.2026: acht Anläufe für 69 GB) — aber begrenzt, damit ein echter Fehler
# nicht endlos wiederholt wird. 130 = vom Nutzer mit Ctrl-C beendet.
TRY=1
while true; do
  "$SERVER" ${args}
  CODE=$?
  if [ "$CODE" -eq 0 ] || [ "$CODE" -eq 130 ] || [ "$TRY" -ge 8 ]; then break; fi
  TRY=$((TRY + 1))
  echo
  echo "llama-server wurde mit Fehler $CODE beendet. Versuch $TRY von 8 in 15 Sekunden ..."
  sleep 15
done
echo
read -r -p "Der Server wurde beendet. Eingabetaste zum Schliessen " _
`
}

export interface LlamaCppDownload { file: string; sha256: string; mb: number }
/**
 * Linux braucht je Stand zwei Pakete: das Programm und die CUDA-Laufzeitbibliotheken dazu
 * (`cudart-…`), damit auf dem Rechner kein CUDA installiert sein muss — nur der NVIDIA-Treiber.
 * Prüfsummen laut GitHub-Veröffentlichung von `LLAMACPP_TAG`; beim Anheben alle vier mit ändern.
 */
export const LLAMACPP_LINUX_PACKAGES: Record<LlamaCppLinuxBuild, { program: LlamaCppDownload; runtime: LlamaCppDownload }> = {
  'cuda-13.5': {
    program: { file: `llama-${LLAMACPP_TAG}-bin-ubuntu-cuda-13.5-x64.tar.gz`, sha256: '2681e4e0c6ce86cd6ff90130b830a8afbeeb8da66ecb31003c22fd9b3e12b043', mb: 234 },
    runtime: { file: `cudart-llama-${LLAMACPP_TAG}-bin-ubuntu-cuda-13.5-x64.tar.gz`, sha256: '3be25df1d65371c4d7bba014ed12b8c4f2fcc557c3df2202b781503b6b876ba2', mb: 444 }
  },
  'cuda-12.8': {
    program: { file: `llama-${LLAMACPP_TAG}-bin-ubuntu-cuda-12.8-x64.tar.gz`, sha256: '894a5a682bf6dd95782b2f3225da8eb042ec99dc1d934b0d6d8ac1088a2b9ef9', mb: 230 },
    runtime: { file: `cudart-llama-${LLAMACPP_TAG}-bin-ubuntu-cuda-12.8-x64.tar.gz`, sha256: '55bdcd57443b431f9397a7256dc9d292ceb9b001e452405be0d72662bc948964', mb: 594 }
  }
}
export const LLAMACPP_RELEASE_BASE = `https://github.com/ggml-org/llama.cpp/releases/download/${LLAMACPP_TAG}`
/** Ordner des entpackten Linux-Pakets: je Stand UND CUDA-Fassung einer (ein Treiberwechsel lädt das passende neu). */
export const llamacppLinuxBuildDir = (build: LlamaCppLinuxBuild): string => `${LLAMACPP_LOCAL_DIR}/${LLAMACPP_TAG}-${build}`
export const LLAMACPP_LINUX_SCRIPT_NAME = 'MindGraph-llama-cpp-starten.sh'

/**
 * Skript für das sichtbare Terminal-Fenster unter Linux (x64, NVIDIA). Lädt das feste
 * Programmpaket samt CUDA-Bibliotheken von GitHub, prüft beide SHA-256 und entpackt sie neben das
 * Skript — ohne Paketverwaltung, ohne Administratorrechte. Ein `llama-server` aus dem Suchpfad wird
 * bewusst NICHT genommen: es kann ohne CUDA gebaut sein und rechnete dann still auf dem Prozessor.
 * Die Angaben sind fest; es wird kein Text von außen eingesetzt.
 */
export function llamacppLinuxStartScript(plan: LlamaCppPlan, contextTokens: unknown = AGENT_CONTEXT_DEFAULT): string {
  const build = plan.linuxBuild
  if (!build) throw new Error('llamacppLinuxStartScript: Plan ohne Linux-Paket')
  const pkg = LLAMACPP_LINUX_PACKAGES[build]
  const args = llamacppServeArgs(plan, contextTokens).map(shellQuote).join(' ')
  const totalMb = pkg.program.mb + pkg.runtime.mb
  return `#!/bin/bash
HERE="$(cd "$(dirname "$0")" && pwd)"
stop() { echo; echo "$1"; read -r -p "Eingabetaste zum Schliessen " _; exit 1; }
echo "MindGraph Notes · llama.cpp einrichten und starten"
echo "Dieses Fenster ist der Modellserver. Offen lassen; Schliessen beendet ihn."
echo
LOCAL="$HERE/${llamacppLinuxBuildDir(build)}"
SERVER="$(find "$LOCAL" -name llama-server -type f -perm -u+x 2>/dev/null | head -1)"
# Laden mit curl oder wget (Linux Mint bringt nur wget mit); beide setzen einen Abbruch fort.
fetch() {
  if command -v curl >/dev/null 2>&1; then curl -fL --retry 3 -C - -o "$2" "$1"
  else wget -c -O "$2" "$1"; fi
}
# $1 = Dateiname, $2 = erwartete SHA-256, $3 = Zielordner
load() {
  ARCHIVE="$HERE/$1"
  fetch "${LLAMACPP_RELEASE_BASE}/$1" "$ARCHIVE" || { rm -rf "$3"; stop "Der Download von $1 ist fehlgeschlagen. Bitte die Internetverbindung pruefen und erneut auf Einrichten klicken."; }
  echo "$2  $ARCHIVE" | sha256sum -c - >/dev/null 2>&1 || { rm -f "$ARCHIVE"; rm -rf "$3"; stop "Die geladene Datei $1 stimmt nicht mit der erwarteten Pruefsumme ueberein und wurde geloescht."; }
  # Auch nach misslungenem Entpacken weg damit: eine vollstaendige Datei laesst sich nicht "fortsetzen".
  tar -xzf "$ARCHIVE" -C "$3" || { rm -f "$ARCHIVE"; rm -rf "$3"; stop "Das Entpacken von $1 ist fehlgeschlagen."; }
  rm -f "$ARCHIVE"
}
if [ -z "$SERVER" ]; then
  command -v curl >/dev/null 2>&1 || command -v wget >/dev/null 2>&1 || stop "Weder curl noch wget gefunden. Bitte eines davon installieren (sudo apt install curl) und erneut auf Einrichten klicken."
  command -v nvidia-smi >/dev/null 2>&1 || echo "Hinweis: nvidia-smi wurde nicht gefunden. Ohne NVIDIA-Treiber rechnet das Modell nur auf dem Prozessor."
  echo "llama.cpp wird geladen (Stand ${LLAMACPP_TAG}, ${build.replace('cuda-', 'CUDA ')}, zwei Pakete, zusammen etwa ${totalMb} MB) ..."
  # Erst in einen Zwischenordner, dann umbenennen: ein abgebrochenes Entpacken hinterlaesst
  # keinen halben Ordner, der als eingerichtet gilt.
  TMP="$HERE/${LLAMACPP_LOCAL_DIR}/.entpacken-$$"
  rm -rf "$TMP"
  mkdir -p "$TMP"
  load "${pkg.program.file}" "${pkg.program.sha256}" "$TMP"
  load "${pkg.runtime.file}" "${pkg.runtime.sha256}" "$TMP"
  if [ -z "$(find "$TMP" -name llama-server -type f -perm -u+x | head -1)" ]; then
    rm -rf "$TMP"
    stop "llama-server wurde im geladenen Paket nicht gefunden."
  fi
  rm -rf "$LOCAL"
  mv "$TMP" "$LOCAL" || stop "Das Programmpaket konnte nicht abgelegt werden."
  SERVER="$(find "$LOCAL" -name llama-server -type f -perm -u+x | head -1)"
  [ -n "$SERVER" ] || stop "llama-server wurde im geladenen Paket nicht gefunden."
fi
# Programm und CUDA-Bibliotheken liegen je nach Paket in verschiedenen Unterordnern: alle Ordner
# mit Bibliotheken in den Suchweg, und nur die (kein fremder Weg aus der Umgebung der App).
LD_LIBRARY_PATH="$(find "$LOCAL" -name '*.so*' -exec dirname {} \\; | sort -u | paste -sd: -)"
export LD_LIBRARY_PATH
echo "Beim ersten Start wird das Modell geladen (etwa ${plan.downloadGb.toLocaleString('de-DE')} GB). Das dauert je nach Leitung."
echo
# Bricht die Verbindung beim Laden ab, beendet sich llama-server mit einem Fehler. Dann von selbst
# neu ansetzen, aber begrenzt. 130 = vom Nutzer mit Ctrl-C beendet.
TRY=1
while true; do
  "$SERVER" ${args}
  CODE=$?
  if [ "$CODE" -eq 0 ] || [ "$CODE" -eq 130 ] || [ "$TRY" -ge 8 ]; then break; fi
  TRY=$((TRY + 1))
  echo
  echo "llama-server wurde mit Fehler $CODE beendet. Versuch $TRY von 8 in 15 Sekunden ..."
  sleep 15
done
echo
read -r -p "Der Server wurde beendet. Eingabetaste zum Schliessen " _
`
}

/**
 * Terminal-Programme, in dieser Reihenfolge versucht, mit den Angaben, um `/bin/bash <Skript>`
 * darin zu starten. `x-terminal-emulator` ist unter Debian, Ubuntu und Mint das eingestellte
 * Standard-Terminal.
 */
export const LINUX_TERMINALS: ReadonlyArray<{ program: string; args: (script: string) => string[] }> = [
  { program: 'x-terminal-emulator', args: s => ['-e', '/bin/bash', s] },
  { program: 'gnome-terminal', args: s => ['--', '/bin/bash', s] },
  { program: 'konsole', args: s => ['-e', '/bin/bash', s] },
  { program: 'xfce4-terminal', args: s => ['-x', '/bin/bash', s] },
  { program: 'xterm', args: s => ['-e', '/bin/bash', s] }
]

/** Auf welchen Plattformen die App llama.cpp selbst einrichtet und startet. */
export const llamacppSetupSupported = (platform: string): boolean => platform === 'darwin' || platform === 'linux'

export interface LlamaCppProbeResult {
  facts: LocalSetupFacts
  recommendation: LocalRecommendation
  /** Freier Plattenplatz im Benutzerordner, null = nicht lesbar. */
  freeDiskBytes: number | null
  /** llama-server gefunden? */
  installed: boolean
  port: number
  /**
   * `loading`: llama-server lauscht schon, lädt aber noch sein Modell (HTTP 503 „Loading model“).
   * `foreign`: auf dem Port antwortet etwas, das kein Modellserver ist (anderer Statuscode,
   * kein JSON, 503 ohne den llama.cpp-Text).
   */
  server: { reachable: boolean; models: string[]; loading?: boolean; foreign?: boolean }
  command: string | null
  /** Fenster, mit dem der laufende Server gestartet wurde (aus `/props`); null = läuft nicht oder nennt keines. */
  contextRunning?: number | null
  /** Fenster laut gespeicherter Einstellung, auf die für llama.cpp wählbaren Stufen gebracht. */
  contextWanted?: number
}

/**
 * Ist das unser Server? Nur dann darf die App ihn für einen Neustart beenden. `args` = Befehlszeile
 * des Prozesses, der auf dem Port lauscht. Verlangt das Programm `llama-server` und unseren festen
 * Modellnamen — ein fremder llama-server oder ein anderes Programm auf dem Port bleibt unangetastet.
 */
export function isOwnLlamaCppProcess(args: string): boolean {
  const line = args.trim()
  // Programm = alles vor dem ersten Schalter. Der Pfad darf Leerzeichen enthalten: das von der App
  // geladene Programm liegt unter „Application Support/MindGraph Notes/llamacpp/…“.
  const firstFlag = line.search(/\s-/)
  const program = firstFlag < 0 ? line : line.slice(0, firstFlag)
  if (!/(^|\/)llama-server$/.test(program)) return false
  return new RegExp(`\\s--alias\\s+${LLAMACPP_MODEL_ALIAS}(\\s|$)`).test(line)
}

/** Ist `args` die Befehlszeile unseres Startskripts (Terminal-Fenster)? Es startet den Server sonst neu. */
export function isOwnLlamaCppScript(args: string): boolean {
  if (!/(^|\s)(\/(usr\/)?bin\/)?(ba)?sh\s/.test(args)) return false
  return args.includes(`/llamacpp/${LLAMACPP_SCRIPT_NAME}`) || args.includes(`/llamacpp/${LLAMACPP_LINUX_SCRIPT_NAME}`)
}

export const LLAMACPP_SCRIPT_NAME = 'MindGraph-llama-cpp-starten.command'

/**
 * Was ein Klick auf „Einrichten“ bzw. das Mitstarten tun darf:
 * - `connected`: unser Server läuft schon — nichts starten.
 * - `loading`: unser Fenster ist schon offen und lädt — kein zweites öffnen (agy F02).
 * - `foreign`: auf dem Port antwortet ein anderes Programm (PolyStrata, ein fremder Dienst) —
 *   nicht „fertig“ melden, sondern sagen, was los ist (agy F03).
 * - `start`: Skript schreiben und öffnen.
 */
export type LlamaCppSetupStep = 'connected' | 'loading' | 'foreign' | 'start'
export function llamacppSetupStep(server: LlamaCppProbeResult['server']): LlamaCppSetupStep {
  if (server.reachable) return server.models.includes(LLAMACPP_MODEL_ALIAS) ? 'connected' : 'foreign'
  if (server.foreign) return 'foreign'
  return server.loading ? 'loading' : 'start'
}

/**
 * Antwort von `GET /v1/models` auf dem llama.cpp-Port einordnen (pur, getestet). `text` = Körper.
 * Verbindung abgelehnt oder Zeitüberschreitung wird vom Aufrufer als „nichts da“ behandelt.
 */
export function classifyLlamaCppProbe(status: number, text: string): LlamaCppProbeResult['server'] {
  if (status === 503) {
    // llama.cpp: {"error":{"message":"Loading model",...}}. Ein fremdes 503 ist kein Laden (agy F18).
    return /loading model/i.test(text) ? { reachable: false, models: [], loading: true } : { reachable: false, models: [], foreign: true }
  }
  if (status < 200 || status >= 300) return { reachable: false, models: [], foreign: true }
  let data: unknown
  try { data = (JSON.parse(text) as { data?: unknown }).data } catch { return { reachable: false, models: [], foreign: true } }
  if (!Array.isArray(data)) return { reachable: false, models: [], foreign: true }
  const models = data
    .map(m => (m && typeof m === 'object' ? (m as { id?: unknown }).id : null))
    .filter((id): id is string => typeof id === 'string')
  return { reachable: true, models }
}

/**
 * Was die Empfehlungskarte zeigt, wenn llama.cpp mit unserem Modell schon gewählt ist (pur, getestet).
 * `up` heißt: unser Modell antwortet — ein erreichbarer Server mit anderem Modell ist nicht „verbunden“
 * (agy F36). `loading` ist kein „läuft nicht“ (F37).
 */
export type LlamaCppChosenState = 'up' | 'loading' | 'down' | 'port-busy' | 'other-model'
export function llamacppChosenState(server: LlamaCppProbeResult['server']): LlamaCppChosenState {
  if (server.reachable) return server.models.includes(LLAMACPP_MODEL_ALIAS) ? 'up' : 'other-model'
  if (server.foreign) return 'port-busy'
  return server.loading ? 'loading' : 'down'
}

export type LlamaCppActionResult = { ok: true } | { ok: false; error: string }
