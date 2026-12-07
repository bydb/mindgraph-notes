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
// - „wähle ein Modell mit längerer Ausgabe“: bei Cloud-Läufen setzt die APP die Grenze
//   (ipc.ts, max_tokens), jedes Cloud-Modell bekommt dieselbe. Die Meldung nennt das jetzt.
// - der Mindmap-/PowerPoint-Hinweis schob es auf das Modell („Werkzeug nicht erfolgreich
//   aufgerufen“), obwohl der Lauf an der Ausgabegrenze endete (loop.ts, endedByOutputCut).
// - das Modell hörte nur „schreibe kürzer“. Ein Auftrag, der ausdrücklich Umfang verlangt,
//   lässt sich nicht kürzen, aber auf mehrere Dateien verteilen — das steht jetzt dabei.
//   Nicht im Web-Lauf (dort gilt genau EIN Schreibaufruf) und nur bei Textwerkzeugen.

const SPLITTABLE_TOOLS = new Set(['write_note', 'write_html', 'write_docx'])

/** Antwort an jeden abgeschnittenen Werkzeugaufruf (Rolle `tool`). */
export function cutToolCallMessage(toolName: string, opts: { allowSplit?: boolean } = {}): string {
  const split = opts.allowSplit && SPLITTABLE_TOOLS.has(toolName)
    ? ' Verlangt der Auftrag ausdrücklich mehr Umfang, als in eine Antwort passt, dann verteile den Inhalt auf mehrere Dateien im selben Format ' +
      '(Teil 1, Teil 2 …): je Aufruf eine Datei, jede für sich vollständig und deutlich kürzer als der abgeschnittene Versuch.'
    : ''
  return (
    `Fehler: Deine Antwort wurde an der Ausgabegrenze des Modells abgeschnitten — der Aufruf von ${toolName} kam unvollständig an und wurde NICHT ausgeführt. ` +
    'Wiederhole ihn nicht in derselben Länge, er würde wieder abgeschnitten. Schreibe das Ergebnis deutlich kürzer: weniger Abschnitte, kürzere Texte, ' +
    'keine großen eingebetteten Grafiken oder Datenblöcke. Bleib dabei im verlangten Format und beim selben Werkzeug.' + split
  )
}

/**
 * Nachricht, wenn eine Antwort ohne erkannten Werkzeugaufruf abgeschnitten wurde. Im Lauf vom
 * 07.12.2026 war das der Normalfall: der Schreibaufruf wurde so früh abgeschnitten, dass der
 * Anbieter gar keinen Aufruf meldete — der Rat zum Aufteilen muss deshalb auch hier stehen.
 */
export function cutTextMessage(opts: { allowSplit?: boolean } = {}): string {
  return (
    'Deine letzte Antwort wurde an der Ausgabegrenze des Modells abgeschnitten und ist unvollständig. ' +
    'Falls du gerade ein Werkzeug aufrufen wolltest, kam der Aufruf nicht an. Schreibe deutlich kürzer, bleib im verlangten Format und wiederhole nicht dieselbe lange Ausgabe.' +
    (opts.allowSplit
      ? ' Verlangt der Auftrag ausdrücklich mehr Umfang, als in eine Antwort passt, dann verteile den Inhalt auf mehrere Dateien im selben Format ' +
        '(Teil 1, Teil 2 …): je Schreibaufruf eine Datei, jede für sich vollständig und deutlich kürzer als der abgeschnittene Versuch.'
      : '')
  )
}

/** Abschluss, wenn nach fertigem Ergebnis wiederholt abgeschnitten wurde. */
export const CUT_AFTER_RESULT_NOTE =
  'Die bisher erzeugten Ergebnisse sind vollständig. Danach hat das Modell wiederholt die Grenze seiner Ausgabelänge erreicht — ' +
  'falls noch ein weiteres Ergebnis oder eine Zusammenfassung geplant war, fehlt dieser Teil. Bitte bei Bedarf gezielt nachfordern.'

/**
 * Abbruchmeldung nach wiederholtem Abschneiden. `cloudCap` = von der App gesetztes max_tokens
 * (nur Cloud-Läufe); lokal gibt es keine App-Grenze, dort kann ein anderes Modell helfen.
 */
export function repeatedCutMessage(cuts: number, opts: { cloudCap?: number } = {}): string {
  if (opts.cloudCap) {
    return (
      `Die Antwort des Modells wurde ${cuts}-mal abgeschnitten, bevor das Ergebnis vollständig war. ` +
      `Bei Cloud-Modellen begrenzt die App jede einzelne Antwort auf ${opts.cloudCap.toLocaleString('de-DE')} Token; die Denkschritte des Modells zählen mit. ` +
      'Ein anderes Cloud-Modell ändert daran nichts. Teile den Auftrag auf, zum Beispiel erst die Gliederung und dann je Abschnitt ein eigener Auftrag, ' +
      'oder bitte um ein kürzeres Ergebnis oder ein schlichteres Format (z. B. eine Notiz statt einer gestalteten Seite).'
    )
  }
  return (
    `Das Modell hat ${cuts}-mal die Grenze seiner Ausgabelänge erreicht, ohne das Ergebnis vollständig zu liefern. ` +
    'Der Auftrag verlangt vermutlich zu viel Text in einem Stück: Bitte um ein kürzeres Ergebnis, ein schlichteres Format (z. B. eine Notiz statt einer gestalteten Seite), teile den Auftrag auf oder wähle ein Modell mit längerer Ausgabe.'
  )
}
