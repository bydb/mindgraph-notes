import { dialog, ipcMain, type BrowserWindow } from 'electron'
import { constants as fsConstants } from 'fs'
import fs from 'fs/promises'
import path from 'path'

interface Dependencies {
  assertSafePath: (p: string, op: string) => Promise<string>
  getWindow: () => BrowserWindow | null
  t: (key: string, params?: Record<string, string | number>) => string
  noteMovedForDayLog: (source: string, target: string, dir: boolean) => void
  noteWriteForDayLog: (p: string, before: null, after: undefined, origin: 'renderer') => void
  withNoteWriteLock: <T>(key: string, job: () => Promise<T>) => Promise<T>
}

export function registerFileOpsIpc(deps: Dependencies): void {
  const { assertSafePath, getWindow, t, noteMovedForDayLog, noteWriteForDayLog, withNoteWriteLock } = deps

  // Datei-Statistiken abrufen
  ipcMain.handle('get-file-stats', async (_event, filePath: string) => {
    try {
      const safe = await assertSafePath(filePath, 'get-file-stats')
      const stats = await fs.stat(safe)
      return {
        createdAt: stats.birthtime,
        modifiedAt: stats.mtime
      }
    } catch (error) {
      console.error('Fehler beim Abrufen der Datei-Statistiken:', error)
      throw error
    }
  })

  // Datei/Ordner umbenennen
  ipcMain.handle('rename-file', async (_event, oldPath: string, newPath: string) => {
    try {
      const safeOld = await assertSafePath(oldPath, 'rename-file (source)')
      const safeNew = await assertSafePath(newPath, 'rename-file (target)')

      // Prüfen ob Ziel bereits existiert
      try {
        await fs.access(safeNew)
        // Datei existiert bereits
        const mainWindow = getWindow()
        if (!mainWindow) return { success: false, error: 'exists' }

        const { response } = await dialog.showMessageBox(mainWindow, {
          type: 'warning',
          title: t('dialog.fileExists.title'),
          message: t('dialog.fileExists.messageRename', { name: path.basename(safeNew) }),
          detail: t('dialog.fileExists.detail'),
          buttons: [t('btn.cancel'), t('btn.overwrite')],
          defaultId: 0,
          cancelId: 0
        })

        if (response === 0) return { success: false, error: 'cancelled' }
      } catch {
        // Datei existiert nicht - gut
      }

      await fs.rename(safeOld, safeNew)
      const renamedDir = await fs.stat(safeNew).then(st => st.isDirectory()).catch(() => false)
      noteMovedForDayLog(safeOld, safeNew, renamedDir)
      return { success: true, newPath: safeNew }
    } catch (error) {
      console.error('Fehler beim Umbenennen:', error)
      return { success: false, error: 'failed' }
    }
  })

  // Datei/Ordner verschieben
  ipcMain.handle('move-file', async (_event, sourcePath: string, targetDir: string) => {
    try {
      const safeSource = await assertSafePath(sourcePath, 'move-file (source)')
      const safeTargetDir = await assertSafePath(targetDir, 'move-file (target dir)')
      const fileName = path.basename(safeSource)
      const targetPath = path.join(safeTargetDir, fileName)
      // Auch der Ziel-Pfad inkl. Dateiname muss in einem erlaubten Vault liegen
      await assertSafePath(targetPath, 'move-file (target)')

      // Prüfen ob Ziel bereits existiert
      try {
        await fs.access(targetPath)
        const mainWindow = getWindow()
        if (!mainWindow) return { success: false, error: 'exists' }

        const { response } = await dialog.showMessageBox(mainWindow, {
          type: 'warning',
          title: t('dialog.fileExists.title'),
          message: t('dialog.fileExists.messageMove', { name: fileName }),
          detail: t('dialog.fileExists.detail'),
          buttons: [t('btn.cancel'), t('btn.overwrite')],
          defaultId: 0,
          cancelId: 0
        })

        if (response === 0) return { success: false, error: 'cancelled' }
      } catch {
        // Datei existiert nicht - gut
      }

      await fs.rename(safeSource, targetPath)
      const movedDir = await fs.stat(targetPath).then(st => st.isDirectory()).catch(() => false)
      noteMovedForDayLog(safeSource, targetPath, movedDir)
      return { success: true, newPath: targetPath }
    } catch (error) {
      console.error('Fehler beim Verschieben:', error)
      return { success: false, error: 'failed' }
    }
  })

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
