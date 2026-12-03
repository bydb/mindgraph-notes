import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import * as fs from 'fs/promises'
import * as path from 'path'

// Dateien und Bilder von außen in den Vault übernehmen (Drag & Drop, Einfügen).
// Aus main/index.ts ausgelagert (index.ts wird bereichsweise zerlegt, siehe CLAUDE.md).
// Handler werden NUR in registerVaultImportIpc angemeldet, nie beim Import.
//
// Herkunft der Quelle (Security-Audit 03.12.2026): Vorher nahmen copy-file-to-vault und
// copy-image-to-attachments JEDEN Quellpfad an, den der Renderer schickte. Ein kompromittierter
// Renderer konnte so ~/.ssh/… oder die .mindgraph-Daten anderer Vaults in den Vault kopieren und
// danach mit read-file lesen — vorbei an approvedVaultRoots (real nachgestellt). Jetzt gibt es
// zwei getrennte Wege:
//  - copy-file-to-vault / copy-image-to-attachments (String-Pfad): Quelle MUSS in einem
//    freigegebenen Vault liegen (assertSafePath).
//  - copy-dropped-file-to-vault / copy-dropped-image-to-attachments: Quelle darf außerhalb liegen,
//    aber diese Kanäle erreicht nur der Preload — er löst den Pfad selbst per
//    webUtils.getPathForFile aus einem echten File-Objekt (OS-Drop). Ein vom Seitenskript
//    selbst gebautes File hat dort keinen Pfad. Der Main-World-Code hat keinen ipcRenderer.

export interface VaultImportIpcDeps {
  assertApprovedVault: (vaultPath: string, op: string) => void
  validatePath: (basePath: string, requestedPath: string) => string
  assertSafePath: (requestedPath: string, op: string) => Promise<string>
  isTrustedSender: (event: IpcMainInvokeEvent) => boolean
}

const SUPPORTED_IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg']

type SourceOrigin = 'vault' | 'dropped'

export function registerVaultImportIpc(deps: VaultImportIpcDeps): void {
  const { assertApprovedVault, validatePath, assertSafePath, isTrustedSender } = deps

  /** Quelle prüfen und kanonisch auflösen; nur reguläre Dateien. */
  async function resolveSource(sourcePath: string, origin: SourceOrigin, op: string): Promise<string> {
    if (typeof sourcePath !== 'string' || !sourcePath) throw new Error('Keine Quelldatei')
    const real = origin === 'vault'
      ? await assertSafePath(sourcePath, op)
      : await fs.realpath(sourcePath)
    const stat = await fs.stat(real)
    if (!stat.isFile()) throw new Error('Quelle ist keine Datei')
    return real
  }

  // Copy image into the configured images folder (default .attachments)
  async function copyImageToAttachments(origin: SourceOrigin, vaultPath: string, sourcePath: string, imagesFolder?: string) {
    const op = origin === 'vault' ? 'copy-image-to-attachments' : 'copy-dropped-image-to-attachments'
    try {
      assertApprovedVault(vaultPath, op)
      const ext = path.extname(sourcePath).toLowerCase()

      // Validate image format
      if (!SUPPORTED_IMAGE_EXTENSIONS.includes(ext)) {
        return { success: false, error: `Nicht unterstütztes Bildformat: ${ext}` }
      }
      const realSource = await resolveSource(sourcePath, origin, op)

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
      await fs.copyFile(realSource, targetPath)

      console.log('[Image] Copied:', realSource, '->', targetPath)

      return {
        success: true,
        fileName,
        relativePath: `${folderRel}/${fileName}`
      }
    } catch (error) {
      console.error('[Image] Copy error:', error)
      return { success: false, error: String(error) }
    }
  }

  // Copy a file into a vault-relative target directory. Renames on name collision.
  async function copyFileToVault(origin: SourceOrigin, vaultPath: string, sourcePath: string, targetRelDir: string) {
    const op = origin === 'vault' ? 'copy-file-to-vault' : 'copy-dropped-file-to-vault'
    try {
      assertApprovedVault(vaultPath, op)
      const realSource = await resolveSource(sourcePath, origin, op)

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
  }

  const rejected = { success: false, error: 'Nicht autorisierter Aufrufer' }

  // Quelle muss im Vault liegen (z. B. Bild aus dem Vault in eine Notiz ziehen)
  ipcMain.handle('copy-image-to-attachments', (event, vaultPath: string, sourcePath: string, imagesFolder?: string) =>
    isTrustedSender(event) ? copyImageToAttachments('vault', vaultPath, sourcePath, imagesFolder) : rejected)
  ipcMain.handle('copy-file-to-vault', (event, vaultPath: string, sourcePath: string, targetRelDir: string) =>
    isTrustedSender(event) ? copyFileToVault('vault', vaultPath, sourcePath, targetRelDir) : rejected)

  // Quelle von außen — nur über den Preload erreichbar (Pfad aus webUtils.getPathForFile)
  ipcMain.handle('copy-dropped-image-to-attachments', (event, vaultPath: string, sourcePath: string, imagesFolder?: string) =>
    isTrustedSender(event) ? copyImageToAttachments('dropped', vaultPath, sourcePath, imagesFolder) : rejected)
  ipcMain.handle('copy-dropped-file-to-vault', (event, vaultPath: string, sourcePath: string, targetRelDir: string) =>
    isTrustedSender(event) ? copyFileToVault('dropped', vaultPath, sourcePath, targetRelDir) : rejected)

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
        // Nur echte Bildendungen — vorher landete z. B. data:image/plist als .plist im Vault.
        if (!SUPPORTED_IMAGE_EXTENSIONS.includes(ext)) {
          return { success: false, error: `Nicht unterstütztes Bildformat: ${ext}` }
        }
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
