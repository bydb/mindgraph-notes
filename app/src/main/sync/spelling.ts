import fs from 'fs/promises'
import path from 'path'

/**
 * Pfade, die sich nur in der Schreibweise unterscheiden (`a.md`/`A.md`, NFC/NFD).
 *
 * Für den Sync sind das zwei Schlüssel, auf macOS und Windows meist EINE Datei. Ohne diese
 * Prüfung lud der Empfänger `A.md` herunter, schob danach `a.md` in den Papierkorb (dieselbe
 * Datei) und löschte `A.md` im nächsten Lauf auf dem Server (Codex F08, 22.12.2026).
 */
export const foldPath = (p: string): string => p.normalize('NFC').toLowerCase()

export async function existsOnDisk(vaultPath: string, relativePath: string): Promise<boolean> {
  return fs.lstat(path.join(vaultPath, relativePath)).then(() => true, () => false)
}

/** Bezeichnen beide Schreibweisen auf diesem Dateisystem dieselbe Datei? */
export async function isSameFile(vaultPath: string, a: string, b: string): Promise<boolean> {
  if (foldPath(a) !== foldPath(b)) return false
  try {
    const [x, y] = await Promise.all([a, b].map(p => fs.lstat(path.join(vaultPath, p), { bigint: true })))
    return x.ino !== 0n && x.ino === y.ino && x.dev === y.dev
  } catch {
    return false
  }
}

/** Übernimmt die neue Schreibweise, Ordner für Ordner. Wirft, wenn das Dateisystem sie nicht annimmt. */
export async function adoptSpelling(vaultPath: string, from: string, to: string): Promise<void> {
  const source = from.split('/')
  const target = to.split('/')
  if (source.length !== target.length) throw new Error('Not a pure spelling change')
  for (let i = 0; i < target.length; i++) {
    if (source[i] === target[i]) continue
    const parent = path.join(vaultPath, ...target.slice(0, i))
    if ((await fs.readdir(parent)).includes(target[i])) continue
    await fs.rename(path.join(parent, source[i]), path.join(parent, target[i]))
    if (!(await fs.readdir(parent)).includes(target[i])) {
      throw new Error('The file system does not keep this spelling')
    }
  }
}
