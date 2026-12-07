// Kontextbudget des Notiz-Agenten (Baustein B, docs/codex-collab/agent-rueckblick-unterordner.md).
//
// Grundsatz: Das Budget STEUERT, das Erkennen SICHERT. Eine Zeichenschätzung ist nie eine
// garantierte Obergrenze — die harte Grenze bleibt der Überlauf-Wächter (contextGuard.ts).
// Das Budget sorgt dafür, dass große Werkzeugergebnisse geblättert statt angehängt werden
// und lesende Werkzeuge rechtzeitig sperren, damit der Überlauf im Normalfall gar nicht
// erst entsteht.
//
// Eichung (05.10.2026, Ollama prompt_eval_count, qwen3.6/qwen3.8/gemma4): Zeichen pro Token
// liegen bei deutschem Fließtext um 3,4, bei Werkzeug-JSON um 3,6 — aber bei Tabellen nur
// 1,86 und bei Pfadlisten (Manifest!) 1,3. Ein fester Divisor passt deshalb nie. Die
// Schätzung zählt Zeichenarten: Buchstaben/2,9 + Ziffern·1,4 + Satzzeichen·0,65 + Umbrüche.
// Sie überschätzte in allen Messungen um 8–37 % (Eichtexte) bzw. 15–71 % (Gegenprobe mit
// CHANGELOG, TS-Code, Journal, englischem Text, auch llama3.1), unterschätzte nie.

/** Fenster, wenn die App die echte Größe nicht kennt (LM Studio, Cloud ohne Katalogwert). */
export const ASSUMED_CONTEXT_WINDOW = 32_768
/**
 * Platz, der für die nächste Antwort frei bleiben soll. Bei Cloud-Läufen ist das das
 * gesetzte `max_tokens`; lokal setzt die App bewusst KEIN Ausgabelimit (index.ts) — dort
 * ist der Wert eine Planungsgröße, keine Garantie (F36).
 */
export const ASSUMED_OUTPUT_RESERVE = 8_192
/**
 * Obergrenze der Ausgabe je Cloud-Antwort, wenn der Katalog das Modell kennt.
 *
 * Anlass (07.12.2026, run-4e4109975cca0862): Die feste Grenze von 8 192 Token schnitt einen
 * Lehrgang zweimal ab, obwohl das Modell laut Katalog 943 718 Ausgabe-Token erlaubt. Messung
 * aus der Telemetrie (141 Cloud-Läufe seit 02.09.2026): 17 Läufe mit abgeschnittenem Aufruf,
 * 4 davon fehlgeschlagen; in 12 von 22 abgeschnittenen Aufrufen verbrauchten allein die
 * Denkschritte 3 000 bis 8 192 Token — sie zählen bei den Anbietern zur Ausgabe.
 * Gegenprobe am selben Auftrag (gemini-4-neon über OpenRouter, 07.12.2026): mit 8 192 scheiterten
 * 3 von 3 Läufen (je zweimal abgeschnitten, rund 0,44 USD ohne Ergebnis), mit 32 768 lieferten
 * 3 von 3 ein vollständiges Ergebnis (0,51 / 1,14 / 0,57 USD; der Schreibaufruf brauchte rund
 * 20 000 Token). Ein Lauf stieß auch an die neue Grenze — 15 752 Token Denkschritte — und kam
 * erst über den Rat zum Aufteilen (outputCut.ts) ans Ziel. Die Grenze allein genügt also nicht.
 * Gegenprobe mit deepseek-v4.1-flash: fertig in 322 s für 0,04 USD, aber ein Aufruf verbrauchte
 * 18 202 von 32 000 Token für Denkschritte und wurde abgeschnitten, erst der zweite kam durch.
 * 32 768 statt des Katalogwerts, weil eine Antwort ohne Streaming in die Zeitgrenze eines
 * Aufrufs passen muss und ein entgleistes Modell sonst unbegrenzt Kosten erzeugt.
 */
export const CLOUD_OUTPUT_CAP_MAX = 32_768

/**
 * `max_tokens` eines Cloud-Aufrufs. Nie unter `fallback` (bisheriges Verhalten), nie über
 * dem Katalogwert des Modells, nie mehr als ein Viertel des Fensters — die Ausgabe-Reserve
 * geht vom Platz zum Lesen ab. Ohne Katalogfenster (Modell ohne Angabe, Katalog zu spät)
 * bleibt es bei `fallback`: bei angenommenen 32 768 Token wäre sonst das halbe Fenster reserviert.
 */
export function chooseCloudOutputCap(
  catalogMaxOutput: number | null | undefined,
  window: ContextWindow,
  fallback = ASSUMED_OUTPUT_RESERVE
): number {
  if (window.source !== 'catalog') return fallback
  if (typeof catalogMaxOutput !== 'number' || !Number.isFinite(catalogMaxOutput) || catalogMaxOutput <= 0) return fallback
  return Math.max(fallback, Math.floor(Math.min(catalogMaxOutput, CLOUD_OUTPUT_CAP_MAX, window.tokens / 4)))
}

/** Höchstens dieser Anteil des Fensters für EIN Werkzeugergebnis. */
export const TOOL_RESULT_SHARE = 0.25
/** Unter dieser Ausgabe-Reserve wird vor dem Senden gestoppt statt überzulaufen. */
export const MIN_OUTPUT_RESERVE = 2_048

const LETTER_RE = /\p{L}/u
const DIGIT_RE = /\p{N}/u
const SPACE_RE = /\s/u

/** Vorsichtige Token-Schätzung nach Zeichenarten (siehe Kopf). */
export function estimateTokens(text: string): number {
  let letters = 0
  let digits = 0
  let punct = 0
  let newlines = 0
  for (const ch of text) {
    if (ch === '\n') newlines++
    else if (LETTER_RE.test(ch)) letters++
    else if (DIGIT_RE.test(ch)) digits++
    else if (!SPACE_RE.test(ch)) punct++
  }
  return Math.ceil(letters / 2.9 + digits * 1.4 + punct * 0.65 + newlines)
}

export type ContextWindowSource = 'num_ctx' | 'catalog' | 'assumed'

export interface ContextWindow {
  tokens: number
  /**
   * 'num_ctx' = von der App selbst gesetzt (Ollama), 'catalog' = aus dem Modellkatalog des
   * Cloud-Anbieters mit Abschlag, 'assumed' = unbekannt, vorsichtig angenommen.
   */
  source: ContextWindowSource
}

/**
 * Anteil des Katalogfensters, mit dem gerechnet wird. Der Katalogwert ist kein garantiertes
 * Endpunkt-Fenster (F29/F35) — einzelne Anbieter hinter OpenRouter haben kleinere. Der
 * Abschlag fängt das meist ab; den Rest meldet OpenRouter laut als Fehler, weil die App
 * die stille Mitten-Kompression abschaltet (disableMiddleOut).
 */
export const CATALOG_WINDOW_SHARE = 0.75
/**
 * Obergrenze, auch wenn der Katalog mehr verspricht (1 Mio. Token): Ein voller Kontext
 * wird bei jedem Aufruf neu bezahlt, und ein Agent, der so viel liest, sollte vorher
 * blättern oder verdichten statt alles anzuhängen.
 */
export const CATALOG_WINDOW_MAX = 128_000

// Nur Anbieter, bei denen ein zu großer Prompt LAUT scheitert (Codex F01):
// - OpenRouter: die App schaltet die stille Mitten-Kompression ab (`transforms: []`).
// - LLMBase: am echten Endpunkt geprüft (15.11.2026, deepseek/deepseek-v4.1-flash, Katalog
//   1 048 576): drei Prüfcodes an Anfang/Mitte/Ende kamen bei 151k, 709k und 952k Token
//   vollständig an (prompt_tokens wie gesendet); 1,1 und 1,25 Mio. Token scheiterten jedes
//   Mal mit HTTP 503 `model_temporarily_unavailable` — laut, aber irreführend benannt
//   (siehe friendlyCloudError). Eine kleine Anfrage direkt danach lief durch.
// Andere Cloud-Wege bleiben bei der Annahme, bis ihr Überlauf ebenso geprüft ist.
const CATALOG_BACKENDS = new Set(['openrouter', 'llmbase'])

/**
 * Fenster bestimmen. Bei Ollama kennt die App es sicher, weil sie `num_ctx` selbst setzt.
 * Bei OpenRouter und LLMBase gilt der Katalogwert mit Abschlag und Deckel (`catalogTokens`, aus
 * cloudPricing.ts), ebenso bei LLMBase (siehe CATALOG_BACKENDS). LM Studio ignoriert `num_ctx`
 * und hat keinen Katalog — dort und ohne Katalogwert bleibt es bei 32 768. Das Ergebnis ist nie kleiner als diese
 * Annahme: ein Katalog mit 8k-Modell verkleinert das Budget nicht unter den alten Stand.
 */
export function resolveContextWindow(
  backend: string | undefined,
  numCtx: number | undefined,
  catalogTokens?: number | null
): ContextWindow {
  if ((backend ?? 'ollama') === 'ollama' && numCtx && numCtx > 0) return { tokens: numCtx, source: 'num_ctx' }
  if (backend && CATALOG_BACKENDS.has(backend) && typeof catalogTokens === 'number' && Number.isFinite(catalogTokens)) {
    const tokens = Math.min(CATALOG_WINDOW_MAX, Math.floor(catalogTokens * CATALOG_WINDOW_SHARE))
    if (tokens > ASSUMED_CONTEXT_WINDOW) return { tokens, source: 'catalog' }
  }
  return { tokens: ASSUMED_CONTEXT_WINDOW, source: 'assumed' }
}

/**
 * Katalogwert kam erst nach dem Start (Wartezeit überschritten): Fenster des laufenden Budgets
 * nachträglich vergrößern. Real, 18.11.2026: Der erste LLMBase-Lauf am Morgen bekam den Katalog
 * nicht in 3 s, rechnete den ganzen Lauf mit 32 768 Token und verdichtete schon bei ~23k —
 * obwohl der Wert Sekunden später im Zwischenspeicher lag. Nur von 'assumed' aus und nur nach
 * oben; ändert `budget` in place. null = nichts geändert.
 */
export function upgradeContextWindow(
  budget: ContextBudget,
  current: ContextWindow,
  backend: string | undefined,
  catalogTokens: number | null | undefined,
  wantedOutputReserve = ASSUMED_OUTPUT_RESERVE
): ContextWindow | null {
  if (current.source !== 'assumed') return null
  const next = resolveContextWindow(backend, undefined, catalogTokens)
  if (next.source !== 'catalog' || next.tokens <= budget.window) return null
  budget.window = next.tokens
  budget.outputReserve = Math.min(wantedOutputReserve, Math.floor(next.tokens / 2))
  return next
}

export interface ContextBudget {
  window: number
  outputReserve: number
  /** Vom Server zuletzt gemeldete Prompt-Token (gesamter Prompt inkl. Werkzeug-Schemata). */
  reportedPromptTokens?: number
  /** Geschätzte Token, die seit der letzten Meldung angehängt wurden (bzw. alles, solange keine kam). */
  tokensSinceReport: number
}

export function createContextBudget(window: number, outputReserve = ASSUMED_OUTPUT_RESERVE): ContextBudget {
  return { window, outputReserve: Math.min(outputReserve, Math.floor(window / 2)), tokensSinceReport: 0 }
}

/** Text, der an die Konversation angehängt wird (oder vor der ersten Meldung: der ganze Prompt). */
export function addToBudget(budget: ContextBudget, text: string): void {
  budget.tokensSinceReport += estimateTokens(text)
}

/**
 * Meldung des Servers nach einem Aufruf: sie ersetzt alle Schätzungen bis hierhin.
 * Fehlt sie (Backend meldet nichts), bleibt es bei der Schätzung — unbekannt ist nicht null.
 */
export function recordServerPromptTokens(budget: ContextBudget, promptTokens: number | undefined): void {
  if (typeof promptTokens !== 'number' || promptTokens <= 0) return
  budget.reportedPromptTokens = promptTokens
  budget.tokensSinceReport = 0
}

/**
 * Nach dem Verdichten älterer Leseergebnisse: Der Server hat die Originale zuletzt mitgezählt,
 * sie stehen jetzt nicht mehr in der Konversation. Die Schätzung liegt bis zu 71 % über der
 * Messung (siehe Kopf) — abgezogen wird deshalb nur der sicher belegte Teil, die neue Fassung
 * zählt voll. Der nächste Server-Wert ersetzt die Rechnung ohnehin.
 */
export const COMPACTION_CREDIT = 0.58
export function creditCompaction(budget: ContextBudget, removedEstimate: number, addedEstimate: number, removedUnseenEstimate = 0): void {
  // Noch nicht gemeldete Ergebnisse stehen mit ihrer vollen Schätzung im Budget — die geht ganz zurück.
  const unseen = Math.max(0, Math.min(removedUnseenEstimate, removedEstimate))
  budget.tokensSinceReport = Math.max(0, budget.tokensSinceReport - unseen)
  const credit = Math.floor(Math.max(0, removedEstimate - unseen) * COMPACTION_CREDIT)
  if (typeof budget.reportedPromptTokens === 'number') {
    budget.reportedPromptTokens = Math.max(0, budget.reportedPromptTokens - credit)
  } else {
    // Noch kein Messwert (Beginn eines Folgelaufs): der Stand ist übernommen oder geschätzt —
    // auch hier nur den sicher belegten Teil gutschreiben.
    budget.tokensSinceReport = Math.max(0, budget.tokensSinceReport - credit)
  }
  budget.tokensSinceReport += Math.max(0, addedEstimate)
}

export function usedTokens(budget: ContextBudget): number {
  return (budget.reportedPromptTokens ?? 0) + budget.tokensSinceReport
}

/** Platz für weitere Werkzeugergebnisse, nachdem die Ausgabe-Reserve abgezogen ist. */
export function remainingForInput(budget: ContextBudget): number {
  return budget.window - budget.outputReserve - usedTokens(budget)
}

/**
 * Lesende Werkzeuge sperren: Ab hier ist nur noch Platz für die Antwort. Der Agent soll
 * jetzt schreiben statt weiter lesen.
 */
export function isReadLocked(budget: ContextBudget): boolean {
  return remainingForInput(budget) <= 0
}

/** Höchstgröße EINES Werkzeugergebnisses in Token (frisch nach jeder Nachricht berechnen). */
export function maxToolResultTokens(budget: ContextBudget): number {
  return Math.max(0, Math.min(Math.floor(budget.window * TOOL_RESULT_SHARE), remainingForInput(budget)))
}

/** Reicht der Platz für eine sinnvolle nächste Antwort? Sonst vor dem Senden stoppen. */
export function hasRoomForNextCall(budget: ContextBudget): boolean {
  return budget.window - usedTokens(budget) >= MIN_OUTPUT_RESERVE
}

/**
 * Zeilen von vorne übernehmen, solange sie in `maxTokens` passen — für Werkzeuge, die
 * blättern statt abgelehnt zu werden. Gibt die Zahl übernommener Zeilen zurück
 * (mindestens 0; der Aufrufer meldet den Rest mit offset).
 */
export function linesFittingTokens(lines: string[], maxTokens: number): number {
  let used = 0
  for (let i = 0; i < lines.length; i++) {
    used += estimateTokens(lines[i]) + 1
    if (used > maxTokens) return i
  }
  return lines.length
}

// --- Anzeige (Kontext-Balken im Lauf-Panel) -------------------------------------------
//
// Die Anzeige erfindet keine eigenen Schwellen: Die Stufen sind genau die Punkte, an denen
// der Lauf sich tatsächlich anders verhält (Werkzeugergebnisse werden kleiner, Lesen wird
// gesperrt). Eine Aussage „Qualität in Prozent“ gibt es bewusst nicht — die wäre nicht gemessen.

/** Momentaufnahme des Budgets, wie sie an die Oberfläche geht. */
export interface ContextSnapshot {
  window: number
  used: number
  outputReserve: number
  source: ContextWindowSource
  /** false, solange der Server noch keine Tokenzahl gemeldet hat — dann ist `used` reine Schätzung. */
  measured: boolean
}

export function snapshotBudget(budget: ContextBudget, source: ContextWindowSource): ContextSnapshot {
  return {
    window: budget.window,
    used: usedTokens(budget),
    outputReserve: budget.outputReserve,
    source,
    measured: typeof budget.reportedPromptTokens === 'number'
  }
}

/**
 * 'ok' = ein Leseergebnis in voller Größe passt noch.
 * 'tight' = Leseergebnisse passen nur noch verkleinert (der Agent muss blättern).
 * 'full' = Lesen gesperrt, nur noch Platz für die Antwort.
 */
export type ContextLevel = 'ok' | 'tight' | 'full'

export interface ContextGauge {
  level: ContextLevel
  /** Belegter Anteil des Fensters, 0–1. */
  usedShare: number
  /** Für die Antwort freigehaltener Anteil am rechten Rand, 0–1 (nie mehr als der freie Rest). */
  reserveShare: number
  /** Token, die noch gelesen werden dürfen (nie negativ). */
  readable: number
}

export function contextGauge(s: ContextSnapshot): ContextGauge {
  const window = Math.max(1, s.window)
  const used = Math.max(0, s.used)
  const usedShare = Math.min(1, used / window)
  const reserveShare = Math.max(0, Math.min(s.outputReserve / window, 1 - usedShare))
  const remaining = s.window - s.outputReserve - used
  const level: ContextLevel = remaining <= 0
    ? 'full'
    : remaining < Math.floor(s.window * TOOL_RESULT_SHARE) ? 'tight' : 'ok'
  return { level, usedShare, reserveShare, readable: Math.max(0, remaining) }
}
