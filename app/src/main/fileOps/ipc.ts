import type { FileStatsResult } from '../../shared/types'
import { dialog, ipcMain, type BrowserWindow } from 'electron'
import { constants as fsConstants } from 'fs'
import fs from 'fs/promises'
import { moveWithoutReplace } from './move'
import path from 'path'

interface Dependencies {
  trashFromVault: (p: string) => Promise<unknown>
  assertSafePath: (p: string, op: string) => Promise<string>
  getWindow: () => BrowserWindow | null
  t: (key: string, params?: Record<string, string | number>) => string
  noteMovedForDayLog: (source: string, target: string, dir: boolean) => void
  noteWriteForDayLog: (p: string, before: null, after: undefined, origin: 'renderer') => void
  withNoteWriteLock: <T>(key: string, job: () => Promise<T>) => Promise<T>
}

export function registerFileOpsIpc(deps: Dependencies): void {
  const { assertSafePath, getWindow, t, noteMovedForDayLog, noteWriteForDayLog, withNoteWriteLock } = deps

  ipcMain.handle('get-file-stats', async (_event, filePath: string): Promise<FileStatsResult> => {
    const safe = await assertSafePath(filePath, 'get-file-stats')
    try {
      const stats = await fs.stat(safe)
      return { exists: true, createdAt: stats.birthtime, modifiedAt: stats.mtime }
    } catch (error) {
      // Nach unlink ist das ein normales Ergebnis. Electron protokolliert jeden IPC-Fehler.
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { exists: false }
      throw error
    }
  })

  async function move(source: string, target: string, rename: boolean) {
    try {
      const op = rename ? 'rename-file' : 'move-file'
      const src = await assertSafePath(source, op + ' (source)')
      const dir = await assertSafePath(rename ? path.dirname(path.resolve(target)) : target, op + ' (target dir)')
      // realpath kann bei reiner Änderung der Schreibweise den alten Namen liefern.
      const dst = path.join(dir, path.basename(rename ? path.resolve(target) : src))
      await assertSafePath(dst, op + ' (target)')
      const mainWindow = getWindow()
      const result = await moveWithoutReplace(src, dst, mainWindow ? {
        trash: deps.trashFromVault,
        confirm: async () => {
          const { response } = await dialog.showMessageBox(mainWindow, {
            type: 'warning',
            title: t('dialog.fileExists.title'),
            message: t(rename ? 'dialog.fileExists.messageRename' : 'dialog.fileExists.messageMove', { name: path.basename(dst) }),
            detail: t('dialog.fileExists.detail'),
            buttons: [t('btn.cancel'), t('btn.overwrite')],
            defaultId: 0,
            cancelId: 0
          })
          return response === 1
        }
      } : undefined)
      if (!result.success) return result
      noteMovedForDayLog(src, dst, result.isDir)
      return { success: true, newPath: dst }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { success: false, error: 'exists' }
      console.error('Fehler beim Verschieben oder Umbenennen:', error)
      return { success: false, error: 'failed' }
    }
  }

  ipcMain.handle('rename-file', (_, source: string, target: string) => move(source, target, true))
  ipcMain.handle('move-file', (_, source: string, dir: string) => move(source, dir, false))

  // Datei duplizieren
  ipcMain.handle('duplicate-file', async (_event, filePath: string) => {
    try {
      const safeSource = await assertSafePath(filePath, 'duplicate-file (source)')
      const dir = path.dirname(safeSource)
      const ext = path.extname(safeSource)
      const baseName = path.basename(safeSource, ext)

      // Ersten freien Namen nehmen — exklusiv kopieren, damit nie eine vorhandene Datei ersetzt wird (Codex F31).
      let newPath = ''
      for (let counter = 1; ; counter++) {
        // Ziel muss ebenfalls in einem erlaubten Vault liegen (Defense-in-Depth); der kanonische
        // Pfad ist zugleich der Schlüssel der Notiz-Sperre (Codex F35).
        newPath = await assertSafePath(
          path.join(dir, counter === 1 ? `${baseName} Kopie${ext}` : `${baseName} Kopie ${counter}${ext}`),
          'duplicate-file (target)'
        )
        const target = newPath
        try {
          await withNoteWriteLock(target, () => fs.copyFile(safeSource, target, fsConstants.COPYFILE_EXCL))
          break
        } catch (error) {
          if ((error as NodeJS.ErrnoException)?.code !== 'EEXIST' || counter >= 1000) throw error
        }
      }
      noteWriteForDayLog(newPath, null, undefined, 'renderer')
      return { success: true, newPath }
    } catch (error) {
      console.error('Fehler beim Duplizieren:', error)
      return { success: false, error: 'failed' }
    }
  })
}
