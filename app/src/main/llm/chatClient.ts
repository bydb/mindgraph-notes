// Einheitlicher Chat-Client für Main-Prozess-Komponenten (Telegram-Bot,
// Email-Analyse, Notes-Chat, …).
//
// Vier Backends:
//   - 'ollama'     — lokale Modelle ODER Ollama-Cloud-Modelle (`*:cloud`).
//   - 'lmstudio'   — LOKALES LM Studio, OpenAI-kompatibel (127.0.0.1:1234). Teilt
//                    sich den Wire-Code mit den Cloud-Providern, ist aber KEINE
//                    Cloud: kein API-Key, nichts verlässt den Rechner.
//   - 'openrouter' — OpenAI-kompatibles Cloud-Backend (https://openrouter.ai).
//   - 'llmbase'    — OpenAI-kompatibles Cloud-Backend eines europäischen Anbieters (https://llmbase.ai,
//                    Inference in DE/NL/FI/CH — DSGVO-Positionierung).
//
// WICHTIG (Privacy): OpenRouter und LLMBase sind Cloud-Dienste. Der Aufrufer ist
// dafür verantwortlich, das Backend NUR dann auf einen Cloud-Provider zu setzen,
// wenn der User es bewusst freigeschaltet hat. Siehe shared/llmBackend.ts
// (isCloudProviderReady / canUseCloudForFeature) und den Email-Picker (analysisModel).
// Das Brain-Modul nutzt diesen Client NICHT — es ist hardcoded localhost.

import { fromOllamaResponse, fromCloudResponse, fromLocalServerResponse, type OllamaTimings , type LlmModuleId } from '../../shared/llmTelemetry'
import {
  resolveOllamaExecutionProfile,
  type LlmExecutionProfile
} from '../../shared/agentExecutionProfile'
import { isCloudModel, rememberRemoteOllamaModels } from '../../shared/modelCompatibility'
import { parseOllamaModels } from '../ollamaCapabilities'
import { assertCloudAllowed, assertLocalOllamaModel } from './localOnlyGuard'
import { recordLlmRun, trackPendingTelemetry } from './telemetry'
import { getModelContextLength, getModelImageInput, getModelMaxOutput, getModelReasoningParam, getModelPricing } from './cloudPricing'
import { parseCallUsage, parseModelPricing, sumCalls, type CallUsage, type ModelPricing, type RunCost } from '../../shared/llmCost'
import { friendlyOllamaError, isOllamaToolCallParseError } from '../../shared/ollamaError'
import { isCloudOutputCut } from '../../shared/contextBudget'

export type ChatBackend = 'ollama' | 'lmstudio' | 'openrouter' | 'llmbase'
// Die OpenAI-kompatiblen CLOUD-Backends. LM Studio spricht dasselbe Protokoll,
// gehört hier aber bewusst NICHT dazu — an diesem Typ hängen die Privacy-Gates.
export type CloudChatBackend = Exclude<ChatBackend, 'ollama' | 'lmstudio'>

export function isCloudChatBackend(backend: ChatBackend | undefined): backend is CloudChatBackend {
  return backend === 'openrouter' || backend === 'llmbase'
}

export interface ToolCall {
  id: string                              // bei Ollama synthetisch, bei OpenRouter echt
  name: string
  arguments: Record<string, unknown>
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  // Nur Ollama-Assistant-History: flüchtiger Reasoning-Zustand innerhalb eines
  // Laufs. Wird weder gerendert noch als Ergebnis oder Gedächtnis gespeichert.
  thinking?: string
  tool_calls?: ToolCall[]                 // nur auf assistant
  tool_call_id?: string                   // OpenRouter braucht das auf tool-Antworten
  tool_name?: string                      // nur auf tool (Ollama)
  // Nur Petrol-Chat, nur user: aufbereitete JPEGs (base64), vom Main geprüft
  // (shared/chatImageGate.ts). Nur streamCloudChat setzt sie als `image_url` um.
  images?: string[]
}

export interface ToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>     // JSON Schema (type: object, properties, required)
}

export interface ChatOptions {
  backend?: ChatBackend                   // default 'ollama'
  ollamaUrl?: string                      // default: http://localhost:11434
  ollamaModel?: string                    // z.B. 'qwen3.6:27b-mlx' oder 'qwen3.5:cloud'
  // LM Studio (lokal, OpenAI-kompatibel):
  lmstudioUrl?: string                    // Basis OHNE /v1, default: http://127.0.0.1:1234
  lmstudioModel?: string                  // Modell-ID aus /v1/models (Pflicht wenn backend === 'lmstudio')
  // Anzeigename des Servers für Meldungen (llama.cpp, PolyStrata); ohne Angabe „LM Studio“.
  lmstudioServerName?: string
  // Nachdenken für diesen Aufruf abstellen (`chat_template_kwargs.enable_thinking: false`).
  // Nur setzen, wo der Server den Schalter nachweislich versteht (llama.cpp, gemessen 12.12.2026) —
  // kurze Auswertungen (Mail-Analyse, Gehirn) verbrauchten sonst die Ausgabegrenze fürs Denken.
  lmstudioNoThink?: boolean
  // `false`: `response_format` NICHT an den lokalen Server schicken. LM Studio lehnt
  // `json_object` mit HTTP 400 ab (agy F03); der Aufrufer verlangt JSON dann nur im Prompt.
  // Ohne Angabe bleibt es beim bisherigen Verhalten (wird gesendet).
  lmstudioJsonMode?: boolean
  // Aufschlag auf `maxTokens` für lokale Server, bei denen sich das Nachdenken nicht abstellen
  // lässt — der Denk-Anteil zählt dort in die Ausgabegrenze (siehe localRuntime.ts).
  lmstudioExtraTokens?: number
  // OpenRouter:
  openrouterApiKey?: string               // Pflicht wenn backend === 'openrouter'
  openrouterModel?: string                // z.B. 'qwen/qwen-2.5-7b-instruct' (Pflicht für OpenRouter)
  // LLMBase:
  llmbaseApiKey?: string                  // Pflicht wenn backend === 'llmbase'
  llmbaseModel?: string                   // z.B. 'qwen/qwen3.5-9b' (Pflicht für LLMBase)
  responseFormat?: 'json'                  // Cloud: erzwingt response_format json_object (für strukturierte Analysen)
  temperature?: number                     // Backend-übergreifend: temperature
  topP?: number                            // Backend-übergreifend: top_p
  maxTokens?: number                       // Cloud: max_tokens; Ollama: num_predict
  /** Nur OpenRouter: Denkbudget je Antwort (`reasoning.max_tokens`). Nur setzen, wenn der Katalog die Steuerung ausweist (catalogReasoningParam). */
  reasoningMaxTokens?: number
  // OpenRouter: nur an Endpunkte routen, die Zero Data Retention zusichern.
  // Bewusst pro Request statt nur als Account-Einstellung, damit ein sensibler Lauf
  // auch mit einem falsch konfigurierten persönlichen Account fail-closed bleibt.
  zeroDataRetention?: boolean
  // Nur OpenRouter: stille „middle-out“-Kompression abschalten (`transforms: []`). Ohne das
  // kürzen Endpunkte mit ≤ 8k Kontext die MITTE der Konversation, statt einen Fehler zu
  // melden — der Notiz-Agent will den lauten Fehler (Baustein B, F35).
  // UNGEPRÜFT gegen einen echten ≤8k-Endpunkt (kein Schlüssel im Test); laut OpenRouter-
  // Doku („Message Transforms“) schaltet ein leeres Array die Kompression ab.
  disableMiddleOut?: boolean
  // Nur Ollama-Werkzeugpfad: Ausgabegrenze (`num_predict`) für EINZELNE, bewusst kurze
  // Aufrufe (Auswertungspakete von folder_digest). Der Agent-Loop setzt sie nie — dort
  // bleibt die Ausgabe wie bisher nur vom Kontextfenster begrenzt.
  ollamaNumPredict?: number
  // Denken für diesen Aufruf ausdrücklich an/aus (Ollama `think`), vor dem Ausführungsprofil.
  // folder_digest schaltet es ab: bei einer reinen Auszugsaufgabe verbrauchte qwen3.6 die
  // ganze Ausgabegrenze fürs Denken und lieferte 0 Zeichen Befunde (real, 05.10.2026).
  ollamaThink?: boolean
  // Nur Ollama-Werkzeugpfad: das Nachdenken der Antwort in `assistantMessage.thinking` behalten, damit
  // die nächste Runde es mitschickt. Ohne das weicht der Verlauf an der Stelle ab, an der das Nachdenken
  // stand, und Ollama muss den Zwischenspeicher auf einen früheren Stand zurücksetzen. Bei Muse Glimmer
  // misslang das (23.12.2026): jede Agentenrunde las rund 10 000 Token neu, 75–82 s je Runde.
  // Anders als `executionProfile` ändert der Schalter weder `think` noch Temperatur oder top_p.
  keepThinking?: boolean
  // Reproduzierbare, modellabhängige Laufparameter. Der aufrufende Agent löst
  // das Profil einmal auf; der Ollama-Adapter setzt es konsistent auf Wire-Ebene um.
  executionProfile?: LlmExecutionProfile
  // Externes Abbruch-Signal (z.B. Abbrechen-Button im Notiz-Agent) — wird mit dem
  // internen Request-Timeout kombiniert, ersetzt ihn nicht (Plan F05).
  signal?: AbortSignal
  // Prüfung unmittelbar vor jedem Cloud-Sendeversuch, auch vor der Wiederholung (nur `chat` über
  // OpenRouter/LLMBase). Wirft sie, geht nichts hinaus.
  beforeEachSend?: () => Promise<void>
  // Request-Timeout-Override in ms. Default: 120s (chat) / 180s (chatWithTools).
  // Der Notiz-Agent setzt 20 Minuten (agentRequestTimeoutMs): große Modelle brauchen mit
  // gewachsenem Tool-Kontext länger, und der Nutzer hat einen echten Abbrechen-Button.
  timeoutMs?: number
  // Nur Cloud-Werkzeugaufrufe (gestreamt, agy F05): meldet, wie viele Zeichen der Antwort schon
  // da sind, und mit `retry`, dass der Aufruf nach einem Verbindungsabbruch wiederholt wird.
  // `stalled`: die Wiederholung folgt auf einen Stillstand beim Anbieter, nicht auf einen Netzabriss.
  // `unstreamed`: der Strom brachte keinen Inhalt, die Wiederholung läuft ohne Strom.
  onStreamProgress?: (progress: { receivedChars: number; retry?: boolean; stalled?: boolean; unstreamed?: boolean }) => void
  // Kontextfenster in Token (nur Ollama: `options.num_ctx`).
  //
  // OHNE diesen Wert erbt der Request Ollamas GLOBALE Einstellung — und die kennt
  // die App nicht. Steht sie zu klein, wirft llama.cpp beim Überlauf still die
  // MITTE der Konversation weg: System-Prompt und letzte Nachricht überleben,
  // der Auftrag des Nutzers und alle bisherigen Tool-Ergebnisse nicht. Es gibt
  // dabei keinen Fehler und keine Warnung (empirisch geprüft 2026-07-26 gegen
  // qwen3.5:4b und qwen3.6:latest — prompt_eval_count fiel von 106 auf 59).
  // Deshalb setzt der Notiz-Agent den Wert explizit, statt zu hoffen.
  numCtx?: number
  // Für welches Modul dieser Lauf zählt (Leistungsanzeige). Rein beschreibend —
  // beeinflusst weder Modellwahl noch Hard-Lock. In ChatOptions optional, weil die
  // Optionen oft ohne Aufrufkontext gebaut werden (resolveCloudChatOptions); am
  // Aufruf selbst ist das Modul Pflicht — siehe ChatCallOptions.
  telemetryModule?: LlmModuleId
  // Kennung des übergeordneten Laufs (Agentenauftrag, Mail-Extraktion). Damit lassen
  // sich die Aufrufe eines Laufs später zu Kosten, Token und Rechenzeit summieren.
  telemetryRunId?: string
}

/**
 * Optionen am Aufruf: das Modul ist Pflicht. Bis 09/2026 fiel ein fehlendes Modul still
 * auf 'chat' zurück — fast jede Zeile der Vergleichstabelle hieß so und beschrieb keine
 * einzige Aufgabe. Jetzt ist ein Aufruf ohne Modul ein Typfehler.
 */
export type ChatCallOptions = ChatOptions & { telemetryModule: LlmModuleId }

export interface ChatResult {
  text: string
  backend: ChatBackend
}

export interface ChatWithToolsResult {
  text: string                            // Text-Anteil (kann leer sein, wenn nur Tools)
  toolCalls: ToolCall[]                   // leer = Modell ist fertig
  backend: ChatBackend
  assistantMessage: ChatMessage           // ans History anhängen, bevor weiter geht
  // Wie viele Prompt-Token der Server TATSÄCHLICH verarbeitet hat (Ollama:
  // `prompt_eval_count`, OpenAI-kompatibel: `usage.prompt_tokens`). Undefined,
  // wenn der Server nichts meldet. Einziger verlässlicher Beleg dafür, dass die
  // Konversation vollständig ankam — siehe ChatOptions.numCtx.
  promptTokens?: number
  // Verbrauch dieses EINEN Aufrufs (nur Cloud-Backends — lokal kostet nichts).
  // Der Agenten-Loop summiert daraus die Kosten eines ganzen Laufs; er kann sie
  // nicht am Ende aus dem letzten Aufruf ableiten, weil jede Iteration die
  // komplette Konversation neu bezahlt.
  usage?: CallUsage
  // true, wenn der Server die ANTWORT an der Ausgabegrenze abgeschnitten hat (Ollama
  // `done_reason: "length"`, OpenAI-kompatibel `finish_reason: "length"`).
  outputCut?: boolean
}

const DEFAULT_OLLAMA_URL = 'http://localhost:11434'
// 127.0.0.1 statt localhost — sonst landet der Request unter Umständen auf ::1,
// wo LM Studio nicht lauscht (gleiche Begründung wie in main/index.ts).
const DEFAULT_LMSTUDIO_URL = 'http://127.0.0.1:1234'

// OpenAI-kompatible Cloud-Provider — EIN Codepfad, parametrisiert über diese Map.
// OpenRouter empfiehlt die Attribution-Header (optional, schaden nicht); LLMBase
// braucht keine Extra-Header (schaden aber ebenfalls nicht — App-Attribution).
const CLOUD_PROVIDERS: Record<CloudChatBackend, {
  label: string
  baseUrl: string
  extraHeaders: Record<string, string>
  creditsHint: string   // handlungsleitender Hinweis bei 402 (Guthaben erschöpft)
}> = {
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    extraHeaders: {
      'HTTP-Referer': 'https://mindgraph-notes.de',
      'X-Title': 'MindGraph Notes'
    },
    creditsHint: 'auf openrouter.ai/credits aufladen'
  },
  llmbase: {
    label: 'LLMBase',
    baseUrl: 'https://api.llmbase.ai/v1',
    extraHeaders: {
      'HTTP-Referer': 'https://mindgraph-notes.de',
      'X-Title': 'MindGraph Notes'
    },
    creditsHint: 'Prepaid-Credits auf llmbase.ai aufladen'
  }
}

// Kombiniert externes Abbruch-Signal mit dem internen Timeout (Cancellation-Vertrag F05).
function requestSignal(timeoutMs: number, external?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs)
  return external ? AbortSignal.any([external, timeout]) : timeout
}

// Chat-Completions laufen über Electrons net.fetch (Chromium-Netzwerk-Stack) statt
// über das globale Node-fetch (undici): undici bricht Requests nach 300 s ohne
// Response-Header hart ab (headersTimeout, nicht konfigurierbar ohne Dispatcher).
// Bei `stream: false` kommen die Header aber erst, wenn die KOMPLETTE Antwort
// generiert ist — langsame lokale Modelle (qwen3.6:27b-mlx, lange write_html-
// Antworten) starben so reproduzierbar nach exakt 5 Minuten mit „fetch failed",
// obwohl der Notiz-Agent ein 600-s-Timeout gesetzt hatte. Das AbortSignal aus
// requestSignal() bleibt die einzige Zeitgrenze. Die kurzen Reachability-Checks
// (/api/tags, 1,5-3 s Timeout) bleiben bewusst auf dem globalen fetch.
// Transiente Netzabbrüche: Chromium räumt laufende Verbindungen ab, wenn der Rechner in
// den Ruhezustand geht oder das Netz wechselt (WLAN, VPN, Docking). Der Request stirbt
// dann mit `net::ERR_NETWORK_IO_SUSPENDED` o.ä. — real aufgetreten mitten in einem
// Notiz-Agent-Lauf, wo ein einziger Aussetzer die komplette Recherche gekostet hat.
// Bewusst eng: nur Fehler, die eindeutig „Verbindung weg" heißen. HTTP-Fehler (429, 5xx)
// gehören NICHT hierher — die behandelt der Aufrufer mit eigenen Meldungen.
// Seit Cloud-Antworten gestreamt werden (08.12.2026), reißt die Verbindung auch als Protokollfehler
// der langlebigen HTTP/2- oder HTTP/3-Verbindung ab: real `net::ERR_QUIC_PROTOCOL_ERROR` nach 190 s
// mitten in einem Agent-Lauf über OpenRouter — ohne Eintrag hier gab es keine Wiederholung und der
// rohe Fehlertext landete beim Nutzer.
const TRANSIENT_NET_ERROR =
  /ERR_NETWORK_IO_SUSPENDED|ERR_NETWORK_CHANGED|ERR_INTERNET_DISCONNECTED|ERR_CONNECTION_RESET|ERR_CONNECTION_CLOSED|ERR_CONNECTION_ABORTED|ECONNRESET|ERR_QUIC_PROTOCOL_ERROR|ERR_HTTP2_PROTOCOL_ERROR|ERR_HTTP2_PING_FAILED|ERR_INCOMPLETE_CHUNKED_ENCODING/i

/**
 * Sammelt ALLE Meldungen der Fehlerkette zu einem Text.
 *
 * Nötig, weil der eigentliche Grund selten oben liegt: fetch wirft typischerweise ein
 * `TypeError: fetch failed` und hängt den echten Chromium-/Socket-Fehler als `cause` an —
 * teils zwei Ebenen tief, teils als `AggregateError.errors` (mehrere Adressen probiert).
 * Nur die erste Ebene anzusehen bedeutet: der Retry greift genau dann nicht, wenn er
 * gebraucht wird. Tiefe begrenzt, damit ein zyklisches `cause` nicht hängen bleibt.
 */
export function errorChainText(e: unknown): string {
  const parts: string[] = []
  const seen = new Set<unknown>()
  let current: unknown = e
  for (let depth = 0; current != null && depth < 5; depth++) {
    if (seen.has(current)) break
    seen.add(current)
    if (current instanceof Error) {
      parts.push(current.message)
      const nested = (current as { errors?: unknown }).errors
      if (Array.isArray(nested)) {
        for (const n of nested) parts.push(n instanceof Error ? n.message : String(n))
      }
      current = (current as { cause?: unknown }).cause
    } else {
      parts.push(String(current))
      break
    }
  }
  return parts.join(' | ')
}

function isTransientNetworkError(e: unknown): boolean {
  return TRANSIENT_NET_ERROR.test(errorChainText(e))
}

export const CHAT_RETRY_DELAY_MS = 1500

/**
 * BEWUSSTE ZUSAGE: „at least once", nicht „exactly once".
 *
 * Ein abgerissener Socket sagt nicht, ob der Server den Request schon bekommen und
 * abgearbeitet hat. Der Wiederholungsversuch kann bei einem Cloud-Backend also eine zweite,
 * bezahlte Inferenz auslösen. Das ist der Preis dafür, dass ein Ruhezustand nicht mehr einen
 * kompletten Agent-Lauf (Minuten Arbeit, ebenfalls bezahlte Tokens) vernichtet — die
 * Abwägung fiel bewusst zugunsten des Laufs aus.
 *
 * Was die Kosten begrenzt: genau EIN Versuch, nur bei eindeutigen Verbindungsabbrüchen,
 * nie nach Nutzer-Abbruch/Timeout, und HTTP-Antworten (429/402/5xx) laufen gar nicht erst
 * hier durch. Der Wiederholungsversuch ist im Log sichtbar.
 *
 * Wer das ändern will: NICHT die Versuchszahl erhöhen — bei einem echten Netzausfall
 * multipliziert das nur die Kosten. Der richtige Hebel wäre ein serverseitiger
 * Idempotenz-Schlüssel, den weder OpenRouter noch LLMBase heute anbieten.
 */
export interface ChatFetchDeadline {
  /** Zeitfenster für EINEN Versuch. Der Wiederholungsversuch bekommt ein frisches. */
  timeoutMs: number
  /** NUR das Abbruch-Signal des Nutzers — nie mit dem internen Timeout vermischen. */
  userSignal?: AbortSignal
  /**
   * Läuft unmittelbar vor JEDEM Versuch, auch vor der Wiederholung nach einem Verbindungsabbruch
   * (Codex F16): Wirft sie, geht nichts hinaus. Für Freigaben, die zwischen erstem Versuch und
   * Wiederholung (1,5 s) entzogen worden sein können.
   */
  beforeEachSend?: () => Promise<void>
  /**
   * Keine eigene Wiederholung: der Aufrufer fährt EINE Klammer über Verbindungsaufbau und
   * Antwortstrom (agy F19). Zwei geschachtelte Wiederholungen ergaben bis zu vier Versuche.
   */
  noRetry?: boolean
}

function isLoopbackUrl(url: string): boolean {
  try {
    return ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname)
  } catch {
    return false
  }
}

async function chatFetch(url: string, init: Omit<RequestInit, 'signal'>, deadline: ChatFetchDeadline): Promise<Response> {
  const { net } = await import('electron')
  // Pro Versuch ein frisches Zeitfenster. Genau hier lag der Fehler der ersten Fassung:
  // ein bereits verbrauchtes Timeout hätte den Wiederholungsversuch sofort erstickt.
  // Ein Server auf diesem Rechner leitet nicht weiter. Täte er es, ginge die ganze Anfrage an
  // eine andere Adresse, während die Oberfläche „lokal“ sagt — also Fehler statt Folgen (agy F01).
  const loopback = isLoopbackUrl(url)
  const attempt = async () => {
    await deadline.beforeEachSend?.()
    return net.fetch(url, { ...init, ...(loopback ? { redirect: 'error' as const } : {}), signal: requestSignal(deadline.timeoutMs, deadline.userSignal) })
  }

  if (deadline.noRetry) return attempt()
  try {
    return await attempt()
  } catch (e) {
    // Nur der NUTZER-Abbruch verhindert die Wiederholung.
    if (deadline.userSignal?.aborted) throw e
    if (!isTransientNetworkError(e)) {
      // Diagnose: Ohne diese Zeile ist im Nachhinein nicht zu unterscheiden, ob der Retry
      // gar nicht ansprang oder ob er lief und ebenfalls scheiterte.
      console.log(`[LLM] Anfrage fehlgeschlagen, kein Wiederholungsfall: ${errorChainText(e)}`)
      throw e
    }
    await new Promise(resolve => setTimeout(resolve, CHAT_RETRY_DELAY_MS))
    if (deadline.userSignal?.aborted) throw e
    console.log('[LLM] Netzverbindung war unterbrochen — Anfrage wird einmal wiederholt')
    try {
      return await attempt()
    } catch (e2) {
      if (deadline.userSignal?.aborted || !isTransientNetworkError(e2)) throw e2
      throw new Error(
        'Die Netzwerkverbindung wurde während der Anfrage unterbrochen (z. B. Ruhezustand, WLAN- oder VPN-Wechsel) — auch der Wiederholungsversuch schlug fehl. ' +
        `Bitte die Verbindung prüfen und den Vorgang erneut starten. (${errorChainText(e2)})`
      )
    }
  }
}

// Zweiter Versuch NUR nach Zeitüberschreitung. Ein abgelehnter Verbindungsaufbau kommt
// sofort zurück und heißt wirklich „Ollama läuft nicht". Eine Zeitüberschreitung heißt
// dagegen oft nur „Rechner gerade träge": direkt nach einer langen Antwort eines 20-GB-
// Modells bei vollem Arbeitsspeicher antwortete Ollama laut eigenem Log in 74 ms, die
// 1,5 s reichten trotzdem nicht — der Agentenlauf brach in Runde 5 mit „nicht erreichbar"
// ab, obwohl Ollama die ganze Zeit lief (real, 25.11.2026, inkling-2-mini).
export const OLLAMA_REACHABLE_TIMEOUTS_MS = [1500, 8000]

async function isOllamaReachable(url: string): Promise<boolean> {
  for (const timeoutMs of OLLAMA_REACHABLE_TIMEOUTS_MS) {
    try {
      const res = await fetch(`${url}/api/tags`, { signal: AbortSignal.timeout(timeoutMs) })
      return res.ok
    } catch (e) {
      if ((e as { name?: string })?.name !== 'TimeoutError') return false
    }
  }
  return false
}

async function isLmStudioReachable(url: string): Promise<boolean> {
  try {
    // Lokaler Server: eine Weiterleitung trüge die Anfrage woandershin — Fehler statt Folgen (agy F08).
    const res = await fetch(`${url}/v1/models`, { redirect: 'error', signal: AbortSignal.timeout(1500) })
    return res.ok
  } catch {
    return false
  }
}

// Cloud-Modelle (`-cloud`-Suffix) werden NIE auto-gewählt:
// 1. Privacy — Prompt-Inhalte (Briefing, Brain, Mails) sollen nicht ungewollt
//    zur Ollama-Cloud gehen.
// 2. Auth — `-cloud`-Modelle brauchen `ollama signin`; ein nicht eingeloggter
//    User würde sonst auf jeden Call mit 403 fliegen.
// Wer Cloud will, gibt das Modell explizit an (z.B. via `ollamaModel: 'qwen3.5:cloud'`).
async function pickDefaultOllamaModel(url: string, preferred?: string): Promise<string | null> {
  try {
    const res = await fetch(`${url}/api/tags`, { signal: AbortSignal.timeout(3000) })
    if (!res.ok) return null
    const parsed = parseOllamaModels(await res.json())
    // Cloud-Modelle mit neutralem Namen (remote_host) als Cloud anmelden — sonst nimmt der
    // Auto-Pick unten sie als „lokal" (isCloudModel prüft sonst nur den Namen).
    rememberRemoteOllamaModels(parsed)
    const names = parsed.map(m => m.name)
    const requested = preferred?.trim()
    if (requested && requested.toLowerCase() !== 'auto') {
      if (names.includes(requested)) return requested
      const prefixMatch = names.find(n => n === requested || n.startsWith(requested + ':'))
      if (prefixMatch) return prefixMatch
      throw new Error(`Ollama-Modell "${requested}" nicht gefunden. Installierte Modelle: ${names.join(', ') || '(keine)'}`)
    }
    // Auto-Pick: nur LOKALE Tool-/Chat-fähige Modelle. Cloud-Modelle filtern.
    const localNames = names.filter(n => !isCloudModel(n))
    for (const candidate of ['qwen3', 'qwen2.5-coder', 'llama3.1', 'llama3.1:8b', 'llama3', 'qwen2.5:7b-instruct', 'mistral-nemo', 'mistral']) {
      const match = localNames.find(n => n === candidate || n.startsWith(candidate + ':'))
      if (match) return match
    }
    return localNames[0] ?? null
  } catch {
    return null
  }
}

// ─── Ollama: plain chat ──────────────────────────────────────────────────────

async function chatViaOllama(messages: ChatMessage[], opts: ChatCallOptions): Promise<ChatResult> {
  const url = opts.ollamaUrl ?? DEFAULT_OLLAMA_URL
  const picked = await pickDefaultOllamaModel(url, opts.ollamaModel)
  if (!picked) throw new Error('Kein Ollama-Modell verfügbar')
  const model = await assertLocalOllamaModel(picked)
  const execution = resolveOllamaExecutionProfile(opts.executionProfile)
  const ollamaOptions = {
    ...(opts.numCtx ? { num_ctx: opts.numCtx } : {}),
    ...(execution.temperature !== undefined ? { temperature: execution.temperature } : {}),
    ...(execution.topP !== undefined ? { top_p: execution.topP } : {})
  }

  const startedAt = Date.now()
  const res = await chatFetch(`${url}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: messages.map(ollamaMessageToWire),
      stream: false,
      ...(execution.think !== undefined ? { think: execution.think } : {}),
      ...(Object.keys(ollamaOptions).length > 0 ? { options: ollamaOptions } : {})
    }),
  }, { timeoutMs: opts.timeoutMs ?? 120000, userSignal: opts.signal })
  if (!res.ok) {
    throw new Error(friendlyOllamaError(res.status, await res.text(), model))
  }
  const json = await res.json() as { message?: { content?: string; thinking?: string } } & OllamaTimings
  recordLlmRun(fromOllamaResponse(json, {
    module: opts.telemetryModule,
    runId: opts.telemetryRunId,
    model,
    wallMs: Date.now() - startedAt,
    at: startedAt,
    // Über /api/chat zählt Ollama den Denk-Anteil nicht in eval_count mit — ohne
    // diese Markierung sähe ein Reasoning-Lauf dreimal langsamer aus, als er ist.
    hiddenThinking: !!json.message?.thinking,
    executionProfile: opts.executionProfile?.id,
  }))
  return { text: json.message?.content ?? '', backend: 'ollama' }
}

// ─── OpenRouter: plain chat (OpenAI-kompatibel) ──────────────────────────────

interface OpenAIChatChoice {
  finish_reason?: string | null
  message?: {
    role?: string
    content?: string | null
    // Reasoning-Modelle (gpt-oss, DeepSeek-R1, …) legen den Denk-Teil — und manchmal
    // die finale Antwort — in ein separates Feld. Als Fallback nutzen, wenn content leer ist.
    reasoning?: string | null
    reasoning_content?: string | null
    tool_calls?: Array<{
      id?: string
      type?: string
      function?: { name?: string; arguments?: string }
    }>
  }
}

// Extrahiert den nutzbaren Text aus einer OpenAI-kompatiblen Antwort. Bevorzugt
// `content`; fällt auf `reasoning`/`reasoning_content` zurück, falls content leer ist
// (manche Reasoning-Modelle liefern bei response_format trotzdem leeren content).
function openrouterMessageText(msg: OpenAIChatChoice['message']): string {
  const content = (msg?.content ?? '').trim()
  if (content) return content
  return (msg?.reasoning ?? msg?.reasoning_content ?? '').trim()
}

function cloudHeaders(backend: CloudChatBackend, apiKey: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
    ...CLOUD_PROVIDERS[backend].extraHeaders
  }
}

// Übersetzt Cloud-Provider-Fehler in klare, handlungsleitende Meldungen (statt rohem JSON).
function friendlyCloudError(backend: CloudChatBackend, status: number, body: string, model?: string): string {
  const { label, creditsHint } = CLOUD_PROVIDERS[backend]
  if (status === 401) return `${label}: API-Key ungültig oder fehlt (401).`
  if (status === 402) return `${label}: Guthaben/Limit erschöpft (402) — ${creditsHint}.`
  if (status === 429) {
    const m = model ? `„${model}"` : 'Das Modell'
    const isFree = backend === 'openrouter' && /:free\b/i.test(model || '')
    return `${label}: ${m} ist gerade rate-limitiert (429).` +
      (isFree
        ? ' Das ist das Limit des Gratis-Tiers — kurz warten, ein anderes :free-Modell wählen oder ein kleines Guthaben aufladen (openrouter.ai/credits), das die Free-Limits anhebt.'
        : ' Kurz warten und erneut versuchen, oder ein anderes Modell wählen.')
  }
  // LLMBase meldet einen Prompt über dem Kontextfenster als 503 „model_temporarily_unavailable"
  // mit retry-after: 1 — „gleich nochmal" würde denselben Fehler wieder auslösen. Am echten
  // Endpunkt reproduzierbar (15.11.2026, drei von drei Überlaufversuchen, kleine Anfrage direkt
  // danach lief). Ob es im Einzelfall Überlauf oder echte Störung ist, sieht die Antwort nicht.
  if (backend === 'llmbase' && status === 503 && /model_temporarily_unavailable/.test(body)) {
    const m = model ? `„${model}"` : 'Das Modell'
    return `${label}: ${m} ist laut Anbieter vorübergehend nicht verfügbar (503). ` +
      'LLMBase meldet so auch einen Auftrag, der größer als das Kontextfenster des Modells ist. ' +
      'Kommt die Meldung beim erneuten Versuch wieder, den Auftrag verkleinern (weniger Dateien oder Abrufe) oder ein Modell mit größerem Fenster wählen.'
  }
  // Versuche, eine kompakte Fehlermeldung aus dem JSON zu ziehen.
  try {
    const j = JSON.parse(body) as { error?: { message?: string; metadata?: { raw?: string } } }
    const raw = j.error?.metadata?.raw || j.error?.message
    if (raw) return `${label} API ${status}: ${raw}`
  } catch { /* kein JSON */ }
  return `${label} API ${status}: ${body}`
}

/**
 * Fehler im Körper einer formal erfolgreichen Antwort. OpenRouter meldet Störungen beim
 * Modellanbieter (Drosselung, Ausfall) teils als HTTP 200 mit `{ "error": { code, message } }`
 * und OHNE `choices`. Ohne diese Prüfung sah das aus wie eine leere Modellantwort: der Agent
 * schob einmal nach und endete mit „ohne Ergebnis — stärkeres Modell wählen", obwohl das Modell
 * nie geantwortet hatte (real, 12.11.2026, „temporarily rate-limited upstream", Code 429).
 * Liefert Status und Körper für die übliche Fehlermeldung, sonst null.
 */
export function errorInOkBody(json: unknown): { status: number; body: string } | null {
  if (!json || typeof json !== 'object') return null
  const j = json as { error?: unknown; choices?: unknown }
  if (j.error === undefined || j.error === null) return null
  if (Array.isArray(j.choices) && j.choices.length > 0) return null
  const code = typeof j.error === 'object' ? Number((j.error as { code?: unknown }).code) : NaN
  return { status: Number.isInteger(code) && code >= 400 && code <= 599 ? code : 502, body: JSON.stringify(json) }
}

/** Fehler-Ereignis eines Stroms: wie `errorInOkBody`, aber auch neben schon gelieferten Textstücken. */
function streamErrorOf(json: { error?: unknown }): { status: number; body: string } {
  const code = json.error && typeof json.error === 'object' ? Number((json.error as { code?: unknown }).code) : NaN
  return { status: Number.isInteger(code) && code >= 400 && code <= 599 ? code : 502, body: JSON.stringify(json) }
}

function assertCloudConfig(backend: CloudChatBackend, opts: ChatOptions): { apiKey: string; model: string } {
  const label = CLOUD_PROVIDERS[backend].label
  const apiKey = (backend === 'llmbase' ? opts.llmbaseApiKey : opts.openrouterApiKey)?.trim()
  const model = (backend === 'llmbase' ? opts.llmbaseModel : opts.openrouterModel)?.trim()
  if (!apiKey) throw new Error(`${label}-API-Key fehlt. Bitte in den Einstellungen hinterlegen.`)
  if (!model) throw new Error(`Kein ${label}-Modell ausgewählt.`)
  return { apiKey, model }
}

// LM-Studio-Fehler in handlungsleitende Meldungen übersetzen. Wichtigster Fall:
// LM Studio ist selbst die Autorität für Tool-Calling (es gibt dort kein
// `capabilities`-Feld wie bei Ollama) — lehnt es Tools ab, muss der Nutzer das
// als Modell-Eigenschaft lesen können, nicht als App-Fehler.
export function friendlyLmStudioError(status: number, body: string, model: string, serverName = 'LM Studio'): string {
  if (status === 404) {
    return serverName === 'LM Studio'
      ? `LM Studio: Modell „${model}" ist nicht geladen (404). In LM Studio unter „Developer" laden und den lokalen Server starten.`
      : `${serverName}: Modell „${model}" ist nicht geladen (404). Bitte den Server mit diesem Modell starten.`
  }
  let detail = body.trim()
  try {
    const j = JSON.parse(body) as { error?: string | { message?: string } }
    const raw = typeof j.error === 'string' ? j.error : j.error?.message
    if (raw) detail = raw
  } catch { /* kein JSON */ }
  if (/tool|function[_ ]call/i.test(detail)) {
    return `${serverName}: „${model}" unterstützt keine Tool-Aufrufe (${status}) — der Agent-Loop braucht ein Modell mit Tool-Template (z. B. qwen3.x, llama3.1, mistral-nemo). (Details: ${detail})`
  }
  // llama.cpp meldet so einen gescheiterten Rechenschritt (real, 16.12.2026: nach 14 Stunden Laufzeit
  // bei vollem Auslagerungsspeicher scheiterte jede Anfrage, auch „Sag Hallo“, bis zum Neustart).
  if (status >= 500 && /compute error/i.test(detail)) {
    return `${serverName}: Der Modellserver konnte die Anfrage nicht berechnen (${status}, „${detail}“). ` +
      'Das liegt am Server, nicht am Auftrag — meist ist der Arbeitsspeicher knapp. Den Server beenden und neu starten, vorher speicherhungrige Programme schließen.'
  }
  return `${serverName} API ${status}: ${detail}`
}

// Ein OpenAI-kompatibler /chat/completions-Endpunkt. Cloud-Provider und das lokale
// LM Studio teilen sich denselben Wire-Code — unterschiedlich sind nur URL, Header
// und die Fehlerübersetzung.
interface OpenAiCompatibleTarget {
  endpoint: string
  headers: Record<string, string>
  model: string
  friendlyError: (status: number, body: string) => string
  // Nur bei Cloud-Backends gesetzt — Adresse und Schlüssel für den Preiskatalog,
  // damit die Kostenerfassung sie nicht ein zweites Mal herleiten muss.
  pricingLookup?: { backend: CloudChatBackend; baseUrl: string; apiKey: string }
}

function cloudTarget(backend: CloudChatBackend, opts: ChatOptions): OpenAiCompatibleTarget {
  const { apiKey, model } = assertCloudConfig(backend, opts)
  return {
    endpoint: `${CLOUD_PROVIDERS[backend].baseUrl}/chat/completions`,
    headers: cloudHeaders(backend, apiKey),
    model,
    friendlyError: (status, body) => friendlyCloudError(backend, status, body, model),
    pricingLookup: { backend, baseUrl: CLOUD_PROVIDERS[backend].baseUrl, apiKey }
  }
}

function lmStudioTarget(opts: ChatOptions): OpenAiCompatibleTarget {
  const model = opts.lmstudioModel?.trim()
  if (!model) throw new Error('Kein LM-Studio-Modell ausgewählt.')
  const base = (opts.lmstudioUrl ?? DEFAULT_LMSTUDIO_URL).replace(/\/+$/, '')
  return {
    endpoint: `${base}/v1/chat/completions`,
    headers: { 'Content-Type': 'application/json' },
    model,
    friendlyError: (status, body) => friendlyLmStudioError(status, body, model, opts.lmstudioServerName)
  }
}

function openAiCompatibleTarget(backend: ChatBackend, opts: ChatOptions): OpenAiCompatibleTarget {
  return backend === 'lmstudio' ? lmStudioTarget(opts) : cloudTarget(backend as CloudChatBackend, opts)
}

/** Provider-spezifische Datenschutzvorgaben für den Request-Body. */
function cloudRequestPolicy(backend: ChatBackend, opts: ChatOptions): Record<string, unknown> {
  const policy: Record<string, unknown> = {}
  if (backend === 'openrouter' && opts.zeroDataRetention) policy.provider = { zdr: true }
  if (backend === 'openrouter' && opts.disableMiddleOut) policy.transforms = []
  return policy
}

/**
 * Kosten und Verbrauch EINES Cloud-Aufrufs festhalten.
 *
 * Läuft bewusst nach der Antwort und schluckt eigene Fehler: Eine misslungene
 * Kostenerfassung darf niemals den Aufruf scheitern lassen, dessen Kosten sie
 * erfassen soll. Ein lokaler Server kostet nichts — dort wird nie ein Betrag
 * erfasst (ein Eintrag mit 0 wäre keine Messung, sondern eine Behauptung), wohl
 * aber die Geschwindigkeit, wenn er sie meldet (llama.cpp: `timings`).
 */
async function recordCloudCall(
  target: Pick<OpenAiCompatibleTarget, 'model' | 'pricingLookup'>,
  rawUsage: unknown,
  meta: { module: LlmModuleId; runId?: string; wallMs: number; at: number; firstTokenMs?: number; timings?: unknown }
): Promise<void> {
  const lookup = target.pricingLookup
  if (!lookup) {
    try {
      const run = fromLocalServerResponse({ timings: meta.timings, usage: rawUsage }, {
        module: meta.module, runId: meta.runId, model: target.model, wallMs: meta.wallMs, at: meta.at, firstTokenMs: meta.firstTokenMs
      })
      if (run) recordLlmRun(run)
    } catch {
      // Beiwerk, wie unten.
    }
    return
  }
  try {
    const usage = parseCallUsage(rawUsage)
    // Preis nur holen, wenn wir ihn brauchen: OpenRouter meldet den Betrag selbst.
    const pricing = usage?.reportedCostUsd === undefined
      ? await getModelPricing(lookup.backend, lookup.baseUrl, target.model, lookup.apiKey)
      : null
    recordLlmRun(fromCloudResponse(usage, {
      module: meta.module,
      runId: meta.runId,
      model: target.model,
      backend: lookup.backend,
      wallMs: meta.wallMs,
      at: meta.at,
      firstTokenMs: meta.firstTokenMs,
      pricing
    }))
  } catch {
    // Kostenerfassung ist Beiwerk — der Aufruf selbst ist längst erfolgreich.
  }
}

async function chatViaOpenAiCompatible(
  backend: ChatBackend,
  messages: ChatMessage[],
  opts: ChatCallOptions
): Promise<ChatResult> {
  const target = openAiCompatibleTarget(backend, opts)
  const startedAt = Date.now()
  const res = await chatFetch(target.endpoint, {
    method: 'POST',
    headers: target.headers,
    body: JSON.stringify({
      model: target.model,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
      stream: false,
      ...cloudRequestPolicy(backend, opts),
      ...(opts.responseFormat === 'json' && (backend !== 'lmstudio' || opts.lmstudioJsonMode !== false) ? { response_format: { type: 'json_object' } } : {}),
      ...(typeof opts.temperature === 'number' ? { temperature: opts.temperature } : {}),
      ...(typeof opts.topP === 'number' ? { top_p: opts.topP } : {}),
      ...(opts.maxTokens ? { max_tokens: opts.maxTokens + (backend === 'lmstudio' ? Math.max(0, opts.lmstudioExtraTokens ?? 0) : 0) } : {}),
      ...(backend === 'lmstudio' && opts.lmstudioNoThink ? { chat_template_kwargs: { enable_thinking: false } } : {})
    }),
  }, { timeoutMs: opts.timeoutMs ?? 120000, userSignal: opts.signal, beforeEachSend: opts.beforeEachSend })
  if (!res.ok) {
    throw new Error(target.friendlyError(res.status, await res.text()))
  }
  const json = await res.json() as { choices?: OpenAIChatChoice[]; usage?: unknown; timings?: unknown }
  const bodyError = errorInOkBody(json)
  if (bodyError) {
    // Meldet der Anbieter trotz Fehler einen Verbrauch, gehört er in die Kostenbilanz (Codex F16).
    if ((json as { usage?: unknown }).usage) {
      trackPendingTelemetry(opts.telemetryRunId, recordCloudCall(target, (json as { usage?: unknown }).usage, {
        module: opts.telemetryModule, runId: opts.telemetryRunId, wallMs: Date.now() - startedAt, at: startedAt
      }))
    }
    throw new Error(target.friendlyError(bodyError.status, bodyError.body))
  }
  trackPendingTelemetry(opts.telemetryRunId, recordCloudCall(target, json.usage, {
    module: opts.telemetryModule,
    runId: opts.telemetryRunId,
    wallMs: Date.now() - startedAt,
    at: startedAt,
    timings: json.timings
  }))
  return { text: openrouterMessageText(json.choices?.[0]?.message), backend }
}

export async function chat(messages: ChatMessage[], opts: ChatCallOptions): Promise<ChatResult> {
  if (isCloudChatBackend(opts.backend)) {
    await assertCloudAllowed(CLOUD_PROVIDERS[opts.backend].label)
    return chatViaOpenAiCompatible(opts.backend, messages, opts)
  }
  if (opts.backend === 'lmstudio') {
    const url = (opts.lmstudioUrl ?? DEFAULT_LMSTUDIO_URL).replace(/\/+$/, '')
    if (!(await isLmStudioReachable(url))) {
      throw new Error(opts.lmstudioServerName && opts.lmstudioServerName !== 'LM Studio'
        ? `${opts.lmstudioServerName} ist nicht erreichbar (${url}). Bitte den Server starten.`
        : `LM Studio ist nicht erreichbar (${url}). Bitte LM Studio starten und den lokalen Server aktivieren.`)
    }
    return chatViaOpenAiCompatible('lmstudio', messages, opts)
  }
  const ollamaUrl = opts.ollamaUrl ?? DEFAULT_OLLAMA_URL
  if (!(await isOllamaReachable(ollamaUrl))) {
    throw new Error('Ollama ist nicht erreichbar (localhost:11434). Bitte Ollama starten oder ein -cloud-Modell mit `ollama signin` einrichten.')
  }
  return chatViaOllama(messages, opts)
}

// ─── Tool-Use ──────────────────────────────────────────────────────────────

let toolCallCounter = 0
function nextToolCallId(): string {
  toolCallCounter += 1
  return `tc_${Date.now().toString(36)}_${toolCallCounter}`
}

export function ollamaMessageToWire(m: ChatMessage): Record<string, unknown> {
  if (m.role === 'tool') {
    // `tool_name` sagt, zu welchem Werkzeug das Ergebnis gehört. Qwen kommt ohne aus, Muse Glimmer
    // nicht: Ollama brach die zweite Runde mit HTTP 500 ab („tool message has no name or call ID“).
    return { role: 'tool', content: m.content, ...(m.tool_name ? { tool_name: m.tool_name } : {}) }
  }
  if (m.role === 'assistant' && m.tool_calls && m.tool_calls.length > 0) {
    return {
      role: 'assistant',
      content: m.content,
      ...(m.thinking ? { thinking: m.thinking } : {}),
      tool_calls: m.tool_calls.map(tc => ({
        function: { name: tc.name, arguments: tc.arguments }
      }))
    }
  }
  return { role: m.role, content: m.content }
}

interface OllamaToolCallWire {
  function?: { name?: string; arguments?: unknown }
}

async function chatWithToolsViaOllama(
  messages: ChatMessage[],
  tools: ToolDefinition[],
  opts: ChatCallOptions
): Promise<ChatWithToolsResult> {
  const url = opts.ollamaUrl ?? DEFAULT_OLLAMA_URL
  const picked = await pickDefaultOllamaModel(url, opts.ollamaModel)
  if (!picked) throw new Error('Kein Ollama-Modell verfügbar')
  const model = await assertLocalOllamaModel(picked)
  const execution = resolveOllamaExecutionProfile(opts.executionProfile)
  // Sampling kommt ausschliesslich aus dem Ausfuehrungsprofil, nie aus den generischen
  // ChatOptions: Ollama-Modelle bringen abgestimmte Defaults mit, und der Skill-Benchmark
  // misst auf ihnen. Auch KEIN num_predict — der Server laesst die Ausgabe sonst
  // unbegrenzt bis zum Kontextfenster laufen, ein Limit hier waere eine neue Decke.
  // Einzige Ausnahme: ein ausdruecklich gesetztes ollamaNumPredict (folder_digest-Pakete).
  const ollamaOptions = {
    ...(opts.numCtx ? { num_ctx: opts.numCtx } : {}),
    ...(opts.ollamaNumPredict ? { num_predict: opts.ollamaNumPredict } : {}),
    ...(execution.temperature !== undefined ? { temperature: execution.temperature } : {}),
    ...(execution.topP !== undefined ? { top_p: execution.topP } : {})
  }
  console.log(`[chatClient] Ollama tool chat: model=${model}, tools=${tools.map(t => t.name).join(', ')}`)

  const wireTools = tools.map(t => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters
    }
  }))

  const startedAt = Date.now()
  const send = () => chatFetch(`${url}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: messages.map(ollamaMessageToWire),
      // Leere Liste weglassen: manche Server lehnen `tools: []` ab (Auswahlaufruf ohne Werkzeuge).
      ...(wireTools.length ? { tools: wireTools } : {}),
      stream: false,
      ...(opts.ollamaThink !== undefined
        ? { think: opts.ollamaThink }
        : execution.think !== undefined ? { think: execution.think } : {}),
      ...(Object.keys(ollamaOptions).length > 0 ? { options: ollamaOptions } : {})
    }),
  }, { timeoutMs: opts.timeoutMs ?? 180000, userSignal: opts.signal })
  let res = await send()
  if (!res.ok) {
    const body = await res.text()
    // Nur der Lesefehler für Werkzeugaufrufe wird EINMAL wiederholt (siehe isOllamaToolCallParseError).
    if (isOllamaToolCallParseError(res.status, body) && !opts.signal?.aborted) {
      console.warn(`[chatClient] Ollama konnte einen Werkzeugaufruf nicht lesen (${body.slice(0, 120)}) — einmal neu angefragt`)
      res = await send()
      if (!res.ok) throw new Error(friendlyOllamaError(res.status, await res.text(), model))
    } else {
      throw new Error(friendlyOllamaError(res.status, body, model))
    }
  }
  const json = await res.json() as {
    message?: {
      role?: string
      content?: string
      thinking?: string
      tool_calls?: OllamaToolCallWire[]
    }
    prompt_eval_count?: number
    done_reason?: string
  } & OllamaTimings

  recordLlmRun(fromOllamaResponse(json, {
    module: opts.telemetryModule,
    runId: opts.telemetryRunId,
    model,
    wallMs: Date.now() - startedAt,
    at: startedAt,
    hiddenThinking: !!json.message?.thinking,
    executionProfile: opts.executionProfile?.id,
  }))

  const rawCalls = json.message?.tool_calls ?? []
  const toolCalls: ToolCall[] = rawCalls
    .filter(tc => tc.function?.name)
    .map(tc => {
      let args: Record<string, unknown> = {}
      const rawArgs = tc.function?.arguments
      if (rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)) {
        args = rawArgs as Record<string, unknown>
      } else if (typeof rawArgs === 'string') {
        try {
          const parsed = JSON.parse(rawArgs)
          if (parsed && typeof parsed === 'object') args = parsed as Record<string, unknown>
        } catch {
          // Modell hat kaputtes JSON gesendet — args bleibt leer; loop kann darauf reagieren
        }
      }
      return {
        id: nextToolCallId(),
        name: tc.function!.name!,
        arguments: args
      }
    })

  const text = json.message?.content ?? ''
  console.log(`[chatClient] Ollama tool chat result: textChars=${text.length}, toolCalls=${toolCalls.map(tc => tc.name).join(', ') || '(none)'}`)
  const assistantMessage: ChatMessage = {
    role: 'assistant',
    content: text,
    ...((execution.preserveThinking || opts.keepThinking) && json.message?.thinking
      ? { thinking: json.message.thinking }
      : {}),
    tool_calls: toolCalls.length > 0 ? toolCalls : undefined
  }

  return {
    text,
    toolCalls,
    backend: 'ollama',
    assistantMessage,
    promptTokens: json.prompt_eval_count,
    outputCut: json.done_reason === 'length'
  }
}

// ─── OpenAI-kompatibles tool-use (OpenRouter/LLMBase/LM Studio) ──────────────

function openrouterMessageToWire(m: ChatMessage): Record<string, unknown> {
  if (m.role === 'tool') {
    return {
      role: 'tool',
      tool_call_id: m.tool_call_id ?? m.tool_name ?? 'unknown',
      content: m.content
    }
  }
  if (m.role === 'assistant' && m.tool_calls && m.tool_calls.length > 0) {
    return {
      role: 'assistant',
      content: m.content || '',
      tool_calls: m.tool_calls.map(tc => ({
        id: tc.id,
        type: 'function',
        function: { name: tc.name, arguments: JSON.stringify(tc.arguments ?? {}) }
      }))
    }
  }
  return { role: m.role, content: m.content }
}

/**
 * So lange darf ein Antwortstrom ohne ein einziges Byte bleiben. Gemessen (08.12.2026,
 * deepseek-v4.1-flash, elf Aufrufe über OpenRouter und LLMBase): längste Pause 0,7 s, auch in
 * Aufrufen mit 8 600 Denk-Token. Zwei Minuten lassen reichlich Luft für langsamere Modelle. Gilt
 * erst ab den Kopfzeilen der Antwort — die Wartezeit davor deckt weiter nur die Notbremse.
 */
export const STREAM_IDLE_LIMIT_MS = 120_000

export class StreamStalledError extends Error {
  constructor(readonly limitMs: number) {
    super(`Antwortstrom steht: seit ${Math.round(limitMs / 1000)} s kam kein Byte mehr`)
    this.name = 'StreamStalledError'
  }
}

/** Der Strom endete ohne Abschlusszeichen — die Antwort ist unvollständig (agy F18). */
export class StreamIncompleteError extends Error {
  constructor() {
    super('Antwortstrom endete vorzeitig, ohne Abschluss')
    this.name = 'StreamIncompleteError'
  }
}

type ToolChatBody = { choices?: OpenAIChatChoice[]; usage?: { prompt_tokens?: number; completion_tokens?: number }; error?: unknown; /** Nur bei Fehler-Ereignis im Strom: so viele Zeichen Inhalt kamen davor an. */ receivedBeforeError?: number }

function isEventStream(res: Response): boolean {
  return /text\/event-stream/i.test(res.headers.get('content-type') ?? '')
}

/**
 * Liest die gestreamte Antwort eines Cloud-Werkzeugaufrufs und setzt sie zu demselben Körper
 * zusammen, den `stream: false` geliefert hätte (agy F05).
 *
 * Warum gestreamt: Ohne Strom fließt minutenlang kein Byte, bis die ganze Antwort (bis 32 000
 * Token) fertig ist. Stille Verbindungen werden unterwegs getrennt, der Nutzer sieht nichts, und
 * „Abbrechen“ schließt nur den lokalen Socket, während der Anbieter weiterschreibt. Im Strom
 * halten Lebenszeichen die Leitung offen, und das Schließen beendet die Erzeugung.
 *
 * Werkzeugaufrufe kommen stückweise: Name und Kennung im ersten Stück je `index`, die Argumente
 * als Textfetzen, die erst zusammen gültiges JSON ergeben. Ein Fehler-Ereignis mitten im Strom
 * wird zum Fehlerkörper ohne `choices` — der bis dahin gemeldete Verbrauch bleibt dabei.
 */
export async function readToolCallStream(
  res: Response,
  onProgress?: (progress: { receivedChars: number }) => void,
  idleLimitMs: number = STREAM_IDLE_LIMIT_MS
): Promise<ToolChatBody> {
  const reader = res.body?.getReader()
  if (!reader) throw new Error('Keine Antwortdaten vom Anbieter')
  let longestGapMs = 0
  let chunks = 0
  let lastByteAt = Date.now()
  // Stillstandsgrenze: Zählt JEDES Byte, auch Lebenszeichen ohne Inhalt. Kommt so lange nichts,
  // ist die Verbindung faktisch tot — der Strom wird geschlossen (das beendet auch die Erzeugung
  // beim Anbieter), statt bis zur 20-Minuten-Notbremse zu warten.
  const readOrStall = async (): Promise<ReadableStreamReadResult<Uint8Array>> => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const stalled = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new StreamStalledError(idleLimitMs)), idleLimitMs)
    })
    // Verliert `read()` das Rennen, bleibt es offen und wird durch `cancel()` oder einen
    // Verbindungsfehler später abgelehnt — ohne Fänger wäre das eine unbehandelte Ablehnung (agy F20).
    const read = reader.read()
    read.catch(() => {})
    try {
      return await Promise.race([read, stalled])
    } catch (e) {
      if (e instanceof StreamStalledError) void reader.cancel().catch(() => {})
      throw e
    } finally {
      clearTimeout(timer)
    }
  }
  const decoder = new TextDecoder()
  let buffer = ''
  let content = ''
  let reasoning = ''
  let finishReason: string | null | undefined
  let usage: ToolChatBody['usage']
  let error: unknown
  let received = 0
  let sawDone = false
  const calls: Array<{ id?: string; name: string; args: string }> = []

  const handle = (line: string) => {
    const trimmed = line.trim()
    if (!trimmed.startsWith('data:')) return // Leerzeile oder Lebenszeichen (": OPENROUTER PROCESSING")
    const data = trimmed.slice(5).trim()
    if (data === '[DONE]') { sawDone = true; return }
    if (!data) return
    let json: {
      choices?: Array<{
        finish_reason?: string | null
        delta?: {
          content?: string | null
          reasoning?: string | null
          reasoning_content?: string | null
          tool_calls?: Array<{ index?: number; id?: string; function?: { name?: string; arguments?: unknown } }>
        }
      }>
      usage?: ToolChatBody['usage']
      error?: unknown
    }
    try { json = JSON.parse(data) } catch { return }
    if (json.usage) usage = json.usage
    if (json.error !== undefined && json.error !== null) error = json.error
    const choice = json.choices?.[0]
    if (!choice) return
    if (choice.finish_reason) finishReason = choice.finish_reason
    const delta = choice.delta
    if (!delta) return
    if (delta.content) { content += delta.content; received += delta.content.length }
    // `||`, nicht `??`: ein leeres `reasoning` darf ein gefülltes `reasoning_content` nicht verdecken (agy F17).
    const think = delta.reasoning || delta.reasoning_content
    if (think) { reasoning += think; received += think.length }
    for (const tc of delta.tool_calls ?? []) {
      // Nicht jeder Anbieter stückelt wie OpenAI (agy F17): ohne `index` beginnt mit einer neuen
      // Kennung — oder einem neuen Namen, wenn der letzte Aufruf schon einen hat — ein neuer Aufruf.
      let index: number
      if (typeof tc.index === 'number' && Number.isInteger(tc.index) && tc.index >= 0) {
        index = tc.index
      } else {
        const last = calls[calls.length - 1]
        // Eine Kennung, die erst im zweiten Stück kommt, und ein Name in zwei Stücken gehören zum
        // SELBEN Aufruf (agy F25): neu ist er nur bei ANDERER Kennung als der schon bekannten, oder —
        // ganz ohne Kennung — bei einem Namen, nachdem der letzte Aufruf schon Argumente hat.
        const startsNew = !last || (tc.id ? !!last.id && tc.id !== last.id : !!tc.function?.name && !!last.name && !!last.args)
        index = startsNew ? calls.length : calls.length - 1
      }
      const slot = (calls[index] ??= { name: '', args: '' })
      if (tc.id) slot.id = tc.id
      if (tc.function?.name) slot.name += tc.function.name
      const args = tc.function?.arguments
      if (typeof args === 'string') {
        slot.args += args
        received += args.length
      } else if (args && typeof args === 'object') {
        // Argumente als fertiges Objekt statt als Textfetzen (wie auf dem Ollama-Weg).
        slot.args = JSON.stringify(args)
        received += slot.args.length
      }
    }
  }

  while (true) {
    const { done, value } = await readOrStall()
    if (done) break
    const now = Date.now()
    longestGapMs = Math.max(longestGapMs, now - lastByteAt)
    lastByteAt = now
    chunks++
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) handle(line)
    onProgress?.({ receivedChars: received })
  }
  if (buffer) handle(buffer)
  // Messwert für die Stillstandsgrenze: die längste Pause zwischen zwei Datenstücken.
  console.log(`[LLM] Antwortstrom: ${chunks} Stücke, längste Pause ${(longestGapMs / 1000).toFixed(1)} s`)

  if (error !== undefined) return { error, usage, receivedBeforeError: received }
  // Ein Strom ohne Abschlussgrund und ohne `[DONE]` wurde unterwegs beendet, auch wenn die
  // Verbindung „ordentlich“ schloss. Als fertig durchgereicht, würde ein halber Werkzeugaufruf mit
  // leeren Angaben ausgeführt oder halber Text als Ergebnis gewertet (agy F18).
  if (!finishReason && !sawDone) throw new StreamIncompleteError()
  return {
    choices: [{
      finish_reason: finishReason,
      message: {
        role: 'assistant',
        content,
        reasoning: reasoning || null,
        tool_calls: calls.filter(Boolean).map(c => ({ id: c.id, type: 'function', function: { name: c.name, arguments: c.args } }))
      }
    }],
    usage
  }
}

/** Unter dieser Restzeit lohnt die Wiederholung eines abgerissenen Stroms nicht mehr. */
const STREAM_RETRY_MIN_REMAINING_MS = 30_000

/**
 * Modelle, die lange Antworten nicht als Strom liefern (`backend:modell`), für diese App-Sitzung.
 *
 * Gemessen am 08.12.2026 mit `google/gemini-4-neon` über OpenRouter, dreimal in Folge: Beim großen
 * Schreibaufruf kam rund 200 s lang kein einziges Datenstück (nur Lebenszeichen), dann das
 * Fehler-Ereignis `504 … error_type: timeout`. Das Modell liefert einen Werkzeugaufruf erst, wenn
 * er fertig ist, und OpenRouter wartet im Strom nicht so lange auf das erste Zeichen. Ohne Strom
 * gab es diese Grenze nicht (565 s am 07.12.2026). Solche Modelle laufen deshalb ohne Strom weiter.
 */
const STREAM_FIRST_BYTE_TIMEOUT = new Set<string>()

/** Fehler-Ereignis „Zeitüberschreitung“, bevor irgendein Inhalt kam. */
function isFirstByteTimeout(body: ToolChatBody): boolean {
  if (body.error === undefined || body.error === null || body.choices?.length || body.receivedBeforeError) return false
  const err = body.error as { code?: unknown; metadata?: { error_type?: unknown } }
  return Number(err?.code) === 504 || err?.metadata?.error_type === 'timeout'
}

/** Modelle, deren Endpunkt `stream_options` abgelehnt hat (`backend:modell`), für diese App-Sitzung. */
const STREAM_USAGE_OPTION_REJECTED = new Set<string>()

async function chatWithToolsViaOpenAiCompatible(
  backend: ChatBackend,
  messages: ChatMessage[],
  tools: ToolDefinition[],
  opts: ChatCallOptions
): Promise<ChatWithToolsResult> {
  const target = openAiCompatibleTarget(backend, opts)
  const wireTools = tools.map(t => ({
    type: 'function',
    function: { name: t.name, description: t.description, parameters: t.parameters }
  }))

  // Cloud wird gestreamt (agy F05); LM Studio bleibt beim einteiligen Körper — dort gibt es
  // weder Zwischenstationen, die stille Leitungen trennen, noch Kosten nach dem Abbruch.
  const totalMs = opts.timeoutMs ?? 180000
  const startedAt = Date.now()
  // Die Stillstandsgrenze muss unter der Zeitgrenze des Aufrufs liegen, sonst bleibt für die
  // Wiederholung nie Zeit: die Petrol-Websuche ruft mit 120 s auf, genau der Stillstandsgrenze (agy F27).
  const idleLimitMs = Math.min(STREAM_IDLE_LIMIT_MS, Math.floor(totalMs / 3))
  const usageOptionKey = `${backend}:${target.model}`
  let streaming = isCloudChatBackend(backend) && !STREAM_FIRST_BYTE_TIMEOUT.has(usageOptionKey)
  const post = (timeoutMs: number, withUsageOption: boolean): Promise<Response> =>
    chatFetch(target.endpoint, {
      method: 'POST',
      headers: target.headers,
      body: JSON.stringify({
        model: target.model,
        messages: messages.map(openrouterMessageToWire),
        ...(wireTools.length ? { tools: wireTools } : {}),
        stream: streaming,
        // Ohne diese Angabe fehlt bei manchen Anbietern der Verbrauch im Strom — an ihm hängen
        // Kostenbilanz, Kostengrenze und die Erkennung der ausgeschöpften Ausgabegrenze.
        ...(withUsageOption ? { stream_options: { include_usage: true } } : {}),
        ...cloudRequestPolicy(backend, opts),
        ...(typeof opts.temperature === 'number' ? { temperature: opts.temperature } : {}),
        ...(typeof opts.topP === 'number' ? { top_p: opts.topP } : {}),
        ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
        // Denkschritte zählen gegen max_tokens; ohne Budget fraßen sie die Antwort auf (F08).
        ...(backend === 'openrouter' && opts.reasoningMaxTokens ? { reasoning: { max_tokens: opts.reasoningMaxTokens } } : {})
      }),
      // Gestreamt fährt DIESE Funktion die eine Wiederholung über Aufbau und Strom (agy F19).
    }, { timeoutMs, userSignal: opts.signal, noRetry: streaming })
  const send = async (timeoutMs: number): Promise<Response> => {
    const withUsageOption = streaming && !STREAM_USAGE_OPTION_REJECTED.has(usageOptionKey)
    let r = await post(timeoutMs, withUsageOption)
    if (!r.ok) {
      const body = await r.text()
      // Nicht jeder Endpunkt nimmt `stream_options` an (agy F21): einmal ohne senden und es sich
      // für dieses Modell merken. Der Verbrauch fehlt dann im Strom — der Aufrufer sieht das an
      // `usage: undefined` und warnt.
      if (!(withUsageOption && r.status === 400 && /stream_options|include_usage/i.test(body))) {
        throw new Error(target.friendlyError(r.status, body))
      }
      console.log(`[LLM] ${target.model} lehnt stream_options ab — Aufruf ohne Verbrauchsangabe im Strom`)
      STREAM_USAGE_OPTION_REJECTED.add(usageOptionKey)
      r = await post(timeoutMs, false)
      if (!r.ok) throw new Error(target.friendlyError(r.status, await r.text()))
    }
    return r
  }
  // Ein Anbieter, der `stream` übergeht, antwortet mit gewöhnlichem JSON — auch das wird gelesen.
  const attempt = async (timeoutMs: number): Promise<ToolChatBody> => {
    const r = await send(timeoutMs)
    return streaming && isEventStream(r) ? readToolCallStream(r, opts.onStreamProgress, idleLimitMs) : await r.json() as ToolChatBody
  }

  let json: ToolChatBody
  if (!streaming) {
    json = await attempt(totalMs)
  } else {
    // EINE Klammer über Verbindungsaufbau und Antwortstrom: höchstens zwei Versuche, egal an
    // welcher Stelle es reißt (agy F19). Wiederholt wird nach Verbindungsabriss, Stillstand und
    // vorzeitigem Strom-Ende — nie nach Nutzer-Abbruch, Zeitüberschreitung oder HTTP-Fehler.
    // Der abgerissene Versuch kann beim Anbieter berechnet worden sein, ohne dass ein Verbrauch ankam.
    const broken = (x: unknown) => x instanceof StreamStalledError || x instanceof StreamIncompleteError || isTransientNetworkError(x)
    const failure = (x: unknown, retried: boolean): Error => {
      const again = retried ? ' — auch der Wiederholungsversuch schlug fehl' : ''
      if (x instanceof StreamStalledError) {
        return new Error(`Der Anbieter hat ${Math.round(x.limitMs / 1000)} Sekunden lang keine Daten mehr gesendet${again}. Später erneut versuchen oder ein anderes Modell wählen.`)
      }
      if (x instanceof StreamIncompleteError) {
        return new Error(`Die Antwort des Anbieters endete vorzeitig und ist unvollständig${again}. Später erneut versuchen oder ein anderes Modell wählen.`)
      }
      return new Error(
        `Die Netzwerkverbindung wurde während der Anfrage unterbrochen (z. B. Ruhezustand, WLAN- oder VPN-Wechsel)${again}. ` +
        `Bitte die Verbindung prüfen und den Vorgang erneut starten. (${errorChainText(x)})`
      )
    }
    try {
      json = await attempt(totalMs)
    } catch (e) {
      if (opts.signal?.aborted) throw e
      if (!broken(e)) {
        console.log(`[LLM] Anfrage fehlgeschlagen, kein Wiederholungsfall: ${errorChainText(e)}`)
        throw e
      }
      console.log(`[LLM] Cloud-Aufruf nach ${Math.round((Date.now() - startedAt) / 1000)} s abgerissen: ${errorChainText(e)}`)
      const suspended = /ERR_NETWORK_IO_SUSPENDED/i.test(errorChainText(e))
      // Reicht die Restzeit ohnehin nicht, gleich melden statt erst die Pause abzuwarten (agy F27).
      if (!suspended && totalMs - (Date.now() - startedAt) - CHAT_RETRY_DELAY_MS < STREAM_RETRY_MIN_REMAINING_MS) throw failure(e, false)
      // Abbrechbare Pause — „Abbrechen“ wartet nicht die 1,5 s ab (agy F20).
      await new Promise<void>(resolve => {
        const timer = setTimeout(done, CHAT_RETRY_DELAY_MS)
        function done() { clearTimeout(timer); opts.signal?.removeEventListener('abort', done); resolve() }
        opts.signal?.addEventListener('abort', done, { once: true })
      })
      if (opts.signal?.aborted) throw e
      // Zeitfenster der Wiederholung: die Restzeit des Aufrufs, damit er insgesamt bei der
      // Zeitgrenze bleibt. Ausnahme Ruhezustand: dort ist die verstrichene Zeit keine Arbeitszeit —
      // die Restzeit wäre nach dem Aufwachen längst negativ, und genau für diesen Fall gibt es
      // die Wiederholung. Sie bekommt deshalb ein frisches Fenster.
      const retryMs = suspended ? totalMs : totalMs - (Date.now() - startedAt)
      if (!suspended && retryMs < STREAM_RETRY_MIN_REMAINING_MS) throw failure(e, false)
      console.log('[LLM] Netzverbindung war unterbrochen — Anfrage wird einmal wiederholt')
      opts.onStreamProgress?.({ receivedChars: 0, retry: true, stalled: e instanceof StreamStalledError })
      try {
        json = await attempt(retryMs)
      } catch (e2) {
        if (opts.signal?.aborted || !broken(e2)) throw e2
        throw failure(e2, true)
      }
    }
  }
  // Der Strom lief in die Zeitüberschreitung, bevor ein Zeichen kam: dieses Modell liefert die
  // Antwort erst am Stück. Einmal ohne Strom wiederholen und es sich für das Modell merken.
  if (streaming && isFirstByteTimeout(json) && !opts.signal?.aborted) {
    const remaining = totalMs - (Date.now() - startedAt)
    if (remaining >= STREAM_RETRY_MIN_REMAINING_MS) {
      console.log(`[LLM] ${target.model}: Strom nach ${Math.round((Date.now() - startedAt) / 1000)} s ohne Inhalt abgebrochen — Aufruf wird ohne Strom wiederholt, das Modell läuft ab jetzt ohne Strom`)
      STREAM_FIRST_BYTE_TIMEOUT.add(usageOptionKey)
      opts.onStreamProgress?.({ receivedChars: 0, retry: true, unstreamed: true })
      streaming = false
      json = await attempt(remaining)
    }
  }
  const bodyError = errorInOkBody(json)
  if (bodyError) {
    // Meldet der Anbieter trotz Fehler einen Verbrauch, gehört er in die Kostenbilanz (Codex F16).
    if ((json as { usage?: unknown }).usage) {
      trackPendingTelemetry(opts.telemetryRunId, recordCloudCall(target, (json as { usage?: unknown }).usage, {
        module: opts.telemetryModule, runId: opts.telemetryRunId, wallMs: Date.now() - startedAt, at: startedAt
      }))
    }
    throw new Error(target.friendlyError(bodyError.status, bodyError.body))
  }
  // Jede Iteration des Agenten-Loops ist ein eigener bezahlter Aufruf — hier wird
  // sie einzeln erfasst, aggregiert wird erst im Loop (shared/llmCost.ts sumCalls).
  trackPendingTelemetry(opts.telemetryRunId, recordCloudCall(target, json.usage, {
    module: opts.telemetryModule,
    runId: opts.telemetryRunId,
    wallMs: Date.now() - startedAt,
    at: startedAt,
    timings: (json as { timings?: unknown }).timings
  }))
  const msg = json.choices?.[0]?.message
  const rawCalls = msg?.tool_calls ?? []
  const toolCalls: ToolCall[] = rawCalls
    .filter(tc => tc.function?.name)
    .map(tc => {
      let args: Record<string, unknown> = {}
      const rawArgs = tc.function?.arguments
      if (typeof rawArgs === 'string' && rawArgs.trim()) {
        try {
          const parsed = JSON.parse(rawArgs)
          if (parsed && typeof parsed === 'object') args = parsed as Record<string, unknown>
        } catch {
          // kaputtes JSON — args leer
        }
      }
      return {
        id: tc.id || nextToolCallId(),
        name: tc.function!.name!,
        arguments: args
      }
    })

  // Reasoning-Modelle (DeepSeek V4, gpt-oss, …) liefern eine Runde OHNE Werkzeugaufruf
  // manchmal mit leerem `content`; die Antwort steht dann in `reasoning`. Ohne diesen
  // Rückfall sieht der Agenten-Loop „kein Werkzeug UND kein Text", schiebt einmal nach
  // und bricht dann mit „ohne Ergebnis beendet — stärkeres Modell wählen" ab, obwohl das
  // Modell geantwortet hat (real mit deepseek-v4-flash über OpenRouter).
  // Bewusst NUR im werkzeuglosen Fall: auf Tool-Runden ist leeres content der Normalfall,
  // dort würde der Denk-Text in die Historie wandern und den Kontext aufblähen.
  const text = toolCalls.length > 0 ? (msg?.content ?? '') : openrouterMessageText(msg)
  const assistantMessage: ChatMessage = {
    role: 'assistant',
    content: text,
    tool_calls: toolCalls.length > 0 ? toolCalls : undefined
  }
  return {
    text, toolCalls, backend, assistantMessage,
    promptTokens: json.usage?.prompt_tokens,
    usage: parseCallUsage(json.usage) ?? undefined,
    outputCut: isCloudOutputCut(json.choices?.[0]?.finish_reason, json.usage?.completion_tokens, opts.maxTokens)
  }
}

export async function chatWithTools(
  messages: ChatMessage[],
  tools: ToolDefinition[],
  opts: ChatCallOptions
): Promise<ChatWithToolsResult> {
  if (isCloudChatBackend(opts.backend)) {
    await assertCloudAllowed(CLOUD_PROVIDERS[opts.backend].label)
    return chatWithToolsViaOpenAiCompatible(opts.backend, messages, tools, opts)
  }
  if (opts.backend === 'lmstudio') {
    const url = (opts.lmstudioUrl ?? DEFAULT_LMSTUDIO_URL).replace(/\/+$/, '')
    if (!(await isLmStudioReachable(url))) {
      throw new Error(`LM Studio ist nicht erreichbar (${url}). Bitte LM Studio starten und den lokalen Server aktivieren.`)
    }
    return chatWithToolsViaOpenAiCompatible('lmstudio', messages, tools, opts)
  }
  const ollamaUrl = opts.ollamaUrl ?? DEFAULT_OLLAMA_URL
  if (!(await isOllamaReachable(ollamaUrl))) {
    throw new Error('Ollama ist nicht erreichbar (localhost:11434). Bitte Ollama starten.')
  }
  return chatWithToolsViaOllama(messages, tools, opts)
}

// ─── Cloud (OpenRouter/LLMBase): Streaming-Chat (SSE) ───────────────────────
// Streamt Token für Token via onToken-Callback und liefert am Ende den
// Gesamttext. Für Notes-Chat & Co., damit Cloud sich wie das lokale Ollama-
// Streaming anfühlt (kein „hängen" bis die ganze Antwort da ist).
/** Text, oder bei Bildern die OpenAI-Teileliste (Text zuerst, dann `image_url` als data-URL). */
export function cloudContent(m: Pick<ChatMessage, 'content' | 'images'>): string | Array<Record<string, unknown>> {
  if (!m.images?.length) return m.content
  return [
    { type: 'text', text: m.content },
    ...m.images.map(b64 => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${b64}` } }))
  ]
}

export async function streamCloudChat(
  messages: ChatMessage[],
  opts: { backend: CloudChatBackend; apiKey: string; model: string; signal?: AbortSignal; telemetryModule: LlmModuleId; telemetryRunId?: string; disableMiddleOut?: boolean },
  onToken: (delta: string) => void
): Promise<string> {
  const label = CLOUD_PROVIDERS[opts.backend].label
  await assertCloudAllowed(label)
  if (!opts.apiKey) throw new Error(`${label}-API-Key fehlt.`)
  if (!opts.model) throw new Error(`Kein ${label}-Modell ausgewählt.`)

  const startedAt = Date.now()
  let firstTokenMs: number | undefined
  // Manche Anbieter schicken im letzten Stream-Chunk einen usage-Block. Wir fordern ihn
  // nicht eigens an (stream_options ist nicht bei jedem Anbieter erlaubt) — kommt er,
  // wird er genommen; kommt er nicht, zählt der Aufruf als „ohne Preis", nie als 0.
  let usage: unknown = undefined
  let streamError: { status: number; body: string } | null = null
  const res = await fetch(`${CLOUD_PROVIDERS[opts.backend].baseUrl}/chat/completions`, {
    method: 'POST',
    headers: cloudHeaders(opts.backend, opts.apiKey),
    body: JSON.stringify({
      model: opts.model,
      messages: messages.map(m => ({ role: m.role, content: cloudContent(m) })),
      stream: true,
      // Zu langer Prompt soll bei OpenRouter laut scheitern, nicht still in der Mitte gekürzt werden.
      ...(opts.backend === 'openrouter' && opts.disableMiddleOut ? { transforms: [] } : {})
    }),
    signal: opts.signal
  })
  if (!res.ok) {
    throw new Error(friendlyCloudError(opts.backend, res.status, await res.text(), opts.model))
  }
  const reader = res.body?.getReader()
  if (!reader) throw new Error(`Keine Response-Daten von ${label}`)

  const decoder = new TextDecoder()
  let full = ''
  let buffer = ''
  // Anfang der Rohantwort: manche Fehler kommen als gewöhnliches JSON statt als Ereignisstrom.
  let head = ''
  // Fehler mitten im Strom (Codex F12): OpenRouter schickt eine Drosselung oder einen Ausfall beim
  // Modellanbieter als Ereignis `data: {"error": …}`. Vorher wurde das übergangen und eine leere
  // oder halbe Antwort als fertig zurückgegeben. Der Verbrauch bis dahin wird noch erfasst.
  const failStream = (err: { status: number; body: string }): never => {
    trackPendingTelemetry(opts.telemetryRunId, recordCloudCall(
      { model: opts.model, pricingLookup: { backend: opts.backend, baseUrl: CLOUD_PROVIDERS[opts.backend].baseUrl, apiKey: opts.apiKey } },
      usage,
      { module: opts.telemetryModule, runId: opts.telemetryRunId, wallMs: Date.now() - startedAt, at: startedAt, firstTokenMs }
    ))
    const msg = friendlyCloudError(opts.backend, err.status, err.body, opts.model)
    throw new Error(full.trim() ? `${msg} Die Antwort brach danach ab und ist unvollständig.` : msg)
  }
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    const chunk = decoder.decode(value, { stream: true })
    if (head.length < 4000) head += chunk
    buffer += chunk
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || !trimmed.startsWith('data:')) continue
      const data = trimmed.slice(5).trim()
      if (data === '[DONE]') continue
      try {
        const json = JSON.parse(data) as { choices?: Array<{ delta?: { content?: string } }>; usage?: unknown; error?: unknown }
        if (json.usage) usage = json.usage
        if (json.error !== undefined && json.error !== null) streamError = streamErrorOf(json)
        const delta = json.choices?.[0]?.delta?.content
        if (delta) {
          if (firstTokenMs === undefined) firstTokenMs = Date.now() - startedAt
          full += delta
          onToken(delta)
        }
      } catch {
        // unvollständige/Kommentar-Zeile (OpenRouter sendet gelegentlich ": OPENROUTER PROCESSING")
      }
      if (streamError) failStream(streamError)
    }
  }
  // Gar kein Ereignisstrom, sondern ein JSON-Körper mit Fehler (HTTP 200).
  if (!full) {
    try {
      const whole = errorInOkBody(JSON.parse(head))
      if (whole) failStream(whole)
    } catch (e) {
      if (e instanceof Error && !(e instanceof SyntaxError)) throw e
    }
  }
  // Bis 09/2026 wurde Cloud-Streaming gar nicht erfasst — weder Dauer noch Kosten.
  trackPendingTelemetry(opts.telemetryRunId, recordCloudCall(
    { model: opts.model, pricingLookup: { backend: opts.backend, baseUrl: CLOUD_PROVIDERS[opts.backend].baseUrl, apiKey: opts.apiKey } },
    usage,
    { module: opts.telemetryModule, runId: opts.telemetryRunId, wallMs: Date.now() - startedAt, at: startedAt, firstTokenMs }
  ))
  return full
}

// Historischer Name — OpenRouter-Streaming, bestehende Aufrufer bleiben gültig.
export async function streamOpenRouterChat(
  messages: ChatMessage[],
  opts: { apiKey: string; model: string; signal?: AbortSignal; telemetryModule: LlmModuleId; telemetryRunId?: string },
  onToken: (delta: string) => void
): Promise<string> {
  return streamCloudChat(messages, { ...opts, backend: 'openrouter' }, onToken)
}

/**
 * Kostenbilanz über die Aufrufe EINES Laufs (z.B. alle Iterationen des Agenten).
 *
 * Liegt hier statt beim Aufrufer, weil nur der chatClient weiß, welche Adresse und
 * welcher Schlüssel zum Backend gehören. Lokale Backends geben undefined zurück —
 * nicht 0: ein lokaler Lauf hat keine Kosten, nicht die Kosten null.
 */
/**
 * Preiskatalog im Hintergrund warmlaufen lassen.
 *
 * Ohne das zahlt der Nutzer die Katalog-Abfrage als WARTEZEIT: costOfCalls läuft
 * erst, wenn das Modell fertig ist, und bei LLMBase (meldet keine Kosten, also
 * wird immer ein Preis gebraucht) hing der erste Lauf einer Sitzung danach noch
 * bis zu 10 Sekunden — für eine Zahl, die er nicht einmal zu sehen bekommt.
 * Beim Start des Laufs angestoßen ist der Katalog längst da, wenn er gebraucht wird.
 */
export function warmPricingCache(opts: ChatOptions): void {
  if (!isCloudChatBackend(opts.backend)) return
  const backend = opts.backend as CloudChatBackend
  const model = (backend === 'llmbase' ? opts.llmbaseModel : opts.openrouterModel)?.trim()
  if (!model) return
  const apiKey = (backend === 'llmbase' ? opts.llmbaseApiKey : opts.openrouterApiKey)?.trim()
  void getModelPricing(backend, CLOUD_PROVIDERS[backend].baseUrl, model, apiKey).catch(() => undefined)
}

/**
 * Kontextfenster des Cloud-Modells laut Anbieterkatalog (roh), null bei lokalen Wegen
 * oder ohne Katalogwert. Teilt sich Abruf und Cache mit den Preisen.
 */
export async function catalogContextLength(
  opts: ChatOptions,
  wait?: { timeoutMs: number; signal?: AbortSignal }
): Promise<number | null> {
  if (!isCloudChatBackend(opts.backend)) return null
  const backend = opts.backend as CloudChatBackend
  const model = (backend === 'llmbase' ? opts.llmbaseModel : opts.openrouterModel)?.trim()
  if (!model) return null
  const apiKey = (backend === 'llmbase' ? opts.llmbaseApiKey : opts.openrouterApiKey)?.trim()
  const lookup = getModelContextLength(backend, CLOUD_PROVIDERS[backend].baseUrl, model, apiKey).catch(() => null)
  if (!wait) return lookup
  // Begrenzt warten: Der Abruf läuft im Hintergrund weiter und füllt den Cache für den
  // nächsten Lauf, dieser rechnet bei Zeitüberschreitung oder Abbruch mit der Annahme.
  return new Promise<number | null>(resolve => {
    const timer = setTimeout(() => finish(null), wait.timeoutMs)
    const onAbort = (): void => finish(null)
    function finish(value: number | null): void {
      clearTimeout(timer)
      wait!.signal?.removeEventListener('abort', onAbort)
      resolve(value)
    }
    if (wait.signal?.aborted) return finish(null)
    wait.signal?.addEventListener('abort', onAbort, { once: true })
    void lookup.then(finish)
  })
}

/**
 * Größte Ausgabe je Antwort laut Katalog des Cloud-Anbieters; null bei lokalen Wegen oder ohne
 * Angabe. Nutzt denselben Katalogabruf wie catalogContextLength — danach aufgerufen, wartet es nicht.
 */
export async function catalogMaxOutputTokens(opts: ChatOptions): Promise<number | null> {
  if (!isCloudChatBackend(opts.backend)) return null
  const backend = opts.backend as CloudChatBackend
  const model = (backend === 'llmbase' ? opts.llmbaseModel : opts.openrouterModel)?.trim()
  if (!model) return null
  const apiKey = (backend === 'llmbase' ? opts.llmbaseApiKey : opts.openrouterApiKey)?.trim()
  return getModelMaxOutput(backend, CLOUD_PROVIDERS[backend].baseUrl, model, apiKey).catch(() => null)
}

/**
 * Nimmt das Modell ein Denkbudget an? Nur OpenRouter: dort nennt der Katalog je Modell
 * `supported_parameters`. LLMBase bietet nur die Stufen „hoch“/„maximal“ — nichts zu bremsen.
 */
export async function catalogReasoningParam(opts: ChatOptions): Promise<boolean> {
  if (opts.backend !== 'openrouter') return false
  const model = opts.openrouterModel?.trim()
  if (!model) return false
  return getModelReasoningParam('openrouter', CLOUD_PROVIDERS.openrouter.baseUrl, model, opts.openrouterApiKey?.trim()).catch(() => false)
}

/** Nimmt das Cloud-Modell Bilder an (Katalog)? 'unknown' bei lokalen Wegen oder ohne Angabe. */
export async function catalogImageInput(opts: ChatOptions): Promise<'yes' | 'no' | 'unknown'> {
  if (!isCloudChatBackend(opts.backend)) return 'unknown'
  const backend = opts.backend as CloudChatBackend
  const model = (backend === 'llmbase' ? opts.llmbaseModel : opts.openrouterModel)?.trim()
  if (!model) return 'unknown'
  const apiKey = (backend === 'llmbase' ? opts.llmbaseApiKey : opts.openrouterApiKey)?.trim()
  return getModelImageInput(backend, CLOUD_PROVIDERS[backend].baseUrl, model, apiKey).catch(() => 'unknown' as const)
}

export async function costOfCalls(
  usages: Array<CallUsage | null>,
  opts: ChatOptions
): Promise<RunCost | undefined> {
  if (!isCloudChatBackend(opts.backend)) return undefined
  const backend = opts.backend as CloudChatBackend
  const model = (backend === 'llmbase' ? opts.llmbaseModel : opts.openrouterModel)?.trim()
  const apiKey = (backend === 'llmbase' ? opts.llmbaseApiKey : opts.openrouterApiKey)?.trim()
  if (!model) return undefined
  // Preis nur holen, wenn mindestens ein Aufruf keinen gemeldeten Betrag hatte.
  const needsPricing = usages.some(u => u && u.reportedCostUsd === undefined)
  const pricing = needsPricing
    ? await getModelPricing(backend, CLOUD_PROVIDERS[backend].baseUrl, model, apiKey)
    : null
  return sumCalls(usages.map(usage => ({ usage, pricing })))
}

// ─── Cloud (OpenRouter/LLMBase): Modell-Liste (für Settings-Picker) ──────────

export interface OpenRouterModelInfo {
  id: string
  name: string
  contextLength?: number
  // USD je EINZELNEM Token, als String wie vom Anbieter geliefert (0.00000015).
  // NICHT je Million — der alte Kommentar behauptete das und der Picker zeigte
  // darum eine Zahl, aus der niemand einen Preis ablesen konnte. Umrechnung und
  // Anzeige stehen in shared/llmCost.ts (parseModelPricing/formatPricing).
  promptPrice?: string
  completionPrice?: string
  pricing?: ModelPricing      // schon umgerechnet: USD je 1 Mio. Token
}

export async function listCloudModels(backend: CloudChatBackend, apiKey: string): Promise<OpenRouterModelInfo[]> {
  const { label, baseUrl } = CLOUD_PROVIDERS[backend]
  // metadata=true ist für LLMBase Pflicht: ohne den Parameter fehlt das
  // pricing-Feld vollständig (am Livekatalog geprüft, 27.08.2026). OpenRouter
  // liefert die Preise ohnehin und ignoriert den Parameter.
  const res = await fetch(`${baseUrl}/models?metadata=true`, {
    headers: apiKey ? { 'Authorization': `Bearer ${apiKey}` } : {},
    signal: AbortSignal.timeout(10000)
  })
  if (!res.ok) throw new Error(`${label} Modell-Liste ${res.status}: ${await res.text()}`)
  const json = await res.json() as {
    data?: Array<{
      id?: string
      name?: string
      context_length?: number
      pricing?: { prompt?: string; completion?: string }
    }>
  }
  return (json.data ?? [])
    .filter(m => m.id)
    .map(m => ({
      id: m.id!,
      name: m.name || m.id!,
      contextLength: m.context_length,
      promptPrice: m.pricing?.prompt,
      completionPrice: m.pricing?.completion,
      pricing: parseModelPricing(m.pricing) ?? undefined
    }))
}

// Historischer Name — bestehende Aufrufer bleiben gültig.
export async function listOpenRouterModels(apiKey: string): Promise<OpenRouterModelInfo[]> {
  return listCloudModels('openrouter', apiKey)
}
