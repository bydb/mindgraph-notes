import fs from 'fs/promises'
import path from 'path'
import { moveIntoVaultTrash } from '../fileTrash'

/**
 * Moves a file to .sync-trash/ instead of deleting it permanently.
 * Preserves the directory structure inside the trash folder.
 *
 * Eine Implementierung für beide Löschwege: Server-Löschungen (hier) und
 * eigene Löschungen im Dateibaum (`trashPath` in ../fileTrash.ts) landen im
 * selben Papierkorb mit derselben Kollisionsregel.
 */
export async function moveToSyncTrash(vaultPath: string, relativePath: string): Promise<void> {
  await moveIntoVaultTrash(vaultPath, relativePath)
}

/** Legt das Betriebssystem ungefragt an; ein Ordner nur damit gilt als leer. Sie gehen mit in den Papierkorb. */
const SYSTEM_FILES = new Set(['.DS_Store', 'Thumbs.db'])

/**
 * Entfernt Ordner, die durch das Wegräumen von `trashedPaths` leer geworden sind, von innen
 * nach außen. Nur Ordner auf dem Weg zu diesen Dateien: ein leerer Ordner, den der Nutzer
 * anderswo angelegt hat, bleibt stehen. Gelöscht wird mit `rmdir`, das bei jedem übrigen
 * Inhalt scheitert, auch wenn er erst nach der Prüfung dazukam (etwa eine Word-Datei, die
 * der Sync nicht überträgt).
 *
 * @returns die entfernten Ordner, relativ zum Vault.
 */
export async function removeEmptiedFolders(vaultPath: string, trashedPaths: string[]): Promise<string[]> {
  const folders = new Set<string>()
  for (const filePath of trashedPaths) {
    const segments = filePath.split('/').slice(0, -1)
    // Punkt-Ordner im Vault-Stamm (.mindgraph, .attachments) gehören der App.
    if (segments.length === 0 || segments[0].startsWith('.')) continue
    for (let depth = segments.length; depth > 0; depth--) folders.add(segments.slice(0, depth).join('/'))
  }

  if (folders.size === 0) return []
  const realVault = await fs.realpath(vaultPath)
  const removed: string[] = []
  const deepestFirst = [...folders].sort((a, b) => b.split('/').length - a.split('/').length)
  for (const folder of deepestFirst) {
    const abs = path.join(vaultPath, folder)
    try {
      // Kein Verweis nach außen und kein zwischenzeitlich ausgetauschter Ordner.
      if (await fs.realpath(abs) !== path.join(realVault, folder)) continue
      const entries = await fs.readdir(abs)
      if (entries.some(name => !SYSTEM_FILES.has(name))) continue
      for (const name of entries) await moveToSyncTrash(vaultPath, `${folder}/${name}`)
      await fs.rmdir(abs)
      removed.push(folder)
    } catch {
      // Schon weg, gesperrt oder inzwischen wieder gefüllt: stehen lassen.
    }
  }
  return removed
}
