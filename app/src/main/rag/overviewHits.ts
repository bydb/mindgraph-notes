/**
 * Zusammenfassung eines Zeitraums: die Anfänge der Notizen aus der Übersicht als Quellen.
 *
 * Anlass (10.12.2026): „Was ist gestern alles vorgefallen? Gib mir eine Zusammenfassung“ — die
 * Bedeutungssuche hat dafür kein Thema. Stattdessen liest die App die Notizen der Übersicht
 * (`shared/rag/timeOverview.ts`) selbst und reicht je Notiz den Anfang als Quelle weiter; danach
 * läuft alles wie bei jeder Notiz-Antwort (Prompt mit UNTRUSTED-Rahmen, Satzprüfung, Quellenklick).
 *
 * **Nur für ein lokales Modell** (Nutzerentscheidung 10.12.2026, „nie in die Cloud“): die Übersicht
 * kennt auch Mail-Notizen, die der Index bewusst ausschließt. Diese Datei liest nur; die Grenze
 * setzt der Aufrufer (`petrolChats/vaultTurn.ts`).
 */

import { frontmatterEndOffset } from '../../shared/rag/chunking'
import type { VaultOverviewNote, VaultTimeOverview } from '../../shared/rag/timeOverview'
import { sha256Hex, type CanonicalFile } from './vaultStore'
import type { VaultHit } from './vaultRetrieve'

/** Zeichen aller Auszüge zusammen — rund 8 000 Token, für ein lokales Modell in Minuten lesbar. */
export const OVERVIEW_SUMMARY_BUDGET = 24_000
export const OVERVIEW_SUMMARY_MAX_NOTES = 60
export const OVERVIEW_NOTE_MAX = 1_500
export const OVERVIEW_NOTE_MIN = 400

/** Auszugslänge je Notiz: das Budget gleichmäßig verteilt, in festen Grenzen. */
export function overviewNoteCap(count: number): number {
  if (count <= 0) return OVERVIEW_NOTE_MAX
  return Math.max(OVERVIEW_NOTE_MIN, Math.min(OVERVIEW_NOTE_MAX, Math.floor(OVERVIEW_SUMMARY_BUDGET / count)))
}

/**
 * Der Anfang einer Notiz ohne Frontmatter, als Spanne der kanonischen Datei
 * (`canonical.slice(start, end)` ist der Auszug). Endet möglichst an einem Zeilenende.
 * `null`: die Notiz hat außer Frontmatter keinen Text.
 */
export function overviewExcerptSpan(canonical: string, cap: number): { start: number; end: number } | null {
  let start = frontmatterEndOffset(canonical)
  while (start < canonical.length && /\s/.test(canonical[start])) start++
  if (start >= canonical.length) return null
  let end = Math.min(canonical.length, start + cap)
  if (end < canonical.length) {
    const lineEnd = canonical.lastIndexOf('\n', end)
    // Nur an der Zeile kürzen, wenn dabei mehr als die Hälfte stehen bleibt.
    if (lineEnd > start + cap / 2) end = lineEnd
  }
  while (end > start && /\s/.test(canonical[end - 1])) end--
  return end > start ? { start, end } : null
}

export interface OverviewHits {
  hits: VaultHit[]
  /** So viele Notizen wurden gelesen und gehen als Quelle an das Modell. */
  read: number
  /** Alle Notizen des Zeitraums. */
  total: number
}

/**
 * Liest die jüngsten Notizen der Übersicht. Nicht lesbare und leere fallen still heraus — sie
 * fehlen dann in `read`, und die Anzeige nennt „n von m“.
 */
export async function readOverviewHits(
  vaultPath: string,
  overview: VaultTimeOverview,
  deps: { readCanonical(vaultPath: string, relPath: string): Promise<CanonicalFile> }
): Promise<OverviewHits> {
  const notes: VaultOverviewNote[] = overview.days.flatMap((d) => d.notes).slice(0, OVERVIEW_SUMMARY_MAX_NOTES)
  const cap = overviewNoteCap(notes.length)
  const read = await Promise.all(notes.map(async (n): Promise<VaultHit | null> => {
    try {
      const file = await deps.readCanonical(vaultPath, n.path)
      const span = overviewExcerptSpan(file.canonical, cap)
      if (!span) return null
      const text = file.canonical.slice(span.start, span.end)
      return {
        fileRel: n.path,
        chunkIndex: 0,
        heading: '',
        text,
        score: 1,
        sourceStart: span.start,
        sourceEnd: span.end,
        startLine: file.canonical.slice(0, span.start).split('\n').length,
        sourceHash: file.sourceHash,
        chunkHash: sha256Hex(text),
        fresh: 'fresh',
        kind: null,
        dateValue: n.at,
        // Nur ein eigenes Datum zählt als Zeitbeleg; bearbeitete Notizen belegt das Protokoll.
        dateSource: n.reason === 'note-date' ? 'frontmatter' : 'mtime'
      }
    } catch {
      return null
    }
  }))
  const hits = read.filter((h): h is VaultHit => h !== null)
  return { hits, read: hits.length, total: overview.total }
}
