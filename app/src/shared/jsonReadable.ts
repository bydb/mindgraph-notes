// JSON-Dateien für den Agenten lesbar machen (18.12.2026).
//
// Anlass: Der Agent schreibt Edumaps als .json (write_edumap), konnte aber keine .json lesen —
// „Dateityp nicht unterstützt“. Eine exportierte Map ließ sich so nicht überarbeiten.
//
// JSON aus Programmen steht meist in EINER Zeile. Die Lesewerkzeuge blättern zeilenweise, eine
// solche Datei wäre also nur bis zur Zeichengrenze lesbar und danach nicht mehr erreichbar. Deshalb
// wird eingerückt ausgegeben. Damit der Platz für Inhalt bleibt: leere Angaben (null, "", [], {})
// fallen weg, und lange Zeichenketten ohne Leerraum (eingebettete Bilder, Base64) werden durch
// einen Vermerk ersetzt. Beides wird am Anfang gesagt — der Agent soll nicht glauben, er sähe die
// Datei Zeichen für Zeichen.
//
// Eine Edumap wird in der Form gezeigt, die write_edumap zurückerwartet (wie bei HTML: gelesen wird
// der selbst verfasste Teil, nicht das Gerüst). Was sich nicht als JSON lesen lässt, bleibt Rohtext.

import { edumapForReading } from './edumap'
import { JSON_MAX_DEPTH, isJsonBlob, jsonBlobNote, jsonLinesDetailed } from './jsonText'

export { JSON_BLOB_MIN_CHARS, jsonLines } from './jsonText'

export interface JsonReading {
  text: string
  kind: 'edumap' | 'json' | 'raw'
}

interface Stats { empty: number; blobs: number }

// Tiefe begrenzt (agy F27): 2 000 öffnende Klammern in 4 KB sprengten sonst den Aufrufstapel. Was
// tiefer liegt, bleibt unangetastet und wird beim Schreiben durch einen Vermerk ersetzt.
function slim(value: unknown, stats: Stats, depth = 0): unknown {
  if (value === null) { stats.empty++; return undefined }
  if (typeof value === 'string') {
    if (value === '') { stats.empty++; return undefined }
    if (isJsonBlob(value)) { stats.blobs++; return jsonBlobNote(value) }
    return value
  }
  if (typeof value !== 'object' || depth >= JSON_MAX_DEPTH) return value
  if (Array.isArray(value)) {
    // In Listen bleibt jeder Eintrag an seiner Stelle und unverändert, auch null und "" (agy F29).
    return value.map(v => (v === null || v === '' ? v : slim(v, stats, depth + 1)))
  }
  // Ohne Prototyp: ein Schlüssel "__proto__" setzte sonst den Prototyp, und der Teilbaum verschwand.
  const out: Record<string, unknown> = Object.create(null)
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const s = slim(v, stats, depth + 1)
    if (s === undefined) continue
    if (Array.isArray(s) && s.length === 0) { stats.empty++; continue }
    if (typeof s === 'object' && s !== null && !Array.isArray(s) && Object.keys(s).length === 0) { stats.empty++; continue }
    out[k] = s
  }
  return out
}

export function jsonForReading(raw: string): JsonReading {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw.replace(/^\uFEFF/, ''))
  } catch {
    return { text: raw, kind: 'raw' }
  }
  // Fremde Datei: was auch immer hier scheitert, der Agent bekommt den Rohtext statt eines Absturzes.
  try {
    const edumap = edumapForReading(parsed)
    if (edumap) return { text: edumap, kind: 'edumap' }
    if (parsed === null || typeof parsed !== 'object') return { text: raw, kind: 'raw' }

    const stats: Stats = { empty: 0, blobs: 0 }
    const body = jsonLinesDetailed(slim(parsed, stats) ?? null)
    const notes: string[] = []
    if (stats.empty > 0) notes.push(`${stats.empty} leere Angaben (null, leerer Text, leere Liste) weggelassen`)
    if (stats.blobs > 0) notes.push(`${stats.blobs} eingebettete Daten (Base64, data:-Adressen) durch einen Vermerk ersetzt`)
    if (body.tooDeep) notes.push(`tiefer als ${JSON_MAX_DEPTH} Ebenen verschachtelte Teile ausgelassen`)
    if (body.cut) notes.push('sehr lange Datei, der Rest fehlt')
    const head = notes.length ? `[JSON-Datei, je Angabe eine Zeile; ${notes.join('; ')}]` : '[JSON-Datei, je Angabe eine Zeile]'
    return { text: `${head}\n${body.text}`, kind: 'json' }
  } catch {
    return { text: raw, kind: 'raw' }
  }
}
