// Ein gemeinsamer Weg für die KI-Funktionen im Main, die bisher fest Ollama riefen
// (Gehirn, Mail-Analyse, Projekt-Status …).
//
// Nutzerentscheidung 12.12.2026: Die gewählte Laufzeit macht alles. Ist ein lokaler Server
// (llama.cpp, PolyStrata, LM Studio) gewählt, läuft die Funktion über dessen Standardmodell;
// ist Ollama gewählt, bleibt der bisherige Aufruf unverändert. Grund: ein Modell im Speicher
// statt zwei — und auf Windows-Rechnern mit PolyStrata gibt es oft gar kein Ollama-Chat-Modell.
//
// Regeln:
//   - Die Laufzeit kommt aus den gespeicherten Einstellungen, nie aus einem Parameter des
//     Renderers. Das vom Renderer genannte Modell (eine Ollama-Vorgabe) wird auf dem Serverweg
//     nicht benutzt.
//   - Kein stilles Ausweichen auf Ollama: ist ein Server gewählt und antwortet nicht, scheitert
//     die Funktion mit einer Meldung. Sind die Einstellungen nicht lesbar, steht die Laufzeit
//     nicht fest — dann scheitert die Funktion ebenfalls, statt Ollama anzunehmen (agy F01).
//   - „Lokal“ heißt hier: die Adresse ist immer `http://127.0.0.1:<Port>` (`localServerBaseUrl`,
//     kein Hostname, kein Port-Text aus dem Renderer), und eine Weiterleitung ist ein Fehler
//     (`redirect: 'error'` im chatClient). Das gilt für alle drei Server gleich, auch für das
//     Gehirn und bei „KI nur auf diesem Rechner“ (Nutzerentscheidung 12.12.2026: PolyStrata und
//     LM Studio müssen alles tragen — drei Medienzentren steigen mit PolyStrata unter Windows
//     ein). Ein weitergehender Nachweis (`verifyLlamaCppLocal`) findet hier NICHT statt: ein
//     Programm auf diesem Rechner, das Anfragen weiterreicht, erkennt dieser Weg nicht.
//   - Einbettungen und Bild-/Texterkennung laufen nicht hierüber; sie bleiben bei Ollama.
//
// Die Einstellungen kommen über `configureLocalRuntime` aus index.ts (nicht importierbar). Ohne
// Konfiguration (Tests, sehr früher Start) gilt Ollama.
import { chat, friendlyLmStudioError, type ChatCallOptions, type ChatMessage, type ChatOptions } from './chatClient'
import { serverRuntimeFromSettings, type ServerRuntime } from '../../shared/localServer'
import { createThinkStreamFilter, stripStrayThink } from '../../shared/webChat'
import { fromLocalServerResponse, type LlmModuleId } from '../../shared/llmTelemetry'
import { recordLlmRun } from './telemetry'

export class LocalRuntimeError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LocalRuntimeError'
  }
}

/** Muss bei einem Lesefehler WERFEN; eine fehlende Datei (neue Installation) ist `{}`. */
type SettingsReader = () => Promise<Record<string, unknown>>
let readSettings: SettingsReader | null = null

export function configureLocalRuntime(reader: SettingsReader | null): void {
  readSettings = reader
}

export interface ServerRoute {
  runtime: ServerRuntime
  /** Modellname des Servers — für Sperrprüfung, Protokoll und Anzeige. */
  model: string
  chatOptions: ChatOptions
}

/**
 * Zusätzliche Ausgabe-Token für Server, bei denen das Abstellen des Nachdenkens nicht gemessen
 * ist (PolyStrata, LM Studio). Der Denk-Anteil zählt in die Ausgabegrenze: eine Grenze von 120
 * Token (Aufgaben-Tags) war aufgebraucht, bevor die Antwort begann (nachgestellt 12.12.2026 mit
 * einem Server ohne Abschalter). Inkling 2 Mini dachte am 24.11.2026 rund 540 Token je Mail.
 * Der Wert ist eine Reserve, keine Messung — eine Obergrenze, die nichts kostet, wenn das
 * Modell nicht denkt.
 */
export const THINKING_RESERVE_TOKENS = 2000

/**
 * Was der jeweilige Server von der Anfrage versteht.
 *   - llama.cpp: beides gemessen (12.12.2026, Qwen 4: 99 → 20 Ausgabe-Token mit Abschalter).
 *   - PolyStrata: aus dessen Quelltext gelesen (Stand `POLYSTRATA_TAG`, `terminal/serve/server.py`):
 *     `chat_template_kwargs.enable_thinking === false` wird bei Inkling zu `reasoning_effort: none`,
 *     `/health` meldet `structured_output.formats: [json_object, json_schema]`. NICHT auf dem
 *     Windows-Rechner gemessen — deshalb zusätzlich die Token-Reserve.
 *   - LM Studio: lehnt `response_format: json_object` mit HTTP 400 ab (agy F03); ob es den
 *     Abschalter annimmt, ist nicht geprüft → beides nicht senden, JSON steht im Prompt.
 */
const SERVER_ABILITIES: Record<ServerRuntime['kind'], { noThink: boolean; jsonMode: boolean; extraTokens: number }> = {
  llamacpp: { noThink: true, jsonMode: true, extraTokens: 0 },
  polystrata: { noThink: true, jsonMode: true, extraTokens: THINKING_RESERVE_TOKENS },
  lmstudio: { noThink: false, jsonMode: false, extraTokens: THINKING_RESERVE_TOKENS }
}

/** Die gewählte Laufzeit ohne Modellprüfung — `null` heißt Ollama. Wirft bei unlesbaren Einstellungen. */
export async function selectedServerRuntime(what: string): Promise<ServerRuntime | null> {
  if (!readSettings) return null
  let ui: Record<string, unknown>
  try {
    ui = await readSettings()
  } catch {
    throw new LocalRuntimeError(`${what}: Die Einstellungen lassen sich gerade nicht lesen. Welche Laufzeit gewählt ist, steht deshalb nicht fest — es wurde nichts gesendet. Bitte die App neu starten.`)
  }
  return serverRuntimeFromSettings(ui)
}

/**
 * Anzeigename des Servers hinter `url` — für Fehlermeldungen von Aufrufern, die den Weg selbst
 * zusammensetzen (Notiz-Agent, Recherche-Schleife). Ohne ihn hieß jeder Server „LM Studio“, auch
 * llama.cpp (real, 16.12.2026: „LM Studio API 500“ ohne laufendes LM Studio). Wirft nie; passt die
 * Adresse nicht zur gewählten Laufzeit, bleibt der Name offen.
 */
export async function serverNameForUrl(url: string): Promise<string | undefined> {
  try {
    const runtime = await selectedServerRuntime('Servername')
    return runtime && runtime.url === url ? runtime.name : undefined
  } catch {
    return undefined
  }
}

/**
 * Liefert den Serverweg, wenn ein lokaler Server die gewählte Laufzeit ist, sonst `null` (Ollama).
 * `what` ist der Name der Funktion für die Meldung („Das Gehirn“, „Die Mail-Analyse“).
 */
export async function activeServerRoute(what: string): Promise<ServerRoute | null> {
  const runtime = await selectedServerRuntime(what)
  if (!runtime) return null
  if (!runtime.model) {
    throw new LocalRuntimeError(`${what}: ${runtime.name} ist als Laufzeit gewählt, aber es ist kein Modell ausgewählt (Einstellungen → KI & Modelle).`)
  }
  const can = SERVER_ABILITIES[runtime.kind]
  return {
    runtime,
    model: runtime.model,
    chatOptions: {
      backend: 'lmstudio',
      lmstudioUrl: runtime.url,
      lmstudioModel: runtime.model,
      lmstudioServerName: runtime.name,
      lmstudioNoThink: can.noThink,
      lmstudioJsonMode: can.jsonMode,
      lmstudioExtraTokens: can.extraTokens
    }
  }
}

/**
 * Ein Aufruf über den Serverweg; wirft bei leerer Antwort. `opts` ergänzt die Optionen der Route.
 * Denktext (`<think>…</think>`) fällt hier für ALLE Aufrufer weg: sonst stünde er in der
 * Tagesnotiz, und Tags oder Bewertungen würden aus dem Denktext gelesen (agy G01). Eine Antwort,
 * die nur aus Denktext besteht, gilt als leer.
 */
export async function serverComplete(
  route: ServerRoute,
  messages: ChatMessage[],
  opts: Omit<ChatCallOptions, 'backend' | 'lmstudioUrl' | 'lmstudioModel'>
): Promise<string> {
  const res = await chat(messages, { ...route.chatOptions, ...opts })
  const text = stripStrayThink(res.text || '')
  if (!text) throw new Error(`${route.runtime.name} lieferte eine leere Antwort („${route.model}“).`)
  return text
}

/** Meinen zwei Entscheidungen denselben Weg? Beide `null` = beide Ollama. Server, Port und Modell müssen übereinstimmen. */
export function sameServerRoute(a: ServerRoute | null | undefined, b: ServerRoute | null | undefined): boolean {
  if (!a || !b) return !a && !b
  return a.runtime.kind === b.runtime.kind && a.runtime.url === b.runtime.url && a.model === b.model
}

/**
 * Prüft unmittelbar vor dem Senden, ob die gewählte Laufzeit noch dieselbe ist wie zu Beginn der
 * Frage (`decided`: Serverweg oder `null` für Ollama). Zwischen Entscheidung und Versand liegen
 * Suche und Einbettung; wer in der Zeit die Laufzeit wechselt, bekommt eine Meldung statt einer
 * Antwort von einem anderen Modell als angezeigt.
 */
export async function assertRuntimeUnchanged(decided: ServerRoute | null, what: string): Promise<void> {
  if (!sameServerRoute(decided, await activeServerRoute(what))) {
    throw new LocalRuntimeError(`${what}: Die Laufzeit oder das Modell wurde während der Frage gewechselt. Es wurde nichts gesendet — bitte die Frage noch einmal stellen.`)
  }
}

/**
 * Antwort als Textstrom über den Serverweg (Fragen an die Notizen und an ein Projekt). Gleiche
 * Grenzen wie `serverComplete`: Adresse aus der Route (fest 127.0.0.1), Weiterleitung ist ein
 * Fehler. Das Nachdenken wird abgestellt, wo der Server es versteht (`SERVER_ABILITIES`); eine
 * Ausgabegrenze wird nicht gesetzt.
 *
 * Nach der Prüfung durch agy (H01, H02, H04, 13.12.2026):
 *   - Denktext (`<think>…</think>`) wird schon im Strom zurückgehalten (`createThinkStreamFilter`),
 *     der Rückgabewert läuft zusätzlich durch `stripStrayThink`.
 *   - Eine leere Antwort (auch: nur Denktext) wirft, wie bei `serverComplete`.
 *   - Ist der Server nicht erreichbar, nennt die Meldung Server und Port statt „fetch failed“.
 *   - Der Strom wird in jedem Fall beendet (Abbruch, Fehler im Aufrufer, Zeitgrenze).
 */
export async function serverStream(
  route: ServerRoute,
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  opts: { signal: AbortSignal; onDelta: (delta: string) => void; telemetryModule: LlmModuleId; timeoutMs?: number }
): Promise<string> {
  const base = (route.chatOptions.lmstudioUrl ?? route.runtime.url).replace(/\/+$/, '')
  const startedAt = Date.now()
  const timeoutMs = opts.timeoutMs ?? 300_000
  // Eigener Abbruch: beendet die Verbindung auch dann, wenn der Aufrufer mitten im Strom wirft.
  const own = new AbortController()
  const timeout = AbortSignal.timeout(timeoutMs)
  const signal = AbortSignal.any([opts.signal, timeout, own.signal])
  let firstTokenMs: number | undefined
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null
  try {
    let response: Response
    try {
      response = await fetch(`${base}/v1/chat/completions`, {
        method: 'POST',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: route.model,
          messages,
          stream: true,
          ...(route.chatOptions.lmstudioNoThink ? { chat_template_kwargs: { enable_thinking: false } } : {})
        }),
        signal
      })
    } catch (err) {
      if (opts.signal.aborted) throw err
      if (timeout.aborted) throw new LocalRuntimeError(`${route.runtime.name} hat nach ${Math.round(timeoutMs / 1000)} Sekunden nicht geantwortet („${route.model}“).`)
      throw new LocalRuntimeError(`${route.runtime.name} ist auf diesem Rechner nicht erreichbar (Port ${route.runtime.port}). Bitte den Server starten und die Frage noch einmal stellen. Es wurde nicht auf Ollama ausgewichen.`)
    }
    if (!response.ok || !response.body) {
      throw new Error(friendlyLmStudioError(response.status, await response.text().catch(() => ''), route.model, route.runtime.name))
    }
    reader = response.body.getReader()
    const decoder = new TextDecoder()
    const think = createThinkStreamFilter()
    const emit = (text: string) => {
      if (!text) return
      if (firstTokenMs === undefined) firstTokenMs = Date.now() - startedAt
      opts.onDelta(text)
    }
    let full = ''
    let buffer = ''
    // Zeiten: nur der letzte Stand zählt, erfasst wird einmal nach dem Strom.
    let lastTimings: { timings?: unknown; usage?: unknown } | null = null
    for (;;) {
      let chunk: ReadableStreamReadResult<Uint8Array>
      try {
        chunk = await reader.read()
      } catch (err) {
        if (!opts.signal.aborted && timeout.aborted) throw new LocalRuntimeError(`${route.runtime.name} hat die Antwort nach ${Math.round(timeoutMs / 1000)} Sekunden nicht beendet („${route.model}“).`)
        throw err
      }
      const { done, value } = chunk
      // Am Ende auch den Rest ohne Zeilenende auswerten — dort können die Zeiten stehen.
      buffer += done ? '\n' : decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''
      for (const line of lines) {
        const t = line.trim()
        if (!t.startsWith('data: ') || t === 'data: [DONE]') continue
        let json: { choices?: Array<{ delta?: { content?: unknown } }>; timings?: unknown; usage?: unknown }
        try {
          json = JSON.parse(t.slice(6))
        } catch {
          continue // ungültige Zeile ignorieren
        }
        const delta = json.choices?.[0]?.delta?.content
        if (typeof delta === 'string' && delta) {
          full += delta
          emit(think.push(delta))
        }
        if (json.timings) lastTimings = json
      }
      if (done) break
    }
    emit(think.end())
    const run = lastTimings ? fromLocalServerResponse(lastTimings, { module: opts.telemetryModule, model: route.model, wallMs: Date.now() - startedAt, at: startedAt, firstTokenMs }) : null
    if (run) recordLlmRun(run)
    const text = stripStrayThink(full)
    if (!text) throw new Error(`${route.runtime.name} lieferte eine leere Antwort („${route.model}“).`)
    return text
  } finally {
    own.abort()
    if (reader) void reader.cancel().catch(() => undefined)
  }
}
