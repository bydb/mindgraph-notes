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
      useNotesStore.getState().addNote(note)
    }
    useNotesStore.getState().selectNote(note.id)
    return true
  } catch (e) {
    console.warn('[Regelwerk] Notiz konnte nicht geöffnet werden:', e)
    return false
  }
}
