import { isJsonBlob, jsonBlobNote, jsonLinesDetailed } from './jsonText'
// Edumaps-Export für den Notiz-Agenten (Werkzeug `write_edumap`, Skill „Edumap erstellen").
//
// Edumaps (edumaps.de, in Hessen über das Edupool der Medienzentren) importiert Maps
// als JSON: `mapdata` (Kopf), `paths` (Spalten) mit `boxes`, dazu `labels` (frei
// platzierte Hinweiszettel). Das Format ist nicht öffentlich dokumentiert — das
// Gerüst hier folgt einem echten Export (Pinnwand-Format, 09/2026). Felder, deren
// Bedeutung wir nicht kennen (`flags` einer Box, `mapbg`, `extras`), werden wie im
// Export gesetzt und NIE vom Modell bestimmt.
//
// Wie bei write_html liefert das Modell nur Inhalt (Titel, Spalten, Boxen), das
// Dokument baut die App. Grenzen für Spalten, Boxen und Textlänge sind Absicht:
// eine Edumap soll nie überladen sein. Überschreitungen werden abgelehnt statt
// still gekürzt — das Modell soll selbst entscheiden, was wegfällt.

export const EDUMAP_LIMITS = {
  maxColumns: 8,
  maxBoxesPerColumn: 10,
  maxTotalBoxes: 40,
  maxTitleChars: 120,
  maxAnnotationChars: 400,
  // 1 500 seit 18.12.2026 (Nutzerentscheidung): in Edumaps selbst gewachsene Boxen hatten bis zu
  // 1 386 Zeichen, eine exportierte Map ließ sich mit 800 nicht zurückschreiben.
  maxBoxContentChars: 1500,
  maxHintChars: 200
} as const

// Schrift der Map: Edumaps kennt nur Nummern (edu_get_fontname im Edumaps-Skript,
// gelesen 30.09.2026): 0 Hanken Grotesk, 6 Georgia, 9 Times New Roman, 11 Verdana,
// 12 OpenDyslexic, 13 Atkinson Hyperlegible, 14 Lexend, 18 Arial. Standard ist
// Arial (Nutzerentscheidung) — der Referenz-Export hatte 6 (Georgia).
export const EDUMAP_FONT_ARIAL = '18'

// Farben aus dem Referenz-Export — Namen für das Modell, Hex für Edumaps.
export const EDUMAP_COLORS: Record<string, string> = {
  orange: '#E49600',
  blau: '#4267F5',
  rot: '#FF3125',
  gruen: '#2ECC40',
  mint: '#93E9BE',
  gelb: '#FFD700'
}

export interface EdumapBoxInput {
  title: string
  content?: string
  color?: string
}

export interface EdumapColumnInput {
  title: string
  /** Arbeitsauftrag/Leitfrage unter dem Spaltentitel. Pflicht bei leeren Spalten. */
  annotation?: string
  color?: string
  boxes?: EdumapBoxInput[]
}

export interface EdumapInput {
  title: string
  columns: EdumapColumnInput[]
  /** Optionaler Hinweiszettel oberhalb der Spalten (z. B. Mitmach-Regel). */
  hint?: string
  lang?: string
}

export interface EdumapBuildResult {
  json: string
  columnCount: number
  boxCount: number
  /** Spalten ohne Boxen — Mitmach-Spalten, die Lernende füllen. */
  openColumnCount: number
  /** Nicht fatale Hinweise (z. B. unbekannte Farbe ignoriert). */
  notes: string[]
}

export class EdumapInputError extends Error {
  constructor(public readonly issues: string[]) {
    super(issues.join('; '))
    this.name = 'EdumapInputError'
  }
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

// Farbname oder #RRGGBB → Hex; alles andere → null (mit Hinweis).
export function resolveEdumapColor(raw: unknown, notes: string[], where: string): string | null {
  const value = str(raw).trim()
  if (!value) return null
  const key = value.toLowerCase().replace('ü', 'ue')
  if (EDUMAP_COLORS[key]) return EDUMAP_COLORS[key]
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.toUpperCase()
  notes.push(`Farbe „${value}" bei ${where} unbekannt — ohne Farbe gesetzt`)
  return null
}

// Box-Text in die Edumaps-Schreibweise bringen. Edumaps kennt eine Markdown-ähnliche
// Syntax (**fett**, Listen mit „- "), Links mit Beschriftung aber als {Text}{URL}.
// Überschriften sind nicht belegt — sie werden zu einer fetten Zeile.
export function toEdumapText(markdown: string): string {
  return markdown
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(line => {
      const heading = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/.exec(line)
      if (heading) return `**${heading[1]}**`
      return line
        .replace(/\[([^\]\n]+)\]\((https?:\/\/(?:[^()\s]|\([^()\s]*\))+)\)/g, '{$1}{$2}')
        .replace(/^(\s*)\*\s+/, '$1- ')
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function emptyBox(title: string, content: string | null, color: string | null) {
  return {
    title,
    content,
    subject: null,
    booktime: null,
    booklimit: '0',
    color,
    flags: '0',
    position: null,
    showdate: null,
    extras: null
  }
}

export function buildEdumap(input: EdumapInput): EdumapBuildResult {
  const L = EDUMAP_LIMITS
  const issues: string[] = []
  const notes: string[] = []

  const title = str(input.title).trim()
  if (!title) issues.push('Titel der Map fehlt')
  else if (title.length > L.maxTitleChars) issues.push(`Titel der Map ist länger als ${L.maxTitleChars} Zeichen`)

  const columns = Array.isArray(input.columns) ? input.columns : []
  if (columns.length === 0) issues.push('Die Map braucht mindestens eine Spalte')
  if (columns.length > L.maxColumns) {
    issues.push(`${columns.length} Spalten — höchstens ${L.maxColumns}. Zusammenfassen oder weglassen, eine Edumap soll nicht überladen sein`)
  }

  let boxCount = 0
  let openColumnCount = 0
  const paths = columns.slice(0, L.maxColumns).map((col, ci) => {
    const where = `Spalte ${ci + 1}`
    const colTitle = str(col?.title).trim()
    const annotation = str(col?.annotation).trim()
    if (!colTitle) issues.push(`${where}: Titel fehlt`)
    else if (colTitle.length > L.maxTitleChars) issues.push(`${where}: Titel länger als ${L.maxTitleChars} Zeichen`)
    if (annotation.length > L.maxAnnotationChars) {
      issues.push(`${where}: Arbeitsauftrag länger als ${L.maxAnnotationChars} Zeichen — kürzer formulieren`)
    }
    const boxesIn = Array.isArray(col?.boxes) ? col.boxes : []
    if (boxesIn.length === 0) {
      openColumnCount++
      if (!annotation) issues.push(`${where} („${colTitle}") ist leer und hat keinen Arbeitsauftrag — leere Spalten brauchen eine Leitfrage in "annotation"`)
    }
    if (boxesIn.length > L.maxBoxesPerColumn) {
      issues.push(`${where}: ${boxesIn.length} Boxen — höchstens ${L.maxBoxesPerColumn} pro Spalte`)
    }
    const boxes = boxesIn.slice(0, L.maxBoxesPerColumn).map((box, bi) => {
      const bWhere = `${where}, Box ${bi + 1}`
      const bTitle = str(box?.title).trim()
      const content = toEdumapText(str(box?.content))
      if (!bTitle) issues.push(`${bWhere}: Titel fehlt`)
      else if (bTitle.length > L.maxTitleChars) issues.push(`${bWhere}: Titel länger als ${L.maxTitleChars} Zeichen`)
      if (content.length > L.maxBoxContentChars) {
        issues.push(`${bWhere} („${bTitle}"): ${content.length} Zeichen — höchstens ${L.maxBoxContentChars}. Auf das Wesentliche kürzen oder auf zwei Boxen verteilen`)
      }
      return emptyBox(bTitle, content || null, resolveEdumapColor(box?.color, notes, bWhere))
    })
    boxCount += boxesIn.length
    return {
      title: colTitle,
      showdate: null,
      annotation: annotation ? toEdumapText(annotation) : null,
      color: resolveEdumapColor(col?.color, notes, where) ?? EDUMAP_COLORS.blau,
      flags: '0',
      extras: null,
      boxes
    }
  })
  if (boxCount > L.maxTotalBoxes) {
    issues.push(`${boxCount} Boxen insgesamt — höchstens ${L.maxTotalBoxes}. Eine Edumap soll nicht überladen sein`)
  }

  const hint = str(input.hint).trim()
  if (hint.length > L.maxHintChars) issues.push(`Hinweis länger als ${L.maxHintChars} Zeichen`)

  if (issues.length > 0) throw new EdumapInputError(issues)

  const lang = str(input.lang).trim().toLowerCase() === 'en' ? 'en' : 'de'
  const map = {
    // Kopf wie im Referenz-Export (Pinnwand, Standard-Hintergrund), Schrift Arial.
    mapdata: {
      title,
      tags: null,
      mapbg: 'i26',
      mapfont: EDUMAP_FONT_ARIAL,
      mapformat: '0',
      maptype: '0',
      flags: '3',
      language: lang,
      extras: 'fix rae fh'
    },
    paths,
    labels: hint
      ? [{ position: '369~-84~429~-84', color: '#ffff00', content: escapeLabel(hint), width: '364', locked: '0' }]
      : []
  }
  return { json: JSON.stringify(map), columnCount: paths.length, boxCount, openColumnCount, notes }
}

// Labels speichert Edumaps als HTML-Schnipsel (im Export steht `&nbsp;`).
function escapeLabel(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// ── Lesen: eine exportierte Edumap zurück in die Form von write_edumap ──────────────────────

const colorName = (hex: unknown): string | undefined => {
  const value = str(hex).trim()
  if (!value) return undefined
  const found = Object.entries(EDUMAP_COLORS).find(([, h]) => h.toLowerCase() === value.toLowerCase())
  return found ? found[0] : value
}

/** Edumaps-Textauszeichnung zurück nach Markdown: {Text}{https://…} → [Text](https://…). */
export function fromEdumapText(text: string): string {
  return text.replace(/\r\n?/g, '\n').replace(/\{([^{}\n]+)\}\{(https?:\/\/[^{}\s]+)\}/g, '[$1]($2)').trim()
}

// `&nbsp;` und `&quot;` stehen im Export; ohne Rückwandlung verdoppelte escapeLabel sie beim
// Neuschreiben zu `&amp;nbsp;` (agy F30). `&amp;` zuletzt.
const unescapeLabel = (text: string): string =>
  text.replace(/<br\s*\/?>/gi, '\n').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

/** Fremder Text in einer Kopfzeile der App: einzeilig, ohne eckige Klammern, begrenzt (agy F28). */
const headerSafe = (text: string, max = 300): string => {
  const one = text.replace(/\s+/g, ' ').replace(/\[/g, '(').replace(/\]/g, ')').trim()
  return one.length > max ? `${one.slice(0, max)} …` : one
}

const filled = (v: unknown): boolean =>
  v !== null && v !== undefined && v !== '' && v !== '0' && v !== 0 && !(Array.isArray(v) && v.length === 0)

/**
 * Lesbare Fassung einer Edumaps-Datei für den Agenten, oder `null`, wenn es keine ist.
 * Gezeigt wird, was write_edumap als Eingabe nimmt (title, hint, lang, columns → boxes); Angaben,
 * die das Werkzeug nicht setzen kann (Sichtbarkeit, Buchung, Positionen, Hintergrund), stehen
 * nicht dabei und werden beim Neuschreiben auf die Vorgaben der App gesetzt — das sagt die Kopfzeile.
 */
export function edumapForReading(parsed: unknown): string | null {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const map = parsed as { mapdata?: unknown; paths?: unknown; labels?: unknown }
  if (!map.mapdata || typeof map.mapdata !== 'object' || Array.isArray(map.mapdata) || !Array.isArray(map.paths)) return null
  const data = map.mapdata as Record<string, unknown>
  // Nur was wie eine Edumap aussieht: sonst würden bei fremdem JSON mit denselben zwei Schlüsseln
  // alle übrigen Felder still verworfen (agy F28).
  if (typeof data.title !== 'string') return null

  let blobs = 0
  const text = (v: unknown): string => {
    const s = str(v)
    if (isJsonBlob(s)) { blobs++; return jsonBlobNote(s) }
    return fromEdumapText(s)
  }
  const lost = new Set<string>()
  const columns = map.paths.map(p => {
    const path = (p && typeof p === 'object' && !Array.isArray(p) ? p : {}) as Record<string, unknown>
    if (filled(path.showdate)) lost.add('Datumsanzeige')
    if (filled(path.extras)) lost.add('Zusatzangaben der Spalten')
    const boxes = (Array.isArray(path.boxes) ? path.boxes : []).map(b => {
      const box = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>
      if (filled(box.subject)) lost.add('Fach/Thema je Box')
      if (filled(box.extras)) lost.add('angehängte Dateien und Medien')
      if (filled(box.showdate)) lost.add('Datumsanzeige')
      if (filled(box.booktime) || filled(box.booklimit)) lost.add('Buchungen')
      const content = text(box.content)
      const color = colorName(box.color)
      return { title: str(box.title), ...(content ? { content } : {}), ...(color ? { color } : {}) }
    })
    const annotation = text(path.annotation)
    const color = colorName(path.color)
    return { title: str(path.title), ...(annotation ? { annotation } : {}), ...(color ? { color } : {}), boxes }
  })
  if (filled(data.tags)) lost.add('Schlagwörter')
  if (filled(data.maptype) || filled(data.mapformat)) lost.add('Darstellungsart (wird zur Pinnwand)')
  if (filled(data.mapfont) && str(data.mapfont) !== '18') lost.add('Schrift (wird Arial)')
  const language = (str(data.language) || 'de').toLowerCase()
  if (language !== 'de' && language !== 'en') lost.add(`Sprache „${headerSafe(language, 20)}“ (wird Deutsch)`)

  const labels = (Array.isArray(map.labels) ? map.labels : [])
    .map(l => unescapeLabel(str((l as Record<string, unknown> | null)?.content)).trim())
    .filter(Boolean)
    .map(l => { if (isJsonBlob(l)) { blobs++; return jsonBlobNote(l) } return l })
  const subtitle = str(data.subtitle).trim()
  const shown = {
    title: str(data.title),
    ...(labels[0] ? { hint: labels[0] } : {}),
    lang: language,
    columns
  }
  const boxCount = columns.reduce((n, c) => n + c.boxes.length, 0)

  // Was write_edumap so nicht annimmt: die Kopfzeile verspricht sonst eine Form, die abgelehnt wird.
  const L = EDUMAP_LIMITS
  const over: string[] = []
  if (columns.length === 0) over.push('keine Spalte')
  const titles = [shown.title, ...columns.map(c => c.title), ...columns.flatMap(c => c.boxes.map(b => b.title))]
  const untitled = titles.filter(t => !t.trim()).length
  if (untitled) over.push(`${untitled} fehlende Titel (Map, Spalte oder Box)`)
  const longTitles = titles.filter(t => t.length > L.maxTitleChars).length
  if (longTitles) over.push(`${longTitles} Titel über ${L.maxTitleChars} Zeichen`)
  const longNotes = columns.filter(c => (c.annotation ?? '').length > L.maxAnnotationChars).length
  if (longNotes) over.push(`${longNotes} Spalten mit annotation über ${L.maxAnnotationChars} Zeichen`)
  if (columns.length > L.maxColumns) over.push(`${columns.length} Spalten (höchstens ${L.maxColumns})`)
  if (boxCount > L.maxTotalBoxes) over.push(`${boxCount} Boxen (höchstens ${L.maxTotalBoxes})`)
  const crowded = columns.filter(c => c.boxes.length > L.maxBoxesPerColumn).length
  if (crowded) over.push(`${crowded} Spalten mit mehr als ${L.maxBoxesPerColumn} Boxen`)
  const longBoxes = columns.reduce((n, c) => n + c.boxes.filter(b => (b.content ?? '').length > L.maxBoxContentChars).length, 0)
  if (longBoxes) over.push(`${longBoxes} Boxen über ${L.maxBoxContentChars} Zeichen`)
  const emptyOpen = columns.filter(c => c.boxes.length === 0 && !c.annotation).length
  if (emptyOpen) over.push(`${emptyOpen} leere Spalten ohne annotation`)
  if ((labels[0] ?? '').length > L.maxHintChars) over.push(`Hinweiszettel über ${L.maxHintChars} Zeichen`)

  const notes = [
    `[Edumap (edumaps.de): ${columns.length} Spalten, ${boxCount} Boxen. Gezeigt in der Form, die write_edumap erwartet; Links stehen als [Text](Adresse). Einstellungen der Map wie Hintergrund, Sichtbarkeit und Positionen stehen nicht dabei und werden beim Neuschreiben mit write_edumap auf die Vorgaben der App gesetzt.]`
  ]
  if (lost.size) notes.push(`[Geht beim Neuschreiben außerdem verloren: ${[...lost].join(', ')}.]`)
  if (over.length) notes.push(`[So nimmt write_edumap die Map nicht an, vorher kürzen oder teilen: ${over.join('; ')}.]`)
  if (blobs) notes.push(`[${blobs} eingebettete Daten durch einen Vermerk ersetzt.]`)
  if (subtitle) notes.push(`[Untertitel der Map (kann write_edumap nicht setzen): ${headerSafe(subtitle)}]`)
  if (labels.length > 1) notes.push(`[Weitere Hinweiszettel (write_edumap setzt nur einen): ${labels.slice(1, 6).map(l => headerSafe(l, 200)).join(' | ')}${labels.length > 6 ? ` (+ ${labels.length - 6} weitere, hier nicht gezeigt)` : ''}]`)
  const body = jsonLinesDetailed(shown)
  if (body.cut) notes.push('[Sehr große Map: der Rest fehlt hier, die Ausgabe bricht mitten in der Map ab. So nicht neu schreiben.]')
  return `${notes.join('\n')}\n${body.text}`
}
