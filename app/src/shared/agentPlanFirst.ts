// „Erst abstimmen“: Der Agent zeigt vor dem Bauen einen Entwurf und wartet auf den Nutzer.
//
// Anlass (18.12.2026): Wer erst das fertige Produkt sieht (etwa eine Präsentation, die nicht zur
// eigenen Art zu präsentieren passt), sitzt an der Nacharbeit so lange, als hätte er es selbst gebaut.
// Mit dem Schalter läuft der Auftrag in zwei Durchgängen: Im ersten liest der Agent alles, bekommt
// aber KEINE Schreibwerkzeuge (das erzwingt die App, nicht der Prompt) und endet mit Entwurf und
// höchstens drei Fragen. Der Nutzer antwortet über „Antworten und weitermachen“; der Folgelauf hat
// alles Gelesene noch im Verlauf, wieder alle Werkzeuge und den gewöhnlichen Systemprompt.
//
// Externe Werkzeuge (MCP): Was vor jedem Aufruf nachfragt, fehlt im ersten Durchgang ebenfalls; es
// bleibt nur, was der Nutzer ohne Rückfrage freigegeben hat (loop.ts, agy F01). Shell, Rechner-
// Steuerung und Bilder werden erst im Folgelauf freigegeben (ipc.ts, agy F02).
//
// Nicht im Recherche-Lauf: der lässt sich nicht fortsetzen (genau ein Ergebnis mit Quellenblock).

export const PLAN_FIRST_STEP = 'abstimmung'

/** Zusatz zum Systemprompt des ersten Durchgangs. */
export const PLAN_FIRST_PROMPT_BLOCK = `

ERST ABSTIMMEN (gilt für diesen Durchgang und hat Vorrang vor ARBEITSWEISE Schritt 2 und 3):
Der Nutzer will deinen Entwurf sehen, bevor du etwas baust. Lies zuerst alles Nötige wie in Schritt 1. Erzeuge danach KEINE Datei — in diesem Durchgang gibt es keine Schreib-Werkzeuge. Antworte stattdessen mit genau zwei Teilen:
1. ENTWURF: so knapp, dass der Nutzer ihn in einer Minute prüfen kann. Präsentation: je Folie eine Zeile mit Titel und Kernaussage, dazu die Folienzahl. Dokument oder Notiz: die Gliederung mit einem Satz je Abschnitt und der ungefähren Länge. Tabelle: die Spalten und was eine Zeile ist. Nenne Annahmen, die du getroffen hast (Zielgruppe, Ton, Umfang).
2. FRAGEN: höchstens drei, nur zu Entscheidungen, die wirklich der Nutzer treffen muss. Schreibe jede Frage als eigene nummerierte Zeile und direkt darunter zwei bis vier kurze Antworten zur Auswahl, jede in einer eigenen Zeile mit Spiegelstrich, deinen Vorschlag zuerst — der Nutzer klickt eine davon an. Stelle keine Frage, die du aus den Unterlagen selbst beantworten kannst. Ist nichts offen, schreibe: „Keine offenen Fragen — sag Bescheid, wenn ich so bauen soll.“
Sprich den Nutzer mit „du“ an. Der Nutzer antwortet darauf; erst dann baust du das Ergebnis.`

/** Letzter Arbeitsschritt ohne Entwurf: jetzt antworten, Werkzeuge gibt es keine mehr. */
export const PLAN_FIRST_LAST_TURN = 'Das ist dein letzter Arbeitsschritt in diesem Durchgang. Lies nichts mehr. Antworte JETZT mit dem Entwurf und höchstens drei Fragen an den Nutzer — aus dem, was du schon gelesen hast.'

export const PLAN_FIRST_EMPTY_NUDGE = 'Du hast nichts geantwortet. Antworte JETZT mit dem Entwurf und höchstens drei Fragen an den Nutzer. Erzeuge keine Datei.'

/** Werkzeuge, die im ersten Durchgang fehlen: alles, was schreibt, übergibt oder am Rechner wirkt. */
export function isBlockedWhilePlanning(name: string, isWrite: boolean): boolean {
  return isWrite || name.startsWith('write_') || name === 'generate_image' || name === 'fill_docx_form' || name === 'shell_stage_file' || name === 'report_rule_check'
}
