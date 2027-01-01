import { afterEach, expect, it, vi } from 'vitest'
import { createNoteFromFile, useNotesStore } from './notesStore'
import { useTabStore } from './tabStore'
import { useBookmarkStore } from './bookmarkStore'
import { useGraphStore } from './graphStore'
import { generateNoteId } from '../utils/linkExtractor'
import { loadTriage, onTriageMoved, storeTriage, triageSessions } from '../utils/triageStorage'
import { triageKey } from '../../shared/taskTriage'
import { vaultPathMapper } from '../utils/vaultMoves'
import { flushMarkdownForMove, reconcileUnlink, withEditorFlush, moveBlocksSave, registerMoveFlush } from '../utils/editorMoves'

afterEach(() => {
  vi.unstubAllGlobals()
  useNotesStore.setState(useNotesStore.getInitialState())
  useGraphStore.setState(useGraphStore.getInitialState())
  useBookmarkStore.setState(useBookmarkStore.getInitialState())
  useTabStore.setState(useTabStore.getInitialState())
})

const note = (path: string, content: string) => ({
  path, content, id: generateNoteId(path), title: 'alt', tags: [], outgoingLinks: [], incomingLinks: [],
  modifiedAt: new Date(), createdAt: new Date()
})

const move = { oldPath: 'Alt', newPath: 'Neu', isDir: true }
it('beachtet Segmentgrenzen, spezifische Kinder und nicht verkettete Umzüge', () => {
  const map = vaultPathMapper([move, { oldPath: 'Alt/a', newPath: 'b', isDir: false },
    { oldPath: 'Neu', newPath: 'Ende', isDir: true }])
  expect(['Alt', 'Alt/a', 'Alt/a/b', 'Alt2/a', 'Neu/a'].map(map))
    .toEqual(['Neu', 'b', 'Neu/a/b', 'Alt2/a', 'Ende/a'])
})

it('speichert vor dem Eingriff und gibt nach einem Fehler die Sperre frei', async () => {
  const flush = vi.fn(async () => {})
  const off = registerMoveFlush('Alt/a', flush)
  await expect(withEditorFlush([move], async () => {
    expect(flush).toHaveBeenCalledOnce()
    expect(moveBlocksSave('Alt/a')).toBe(true)
    throw new Error('belegt')
  })).rejects.toThrow('belegt')
  off()
  expect(moveBlocksSave('Alt/a')).toBe(false)
})

it('zieht beide Auswahlen, Titel, Verlauf, Tabs, Graph und Lesezeichen in einem Schritt nach', () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  const a = note('Alt/a.md', '# Überschrift')
  const b = note('Alt/sub/b.md', 'Text')
  const dest = note('Neu/a.md', 'alt')
  const next = generateNoteId('Neu/sub/b.md')
  useNotesStore.setState({ notes: [a, b, dest], selectedNoteId: a.id, secondarySelectedNoteId: b.id,
    navigationHistory: [a.id, b.id], selectedPdfPath: 'Alt/a.pdf' })
  useTabStore.getState().openEditorTab(a.id, a.title)
  useTabStore.getState().openEditorTab(dest.id, dest.title)
  useBookmarkStore.setState({ bookmarks: [a.id, dest.id] })
  useGraphStore.setState({ positions: { [a.id]: { x: 1, y: 1, pinned: true } },
    manualEdges: [{ id: '1', source: a.id, target: b.id }], fileCustomizations: { Alt: { color: 'red' } } })
  const seen = vi.fn(() => expect(useTabStore.getState().tabs.map(t => t.noteId)).toEqual([dest.id]))
  const off = useNotesStore.subscribe(seen)
  useNotesStore.getState().applyVaultMoves([move])
  off()
  expect(seen).toHaveBeenCalledOnce()
  const state = useNotesStore.getState()
  expect(state.notes.map(n => n.title)).toEqual(['Überschrift', 'b'])
  expect(state.selectedNoteId).toBe(dest.id)
  expect(state.secondarySelectedNoteId).toBe(next)
  expect(state.selectedPdfPath).toBe('Neu/a.pdf')
  expect(state.navigationHistory).toEqual([dest.id, next])
  expect(useBookmarkStore.getState().bookmarks).toEqual([dest.id])
  expect(useGraphStore.getState().positions[dest.id].pinned).toBe(true)
  expect(useGraphStore.getState().fileCustomizations.Neu.color).toBe('red')
  expect(useGraphStore.getState().manualEdges[0]).toMatchObject({ source: dest.id, target: next })
  vi.unstubAllGlobals()
})

it('bewertet unlink nach einem Umzug erneut und löscht nur bei bestätigtem Fehlen', async () => {
  const remove = vi.fn()
  const stat = vi.fn().mockImplementationOnce(async () => {
    await withEditorFlush([move], async () => {})
    return { exists: false }
  }).mockResolvedValue({ exists: true, createdAt: new Date(), modifiedAt: new Date() })
  await reconcileUnlink(stat, remove)
  expect(stat).toHaveBeenCalledTimes(2)
  await reconcileUnlink(async () => { throw new Error('EACCES') }, remove)
  expect(remove).not.toHaveBeenCalled()
  await reconcileUnlink(async () => { throw new Error('ENOENT im Fehlertext') }, remove)
  expect(remove).not.toHaveBeenCalled()
  await reconcileUnlink(async () => ({ exists: false }), remove)
  expect(remove).toHaveBeenCalledOnce()
})

it.each(['darwin', 'win32'])('schützt und vereinigt abweichend geschriebenes Ziel auf %s', async platform => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  vi.stubGlobal('window', { electronAPI: { platform } })
  const a = note('a.md', '# Alpha')
  const b = note('bä.md'.normalize('NFD'), '# Beta')
  const dest = 'BÄ.md'
  const id = generateNoteId(dest)
  const moves = [{ oldPath: a.path, newPath: dest, isDir: false }]
  useNotesStore.setState({ notes: [a, b], selectedNoteId: b.id })
  useTabStore.getState().openEditorTab(a.id, a.title)
  useTabStore.getState().openEditorTab(b.id, b.title)
  useBookmarkStore.setState({ bookmarks: [b.id, a.id] })
  useGraphStore.setState({
    positions: { [a.id]: { x: 1, y: 1, pinned: true }, [b.id]: { x: 2, y: 2, pinned: true } },
    manualEdges: [{ id: '1', source: a.id, target: b.id }, { id: '2', source: a.id, target: 'x' },
      { id: '3', source: b.id, target: 'x' }]
  })
  const flush = vi.fn(async () => {})
  const off = registerMoveFlush(b.path, flush)
  await withEditorFlush(moves, async () => {
    expect(flush).toHaveBeenCalledOnce()
    expect(moveBlocksSave(b.path)).toBe(true)
    useNotesStore.getState().applyVaultMoves(moves)
  })
  off()
  expect(useNotesStore.getState().notes.map(n => [n.path, n.title])).toEqual([[dest, 'Alpha']])
  expect(useNotesStore.getState().selectedNoteId).toBe(id)
  expect(useTabStore.getState().tabs.map(t => t.noteId)).toEqual([id])
  expect(useBookmarkStore.getState().bookmarks).toEqual([id])
  expect(useGraphStore.getState().positions).toEqual({ [id]: { x: 1, y: 1, pinned: true } })
  expect(useGraphStore.getState().manualEdges).toEqual([{ id: '2', source: id, target: 'x' }])
})

it('behält bei mehreren Überschreibungen die letzte Quelle und vermeidet schmutzige Graphdaten', () => {
  const a = note('a.md', '# Eins')
  const b = note('b.md', '# Zwei')
  useNotesStore.setState({ notes: [b, a] })
  useNotesStore.getState().applyVaultMoves([a, b].map(n => ({ oldPath: n.path, newPath: 'c.md', isDir: false })))
  expect(useNotesStore.getState().notes.map(n => n.title)).toEqual(['Zwei'])
  expect(useGraphStore.getState().isDirty).toBe(false)
})

it('zieht Canvas, Code, Plugin, PDF und Quellenziel ohne Auswahlwechsel nach', () => {
  const n = { ...note('Alt/a.md', '# Titel'), sourcePdf: 'Alt/a.pdf' }
  const id = generateNoteId('Neu/a.md')
  const state = useNotesStore.getState()
  useNotesStore.setState({ notes: [n], selectedNoteId: n.id,
    fileTree: [{ name: 'a.pdf', path: n.sourcePdf, fileType: 'pdf', isDirectory: false }] })
  const tabs = useTabStore.getState()
  tabs.openCanvasTab(n.id, n.title)
  const canvas = useTabStore.getState().activeTabId!
  tabs.expandNode(canvas, n.id)
  tabs.openCodeTab('Alt/code.ts', 'code')
  tabs.openPluginEditorTab('p', 'Alt/test.xyz', 'e', 'test')
  tabs.setPendingSourceTarget({ noteId: n.id, line: 1, sourceHash: null, vaultPath: 'v', token: 1 })
  tabs.openDashboardTab()
  const active = useTabStore.getState().activeTabId
  useGraphStore.setState({ positions: { ['pdf-' + generateNoteId(n.sourcePdf)]: { x: 1, y: 2, pinned: false } } })
  state.applyVaultMoves([move])
  const next = useTabStore.getState()
  expect(next.activeTabId).toBe(active)
  expect(next.tabs.map(t => t.noteId)).toEqual([id, 'code:Neu/code.ts', 'plugin:p:Neu/test.xyz', ''])
  expect(next.canvasStates[canvas].rootNoteId).toBe(id)
  expect(next.canvasStates[canvas].expandedNoteIds.has(id)).toBe(true)
  expect(next.pendingSourceTarget?.noteId).toBe(id)
  expect(useNotesStore.getState().notes[0].sourcePdf).toBe('Neu/a.pdf')
  expect(Object.keys(useGraphStore.getState().positions)).toEqual(['pdf-' + generateNoteId('Neu/a.pdf')])
  expect(useNotesStore.getState().noteSelectionNonce).toBe(state.noteSelectionNonce)
  state.selectPdf('Alt/b.pdf')
  const before = useNotesStore.getState().viewerSelectionNonce
  state.applyVaultMoves([move])
  expect(useNotesStore.getState().viewerSelectionNonce).toBe(before)
})

it('bricht vor dem Dateieingriff ab, wenn der Editor nicht speichern konnte', async () => {
  const run = vi.fn()
  const off = registerMoveFlush('Alt/a.ts', async () => { throw new Error('Konflikt') })
  await expect(withEditorFlush([move], run)).rejects.toThrow('Konflikt')
  off()
  expect(run).not.toHaveBeenCalled()
  expect(moveBlocksSave('Alt/a.ts')).toBe(false)
})

it.each([false, true])('übernimmt die Vorschau vor dem Speichern und prüft das Ergebnis (Fehler %s)', async fail => {
  const saveTimer: { current: NodeJS.Timeout | null } = { current: null }
  const dirty = { current: true }
  const failed = { current: false }
  const writing = { current: Promise.resolve() }
  let content = 'alt'
  const save = vi.fn(() => {
    writing.current = new Promise(resolve => setTimeout(() => {
      failed.current = fail
      resolve()
    }, 1))
  })
  const off = registerMoveFlush('Alt/a.md', () => flushMarkdownForMove({
    previewTimer: { current: setTimeout(() => {}, 500) }, saveTimer, dirty, failed, writing,
    commitPreview: () => {
      content = 'neu'
      dirty.current = false
      saveTimer.current = setTimeout(() => {}, 500)
    },
    read: () => content, save
  }))
  const run = vi.fn(async () => {})
  try {
    const result = withEditorFlush([move], run)
    if (fail) await expect(result).rejects.toThrow('nicht gespeichert')
    else await result
    expect(save).toHaveBeenCalledWith('neu')
    expect(saveTimer.current).toBeNull()
    expect(run).toHaveBeenCalledTimes(fail ? 0 : 1)
  } finally {
    off()
  }
})

it.each([
  ['Alt/notiz-eins.md', 'Erste Überschrift', 'Neu/notiz-eins.md', 'Erste Überschrift'],
  ['Alt/notiz-eins.md', 'Erste Überschrift', 'Alt/umbenannt.md', 'Erste Überschrift'],
  ['Alt/notiz-eins.md', 'notiz-eins', 'Alt/umbenannt.md', 'umbenannt'],
  ['Alt/beleg.pdf.md', 'beleg', 'Alt/rechnung.pdf.md', 'rechnung']
])('zieht bei leerem Inhalt den Titel von %s (%s) nach %s nach', (oldPath, title, newPath, expected) => {
  const cached = { ...note(oldPath, ''), title }
  useNotesStore.setState({ notes: [cached] })
  useTabStore.getState().openEditorTab(cached.id, title)
  useTabStore.getState().openCanvasTab(cached.id, title)
  useNotesStore.getState().applyVaultMoves(newPath.startsWith('Neu/') ? [move] : [{ oldPath, newPath, isDir: false }])
  expect(useNotesStore.getState().notes[0]).toMatchObject({ path: newPath, title: expected })
  expect(useTabStore.getState().tabs.map(t => t.title)).toEqual([expected, 'MindGraph: ' + expected])
})

it('erzeugt keine Notiz mit erfundenen Zeitstempeln bei zwischenzeitlicher Löschung', async () => {
  vi.stubGlobal('window', { electronAPI: { getFileStats: async () => ({ exists: false }) } })
  await expect(createNoteFromFile('/vault/a.md', 'a.md', '# A')).rejects.toThrow('nicht mehr vorhanden')
})

it('F07: die Einteilung der Aufgaben zieht mit um, ein offenes Fenster liest neu', () => {
  const stored = new Map<string, string>(), target = new EventTarget()
  vi.stubGlobal('localStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => stored.set(k, v) })
  vi.stubGlobal('window', target)
  const task = { notePath: 'Alt/a.md', noteTitle: '', text: 'Liste', line: 1 }
  const entry = { d: 'later' as const, at: 1, until: 2, due: null, pushes: 1, waitFor: 'Zahl' }
  storeTriage('/v', { entries: { [triageKey(task)]: entry }, log: [] })
  triageSessions.set('/v', { key: 'x', count: 3, history: [{ before: loadTriage('/v'), key: 'x', counted: true }] })
  const seen: unknown[] = []
  const off = onTriageMoved(() => seen.push(loadTriage('/v').entries))
  useNotesStore.setState({ vaultPath: '/v', notes: [note('Alt/a.md', '')] })
  useNotesStore.getState().applyVaultMoves([move])
  useNotesStore.getState().applyVaultMoves([{ oldPath: 'x', newPath: 'y', isDir: false }])
  off()
  expect(seen).toEqual([{ [triageKey({ ...task, notePath: 'Neu/a.md' })]: entry }])
  expect(triageSessions.get('/v')).toEqual({ key: null, count: 3, history: [] })
})
