import { afterEach, expect, it, vi } from 'vitest'
import { moveBlocksSave, registerMoveFlush } from './editorMoves'
import { reportMoveException, withMoveFeedback } from './moveFeedback'

const move = { oldPath: 'Alt/a.md', newPath: 'a.md', isDir: false }
const t = (key: string, params?: Record<string, string | number>) =>
  [key, params?.path ?? params?.count].filter(Boolean).join(' ')

afterEach(() => vi.unstubAllGlobals())

it('zeigt erst nach Freigabe einen Hinweis und priorisiert den Papierkorb', async () => {
  const container = { inert: false } as HTMLElement
  const off = registerMoveFlush(move.oldPath, async () => {}, container)
  const show = vi.fn(() => {
    expect(container.inert).toBe(false)
    expect(moveBlocksSave(move.oldPath)).toBe(false)
  })
  vi.stubGlobal('alert', show)
  try {
    await withMoveFeedback([move], t, async record => {
      expect(container.inert).toBe(true)
      expect(moveBlocksSave(move.oldPath)).toBe(true)
      record({ success: false, error: 'exists' }, 'a.md')
      record({ success: false, error: 'cancelled' }, 'b.md')
      record({ success: true }, 'c.md')
      record({ success: false, targetTrashed: true }, 'd.md')
      expect(show).not.toHaveBeenCalled()
    })
    expect(show).toHaveBeenCalledOnce()
    expect(show).toHaveBeenCalledWith('fileTree.moveTrashed d.md\nfileTree.moveMoreErrors 1')
  } finally {
    off()
  }
})

it('nennt bei einem Flush-Abbruch den betroffenen Editor und bei leerem Ziel den Vault', async () => {
  const show = vi.fn()
  vi.stubGlobal('alert', show)
  const off = registerMoveFlush(move.oldPath, async () => { throw new Error('Konflikt') })
  const run = vi.fn()
  try {
    await withMoveFeedback([move], t, run).catch(error => reportMoveException(error, '', t))
    expect(run).not.toHaveBeenCalled()
    expect(show).toHaveBeenCalledWith('fileTree.moveUnsaved Alt/a.md')
    reportMoveException(new Error('Fehler'), '', t)
    expect(show).toHaveBeenLastCalledWith('fileTree.moveFailed fileTree.vaultRoot')
  } finally {
    off()
  }
})

it('bleibt bei Erfolg und abgebrochener Rückfrage still', async () => {
  const show = vi.fn()
  vi.stubGlobal('alert', show)
  await withMoveFeedback([move], t, async record => {
    record({ success: true }, 'a.md')
    record({ success: false, error: 'cancelled' }, 'b.md')
  })
  expect(show).not.toHaveBeenCalled()
})
