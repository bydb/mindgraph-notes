// Release-Notes für den Update-Dialog aufbereiten (18.12.2026).
//
// Zwei Quellen, zwei Formate:
//   - Selbst-Updater (macOS, Windows-Setup): electron-updater liest GitHubs Atom-Feed und
//     liefert HTML, das GitHub schon gerendert hat — als Text, als Liste je Version oder leer.
//   - Handweg (Linux, portable Windows-Fassung): die REST-Schnittstelle liefert Markdown.
// Der Main reicht beides mit dem Format an das Fenster; angezeigt wird über einen engen Filter
// (renderer/utils/releaseNotesHtml.ts), nie über den allgemeinen der Notizen.

import type { UpdateNotes } from './updateFlow'
import { hasSecurityFlag, stripSecurityFlag } from './updateSecurityFlag'

/** Obergrenze, damit ein übergroßer Release-Text das Fenster nicht lähmt. */
export const UPDATE_NOTES_MAX_CHARS = 20_000

type RawReleaseNotes = string | Array<{ version?: unknown; note?: unknown }> | null | undefined

function clip(text: string): string {
  return text.length > UPDATE_NOTES_MAX_CHARS ? text.slice(0, UPDATE_NOTES_MAX_CHARS) : text
}

/**
 * Notes der ZIELVERSION herausziehen, ungekürzt. Bei der Listenform zählt nur der Eintrag dieser Version
 * (fehlt er, der erste) — das Kennzeichen „Sicherheitsupdate“ gilt nie für übersprungene Versionen.
 */
export function pickReleaseNotes(raw: RawReleaseNotes, format: UpdateNotes['format'], targetVersion: string): UpdateNotes | null {
  if (raw === null || raw === undefined) return null
  let text = ''
  if (typeof raw === 'string') {
    text = raw
  } else if (Array.isArray(raw)) {
    const entries = raw.filter(e => e && typeof e.note === 'string' && (e.note as string).trim())
    const match = entries.find(e => String(e.version ?? '').replace(/^v/i, '') === targetVersion) ?? entries[0]
    text = match ? (match.note as string) : ''
  }
  text = text.trim()
  if (!text) return null
  return { format, text }
}

export interface PreparedNotes {
  /** Für die Anzeige: ohne die Kennzeichen-Zeile. */
  notes: UpdateNotes | null
  security: boolean
}

export function prepareReleaseNotes(raw: RawReleaseNotes, format: UpdateNotes['format'], targetVersion: string): PreparedNotes {
  // Reihenfolge zählt: das Kennzeichen steht in der LETZTEN Zeile. Erst am ungekürzten Text
  // erkennen und ausblenden, dann für die Anzeige kappen — sonst schnitte die Obergrenze bei
  // langen Notes genau diese Zeile ab, und ein Sicherheitsupdate lüde nicht von selbst.
  const picked = pickReleaseNotes(raw, format, targetVersion)
  const shown = stripSecurityFlag(picked)
  return {
    notes: shown ? { format: shown.format, text: clip(shown.text) } : null,
    security: hasSecurityFlag(picked)
  }
}
