// Auswahl „Ergebnis: Notiz, Word, Excel“ auf der Auftragskarte.
//
// Anlass (26.12.2026): Die Werkzeugbeschreibungen sind 82 % dessen, was ein lokales Modell vor der
// ersten Antwort einliest (11 520 von 14 099 Token, rund 96 s auf einem M2 Max). Mehr als die Hälfte
// davon gehört zu Formaten, die die meisten Aufträge nicht brauchen. Der Nutzer legt das Format fest,
// die App rät nicht am Auftragstext: ein nicht erkannter Wunsch hieße sonst, dass das Werkzeug fehlt
// (docs/codex-collab/werkzeugbeschreibungen-kleines-fenster.md, F04/F06).
//
// fill_docx_form bleibt: ein ausgefülltes Formular IST eine Word-Datei. Nicht im Recherche-Lauf, der
// hat eine eigene Auswahl an Ergebnis-Werkzeugen.

export const OFFICE_ONLY_BLOCKED = ['write_excalidraw', 'write_edumap', 'write_html', 'inspect_pptx_template', 'write_pptx'] as const

export const OFFICE_ONLY_PROMPT_BLOCK = `

ERGEBNISFORMAT (vom Nutzer für diesen Auftrag festgelegt): Notiz, Word oder Excel. Präsentationen, Zeichnungen, Pinnwände und HTML-Seiten gibt es in diesem Lauf nicht. Verlangt der Auftrag oder ein Skill so ein Format, liefere den Inhalt als Notiz und sage in deiner Abschlussnachricht ausdrücklich, dass dafür auf der Auftragskarte bei „Ergebnis“ „Alle Formate“ gewählt sein muss.`

export const OFFICE_ONLY_HINT = 'Für diesen Auftrag war als Ergebnis nur „Notiz, Word, Excel“ gewählt. Starte ihn mit „Alle Formate“ neu.'
