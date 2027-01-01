import { requireFileStats } from '../utils/fileStats'
import { vaultPathMapper, type VaultMove } from '../utils/vaultMoves'
import { moveReferences } from './moveReferences'
import { moveTriageDecisions } from '../utils/triageStorage'
import { create } from 'zustand'
import type { Note, FileEntry } from '../../shared/types'
import { extractLinks, extractTags, extractTitle, generateNoteId, extractHeadings, extractBlocks, extractTaskStatsForCache } from '../utils/linkExtractor'
import { trackContextEvent } from '../utils/contextMemory'
import type { InitialVaultLoad } from '../../shared/workFocus'

interface NotesState {
  vaultPath: string | null
  notes: Note[]
  fileTree: FileEntry[]
  selectedNoteId: string | null
  // Zählt JEDE selectNote-Aktion hoch — auch die Re-Auswahl derselben Notiz. Der Tab-Effekt in
  // App.tsx unterscheidet damit „User hat aktiv gewählt" (Editor-Tab aktivieren, auch aus einem
  // verdeckenden Plugin-/Dashboard-Tab heraus) von reinen notes-Array-Updates (Tab nicht anfassen).
  noteSelectionNonce: number
  viewerSelectionNonce: number
  secondarySelectedNoteId: string | null  // Für Text-Split View
  selectedPdfPath: string | null  // Relativer Pfad zum ausgewählten PDF
  /** Zählt hoch, wenn eine PDF auf der Platte ersetzt wurde — der PDFViewer lädt dann neu,
   *  auch wenn der Pfad gleich bleibt (reMarkable-Notizbücher behalten ihren Pfad). */
  pdfRevision: number
  selectedImagePath: string | null  // Relativer Pfad zum ausgewählten Bild
  selectedOfficePath: string | null  // Relativer Pfad zur ausgewählten Office-Datei
  selectedOfficeType: 'excel' | 'word' | 'powerpoint' | null
  isLoading: boolean
  /** Ergebnis des automatischen Vault-Ladens beim App-Start (nicht persistiert). Nur
   *  `loadLastVault` setzt es, genau einmal pro Prozess — Grundlage des Startsprungs
   *  beim Schwerpunkt „Agent“ (shared/workFocus.ts). */
  initialVaultLoad: InitialVaultLoad

  // Multi-Select
  selectedPaths: Set<string>  // Relative Pfade der selektierten Dateien
  lastClickedPath: string | null  // Für Shift+Click Range-Select

  // Navigation History (Browser-like back/forward)
  navigationHistory: string[]  // Array of note IDs
  navigationIndex: number      // Current position in history (-1 = empty)

  // Actions
  setVaultPath: (path: string | null) => void
  /** Setzt den Startlade-Status nur aus `pending` heraus; spätere Aufrufe sind wirkungslos. */
  settleInitialVaultLoad: (result: Exclude<InitialVaultLoad, 'pending'>) => void
  setFileTree: (tree: FileEntry[]) => void
  setNotes: (notes: Note[]) => void
  addNote: (note: Note) => void
  updateNote: (id: string, updates: Partial<Note>) => void
  applyVaultMoves: (moves: VaultMove[]) => void
  removeNote: (id: string) => void
  selectNote: (id: string | null, addToHistory?: boolean) => void
  selectSecondaryNote: (id: string | null) => void  // Für Text-Split View
  selectPdf: (path: string | null) => void
  bumpPdfRevision: () => void
  selectImage: (path: string | null) => void
  selectOffice: (path: string | null, type: 'excel' | 'word' | 'powerpoint' | null) => void
  setLoading: (loading: boolean) => void

  // Multi-Select Actions
  togglePathSelection: (path: string) => void
  addPathToSelection: (path: string) => void
  clearSelection: () => void
  isPathSelected: (path: string) => boolean
  getSelectedPaths: () => string[]

  // Navigation Actions
  navigateBack: () => void
  navigateForward: () => void
  canNavigateBack: () => boolean
  canNavigateForward: () => boolean

  // Computed
  getSelectedNote: () => Note | undefined
  getSecondarySelectedNote: () => Note | undefined  // Für Text-Split View
  getNoteByPath: (path: string) => Note | undefined
  getNoteById: (id: string) => Note | undefined
}

export const useNotesStore = create<NotesState>((set, get) => ({
  vaultPath: null,
  notes: [],
  fileTree: [],
  selectedNoteId: null,
  noteSelectionNonce: 0,
  viewerSelectionNonce: 0,
  secondarySelectedNoteId: null,
  selectedPdfPath: null,
  pdfRevision: 0,
  selectedImagePath: null,
  selectedOfficePath: null,
  selectedOfficeType: null,
  isLoading: false,
  initialVaultLoad: 'pending',
  selectedPaths: new Set<string>(),
  lastClickedPath: null,
  navigationHistory: [],
  navigationIndex: -1,
  
  setVaultPath: (path) => {
    set({ vaultPath: path })
    // Vault-Pfad persistent speichern
    if (path) {
      window.electronAPI.setLastVault(path)
    }
  },
  
  settleInitialVaultLoad: (result) => {
    if (get().initialVaultLoad !== 'pending') return
    set({ initialVaultLoad: result })
  },

  setFileTree: (tree) => set({ fileTree: tree }),
  
  setNotes: (notes) => {
    set({ notes: recalculateBacklinks(notes) })
  },
  
  addNote: (note) => set((state) => {
    // Prüfe ob Notiz mit gleicher ID oder gleichem Pfad bereits existiert
    const existingIndex = state.notes.findIndex(n => n.id === note.id || n.path === note.path)
    if (existingIndex !== -1) {
      // Update existierende Notiz statt Duplikat zu erstellen
      const newNotes = [...state.notes]
      newNotes[existingIndex] = { ...newNotes[existingIndex], ...note }
      return { notes: recalculateBacklinks(newNotes) }
    }
    trackContextEvent(state.vaultPath, {
      type: 'note_created',
      noteId: note.id,
      notePath: note.path,
      noteTitle: note.title,
      source: 'notesStore'
    }, { throttleMs: 10 * 60 * 1000 })
    const newNotes = [...state.notes, note]
    return { notes: recalculateBacklinks(newNotes) }
  }),
  
  updateNote: (id, updates) => set((state) => {
    const normalizedUpdates = { ...updates }

    if (typeof normalizedUpdates.content === 'string') {
      const content = normalizedUpdates.content

      if (normalizedUpdates.outgoingLinks === undefined) {
        normalizedUpdates.outgoingLinks = extractLinks(content)
      }
      if (normalizedUpdates.tags === undefined) {
        normalizedUpdates.tags = extractTags(content)
      }
      if (normalizedUpdates.headings === undefined) {
        normalizedUpdates.headings = extractHeadings(content)
      }
      if (normalizedUpdates.blocks === undefined) {
        normalizedUpdates.blocks = extractBlocks(content)
      }
      if (normalizedUpdates.taskStats === undefined) {
        normalizedUpdates.taskStats = extractTaskStatsForCache(content)
      }
    }

    const noteBeforeUpdate = state.notes.find(n => n.id === id)
    const shouldTrackUpdate = !!noteBeforeUpdate &&
      typeof normalizedUpdates.content === 'string' &&
      normalizedUpdates.content !== noteBeforeUpdate.content
    const newNotes = state.notes.map(n =>
      n.id === id ? { ...n, ...normalizedUpdates } : n
    )
    if (shouldTrackUpdate && noteBeforeUpdate) {
      trackContextEvent(state.vaultPath, {
        type: 'note_updated',
        noteId: noteBeforeUpdate.id,
        notePath: noteBeforeUpdate.path,
        noteTitle: noteBeforeUpdate.title,
        source: 'notesStore'
      }, { throttleMs: 60 * 1000 })
    }
    // Immer Backlinks neu berechnen, da sich Links geändert haben könnten
    return { notes: recalculateBacklinks(newNotes) }
  }),

  applyVaultMoves: moves => {
    if (!moves.length) return
    const state = get()
    const path = vaultPathMapper(moves)
    const ids = new Map<string, string>()
    const titles = new Map<string, string>()
    const mapped = state.notes.map(n => {
      const next = path(n.path)
      const sourcePdf = n.sourcePdf && path(n.sourcePdf)
      if (next === n.path) return sourcePdf === n.sourcePdf ? n : { ...n, sourcePdf }
      const id = generateNoteId(next)
      // Beim Schnellstart ist oft nur der Titel aus dem Cache vorhanden.
      // Nur den vom Dateinamen abgeleiteten Ersatz beim Umbenennen ändern.
      const oldName = n.path.split('/').pop() || n.path
      const title = n.content === '' && n.title && n.title !== extractTitle('', oldName)
        ? n.title
        : extractTitle(n.content, next.split('/').pop() || next)
      ids.set(n.id, id)
      titles.set(id, title)
      return { ...n, id, path: next, title, sourcePdf }
    })
    // Bei mehrfach bestätigtem Überschreiben zählt der letzte erfolgreiche
    // Eingriff, unabhängig von der Sortierung der Notizen.
    const winners = new Map<string, number>()
    const byPath = new Map(state.notes.map((n, i) => [n.path, i]))
    mapped.forEach((n, i) => {
      if (n.path !== state.notes[i].path) winners.set(n.id, i)
    })
    for (const move of moves) {
      const index = byPath.get(move.oldPath)
      if (index !== undefined) winners.set(mapped[index].id, index)
    }
    const notes = mapped.filter((n, i) => !winners.has(n.id) || winners.get(n.id) === i)
    for (const n of notes) if (titles.has(n.id)) titles.set(n.id, n.title)
    const id = (key: string) => ids.get(key) ?? key
    // App.tsx sucht beim Auswahlwechsel bereits nach der neuen Tab-ID.
    moveReferences(path, ids, titles, state.fileTree, new Set(moves.map(m => m.oldPath)))
    try {
      if (state.vaultPath) moveTriageDecisions(state.vaultPath, path)
    } catch (error) {
      console.error('Aufgaben-Einteilung konnte nicht mitziehen:', error)
    }
    set({
      notes: recalculateBacklinks(notes),
      selectedNoteId: state.selectedNoteId && id(state.selectedNoteId),
      secondarySelectedNoteId: state.secondarySelectedNoteId && id(state.secondarySelectedNoteId),
      navigationHistory: state.navigationHistory.map(id),
      selectedPdfPath: state.selectedPdfPath && path(state.selectedPdfPath),
      selectedImagePath: state.selectedImagePath && path(state.selectedImagePath),
      selectedOfficePath: state.selectedOfficePath && path(state.selectedOfficePath),
      selectedPaths: new Set([...state.selectedPaths].map(path)),
      lastClickedPath: state.lastClickedPath && path(state.lastClickedPath)
    })
  },

  removeNote: (id) => set((state) => {
    const note = state.notes.find(n => n.id === id)
    if (note) {
      trackContextEvent(state.vaultPath, {
        type: 'note_deleted',
        noteId: note.id,
        notePath: note.path,
        noteTitle: note.title,
        source: 'notesStore'
      })
    }
    const newNotes = state.notes.filter(n => n.id !== id)
    return { notes: recalculateBacklinks(newNotes) }
  }),
  
  selectNote: (id, addToHistory = true) => set((state) => {
    // Wenn keine ID oder gleiche wie aktuelle, nur State updaten. Die Nonce zählt trotzdem hoch:
    // auch die Re-Auswahl derselben Notiz ist eine bewusste Aktion (siehe NotesState-Kommentar).
    if (!id || id === state.selectedNoteId) {
      return { selectedNoteId: id, noteSelectionNonce: state.noteSelectionNonce + 1, selectedPdfPath: null, selectedImagePath: null, selectedOfficePath: null, selectedOfficeType: null }
    }

    const openedNote = state.notes.find(n => n.id === id)
    if (openedNote) {
      trackContextEvent(state.vaultPath, {
        type: 'note_opened',
        noteId: openedNote.id,
        notePath: openedNote.path,
        noteTitle: openedNote.title,
        source: 'navigation'
      }, { throttleMs: 30 * 1000 })
    }

    // Navigation History updaten (nur wenn addToHistory true)
    if (addToHistory) {
      // Alles nach dem aktuellen Index abschneiden (wie Browser)
      const newHistory = state.navigationHistory.slice(0, state.navigationIndex + 1)
      // Neue Note hinzufügen
      newHistory.push(id)
      // History auf max 50 Einträge begrenzen
      if (newHistory.length > 50) {
        newHistory.shift()
      }
      return {
        selectedNoteId: id,
        noteSelectionNonce: state.noteSelectionNonce + 1,
        selectedPdfPath: null,
        selectedImagePath: null,
        selectedOfficePath: null,
        selectedOfficeType: null,
        navigationHistory: newHistory,
        navigationIndex: newHistory.length - 1
      }
    }

    return { selectedNoteId: id, noteSelectionNonce: state.noteSelectionNonce + 1, selectedPdfPath: null, selectedImagePath: null, selectedOfficePath: null, selectedOfficeType: null }
  }),

  selectSecondaryNote: (id) => set({ secondarySelectedNoteId: id }),

  bumpPdfRevision: () => set((state) => ({ pdfRevision: state.pdfRevision + 1 })),

  selectPdf: (path) => set({ viewerSelectionNonce: get().viewerSelectionNonce + 1, selectedPdfPath: path, selectedNoteId: null, selectedImagePath: null, selectedOfficePath: null, selectedOfficeType: null }),

  selectImage: (path) => set({ viewerSelectionNonce: get().viewerSelectionNonce + 1, selectedImagePath: path, selectedNoteId: null, selectedPdfPath: null, selectedOfficePath: null, selectedOfficeType: null }),

  selectOffice: (path, type) => set({ viewerSelectionNonce: get().viewerSelectionNonce + 1, selectedOfficePath: path, selectedOfficeType: type, selectedNoteId: null, selectedPdfPath: null, selectedImagePath: null }),

  setLoading: (loading) => set({ isLoading: loading }),

  // Multi-Select
  togglePathSelection: (path) => set((state) => {
    const next = new Set(state.selectedPaths)
    if (next.has(path)) {
      next.delete(path)
    } else {
      next.add(path)
    }
    return { selectedPaths: next, lastClickedPath: path }
  }),

  addPathToSelection: (path) => set((state) => {
    const next = new Set(state.selectedPaths)
    next.add(path)
    return { selectedPaths: next, lastClickedPath: path }
  }),

  clearSelection: () => set({ selectedPaths: new Set<string>(), lastClickedPath: null }),

  isPathSelected: (path) => get().selectedPaths.has(path),

  getSelectedPaths: () => Array.from(get().selectedPaths),

  // Navigation Back/Forward
  navigateBack: () => set((state) => {
    if (state.navigationIndex <= 0) return state
    const newIndex = state.navigationIndex - 1
    const noteId = state.navigationHistory[newIndex]
    return {
      selectedNoteId: noteId,
      noteSelectionNonce: state.noteSelectionNonce + 1,
      selectedPdfPath: null,
      selectedImagePath: null,
      selectedOfficePath: null,
      selectedOfficeType: null,
      navigationIndex: newIndex
    }
  }),

  navigateForward: () => set((state) => {
    if (state.navigationIndex >= state.navigationHistory.length - 1) return state
    const newIndex = state.navigationIndex + 1
    const noteId = state.navigationHistory[newIndex]
    return {
      selectedNoteId: noteId,
      noteSelectionNonce: state.noteSelectionNonce + 1,
      selectedPdfPath: null,
      selectedImagePath: null,
      selectedOfficePath: null,
      selectedOfficeType: null,
      navigationIndex: newIndex
    }
  }),

  canNavigateBack: () => {
    const state = get()
    return state.navigationIndex > 0
  },

  canNavigateForward: () => {
    const state = get()
    return state.navigationIndex < state.navigationHistory.length - 1
  },
  
  getSelectedNote: () => {
    const state = get()
    return state.notes.find(n => n.id === state.selectedNoteId)
  },

  getSecondarySelectedNote: () => {
    const state = get()
    return state.notes.find(n => n.id === state.secondarySelectedNoteId)
  },

  getNoteByPath: (path) => {
    return get().notes.find(n => n.path === path)
  },
  
  getNoteById: (id) => {
    return get().notes.find(n => n.id === id)
  }
}))

// Hilfsfunktion zum Neuberechnen der Backlinks - OPTIMIERT mit Index O(n) statt O(n²)
function recalculateBacklinks(notes: Note[]): Note[] {
  const startTime = Date.now()

  // 1. Index aufbauen: Link-Ziel -> Note-ID
  // Jede Notiz kann über mehrere Wege erreicht werden (Titel, Pfad, Dateiname, PDF)
  const linkTargetToNoteId = new Map<string, string>()

  for (const note of notes) {
    const titleLower = note.title.toLowerCase()
    const pathWithoutExt = note.path.replace('.md', '').toLowerCase()
    const fileNameWithoutExt = note.path.split('/').pop()?.replace('.md', '').toLowerCase() || ''

    // Alle Varianten registrieren
    linkTargetToNoteId.set(titleLower, note.id)
    linkTargetToNoteId.set(pathWithoutExt, note.id)
    linkTargetToNoteId.set(fileNameWithoutExt, note.id)

    // PDF-Companion: Auch PDF-Dateinamen registrieren
    if (note.sourcePdf) {
      const pdfFileName = note.sourcePdf.split('/').pop()?.toLowerCase() || ''
      const pdfPath = note.sourcePdf.toLowerCase()
      linkTargetToNoteId.set(pdfFileName, note.id)
      linkTargetToNoteId.set(pdfPath, note.id)
    }
  }

  // 2. Incoming Links berechnen: Für jeden ausgehenden Link schauen, welche Notiz das Ziel ist
  const incomingLinksMap = new Map<string, Set<string>>()

  for (const note of notes) {
    for (const linkText of note.outgoingLinks) {
      const linkLower = linkText.toLowerCase()
      const targetNoteId = linkTargetToNoteId.get(linkLower)

      if (targetNoteId && targetNoteId !== note.id) {
        if (!incomingLinksMap.has(targetNoteId)) {
          incomingLinksMap.set(targetNoteId, new Set())
        }
        incomingLinksMap.get(targetNoteId)!.add(note.id)
      }
    }
  }

  // 3. Notes mit berechneten Backlinks zurückgeben
  const result = notes.map(note => ({
    ...note,
    incomingLinks: Array.from(incomingLinksMap.get(note.id) || [])
  }))

  console.log(`[Backlinks] ${notes.length} Notizen in ${Date.now() - startTime}ms verarbeitet`)
  return result
}

// Hilfsfunktion zum Erstellen einer Note aus Datei-Daten
export async function createNoteFromFile(
  filePath: string,
  relativePath: string,
  content: string
): Promise<Note> {
  const fileName = relativePath.split('/').pop() || relativePath
  const stats = await requireFileStats(filePath)

  return {
    id: generateNoteId(relativePath),
    path: relativePath,
    title: extractTitle(content, fileName),
    content,
    outgoingLinks: extractLinks(content),
    incomingLinks: [], // Wird später berechnet
    tags: extractTags(content),
    headings: extractHeadings(content),
    blocks: extractBlocks(content),
    createdAt: stats.createdAt,
    modifiedAt: stats.modifiedAt
  }
}
