import { afterEach, expect, it, vi } from 'vitest'
import { useNotesStore } from '../../stores/notesStore'
import { registerMoveFlush, flushMarkdownForMove, moveBlocksSave } from '../../utils/editorMoves'
import { finishOnce, inlineEditHandlers } from '../../utils/inlineEdit'
import { renameFileTreeEntry } from './renameFileTreeEntry'

const move = { oldPath: 'a.md', newPath: 'b.md', isDir: false }
const t = (key: string) => key
const keyDown = (currentTarget: HTMLInputElement, key: string) => ({
  currentTarget, key, nativeEvent: { isComposing: false }, repeat: false,
  preventDefault: vi.fn(), stopPropagation: vi.fn()
} as unknown as React.KeyboardEvent<HTMLInputElement>)

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  useNotesStore.setState(useNotesStore.getInitialState())
})

it('Enter und blur während des Dialogs lösen nach dem Speichern des offenen Ziels nur ein renameFile aus', async () => {
  const input = {} as HTMLInputElement
  const show = vi.fn()
  const applyVaultMoves = vi.fn()
  let confirm!: () => void
  const dialog = new Promise<void>(resolve => { confirm = resolve })
  const renameFile = vi.fn(async () => {
    await dialog
    return { success: true }
  })
  vi.stubGlobal('alert', show)
  vi.stubGlobal('window', { electronAPI: { renameFile, readDirectory: async () => [] } })
  useNotesStore.setState({ vaultPath: '/vault', applyVaultMoves })

  let saved!: () => void
  const writing = { current: Promise.resolve() }
  const save = vi.fn(() => {
    writing.current = new Promise<void>(resolve => { saved = resolve })
  })
  const off = registerMoveFlush(move.newPath, () => flushMarkdownForMove({
    previewTimer: { current: null }, saveTimer: { current: setTimeout(() => {}, 500) },
    commitPreview: vi.fn(), read: () => 'frische Eingabe', save, writing,
    dirty: { current: false }, failed: { current: false }
  }))
  const submit = vi.fn(() => renameFileTreeEntry('/vault', move, t))
  const cancel = vi.fn()
  try {
    inlineEditHandlers(submit, cancel).onKeyDown(keyDown(input, 'Enter'))
    expect(save).toHaveBeenCalledWith('frische Eingabe')
    expect(renameFile).not.toHaveBeenCalled()
    saved()
    await vi.waitFor(() => expect(renameFile).toHaveBeenCalledOnce())
    expect(moveBlocksSave(move.newPath)).toBe(true)
    // Neuer Render, dasselbe Eingabefeld. Der native Dialog hat jetzt den Fokus.
    inlineEditHandlers(submit, cancel).onBlur({ currentTarget: input })
    confirm()
    await Promise.all(submit.mock.results.map(result => result.value))
    expect(submit).toHaveBeenCalledOnce()
    expect(renameFile).toHaveBeenCalledOnce()
    expect(renameFile).toHaveBeenCalledWith('/vault/a.md', '/vault/b.md')
    expect(applyVaultMoves).toHaveBeenCalledExactlyOnceWith([move])
    expect(cancel).not.toHaveBeenCalled()
    expect(show).not.toHaveBeenCalled()
  } finally {
    saved?.()
    confirm()
    off()
  }
})

it('Escape verbraucht die Eingabe vor blur, eine neue Bearbeitung kann wieder speichern', () => {
  const save = vi.fn()
  const cancel = vi.fn()
  const input = {} as HTMLInputElement
  const edit = inlineEditHandlers(save, cancel)
  edit.onKeyDown(keyDown(input, 'Escape'))
  edit.onBlur({ currentTarget: input })
  expect(cancel).toHaveBeenCalledOnce()
  expect(save).not.toHaveBeenCalled()
  edit.onBlur({ currentTarget: {} as HTMLInputElement })
  expect(save).toHaveBeenCalledOnce()
})

it('ignoriert Doppel-Enter und synchron durch Speichern ausgelöstes blur', () => {
  const input = {} as HTMLInputElement
  const save = vi.fn(() => edit.onBlur({ currentTarget: input }))
  const edit = inlineEditHandlers(save, vi.fn())
  edit.onKeyDown(keyDown(input, 'Enter'))
  edit.onKeyDown(keyDown(input, 'Enter'))
  expect(save).toHaveBeenCalledOnce()
})

it('nimmt einen Dialog nur einmal an und lässt eine neue Sitzung zu', () => {
  const dialog = { entry: move }
  expect(finishOnce(dialog)).toBe(true)
  expect(finishOnce(dialog)).toBe(false)
  expect(finishOnce({ ...dialog })).toBe(true)
})

it('startet bei fehlgeschlagenem Speichern des Ziels keine Umbenennung und meldet den Grund einmal', async () => {
  const renameFile = vi.fn()
  const show = vi.fn()
  vi.stubGlobal('alert', show)
  vi.stubGlobal('window', { electronAPI: { renameFile } })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const off = registerMoveFlush(move.newPath, async () => { throw new Error('Speichern fehlgeschlagen') })
  try {
    await renameFileTreeEntry('/vault', move, t)
    expect(renameFile).not.toHaveBeenCalled()
    expect(show).toHaveBeenCalledExactlyOnceWith('fileTree.moveUnsaved')
  } finally {
    off()
  }
})
