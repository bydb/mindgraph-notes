// Welches Programm hinter dem OpenAI-kompatiblen lokalen Weg (`ollama.backend: 'lm-studio'`) steht.
//
// LM Studio, PolyStrata und llama.cpp (`llama-server`) sprechen dieselbe Schnittstelle; der
// Datenweg ist derselbe. `ollama.localServer` unterscheidet nur Name und Port-Vorgabe. Bis 12/2026
// hieß der Weg überall „LM Studio“, auch wenn llama.cpp dahinterstand (GUI-Test 11.12.2026 mit
// Qwen4-35B-A3B) — der Name kommt deshalb zentral von hier.

export type LocalServerKind = 'lmstudio' | 'polystrata' | 'llamacpp'

/** Port, auf dem `llama-server` ohne `--port` lauscht. */
export const LLAMACPP_DEFAULT_PORT = 8080
export const LLAMACPP_REPO_URL = 'https://github.com/ggml-org/llama.cpp'

const NAMES: Record<LocalServerKind, string> = {
  lmstudio: 'LM Studio',
  polystrata: 'PolyStrata',
  llamacpp: 'llama.cpp'
}

/** Anzeigename des OpenAI-kompatiblen Servers. Fehlt die Angabe oder ist sie unbekannt: LM Studio. */
export function localServerName(kind: string | undefined): string {
  return NAMES[kind as LocalServerKind] ?? NAMES.lmstudio
}

/** Anzeigename der gewählten lokalen Laufzeit, einschließlich Ollama. */
export function localRuntimeName(backend: string | undefined, kind: string | undefined): string {
  return backend === 'lm-studio' || backend === 'lmstudio' ? localServerName(kind) : 'Ollama'
}

/**
 * Kontextfenster aus der Antwort von llama.cpps `GET /props` lesen.
 *
 * `default_generation_settings.n_ctx` ist das Fenster EINES Slots (bei `--parallel 4` ein Viertel
 * von `-c`) — genau die Grenze, die eine einzelne Anfrage trifft. Alles andere (fremder Dienst,
 * LM Studio ohne `/props`, unsinniger Wert) ergibt null: unbekannt ist nicht null Token.
 */
export function parseLlamaCppProps(data: unknown): number | null {
  if (!data || typeof data !== 'object') return null
  const settings = (data as { default_generation_settings?: unknown }).default_generation_settings
  if (!settings || typeof settings !== 'object') return null
  const n = (settings as { n_ctx?: unknown }).n_ctx
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 512 || n > 16_777_216) return null
  return n
}
