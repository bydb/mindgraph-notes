/**
 * Pfadprüfung für die Übersicht eines Zeitraums (agy F37, F40). Die Pfade stammen aus dem
 * Tagesprotokoll und dem Index, also nicht aus einer Nutzerauswahl. Gelesen wird nur, was nach
 * Auflösen aller Symlinks eine Markdown-Notiz im Vault ist und in keinem versteckten Ordner liegt —
 * ein Symlink `Notiz.md → .mindgraph/vault-settings.json` oder nach außen fällt heraus.
 * Vollständig asynchron: die Übersicht prüft hunderte Pfade, synchrone Aufrufe hielten den
 * Hauptprozess an.
 */

import * as fs from 'fs/promises'
import * as path from 'path'
import { isOverviewPath } from '../../shared/rag/timeOverview'

/** Größere Dateien liest die Zusammenfassung nicht — sie bräuchte ohnehin nur den Anfang. */
export const OVERVIEW_MAX_FILE_BYTES = 2 * 1024 * 1024

/**
 * Absoluter, aufgelöster Pfad der Notiz oder `null`. `vaultReal` ist der per `realpath`
 * aufgelöste Vault (einmal je Lauf ermitteln).
 */
export async function resolveOverviewNote(vaultReal: string, relPath: string): Promise<string | null> {
  if (typeof relPath !== 'string' || !isOverviewPath(relPath)) return null
  const lexical = path.resolve(vaultReal, relPath)
  const inside = (p: string): string | null => {
    const rel = path.relative(vaultReal, p)
    return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel : null
  }
  if (!inside(lexical)) return null
  try {
    const real = await fs.realpath(lexical)
    const rel = inside(real)
    // Dieselben Regeln noch einmal auf dem ZIEL: Endung, kein verstecktes Segment.
    if (!rel || !isOverviewPath(rel.split(path.sep).join('/'))) return null
    const st = await fs.stat(real)
    if (!st.isFile() || st.size > OVERVIEW_MAX_FILE_BYTES) return null
    return real
  } catch {
    return null
  }
}
