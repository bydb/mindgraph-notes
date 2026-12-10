/**
 * Übersicht der Notizen eines Zeitraums — die Antwort auf Fragen ohne Thema („Was ist gestern
 * alles vorgefallen?“). Pur, ohne Modell, ohne Notizinhalt.
 *
 * Anlass (10.12.2026, Stufe 2 in docs/codex-collab/notizen-chat-zeitbezug.md): Die Bedeutungssuche
 * hat bei einer Frage ohne Thema nichts, wonach sie suchen könnte, und meldete „nichts Passendes
 * gefunden“ — obwohl das Tagesprotokoll für den Tag 19 bearbeitete Notizen kannte. Die Liste
 * stammt aus demselben Bestand wie der Zeitfilter: Tagesprotokoll (in MindGraph auf diesem Rechner)
 * und eigenes Datum der Notiz, nie die mtime. Anders als die Suche kennt sie auch Notizen aus
 * Ordnern, die vom Index ausgeschlossen sind (Mail-Notizen): sie zeigt nur Pfade, nichts geht an
 * ein Modell.
 */

import type { DayLogEvent } from '../dayLog'
import { foldPathForMatch } from './vaultIndex'

export type OverviewReason = 'created' | 'edited' | 'note-date'

export interface VaultOverviewNote {
  /** Vault-relativer Pfad. */
  path: string
  reason: OverviewReason
  at: number
}

export interface VaultOverviewDay {
  /** Ortszeit-Mitternacht des Tages. */
  day: number
  notes: VaultOverviewNote[]
}

export interface VaultTimeOverview {
  /** Jüngster Tag zuerst, je Tag die jüngste Notiz zuerst. */
  days: VaultOverviewDay[]
  /** Alle Notizen des Zeitraums. */
  total: number
  /** Davon nicht gezeigt, weil die Liste gedeckelt ist (die ältesten). */
  cut: number
}

export const OVERVIEW_MAX_NOTES = 200

/**
 * Kommt der Pfad für die Übersicht in Frage? Nur Markdown-Notizen, kein verstecktes Segment
 * (`.mindgraph`, `.obsidian`, `.git` …) — wie `isIndexable` für den Index (agy F37). Das
 * Tagesprotokoll kennt mehr, als eine Notiz ist.
 */
export function isOverviewPath(relPath: string): boolean {
  if (relPath.includes('\\')) return false
  const parts = relPath.split('/')
  if (parts.some((p) => p === '' || p.startsWith('.'))) return false
  return /\.md$/i.test(parts[parts.length - 1])
}

// Schlüssel zum Zusammenführen: auf macOS und Windows meinen `Plan.md` und `plan.md` dieselbe
// Datei; nach einer Umbenennung nur der Schreibweise kannten Protokoll und Index verschiedene
// (agy F40). Auf Linux fallen zwei Notizen, die sich NUR in der Schreibweise unterscheiden, hier
// zu einem Eintrag zusammen.
const overviewKey = (p: string): string => foldPathForMatch(p).toLowerCase()

const dayStart = (ms: number): number => {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/**
 * Alle Notizen des Zeitraums, jede genau einmal unter ihrem jüngsten Zeitpunkt. Ein Ereignis des
 * Protokolls gewinnt gegen das Notizdatum (wie `timeScopeMatch`); „angelegt“ bleibt stehen, auch
 * wenn die Notiz im Zeitraum später noch bearbeitet wurde.
 */
export function collectOverviewNotes(
  events: readonly DayLogEvent[],
  dated: readonly { path: string; at: number }[],
  scope: { from: number; to: number }
): VaultOverviewNote[] {
  const byKey = new Map<string, VaultOverviewNote>()
  const inScope = (at: number) => at >= scope.from && at <= scope.to
  for (const e of [...events].sort((a, b) => a.at - b.at)) {
    if (!inScope(e.at) || !isOverviewPath(e.note)) continue
    const key = overviewKey(e.note)
    if (!key) continue
    let created = e.kind === 'note-saved' && e.created
    if (e.kind === 'note-moved') {
      // Den alten Pfad gibt es nicht mehr; was er trug, geht auf den neuen über.
      const oldKey = overviewKey(e.from)
      const old = oldKey ? byKey.get(oldKey) : undefined
      if (old) { created = created || old.reason === 'created'; byKey.delete(oldKey) }
    }
    const prev = byKey.get(key)
    byKey.set(key, { path: e.note, reason: created || prev?.reason === 'created' ? 'created' : 'edited', at: e.at })
  }
  for (const f of dated) {
    if (!inScope(f.at) || !isOverviewPath(f.path)) continue
    const key = overviewKey(f.path)
    if (!key || byKey.has(key)) continue
    byKey.set(key, { path: f.path, reason: 'note-date', at: f.at })
  }
  return [...byKey.values()].sort((a, b) => b.at - a.at || a.path.localeCompare(b.path))
}

/** Nach Tagen gruppieren und deckeln. `notes` kommt jüngste zuerst (`collectOverviewNotes`). */
export function groupOverview(notes: readonly VaultOverviewNote[], max = OVERVIEW_MAX_NOTES): VaultTimeOverview {
  const shown = notes.slice(0, max)
  const days: VaultOverviewDay[] = []
  for (const n of shown) {
    const day = dayStart(n.at)
    const last = days[days.length - 1]
    if (last && last.day === day) last.notes.push(n)
    else days.push({ day, notes: [n] })
  }
  return { days, total: notes.length, cut: notes.length - shown.length }
}

/** Anzeigename einer Notiz: Dateiname ohne Ordner und ohne `.md`. */
export function overviewNoteName(path: string): string {
  return (path.split('/').pop() ?? path).replace(/\.md$/i, '')
}
