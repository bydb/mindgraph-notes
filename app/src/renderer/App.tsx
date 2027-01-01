import { effectiveModuleModel } from '../shared/localServer'
import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { useLocalSetupAutoConnect } from './utils/useLocalSetupAutoConnect'
import { ReactFlowProvider } from 'reactflow'
import { Sidebar } from './components/Sidebar/Sidebar'
import { QuickEventModal } from './components/Sidebar/QuickEventModal'
import { MarkdownEditor } from './components/Editor/MarkdownEditor'
import { BacklinksPanel } from './components/Editor/BacklinksPanel'
import { GraphCanvas } from './components/Canvas/GraphCanvas'
import { BrainConstellation } from './components/Canvas/BrainConstellation'
import { BrainIcon } from './components/BrainIcon'
import { MindGraphLogo } from './components/Shared/MindGraphLogo'
import { WorkflowCanvasView } from './components/WorkflowCanvas/WorkflowCanvasView'
import { AgentView } from './components/Agent/AgentView'
import { initNoteAgentEvents } from './stores/noteAgentStore'
import { LocalCanvas } from './components/Canvas/LocalCanvas'
import { PDFViewer } from './components/PDFViewer/PDFViewer'
import { CodeViewer } from './components/CodeViewer/CodeViewer'
import './components/CodeViewer/CodeViewer.css'
import { PluginEditorTab } from './plugins/external/PluginEditorTab'
import { ImageViewer } from './components/ImageViewer/ImageViewer'
import { OfficeViewer } from './components/OfficeViewer/OfficeViewer'
import { Terminal } from './components/Terminal/Terminal'
import { QuickSearch } from './components/QuickSearch/QuickSearch'
import { ZoteroSearch } from './components/ZoteroSearch/ZoteroSearch'
import { QuickSwitcher } from './components/QuickSwitcher/QuickSwitcher'
import { CommandPalette, type CommandAction } from './components/CommandPalette/CommandPalette'
import { COMMAND_CATALOG, type CommandId, type CommandRequirement } from '../shared/commandCatalog'
import { registerVoiceUiBridge } from './voice/uiBridge'
import { useVoiceCommandStore } from './stores/voiceCommandStore'
import { TemplatePicker } from './components/TemplatePicker/TemplatePicker'
import { TemplateSettings } from './components/TemplatePicker/TemplateSettings'
import { Settings } from './components/Settings/Settings'
import { WhatsNew } from './components/WhatsNew/WhatsNew'
import { Onboarding } from './components/Onboarding/Onboarding'
import { CloudSetupModal } from './components/Onboarding/CloudSetupModal'
import { HelpGuide } from './components/Onboarding/HelpGuide'
import { UpdateNotification } from './components/UpdateNotification/UpdateNotification'
import { UpdateDialog } from './components/UpdateDialog/UpdateDialog'
import { useUpdateStore } from './stores/updateStore'
import { VoiceStatusToast } from './components/Voice/VoiceStatusToast'
import { PresentationMode } from './components/Shared/PresentationMode'
import { QuizModal } from './components/Quiz/QuizModal'
import { FlashcardsPanel, FlashcardStudy, FlashcardEditor } from './components/Flashcards'
import { useFlashcardStore } from './stores/flashcardStore'
import { OverduePanel } from './components/OverduePanel/OverduePanel'
import { InboxPanel } from './components/InboxPanel/InboxPanel'
import { ComposeWindow } from './components/InboxPanel/ComposeWindow'
import { DashboardView } from './components/DashboardPanel/DashboardView'
import { MorningBriefing } from './components/DashboardPanel/MorningBriefing'
import { SemanticScholarPanel } from './components/SemanticScholarPanel/SemanticScholarPanel'
import { useEmailStore } from './stores/emailStore'
import { isTaskPathExcluded } from '../shared/taskFolderFilter'
import { PluginSlot } from './plugins/slots'
import { ExternalWorkspaceTab } from './plugins/external/WorkspaceTab'
import { externalRendererRegistry, useRendererRevision } from './plugins/external/rendererHostClient'
import { TagsPanel } from './components/TagsPanel/TagsPanel'
import { SmartConnectionsPanel } from './components/SmartConnectionsPanel/SmartConnectionsPanel'
import { NotesChat } from './components/NotesChat/NotesChat'
import { TabBar } from './components/TabBar/TabBar'
import { useUIStore, ACCENT_COLORS, FONT_FAMILIES, BACKGROUND_COLORS, initializeUISettings, uiSettingsReady } from './stores/uiStore'
import { usePluginEnabled } from './plugins/config'
import { useTabStore } from './stores/tabStore'
import { useTranslation } from './utils/translations'
import { useNotesStore, createNoteFromFile } from './stores/notesStore'
import { useReminderStore } from './stores/reminderStore'
import { useWorkflowStore } from './stores/workflowStore'
import { useSyncStore } from './stores/syncStore'
import { useVaultSettingsStore } from './stores/vaultSettingsStore'
import { useIsModuleEnabled } from './utils/modules'
import { getVaultTaskStats } from './utils/linkExtractor'
import { buildBrainSensors, getDayBoundsMs, loadDayLog } from './utils/brainSensors'
import './styles/index.css'
import { LlmSpeedIndicator } from './components/Shared/LlmSpeedIndicator'
import { ImpactIndicator } from './components/Shared/ImpactIndicator'
import { ComparisonView } from './components/Comparison/ComparisonView'
import { initLlmTelemetry } from './stores/llmTelemetryStore'
import { LlmPerformanceView } from './components/LlmPerformance/LlmPerformanceView'
import { isStartDecisionDue, shouldOpenAgentOnStart } from '../shared/workFocus'

type ViewMode = 'editor' | 'split' | 'canvas'

const AUTO_BRAIN_CHECK_INTERVAL_MS = 5 * 60 * 1000
const AUTO_BRAIN_RETRY_COOLDOWN_MS = 60 * 60 * 1000

function autoBrainKey(vaultPath: string): string {
  return `mindgraph:auto-brain:${vaultPath}`
}

function readAutoBrainState(vaultPath: string): { date?: string; status?: string; attemptedAt?: string; notePath?: string } {
  try {
    const raw = localStorage.getItem(autoBrainKey(vaultPath))
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function writeAutoBrainState(vaultPath: string, state: { date: string; status: string; attemptedAt: string; notePath?: string }): void {
  try {
    localStorage.setItem(autoBrainKey(vaultPath), JSON.stringify(state))
  } catch {
    // Auto-Brain ist best-effort; ein voller localStorage darf die App nicht stoeren.
  }
}

function scheduledTimePassed(dayStartMs: number, hhmm: string, now: Date): boolean {
  const [hhRaw, mmRaw] = hhmm.split(':')
  const hh = Math.max(0, Math.min(23, Number(hhRaw) || 0))
  const mm = Math.max(0, Math.min(59, Number(mmRaw) || 0))
  const scheduled = new Date(dayStartMs)
  scheduled.setHours(hh, mm, 0, 0)
  return now.getTime() >= scheduled.getTime()
}

function hasBrainNoteForDate(notes: import('../shared/types').Note[], folderPath: string, isoDate: string): boolean {
  const [year, month, day] = isoDate.split('-')
  if (!year || !month || !day) return false
  const cleanFolder = (folderPath || '800 - 🧠 brain').replace(/^\/+|\/+$/g, '')
  const dirSuffix = `${cleanFolder}/${year}/${month}/`
  return notes.some(n => {
    if (!n.path.includes(dirSuffix)) return false
    const filename = n.path.split('/').pop() || ''
    return filename === `${day}.md` || filename.startsWith(`${day} (`)
  })
}

const ViewModeButton: React.FC<{
  mode: ViewMode
  currentMode: ViewMode
  onClick: () => void
  title?: string
  label?: string
  children: React.ReactNode
}> = ({ mode, currentMode, onClick, title, label, children }) => (
  <button
    className={`view-mode-btn ${currentMode === mode ? 'active' : ''}`}
    onClick={onClick}
    data-tooltip={title}
    aria-label={title ?? label}
  >
    {children}
    {label && <span className="view-mode-label">{label}</span>}
  </button>
)

const App: React.FC = () => {
  const showTabArea = useUIStore(state => state.showTabArea)
  const { viewMode, setViewMode, toggleSidebar, sidebarVisible, splitPosition, setSplitPosition, sidebarWidth, setSidebarWidth, theme, setTheme, accentColor, backgroundColor, fontFamily, setPendingTemplateInsert, textSplitEnabled, setTextSplitEnabled, textSplitPosition, setTextSplitPosition, smartConnectionsEnabled, notesChatEnabled, flashcardsEnabled, semanticScholarEnabled, customLogo, customAccentColor, customBackgroundColorLight, customBackgroundColorDark, setHelpGuideOpen, taskExcludedFolders, taskIncludedFolders } = useUIStore()
  const { notes, vaultPath, selectNote, selectedPdfPath, selectedImagePath, selectedOfficePath, selectedOfficeType, secondarySelectedNoteId, navigateBack, navigateForward, selectedNoteId, noteSelectionNonce, viewerSelectionNonce, pdfRevision } = useNotesStore()
  const { tabs, activeTabId } = useTabStore()
  const activeTab = tabs.find(t => t.id === activeTabId)
  const { t, language } = useTranslation()
  const { startChecking, stopChecking } = useReminderStore()
  const syncEnabled = useSyncStore(state => state.syncEnabled)
  const syncStatus = useSyncStore(state => state.syncStatus)
  const [terminalVisible, setTerminalVisible] = useState(false)
  const [appVersion, setAppVersion] = useState('')
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false)
  const toolsMenuRef = useRef<HTMLDivElement>(null)
  const [quickSearchOpen, setQuickSearchOpen] = useState(false)
  // Vorbelegter Suchbegriff für den Sprachbefehl "suche nach ..." — leer bei Cmd+P.
  const [quickSearchQuery, setQuickSearchQuery] = useState('')
  const [zoteroSearchOpen, setZoteroSearchOpen] = useState(false)
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false)
  const [templateSettingsOpen, setTemplateSettingsOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsInitialTab, setSettingsInitialTab] = useState<string | undefined>(undefined)
  const [settingsInitialAnchor, setSettingsInitialAnchor] = useState<string | undefined>(undefined)
  const [overduePanelOpen, setOverduePanelOpen] = useState(false)
  const [tagsPanelOpen, setTagsPanelOpen] = useState(false)
  const [smartConnectionsOpen, setSmartConnectionsOpen] = useState(false)
  const [notesChatOpen, setNotesChatOpen] = useState(false)
  // Eigener Einstieg „Vault befragen“: öffnet den Notes-Chat (nie toggeln) und setzt den
  // Kontextmodus Vault. Der Zähler macht wiederholte Aufrufe unterscheidbar.
  const [notesChatModeRequest, setNotesChatModeRequest] = useState<{ mode: 'vault'; nonce: number } | null>(null)
  const projectRagModuleOn = useIsModuleEnabled('project-rag')
  const { isPanelOpen: flashcardsPanelOpen, setPanel: setFlashcardsPanelOpen } = useFlashcardStore()
  const [inboxPanelOpen, setInboxPanelOpen] = useState(false)
  const [agentPanelOpen, setAgentPanelOpen] = useState(false)
  const [semanticScholarOpen, setSemanticScholarOpen] = useState(false)
  const [briefingOpen, setBriefingOpen] = useState(false)
  const speechSettings = useUIStore(state => state.speech)
  const voiceCommandKind = useVoiceCommandStore(state => state.state.kind)
  const dashboardEnabled = useUIStore(state => state.dashboard.enabled)
  const openDashboardTab = useTabStore(state => state.openDashboardTab)
  const openWorkflowCanvasTab = useTabStore(state => state.openWorkflowCanvasTab)
  const openAgentTab = useTabStore(state => state.openAgentTab)
  const workFocus = useUIStore(state => state.workFocus)
  const initialVaultLoad = useNotesStore(state => state.initialVaultLoad)
  // Schwerpunkt „Agent“: einmal pro App-Start in den Agent-Tab, sobald das automatische
  // Vault-Laden abgeschlossen ist. Nie bei späterem Vault-Wechsel oder nach Umstellen der
  // Einstellung in derselben Sitzung (docs/codex-collab/schwerpunkt-beim-einrichten.md §3).
  const startDecisionMadeRef = useRef(false)
  useEffect(() => {
    if (startDecisionMadeRef.current || !isStartDecisionDue(initialVaultLoad)) return
    startDecisionMadeRef.current = true
    if (shouldOpenAgentOnStart(useUIStore.getState().workFocus, initialVaultLoad)) {
      useUIStore.getState().setViewMode('editor')
      openAgentTab()
    }
  }, [initialVaultLoad, openAgentTab])
  const openLlmPerformanceTab = useTabStore(state => state.openLlmPerformanceTab)
  const openComparisonTab = useTabStore(state => state.openComparisonTab)
  const { unreadRelevantCount } = useEmailStore()
  const emailEnabled = useUIStore(state => state.email.enabled)
  const edooboxEnabled = usePluginEnabled('edoobox')
  // Arbeitsbereich-Tabs externer Plugins (ui.workspaceTabs, API ≥0.2.3) — Kern nennt kein Plugin namentlich.
  const openPluginViewTab = useTabStore(state => state.openPluginViewTab)
  // Geladen heißt aktiv; rendererRevision → neu berechnen, sobald ein externes Plugin lädt/entlädt.
  const rendererRevision = useRendererRevision()
  const workspaceTabs = useMemo(
    () => externalRendererRegistry.listWorkspaceTabs().map(t => ({ pluginId: t.pluginId, viewId: t.tabId, label: t.label, icon: t.icon })),
    [rendererRevision]
  )
  const workflowCanvasEnabled = useUIStore(state => state.workflowCanvasEnabled)
  const brainLensActive = useUIStore(state => state.brainLensActive)
  const editorShowBacklinks = useUIStore(state => state.editorShowBacklinks)
  const transportTitlebarButtonVisible = useUIStore(
    state => state.transport.enabled && state.transport.showTitlebarButton
  )
  const transportEnabled = useUIStore(state => state.transport.enabled)
  const zoteroModuleEnabled = useUIStore(state => state.zoteroEnabled)
  const vaultReadwiseActive = useVaultSettingsStore(state => state.features.readwise)
  const vaultEmailActive = useVaultSettingsStore(state => state.features.email)
  const vaultWorkflowCanvasActive = useIsModuleEnabled('workflow-canvas')
  const vaultSettingsLoaded = useVaultSettingsStore(state => state.isLoaded)
  const [pendingNoteTitle, setPendingNoteTitle] = useState<string | null>(null)

  // Helper to switch right panel - clicking opens that panel and closes others
  const switchRightPanel = useCallback((panel: 'overdue' | 'tags' | 'smartConnections' | 'notesChat' | 'flashcards' | 'inbox' | 'agent' | 'semanticScholar') => {
    const isCurrentlyOpen =
      panel === 'overdue' ? overduePanelOpen :
      panel === 'tags' ? tagsPanelOpen :
      panel === 'smartConnections' ? smartConnectionsOpen :
      panel === 'notesChat' ? notesChatOpen :
      panel === 'flashcards' ? flashcardsPanelOpen :
      panel === 'inbox' ? inboxPanelOpen :
      panel === 'agent' ? agentPanelOpen :
      panel === 'semanticScholar' ? semanticScholarOpen : false

    // Close all panels
    setOverduePanelOpen(false)
    setTagsPanelOpen(false)
    setSmartConnectionsOpen(false)
    setNotesChatOpen(false)
    setFlashcardsPanelOpen(false)
    setInboxPanelOpen(false)
    setAgentPanelOpen(false)
    setSemanticScholarOpen(false)

    // If the panel wasn't open, open it
    if (!isCurrentlyOpen) {
      switch (panel) {
        case 'overdue': setOverduePanelOpen(true); break
        case 'tags': setTagsPanelOpen(true); break
        case 'smartConnections': setSmartConnectionsOpen(true); break
        case 'notesChat': setNotesChatOpen(true); break
        case 'flashcards': setFlashcardsPanelOpen(true); break
        case 'inbox': setInboxPanelOpen(true); break
        case 'agent': setAgentPanelOpen(true); break
        case 'semanticScholar': setSemanticScholarOpen(true); break
      }
    }
  }, [overduePanelOpen, tagsPanelOpen, smartConnectionsOpen, notesChatOpen, flashcardsPanelOpen, setFlashcardsPanelOpen, inboxPanelOpen, agentPanelOpen, semanticScholarOpen])

  // „Vault befragen“: Panel nur öffnen, nie toggeln (Hand-off-Lehre aus dem Workflow-Canvas),
  // dann den Kontextmodus Vault anfordern.
  const openVaultChat = useCallback(() => {
    setOverduePanelOpen(false)
    setTagsPanelOpen(false)
    setSmartConnectionsOpen(false)
    setFlashcardsPanelOpen(false)
    setInboxPanelOpen(false)
    setAgentPanelOpen(false)
    setSemanticScholarOpen(false)
    setNotesChatOpen(true)
    setNotesChatModeRequest(prev => ({ mode: 'vault', nonce: (prev?.nonce ?? 0) + 1 }))
  }, [setFlashcardsPanelOpen])

  // Notiz-Agent: Fortschritts- und Ergebnis-Events genau EINMAL pro Fenster abonnieren.
  // preload setzt die Hörer mit removeAllListeners — mehrere Abonnenten würden sich
  // gegenseitig abmelden (Macher-Leiste UND Agent-Tab hören über den Store mit).
  useEffect(() => {
    initNoteAgentEvents()
  }, [])

  // Leistungsdaten der Modell-Läufe abonnieren. Anders als die Notiz-Agent-Events
  // meldet preload hier mit removeListener ab, mehrere Abonnenten wären also
  // unkritisch — die Aufräumfunktion wird trotzdem zurückgegeben.
  useEffect(() => initLlmTelemetry(), [])
  // llama.cpp-Einrichtung: nach dem stundenlangen ersten Download von selbst verbinden.
  useLocalSetupAutoConnect()

  // Werkzeuge-Überlaufmenü: bei Klick außerhalb schließen.
  useEffect(() => {
    if (!toolsMenuOpen) return
    const onDocClick = (e: MouseEvent) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target as Node)) {
        setToolsMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [toolsMenuOpen])

  const workspaceRef = useRef<HTMLDivElement>(null)
  const contentAreaRef = useRef<HTMLDivElement>(null)
  const isDraggingRef = useRef(false)
  const isSidebarDraggingRef = useRef(false)
  const isTextSplitDraggingRef = useRef(false)

  // Link-Count und Task-Stats verzögert berechnen für schnelleren UI-Start
  const [linkCount, setLinkCount] = useState(0)
  const [taskStats, setTaskStats] = useState<ReturnType<typeof getVaultTaskStats>>({
    total: 0, completed: 0, open: 0, critical: 0, overdue: 0
  })

  // Globaler Drag-Default-Killer für Datei-Drops auf das App-Fenster.
  // Ohne diesen Handler öffnet macOS bei jedem Drop, der nicht von einem spezifischen
  // Component-Handler abgefangen wird, die Datei via Quick Look / Vorschau-App.
  // Spezifische Handler (FileTree, CodeMirror imageHandling, Preview-Drop) bleiben
  // unverändert wirksam — sie laufen in capture-Phase davor und können das Event übernehmen.
  useEffect(() => {
    const killDefault = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault()
      }
    }
    window.addEventListener('dragover', killDefault)
    window.addEventListener('drop', killDefault)
    return () => {
      window.removeEventListener('dragover', killDefault)
      window.removeEventListener('drop', killDefault)
    }
  }, [])

  useEffect(() => {
    if (notes.length === 0) {
      setLinkCount(0)
      setTaskStats({ total: 0, completed: 0, open: 0, critical: 0, overdue: 0 })
      return
    }

    // Verzögert berechnen damit UI sofort nutzbar ist
    const timer = setTimeout(() => {
      // Link-Count
      const count = notes.reduce((acc, note) => acc + note.outgoingLinks.length, 0)
      setLinkCount(count)

      // Task-Stats (ausgeschlossene Ordner filtern, Include-Overrides beachten)
      const filteredNotes = taskExcludedFolders.length > 0
        ? notes.filter(n => !isTaskPathExcluded(n.path, taskExcludedFolders, taskIncludedFolders))
        : notes
      const stats = getVaultTaskStats(filteredNotes)
      setTaskStats(stats)
    }, 100) // Kurze Verzögerung, UI first

    return () => clearTimeout(timer)
  }, [notes, taskExcludedFolders, taskIncludedFolders])

  // title → data-tooltip Konvertierung (verhindert doppelte native Tooltips).
  // Die Titelleiste braucht das nicht: ihre Knöpfe setzen data-tooltip und
  // aria-label direkt, damit dynamische Texte (Sprachbefehl, Aufgaben-Zähler)
  // und Sprachwechsel sofort im Tooltip ankommen.
  useEffect(() => {
    const convert = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest('[title]') as HTMLElement | null
      if (el && el.title) {
        el.dataset.tooltip = el.title
        el.removeAttribute('title')
      }
    }
    document.addEventListener('mouseover', convert, true)
    return () => document.removeEventListener('mouseover', convert, true)
  }, [])

  // Deep-Links aus HelpGuide/Briefing: Settings-Tab öffnen, Briefing anzeigen
  useEffect(() => {
    const handleOpenSettings = (e: Event) => {
      const detail = (e as CustomEvent<{ tab?: string; anchor?: string }>).detail
      if (detail?.tab) setSettingsInitialTab(detail.tab)
      setSettingsInitialAnchor(detail?.anchor)
      setSettingsOpen(true)
    }
    const handleShowBriefing = () => setBriefingOpen(true)
    window.addEventListener('mindgraph:openSettings', handleOpenSettings)
    window.addEventListener('mindgraph:showBriefing', handleShowBriefing)
    return () => {
      window.removeEventListener('mindgraph:openSettings', handleOpenSettings)
      window.removeEventListener('mindgraph:showBriefing', handleShowBriefing)
    }
  }, [])

  // UI-Settings beim App-Start laden + Onboarding prüfen
  useEffect(() => {
    const init = async () => {
      // RAM-Abfrage (unabhängiger IPC) parallel zum Settings-Load starten, statt
      // sequentiell danach — spart einen Roundtrip beim Start.
      const memPromise = window.electronAPI.getSystemMemory().catch(() => null)
      await initializeUISettings()

      // Weak-HW-Erkennung: System-RAM ermitteln. Wird (a) im Store gehalten für die
      // Modell-RAM-Warnung an den Pickern und (b) auf <16 GB EINMALIG zum Schonmodus
      // genutzt. `lowPowerModeAutoApplied` verhindert, dass ein bewusstes Aus-Schalten
      // überschrieben wird — kein stiller Modell-Tausch.
      try {
        const {
          email, setEmail, setSystemTotalRamGb,
          setBrain, setPdfCompanionEnabled, setSmartConnectionsRerankerEnabled, setReadwise
        } = useUIStore.getState()
        const mem = await memPromise
        if (mem && mem.totalGB > 0) {
          setSystemTotalRamGb(mem.totalGB)
          if (!email.lowPowerModeAutoApplied) {
            if (mem.totalGB < 16) {
              console.log(`[WeakHW] ${mem.totalGB} GB RAM erkannt → Schonmodus aktiviert (einmalig).`)
              setEmail({ lowPowerMode: true, lowPowerModeAutoApplied: true })

              // ≤8 GB: zusätzlich RAM-hungrige, nicht-kritische Features einmalig
              // konservativer voreinstellen. Gegated über dieselbe einmalige Marke
              // (`lowPowerModeAutoApplied`) — der User kann jederzeit wieder einschalten,
              // ohne dass es beim nächsten Start zurückgesetzt wird.
              if (mem.totalGB <= 8) {
                console.log(`[WeakHW] ${mem.totalGB} GB RAM → aggressiver Sparmodus (PDF-Companion, Brain-Auto, LLM-Reranker aus; Readwise-Intervall hoch).`)
                setPdfCompanionEnabled(false)
                setBrain({ autoConsolidateEnabled: false })
                setSmartConnectionsRerankerEnabled(false)
                setReadwise({ autoSyncInterval: 120 })
              }
            } else {
              setEmail({ lowPowerModeAutoApplied: true })
            }
          }
        }
      } catch { /* Speicher-Abfrage fehlgeschlagen — ignorieren */ }

      // Nach dem Laden prüfen ob Onboarding abgeschlossen ist
      const { onboardingCompleted, setOnboardingOpen, dashboard } = useUIStore.getState()
      if (!onboardingCompleted) {
        setOnboardingOpen(true)
        return
      }
      // Morning Briefing: einmal pro Tag, nur wenn aktiviert und Vault bereit
      const todayIso = new Date().toISOString().slice(0, 10)
      if (dashboard.enabled && dashboard.briefingEnabled && dashboard.lastBriefingDate !== todayIso) {
        // Kleine Verzögerung, damit Notes/Emails erst laden
        setTimeout(() => setBriefingOpen(true), 1500)
      }
    }
    init()
  }, [])

  // Sync-Config per Vault laden (bei Vault-Wechsel: alte Verbindung trennen, neue Config laden)
  useEffect(() => {
    if (vaultPath) {
      useSyncStore.getState().loadForVault(vaultPath)
      useVaultSettingsStore.getState().loadForVault(vaultPath)
    }
  }, [vaultPath])

  // Readwise Auto-Sync (nur wenn im Vault aktiviert)
  useEffect(() => {
    const { readwise } = useUIStore.getState()
    if (!readwise.enabled || !readwise.autoSync || !readwise.apiKey || !vaultPath) return
    if (!vaultSettingsLoaded || !vaultReadwiseActive) return

    const intervalMs = readwise.autoSyncInterval * 60 * 1000
    console.log(`[Readwise] Auto-sync enabled, interval: ${readwise.autoSyncInterval}min`)

    const doSync = async () => {
      const currentState = useUIStore.getState().readwise
      if (!currentState.enabled || !currentState.autoSync || !currentState.apiKey) return

      console.log('[Readwise] Auto-sync triggered')
      try {
        const result = await window.electronAPI.readwiseSync(
          currentState.apiKey,
          currentState.syncFolder,
          vaultPath,
          currentState.lastSyncedAt || undefined,
          currentState.syncCategories
        )
        if (result.success && result.stats) {
          useUIStore.getState().setReadwise({ lastSyncedAt: new Date().toISOString() })
          console.log(`[Readwise] Auto-sync complete: ${result.stats.new} new, ${result.stats.updated} updated`)

          // Synced-Dateien in den NotesStore laden
          if ((result.stats.new > 0 || result.stats.updated > 0) && result.syncedFiles?.length) {
            try {
              const newTree = await window.electronAPI.readDirectory(vaultPath)
              useNotesStore.getState().setFileTree(newTree)
              const contents = await window.electronAPI.readFilesBatch(vaultPath, result.syncedFiles)
              for (const relativePath of result.syncedFiles) {
                const content = contents[relativePath]
                if (!content) continue
                const note = await createNoteFromFile(`${vaultPath}/${relativePath}`, relativePath, content)
                useNotesStore.getState().addNote(note)
              }
              console.log(`[Readwise] ${result.syncedFiles.length} Notizen in Store geladen`)
            } catch (e) {
              console.error('[Readwise] Store-Update nach Auto-Sync failed:', e)
            }
          }
        }
      } catch (error) {
        console.error('[Readwise] Auto-sync error:', error)
      }
    }

    // Initial sync nach 10s Verzögerung
    const initialTimer = setTimeout(doSync, 10000)
    const interval = setInterval(doSync, intervalMs)

    return () => {
      clearTimeout(initialTimer)
      clearInterval(interval)
    }
  }, [vaultPath, vaultSettingsLoaded, vaultReadwiseActive])

  // Mailbestand des vorigen Vaults leeren, auch wenn Mail im neuen ausgeschaltet ist: Dashboard und
  // Tagesabschluss lesen ihn ohne eigene Prüfung. Muss vor dem Laden darunter stehen.
  useEffect(() => {
    if (vaultPath) useEmailStore.getState().enterVault(vaultPath)
  }, [vaultPath])

  // Email: Setup + Laden beim Vault-Start + Auto-Fetch (nur wenn im Vault aktiviert)
  useEffect(() => {
    if (!emailEnabled || !vaultPath) return
    if (!vaultSettingsLoaded || !vaultEmailActive) return
    // Direkt nach einem Wechsel tragen die Werte aus dem Render noch den Schalter des VORIGEN Vaults.
    // Ohne diese Prüfung bekam ein Vault mit ausgeschalteter Mail Ordner und Instruktions-Notiz.
    const fresh = useVaultSettingsStore.getState()
    if (fresh.currentVaultPath !== vaultPath || !fresh.isLoaded || !fresh.features.email) return

    // Setup: Ordner + Instruktions-Notiz erstellen (idempotent)
    useEmailStore.getState().setupEmail(vaultPath)

    // Emails laden
    useEmailStore.getState().loadEmails(vaultPath)

    // Auto-Fetch
    const { email } = useUIStore.getState()
    const intervalMs = email.fetchIntervalMinutes * 60 * 1000

    const doFetch = async () => {
      const currentSettings = useUIStore.getState().email
      if (!currentSettings.enabled || currentSettings.accounts.length === 0) return
      console.log('[Email] Auto-fetch triggered')
      await useEmailStore.getState().fetchEmails(vaultPath)
    }

    // Initial fetch nach 15s
    const initialTimer = setTimeout(doFetch, 15000)
    const interval = setInterval(doFetch, intervalMs)

    return () => {
      clearTimeout(initialTimer)
      clearInterval(interval)
    }
  }, [vaultPath, emailEnabled, vaultSettingsLoaded, vaultEmailActive])

  // Brain: automatischer Tagesabschluss. Läuft app-weit, nicht nur wenn das
  // Dashboard offen ist. Die Sensoren leben im Renderer (contextMemory +
  // Notes/Emails), der eigentliche Write bleibt im Main-Prozess.
  const autoBrainRunningRef = useRef(false)
  useEffect(() => {
    if (!vaultPath) return

    const runIfDue = async () => {
      if (autoBrainRunningRef.current) return
      const state = useUIStore.getState()
      const currentVaultPath = useNotesStore.getState().vaultPath
      if (!currentVaultPath) return
      const brain = state.brain
      if (!brain.autoConsolidateEnabled) return
      if (!state.ollama.enabled) return
      const model = effectiveModuleModel({ backend: state.ollama.backend, override: state.ollama.moduleModelOverrides?.brain, selected: state.ollama.selectedModel })
      if (!model) return

      const now = new Date()
      const { startMs, endMs, isoDate } = getDayBoundsMs(now)
      const schedule = brain.autoConsolidateTime || '21:30'
      if (!scheduledTimePassed(startMs, schedule, now)) return

      const folderPath = brain.folderPath || '800 - 🧠 brain'
      const currentNotes = useNotesStore.getState().notes
      if (hasBrainNoteForDate(currentNotes, folderPath, isoDate)) {
        writeAutoBrainState(currentVaultPath, {
          date: isoDate,
          status: 'exists',
          attemptedAt: now.toISOString()
        })
        return
      }
      const [year, month, day] = isoDate.split('-')
      const expectedRel = `${folderPath.replace(/^\/+|\/+$/g, '')}/${year}/${month}/${day}.md`
      try {
        await window.electronAPI.readFile(`${currentVaultPath}/${expectedRel}`)
        writeAutoBrainState(currentVaultPath, {
          date: isoDate,
          status: 'exists',
          attemptedAt: now.toISOString(),
          notePath: `${currentVaultPath}/${expectedRel}`
        })
        return
      } catch {
        // Keine Hauptdatei vorhanden; die Automatik darf fortfahren.
      }

      const previous = readAutoBrainState(currentVaultPath)
      if (previous.date === isoDate && (previous.status === 'success' || previous.status === 'exists')) return
      if (previous.date === isoDate && previous.attemptedAt) {
        const lastAttempt = new Date(previous.attemptedAt).getTime()
        if (Number.isFinite(lastAttempt) && now.getTime() - lastAttempt < AUTO_BRAIN_RETRY_COOLDOWN_MS) return
      }

      autoBrainRunningRef.current = true
      try {
        const mailState = useEmailStore.getState()
        const emails = mailState.emailsVaultPath === currentVaultPath ? mailState.emails : []
        const dayLog = await loadDayLog(currentVaultPath, startMs, endMs)
        const { sensors, hasContent } = buildBrainSensors({
          notes: currentNotes,
          emails,
          vaultPath: currentVaultPath,
          dayStartMs: startMs,
          dayEndMs: endMs,
          dayLog,
          dailyNote: {
            folderPath: state.dailyNote.folderPath,
            dateFormat: state.dailyNote.dateFormat
          }
        })
        if (!hasContent) {
          writeAutoBrainState(currentVaultPath, { date: isoDate, status: 'empty', attemptedAt: now.toISOString() })
          return
        }

        writeAutoBrainState(currentVaultPath, { date: isoDate, status: 'running', attemptedAt: now.toISOString() })
        const result = await window.electronAPI.brainConsolidateDay({
          vaultPath: currentVaultPath,
          folderPath,
          date: isoDate,
          generatedAtIso: new Date().toISOString(),
          model,
          language: state.language,
          sensors
        })

        if (result.success && result.notePath) {
          writeAutoBrainState(currentVaultPath, {
            date: isoDate,
            status: 'success',
            attemptedAt: new Date().toISOString(),
            notePath: result.notePath
          })
          try {
            const relativePath = result.notePath.startsWith(currentVaultPath)
              ? result.notePath.slice(currentVaultPath.length + 1)
              : result.notePath
            const content = await window.electronAPI.readFile(result.notePath)
            const note = await createNoteFromFile(result.notePath, relativePath, content)
            useNotesStore.getState().addNote(note)
            const tree = await window.electronAPI.readDirectory(currentVaultPath)
            useNotesStore.getState().setFileTree(tree)
          } catch (error) {
            console.warn('[Brain] Auto-Tagesabschluss gespeichert, Store-Update fehlgeschlagen:', error)
          }
          console.log(`[Brain] Automatischer Tagesabschluss gespeichert: ${result.notePath}`)
        } else {
          writeAutoBrainState(currentVaultPath, {
            date: isoDate,
            status: 'error',
            attemptedAt: new Date().toISOString()
          })
          console.warn('[Brain] Automatischer Tagesabschluss fehlgeschlagen:', result.error)
        }
      } catch (error) {
        writeAutoBrainState(currentVaultPath, {
          date: isoDate,
          status: 'error',
          attemptedAt: new Date().toISOString()
        })
        console.warn('[Brain] Automatischer Tagesabschluss fehlgeschlagen:', error)
      } finally {
        autoBrainRunningRef.current = false
      }
    }

    const initialTimer = setTimeout(runIfDue, 30000)
    const interval = setInterval(runIfDue, AUTO_BRAIN_CHECK_INTERVAL_MS)
    return () => {
      clearTimeout(initialTimer)
      clearInterval(interval)
    }
  }, [vaultPath])

  // (edoobox-Events/Verbindung lädt jetzt das AgentPanel selbst beim Mount — die Logik wanderte
  // mit der Plugin-Vertikale aus dem Core, siehe src/plugins/edoobox/renderer/AgentPanel.tsx.)

  // Workflow-Zeitplan-Trigger (Layer F): tab-unabhängiger Timer. Prüft alle 60s, ob der
  // persistierte Workflow einen fälligen schedule.timer-Trigger hat (lädt direkt von Platte,
  // funktioniert also auch, wenn der Canvas-Tab nie geöffnet wurde). Nur bei aktivem Modul.
  useEffect(() => {
    if (!workflowCanvasEnabled || !vaultPath) return
    const tick = () => { useWorkflowStore.getState().runScheduledIfDue(vaultPath) }
    const initial = setTimeout(tick, 8000) // einmal kurz nach App-Start
    const iv = setInterval(tick, 60 * 1000)
    return () => { clearTimeout(initial); clearInterval(iv) }
  }, [workflowCanvasEnabled, vaultPath])

  // Updater: Zustand aus dem Main spiegeln (ein Abonnement für Dialog und Hinweisleiste).
  useEffect(() => useUpdateStore.getState().init(), [])

  // Update-Checker & What's New beim App-Start
  useEffect(() => {
    const checkVersionAndUpdates = async () => {
      try {
        // 1. Aktuelle Version holen
        const currentVersion = await window.electronAPI.getAppVersion()
        setAppVersion(currentVersion)
        const { lastSeenVersion, setLastSeenVersion, setWhatsNewOpen } = useUIStore.getState()

        console.log('[App] Current version:', currentVersion, 'Last seen:', lastSeenVersion)

        // 2. What's New zeigen wenn neue Version (aber nicht beim allerersten Start)
        if (lastSeenVersion && currentVersion !== lastSeenVersion) {
          console.log('[App] New version detected, showing What\'s New')
          setWhatsNewOpen(true)
        }

        // Beim allerersten Start die Version setzen ohne Modal zu zeigen
        if (!lastSeenVersion) {
          setLastSeenVersion(currentVersion)
        }

        // 3. Update-Prüfung nach 5 s (im Hintergrund) — abschaltbar in den Einstellungen,
        // zentral per MINDGRAPH_DISABLE_UPDATE_CHECK (dann verweigert ohnehin der Main-Prozess).
        // Erst nach dem Laden der Einstellungen entscheiden und vor der Anfrage erneut prüfen —
        // sonst galt bei langsamem Laden noch der Default „an“ (Codex F04).
        // Die Prüfung lädt nichts: sie führt nur zum Hinweis (Ausnahme Sicherheitsupdates, im Main).
        // Ob sie in diesem Lauf schon gelaufen ist, weiß der Main — ein neu geladenes Fenster
        // löst sie nicht noch einmal aus.
        const updateCheckAllowed = () =>
          useUIStore.getState().updateCheckOnStart !== false && !window.electronAPI.updateCheckDisabledByAdmin
        await uiSettingsReady
        if (updateCheckAllowed()) setTimeout(() => {
          if (!updateCheckAllowed()) return
          void useUpdateStore.getState().check('startup')
        }, 5000)
      } catch (error) {
        console.error('[App] Version check failed:', error)
      }
    }

    // Kurze Verzögerung damit UI erst fertig laden kann
    const timer = setTimeout(checkVersionAndUpdates, 1000)
    return () => clearTimeout(timer)
  }, [])

  // Reminder-System starten - verzögert um UI nicht zu blockieren
  useEffect(() => {
    if (notes.length === 0) return

    // 2 Sekunden warten bis UI geladen ist, dann Reminders starten
    const timer = setTimeout(() => {
      startChecking(notes)
    }, 2000)

    return () => {
      clearTimeout(timer)
      stopChecking()
    }
  }, [notes, startChecking, stopChecking])

  // Notification-Klick Handler: Notiz auswählen wenn User auf Notification klickt
  useEffect(() => {
    window.electronAPI.onNotificationClicked((noteId: string) => {
      console.log('[App] Notification clicked, selecting note:', noteId)
      selectNote(noteId)
    })
  }, [selectNote])

  // Transport: Notiz öffnen wenn via Quick Capture erstellt
  useEffect(() => {
    window.electronAPI.onTransportNoteCreated(async ({ relativePath }: { relativePath: string }) => {
      const currentVaultPath = useNotesStore.getState().vaultPath
      if (!currentVaultPath) return

      try {
        const content = await window.electronAPI.readFile(`${currentVaultPath}/${relativePath}`)
        const note = await createNoteFromFile(`${currentVaultPath}/${relativePath}`, relativePath, content)
        useNotesStore.getState().addNote(note)
        const tree = await window.electronAPI.readDirectory(currentVaultPath)
        useNotesStore.getState().setFileTree(tree)
      } catch (error) {
        console.error('[Transport] Store-Update nach Schnellerfassung fehlgeschlagen:', error)
      }
    })

    window.electronAPI.onTransportOpenNote((relativePath: string) => {
      // Kurz warten, damit der File Watcher die Datei erkennen kann
      const trySelect = (retries = 0): void => {
        const note = useNotesStore.getState().getNoteByPath(relativePath)
        if (note) {
          useNotesStore.getState().selectNote(note.id)
        } else if (retries < 10) {
          setTimeout(() => trySelect(retries + 1), 200)
        }
      }
      trySelect()
    })
  }, [])

  // Tab-System: Bidirektionaler Sync zwischen Tabs und Notiz-Auswahl
  // Verwendet getState() um Loops zu vermeiden
  const syncTabsWithNotes = useCallback(() => {
    const { selectedNoteId: currentNoteId } = useNotesStore.getState()
    const { tabs: currentTabs, activeTabId: currentActiveTabId } = useTabStore.getState()

    const activeTab = currentTabs.find(t => t.id === currentActiveTabId)

    // Wenn aktiver Tab eine Notiz ist, die nicht ausgewählt ist → Notiz auswählen
    if (activeTab?.type === 'editor' && activeTab.noteId !== currentNoteId) {
      useNotesStore.getState().selectNote(activeTab.noteId, false)
    }
  }, [])

  // Wenn activeTabId sich ändert → sync
  useEffect(() => {
    if (activeTabId) {
      syncTabsWithNotes()
    }
  }, [activeTabId, syncTabsWithNotes])

  // Wenn Notiz ausgewählt wird → Tab öffnen/aktivieren (direkter Zugriff ohne Loop)
  // Wichtig: `notes` ist als Dependency drin, damit ein gerade geladenes Note-Objekt nicht
  // verpasst wird. Aber dadurch feuert der Effect ALSO bei jedem `setNotes(...)` — z.B. wenn
  // der DashboardView beim Mount den Vault frisch lädt. War selectedNoteId zu dem Zeitpunkt
  // noch gesetzt (letzte geöffnete Notiz), riss `openEditorTab` den User vom Dashboard zurück
  // in den Editor — sah aus wie ein Dashboard-Crash. Daher: wenn sich selectedNoteId seit dem
  // letzten Lauf nicht geändert hat, ist der Re-Run nur ein notes-Update — dann darf ein
  // bewusst aktiver Non-Editor-Tab (Dashboard, Canvas, Code) nicht überschrieben werden.
  // Nur Auswahl und Verlauf erhöhen die Nonce. Eine neue ID durch
  // Verschieben darf keinen verdeckten Editor aktivieren.
  const lastSelectionNonceRef = useRef(0)
  useEffect(() => {
    const selectionChanged = lastSelectionNonceRef.current !== noteSelectionNonce
    lastSelectionNonceRef.current = noteSelectionNonce
    if (!selectedNoteId) return

    const { tabs: currentTabs, activeTabId: currentActiveTabId, openEditorTab: openTab } = useTabStore.getState()

    // Prüfen ob Tab für diese Notiz schon aktiv ist
    const existingTab = currentTabs.find(t => t.type === 'editor' && t.noteId === selectedNoteId)
    if (existingTab && existingTab.id === currentActiveTabId) {
      return // Schon aktiv, nichts tun
    }

    // Re-Run nur wegen notes-Update? Aktiven Non-Editor-Tab nicht überschreiben.
    if (!selectionChanged) {
      const activeTab = currentTabs.find(t => t.id === currentActiveTabId)
      if (activeTab && activeTab.type !== 'editor') return
    }

    const selectedNote = notes.find(n => n.id === selectedNoteId)
    if (selectedNote) {
      openTab(selectedNoteId, selectedNote.title)
    }
  }, [selectedNoteId, noteSelectionNonce, notes])

  // PDF/Bild/Office haben — anders als .md — KEINEN eigenen Tab; sie sind nur
  // notesStore-State (selectedPdfPath/…). Die Haupt-Render-Kette (s. unten) prüft
  // aber Dashboard-/Workflow-/Code-Tabs ZUERST und erreicht den Viewer-Zweig nicht,
  // solange so ein Tab aktiv ist → Klick auf ein PDF/PNG täte scheinbar nichts.
  // .md entkommt dem Schatten, weil es einen Editor-Tab aktiv macht (Effekt oben).
  // Symmetrisch dazu: bei NEUER Viewer-Auswahl aus einem verdeckenden Tab heraus auf
  // einen Editor-Tab schalten (sonst keinen aktiven Tab), damit der Viewer sichtbar wird.
  const lastViewerSelectionRef = useRef(0)
  useEffect(() => {
    if (lastViewerSelectionRef.current === viewerSelectionNonce) return
    lastViewerSelectionRef.current = viewerSelectionNonce
    if (!selectedPdfPath && !selectedImagePath && !selectedOfficePath) return

    const { tabs: currentTabs, activeTabId: currentActiveTabId, setActiveTab } = useTabStore.getState()
    const activeTab = currentTabs.find(t => t.id === currentActiveTabId)
    const shadowsViewer = !!activeTab && (
      activeTab.type === 'dashboard' || activeTab.type === 'workflow-canvas' || activeTab.type === 'code' ||
      activeTab.type === 'plugin-editor' || activeTab.type === 'plugin-view' || activeTab.type === 'agent' || activeTab.type === 'llm-performance' ||
      activeTab.type === 'comparison'
    )
    if (!shadowsViewer) return // Viewer ist bereits sichtbar — nichts tun

    // Zuletzt geöffneten Editor-Tab bevorzugen; existiert keiner, gar keinen Tab aktiv
    // lassen (activeTab undefined → Kette fällt zum Viewer-Zweig durch).
    const editorTab = [...currentTabs].reverse().find(t => t.type === 'editor')
    if (editorTab) setActiveTab(editorTab.id)
    else useTabStore.setState({ activeTabId: null })
  }, [selectedPdfPath, selectedImagePath, selectedOfficePath, viewerSelectionNonce])

  // Theme auf document anwenden
  useEffect(() => {
    const root = document.documentElement
    if (theme === 'system') {
      root.removeAttribute('data-theme')
    } else {
      root.setAttribute('data-theme', theme)
    }
  }, [theme])

  // UI-Sprache auf <html lang> spiegeln: Silbentrennung und Screenreader folgen ihr, und Renderer-
  // Plugins (Excalidraw) lesen daraus ihre Oberflächensprache — die Plugin-API kennt keine Sprache.
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  // Akzentfarbe auf document anwenden
  useEffect(() => {
    const root = document.documentElement
    if (accentColor === 'ink') {
      // Ink accent is theme-adaptive: defer to the per-theme CSS tokens
      // (#111 on light, near-white on dark) by clearing inline overrides.
      root.style.removeProperty('--accent-color')
      root.style.removeProperty('--accent-hover')
      root.style.removeProperty('--accent-subtle')
    } else if (accentColor === 'custom') {
      root.style.setProperty('--accent-color', customAccentColor)
      root.style.setProperty('--accent-hover', customAccentColor)
      root.style.setProperty('--accent-subtle', `${customAccentColor}20`)
    } else {
      const colors = ACCENT_COLORS[accentColor]
      root.style.setProperty('--accent-color', colors.color)
      root.style.setProperty('--accent-hover', colors.hover)
      root.style.setProperty('--accent-subtle', `${colors.color}20`)
    }
  }, [accentColor, customAccentColor])

  // Schriftart auf document anwenden
  useEffect(() => {
    const root = document.documentElement
    const font = FONT_FAMILIES[fontFamily]
    root.style.setProperty('--font-family', font.value)
  }, [fontFamily])

  // Hintergrundfarbe auf document anwenden
  useEffect(() => {
    const root = document.documentElement
    if (backgroundColor === 'custom') {
      root.style.setProperty('--bg-primary-custom', customBackgroundColorLight)
      root.style.setProperty('--bg-primary-custom-dark', customBackgroundColorDark)
    } else {
      const bg = BACKGROUND_COLORS[backgroundColor]
      root.style.setProperty('--bg-primary-custom', bg.light)
      root.style.setProperty('--bg-primary-custom-dark', bg.dark)
    }
  }, [backgroundColor, customBackgroundColorLight, customBackgroundColorDark])

  // Quick Switcher: Notiz erstellen
  const handleCreateNoteFromSwitcher = useCallback((title: string) => {
    setPendingNoteTitle(title)
    setTemplatePickerOpen(true)
  }, [])

  // Template ausgewählt: Neue Notiz erstellen ODER in aktuelle Notiz einfügen
  const handleTemplateSelect = useCallback(async (content: string, cursorPosition?: number) => {
    // Fall 1: Neue Notiz erstellen (von Quick Switcher)
    if (pendingNoteTitle && vaultPath) {
      const fileName = `${pendingNoteTitle}.md`
      const filePath = `${vaultPath}/${fileName}`

      try {
        await window.electronAPI.writeFile(filePath, content)
        // Notiz wird automatisch über FileWatcher erkannt
        setTimeout(() => {
          const note = notes.find(n => n.title === pendingNoteTitle)
          if (note) {
            selectNote(note.id)
          }
        }, 200)
      } catch (error) {
        console.error('Fehler beim Erstellen der Notiz:', error)
      }

      setPendingNoteTitle(null)
      return
    }

    // Fall 2: In aktuelle Notiz einfügen (Cmd+Shift+T alleine)
    setPendingTemplateInsert({ content, cursorPosition })
  }, [pendingNoteTitle, vaultPath, notes, selectNote, setPendingTemplateInsert])

  // Globale Keyboard Shortcuts
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Cmd+Shift+P / Ctrl+Shift+P für die Befehls-Palette (Aktionen statt Notizen)
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault()
        e.stopPropagation()
        setCommandPaletteOpen(true)
        return
      }
      // Cmd+P / Ctrl+P für Schnellsuche
      if ((e.metaKey || e.ctrlKey) && e.key === 'p' && !e.shiftKey) {
        e.preventDefault()
        setQuickSearchQuery('')
        setQuickSearchOpen(true)
      }
      // Cmd+Shift+Z / Ctrl+Shift+Z für Zotero-Suche (nur wenn Modul aktiv)
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'z') {
        if (!useUIStore.getState().zoteroEnabled) return
        e.preventDefault()
        setZoteroSearchOpen(true)
      }
      // Cmd+K / Ctrl+K für Quick Switcher (wie VS Code, Slack)
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        e.stopPropagation()
        setQuickSwitcherOpen(true)
      }
      // Cmd+Shift+T / Ctrl+Shift+T für Template Picker
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault()
        setTemplatePickerOpen(true)
      }
      // Cmd+, für Einstellungen (wie bei macOS üblich)
      if ((e.metaKey || e.ctrlKey) && e.key === ',' && !e.shiftKey) {
        e.preventDefault()
        e.stopPropagation()
        setSettingsOpen(true)
      }
      // Cmd+Shift+, für Template-Einstellungen (Legacy)
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === ',') {
        e.preventDefault()
        e.stopPropagation()
        setSettingsOpen(true) // Öffnet jetzt auch Settings
      }
      // Cmd+[ / Ctrl+[ für Navigation zurück (wie Browser)
      if ((e.metaKey || e.ctrlKey) && e.key === '[' && !e.shiftKey) {
        e.preventDefault()
        e.stopPropagation()
        navigateBack()
      }
      // Cmd+] / Ctrl+] für Navigation vorwärts (wie Browser)
      if ((e.metaKey || e.ctrlKey) && e.key === ']' && !e.shiftKey) {
        e.preventDefault()
        e.stopPropagation()
        navigateForward()
      }
      // Cmd+W / Ctrl+W für Tab schließen
      if ((e.metaKey || e.ctrlKey) && e.key === 'w' && !e.shiftKey) {
        e.preventDefault()
        e.stopPropagation()
        // Fokus im Schreibfenster: ⌘W schließt die Mail (Entwurf wird gesichert),
        // nicht den Tab dahinter — das Fenster ist seit 11/2026 nicht mehr modal.
        if ((e.target as HTMLElement | null)?.closest?.('.inbox-compose-window')) {
          useEmailStore.getState().closeCompose()
          return
        }
        const { tabs, activeTabId, closeTab } = useTabStore.getState()
        if (activeTabId && tabs.length > 0) {
          closeTab(activeTabId)
        }
      }
      // Cmd+Option+Left für vorherigen Tab
      if ((e.metaKey || e.ctrlKey) && e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault()
        e.stopPropagation()
        const { tabs, activeTabId, setActiveTab } = useTabStore.getState()
        const currentIndex = tabs.findIndex(t => t.id === activeTabId)
        if (currentIndex > 0) {
          setActiveTab(tabs[currentIndex - 1].id)
        }
      }
      // Cmd+Option+Right für nächsten Tab
      if ((e.metaKey || e.ctrlKey) && e.altKey && e.key === 'ArrowRight') {
        e.preventDefault()
        e.stopPropagation()
        const { tabs, activeTabId, setActiveTab } = useTabStore.getState()
        const currentIndex = tabs.findIndex(t => t.id === activeTabId)
        if (currentIndex < tabs.length - 1) {
          setActiveTab(tabs[currentIndex + 1].id)
        }
      }
      // Cmd+/ für Hilfe-Guide (App-Übersicht)
      if ((e.metaKey || e.ctrlKey) && e.key === '/' && !e.shiftKey && !e.altKey) {
        e.preventDefault()
        e.stopPropagation()
        const { setHelpGuideOpen, helpGuideOpen } = useUIStore.getState()
        setHelpGuideOpen(!helpGuideOpen)
      }
      // Shift+Cmd+O für Onboarding zurücksetzen
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === 'o' || e.key === 'O') && !e.altKey) {
        e.preventDefault()
        e.stopPropagation()
        useUIStore.getState().restartOnboarding()
      }
    }

    // Capture-Phase verwenden, damit Event vor anderen Handlern abgefangen wird
    window.addEventListener('keydown', handleGlobalKeyDown, true)

    // Slash Command: /template öffnet Template-Picker
    const handleOpenTemplatePicker = () => setTemplatePickerOpen(true)
    window.addEventListener('mindgraph:open-template-picker', handleOpenTemplatePicker)

    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown, true)
      window.removeEventListener('mindgraph:open-template-picker', handleOpenTemplatePicker)
    }
  }, [])

  // Sidebar-Divider Drag-Handler
  const handleSidebarDividerMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    isSidebarDraggingRef.current = true
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isSidebarDraggingRef.current) return
      // Min 180px, Max 500px
      const newWidth = Math.max(180, Math.min(500, moveEvent.clientX))
      setSidebarWidth(newWidth)
    }

    const handleMouseUp = () => {
      isSidebarDraggingRef.current = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }, [setSidebarWidth])

  // Split-Divider Drag-Handler
  const handleDividerMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    isDraggingRef.current = true
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingRef.current || !workspaceRef.current) return

      const rect = workspaceRef.current.getBoundingClientRect()
      const newPosition = ((moveEvent.clientX - rect.left) / rect.width) * 100
      setSplitPosition(newPosition)
    }

    const handleMouseUp = () => {
      isDraggingRef.current = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }, [setSplitPosition])

  // Text-Split Divider Drag-Handler
  const handleTextSplitDividerMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    isTextSplitDraggingRef.current = true
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isTextSplitDraggingRef.current || !workspaceRef.current) return

      const rect = workspaceRef.current.getBoundingClientRect()
      const newPosition = ((moveEvent.clientX - rect.left) / rect.width) * 100
      setTextSplitPosition(newPosition)
    }

    const handleMouseUp = () => {
      isTextSplitDraggingRef.current = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }, [setTextSplitPosition])

  // Befehls-Palette (Cmd+Shift+P): alle Panels/Ansichten/Werkzeuge per Textsuche.
  // Bewusst pro Render neu gebaut (kein useMemo) — die Liste hängt an vielen
  // Modul-Flags, und die Palette rendert nur bei geöffnetem Zustand.
  // Der Bestand steht als Daten in shared/commandCatalog.ts, hier stehen nur die
  // Rückrufe. `Record<CommandId, ...>` erzwingt Vollständigkeit: kommt ein Eintrag in
  // den Katalog, bricht der Typecheck, solange es hier keinen Rückruf gibt.
  const commandRuns: Record<CommandId, () => void> = {
    'view-editor': () => setViewMode('editor'),
    'view-split': () => setViewMode('split'),
    'view-brain': () => setViewMode('canvas'),
    // showTabArea() ist Pflicht: im Brain-Modus verdeckt der Canvas die Tab-Fläche,
    // der Tab wäre zwar aktiv, aber unsichtbar. In Split bleibt Split. Gleiches Muster
    // für alle Einstiege (Knopf, Palette, Sprachbefehl, Hilfe).
    'open-dashboard': () => { showTabArea(); openDashboardTab() },
    'open-workflow': () => { showTabArea(); openWorkflowCanvasTab() },
    'open-agent': () => { showTabArea(); openAgentTab() },
    'panel-tasks': () => switchRightPanel('overdue'),
    'panel-tags': () => switchRightPanel('tags'),
    'panel-smart': () => switchRightPanel('smartConnections'),
    'panel-chat': () => switchRightPanel('notesChat'),
    'panel-vault-chat': () => openVaultChat(),
    'panel-flashcards': () => switchRightPanel('flashcards'),
    'panel-inbox': () => switchRightPanel('inbox'),
    'panel-agent': () => switchRightPanel('agent'),
    'llm-performance': () => openLlmPerformanceTab(),
    'open-comparison': () => openComparisonTab(),
    'panel-scholar': () => switchRightPanel('semanticScholar'),
    'new-note': () => window.dispatchEvent(new CustomEvent('mindgraph:newNote')),
    'open-quick-search': () => { setQuickSearchQuery(''); setQuickSearchOpen(true) },
    'open-quick-switcher': () => setQuickSwitcherOpen(true),
    'open-templates': () => setTemplatePickerOpen(true),
    'open-zotero': () => setZoteroSearchOpen(true),
    'open-transport': () => window.electronAPI.transportShow(),
    'toggle-terminal': () => setTerminalVisible(v => !v),
    'toggle-sidebar': () => toggleSidebar(),
    'toggle-theme': () => setTheme(theme === 'dark' ? 'light' : 'dark'),
    'open-settings': () => setSettingsOpen(true),
    'open-settings-modules': () => { setSettingsInitialTab('modules'); setSettingsOpen(true) },
    'check-updates': () => useUpdateStore.getState().openDialog(),
    'open-help': () => setHelpGuideOpen(true)
  }

  const commandModuleActive: Record<CommandRequirement, boolean> = {
    dashboard: dashboardEnabled,
    workflowCanvas: vaultWorkflowCanvasActive,
    smartConnections: smartConnectionsEnabled,
    notesChat: notesChatEnabled,
    flashcards: flashcardsEnabled,
    email: emailEnabled,
    edoobox: edooboxEnabled,
    semanticScholar: semanticScholarEnabled,
    zotero: zoteroModuleEnabled,
    transport: transportEnabled,
    // Vault-Chat mit Belegen: braucht Notes-Chat UND das RAG-Modul (Vault-Index ist Opt-in pro Vault).
    vaultChat: notesChatEnabled && projectRagModuleOn
  }

  const commandActions: CommandAction[] = COMMAND_CATALOG
    .filter(descriptor => !descriptor.requires || commandModuleActive[descriptor.requires])
    .map(descriptor => ({
      id: descriptor.id,
      label: t(descriptor.labelKey as Parameters<typeof t>[0]),
      category: t(descriptor.categoryKey as Parameters<typeof t>[0]),
      keywords: descriptor.keywords,
      shortcut: descriptor.shortcut,
      run: commandRuns[descriptor.id]
    }))

  // Klick auf die Tagesbilanz in der Statusleiste: dieselbe Karte wie auf die Frage
  // „Was hat MindGraph heute übernommen?" — eine zweite Darstellung derselben Zahlen
  // wäre eine zweite Wahrheit.
  const handleImpactClick = () => {
    setCommandPaletteOpen(true)
    void useVoiceCommandStore.getState().runDirect({ id: 'activity.today', params: {} }, t)
  }

  const handleVoiceButton = () => {
    const store = useVoiceCommandStore.getState()
    if (voiceCommandKind === 'listening') {
      void store.stopListening(t)
      return
    }
    setCommandPaletteOpen(true)
    void store.startListening(t)
  }

  // Sprachbefehle: App.tsx meldet die Oberflächenaktionen an, die nur hier liegen
  // (rechte Leiste, QuickSearch, Ansichtswechsel). Semantische Aufrufe, keine Klicks.
  useEffect(() => {
    return registerVoiceUiBridge({
      openDashboard: () => { showTabArea(); openDashboardTab() },
      openQuickSearch: (query: string) => { setQuickSearchQuery(query); setQuickSearchOpen(true) },
      openTasksPanel: () => switchRightPanel('overdue'),
      // Der Zustand des Dialogs liegt in der Seitenleiste. Ereignis statt Prop-Kette,
      // wie bei 'mindgraph:openSettings' — die Seitenleiste hört darauf.
      newNote: () => window.dispatchEvent(new CustomEvent('mindgraph:newNote')),
      runCommand: (commandId: string) => commandRuns[commandId as CommandId]?.(),
      isModuleEnabled: (module) => (module === 'dashboard' ? dashboardEnabled : false),
      getAvailableCommands: () => commandActions.map(a => ({ id: a.id, label: a.label, keywords: a.keywords }))
    })
  })

  // Agent-Tab als fester Einstieg: vorher nur über Befehlspalette, Ordner-Kontextmenü
  // und Hilfe erreichbar — zu versteckt für eines der wichtigsten Werkzeuge. Kein
  // Modul-Gate, wie openAgentTab selbst.
  // Beim Schwerpunkt „Agent“ steht er vor Dashboard/Workflow und behält seinen Text auch
  // unter 1300 px (`.is-focus` in index.css). Es verschwindet kein anderer Knopf.
  // In der alleinigen Brain-/Graph-Ansicht ist die Tab-Fläche verdeckt: kein Ziel-Knopf ist „vorn".
  const tabAreaVisible = viewMode !== 'canvas'
  const agentTitlebarButton = (
    <button
      className={`view-mode-btn cat-ai ${tabAreaVisible && activeTab?.type === 'agent' ? 'active' : ''} ${workFocus === 'agent' ? 'is-focus' : ''}`}
      onClick={() => {
        showTabArea()
        openAgentTab()
      }}
      data-tooltip={t('commandPalette.openAgent')}
      aria-label={t('commandPalette.openAgent')}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 8V4H8"/>
        <rect x="4" y="12" width="16" height="8" rx="2"/>
        <path d="M2 14h2"/>
        <path d="M20 14h2"/>
        <path d="M15 16h.01"/>
        <path d="M9 16h.01"/>
      </svg>
      <span className="view-mode-label">Agent</span>
    </button>
  )

  return (
    <ReactFlowProvider>
      <div className="app">
        <div className="titlebar">
          <div className="titlebar-left">
            <div className="view-mode-switcher">
              <button className="view-mode-btn" onClick={toggleSidebar} data-tooltip={t('titlebar.sidebar')} aria-label={t('titlebar.sidebar')}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {sidebarVisible ? (
                    <><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/></>
                  ) : (
                    <><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/><polyline points="14 9 17 12 14 15"/></>
                  )}
                </svg>
              </button>
            </div>
            <div
              className="app-logo"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title={theme === 'dark' ? 'Light Mode aktivieren' : 'Dark Mode aktivieren'}
            >
              {customLogo ? (
                <img src={customLogo} width="22" height="22" style={{ borderRadius: '50%', objectFit: 'cover' }} />
              ) : (
                <MindGraphLogo size={22} />
              )}
            </div>
            <span className="app-title">MindGraph Notes</span>
            {/* Petrol redesign: Versions-/Codename-Pill mit Accent-Dot (Claude Design). Version kommt aus package.json (get-app-version) — nie hartcodieren. */}
            <span className="beta-badge"><span className="beta-badge-dot" aria-hidden="true" />{appVersion ? appVersion.replace(/-.*$/, '') : ''} Petrol</span>
          </div>
          
          <div className="titlebar-center">
            <div className="view-mode-switcher">
              <ViewModeButton mode="editor" currentMode={viewMode} onClick={() => setViewMode('editor')} title={t('viewMode.editorHint')} label={t('viewMode.editor')}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                  <line x1="16" y1="13" x2="8" y2="13"/>
                  <line x1="16" y1="17" x2="8" y2="17"/>
                </svg>
              </ViewModeButton>
              <ViewModeButton mode="split" currentMode={viewMode} onClick={() => setViewMode('split')} title={t('viewMode.splitHint')} label={t('viewMode.split')}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="16" rx="2"/>
                  <line x1="12" y1="4" x2="12" y2="20"/>
                </svg>
              </ViewModeButton>
              <ViewModeButton mode="canvas" currentMode={viewMode} onClick={() => { setViewMode('canvas'); useUIStore.getState().setBrainLensActive(true) }} title={t('dashboard.brain.title')} label={t('dashboard.brain.title')}>
                <BrainIcon size={14} />
              </ViewModeButton>
              {workFocus === 'agent' && agentTitlebarButton}
              {dashboardEnabled && (
                <button
                  className={`view-mode-btn cat-organize ${tabAreaVisible && activeTab?.type === 'dashboard' ? 'active' : ''}`}
                  onClick={() => {
                    showTabArea()
                    openDashboardTab()
                  }}
                  data-tooltip={t('dashboard.title')}
                  aria-label={t('dashboard.title')}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="7" height="7" rx="1"/>
                    <rect x="14" y="3" width="7" height="7" rx="1"/>
                    <rect x="3" y="14" width="7" height="7" rx="1"/>
                    <rect x="14" y="14" width="7" height="7" rx="1"/>
                  </svg>
                  <span className="view-mode-label">Dashboard</span>
                </button>
              )}
              {vaultWorkflowCanvasActive && (
                <button
                  className={`view-mode-btn cat-ai ${tabAreaVisible && activeTab?.type === 'workflow-canvas' ? 'active' : ''}`}
                  onClick={() => {
                    showTabArea()
                    openWorkflowCanvasTab()
                  }}
                  data-tooltip="Workflow Canvas"
                  aria-label="Workflow Canvas"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="6" height="6" rx="1"/>
                    <rect x="15" y="15" width="6" height="6" rx="1"/>
                    <path d="M9 6h6a3 3 0 0 1 3 3v6"/>
                  </svg>
                  <span className="view-mode-label">Workflow</span>
                </button>
              )}
              {workFocus !== 'agent' && agentTitlebarButton}
              <span className="view-mode-separator" />
              <button
                className={`view-mode-btn cat-editor ${viewMode === 'editor' && textSplitEnabled ? 'active' : ''}`}
                onClick={() => setTextSplitEnabled(!textSplitEnabled)}
                disabled={viewMode !== 'editor'}
                data-tooltip={viewMode !== 'editor' && textSplitEnabled ? t('titlebar.textSplitParked') : t('titlebar.textSplit')}
                aria-label={t('titlebar.textSplit')}
                aria-pressed={viewMode === 'editor' && textSplitEnabled}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="8" height="18" rx="1"/>
                  <rect x="13" y="3" width="8" height="18" rx="1"/>
                </svg>
              </button>
            </div>
          </div>
          
          <div className="titlebar-right">
            <div className="view-mode-switcher">
              {speechSettings.enabled && (
                <button
                  className={`view-mode-btn cat-editor ${voiceCommandKind === 'listening' || voiceCommandKind === 'preparing' ? 'active' : ''}`}
                  onClick={handleVoiceButton}
                  data-tooltip={voiceCommandKind === 'listening' ? t('voiceCommand.stopListening') : t('voiceCommand.startListening')}
                  aria-label={voiceCommandKind === 'listening' ? t('voiceCommand.stopListening') : t('voiceCommand.startListening')}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                    <line x1="12" y1="19" x2="12" y2="23"/>
                  </svg>
                </button>
              )}
              {transportTitlebarButtonVisible && (
                <button
                  className="view-mode-btn cat-editor"
                  onClick={() => window.electronAPI.transportShow()}
                  data-tooltip={t('titlebar.transport')}
                  aria-label={t('titlebar.transport')}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 5v14"/>
                    <path d="M5 12h14"/>
                  </svg>
                </button>
              )}
              <button
                className="view-mode-btn cat-editor"
                onClick={() => setSettingsOpen(true)}
                data-tooltip={t('titlebar.settings')}
                aria-label={t('titlebar.settings')}
              >
                {/* Petrol redesign: Regler/Adjustments-Icon statt Zahnrad (Claude Design). */}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="4" y1="8" x2="20" y2="8"/>
                  <line x1="4" y1="16" x2="20" y2="16"/>
                  <circle cx="9" cy="8" r="2.3"/>
                  <circle cx="15" cy="16" r="2.3"/>
                </svg>
              </button>
              <button
                className={`view-mode-btn cat-organize overdue-btn ${overduePanelOpen ? 'active' : ''} ${taskStats.overdue > 0 ? 'has-overdue' : ''}`}
                onClick={() => switchRightPanel('overdue')}
                data-tooltip={`${t('tasks.title')} (${taskStats.overdue})`}
                aria-label={`${t('tasks.title')} (${taskStats.overdue})`}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="12 6 12 12 16 14"/>
                </svg>
                {taskStats.overdue > 0 && (
                  <span className="titlebar-mini-badge overdue-badge">{taskStats.overdue}</span>
                )}
              </button>
              {emailEnabled && (
                <button
                  className={`view-mode-btn cat-integrate inbox-btn ${inboxPanelOpen ? 'active' : ''} ${unreadRelevantCount > 0 ? 'has-emails' : ''}`}
                  onClick={() => switchRightPanel('inbox')}
                  data-tooltip={t('titlebar.inbox')}
                  aria-label={t('titlebar.inbox')}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="20" height="16" x="2" y="4" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                  {unreadRelevantCount > 0 && (
                    <span className="titlebar-mini-badge inbox-badge">{unreadRelevantCount > 99 ? '99+' : unreadRelevantCount}</span>
                  )}
                </button>
              )}
              {/* Werkzeuge-Überlaufmenü: bündelt die selteneren Modul-/Tool-Icons,
                  hält die obere Leiste ruhig. Handler je Eintrag identisch zu vorher. */}
              <div className="titlebar-tools" ref={toolsMenuRef}>
                <button
                  className={`view-mode-btn ${toolsMenuOpen ? 'active' : ''}`}
                  onClick={() => setToolsMenuOpen(o => !o)}
                  data-tooltip={t('titlebar.more')}
                  aria-label={t('titlebar.more')}
                  aria-haspopup="menu"
                  aria-expanded={toolsMenuOpen}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/>
                    <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>
                    <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>
                  </svg>
                </button>
                {toolsMenuOpen && (
                  <div className="titlebar-tools-menu" role="menu">
                    <button className="titlebar-tools-item" role="menuitem" onClick={() => { setCommandPaletteOpen(true); setToolsMenuOpen(false) }}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 6 15 12 9 18"/></svg>
                      <span>{t('commandPalette.menuLabel')}</span>
                      <span className="titlebar-tools-shortcut">⇧⌘P</span>
                    </button>
                    {speechSettings.enabled && (
                      <button className="titlebar-tools-item" role="menuitem" onClick={() => { setToolsMenuOpen(false); handleVoiceButton() }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/></svg>
                        <span>{t('voiceCommand.startListening')}</span>
                      </button>
                    )}
                    <button className={`titlebar-tools-item ${tagsPanelOpen ? 'active' : ''}`} role="menuitem" onClick={() => { switchRightPanel('tags'); setToolsMenuOpen(false) }}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
                      <span>{t('titlebar.tags')}</span>
                    </button>
                    {smartConnectionsEnabled && (
                      <button className={`titlebar-tools-item ${smartConnectionsOpen ? 'active' : ''}`} role="menuitem" onClick={() => { switchRightPanel('smartConnections'); setToolsMenuOpen(false) }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v4"/><path d="M12 18v4"/><path d="M4.93 4.93l2.83 2.83"/><path d="M16.24 16.24l2.83 2.83"/><path d="M2 12h4"/><path d="M18 12h4"/><path d="M4.93 19.07l2.83-2.83"/><path d="M16.24 7.76l2.83-2.83"/></svg>
                        <span>{t('titlebar.smartConnections')}</span>
                      </button>
                    )}
                    {notesChatEnabled && projectRagModuleOn && (
                      <button className="titlebar-tools-item" role="menuitem" onClick={() => { openVaultChat(); setToolsMenuOpen(false) }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="m9 10 2 2 4-4"/></svg>
                        <span>{t('titlebar.vaultChat')}</span>
                      </button>
                    )}
                    {notesChatEnabled && (
                      <button className={`titlebar-tools-item ${notesChatOpen ? 'active' : ''}`} role="menuitem" onClick={() => { switchRightPanel('notesChat'); setToolsMenuOpen(false) }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                        <span>{t('titlebar.notesChat')}</span>
                      </button>
                    )}
                    {flashcardsEnabled && (
                      <button className={`titlebar-tools-item ${flashcardsPanelOpen ? 'active' : ''}`} role="menuitem" onClick={() => { switchRightPanel('flashcards'); setToolsMenuOpen(false) }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M10 4v4" /><path d="M14 4v4" /></svg>
                        <span>{t('titlebar.flashcards')}</span>
                      </button>
                    )}
                    {edooboxEnabled && (
                      <button className={`titlebar-tools-item ${agentPanelOpen ? 'active' : ''}`} role="menuitem" onClick={() => { switchRightPanel('agent'); setToolsMenuOpen(false) }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
                        <span>{t('titlebar.agents')}</span>
                      </button>
                    )}
                    {semanticScholarEnabled && (
                      <button className={`titlebar-tools-item ${semanticScholarOpen ? 'active' : ''}`} role="menuitem" onClick={() => { switchRightPanel('semanticScholar'); setToolsMenuOpen(false) }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
                        <span>{t('titlebar.semanticScholar')}</span>
                      </button>
                    )}
                    {zoteroModuleEnabled && (
                      <button className="titlebar-tools-item" role="menuitem" onClick={() => { setZoteroSearchOpen(true); setToolsMenuOpen(false) }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><text x="12" y="18" textAnchor="middle" fill="#cc2936" fontFamily="'Georgia', 'Times New Roman', serif" fontWeight="700" fontSize="18">Z</text></svg>
                        <span>{t('titlebar.zotero')}</span>
                      </button>
                    )}
                    {workspaceTabs.map(c => (
                      <button key={`ws-${c.pluginId}-${c.viewId ?? ''}`} className={`titlebar-tools-item ${activeTab?.type === 'plugin-view' && activeTab.pluginId === c.pluginId && activeTab.editorId === c.viewId ? 'active' : ''}`} role="menuitem" onClick={() => { openPluginViewTab(c.pluginId, c.label, c.viewId); setToolsMenuOpen(false) }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={c.icon ?? 'M4 4h16v16H4z'} /></svg>
                        <span>{c.label}</span>
                      </button>
                    ))}
                    <button className={`titlebar-tools-item ${terminalVisible ? 'active' : ''}`} role="menuitem" onClick={() => { setTerminalVisible(!terminalVisible); setToolsMenuOpen(false) }}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>
                      <span>{t('titlebar.terminal')}</span>
                    </button>
                  </div>
                )}
              </div>
              <button
                className="view-mode-btn"
                onClick={() => setHelpGuideOpen(true)}
                data-tooltip={t('titlebar.help')}
                aria-label={t('titlebar.help')}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                  <line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
        
        <div className="main-content">
          <div className="content-area" ref={contentAreaRef}>
            {/* Sidebar bleibt auch ausgeblendet gemountet: in ihr läuft das Laden des
                letzten Vaults (plus ⌘O/⌘N). Vorher startete die App mit gespeicherter
                ausgeblendeter Sidebar ohne Vault. Die Komponente rendert sich bei
                `!sidebarVisible` selbst zu null; hier verschwindet nur die Hülle. */}
            <div style={sidebarVisible ? { width: sidebarWidth, minWidth: sidebarWidth, flexShrink: 0 } : { display: 'none' }}>
              <Sidebar onOpenSearch={() => setQuickSearchOpen(true)} />
            </div>
            {sidebarVisible && (
              <div
                className="sidebar-divider"
                onMouseDown={handleSidebarDividerMouseDown}
              />
            )}

            {/* Workspace wrapper - contains TabBar and workspace */}
            <div className="workspace-wrapper">
              {/* TabBar - only show when there are canvas tabs */}
              {tabs.length > 0 && <TabBar />}

              <div className={`workspace ${viewMode} ${activeTab?.type === 'canvas' ? 'has-canvas-tab' : ''} ${(textSplitEnabled || overduePanelOpen || tagsPanelOpen || (smartConnectionsOpen && smartConnectionsEnabled) || (notesChatOpen && notesChatEnabled) || (flashcardsPanelOpen && flashcardsEnabled) || inboxPanelOpen || agentPanelOpen || (semanticScholarOpen && semanticScholarEnabled)) && viewMode === 'editor' ? 'text-split' : ''}`} ref={workspaceRef}>

              {/* Editor Panel - visible in editor and split mode */}
              <div
                className="editor-panel"
                style={{
                  display: viewMode === 'canvas' ? 'none' : 'flex',
                  flex: viewMode === 'editor'
                    ? ((textSplitEnabled || overduePanelOpen || tagsPanelOpen || (smartConnectionsOpen && smartConnectionsEnabled) || (notesChatOpen && notesChatEnabled) || (flashcardsPanelOpen && flashcardsEnabled) || inboxPanelOpen || agentPanelOpen || (semanticScholarOpen && semanticScholarEnabled))
                        ? `0 0 ${textSplitPosition}%`
                        : (activeTab?.type === 'canvas'
                            ? `0 0 ${splitPosition}%`
                            : 1))
                    : `0 0 ${splitPosition}%`
                }}
              >
                {activeTab?.type === 'comparison' ? (
                  <ComparisonView />
                ) : activeTab?.type === 'llm-performance' ? (
                  <LlmPerformanceView />
                ) : activeTab?.type === 'agent' ? (
                  <AgentView tabId={activeTab.id} />
                ) : activeTab?.type === 'workflow-canvas' ? (
                  // Hand-off-Fenster (Compose) lebt IM Inbox-Panel: hier nur öffnen, nie toggeln —
                  // beim manuellen Lauf ist das Panel meist schon offen (Mail dort markiert), ein
                  // Toggle hätte es geschlossen und der fertige Entwurf wäre unsichtbar geblieben.
                  <WorkflowCanvasView onOpenInbox={() => { if (!inboxPanelOpen) switchRightPanel('inbox') }} />
                ) : activeTab?.type === 'dashboard' ? (
                  <DashboardView
                    onOpenInbox={() => switchRightPanel('inbox')}
                    onOpenAgent={() => switchRightPanel('agent')}
                    onOpenSmartConnections={smartConnectionsEnabled ? (noteId) => {
                      selectNote(noteId)
                      switchRightPanel('smartConnections')
                    } : undefined}
                  />
                ) : activeTab?.type === 'code' && activeTab.codePath && vaultPath ? (
                  <CodeViewer vaultPath={vaultPath} relativePath={activeTab.codePath} />
                ) : activeTab?.type === 'plugin-editor' && activeTab.pluginId && activeTab.filePath ? (
                  <PluginEditorTab
                    pluginId={activeTab.pluginId}
                    filePath={activeTab.filePath}
                    editorId={activeTab.editorId}
                  />
                ) : activeTab?.type === 'plugin-view' && activeTab.pluginId && activeTab.editorId ? (
                  <ExternalWorkspaceTab key={`${activeTab.id}:${vaultPath ?? ""}`} pluginId={activeTab.pluginId} tabId={activeTab.editorId} />
                ) : selectedPdfPath && vaultPath ? (
                  <PDFViewer filePath={`${vaultPath}/${selectedPdfPath}`} fileName={selectedPdfPath.split('/').pop() || selectedPdfPath} relativePath={selectedPdfPath} revision={pdfRevision} />
                ) : selectedImagePath && vaultPath ? (
                  <ImageViewer filePath={`${vaultPath}/${selectedImagePath}`} fileName={selectedImagePath.split('/').pop() || selectedImagePath} />
                ) : selectedOfficePath && selectedOfficeType && vaultPath ? (
                  <OfficeViewer
                    filePath={`${vaultPath}/${selectedOfficePath}`}
                    fileName={selectedOfficePath.split('/').pop() || selectedOfficePath}
                    relativePath={selectedOfficePath}
                    type={selectedOfficeType}
                  />
                ) : (
                  <>
                    <MarkdownEditor />
                    {editorShowBacklinks && <BacklinksPanel />}
                  </>
                )}
              </div>

              {/* Text Split Divider - in editor mode when text-split is enabled (takes priority over canvas tab) */}
              {viewMode === 'editor' && (textSplitEnabled || overduePanelOpen || tagsPanelOpen || (smartConnectionsOpen && smartConnectionsEnabled) || (notesChatOpen && notesChatEnabled) || (flashcardsPanelOpen && flashcardsEnabled) || inboxPanelOpen || agentPanelOpen || (semanticScholarOpen && semanticScholarEnabled)) && (
                <div className="text-split-divider" onMouseDown={handleTextSplitDividerMouseDown} />
              )}

              {/* Text Split Divider - in canvas (Brain) mode between the canvas and the right module */}
              {viewMode === 'canvas' && (overduePanelOpen || tagsPanelOpen || (smartConnectionsOpen && smartConnectionsEnabled) || (notesChatOpen && notesChatEnabled) || (flashcardsPanelOpen && flashcardsEnabled) || inboxPanelOpen || agentPanelOpen || (semanticScholarOpen && semanticScholarEnabled)) && (
                <div className="text-split-divider" style={{ order: 2 }} onMouseDown={handleTextSplitDividerMouseDown} />
              )}

              {/* Secondary Panel (Text Split / Overdue / Tags / Flashcards / etc.) - takes priority over canvas tab */}
              {((viewMode === 'editor' && (textSplitEnabled || overduePanelOpen || tagsPanelOpen || (smartConnectionsOpen && smartConnectionsEnabled) || (notesChatOpen && notesChatEnabled) || (flashcardsPanelOpen && flashcardsEnabled) || inboxPanelOpen || agentPanelOpen || (semanticScholarOpen && semanticScholarEnabled))) || (viewMode === 'canvas' && (overduePanelOpen || tagsPanelOpen || (smartConnectionsOpen && smartConnectionsEnabled) || (notesChatOpen && notesChatEnabled) || (flashcardsPanelOpen && flashcardsEnabled) || inboxPanelOpen || agentPanelOpen || (semanticScholarOpen && semanticScholarEnabled)))) && (
                <div className="editor-panel editor-panel-secondary" style={{ flex: `0 0 ${100 - textSplitPosition}%`, order: viewMode === 'canvas' ? 3 : undefined }}>
                  {overduePanelOpen ? (
                    <OverduePanel key={vaultPath} onClose={() => setOverduePanelOpen(false)} onOpenInbox={() => { setOverduePanelOpen(false); setInboxPanelOpen(true) }} />
                  ) : tagsPanelOpen ? (
                    <TagsPanel onClose={() => setTagsPanelOpen(false)} />
                  ) : (smartConnectionsOpen && smartConnectionsEnabled) ? (
                    <SmartConnectionsPanel onClose={() => setSmartConnectionsOpen(false)} />
                  ) : (notesChatOpen && notesChatEnabled) ? (
                    <NotesChat onClose={() => setNotesChatOpen(false)} modeRequest={notesChatModeRequest} />
                  ) : (flashcardsPanelOpen && flashcardsEnabled) ? (
                    <FlashcardsPanel onClose={() => setFlashcardsPanelOpen(false)} />
                  ) : inboxPanelOpen ? (
                    <InboxPanel onClose={() => setInboxPanelOpen(false)} />
                  ) : agentPanelOpen ? (
                    // edoobox-Vertikale: Panel kommt aus src/plugins/edoobox/renderer über den
                    // Renderer-Slot. Kein harter Import mehr — Deletion Test (Ordner weg → Slot leer).
                    <PluginSlot slotId="rightpanel.edoobox" props={{ onClose: () => setAgentPanelOpen(false) }} />
                  ) : (semanticScholarOpen && semanticScholarEnabled) ? (
                    <SemanticScholarPanel onClose={() => setSemanticScholarOpen(false)} />
                  ) : secondarySelectedNoteId ? (
                    <>
                      <MarkdownEditor isSecondary />
                      {editorShowBacklinks && <BacklinksPanel isSecondary />}
                    </>
                  ) : (
                    <div className="text-split-placeholder">
                      <div className="text-split-placeholder-content">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                          <polyline points="14 2 14 8 20 8"/>
                          <line x1="12" y1="18" x2="12" y2="12"/>
                          <line x1="9" y1="15" x2="15" y2="15"/>
                        </svg>
                        <p>{t('textSplit.placeholder.instruction')}</p>
                        <p className="text-split-placeholder-hint">{t('textSplit.placeholder.hint')}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Split Divider for LocalCanvas Tab - only when text-split is NOT active */}
              {viewMode === 'editor' && activeTab?.type === 'canvas' && !(textSplitEnabled || overduePanelOpen || tagsPanelOpen || (smartConnectionsOpen && smartConnectionsEnabled) || (notesChatOpen && notesChatEnabled) || (flashcardsPanelOpen && flashcardsEnabled) || inboxPanelOpen || agentPanelOpen || (semanticScholarOpen && semanticScholarEnabled)) && (
                <div className="split-divider" onMouseDown={handleDividerMouseDown} />
              )}

              {/* Local Canvas Panel - only when text-split is NOT active */}
              {viewMode === 'editor' && activeTab?.type === 'canvas' && !(textSplitEnabled || overduePanelOpen || tagsPanelOpen || (smartConnectionsOpen && smartConnectionsEnabled) || (notesChatOpen && notesChatEnabled) || (flashcardsPanelOpen && flashcardsEnabled) || inboxPanelOpen || agentPanelOpen || (semanticScholarOpen && semanticScholarEnabled)) && (
                <div className="local-canvas-panel" style={{ flex: `0 0 ${100 - splitPosition}%` }}>
                  <LocalCanvas tabId={activeTab.id} rootNoteId={activeTab.noteId} />
                </div>
              )}

              {/* Split Divider - in split mode */}
              {viewMode === 'split' && (
                <div className="split-divider" onMouseDown={handleDividerMouseDown} />
              )}

              {/* Canvas Panel - render in split or canvas mode (canvas hides dashboard, split shows both) */}
              {(viewMode === 'split' || viewMode === 'canvas') && (
                <div
                  key={`canvas-${viewMode}`}
                  className={`canvas-panel ${viewMode === 'canvas' ? 'canvas-fullwidth' : ''}`}
                  style={{
                    display: 'flex',
                    order: viewMode === 'canvas' ? 1 : undefined,
                    flex: viewMode === 'canvas'
                      ? ((overduePanelOpen || tagsPanelOpen || (smartConnectionsOpen && smartConnectionsEnabled) || (notesChatOpen && notesChatEnabled) || (flashcardsPanelOpen && flashcardsEnabled) || inboxPanelOpen || agentPanelOpen || (semanticScholarOpen && semanticScholarEnabled)) ? `0 0 ${textSplitPosition}%` : 1)
                      : `0 0 ${100 - splitPosition}%`
                  }}
                >
                  {brainLensActive ? (
                    <BrainConstellation />
                  ) : (
                    <>
                      <GraphCanvas key={`graph-${viewMode}`} />
                      <button
                        className="brain-lens-enter"
                        onClick={() => useUIStore.getState().setBrainLensActive(true)}
                        title={t('dashboard.brain.title')}
                      >
                        <BrainIcon size={15} /> {t('dashboard.brain.title')}
                      </button>
                    </>
                  )}
                </div>
              )}

            </div>
            </div>{/* end workspace-wrapper */}
          </div>

          {/* Terminal am unteren Rand - immer verfügbar */}
          <Terminal
            visible={terminalVisible}
            onToggle={() => setTerminalVisible(false)}
          />
        </div>
        
        <div className="statusbar">
          <span className="status-item">
            {vaultPath ? vaultPath.split('/').pop() : t('statusbar.noVault')}
          </span>
          <span className="status-separator">|</span>
          <span className="status-item">{notes.length} {t('statusbar.notes')}</span>
          <span className="status-separator">|</span>
          <span className="status-item">{linkCount} {t('statusbar.links')}</span>
          <LlmSpeedIndicator />
          {taskStats.total > 0 && (
            <>
              <span className="status-separator">|</span>
              <span className="status-item status-tasks">
                <span className="task-count">
                  ✓ {taskStats.completed}/{taskStats.total}
                </span>
                {taskStats.open > 0 && (
                  <span className="task-open" title={t('footer.openTasks')}>
                    • {taskStats.open} {t('footer.open')}
                  </span>
                )}
                {taskStats.critical > 0 && (
                  <span className="task-critical" title={t('footer.criticalTasks')}>
                    • {taskStats.critical} {t('footer.critical')}
                  </span>
                )}
                {taskStats.overdue > 0 && (
                  <span className="task-overdue" title={t('footer.overdueTasks')}>
                    • {taskStats.overdue} {t('footer.overdueCount')}
                  </span>
                )}
              </span>
            </>
          )}
          <ImpactIndicator onOpenCard={handleImpactClick} />
          {syncEnabled && (
            <>
              <span className="status-separator">|</span>
              <button
                className={`sync-status-indicator ${
                  syncStatus === 'done' || syncStatus === 'idle' ? 'synced' :
                  syncStatus === 'error' ? 'error' :
                  'syncing'
                }`}
                onClick={() => { setSettingsInitialTab('sync'); setSettingsOpen(true) }}
                title={t('titlebar.sync')}
              >
                <svg className={`sync-status-icon ${syncStatus !== 'idle' && syncStatus !== 'done' && syncStatus !== 'error' ? 'syncing' : ''}`} viewBox="0 0 14 14" fill="none">
                  <path d="M2 7C2 4.24 4.24 2 7 2C8.66 2 10.1 2.84 11 4.1" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
                  <path d="M12 7C12 9.76 9.76 12 7 12C5.34 12 3.9 11.16 3 9.9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
                  <path d="M9 4H11V2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M5 10H3V12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            </>
          )}
          <span className="status-separator">|</span>
          <button
            className="status-btn"
            onClick={() => setTerminalVisible(!terminalVisible)}
          >
            {terminalVisible ? '▼ Terminal' : '▲ Terminal'}
          </button>
        </div>
      </div>

      {/* Schreibfenster für E-Mails — an der App, damit Panelwechsel es nicht abbauen */}
      <ComposeWindow />

      {/* Quick Search Modal */}
      <QuickSearch
        isOpen={quickSearchOpen}
        initialQuery={quickSearchQuery}
        onClose={() => setQuickSearchOpen(false)}
      />

      {/* Zotero Search Modal */}
      <ZoteroSearch
        isOpen={zoteroSearchOpen}
        onClose={() => setZoteroSearchOpen(false)}
      />

      {/* Befehls-Palette (Cmd+Shift+P) */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        actions={commandActions}
      />

      {/* Quick Switcher Modal (Cmd+K) */}
      <QuickSwitcher
        isOpen={quickSwitcherOpen}
        onClose={() => setQuickSwitcherOpen(false)}
        onSelectNote={(noteId) => {
          selectNote(noteId)
          setQuickSwitcherOpen(false)
        }}
        onCreateNote={handleCreateNoteFromSwitcher}
      />

      {/* Template Picker Modal (Cmd+Shift+T) */}
      <TemplatePicker
        isOpen={templatePickerOpen}
        onClose={() => {
          setTemplatePickerOpen(false)
          setPendingNoteTitle(null)
        }}
        onSelect={handleTemplateSelect}
        onOpenSettings={() => setTemplateSettingsOpen(true)}
        noteTitle={pendingNoteTitle || undefined}
      />

      {/* Template Settings Modal (Legacy - jetzt in Settings integriert) */}
      <TemplateSettings
        isOpen={templateSettingsOpen}
        onClose={() => setTemplateSettingsOpen(false)}
      />

      {/* Settings Modal (Cmd+,) */}
      <Settings
        isOpen={settingsOpen}
        onClose={() => {
          setSettingsOpen(false)
          setSettingsInitialTab(undefined)
          // Wer Zustände aus den Einstellungen anzeigt (Agent-Tab: Bildschlüssel), fragt neu.
          window.dispatchEvent(new CustomEvent('mindgraph:settingsClosed'))
          setSettingsInitialAnchor(undefined)
        }}
        initialTab={settingsInitialTab as never}
        initialAnchor={settingsInitialAnchor}
      />

      {/* What's New Modal (shown after update) */}
      <WhatsNew />

      {/* Quiz Modal */}
      <QuizModal />

      {/* Flashcard Modals */}
      <FlashcardStudy />
      <FlashcardEditor />

      {/* Update Notification Banner */}
      <UpdateNotification />
      <UpdateDialog />

      {/* Voice Status / Error Toast */}
      <VoiceStatusToast />

      {/* Präsentationsmodus: body-Klasse + Hinweis bei riskanter Bildschirm-Konstellation */}
      <PresentationMode />

      {/* Onboarding (Fullscreen Overlay beim ersten Start) */}
      <Onboarding />
      <CloudSetupModal />
      {/* Help Guide (jederzeit aufrufbar) */}
      <HelpGuide />

      {/* Morning Briefing */}
      {briefingOpen && (
        <MorningBriefing
          onClose={() => setBriefingOpen(false)}
          onOpenDashboard={() => {
            setBriefingOpen(false)
            showTabArea()
            openDashboardTab()
          }}
        />
      )}

      {/* Quick-Event Modal — global gemountet, getriggert via uiStore.quickEventModalOpen */}
      <QuickEventModal />
    </ReactFlowProvider>
  )
}

export default App
