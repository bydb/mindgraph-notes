// Abgeschnittene Modellantworten im Agenten-Loop (Ausgabegrenze erreicht).
//
// Anlass (real, 27.10.2026, run-9d35daa5363b4c31): minimax-m3.1-flash wollte eine ganze
// HTML-Seite in EINEN write_html-Aufruf packen und stieß zweimal an die 8192-Token-Grenze
// des Anbieters. Das abgeschnittene JSON wurde zu leeren Argumenten, das Werkzeug meldete
// „Parameter fehlt", und das Modell schrieb dieselbe lange Seite erneut — je knapp drei
// Minuten ohne Rückmeldung, am Ende „fehlgeschlagen". Der Client meldete `outputCut`,
// der Loop wertete es nicht aus.
//
// Regeln:
// - Abgeschnittene Werkzeugaufrufe werden NIE ausgeführt. Die Argumente sind unvollständig;
//   ein Schreib-Werkzeug könnte sonst eine halbe Datei ablegen.
// - Das Modell erfährt den wahren Grund (Ausgabegrenze), nicht „Parameter fehlt".
// - Nach MAX_OUTPUT_CUTS Abbrüchen IN FOLGE endet der Lauf, statt weiter Minuten zu verbrennen:
//   als Fehler, wenn noch kein Ergebnis steht, sonst mit Vermerk (fertige Ergebnisse bleiben).
// - Die Rückmeldung bleibt im verlangten Format. Ein Rat „lieber eine Notiz" machte aus einem
//   ausdrücklichen HTML-Auftrag still Markdown (Codex F03) — Formatwechsel schlägt nur die
//   Abbruchmeldung dem NUTZER vor.

export const MAX_OUTPUT_CUTS = 2

// Nachtrag 07.12.2026 (run-4e4109975cca0862): Auftrag „Lehrgang in einer Datei, vom Einfachen
// zum Schweren, mit Aufgaben und Grafiken“ über ein Cloud-Modell — zweimal 8192 Token, Abbruch.
// Drei Meldungen führten in die Irre:
// - „wähle ein Modell mit längerer Ausgabe“: bei Cloud-Läufen fordert die APP eine Höchstlänge
//   an (max_tokens, seit 07.12.2026 je Modell aus dem Katalog, chooseCloudOutputCap). Die
//   Meldung nennt diesen Wert als Obergrenze — der Anbieter kann früher abschneiden, und die
//   Denkschritte zählen mit (agy F01: keine Aussage „ein anderes Modell ändert nichts“).
// - der Mindmap-/PowerPoint-Hinweis schob es auf das Modell („Werkzeug nicht erfolgreich
//   aufgerufen“), obwohl der Lauf an der Ausgabegrenze endete (loop.ts, endedByOutputCut).
// - das Modell hörte nur „schreibe kürzer“. Ein Auftrag, der ausdrücklich Umfang verlangt,
//   lässt sich nicht kürzen, aber auf mehrere Dateien verteilen — das steht jetzt dabei.
//   Nicht im Web-Lauf (dort gilt genau EIN Schreibaufruf) und nur für Fließtext. Der Rat hebt
//   die Grundregel „höchstens zwei Dateien, jedes Format nur einmal“ ausdrücklich auf und
//   verlangt weitere Ergebnisse trotzdem: im Messlauf ließ das Modell nach zwei HTML-Teilen
//   das Begriffsnetz weg (agy F06).

const SPLITTABLE_TOOLS = new Set(['write_note', 'write_html', 'write_docx'])

const SPLIT_ADVICE =
  ' Verlangt der Auftrag ausdrücklich mehr Umfang, als in eine Antwort passt, dann verteile den Inhalt auf mehrere Dateien im selben Format ' +
  '(Teil 1, Teil 2 …): je Schreibaufruf eine Datei, jede für sich vollständig und deutlich kürzer als der abgeschnittene Versuch. ' +
  'Das gilt nur für Fließtext (Notiz, HTML-Seite, Word-Dokument ohne Vorlage) — nie für Zeichnungen, Präsentationen, Tabellen, Formulare oder Dokumente nach Vorlage. ' +
  'Für diese Teile gilt die Regel „höchstens zwei Dateien, jedes Format nur einmal“ nicht; ein weiteres verlangtes Ergebnis (z. B. eine Zeichnung) erstellst du danach trotzdem.'

/** Bekommt ein abgeschnittener Aufruf dieses Werkzeugs den Rat zum Aufteilen? Nur dann darf Teil 2 neben Teil 1 stehen. */
export function splitAdviceApplies(toolName: string): boolean {
  return SPLITTABLE_TOOLS.has(toolName)
}

/** Antwort an jeden abgeschnittenen Werkzeugaufruf (Rolle `tool`). */
export function cutToolCallMessage(toolName: string, opts: { allowSplit?: boolean } = {}): string {
  return (
    `Fehler: Deine Antwort wurde an der Ausgabegrenze des Modells abgeschnitten — der Aufruf von ${toolName} kam unvollständig an und wurde NICHT ausgeführt. ` +
    'Wiederhole ihn nicht in derselben Länge, er würde wieder abgeschnitten. Schreibe das Ergebnis deutlich kürzer: weniger Abschnitte, kürzere Texte, ' +
    'keine großen eingebetteten Grafiken oder Datenblöcke. Bleib dabei im verlangten Format und beim selben Werkzeug.' +
    (opts.allowSplit && SPLITTABLE_TOOLS.has(toolName) ? SPLIT_ADVICE : '')
  )
}

/**
 * Nachricht, wenn eine Antwort ohne erkannten Werkzeugaufruf abgeschnitten wurde. Im Lauf vom
 * 07.12.2026 war das der Normalfall: der Schreibaufruf wurde so früh abgeschnitten, dass der
 * Anbieter gar keinen Aufruf meldete — der Rat zum Aufteilen muss deshalb auch hier stehen.
 * Welches Werkzeug gemeint war, ist dann unbekannt; die Einschränkung auf Fließtext steht
 * deshalb im Rat selbst.
 */
export function cutTextMessage(opts: { allowSplit?: boolean } = {}): string {
  return (
    'Deine letzte Antwort wurde an der Ausgabegrenze des Modells abgeschnitten und ist unvollständig. ' +
    'Falls du gerade ein Werkzeug aufrufen wolltest, kam der Aufruf nicht an. Schreibe deutlich kürzer, bleib im verlangten Format und wiederhole nicht dieselbe lange Ausgabe.' +
    (opts.allowSplit ? SPLIT_ADVICE : '')
  )
}

/** Steht im gespeicherten Verlauf anstelle eines abgeschnittenen Textbruchstücks (loop.ts, agy F13/F16). */
export const CUT_FRAGMENT_PLACEHOLDER = '[Antwort an der Ausgabegrenze abgebrochen und verworfen; die bisher geschriebenen Dateien liegen vor.]'

/** „2-mal “ ab zwei Abbrüchen, sonst nichts: ein einzelner Abbruch in der letzten Runde ist kein „1-mal“ (agy F14). */
const times = (cuts: number): string => cuts > 1 ? `${cuts}-mal ` : ''

/**
 * Abschluss, wenn nach einem geschriebenen Ergebnis abgeschnitten wurde. „Vollständig“ gilt je
 * Datei, nicht für den Auftrag: nach dem Aufteilen kann Teil 1 liegen und Teil 2 fehlen (agy F01).
 */
export function cutAfterResultNote(cuts: number): string {
  return (
    `Jede bisher erzeugte Datei wurde vollständig geschrieben. Danach wurde die Antwort des Modells ${times(cuts)}an der Ausgabegrenze abgeschnitten — ` +
    'war ein weiterer Teil, ein weiteres Ergebnis oder eine Zusammenfassung geplant, fehlt das. Bitte prüfen, ob etwas fehlt, und es bei Bedarf gezielt nachfordern.'
  )
}

/**
 * Abbruchmeldung nach wiederholtem Abschneiden. `cloudCap` = von der App für dieses Modell
 * angefordertes max_tokens (nur Cloud-Läufe); lokal gibt es keine App-Grenze.
 */
export function repeatedCutMessage(cuts: number, opts: { cloudCap?: number } = {}): string {
  if (opts.cloudCap) {
    return (
      `Die Antwort des Modells wurde ${times(cuts)}abgeschnitten, bevor das Ergebnis vollständig war. ` +
      `Die App fordert bei diesem Modell höchstens ${opts.cloudCap.toLocaleString('de-DE')} Token je Antwort an; der Anbieter kann früher abschneiden, und die Denkschritte des Modells zählen mit. ` +
      'Teile den Auftrag auf, zum Beispiel erst die Gliederung und dann je Abschnitt ein eigener Auftrag, ' +
      'oder bitte um ein kürzeres Ergebnis oder ein schlichteres Format (z. B. eine Notiz statt einer gestalteten Seite). Ein Modell, das weniger Denkschritte braucht, kann ebenfalls helfen.'
    )
  }
  return (
    `Das Modell hat ${times(cuts)}die Grenze seiner Ausgabelänge erreicht, ohne das Ergebnis vollständig zu liefern. ` +
    'Der Auftrag verlangt vermutlich zu viel Text in einem Stück: Bitte um ein kürzeres Ergebnis, ein schlichteres Format (z. B. eine Notiz statt einer gestalteten Seite), teile den Auftrag auf oder wähle ein Modell mit längerer Ausgabe.'
  )
}
