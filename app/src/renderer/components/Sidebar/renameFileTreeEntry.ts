import { useNotesStore } from '../../stores/notesStore'
import { reportMoveException, withMoveFeedback } from '../../utils/moveFeedback'
import type { useTranslation } from '../../utils/translations'
import type { VaultMove } from '../../utils/vaultMoves'

export async function renameFileTreeEntry(
  vault: string, move: VaultMove, t: ReturnType<typeof useTranslation>['t']
) {
  try {
    const refresh = await withMoveFeedback([move], t, async record => {
      const result = await window.electronAPI.renameFile(`${vault}/${move.oldPath}`, `${vault}/${move.newPath}`)
      const state = useNotesStore.getState()
      if (state.vaultPath !== vault) return false
      record(result, move.newPath)
      if (result.success) state.applyVaultMoves([move])
      return result.success || result.targetTrashed
    })
    if (refresh) {
      const tree = await window.electronAPI.readDirectory(vault)
      const state = useNotesStore.getState()
      if (state.vaultPath === vault) state.setFileTree(tree)
    }
  } catch (error) {
    reportMoveException(error, move.oldPath, t)
    console.error('Fehler beim Umbenennen:', error)
  }
}
