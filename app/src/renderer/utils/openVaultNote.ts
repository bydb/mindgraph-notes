// Öffnet eine Notiz über ihren Pfad relativ zum Vault — auch wenn sie noch nicht geladen ist.
import { useNotesStore, createNoteFromFile } from '../stores/notesStore'

export async function openVaultNote(relPath: string): Promise<boolean> {
  const vault = useNotesStore.getState().vaultPath
  if (!vault || !relPath) return false
  try {
    let note = useNotesStore.getState().getNoteByPath(relPath)
    if (!note) {
      const abs = `${vault}/${relPath}`
      const content = await window.electronAPI.readFile(abs)
      note = await createNoteFromFile(abs, relPath, content)
      // Vault inzwischen gewechselt: die Notiz gehört nicht in den neuen Bestand (agy F41).
      if (useNotesStore.getState().vaultPath !== vault) return false
      useNotesStore.getState().addNote(note)
    }
    useNotesStore.getState().selectNote(note.id)
    return true
  } catch (e) {
    console.warn('[Regelwerk] Notiz konnte nicht geöffnet werden:', e)
    return false
  }
}
