// Welches Programm hinter dem OpenAI-kompatiblen lokalen Weg (`ollama.backend: 'lm-studio'`) steht.
//
// LM Studio, PolyStrata und llama.cpp (`llama-server`) sprechen dieselbe Schnittstelle; der
// Datenweg ist derselbe. `ollama.localServer` unterscheidet nur Name und Port-Vorgabe. Bis 12/2026
// hieß der Weg überall „LM Studio“, auch wenn llama.cpp dahinterstand (GUI-Test 11.12.2026 mit
// Qwen4-35B-A3B) — der Name kommt deshalb zentral von hier.

import type { CompatModuleId } from '@mindgraph/plugin-api'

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

/**
 * Matrix-Module, die über einen lokalen OpenAI-kompatiblen Server (LM Studio, PolyStrata,
 * llama.cpp) laufen. Gehirn, Mail-Analyse, Mail-Zusammenfassung und Projekt-Status bleiben
 * in der App bei Ollama — ihre Verdicts am Standardmodell würden dort irrelevante Warnungen
 * oder falsche Sicherheit zeigen.
 */
const LOCAL_SERVER_MODULES: ReadonlySet<CompatModuleId> = new Set(['note-agent'])

export function compatModulesForBackend(
  backend: string | undefined,
  modules: readonly CompatModuleId[]
): CompatModuleId[] {
  if (!isLocalServerBackend(backend)) return [...modules]
  return modules.filter(m => LOCAL_SERVER_MODULES.has(m))
}

/**
 * Funktionen, die immer über Ollama laufen und ohne eigene Vorgabe das Standardmodell nehmen
 * (Gehirn, Mail-Analyse, Projekt-Status). Ist ein lokaler Server gewählt, ist das Standardmodell
 * dessen Modellname — Ollama kennt ihn meist nicht, die Funktion scheitert mit „nicht installiert“.
 * Liefert die Module, denen eine brauchbare Vorgabe fehlt; bei Ollama als Laufzeit immer leer.
 * - Eine Vorgabe, die dem Servermodell gleicht, zählt nicht (sie schickt denselben Namen an Ollama).
 * - Führt Ollama das Servermodell selbst (`ollamaModels`), fehlt nichts.
 * - Die Mail-Analyse wird nur bei eingeschalteter Mail geprüft und gilt mit einem lokalen Modell aus
 *   den E-Mail-Einstellungen als versorgt (Cloud-Platzhalter `__…__` zählen nicht: fällt die Cloud
 *   aus, greift wieder das Standardmodell).
 */
export const OLLAMA_BOUND_MODULES: readonly CompatModuleId[] = ['brain', 'task-extraction', 'project-status']

export function ollamaModulesWithoutOwnModel(o: {
  backend: string | undefined
  serverModel: string | null | undefined
  overrides: Partial<Record<string, string | null | undefined>> | null | undefined
  emailEnabled?: boolean
  emailAnalysisModel?: string | null
  ollamaModels?: readonly string[] | null
}): CompatModuleId[] {
  if (!isLocalServerBackend(o.backend)) return []
  const server = (o.serverModel || '').trim()
  if (!server) return []
  // Ollama nimmt `name` auch an, wenn `name:latest` installiert ist.
  if (o.ollamaModels?.some(m => m === server || m === `${server}:latest`)) return []
  const usable = (model: string | null | undefined): boolean => {
    const m = (model || '').trim()
    return m.length > 0 && m !== server && !m.startsWith('__')
  }
  return OLLAMA_BOUND_MODULES.filter(id => {
    if (usable(o.overrides?.[id])) return false
    if (id === 'task-extraction') {
      if (o.emailEnabled === false) return false
      if (usable(o.emailAnalysisModel)) return false
    }
    return true
  })
}

/**
 * Zählt die Modul-Vorgabe des Notiz-Agenten im Speicherhinweis als eigenes Ollama-Modell? Nur wenn
 * Ollama die Laufzeit ist. Bei einem lokalen Server ist sie entweder ein altes Ollama-Modell, das
 * der Agent überspringt (`resolveAgentModel`), oder ein Modell desselben Servers — in beiden Fällen
 * kein zusätzliches Ollama-Modell. Zwei gleichzeitig geladene LM-Studio-Modelle erfasst der Hinweis
 * damit bewusst nicht.
 */
export function agentOverrideCountsForRam(backend: string | undefined): boolean {
  return !isLocalServerBackend(backend)
}

/** Läuft der Modellweg über einen OpenAI-kompatiblen lokalen Server (LM Studio, PolyStrata, llama.cpp)? */
export function isLocalServerBackend(backend: string | undefined): boolean {
  return backend === 'lm-studio' || backend === 'lmstudio'
}
