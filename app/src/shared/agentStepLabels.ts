// Klartext für die Protokollschritte eines Agentenlaufs.
//
// Das Protokoll zeigte die internen Werkzeugnamen („vault_search“, „list_target_folder“). Wer die
// App nur benutzt, kann damit nichts anfangen (Bedientest 12/2026). Der interne Name bleibt als
// Tooltip erhalten — für Fehlersuche und Rückmeldungen. Unbekannte Namen (MCP-Werkzeuge, Neues)
// ergeben null; der Aufrufer zeigt dann den Namen selbst.

const LABELS: Record<string, { de: string; en: string }> = {
  kontext: { de: 'Platz zum Lesen', en: 'Reading space' },
  abstimmung: { de: 'Abstimmung', en: 'Check-in' },
  nutzer: { de: 'Dein Hinweis ist angekommen', en: 'Your note arrived' },
  kosten: { de: 'Kosten', en: 'Cost' },
  modell: { de: 'Modell', en: 'Model' },
  ausgabe: { de: 'Ausgabe', en: 'Output' },
  texterkennung: { de: 'Texterkennung', en: 'Text recognition' },
  bild: { de: 'Bild', en: 'Image' },
  note_read: { de: 'Notiz gelesen', en: 'Read note' },
  note_search: { de: 'Notizen durchsucht', en: 'Searched notes' },
  vault_search: { de: 'Notizen sinngemäß durchsucht', en: 'Searched notes by meaning' },
  find_notes: { de: 'Notizen gesammelt', en: 'Collected notes' },
  list_target_folder: { de: 'Zielordner angesehen', en: 'Looked at target folder' },
  list_context_folder: { de: 'Angehängten Ordner angesehen', en: 'Looked at attached folder' },
  read_context_file: { de: 'Datei gelesen', en: 'Read file' },
  read_attachment: { de: 'Anhang gelesen', en: 'Read attachment' },
  folder_digest: { de: 'Ordner ausgewertet', en: 'Evaluated folder' },
  collect_table: { de: 'Tabellen zusammengeführt', en: 'Merged tables' },
  peek_dataset: { de: 'Tabelle angesehen', en: 'Looked at table' },
  query_dataset: { de: 'Tabelle ausgewertet', en: 'Queried table' },
  describe_image: { de: 'Bild angesehen', en: 'Looked at image' },
  day_overview: { de: 'Tagesüberblick geholt', en: 'Fetched day overview' },
  use_skill: { de: 'Skill geladen', en: 'Loaded skill' },
  read_skill_file: { de: 'Skill-Unterlage gelesen', en: 'Read skill reference' },
  inspect_pptx_template: { de: 'Folienvorlage angesehen', en: 'Inspected slide template' },
  report_rule_check: { de: 'Regelwerk abgeglichen', en: 'Checked against rules' },
  web_search: { de: 'Im Web gesucht', en: 'Searched the web' },
  web_fetch: { de: 'Webseite gelesen', en: 'Read web page' },
  generate_image: { de: 'Bild erzeugt', en: 'Generated image' },
  write_note: { de: 'Notiz geschrieben', en: 'Wrote note' },
  write_note_list: { de: 'Sammelnotiz geschrieben', en: 'Wrote note list' },
  write_html: { de: 'Seite geschrieben', en: 'Wrote page' },
  write_docx: { de: 'Word-Dokument geschrieben', en: 'Wrote Word document' },
  fill_docx_form: { de: 'Formular ausgefüllt', en: 'Filled in form' },
  write_pptx: { de: 'Präsentation geschrieben', en: 'Wrote presentation' },
  write_xlsx: { de: 'Excel-Tabelle geschrieben', en: 'Wrote Excel sheet' },
  write_excalidraw: { de: 'Zeichnung erstellt', en: 'Created drawing' },
  write_edumap: { de: 'Pinnwand erstellt', en: 'Created board' },
  shell_execute: { de: 'Befehl ausgeführt', en: 'Ran command' },
  shell_stage_file: { de: 'Datei aus dem Arbeitsordner übernommen', en: 'Took file from work folder' }
}

export function agentStepLabel(skill: string, lang: 'de' | 'en'): string | null {
  return Object.prototype.hasOwnProperty.call(LABELS, skill) ? LABELS[skill][lang] : null
}
