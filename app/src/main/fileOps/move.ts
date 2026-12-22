import fs from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'
import type { BigIntStats } from 'fs'

async function lookup(p: string): Promise<BigIntStats | undefined> {
  try {
    return await fs.lstat(p, { bigint: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}

function occupied(): never {
  throw Object.assign(new Error('Ziel belegt'), { code: 'EEXIST' })
}

function same(a: BigIntStats, b?: BigIntStats): boolean {
  return !!b && a.ino !== 0n && a.dev === b.dev && a.ino === b.ino
}

function unchanged(a: BigIntStats, b?: BigIntStats): boolean {
  return !!b && same(a, b) && a.size === b.size && a.mtimeNs === b.mtimeNs
}

async function cleanup(dst: string, created: BigIntStats) {
  try {
    if (same(created, await lookup(dst))) await fs.unlink(dst)
  } catch (error) {
    console.error('[Dateien] Teilkopie nicht entfernt:', dst, error)
  }
}

// Exklusiv öffnen wie COPYFILE_EXCL. Nur so kennen wir auch bei ENOSPC
// während der Übertragung die Identität des selbst angelegten Ziels.
async function copyExclusive(src: string, dst: string, source: BigIntStats) {
  const input = await fs.open(src, 'r')
  let created: BigIntStats | undefined
  try {
    try {
      if (!unchanged(source, await input.stat({ bigint: true }))) throw new Error('Quelle geändert')
      const output = await fs.open(dst, 'wx', Number(source.mode & 0o777n))
      try {
        created = await output.stat({ bigint: true })
        const buffer = Buffer.alloc(256 * 1024)
        for (;;) {
          const { bytesRead } = await input.read(buffer)
          if (!bytesRead) break
          await output.writeFile(buffer.subarray(0, bytesRead))
        }
        try {
          await output.utimes(Number(source.atimeNs) / 1e9, Number(source.mtimeNs) / 1e9)
        } catch (error) {
          console.warn('[Dateien] Zeitstempel konnten nicht übernommen werden:', dst, error)
        }
      } finally {
        await output.close()
      }
    } finally {
      await input.close()
    }
    return created
  } catch (error) {
    if (created) await cleanup(dst, created)
    throw error
  }
}

async function transfer(src: string, dst: string, source: BigIntStats): Promise<void> {
  if (source.isDirectory()) {
    // Node bietet kein RENAME_NOREPLACE. Ein nach lstat angelegter leerer
    // Ordner kann unter POSIX im verbleibenden Zeitfenster ersetzt werden.
    if (await lookup(dst)) occupied()
    return fs.rename(src, dst)
  }
  if (!source.isFile()) throw new Error('Keine reguläre Datei')
  let created = source
  try {
    await fs.link(src, dst)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (!code || !['EXDEV', 'EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS'].includes(code)) throw error
    created = await copyExclusive(src, dst, source)
  }
  try {
    const target = await lookup(dst)
    if (!same(created, target) || target?.size !== source.size ||
        !unchanged(source, await lookup(src))) throw new Error('Quelle oder Ziel geändert')
    // Windows kann hier EBUSY/EPERM melden. Kein ungeprüfter Retry nach
    // Ablauf der Identitätsprüfung, solange die Plattformtests fehlen.
    await fs.unlink(src)
  } catch (error) {
    await cleanup(dst, created)
    throw error
  }
}

interface Overwrite {
  confirm: () => Promise<boolean>
  trash: (p: string) => Promise<unknown>
}

export async function moveWithoutReplace(src: string, dst: string, overwrite?: Overwrite) {
  const source = await fs.lstat(src, { bigint: true })
  if (source.isFile() && source.ino === 0n) throw new Error('Quelle nicht eindeutig identifizierbar')
  const target = await lookup(dst)
  if (target) {
    if (same(source, target)) {
      // Zwei echte Hardlinks mit unterschiedlicher Schreibweise getrennt lassen.
      if (src === dst || path.dirname(src) !== path.dirname(dst) ||
          src.normalize('NFC').toLowerCase() !== dst.normalize('NFC').toLowerCase() ||
          (await fs.readdir(path.dirname(src))).some(name => name.normalize('NFC') === path.basename(dst).normalize('NFC'))) occupied()
      const tmp = path.join(path.dirname(src), '.move-' + randomUUID())
      await transfer(src, tmp, source)
      try {
        const staged = await fs.lstat(tmp, { bigint: true })
        await transfer(tmp, dst, staged)
      } catch (error) {
        try {
          await transfer(tmp, src, await fs.lstat(tmp, { bigint: true }))
        } catch (rollback) {
          console.error('[Dateien] Rückverschieben fehlgeschlagen. Zwischenpfad prüfen:', tmp, rollback)
        }
        throw error
      }
      return { success: true, isDir: source.isDirectory() } as const
    }
    if (!overwrite || !source.isFile() || !target.isFile()) occupied()
    if (!await overwrite.confirm()) return { success: false, error: 'cancelled' } as const
    if (!unchanged(target, await lookup(dst)) || !unchanged(source, await lookup(src))) occupied()
    await overwrite.trash(dst)
  }
  try {
    await transfer(src, dst, source)
  } catch (error) {
    if (!target) throw error
    console.error('[Dateien] Altes Ziel im Papierkorb, Verschieben fehlgeschlagen:', dst, error)
    return { success: false, error: 'failed', targetTrashed: true } as const
  }
  return { success: true, isDir: source.isDirectory() } as const
}
