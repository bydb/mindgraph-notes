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
  return isLocalServerBackend(backend) ? localServerName(kind) : 'Ollama'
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

/**
 * Weist sich die Antwort von `GET /props` als llama.cpp-Server mit lokaler Modelldatei aus?
 *
 * llama.cpp nennt dort den Pfad der geladenen GGUF-Datei und seinen Build-Stand. LM Studio
 * antwortet auf `/props` mit einem Fehlerobjekt, ein fremder Dienst gar nicht in dieser Form —
 * beides ergibt null. Ob die Datei wirklich auf diesem Rechner liegt, prüft der Aufrufer im Main
 * (`verifyLlamaCppLocal`); hier steht nur die Formprüfung (pur, getestet).
 */
export function parseLlamaCppIdentity(data: unknown): { modelPath: string; build: string; modelAlias?: string } | null {
  if (parseLlamaCppProps(data) === null) return null
  const d = data as { model_path?: unknown; build_info?: unknown; model_alias?: unknown }
  if (typeof d.model_path !== 'string' || typeof d.build_info !== 'string') return null
  const modelPath = d.model_path
  // Absoluter Pfad (POSIX oder Windows-Laufwerk) auf eine GGUF-Datei, keine Adresse.
  const absolute = modelPath.startsWith('/') || /^[A-Za-z]:[\\/]/.test(modelPath)
  if (!absolute || modelPath.includes('://') || !/\.gguf$/i.test(modelPath) || modelPath.length > 4096) return null
  if (!d.build_info.trim() || d.build_info.length > 200) return null
  const modelAlias = typeof d.model_alias === 'string' && d.model_alias.trim() ? d.model_alias.trim() : undefined
  return { modelPath, build: d.build_info, ...(modelAlias ? { modelAlias } : {}) }
}

/**
 * Ist `model` das Modell, das der llama.cpp-Server nach eigener Auskunft geladen hat?
 * Verglichen wird mit dem Aliasnamen, dem ganzen Pfad und dem Dateinamen (mit und ohne Endung).
 * Ein anderer Name heißt: Auf dem Port könnte ein Verteiler mit mehreren Modellen stehen, über
 * dessen übrige Modelle `/props` nichts sagt — dann gilt der Weg nicht als geprüft (agy F01).
 */
export function llamaCppServesModel(identity: { modelPath: string; modelAlias?: string }, model: string): boolean {
  const wanted = model.trim()
  if (!wanted) return false
  const file = identity.modelPath.split(/[\\/]/).pop() ?? ''
  return [identity.modelAlias, identity.modelPath, file, file.replace(/\.gguf$/i, '')].some(n => !!n && n === wanted)
}

/**
 * Zustand der Modellliste eines lokalen OpenAI-kompatiblen Servers.
 *
 * `unreachable` (Server läuft nicht, antwortet mit Fehler oder lädt sein Modell noch — llama.cpp
 * meldet dann HTTP 503) ist etwas anderes als `empty` (Server läuft, hat aber kein Modell geladen,
 * typisch LM Studio — oder auf dem Port antwortet ein ganz anderes Programm). Nur das erste lohnt einen neuen Versuch. Bis 12/2026 kam beides als leere
 * Liste an: der Agent-Tab merkte sich „keine Modelle“ und fragte nie wieder (agy F06/F07).
 */
export type LocalModelsState = 'ready' | 'empty' | 'unreachable'
export interface LocalModelsResult {
  state: LocalModelsState
  models: Array<{ name: string; size: number }>
}

/** `ok` = HTTP-Status 2xx; `body` = die geparste Antwort von `/v1/models` oder null bei Fehler. */
export function classifyModelsResponse(ok: boolean, body: unknown): LocalModelsResult {
  if (!ok) return { state: 'unreachable', models: [] }
  // HTTP 200 ohne Modellliste: dort antwortet ein anderes Programm. Das wird durch Warten nicht
  // besser — `empty`, damit niemand endlos nachfragt (agy F22).
  const data = body && typeof body === 'object' ? (body as { data?: unknown }).data : null
  if (!Array.isArray(data)) return { state: 'empty', models: [] }
  const models = data
    .map(m => (m && typeof m === 'object' ? (m as { id?: unknown }).id : null))
    .filter((id): id is string => typeof id === 'string' && id.length > 0)
    .map(name => ({ name, size: 0 }))
  return { state: models.length > 0 ? 'ready' : 'empty', models }
}

/**
 * Laufen Einbettungen (Smart Connections) über Ollama? llama.cpp und PolyStrata werden von der App
 * mit genau einem Chat-Modell eingerichtet und haben kein Einbettungsmodell; die Suche nach
 * ähnlichen Notizen bleibt dort bei Ollama. Nur ein echtes LM Studio liefert selbst Einbettungen.
 */
export function embeddingsOverOllama(backend: string | undefined, kind: string | undefined): boolean {
  if (!isLocalServerBackend(backend)) return true
  return kind === 'llamacpp' || kind === 'polystrata'
}

/**
 * Modell für den Notiz-Agenten: Auswahl im Tab → Modul-Vorgabe aus den Einstellungen → allgemeines
 * Modell. Die Modul-Vorgabe ist fast immer ein Ollama-Modell. Läuft ein lokaler Server
 * (LM Studio, PolyStrata, llama.cpp), der dieses Modell nicht anbietet, wird sie übersprungen statt
 * gelöscht: sie gilt wieder, sobald der Nutzer zu Ollama zurückwechselt. Vorher zeigte der Chat das
 * Modell des Servers, der Auftrag aber die alte Vorgabe (real, 11.12.2026, agy F07).
 * `available` = Modelle, die der Server meldet; null oder leer = unbekannt, dann gilt die Vorgabe.
 */
export function resolveAgentModel(o: {
  tabModel?: string | null
  override?: string | null
  selected?: string | null
  backend?: string
  available?: string[] | null
}): { model: string; skippedOverride: string | null } {
  if (o.tabModel) return { model: o.tabModel, skippedOverride: null }
  const override = o.override?.trim() || ''
  const selected = o.selected || ''
  const viaServer = isLocalServerBackend(o.backend)
  if (override && viaServer && o.available && o.available.length > 0 && !o.available.includes(override)) {
    return { model: selected, skippedOverride: override }
  }
  return { model: override || selected, skippedOverride: null }
}

/** Läuft der Modellweg über einen OpenAI-kompatiblen lokalen Server (LM Studio, PolyStrata, llama.cpp)? */
export function isLocalServerBackend(backend: string | undefined): boolean {
  return backend === 'lm-studio' || backend === 'lmstudio'
}

/** Port-Vorgabe von LM Studio; gilt auch, wenn ein gespeicherter Port unbrauchbar ist. */
export const LM_STUDIO_DEFAULT_PORT = 1234

/**
 * Adresse des lokalen Servers. Der Port kann aus dem Renderer oder aus einer Datei stammen: nur
 * ganzzahlige Ports 1–65535 gelten, alles andere fällt auf die Vorgabe (ein Text wie
 * `80@evil.example` ergäbe sonst eine Adresse auf einem fremden Rechner). Immer 127.0.0.1, nie
 * `localhost` (Namensauflösung, IPv6).
 */
export function localServerPort(port: unknown = LM_STUDIO_DEFAULT_PORT): number {
  const valid = typeof port === 'number' && Number.isInteger(port) && port >= 1 && port <= 65535
  return valid ? port : LM_STUDIO_DEFAULT_PORT
}

export function localServerBaseUrl(port: unknown = LM_STUDIO_DEFAULT_PORT): string {
  return `http://127.0.0.1:${localServerPort(port)}`
}

/**
 * Welche Laufzeit trägt die KI-Funktionen im Main (Gehirn, Mail-Analyse, Projekt-Status …)?
 *
 * Nutzerentscheidung 12.12.2026: die gewählte Laufzeit macht alles. Ist ein lokaler Server gewählt,
 * läuft jede dieser Funktionen über dessen Standardmodell — die Modul-Vorgaben (Ollama-Modelle)
 * ruhen so lange. `null` heißt: Ollama ist die Laufzeit, alles bleibt wie bisher. Ein gewählter
 * Server ohne Modell ergibt `model: ''` — der Aufrufer meldet das, statt still Ollama zu nehmen.
 * Einbettungen und Bild-/Texterkennung gehören nicht dazu; sie bleiben bei Ollama.
 */
export interface ServerRuntime {
  kind: LocalServerKind
  name: string
  /** Geprüfter Port (1–65535, sonst die Vorgabe) — derselbe, aus dem `url` gebaut ist. */
  port: number
  url: string
  model: string
}

export function serverRuntimeFromSettings(ui: unknown): ServerRuntime | null {
  const ollama = (ui && typeof ui === 'object' ? (ui as { ollama?: unknown }).ollama : null) as
    { backend?: unknown; localServer?: unknown; lmStudioPort?: unknown; selectedModel?: unknown } | null | undefined
  if (!ollama || typeof ollama !== 'object') return null
  if (typeof ollama.backend !== 'string' || !isLocalServerBackend(ollama.backend)) return null
  const kind: LocalServerKind = ollama.localServer === 'llamacpp' || ollama.localServer === 'polystrata'
    ? ollama.localServer
    : 'lmstudio'
  return {
    kind,
    name: localServerName(kind),
    port: localServerPort(ollama.lmStudioPort),
    url: localServerBaseUrl(ollama.lmStudioPort),
    model: typeof ollama.selectedModel === 'string' ? ollama.selectedModel.trim() : ''
  }
}

/**
 * Modell, mit dem eine Funktion wirklich läuft. Bei Ollama: Tab-Modell, sonst Modul-Vorgabe, sonst
 * Standardmodell. Bei einem lokalen Server immer dessen Standardmodell — Tab-Modell und
 * Modul-Vorgabe sind Ollama-Namen, die der Server nicht kennt. Der Main entscheidet gleich
 * (`serverRuntimeFromSettings`); diese Funktion ist für Anzeige und Sperrprüfung im Fenster.
 */
export function effectiveModuleModel(o: {
  backend: string | undefined
  selected: string | null | undefined
  override?: string | null
  tabModel?: string | null
}): string {
  const selected = (o.selected || '').trim()
  if (isLocalServerBackend(o.backend)) return selected
  return (o.tabModel || '').trim() || (o.override || '').trim() || selected
}
