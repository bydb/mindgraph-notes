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
import { chat, type ChatCallOptions, type ChatMessage, type ChatOptions } from './chatClient'
import { serverRuntimeFromSettings, type ServerRuntime } from '../../shared/localServer'
import { stripStrayThink } from '../../shared/webChat'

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
