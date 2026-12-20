import type { FileStatsResult } from '../../shared/types'
import { affectedByMoves, type VaultMove } from './vaultMoves'

export class MoveInProgressError extends Error {}

export class EditorFlushError extends Error {
  constructor(readonly path: string, readonly reason: unknown) {
    super(reason instanceof Error ? reason.message : String(reason))
  }
}

type Flush = () => Promise<void>
const editors = new Map<Flush, { path: string, container?: HTMLElement | null }>()
let pending: Promise<void> | undefined
let locked: ((p: string) => boolean) | undefined
let revision = 0

export function registerMoveFlush(path: string, flush: Flush, container?: HTMLElement | null) {
  editors.set(flush, { path, container })
  return () => { editors.delete(flush) }
}

export function moveBlocksSave(path: string) {
  return locked?.(path) ?? false
}

export function moveRevision() { return revision }
export async function waitForMoves() {
  while (pending) await pending
}

// Auch offene Ziele vor dem Überschreiben sichern. Während der kurzen
// Transaktion keine neuen Eingaben und keine konkurrierenden Watcher-Updates.
export async function withEditorFlush<T>(moves: VaultMove[], run: () => Promise<T>): Promise<T> {
  if (pending) throw new MoveInProgressError('Verschieben läuft bereits')
  const affected = affectedByMoves(moves)
  let release!: () => void
  pending = new Promise<void>(resolve => { release = resolve })
  const targets = [...editors].filter(([, editor]) => affected(editor.path))
  const restore = new Set<HTMLElement>()
  try {
    for (const [, { container }] of targets) {
      if (container && !container.inert) {
        container.inert = true
        restore.add(container)
      }
    }
    const results = await Promise.allSettled(targets.map(async ([flush]) => flush()))
    for (const [index, result] of results.entries()) {
      if (result.status === 'rejected') throw new EditorFlushError(targets[index][1].path, result.reason)
    }
    locked = affected
    return await run()
  } finally {
    revision++
    locked = undefined
    pending = undefined
    release()
    for (const el of restore) el.inert = false
  }
}

// Ein verspätetes unlink kann zum alten Überschreibziel gehören.
// Nur ein bestätigtes Fehlen zählt, kein Rechte- oder IPC-Fehler.
export async function reconcileUnlink(stat: () => Promise<FileStatsResult>, remove: () => void) {
  for (;;) {
    await waitForMoves()
    const before = moveRevision()
    const result = await stat().catch(() => undefined)
    await waitForMoves()
    if (pending || before !== moveRevision()) continue
    if (result?.exists === false) remove()
    return
  }
}

// Die Vorschau kann beim Übernehmen selbst einen neuen CodeMirror-Timer
// anlegen. Deshalb erst danach den letzten Dokumentstand sichern.
export async function flushMarkdownForMove(editor: {
  previewTimer: { current: NodeJS.Timeout | null }
  saveTimer: { current: NodeJS.Timeout | null }
  commitPreview: (refresh: boolean) => void
  read: () => string | undefined
  save: (content: string) => void
  writing: { current: Promise<void> }
  failed: { current: boolean }
  dirty: { current: boolean }
}) {
  if (editor.previewTimer.current) clearTimeout(editor.previewTimer.current)
  editor.previewTimer.current = null
  editor.commitPreview(false)
  if (editor.saveTimer.current) {
    const content = editor.read()
    if (content === undefined) throw new Error('Editor nicht verfügbar')
    clearTimeout(editor.saveTimer.current)
    editor.saveTimer.current = null
    editor.save(content)
  }
  await editor.writing.current
  if (editor.failed.current || editor.dirty.current) {
    throw new Error('Verschieben abgebrochen: Änderungen nicht gespeichert')
  }
}
