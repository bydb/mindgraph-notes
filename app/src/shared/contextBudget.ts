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
 * Platz, der für die nächste Antwort frei bleiben soll — eine Planungsgröße des Budgets,
 * nicht die Ausgabegrenze: Cloud-Läufe fordern je Aufruf bis zu `outputCapForCall` an
 * (höchstens das, was im Fenster noch frei ist), lokal setzt die App bewusst KEIN
 * Ausgabelimit (index.ts) — dort ist der Wert keine Garantie (F36).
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
 * Gegenprobe am selben Auftrag (gemini-4-neon über OpenRouter, 07.12.2026) — ein Anhaltspunkt,
 * kein sauberer Vergleich: Bei 8 192 scheiterten das Original, ein Vorlauf und ein Lauf mit
 * dem Rat zum Aufteilen (drei leicht verschiedene Stände der Meldungen, je zweimal abgeschnitten,
 * rund 0,44 USD ohne Ergebnis). Mit der höheren Grenze (wirksam 32 000) kamen drei von vier
 * Läufen ans Ziel (0,51 / 1,14 / 0,57 USD; der Schreibaufruf brauchte rund 20 000 Token), der
 * vierte brach vor dem Schreiben mit einem Netzfehler ab. Einer der drei stieß auch an die neue
 * Grenze (15 752 Token Denkschritte), teilte danach in zwei HTML-Teile und ließ dafür das
 * verlangte Begriffsnetz weg. deepseek-v4.1-flash: fertig in 322 s für 0,04 USD, ein Aufruf mit
 * 18 202 Denk-Token abgeschnitten, der zweite kam durch. Nicht gemessen: LLMBase, Web-Lauf,
 * Fortsetzung, Lauf unter Lesedruck. Prüfbefunde: docs/codex-collab/agent-ausgabegrenze.md.
 *
 * 32 000 statt des Katalogwerts, weil eine Antwort ohne Streaming in die Zeitgrenze eines
 * Aufrufs passen muss und ein entgleistes Modell sonst unbegrenzt Kosten erzeugt. Der Wert ist
 * genau ein Viertel von CATALOG_WINDOW_MAX — mehr lässt die Viertel-Regel unten ohnehin nie zu
 * (agy F02: die früheren 32 768 waren unerreichbar).
 */
export const CLOUD_OUTPUT_CAP_MAX = 32_000
/** Darunter gilt ein Katalogwert als Datenfehler und wird wie „keine Angabe“ behandelt (agy F12). */
export const MIN_PLAUSIBLE_CATALOG_OUTPUT = 256

/**
 * Obergrenze für `max_tokens` eines Cloud-Laufs: der Katalogwert des Modells, höchstens
 * CLOUD_OUTPUT_CAP_MAX und höchstens ein Viertel des Fensters. Nie über dem Katalogwert — auch
 * nicht, wenn er unter `fallback` liegt (agy F02: vorher wurden bei 4 096 wissentlich 8 192
 * angefordert), und auch bei angenommenem Fenster: kleine Modelle (Katalogfenster bis ~43 690
 * Token) bekommen nie ein Katalogfenster, ihre kleinere Ausgabegrenze gilt trotzdem (agy F12).
 * Über `fallback` hinaus geht es nur mit Katalogfenster. Ohne brauchbaren Katalogwert (keine
 * Angabe, Katalog zu spät, unplausibel klein) bleibt es bei `fallback`.
 *
 * Was ein einzelner Aufruf wirklich anfordert, bestimmt `outputCapForCall`.
 *
 * Offen: Der Katalog nennt den Wert des Hauptanbieters. Ein Endpunkt, den OpenRouter wegen
 * der ZDR-Vorgabe wählt, kann enger sein — dann schneidet der Anbieter unter diesem Wert ab.
 */
export function chooseCloudOutputCap(
  catalogMaxOutput: number | null | undefined,
  window: ContextWindow,
  fallback = ASSUMED_OUTPUT_RESERVE
): number {
  if (typeof catalogMaxOutput !== 'number' || !Number.isFinite(catalogMaxOutput) || catalogMaxOutput < MIN_PLAUSIBLE_CATALOG_OUTPUT) return fallback
  if (window.source !== 'catalog') return Math.floor(Math.min(fallback, catalogMaxOutput))
  return Math.floor(Math.min(catalogMaxOutput, CLOUD_OUTPUT_CAP_MAX, window.tokens / 4))
}

/**
 * Ausgabe-Reserve des Kontextbudgets zu einem `max_tokens`. Bewusst NICHT das volle
 * `max_tokens`, sondern höchstens ASSUMED_OUTPUT_RESERVE (agy F04): Mit 32 000 als Reserve
 * verdichtete der Agent bei einem 128k-Fenster schon ab 64 000 statt 87 808 Token und sperrte
 * das Lesen ab 96 000 statt 119 808 — ein Viertel weniger Leseplatz für eine Antwortlänge, die
 * nur selten gebraucht wird. Damit Lesestoff plus Antwort trotzdem ins gerechnete Fenster
 * passen, kürzt `outputCapForCall` die angeforderte Antwortlänge je Aufruf.
 */
export function budgetOutputReserve(maxTokens: number | undefined): number {
  return Math.min(maxTokens ?? ASSUMED_OUTPUT_RESERVE, ASSUMED_OUTPUT_RESERVE)
}

/**
 * `max_tokens` für EINEN Cloud-Aufruf: die Obergrenze des Laufs, aber nie mehr, als im
 * gerechneten Fenster noch frei ist — sonst fordert die App „Lesestoff + Antwort“ über dem
 * Fenster an, und ein Anbieter, der das gegen sein Kontextfenster prüft, lehnt ab (agy F10;
 * der Abschlag des Katalogfensters ist für kleinere Endpunkte da, nicht dafür). Untergrenze ist
 * die Budget-Reserve: bei gesperrtem Lesen bleibt genau sie frei, darunter fiele der Aufruf
 * hinter den Stand vor dem 07.12.2026 zurück.
 */
export function outputCapForCall(budget: ContextBudget, runCap: number): number {
  const floor = Math.min(runCap, budget.outputReserve)
  return Math.max(floor, Math.min(runCap, budget.window - usedTokens(budget)))
}

/**
 * Denkbudget zu einer Antwortgrenze: ein Viertel. Denkschritte zählen gegen `max_tokens`; ohne
 * Budget verbrauchte deepseek-v4.1-flash beim Schreiben 11 268 bis 31 984 von 32 000 Token und
 * stieß in 2 von 3 Läufen an die Grenze. Mit 8 000 Budget: 2 335 bis 6 997 Denk-Token, kein
 * Abbruch in 3 Läufen, 83–111 s statt 147–451 s (08.12.2026; die Stufe „low“ bremste schwächer).
 * Ein Modell, kleine Stichprobe, Inhalt nicht bewertet; gemini-4-neon nicht gemessen.
 * Unter MIN_REASONING_BUDGET wird nichts geschickt (Anbieter verlangen teils mindestens 1 024).
 */
export const MIN_REASONING_BUDGET = 1_024
export function reasoningBudgetForCall(callCap: number | undefined): number | undefined {
  if (!callCap) return undefined
  const budget = Math.floor(callCap / 4)
  return budget >= MIN_REASONING_BUDGET ? budget : undefined
}
/** Denkbudget für Hilfsaufrufe (Verdichten, Ordner-Auszug): Kurzfassungen brauchen kaum Denkschritte. */
export const CLOUD_SIDE_CALL_REASONING_TOKENS = 1_024

/**
 * Wurde eine Cloud-Antwort an der Ausgabegrenze abgeschnitten? Nicht nur nach `finish_reason`:
 * Anbieter melden einen an der Grenze abgebrochenen Werkzeugaufruf teils als normales Ende.
 * Der Aufruf lief dann mit unvollständigen Angaben („Parameter "body_html" fehlt“), zählte nicht
 * als Abbruch und bekam keinen Rat zum Aufteilen — gemessen am 08.12.2026 mit deepseek-v4.1-flash:
 * sechs Aufrufe mit genau 8 192 Ausgabe-Token in Folge. Eine Antwort, die die angeforderte
 * Grenze genau ausschöpft, gilt deshalb als abgeschnitten.
 */
export function isCloudOutputCut(finishReason: unknown, completionTokens: unknown, requestedMax: number | undefined): boolean {
  if (finishReason === 'length') return true
  return typeof requestedMax === 'number' && requestedMax > 0
    && typeof completionTokens === 'number' && Number.isFinite(completionTokens) && completionTokens >= requestedMax
}

/**
 * Grenzen für Hilfsaufrufe eines Cloud-Laufs (Verdichten, Ordner-Auszug): die Werte, die vor
 * der Katalog-Ausgabegrenze für alle Aufrufe galten. Ohne sie erbten Zusammenfassungen von
 * wenigen hundert Wörtern 32 000 Token und 20 Minuten (agy F04).
 */
export const CLOUD_SIDE_CALL_MAX_TOKENS = 8_192
export const CLOUD_SIDE_CALL_TIMEOUT_MS = 600_000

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

export type ContextWindowSource = 'num_ctx' | 'catalog' | 'server' | 'assumed'

export interface ContextWindow {
  tokens: number
  /**
   * 'num_ctx' = von der App selbst gesetzt (Ollama), 'catalog' = aus dem Modellkatalog des
   * Cloud-Anbieters mit Abschlag, 'server' = vom lokalen OpenAI-kompatiblen Server gemeldet
   * (llama.cpp `/props`), 'assumed' = unbekannt, vorsichtig angenommen.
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
 *
 * `serverTokens` ist das Fenster, das ein lokaler OpenAI-kompatibler Server selbst meldet
 * (llama.cpp `/props`, siehe shared/localServer.ts). Nach UNTEN gilt es immer: ein Server mit 8k
 * verkleinert das Budget, damit der Lauf nicht still überläuft. Nach OBEN gilt es nur so weit,
 * wie der Nutzer das Fenster selbst eingestellt hat (`serverAllowance`, aus dem Regler
 * „Kontextfenster“, für llama.cpp auf dessen gemessene Obergrenze begrenzt — 13.12.2026): ohne
 * Einstellung bleibt es bei 32 768, der Standard ändert sich nicht (Projektregel: erst messen,
 * dann anheben, Codex F18). Vorher galt die Deckelung auch dann, wenn der Nutzer den Server
 * ausdrücklich mit 65 536 gestartet hatte — der Lauf meldete „Server meldet 65 536, gerechnet
 * wird vorsichtig mit 32 768“ und wurde bei halbem Fenster eng (Nutzerbefund 13.12.2026).
 */
export function resolveContextWindow(
  backend: string | undefined,
  numCtx: number | undefined,
  catalogTokens?: number | null,
  serverTokens?: number | null,
  serverAllowance?: number | null
): ContextWindow {
  if ((backend ?? 'ollama') === 'ollama' && numCtx && numCtx > 0) return { tokens: numCtx, source: 'num_ctx' }
  if (backend === 'lmstudio' && typeof serverTokens === 'number' && Number.isFinite(serverTokens) && serverTokens > 0) {
    const allowed = typeof serverAllowance === 'number' && Number.isFinite(serverAllowance) ? Math.max(ASSUMED_CONTEXT_WINDOW, Math.floor(serverAllowance)) : ASSUMED_CONTEXT_WINDOW
    return { tokens: Math.min(Math.floor(serverTokens), allowed), source: 'server' }
  }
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

/**
 * Webrecherche bei knappem Fenster (30.12.2026): `web_search` und `web_fetch` waren von der Lesesperre
 * ausgenommen. Mit llama.cpp und 32 768 Token las der Agent real 5–6 Seiten, bis kein Platz mehr
 * zum Schreiben war (zwei von zwei Läufen gescheitert). Suchtreffer sind nur Wegweiser: ab der
 * zweiten Suche muss neben ihrem eigenen Ergebnis noch Platz für etwa zwei Seiten bleiben.
 */
export const WEB_SEARCH_MIN_ROOM_TOKENS = 8_000
/** Darunter lohnt kein Seitenabruf mehr: vom Text bliebe kaum mehr als die Überschrift. */
export const WEB_FETCH_MIN_ROOM_TOKENS = 800

/** Davon bleibt für etwa zwei Seiten reserviert — auch die Trefferliste selbst darf es nicht verbrauchen. */
export const WEB_PAGES_RESERVE_TOKENS = 5_000

export function hasRoomForWebSearch(budget: ContextBudget): boolean {
  return remainingForInput(budget) >= WEB_SEARCH_MIN_ROOM_TOKENS
}

/** So viel darf eine Trefferliste immer belegen (drei bis vier Treffer): mit nur einem Treffer endet die Recherche beim ersten 403. */
const WEB_SEARCH_MIN_RESULT_TOKENS = 1_000

/** Höchstgröße einer Trefferliste: was neben der Reserve für die Seiten bleibt. */
export function webSearchResultTokens(budget: ContextBudget): number {
  return Math.min(maxToolResultTokens(budget), Math.max(WEB_SEARCH_MIN_RESULT_TOKENS, remainingForInput(budget) - WEB_PAGES_RESERVE_TOKENS))
}

/**
 * Längster Anfang von `text`, der geschätzt in `maxTokens` passt, möglichst am Zeilenende geschnitten.
 */
export function cutTextToTokens(text: string, maxTokens: number): string {
  if (estimateTokens(text) <= maxTokens) return text
  let low = 0
  let high = text.length
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (estimateTokens(text.slice(0, mid)) <= maxTokens) low = mid
    else high = mid - 1
  }
  const cut = text.slice(0, low)
  const lineEnd = cut.lastIndexOf('\n')
  return (lineEnd > cut.length * 0.7 ? cut.slice(0, lineEnd) : cut).trimEnd()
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
