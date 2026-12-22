import { EditorFlushError, MoveInProgressError, withEditorFlush } from './editorMoves'
import type { TranslationKey } from './translations'
import type { VaultMove } from './vaultMoves'

type MoveResult = { success: boolean, error?: string, targetTrashed?: boolean }
type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string

export function reportMoveException(error: unknown, path: string, t: Translate) {
  if (error instanceof MoveInProgressError) {
    alert(t('fileTree.moveInProgress'))
    return
  }
  if (error instanceof EditorFlushError) {
    alert(t('fileTree.moveUnsaved', { path: error.path }))
    return
  }
  alert(t('fileTree.moveFailed', { path: path || t('fileTree.vaultRoot') }))
}

// alert blockiert auch den Main-Prozess. Erst nach Freigabe aller Editoren
// und des Watchers einen gemeinsamen Hinweis für den ganzen Stapel zeigen.
export async function withMoveFeedback<T>(
  moves: VaultMove[], t: Translate,
  run: (record: (result: MoveResult, path: string) => void) => Promise<T>
): Promise<T> {
  const failures: { result: MoveResult, path: string }[] = []
  const value = await withEditorFlush(moves, () => run((result, path) => {
    if (!result.success && result.error !== 'cancelled') failures.push({ result, path })
  }))
  if (failures.length) {
    // Der Hinweis auf eine bereits weggeräumte Zieldatei hat Vorrang.
    const { result, path } = failures.find(f => f.result.targetTrashed) ?? failures[0]
    const key = result.targetTrashed ? 'fileTree.moveTrashed'
      : result.error === 'exists' ? 'fileTree.moveOccupied' : 'fileTree.moveFailed'
    const more = failures.length > 1 ? '\n' + t('fileTree.moveMoreErrors', { count: failures.length - 1 }) : ''
    alert(t(key, { path: path || t('fileTree.vaultRoot') }) + more)
  }
  return value
}
