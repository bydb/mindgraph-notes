import { create } from 'zustand'
import { useNoteAgentStore } from './noteAgentStore'
import { usePetrolChatStore } from './petrolChatStore'

export type TabType =
  | 'editor'
  | 'canvas'
  | 'global-canvas'
  | 'dashboard'
  | 'code'
  | 'workflow-canvas'
  | 'agent'
  | 'plugin-editor'
  | 'plugin-view'
  | 'llm-performance'
  | 'comparison'

export interface Tab {
  id: string
  type: TabType
  noteId: string   // Editor: selected note, Canvas: root note, Code: synthetischer Pfad-ID
  title: string
  /** Für Code-Tabs: Vault-relativer Pfad zur Code-Datei */
  codePath?: string
  /** Für plugin-editor-Tabs (ADR plugin-renderer-host §7): welches Plugin/Editor die Datei bedient. */
  pluginId?: string
  filePath?: string
  editorId?: string
}

export interface CanvasTabState {
  rootNoteId: string
  expandedNoteIds: Set<string>  // Notes where user clicked "+"
  depth: number                  // Current expansion depth
  viewport: { x: number; y: number; zoom: number }
}

/** Sprung zu einer Quellenstelle (Vault-Chat, F28): an Notiz, Vault und Klick gebunden, wird
 *  erst nach Laden derselben Inhaltsfassung (sourceHash) konsumiert — nie ein stiller Sprung.
 *  `sourceHash: null` heißt ausdrücklich „Anfang der Notiz“ (Quelle geändert). */
export interface PendingSourceTarget {
  noteId: string
  vaultPath: string
  /** 1-basierte Zeile in der kanonischen Datei (inkl. Frontmatter). */
  line: number
  sourceHash: string | null
  /** Klick-Token des Öffners: neuere Klicks ersetzen ältere Ziele. */
  token: number
}

interface TabState {
  tabs: Tab[]
  activeTabId: string | null
  canvasStates: Record<string, CanvasTabState>  // Keyed by tab ID
  pendingSourceTarget: PendingSourceTarget | null
  setPendingSourceTarget: (target: PendingSourceTarget | null) => void

  // Actions
  openEditorTab: (noteId: string, title: string) => void
  openCanvasTab: (rootNoteId: string, title: string) => void
  openGlobalCanvasTab: () => void
  openDashboardTab: () => void
  openWorkflowCanvasTab: () => void
  /** Agent-Tab (Notiz-Agent ohne offene Notiz). Liefert die Tab-ID — sie ist zugleich
   *  der Bereich im noteAgentStore, an den Aufrufer Anhänge hängen können. */
  openAgentTab: () => string
  openComparisonTab: () => string
  openLlmPerformanceTab: () => void
  openCodeTab: (relativePath: string, title: string) => void
  openPluginEditorTab: (pluginId: string, filePath: string, editorId: string, title: string) => void
  /** Arbeitsbereich-Tab eines externen Plugins (`ui.workspaceTabs`, API ≥0.2.3) — genau einer je
   *  (Plugin, tabId). Die tabId liegt in `editorId`. */
  openPluginViewTab: (pluginId: string, title: string, viewId: string) => void
  closeTab: (tabId: string) => void
  setActiveTab: (tabId: string) => void

  // Canvas-specific actions
  expandNode: (tabId: string, noteId: string) => void
  collapseNode: (tabId: string, noteId: string) => void
  setCanvasViewport: (tabId: string, viewport: { x: number; y: number; zoom: number }) => void
  resetCanvasTab: (tabId: string) => void

  // Utility
  getCanvasState: (tabId: string) => CanvasTabState | undefined
  hasCanvasTabForNote: (noteId: string) => boolean
  clearAllTabs: () => void
  updateTabTitle: (noteId: string, newTitle: string) => void
}

// Generate unique tab ID
const generateTabId = () => `tab-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

export const useTabStore = create<TabState>()((set, get) => ({
  tabs: [],
  activeTabId: null,
  canvasStates: {},
  pendingSourceTarget: null,
  setPendingSourceTarget: (target) => set({ pendingSourceTarget: target }),

  openEditorTab: (noteId, title) => {
    const state = get()

    // Check if editor tab for this note already exists
    const existingTab = state.tabs.find(t => t.type === 'editor' && t.noteId === noteId)
    if (existingTab) {
      // Nur setzen wenn sich etwas ändert
      if (state.activeTabId !== existingTab.id) {
        set({ activeTabId: existingTab.id })
      }
      return
    }

    const newTab: Tab = {
      id: generateTabId(),
      type: 'editor',
      noteId,
      title
    }

    set({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id
    })
  },

  openCanvasTab: (rootNoteId, title) => {
    const state = get()

    // Check if canvas tab for this note already exists
    const existingTab = state.tabs.find(t => t.type === 'canvas' && t.noteId === rootNoteId)
    if (existingTab) {
      set({ activeTabId: existingTab.id })
      return
    }

    const newTab: Tab = {
      id: generateTabId(),
      type: 'canvas',
      noteId: rootNoteId,
      title: `MindGraph: ${title}`
    }

    // Initialize canvas state for this tab
    const canvasState: CanvasTabState = {
      rootNoteId,
      expandedNoteIds: new Set(),
      depth: 1,
      viewport: { x: 0, y: 0, zoom: 1 }
    }

    set({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id,
      canvasStates: {
        ...state.canvasStates,
        [newTab.id]: canvasState
      }
    })
  },

  openGlobalCanvasTab: () => {
    const state = get()

    // Check if global canvas tab already exists
    const existingTab = state.tabs.find(t => t.type === 'global-canvas')
    if (existingTab) {
      set({ activeTabId: existingTab.id })
      return
    }

    const newTab: Tab = {
      id: generateTabId(),
      type: 'global-canvas',
      noteId: '',  // Not used for global canvas
      title: 'Alle Notizen'
    }

    set({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id
    })
  },

  openDashboardTab: () => {
    const state = get()

    const existingTab = state.tabs.find(t => t.type === 'dashboard')
    if (existingTab) {
      set({ activeTabId: existingTab.id })
      return
    }

    const newTab: Tab = {
      id: generateTabId(),
      type: 'dashboard',
      noteId: '',
      title: 'Dashboard'
    }

    set({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id
    })
  },

  openWorkflowCanvasTab: () => {
    const state = get()

    const existingTab = state.tabs.find(t => t.type === 'workflow-canvas')
    if (existingTab) {
      set({ activeTabId: existingTab.id })
      return
    }

    const newTab: Tab = {
      id: generateTabId(),
      type: 'workflow-canvas',
      noteId: '',
      title: 'Workflow Canvas'
    }

    set({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id
    })
  },

  // Genau EIN Agent-Tab: ein zweiter wäre eine zweite Anhang-Sammlung für dieselbe
  // Arbeit, und der Main erlaubt ohnehin nur einen aktiven Lauf pro Fenster.
  openAgentTab: () => {
    const state = get()
    const existingTab = state.tabs.find(t => t.type === 'agent')
    if (existingTab) {
      set({ activeTabId: existingTab.id })
      return existingTab.id
    }
    const newTab: Tab = { id: generateTabId(), type: 'agent', noteId: '', title: 'Agent' }
    set({ tabs: [...state.tabs, newTab], activeTabId: newTab.id })
    return newTab.id
  },

  // Genau EIN Vergleichs-Tab: Er zeigt die Kampagnen des Vaults, ein zweiter wäre
  // dieselbe Ansicht doppelt.
  openComparisonTab: () => {
    const state = get()
    const existing = state.tabs.find(t => t.type === 'comparison')
    if (existing) {
      set({ activeTabId: existing.id })
      return existing.id
    }
    const newTab: Tab = { id: generateTabId(), type: 'comparison', noteId: '', title: 'Vergleich' }
    set({ tabs: [...state.tabs, newTab], activeTabId: newTab.id })
    return newTab.id
  },

  // Genau EIN Leistungs-Tab: Er zeigt denselben Ringpuffer, ein zweiter wäre eine
  // Kopie derselben Ansicht.
  openLlmPerformanceTab: () => {
    const state = get()
    const existing = state.tabs.find(t => t.type === 'llm-performance')
    if (existing) {
      set({ activeTabId: existing.id })
      return
    }
    const newTab: Tab = { id: generateTabId(), type: 'llm-performance', noteId: '', title: 'Modell-Leistung' }
    set({ tabs: [...state.tabs, newTab], activeTabId: newTab.id })
  },

  openCodeTab: (relativePath, title) => {
    const state = get()

    const existingTab = state.tabs.find(t => t.type === 'code' && t.codePath === relativePath)
    if (existingTab) {
      set({ activeTabId: existingTab.id })
      return
    }

    const newTab: Tab = {
      id: generateTabId(),
      type: 'code',
      noteId: `code:${relativePath}`,
      codePath: relativePath,
      title
    }

    set({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id
    })
  },

  openPluginViewTab: (pluginId, title, viewId) => {
    const state = get()
    const existingTab = state.tabs.find(t => t.type === 'plugin-view' && t.pluginId === pluginId && t.editorId === viewId)
    if (existingTab) {
      set({ activeTabId: existingTab.id })
      return
    }
    const newTab: Tab = { id: generateTabId(), type: 'plugin-view', noteId: `plugin-view:${pluginId}:${viewId ?? ''}`, pluginId, editorId: viewId, title }
    set({ tabs: [...state.tabs, newTab], activeTabId: newTab.id })
  },

  openPluginEditorTab: (pluginId, filePath, editorId, title) => {
    const state = get()

    // Ein Tab pro (pluginId, filePath) — Mehrfach-Instanzen sind raus aus R1 (ADR §7, R1-F10).
    const existingTab = state.tabs.find(
      t => t.type === 'plugin-editor' && t.pluginId === pluginId && t.filePath === filePath
    )
    if (existingTab) {
      set({ activeTabId: existingTab.id })
      return
    }

    const newTab: Tab = {
      id: generateTabId(),
      type: 'plugin-editor',
      noteId: `plugin:${pluginId}:${filePath}`,
      pluginId,
      filePath,
      editorId,
      title
    }

    set({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id
    })
  },

  closeTab: (tabId) => {
    const state = get()
    const tabIndex = state.tabs.findIndex(t => t.id === tabId)
    if (tabIndex === -1) return

    const closedTab = state.tabs[tabIndex]
    const newTabs = state.tabs.filter(t => t.id !== tabId)

    // Clean up canvas state if it was a canvas tab
    const newCanvasStates = { ...state.canvasStates }
    if (closedTab.type === 'canvas') {
      delete newCanvasStates[tabId]
    }
    // Agent-Tab: Anhänge, Zielordner und ein eventuell laufender Auftrag gehören zum
    // Tab — beim Schließen abbrechen und vergessen. (Ein Tab-WECHSEL darf das nicht
    // tun: dort bleibt der Lauf im Store und läuft weiter.)
    if (closedTab.type === 'agent') {
      useNoteAgentStore.getState().disposeScope(tabId)
      usePetrolChatStore.getState().dispose(tabId)
    }

    // Determine new active tab
    let newActiveTabId: string | null = null
    if (state.activeTabId === tabId && newTabs.length > 0) {
      // Activate the tab to the left, or the first tab if closing the first one
      const newIndex = Math.max(0, tabIndex - 1)
      newActiveTabId = newTabs[newIndex]?.id || null
    } else if (state.activeTabId !== tabId) {
      newActiveTabId = state.activeTabId
    }

    set({
      tabs: newTabs,
      activeTabId: newActiveTabId,
      canvasStates: newCanvasStates
    })
  },

  setActiveTab: (tabId) => {
    const state = get()
    if (state.tabs.some(t => t.id === tabId) && state.activeTabId !== tabId) {
      set({ activeTabId: tabId })
    }
  },

  expandNode: (tabId, noteId) => {
    const state = get()
    const canvasState = state.canvasStates[tabId]
    if (!canvasState) return

    const newExpandedIds = new Set(canvasState.expandedNoteIds)
    newExpandedIds.add(noteId)

    set({
      canvasStates: {
        ...state.canvasStates,
        [tabId]: {
          ...canvasState,
          expandedNoteIds: newExpandedIds
        }
      }
    })
  },

  collapseNode: (tabId, noteId) => {
    const state = get()
    const canvasState = state.canvasStates[tabId]
    if (!canvasState) return

    const newExpandedIds = new Set(canvasState.expandedNoteIds)
    newExpandedIds.delete(noteId)

    set({
      canvasStates: {
        ...state.canvasStates,
        [tabId]: {
          ...canvasState,
          expandedNoteIds: newExpandedIds
        }
      }
    })
  },

  setCanvasViewport: (tabId, viewport) => {
    const state = get()
    const canvasState = state.canvasStates[tabId]
    if (!canvasState) return

    set({
      canvasStates: {
        ...state.canvasStates,
        [tabId]: {
          ...canvasState,
          viewport
        }
      }
    })
  },

  resetCanvasTab: (tabId) => {
    const state = get()
    const canvasState = state.canvasStates[tabId]
    if (!canvasState) return

    set({
      canvasStates: {
        ...state.canvasStates,
        [tabId]: {
          ...canvasState,
          expandedNoteIds: new Set(),
          depth: 1,
          viewport: { x: 0, y: 0, zoom: 1 }
        }
      }
    })
  },

  getCanvasState: (tabId) => {
    return get().canvasStates[tabId]
  },

  hasCanvasTabForNote: (noteId) => {
    return get().tabs.some(t => t.type === 'canvas' && t.noteId === noteId)
  },

  clearAllTabs: () => {
    set({
      tabs: [],
      activeTabId: null,
      canvasStates: {}
    })
  },

  updateTabTitle: (noteId, newTitle) => {
    const state = get()
    const updatedTabs = state.tabs.map(tab => {
      if (tab.type === 'editor' && tab.noteId === noteId) {
        return { ...tab, title: newTitle }
      }
      if (tab.type === 'canvas' && tab.noteId === noteId) {
        return { ...tab, title: `MindGraph: ${newTitle}` }
      }
      return tab
    })
    set({ tabs: updatedTabs })
  }
}))
