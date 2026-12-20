import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import fs from 'fs/promises'
import path from 'path'
import os from 'os'
import { moveWithoutReplace } from './move'
import { trashPath } from '../fileTrash'

let dir: string, a: string, b: string
beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'move-'))
  a = path.join(dir, 'a')
  b = path.join(dir, 'b')
  await fs.writeFile(a, 'neu')
})
afterEach(async () => {
  vi.restoreAllMocks()
  await fs.rm(dir, { recursive: true })
})

it('erhält ein vorhandenes Ziel', async () => {
  await fs.writeFile(b, 'alt')
  await expect(moveWithoutReplace(a, b)).rejects.toMatchObject({ code: 'EEXIST' })
  expect(await fs.readFile(b, 'utf8')).toBe('alt')
})

it('verliert das Rennen gegen eine neue Datei ohne sie zu ersetzen', async () => {
  const link = fs.link
  vi.spyOn(fs, 'link').mockImplementationOnce(async (src, dst) => {
    await fs.writeFile(b, 'fremd')
    return link(src, dst)
  })
  await expect(moveWithoutReplace(a, b)).rejects.toMatchObject({ code: 'EEXIST' })
  expect(await fs.readFile(b, 'utf8')).toBe('fremd')
})

it('kopiert exklusiv bei Volumewechsel', async () => {
  vi.spyOn(fs, 'link').mockRejectedValueOnce({ code: 'EXDEV' })
  await moveWithoutReplace(a, b)
  expect(await fs.readdir(dir)).toEqual(['b'])
  expect(await fs.readFile(b, 'utf8')).toBe('neu')
})

it('nimmt die Kopie bei fehlgeschlagenem unlink zurück', async () => {
  vi.spyOn(fs, 'link').mockRejectedValueOnce({ code: 'EPERM' })
  vi.spyOn(fs, 'unlink').mockRejectedValueOnce(new Error('gesperrt'))
  await expect(moveWithoutReplace(a, b)).rejects.toThrow('gesperrt')
  expect(await fs.readdir(dir)).toEqual(['a'])
})

it('ändert nur die Schreibweise', async () => {
  await moveWithoutReplace(a, path.join(dir, 'A'))
  expect(await fs.readdir(dir)).toEqual(['A'])
})

it('ersetzt keine leeren Ordner', async () => {
  await fs.mkdir(b)
  const c = path.join(dir, 'c')
  await fs.mkdir(c)
  await expect(moveWithoutReplace(c, b)).rejects.toMatchObject({ code: 'EEXIST' })
})

it('bewahrt das bestätigte Ziel im Vault-Papierkorb auf', async () => {
  await fs.writeFile(b, 'alt')
  const trashItem = async () => { throw new Error('nicht verfügbar') }
  await moveWithoutReplace(a, b, {
    confirm: async () => true,
    trash: absPath => trashPath({ absPath, vaultRoot: dir, trashItem })
  })
  expect(await fs.readFile(path.join(dir, '.sync-trash/b'), 'utf8')).toBe('alt')
  expect(await fs.readFile(b, 'utf8')).toBe('neu')
})

it('bricht ohne Papierkorb ab', async () => {
  await fs.writeFile(b, 'alt')
  await expect(moveWithoutReplace(a, b, {
    confirm: async () => true,
    trash: async () => { throw new Error('voll') }
  })).rejects.toThrow('voll')
  expect(await fs.readFile(b, 'utf8')).toBe('alt')
})

it('erkennt einen Zieltausch während der Rückfrage', async () => {
  await fs.writeFile(b, 'alt')
  const trash = vi.fn()
  await expect(moveWithoutReplace(a, b, {
    confirm: async () => {
      await fs.rename(b, b + '.bak')
      await fs.writeFile(b, 'fremd')
      return true
    }, trash
  })).rejects.toMatchObject({ code: 'EEXIST' })
  expect(trash).not.toHaveBeenCalled()
})

it('meldet den Teilfehler nach erfolgreichem Papierkorb', async () => {
  await fs.writeFile(b, 'alt')
  vi.spyOn(fs, 'link').mockRejectedValueOnce({ code: 'EIO' })
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(await moveWithoutReplace(a, b, {
    confirm: async () => true, trash: p => fs.rename(p, b + '.trash')
  })).toEqual({ success: false, error: 'failed', targetTrashed: true })
  expect(log).toHaveBeenCalled()
  expect(await fs.readFile(a, 'utf8')).toBe('neu')
})

it.each(['voll', 'ersetzt', 'Quelle geändert'])('schützt bei Kopierfehlern vor Verlust (%s)', async mode => {
  vi.spyOn(fs, 'link').mockRejectedValueOnce({ code: 'EXDEV' })
  const open = fs.open
  vi.spyOn(fs, 'open').mockImplementation(async (...args) => {
    const file = await open(...args)
    if (args[1] === 'wx') {
      const write = file.writeFile.bind(file)
      vi.spyOn(file, 'writeFile').mockImplementationOnce(async data => {
        await write(data)
        if (mode === 'Quelle geändert') {
          await fs.appendFile(a, ' geändert')
          return
        }
        if (mode === 'ersetzt') {
          await fs.rename(b, b + '.rest')
          await fs.writeFile(b, 'fremd')
        }
        throw Object.assign(new Error('voll'), { code: 'ENOSPC' })
      })
    }
    return file
  })
  await expect(moveWithoutReplace(a, b)).rejects.toThrow()
  expect(await fs.readFile(a, 'utf8')).toBe(mode === 'Quelle geändert' ? 'neu geändert' : 'neu')
  if (mode === 'ersetzt') expect(await fs.readFile(b, 'utf8')).toBe('fremd')
  else expect(await fs.readdir(dir)).toEqual(['a'])
})

it('erhält bei der Kopie Zeit und Inhalt über mehrere Blöcke', async () => {
  const data = Buffer.alloc(800000, 42)
  await fs.writeFile(a, data)
  await fs.utimes(a, 1000000000, 1000000000)
  vi.spyOn(fs, 'link').mockRejectedValueOnce({ code: 'EXDEV' })
  await moveWithoutReplace(a, b)
  expect((await fs.stat(b)).mtimeMs).toBe(1000000000000)
  expect((await fs.readFile(b)).equals(data)).toBe(true)
})

it('benennt einen Ordner mit NFD-Umlaut in NFC und Großschreibung um', async () => {
  const src = path.join(dir, 'ä'.normalize('NFD'))
  await fs.mkdir(src)
  await moveWithoutReplace(src, path.join(dir, 'Ä'))
  expect((await fs.readdir(dir)).map(n => n.normalize())).toContain('Ä')
})

it('protokolliert den Zwischenpfad ohne den ersten Fehler zu verlieren', async () => {
  const dst = path.join(dir, 'A')
  // Auch auf einem case-sensitiven Testvolume denselben Eintrag simulieren.
  const stat = await fs.lstat(a, { bigint: true })
  vi.spyOn(fs, 'lstat').mockResolvedValueOnce(stat).mockResolvedValueOnce(stat)
  const link = fs.link
  vi.spyOn(fs, 'link').mockImplementationOnce(link)
    .mockRejectedValueOnce(new Error('erster Fehler')).mockRejectedValueOnce(new Error('Rückweg'))
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  await expect(moveWithoutReplace(a, dst)).rejects.toThrow('erster Fehler')
  expect(log).toHaveBeenCalledWith(expect.any(String), expect.stringContaining('.move-'), expect.any(Error))
})

it('behält eine vollständige Kopie trotz nicht unterstützter Zeitstempel', async () => {
  vi.spyOn(fs, 'link').mockRejectedValueOnce({ code: 'EXDEV' })
  const open = fs.open
  vi.spyOn(fs, 'open').mockImplementation(async (...args) => {
    const file = await open(...args)
    if (args[1] === 'wx') vi.spyOn(file, 'utimes').mockRejectedValueOnce({ code: 'ENOSYS' })
    return file
  })
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  expect((await moveWithoutReplace(a, b)).success).toBe(true)
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('Zeitstempel'), b, { code: 'ENOSYS' })
  expect(await fs.readdir(dir)).toEqual(['b'])
  expect(await fs.readFile(b, 'utf8')).toBe('neu')
})
