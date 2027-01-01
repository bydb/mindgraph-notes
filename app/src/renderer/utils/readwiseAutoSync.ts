import { useUIStore } from '../stores/uiStore'
import { useNotesStore, createNoteFromFile } from '../stores/notesStore'

/** Ein Lauf des automatischen Readwise-Abgleichs. `stillValid` wird vor dem Start und nach jedem Warten
 *  geprüft: Nach einem Vault-Wechsel landeten sonst Dateibaum und Notizen des alten Vaults im neuen
 *  (01.01.2027). Die Dateien liegen dann schon im richtigen Ordner und erscheinen beim nächsten Öffnen. */
export async function runReadwiseAutoSync(vaultPath: string, stillValid: () => boolean): Promise<void> {
  const settings = useUIStore.getState().readwise
  if (!settings.enabled || !settings.autoSync || !settings.apiKey || !stillValid()) return

  console.log('[Readwise] Auto-sync triggered')
  try {
    const result = await window.electronAPI.readwiseSync(
      settings.apiKey,
      settings.syncFolder,
      vaultPath,
      settings.lastSyncedAt || undefined,
      settings.syncCategories
    )
    // Ohne den Zeitstempel holt der nächste Lauf dasselbe noch einmal — doppelt geprüft statt übersprungen.
    if (!result.success || !result.stats || !stillValid()) return
    useUIStore.getState().setReadwise({ lastSyncedAt: new Date().toISOString() })
    console.log(`[Readwise] Auto-sync complete: ${result.stats.new} new, ${result.stats.updated} updated`)
    if ((result.stats.new === 0 && result.stats.updated === 0) || !result.syncedFiles?.length) return

    const tree = await window.electronAPI.readDirectory(vaultPath)
    if (!stillValid()) return
    useNotesStore.getState().setFileTree(tree)
    const contents = await window.electronAPI.readFilesBatch(vaultPath, result.syncedFiles)
    for (const relativePath of result.syncedFiles) {
      const content = contents[relativePath]
      if (!content) continue
      const note = await createNoteFromFile(`${vaultPath}/${relativePath}`, relativePath, content)
      if (!stillValid()) return
      useNotesStore.getState().addNote(note)
    }
    console.log(`[Readwise] ${result.syncedFiles.length} Notizen in Store geladen`)
  } catch (error) {
    console.error('[Readwise] Auto-sync error:', error)
  }
}
