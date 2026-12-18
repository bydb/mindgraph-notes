// Bausteine für das Lesen fremder JSON-Dateien (18.12.2026, agy F27/F29). Eigene Datei, weil sowohl
// jsonReadable.ts als auch edumap.ts sie brauchen.

/** Ab dieser Länge gilt eine Zeichenkette aus eingebetteten Daten als Binärinhalt. */
export const JSON_BLOB_MIN_CHARS = 400

/** Tiefer verschachtelt wird nicht gelesen — eine präparierte Datei sprengte sonst den Aufrufstapel. */
export const JSON_MAX_DEPTH = 40

/** Mehr Zeilen schreibt die Aufbereitung nicht; gelesen wird ohnehin seitenweise. */
export const JSON_MAX_LINES = 20_000

/**
 * Eingebettete Daten: eine `data:`-Adresse oder eine lange Folge aus dem Base64-/Hex-Zeichenvorrat
 * (auch mit Zeilenumbrüchen). Lange Internetadressen und Text ohne Leerzeichen (Chinesisch,
 * Japanisch) sind KEINE — die wurden vorher fälschlich als Binärinhalt ausgelassen.
 */
export const isJsonBlob = (s: string): boolean =>
  s.length >= JSON_BLOB_MIN_CHARS && (/^data:[\w.+-]+\/[\w.+-]+[;,]/i.test(s) || /^[A-Za-z0-9+/=_\r\n-]+$/.test(s))

export const jsonBlobNote = (s: string): string => `[${s.length} Zeichen Binärinhalt ausgelassen]`

export interface JsonLinesResult {
  text: string
  /** Zu tief verschachtelte Teile wurden durch einen Vermerk ersetzt. */
  tooDeep: boolean
  /** Die Zeilengrenze wurde erreicht, der Rest fehlt. */
  cut: boolean
}

/**
 * Je Angabe eine Zeile, ohne Einrückung: Zeilen braucht das Blättern, Leerzeichen davor kosten nur
 * Platz. Schreibt direkt, statt erst einzurücken und die Einrückung wieder zu entfernen — das
 * kostete bei tiefen Dateien Hunderte Megabyte. Gültiges JSON, solange nichts gekürzt wurde; nach
 * der Zeilengrenze bricht die Ausgabe offen ab, statt mit schließenden Klammern vollständig auszusehen.
 */
export function jsonLinesDetailed(value: unknown): JsonLinesResult {
  const out: string[] = []
  let tooDeep = false
  let cut = false
  const emit = (v: unknown, prefix: string, suffix: string, depth: number): void => {
    if (cut) return
    if (out.length >= JSON_MAX_LINES) { cut = true; return }
    if (v === null || typeof v !== 'object') {
      out.push(prefix + (JSON.stringify(v) ?? 'null') + suffix)
      return
    }
    if (depth >= JSON_MAX_DEPTH) {
      tooDeep = true
      out.push(`${prefix}"[tiefer verschachtelt, ausgelassen]"${suffix}`)
      return
    }
    if (Array.isArray(v)) {
      if (v.length === 0) { out.push(`${prefix}[]${suffix}`); return }
      out.push(`${prefix}[`)
      v.forEach((item, i) => emit(item, '', i < v.length - 1 ? ',' : '', depth + 1))
      if (!cut) out.push(`]${suffix}`)
      return
    }
    const keys = Object.keys(v as object).filter(k => (v as Record<string, unknown>)[k] !== undefined)
    if (keys.length === 0) { out.push(`${prefix}{}${suffix}`); return }
    out.push(`${prefix}{`)
    keys.forEach((k, i) => emit((v as Record<string, unknown>)[k], `${JSON.stringify(k)}: `, i < keys.length - 1 ? ',' : '', depth + 1))
    if (!cut) out.push(`}${suffix}`)
  }
  emit(value, '', '', 0)
  return { text: out.join('\n'), tooDeep, cut }
}

export const jsonLines = (value: unknown): string => jsonLinesDetailed(value).text
