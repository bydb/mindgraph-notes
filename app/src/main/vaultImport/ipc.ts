import { ipcMain } from 'electron'
import * as fs from 'fs/promises'
import * as path from 'path'

// Dateien und Bilder von außen in den Vault übernehmen (Drag & Drop, Einfügen).
// Aus main/index.ts ausgelagert (index.ts wird bereichsweise zerlegt, siehe CLAUDE.md).
// Handler werden NUR in registerVaultImportIpc angemeldet, nie beim Import.

export interface VaultImportIpcDeps {
  assertApprovedVault: (vaultPath: string, op: string) => void
  validatePath: (basePath: string, requestedPath: string) => string
}

const SUPPORTED_IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg']

export function registerVaultImportIpc(deps: VaultImportIpcDeps): void {
  const { assertApprovedVault, validatePath } = deps

  // Copy image from external source into the configured images folder (default .attachments)
  ipcMain.handle('copy-image-to-attachments', async (_event, vaultPath: string, sourcePath: string, imagesFolder?: string) => {
    try {
      assertApprovedVault(vaultPath, 'copy-image-to-attachments')
      const ext = path.extname(sourcePath).toLowerCase()

      // Validate image format
      if (!SUPPORTED_IMAGE_EXTENSIONS.includes(ext)) {
        return { success: false, error: `Nicht unterstütztes Bildformat: ${ext}` }
      }

      // Resolve target folder (caller-supplied or default).
      // validatePath stellt sicher, dass nichts aus dem Vault ausbricht.
      const folderRel = (imagesFolder && imagesFolder.trim()) || '.attachments'
      const attachmentsDir = validatePath(vaultPath, folderRel)
      await fs.mkdir(attachmentsDir, { recursive: true })

      // Generate unique filename with timestamp
      const baseName = path.basename(sourcePath, ext)
      const timestamp = Date.now()
      const fileName = `${baseName}-${timestamp}${ext}`
      const targetPath = validatePath(attachmentsDir, fileName)

      // Copy the file
      await fs.copyFile(sourcePath, targetPath)

      console.log('[Image] Copied:', sourcePath, '->', targetPath)

      return {
        success: true,
        fileName,
        relativePath: `${folderRel}/${fileName}`
      }
    } catch (error) {
      console.error('[Image] Copy error:', error)
      return { success: false, error: String(error) }
    }
  })

  // Copy a file from outside the vault into a vault-relative target directory.
  // Used by FileTree drag&drop from Finder/Desktop. Renames on name collision.
  ipcMain.handle('copy-file-to-vault', async (_event, vaultPath: string, sourcePath: string, targetRelDir: string) => {
    try {
      assertApprovedVault(vaultPath, 'copy-file-to-vault')
      // Source darf alles im FS sein (Drop von außen ist legitim), aber wir resolven Symlinks via realpath.
      const realSource = await fs.realpath(sourcePath)

      const dirRel = (targetRelDir && targetRelDir.trim()) || ''
      const targetDir = dirRel ? validatePath(vaultPath, dirRel) : vaultPath
      await fs.mkdir(targetDir, { recursive: true })

      const origName = path.basename(realSource)
      // Generate a non-clashing filename. Prefer original name; suffix `-N` on collision.
      let fileName = origName
      let i = 1
      while (true) {
        try {
          await fs.access(validatePath(targetDir, fileName))
          const ext = path.extname(origName)
          const base = path.basename(origName, ext)
          fileName = `${base}-${i}${ext}`
          i++
        } catch {
          break
        }
      }
      const targetPath = validatePath(targetDir, fileName)
      await fs.copyFile(realSource, targetPath)

      console.log('[CopyFileToVault] Copied:', realSource, '->', targetPath)
      const relPath = dirRel ? `${dirRel}/${fileName}` : fileName
      return { success: true, fileName, relativePath: relPath }
    } catch (error) {
      console.error('[CopyFileToVault] Error:', error)
      return { success: false, error: String(error) }
    }
  })

  // Write image from Base64 data (for clipboard paste)
  ipcMain.handle('write-image-from-base64', async (_event, vaultPath: string, base64Data: string, suggestedName: string, imagesFolder?: string) => {
    try {
      assertApprovedVault(vaultPath, 'write-image-from-base64')
      // Parse base64 data URL if present
      let buffer: Buffer
      let ext = '.png'

      if (base64Data.startsWith('data:')) {
        const match = base64Data.match(/^data:image\/(\w+);base64,(.+)$/)
        if (!match) {
          return { success: false, error: 'Ungültiges Base64-Bildformat' }
        }
        const mimeExt = match[1].toLowerCase()
        ext = mimeExt === 'jpeg' ? '.jpg' : `.${mimeExt}`
        buffer = Buffer.from(match[2], 'base64')
      } else {
        buffer = Buffer.from(base64Data, 'base64')
      }

      const folderRel = (imagesFolder && imagesFolder.trim()) || '.attachments'
      const attachmentsDir = validatePath(vaultPath, folderRel)
      await fs.mkdir(attachmentsDir, { recursive: true })

      // Generate unique filename
      const timestamp = Date.now()
      const baseName = suggestedName.replace(/\.[^.]+$/, '') || 'screenshot'
      const fileName = `${baseName}-${timestamp}${ext}`
      const targetPath = validatePath(attachmentsDir, fileName)

      // Write the file
      await fs.writeFile(targetPath, buffer)

      console.log('[Image] Written from Base64:', targetPath)

      return {
        success: true,
        fileName,
        relativePath: `${folderRel}/${fileName}`
      }
    } catch (error) {
      console.error('[Image] Write Base64 error:', error)
      return { success: false, error: String(error) }
    }
  })
}
