import type { FileEntry } from '../../shared/types'
import { generateNoteId } from '../utils/linkExtractor'
import { useBookmarkStore } from './bookmarkStore'
import { useGraphStore, scheduleSave } from './graphStore'
import { useTabStore } from './tabStore'

function remapKeys<T>(values: Record<string, T>, map: (key: string) => string, preferred: Set<string>) {
  // Beim Überschreiben hat die Quelle Vorrang.
  const entries = Object.entries(values)
  return Object.fromEntries([
    ...entries.filter(([key]) => key === map(key)),
    ...entries.filter(([key]) => key !== map(key) && !preferred.has(key)).map(([key, value]) => [map(key), value]),
    ...[...preferred].filter(key => Object.prototype.hasOwnProperty.call(values, key)).map(key => [map(key), values[key]])
  ]) as Record<string, T>
}

export function moveReferences(
  path: (p: string) => string, ids: Map<string, string>, titles: Map<string, string>, tree: FileEntry[], sources: Set<string>
) {
  function visit(entries: FileEntry[]) {
    for (const entry of entries) {
      if (entry.children) visit(entry.children)
      if (entry.fileType === 'pdf' && path(entry.path) !== entry.path) {
        ids.set('pdf-' + generateNoteId(entry.path), 'pdf-' + generateNoteId(path(entry.path)))
      }
    }
  }
  visit(tree)
  const id = (key: string) => ids.get(key) ?? key
  const bookmarks = useBookmarkStore.getState()
  const next = [...new Set(bookmarks.bookmarks.map(id))]
  if (next.some((key, i) => bookmarks.bookmarks[i] !== key) || next.length !== bookmarks.bookmarks.length) {
    try {
      bookmarks.reorderBookmarks(next)
    } catch (error) {
      console.error('Lesezeichen konnten nicht gespeichert werden:', error)
      useBookmarkStore.setState({ bookmarks: next })
    }
  }

  const g = useGraphStore.getState()
  const edgesChanged = g.manualEdges.some(e => id(e.source) !== e.source || id(e.target) !== e.target)
  if (edgesChanged || Object.keys(g.positions).some(k => k !== id(k)) ||
      Object.keys(g.fileCustomizations).some(k => k !== path(k)) ||
      g.labels.some(l => l.folderContext && path(l.folderContext) !== l.folderContext)) {
    const seen = new Set<string>()
    const manualEdges = g.manualEdges.map(e => ({ ...e, source: id(e.source), target: id(e.target) }))
      .filter(e => {
        const key = JSON.stringify([e.source, e.target])
        if (e.source === e.target || seen.has(key)) return false
        seen.add(key)
        return true
      })
    useGraphStore.setState({
      positions: remapKeys(g.positions, id, new Set([...sources].map(generateNoteId))),
      fileCustomizations: remapKeys(g.fileCustomizations, path, sources),
      manualEdges,
      labels: g.labels.map(l => l.folderContext ? { ...l, folderContext: path(l.folderContext) } : l),
      isDirty: true
    })
    scheduleSave()
  }

  useTabStore.setState(state => {
    const mapped = state.tabs.map(tab => {
      if (tab.codePath || tab.filePath) {
        const p = path(tab.codePath || tab.filePath!)
        if (p === (tab.codePath || tab.filePath)) return tab
        const title = p.split('/').pop()!
        return tab.codePath
          ? { ...tab, title, codePath: p, noteId: 'code:' + p }
          : { ...tab, title, filePath: p, noteId: 'plugin:' + tab.pluginId + ':' + p }
      }
      const noteId = id(tab.noteId)
      const title = titles.get(noteId)
      return title === undefined ? tab : { ...tab, noteId, title: tab.type === 'canvas' ? 'MindGraph: ' + title : title }
    })
    // Falls Quelle und überschriebenes Ziel offen waren, den aktiven Tab behalten.
    const keep = new Map<string, string>()
    const key = (tab: typeof mapped[number]) => tab.type + ':' + tab.noteId
    for (const tab of mapped) {
      if (!keep.has(key(tab)) || tab.id === state.activeTabId) keep.set(key(tab), tab.id)
    }
    const tabs = mapped.filter(tab => !tab.noteId || keep.get(key(tab)) === tab.id)
    const canvasStates = Object.fromEntries(Object.entries(state.canvasStates)
      .filter(([key]) => tabs.some(tab => tab.id === key))
      .map(([key, canvas]) => [key, {
        ...canvas, rootNoteId: id(canvas.rootNoteId),
        expandedNoteIds: new Set([...canvas.expandedNoteIds].map(id))
      }]))
    const target = state.pendingSourceTarget
    return { tabs, canvasStates, pendingSourceTarget: target ? { ...target, noteId: id(target.noteId) } : null }
  })
}
