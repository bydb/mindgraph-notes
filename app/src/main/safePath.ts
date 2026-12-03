/**
 * Kanonischer Pfad auch für noch nicht existierende Ziele (Codex F39): der tiefste vorhandene
 * Vorfahr wird per `realpath` aufgelöst (Symlinks nach außen fliegen so auf), die fehlenden
 * Segmente werden unverändert angehängt. Vorher galt nur EIN fehlendes Segment — ein zweistufig
 * fehlender Standard-Notizordner (`Bereich/Notizen`) ließ `ensure-dir` mit „Pfad nicht erreichbar“
 * scheitern, bevor das rekursive mkdir laufen konnte. Der Aufrufer prüft danach weiterhin, dass
 * das Ergebnis in einer freigegebenen Vault-Wurzel liegt.
 */
import * as fs from 'fs/promises'
import { realpathSync } from 'fs'
import * as path from 'path'

export async function canonicalizeAllowingMissing(resolved: string): Promise<string> {
  const missing: string[] = []
  // `..`/`.` werden wie vom Dateisystem aufgelöst; der Aufrufer prüft das Ergebnis gegen die
  // freigegebene Wurzel — ein `..` aus dem Vault heraus landet damit sichtbar außerhalb.
  let probe = path.resolve(resolved)
  for (;;) {
    try {
      const real = await fs.realpath(probe)
      return missing.length ? path.join(real, ...missing.reverse()) : real
    } catch {
      const parent = path.dirname(probe)
      if (parent === probe) throw new Error('Pfad nicht erreichbar')
      const segment = path.basename(probe)
      // `..` in fehlenden Segmenten darf den geprüften Vorfahren nicht wieder verlassen.
      if (segment === '..' || segment === '.') throw new Error('Pfad nicht erreichbar')
      missing.push(segment)
      probe = parent
    }
  }
}

/** Synchrone Variante von canonicalizeAllowingMissing (gleiche Regeln). */
export function canonicalizeAllowingMissingSync(resolved: string): string {
  const missing: string[] = []
  let probe = path.resolve(resolved)
  for (;;) {
    try {
      const real = realpathSync(probe)
      return missing.length ? path.join(real, ...missing.reverse()) : real
    } catch {
      const parent = path.dirname(probe)
      if (parent === probe) throw new Error('Pfad nicht erreichbar')
      const segment = path.basename(probe)
      if (segment === '..' || segment === '.') throw new Error('Pfad nicht erreichbar')
      missing.push(segment)
      probe = parent
    }
  }
}

function isOutside(base: string, target: string): boolean {
  const rel = path.relative(base, target)
  return rel.startsWith('..') || path.isAbsolute(rel)
}

/**
 * Hält einen Pfad in seiner Basis — lexisch UND nach Auflösen der Symlinks (Security-Audit
 * 03.12.2026). Vorher prüfte validatePath nur lexisch: Lag im Vault ein Ordner-Symlink nach
 * außen (geteilter, synchronisierter oder geklonter Vault), lasen, schrieben und löschten die
 * Handler, die ihr Ergebnis direkt an fs geben (read-files-batch, PDF-Begleitnotizen,
 * Bild-Einfügen, Importziele, Workflows, Plugin-vault.read), außerhalb des Vaults.
 * Gibt den lexischen Pfad zurück (unverändertes Verhalten für alle Aufrufer).
 */
export function resolveInsideBase(basePath: string, requestedPath: string): string {
  const resolved = path.resolve(basePath, requestedPath)
  if (isOutside(basePath, resolved)) {
    throw new Error('Path traversal detected')
  }
  const realBase = canonicalizeAllowingMissingSync(basePath)
  const realTarget = canonicalizeAllowingMissingSync(resolved)
  if (isOutside(realBase, realTarget)) {
    throw new Error('Pfad führt über einen Symlink aus dem Vault heraus')
  }
  return resolved
}
