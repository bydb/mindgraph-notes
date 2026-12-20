import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import path from 'path'
import fs from 'fs/promises'
import os from 'os'
import type { BrowserWindow } from 'electron'
import { registerFileOpsIpc } from './ipc'

const { handle, showMessageBox } = vi.hoisted(() => ({ handle: vi.fn(), showMessageBox: vi.fn() }))
vi.mock('electron', () => ({ ipcMain: { handle }, dialog: { showMessageBox } }))

let dir: string, src: string, dst: string
const safe = vi.fn(async (p: string) => fs.realpath(p).catch(() => p))
const call = (name: string, ...args: string[]) => handle.mock.calls.find(c => c[0] === name)![1](null, ...args)
beforeEach(async () => {
  vi.clearAllMocks()
  dir = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'ipc-move-')))
  src = path.join(dir, 'a.md')
  dst = path.join(dir, 'A.md')
  await fs.writeFile(src, 'A')
  registerFileOpsIpc({
    getWindow: () => ({} as BrowserWindow), t: key => key, assertSafePath: safe,
    trashFromVault: vi.fn(), noteMovedForDayLog: vi.fn(), noteWriteForDayLog: vi.fn(),
    withNoteWriteLock: (_, job) => job()
  })
})
afterEach(async () => {
  vi.restoreAllMocks()
  await fs.rm(dir, { recursive: true, force: true })
})

it('behält beim Umbenennen die gewünschte Schreibweise trotz realpath', async () => {
  expect(await call('rename-file', src, dst)).toEqual({ success: true, newPath: dst })
  expect(safe).toHaveBeenCalledWith(dst, 'rename-file (target)')
  expect(showMessageBox).not.toHaveBeenCalled()
})

it('dupliziert und verschiebt in ein geprüftes Verzeichnis', async () => {
  const copy = path.join(dir, 'a Kopie.md')
  expect(await call('duplicate-file', src)).toEqual({ success: true, newPath: copy })
  const folder = path.join(dir, 'Ziel')
  await fs.mkdir(folder)
  const target = path.join(folder, 'a.md')
  expect(await call('move-file', src, folder)).toEqual({ success: true, newPath: target })
  expect(safe).toHaveBeenCalledWith(target, 'move-file (target)')
})

it('unterscheidet Kollision, Abbruch und Fehler', async () => {
  const folder = path.join(dir, 'Ziel')
  await fs.mkdir(folder)
  expect(await call('rename-file', src, folder)).toEqual({ success: false, error: 'exists' })
  const other = path.join(folder, 'a.md')
  await fs.writeFile(other, 'B')
  showMessageBox.mockResolvedValueOnce({ response: 0 })
  expect(await call('move-file', src, folder)).toEqual({ success: false, error: 'cancelled' })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  safe.mockRejectedValueOnce(new Error('gesperrt'))
  expect(await call('move-file', src, folder)).toEqual({ success: false, error: 'failed' })
})

it('liefert Zeitstempel und meldet ENOENT als reguläres IPC-Ergebnis', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const stats = await fs.stat(src)
  await expect(call('get-file-stats', src)).resolves.toEqual({
    exists: true, createdAt: stats.birthtime, modifiedAt: stats.mtime
  })
  await fs.unlink(src)
  await expect(call('get-file-stats', src)).resolves.toEqual({ exists: false })
  expect(safe).toHaveBeenCalledWith(src, 'get-file-stats')
  expect(log).not.toHaveBeenCalled()
})

it('behandelt Pfadsperren und Lesefehler nicht als fehlende Datei', async () => {
  safe.mockRejectedValueOnce(new Error('gesperrt'))
  await expect(call('get-file-stats', src)).rejects.toThrow('gesperrt')
  vi.spyOn(fs, 'stat').mockRejectedValueOnce({ code: 'EACCES' })
  await expect(call('get-file-stats', src)).rejects.toMatchObject({ code: 'EACCES' })
})
