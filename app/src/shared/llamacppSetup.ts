// Empfehlung „welches lokale Modell passt auf diesen Rechner“ und Ein-Klick-Einrichtung von llama.cpp.
//
// Pur und getestet; was den Rechner anfasst, steht in main/llamacpp/ipc.ts. Die Empfehlung nennt
// nur, was gemessen ist oder vom Hersteller der Fassung ausdrücklich so angegeben wird — und sagt,
// welches von beidem gilt (`measured`). Messung: 11.12.2026, M2 Max 32 GB, llama.cpp 1.1.1,
// siehe .claude/rules/local-servers.md.
import { LLAMACPP_DEFAULT_PORT } from './localServer'

export const LLAMACPP_HF_REPO = 'unsloth/Qwen4-35B-A3B-GGUF'
/** Name, unter dem der Server das Modell meldet — fest, damit die App es nach dem Start wiederfindet. */
export const LLAMACPP_MODEL_ALIAS = 'qwen4-35b-a3b'

export interface LocalSetupFacts {
  platform: string
  arch: string
  totalRamBytes: number
}

export interface LlamaCppPlan {
  /** Fassung im Hugging-Face-Paket, z.B. UD-IQ4_XS. */
  variant: 'UD-IQ4_XS' | 'UD-Q4_K_XL'
  downloadGb: number
  /** true = auf dieser Geräteklasse selbst gemessen, false = Angabe des Herstellers der Fassung. */
  measured: boolean
}

export type LocalRecommendation =
  | { runtime: 'llamacpp'; model: string; plan: LlamaCppPlan }
  | { runtime: 'polystrata' }
  /** `model` null = kein einzelnes Modell gemessen; die Eignungsübersicht in den Einstellungen hilft weiter. */
  | { runtime: 'ollama'; model: string | null; reason: 'small-mac' | 'intel-mac' | 'other' }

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
  return { runtime: 'ollama', model: ramGb >= 15 ? null : SMALL_OLLAMA_MODEL, reason: 'other' }
}

/** Feste Startangaben. Nichts davon kommt aus dem Renderer. */
export function llamacppServeArgs(plan: LlamaCppPlan): string[] {
  return [
    '-hf', `${LLAMACPP_HF_REPO}:${plan.variant}`,
    '--alias', LLAMACPP_MODEL_ALIAS,
    // Die große Nachschlagetabelle bleibt auf der SSD — sonst passt das Modell nicht in den Speicher.
    '--load-mode', 'mmap', '--lazy-mode', 'on', '-ot', 'per_layer_token_embd=CPU',
    '-c', '32768', '--parallel', '1',
    '--host', '127.0.0.1', '--port', String(LLAMACPP_DEFAULT_PORT),
    // Eingebauter Beschleuniger: +23 % Schreibtempo bei gleichen Ergebnissen (gemessen 11.12.2026).
    '--spec-type', 'draft-mtp', '--spec-draft-n-max', '2'
  ]
}

export function llamacppCommandLine(plan: LlamaCppPlan): string {
  return `llama-server ${llamacppServeArgs(plan).join(' ')}`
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
/** Unterordner neben dem Skript, in den das Programmpaket entpackt wird. */
export const LLAMACPP_LOCAL_DIR = 'llama'

/**
 * Skript für das sichtbare Terminal-Fenster (macOS). Nimmt ein vorhandenes `llama-server`
 * (Homebrew) oder lädt sonst das feste Programmpaket von GitHub, prüft dessen SHA-256 und entpackt
 * es neben das Skript — ohne Homebrew, ohne Administratorrechte. Danach lädt llama.cpp beim ersten
 * Start das Modell und bleibt als Server offen. Fenster schließen = Server aus.
 * Die Angaben sind fest; es wird kein Text von außen eingesetzt.
 */
export function llamacppStartScript(plan: LlamaCppPlan): string {
  const args = llamacppServeArgs(plan).join(' ')
  return `#!/bin/bash
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
HERE="$(cd "$(dirname "$0")" && pwd)"
stop() { echo; echo "$1"; read -r -p "Eingabetaste zum Schliessen " _; exit 1; }
echo "MindGraph Notes · llama.cpp einrichten und starten"
echo "Dieses Fenster ist der Modellserver. Offen lassen; Schliessen beendet ihn."
echo
SERVER="$(command -v llama-server 2>/dev/null)"
if [ -z "$SERVER" ]; then
  SERVER="$(/usr/bin/find "$HERE/${LLAMACPP_LOCAL_DIR}" -name llama-server -type f 2>/dev/null | head -1)"
fi
if [ -z "$SERVER" ]; then
  echo "llama.cpp wird geladen (Stand ${LLAMACPP_TAG}, etwa 17 MB) ..."
  ARCHIVE="$HERE/${LLAMACPP_MAC_ARCHIVE}"
  /usr/bin/curl -fL --retry 3 -o "$ARCHIVE" "${LLAMACPP_MAC_URL}" || stop "Der Download von llama.cpp ist fehlgeschlagen. Bitte die Internetverbindung pruefen und erneut auf Einrichten klicken."
  echo "${LLAMACPP_MAC_SHA256}  $ARCHIVE" | /usr/bin/shasum -a 256 -c - >/dev/null 2>&1 || { rm -f "$ARCHIVE"; stop "Die geladene Datei stimmt nicht mit der erwarteten Pruefsumme ueberein und wurde geloescht."; }
  mkdir -p "$HERE/${LLAMACPP_LOCAL_DIR}"
  /usr/bin/tar -xzf "$ARCHIVE" -C "$HERE/${LLAMACPP_LOCAL_DIR}" || stop "Das Entpacken ist fehlgeschlagen."
  rm -f "$ARCHIVE"
  SERVER="$(/usr/bin/find "$HERE/${LLAMACPP_LOCAL_DIR}" -name llama-server -type f | head -1)"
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

export interface LlamaCppProbeResult {
  facts: LocalSetupFacts
  recommendation: LocalRecommendation
  /** Freier Plattenplatz im Benutzerordner, null = nicht lesbar. */
  freeDiskBytes: number | null
  /** llama-server gefunden? */
  installed: boolean
  port: number
  server: { reachable: boolean; models: string[] }
  command: string | null
}

export type LlamaCppActionResult = { ok: true } | { ok: false; error: string }
