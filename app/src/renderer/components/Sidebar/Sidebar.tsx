import { waitForMoves, moveRevision, reconcileUnlink } from '../../utils/editorMoves'
import React, { useEffect, useCallback, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { FileTree } from './FileTree'
import { BookmarksBar } from './BookmarksBar'
import { PluginSlot } from '../../plugins/slots'
import { ExternalWidgetSlot } from '../../plugins/external/ExternalWidgetSlot'
import { useNotesStore, createNoteFromFile } from '../../stores/notesStore'
import { useUIStore } from '../../stores/uiStore'
import { useGraphStore } from '../../stores/graphStore'
import { useTabStore } from '../../stores/tabStore'
import { PetrolChatHistory, usePetrolHistoryVisible } from '../Agent/PetrolChatHistory'
import { useDataviewStore } from '../../stores/dataviewStore'
import { useVaultSettingsStore } from '../../stores/vaultSettingsStore'
import { useTranslation } from '../../utils/translations'
import { extractTaskStatsForCache } from '../../utils/linkExtractor'
import { parseFrontmatter } from '../../utils/metadataExtractor'
import type { Note, NotesCache, NoteFrontmatter } from '../../../shared/types'
import { loadTemplateConfig, parseTemplate, formatDate } from '../../utils/templateEngine'

interface SidebarProps {
  onOpenSearch?: () => void
}

// Sammelfenster für das Auffrischen des Dateibaums. Kurz genug, dass es sich
// sofort anfühlt; lang genug, dass ein Schwung Schreibvorgänge EINEN Scan
// auslöst statt einen pro Datei.
const TREE_REFRESH_DEBOUNCE_MS = 200

export const Sidebar: React.FC<SidebarProps> = ({ onOpenSearch }) => {
  const { vaultPath, fileTree, notes, setVaultPath, setFileTree, setNotes, addNote, selectNote, setLoading } = useNotesStore()
  const { sidebarWidth, sidebarVisible, fileTreeDisplayMode, setFileTreeDisplayMode, notesRootFolder, setNotesRootFolder, dailyNote: dailyNoteSettings } = useUIStore()
  const vaultDailyNoteActive = useVaultSettingsStore(state => state.features.dailyNote)
  const loadGraphData = useGraphStore((s) => s.loadFromVault)
  const resetGraphStore = useGraphStore((s) => s.reset)
  const fileCustomizations = useGraphStore((s) => s.fileCustomizations)
  const showHiddenFolders = useGraphStore((s) => s.showHiddenFolders)
  const setShowHiddenFolders = useGraphStore((s) => s.setShowHiddenFolders)
  const hasHiddenFolders = Object.values(fileCustomizations).some(c => c.hidden)
  const clearAllTabs = useTabStore((s) => s.clearAllTabs)
  const historyVisible = usePetrolHistoryVisible()
  const { t } = useTranslation()

  // State für neue Notiz Dialog
  const [newNoteDialogOpen, setNewNoteDialogOpen] = useState(false)
  const [newNoteName, setNewNoteName] = useState('')
  const [newNoteError, setNewNoteError] = useState<string | null>(null)
  const newNoteInputRef = useRef<HTMLInputElement>(null)
  // Fokus vor dem Öffnen (meist der Editor) — Abbrechen gibt ihn zurück.
  const newNoteReturnFocusRef = useRef<HTMLElement | null>(null)

  // Guard gegen doppeltes Laden (React Strict Mode)
  const isLoadingRef = useRef(false)

  // ── Vault-Watcher: eine Reaktion für beide Einstiegswege ────────────────────
  // Der Hauptprozess meldet jede Änderung, nicht nur `.md` — sonst erschienen
  // Bilder, PDFs, die HTML-Seiten und Tabellen des Agenten sowie neue Ordner
  // erst nach einem Neuladen des Fensters.
  //
  // Ein `readDirectory` scannt den kompletten Vault. Bei einem Schwung
  // Schreibvorgänge (Agent-Lauf, Sync, Ordner kopieren) käme er sonst einmal PRO
  // Datei — bei mehreren tausend Dateien der sichere Weg in die Hitze. Deshalb
  // wird gesammelt und einmal am Ende aufgefrischt.
  const treeRefreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const scheduleTreeRefresh = useCallback((vaultRoot: string) => {
    if (treeRefreshTimer.current) clearTimeout(treeRefreshTimer.current)
    treeRefreshTimer.current = setTimeout(async () => {
      treeRefreshTimer.current = null
      try {
        setFileTree(await window.electronAPI.readDirectory(vaultRoot))
      } catch (error) {
        console.error('[Sidebar] Dateibaum konnte nicht aufgefrischt werden:', error)
      }
    }, TREE_REFRESH_DEBOUNCE_MS)
  }, [setFileTree])

  // Timer beim Verlassen abräumen — sonst schreibt er in eine tote Komponente.
  useEffect(() => () => {
    if (treeRefreshTimer.current) clearTimeout(treeRefreshTimer.current)
  }, [])

  const handleVaultFileChange = useCallback(async (vaultRoot: string, event: string, changedFilePath: string) => {
    scheduleTreeRefresh(vaultRoot)

    // Pfade normalisieren (Windows nutzt \, Unix /)
    const normalizedChangedPath = changedFilePath.replace(/\\/g, '/')
    const normalizedVaultPath = vaultRoot.replace(/\\/g, '/')
    const relativePath = normalizedChangedPath.replace(normalizedVaultPath + '/', '')

    // Der Notiz-Zustand betrifft nur Markdown. Für alles andere ist mit dem
    // aufgefrischten Dateibaum bereits alles getan.
    if (!relativePath.endsWith('.md')) return

    await waitForMoves()
    if (useNotesStore.getState().vaultPath !== vaultRoot) return
    const revision = moveRevision()
    if (event === 'add' || event === 'change') {
      try {
        const content = await window.electronAPI.readFile(changedFilePath)
        const note = await createNoteFromFile(changedFilePath, relativePath, content)
        await waitForMoves()
        if (useNotesStore.getState().vaultPath !== vaultRoot) return
        if (revision !== moveRevision()) {
          // Ein vor dem Verschieben begonnener Lesevorgang kann veraltet sein.
          void handleVaultFileChange(vaultRoot, event, changedFilePath)
          return
        }
        const existingNote = useNotesStore.getState().getNoteByPath(relativePath)
        if (existingNote) {
          useNotesStore.getState().updateNote(existingNote.id, {
            content,
            title: note.title,
            outgoingLinks: note.outgoingLinks,
            tags: note.tags,
            modifiedAt: new Date()
          })
        } else {
          addNote(note)
        }
      } catch (error) {
        console.error('Fehler beim Laden der geänderten Datei:', error)
      }
    } else if (event === 'unlink') {
      await reconcileUnlink(() => window.electronAPI.getFileStats(changedFilePath), () => {
        const state = useNotesStore.getState()
        if (state.vaultPath !== vaultRoot) return
        const existing = state.getNoteByPath(relativePath)
        if (existing) state.removeNote(existing.id)
      })
    }
  }, [scheduleTreeRefresh, addNote])

  const notesRootLabel = notesRootFolder
    ? notesRootFolder.split('/').filter(Boolean).at(-1) || notesRootFolder
    : ''
  const notesRootDisplayLabel = notesRootLabel
    ? notesRootLabel.replace(/^[0-9]+\s*-\s*/, '').trim() || notesRootLabel
    : ''

  const handleOpenVault = useCallback(async () => {
    if (!window.electronAPI) {
      console.error('electronAPI not available')
      return
    }

    try {
      const path = await window.electronAPI.openVault()
      if (!path) return

      // WICHTIG: Alten Vault aufräumen bevor neuer geladen wird
      window.electronAPI.unwatchDirectory() // Stoppt alten File-Watcher
      resetGraphStore() // Setzt Graph-Positionen zurück
      clearAllTabs() // Schließt alle Canvas-Tabs
      setNotes([]) // Leert alte Notizen
      setFileTree([]) // Leert alten Dateibaum

      setVaultPath(path)

      // 1. FileTree SOFORT laden und anzeigen
      const tree = await window.electronAPI.readDirectory(path)
      setFileTree(tree)
      console.log('[Sidebar] FileTree geladen, UI bereit')

      // 2. Notizen im HINTERGRUND laden
      await new Promise(resolve => setTimeout(resolve, 50))

      setLoading(true)
      const loadedNotes = await loadAllNotes(path, tree)
      setNotes(loadedNotes)
      setLoading(false)

      // Graph-Daten aus dem Vault laden
      await loadGraphData(path)

      window.electronAPI.watchDirectory(path, (event: string, changedFilePath: string) => {
        void handleVaultFileChange(path, event, changedFilePath)
      })
      
      setLoading(false)
    } catch (error) {
      console.error('Fehler beim Öffnen des Vaults:', error)
      setLoading(false)
    }
  }, [setVaultPath, setFileTree, setNotes, setLoading, loadGraphData, resetGraphStore, clearAllTabs, handleVaultFileChange])
  
  const handleNewNote = useCallback(() => {
    if (!vaultPath) {
      handleOpenVault()
      return
    }
    const active = document.activeElement
    newNoteReturnFocusRef.current = active instanceof HTMLElement && active !== document.body ? active : null
    setNewNoteName('')
    setNewNoteError(null)
    setNewNoteDialogOpen(true)
    setTimeout(() => newNoteInputRef.current?.focus(), 50)
  }, [vaultPath, handleOpenVault])

  // Abbrechen/Escape/Hintergrund: Fokus zurück, damit der nächste Tastendruck wieder im
  // Editor landet. Nach dem Erstellen nicht — dann gehört der Fokus der neuen Notiz.
  const cancelNewNoteDialog = useCallback(() => {
    setNewNoteDialogOpen(false)
    const target = newNoteReturnFocusRef.current
    newNoteReturnFocusRef.current = null
    if (target?.isConnected) setTimeout(() => target.focus(), 0)
  }, [])

  const handleSubmitNewNote = useCallback(async () => {
    if (!window.electronAPI || !vaultPath || !newNoteName.trim()) return

    const name = newNoteName.trim()
    // Immer .md Endung erzwingen
    const fileName = name.endsWith('.md') ? name : `${name}.md`
    const targetFolder = notesRootFolder.trim().replace(/^\/+|\/+$/g, '')
    const relativePath = targetFolder ? `${targetFolder}/${fileName}` : fileName
    const filePath = `${vaultPath}/${relativePath}`

    try {
      if (targetFolder) {
        await window.electronAPI.ensureDir(`${vaultPath}/${targetFolder}`)
      }
      // Notiz erstellen
      const result = await window.electronAPI.createNote(filePath)

      // Dateibaum neu laden
      const tree = await window.electronAPI.readDirectory(vaultPath)
      setFileTree(tree)

      // Notiz zum Store hinzufügen
      const note = await createNoteFromFile(filePath, relativePath, result.content)
      addNote(note)
      selectNote(note.id)

      newNoteReturnFocusRef.current = null
      setNewNoteDialogOpen(false)
      setNewNoteName('')
    } catch (error) {
      console.error('Fehler beim Erstellen der Notiz:', error)
      // Der Hauptprozess legt exklusiv an und überschreibt nie: ein vergebener Name kommt als EEXIST zurück.
      setNewNoteError(String(error).includes('EEXIST') ? t('sidebar.newNoteExists') : t('sidebar.newNoteFailed'))
    }
  }, [vaultPath, newNoteName, notesRootFolder, setFileTree, addNote, selectNote, t])

  const handleNewFolder = useCallback(async () => {
    if (!window.electronAPI) return

    if (!vaultPath) {
      handleOpenVault()
      return
    }

    try {
      const folderPath = await window.electronAPI.promptNewFolder(vaultPath)
      if (!folderPath) return

      // Dateibaum neu laden
      const tree = await window.electronAPI.readDirectory(vaultPath)
      setFileTree(tree)
    } catch (error) {
      console.error('Fehler beim Erstellen des Ordners:', error)
    }
  }, [vaultPath, setFileTree, handleOpenVault])

  const handleOpenDailyNote = useCallback(async () => {
    if (!window.electronAPI || !vaultPath) return

    const now = new Date()
    const dateStr = formatDate(now, dailyNoteSettings.dateFormat)

    const fileName = `${dateStr} - Journal.md`
    // Vault-RELATIVER Pfad (mit Ordner) — das ist der `path` der Note. NICHT der absolute Pfad.
    const relativePath = dailyNoteSettings.folderPath
      ? `${dailyNoteSettings.folderPath}/${fileName}`
      : fileName
    const folder = dailyNoteSettings.folderPath
      ? `${vaultPath}/${dailyNoteSettings.folderPath}`
      : vaultPath
    const filePath = `${folder}/${fileName}`

    // Prüfen ob die Notiz schon existiert — `n.path` ist vault-relativ, NICHT der absolute filePath
    // (sonst matcht es nie → die Tagesnotiz würde bei jedem Klick aus der Vorlage überschrieben).
    const existingNote = notes.find(n => n.path === relativePath)
    if (existingNote) {
      selectNote(existingNote.id)
      return
    }

    try {
      // Ensure folder exists
      if (dailyNoteSettings.folderPath) {
        await window.electronAPI.ensureDir(folder)
      }

      // Load template content from Templates settings
      const config = await loadTemplateConfig(vaultPath)
      const templateId = dailyNoteSettings.templateId || 'dailyNote'
      let templateContent: string

      // Check built-in templates first, then custom
      if (templateId in config && templateId !== 'custom') {
        templateContent = config[templateId as keyof typeof config] as string
      } else {
        const custom = config.custom.find(t => t.id === templateId)
        templateContent = custom?.content || config.dailyNote
      }

      const parsed = parseTemplate(templateContent, `${dateStr} - Journal`)
      const content = parsed.content

      await window.electronAPI.writeFile(filePath, content)

      // Reload file tree
      const tree = await window.electronAPI.readDirectory(vaultPath)
      setFileTree(tree)

      // Add note to store and select it
      const note = await createNoteFromFile(filePath, relativePath, content)
      addNote(note)
      selectNote(note.id)
    } catch (error) {
      console.error('[Sidebar] Failed to create daily note:', error)
    }
  }, [vaultPath, notes, dailyNoteSettings, selectNote, addNote, setFileTree])

  // Beim Start: Letzten Vault automatisch laden (wartet auf onboardingCompleted)
  const onboardingCompleted = useUIStore((s) => s.onboardingCompleted)
  useEffect(() => {
    if (!onboardingCompleted) {
      // Reset loading guard when onboarding restarts, so vault reloads after completion
      isLoadingRef.current = false
      return
    }

    const loadLastVault = async () => {
      if (!window.electronAPI || isLoadingRef.current) return

      // Get the vault that should be loaded (set by onboarding or last used)
      let targetVault: string | null = null
      try {
        targetVault = await window.electronAPI.getLastVault()
      } catch (error) {
        console.error('[Sidebar] Failed to get last vault:', error)
        // Lesefehler ist nicht „kein Vault gespeichert“ (Codex F33).
        useNotesStore.getState().settleInitialVaultLoad('failed')
        return
      }
      if (!targetVault) {
        // Kein gespeicherter Vault: Startentscheidung ohne Sprung abschließen (Codex F27).
        useNotesStore.getState().settleInitialVaultLoad('none')
        return
      }

      // Skip if already loaded (same vault)
      if (vaultPath === targetVault) return

      isLoadingRef.current = true

      // Clean up old vault if switching
      if (vaultPath) {
        window.electronAPI.unwatchDirectory()
        resetGraphStore()
        clearAllTabs()
        setNotes([])
        setFileTree([])
      }

      try {
        console.log('[Sidebar] Auto-loading vault:', targetVault)

        setVaultPath(targetVault)

        // Cache + mtime parallel zum readDirectory anstoßen (überlappt die IPCs). Die
        // frühe FileTree-Anzeige bleibt nur durch readDirectory gegated. `.catch(()=>null)`
        // → kein unhandled-rejection, falls readDirectory zuerst wirft; loadAllNotes
        // fällt dann auf normalen Fetch zurück.
        const cachePrefetch = (window.electronAPI.loadNotesCache(targetVault) as Promise<NotesCache | null>).catch(() => null)
        const mtimePrefetch = (window.electronAPI.getFilesWithMtime(targetVault) as Promise<Array<{ path: string; mtime: number }>>).catch(() => null)

        // 1. FileTree SOFORT laden und anzeigen
        const tree = await window.electronAPI.readDirectory(targetVault)
        setFileTree(tree)
        setLoading(false) // UI sofort freigeben!

        console.log('[Sidebar] FileTree geladen, UI bereit')

        // 2. Notizen im HINTERGRUND laden (blockiert UI nicht)
        // requestIdleCallback oder setTimeout damit React erst rendern kann
        await new Promise(resolve => setTimeout(resolve, 50))

        setLoading(true) // Zeige Lade-Indikator für Notizen
        const loadedNotes = await loadAllNotes(targetVault, tree, await cachePrefetch, await mtimePrefetch)
        setNotes(loadedNotes)
        setLoading(false)

        // Graph-Daten aus dem Vault laden
        await loadGraphData(targetVault)

        // Nach Onboarding: Willkommen-Notiz genau EINMAL automatisch öffnen. Ohne das
        // transiente Flag würde sie bei jedem App-Start erneut aufspringen, solange
        // die Datei im Vault-Root liegt.
        // Beim Schwerpunkt „Agent“ ist der Agent-Tab die Begrüßung; eine automatische
        // Notizauswahl würde ihn über den Tab-Effekt in App.tsx wieder verdrängen (Codex F15).
        if (useUIStore.getState().welcomeNotePending) {
          useUIStore.getState().setWelcomeNotePending(false)
          const welcomeNote = useUIStore.getState().workFocus === 'agent' ? undefined : loadedNotes.find(n =>
            n.path === 'Willkommen.md' || n.path === 'Welcome.md'
          )
          if (welcomeNote) {
            selectNote(welcomeNote.id)
          }
        }

        // File-Watcher starten
        window.electronAPI.watchDirectory(targetVault, (event: string, changedFilePath: string) => {
          void handleVaultFileChange(targetVault!, event, changedFilePath)
        })

        setLoading(false)
        // Startladen fertig — aber nur „ready“, wenn inzwischen nicht über ⌘O ein anderer
        // Vault geöffnet wurde (Codex F28). Wirkt nur beim ersten Mal pro Prozess.
        useNotesStore.getState().settleInitialVaultLoad(
          useNotesStore.getState().vaultPath === targetVault ? 'ready' : 'failed'
        )
      } catch (error) {
        console.error('Fehler beim Auto-Laden des Vaults:', error)
        setLoading(false)
        useNotesStore.getState().settleInitialVaultLoad('failed')
      }
    }

    loadLastVault()
  }, [onboardingCompleted, vaultPath]) // Reagiert auf Settings-Laden UND Onboarding-Abschluss

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Die Sidebar ist auch ausgeblendet und unter dem Onboarding gemountet. Dort darf
      // weder ein Vault-Dialog am geführten Weg vorbei aufgehen noch ein verdeckter
      // „Neue Notiz“-Dialog die Tastatur übernehmen.
      if (useUIStore.getState().onboardingOpen) return
      // Nur reines Ctrl/Cmd+N — Shift/Alt-Kombinationen nicht abfangen,
      // damit globale Shortcuts wie CommandOrControl+Shift+N (Transport) nicht kollidieren.
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        handleNewNote()
      }
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        handleOpenVault()
      }
    }

    // Sprachbefehl „neue Notiz" nimmt denselben Weg wie Cmd+N und das Plus.
    const handleNewNoteEvent = () => handleNewNote()

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('mindgraph:newNote', handleNewNoteEvent)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('mindgraph:newNote', handleNewNoteEvent)
    }
  }, [handleNewNote, handleOpenVault])
  
  // Dialog für neue Notiz als Portal am body: die Sidebar bleibt auch ausgeblendet
  // gemountet (App.tsx), ihre Hülle ist dann aber display:none. So öffnen ⌘N, Palette
  // und Sprachbefehl den Dialog sichtbar, ohne die gespeicherte Sidebar-Wahl zu ändern.
  // QuickEventModal ist in App.tsx gemountet, damit er auch bei geschlossener Sidebar erreichbar bleibt.
  const newNoteDialog = newNoteDialogOpen ? createPortal(
    <div className="new-note-dialog-overlay" onClick={cancelNewNoteDialog}>
      <div className="new-note-dialog" role="dialog" aria-modal="true" aria-label={t('sidebar.newNote')} onClick={(e) => e.stopPropagation()}>
        <input
          ref={newNoteInputRef}
          type="text"
          placeholder="Name der neuen Notiz..."
          value={newNoteName}
          onChange={(e) => { setNewNoteName(e.target.value); setNewNoteError(null) }}
          aria-invalid={newNoteError ? true : undefined}
          aria-describedby={newNoteError ? 'new-note-error' : undefined}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && newNoteName.trim()) handleSubmitNewNote()
            if (e.key === 'Escape') cancelNewNoteDialog()
          }}
          autoFocus
        />
        {newNoteError && <p id="new-note-error" className="new-note-dialog-error" role="alert">{newNoteError}</p>}
        <div className="new-note-dialog-buttons">
          <button onClick={cancelNewNoteDialog}>
            Abbrechen
          </button>
          <button onClick={handleSubmitNewNote} className="btn-primary" disabled={!newNoteName.trim()}>
            Erstellen
          </button>
        </div>
      </div>
    </div>,
    document.body
  ) : null

  if (!sidebarVisible) {
    return newNoteDialog
  }
  
  return (
    <div className="sidebar" style={{ width: sidebarWidth }}>
      <div className="sidebar-header">
        <h2>MindGraph Notes</h2>
        <div className="sidebar-header-actions">
          {onOpenSearch && (
            <button className="btn-icon" onClick={onOpenSearch} title={t('sidebar.search')}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.3"/>
                <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
              </svg>
            </button>
          )}
          {dailyNoteSettings.enabled && vaultDailyNoteActive && (
            <button className="btn-icon" onClick={handleOpenDailyNote} title={t('sidebar.dailyNote')}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                <rect x="2" y="1.5" width="12" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.3"/>
                <path d="M5 5h6M5 8h6M5 11h3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
                <circle cx="12" cy="12" r="3.5" fill="var(--bg-primary)" stroke="currentColor" strokeWidth="1.3"/>
                <path d="M12 10.5v1.5h1.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          )}
          <button className="btn-icon sidebar-action-primary" onClick={handleNewNote} title={`${t('sidebar.newNote')} (Cmd+N)`}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
              <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
            </svg>
          </button>
          <button className="btn-icon" onClick={handleNewFolder} title={t('sidebar.newFolder')}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
              <path d="M2 4.5A1.5 1.5 0 013.5 3h3.379a1.5 1.5 0 011.06.44l.622.62a.5.5 0 00.354.147H12.5A1.5 1.5 0 0114 5.707V11.5a1.5 1.5 0 01-1.5 1.5h-9A1.5 1.5 0 012 11.5v-7z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M8 7v4M6 9h4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
            </svg>
          </button>
          <button className="btn-icon" onClick={handleOpenVault} title={t('sidebar.openVault')}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
              <path d="M2 4.5A1.5 1.5 0 013.5 3h3.379a1.5 1.5 0 011.06.44l.622.62a.5.5 0 00.354.147H12.5A1.5 1.5 0 0114 5.707V11.5a1.5 1.5 0 01-1.5 1.5h-9A1.5 1.5 0 012 11.5v-7z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>
      </div>
      
      {vaultPath ? (
        <>
          <div className="vault-info">
            <div className="vault-meta">
              <span className="vault-name">{vaultPath.split('/').pop()}</span>
              <span className="notes-count">
                {notes.length} {t('sidebar.notesCount')}
                {notesRootFolder && notesRootDisplayLabel && (
                  <span className="notes-root-badge" aria-label={`Standardordner: ${notesRootFolder}`}>
                    <svg width="10" height="10" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="M2 4.5A1.5 1.5 0 013.5 3h3.1a1.5 1.5 0 011.06.44l.54.54a.75.75 0 00.53.22h3.77A1.5 1.5 0 0114 5.7v5.8A1.5 1.5 0 0112.5 13h-9A1.5 1.5 0 012 11.5v-7z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    <span>{notesRootDisplayLabel}</span>
                  </span>
                )}
              </span>
            </div>
            <button
              className={`display-mode-toggle ${fileTreeDisplayMode === 'path' ? 'active' : ''}`}
              onClick={() => setFileTreeDisplayMode(fileTreeDisplayMode === 'name' ? 'path' : 'name')}
              title={fileTreeDisplayMode === 'name' ? 'Volle Pfade anzeigen' : 'Nur Dateinamen anzeigen'}
            >
              {fileTreeDisplayMode === 'name' ? (
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M3 3h8M3 7h8M3 11h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M2 3h10M4 7h8M6 11h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
              )}
            </button>
            {hasHiddenFolders && (
              <button
                className={`display-mode-toggle ${showHiddenFolders ? 'active' : ''}`}
                onClick={() => setShowHiddenFolders(!showHiddenFolders)}
                title={showHiddenFolders ? t('sidebar.hideHidden') : t('sidebar.showHidden')}
              >
                {showHiddenFolders ? (
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                    <path d="M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                    <circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="1.3"/>
                  </svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                    <path d="M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                    <circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="1.3"/>
                    <path d="M2 14L14 2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
                  </svg>
                )}
              </button>
            )}
          </div>
          {!notesRootFolder && (
            <div className="notes-root-setup">
              <span>{t('sidebar.setNotesFolder')}</span>
              <button
                type="button"
                onClick={async () => {
                  if (!vaultPath) return
                  const folder = await window.electronAPI.selectFolderInVault(vaultPath)
                  if (folder !== null) setNotesRootFolder(folder)
                }}
              >
                Wählen
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!vaultPath) return
                  await window.electronAPI.ensureDir(`${vaultPath}/Notes`)
                  const tree = await window.electronAPI.readDirectory(vaultPath)
                  setFileTree(tree)
                  setNotesRootFolder('Notes')
                }}
              >
                Notes
              </button>
            </div>
          )}
          {/* Plugin-Vertikale: reMarkable-Panel kommt aus src/plugins/remarkable/renderer
              über den Renderer-Slot. Kein harter Import — Deletion Test (Ordner weg → Slot leer). */}
          <PluginSlot slotId="sidebar.panel.remarkable" />
          <ExternalWidgetSlot slot="sidebar.panel" />
          <BookmarksBar />
          {/* Gespräche des Petrol-Chats — nur bei vorne liegendem Chat (Teil 1, Nutzer 05.11.2026). */}
          <PetrolChatHistory />
          <div className="sidebar-content">
            {/* Mit sichtbaren Gesprächen braucht der Dateibaum einen eigenen Kopf, sonst wirken die
                Farbfilter wie ein Teil der Gespräche (Codex F04, chat-verlauf-seitenleiste-design.md). */}
            {historyVisible && <div className="pinned-folders-header sidebar-notes-header">{t('petrolChat.historyNotesHeader')}</div>}
            <FileTree entries={fileTree} displayMode={fileTreeDisplayMode} />
          </div>
        </>
      ) : (
        <div className="sidebar-empty">
          {/* Ohne Vault: der Abschnitt sagt, dass nicht gespeichert wird (Codex F11). */}
          <PetrolChatHistory noVault />
          <p>{t('sidebar.noVaultOpen')}</p>
          <button className="btn-primary" onClick={handleOpenVault}>
            {t('sidebar.openVault')}
          </button>
        </div>
      )}

      {newNoteDialog}

    </div>
  )
}

// Hilfsfunktion zum rekursiven Laden aller Notizen MIT CACHE
async function loadAllNotes(
  basePath: string,
  entries: any[],
  prefetchedCache?: NotesCache | null,
  prefetchedMtime?: Array<{ path: string; mtime: number }> | null
): Promise<Note[]> {
  const startTime = Date.now()
  const notes: Note[] = []
  const NOTES_CACHE_VERSION = 4

  // 1. Cache und Dateien mit mtime — bereits vom Aufrufer parallel vorgeladen verwenden
  //    (überlappt mit readDirectory), sonst hier laden. mtime===null heißt Prefetch
  //    fehlgeschlagen → normaler Fetch als Fallback.
  console.log('[Sidebar] Starte Laden...')
  let cache: NotesCache | null
  let filesWithMtime: Array<{ path: string; mtime: number }>
  if (Array.isArray(prefetchedMtime)) {
    cache = prefetchedCache ?? null
    filesWithMtime = prefetchedMtime
  } else {
    [cache, filesWithMtime] = await Promise.all([
      window.electronAPI.loadNotesCache(basePath) as Promise<NotesCache | null>,
      window.electronAPI.getFilesWithMtime(basePath) as Promise<Array<{ path: string; mtime: number }>>
    ])
  }
  console.log(`[Sidebar] Cache und mtime geladen in ${Date.now() - startTime}ms`)

  const hasValidCache = cache?.version === NOTES_CACHE_VERSION && cache.vaultPath === basePath
  const cachedNotes = hasValidCache && cache ? cache.notes : {}
  const newCache: NotesCache = {
    version: NOTES_CACHE_VERSION,
    vaultPath: basePath,
    notes: {}
  }

  if (!hasValidCache && cache) {
    console.log('[Sidebar] Invalidiere veralteten Notes-Cache (Version oder Vault-Pfad abweichend)')
  }

  // Map für schnellen mtime-Lookup
  const mtimeMap = new Map(filesWithMtime.map(f => [f.path, f.mtime]))

  // Check if PDF companion feature is enabled
  const { pdfCompanionEnabled } = useUIStore.getState()

  // Sammle alle PDFs und existierende Companions
  const companionPaths = new Set<string>()

  if (pdfCompanionEnabled) {
    function collectPdfCompanions(items: any[]) {
      for (const item of items) {
        if (item.isDirectory && item.children) {
          collectPdfCompanions(item.children)
        } else if (!item.isDirectory && item.path.endsWith('.pdf.md')) {
          companionPaths.add(item.path)
        }
      }
    }
    collectPdfCompanions(entries)
  }

  // 2. Alle Markdown-Pfade sammeln (ohne PDF-Companions wenn pdfCompanionEnabled)
  const allMdPaths = filesWithMtime
    .map(f => f.path)
    .filter(p => !(pdfCompanionEnabled && p.endsWith('.pdf.md')))

  // 3. Trenne gecachte von neuen Dateien
  const cachedPaths: string[] = []
  const newPaths: string[] = []

  for (const relativePath of allMdPaths) {
    const mtime = mtimeMap.get(relativePath)!
    const cached = cachedNotes[relativePath]
    if (cached && cached.mtime === mtime) {
      cachedPaths.push(relativePath)
    } else {
      newPaths.push(relativePath)
    }
  }

  console.log(`[Sidebar] ${cachedPaths.length} aus Cache, ${newPaths.length} neu zu laden`)

  // Collect frontmatter from cache for dataview
  const frontmatterMap = new Map<string, NoteFrontmatter>()

  // 4. Gecachte Notizen OHNE Content laden (super schnell!)
  let fromCache = 0
  for (const relativePath of cachedPaths) {
    const cached = cachedNotes[relativePath]!
    fromCache++
    const note: Note = {
      id: cached.id,
      path: cached.path,
      title: cached.title,
      content: '', // Content wird lazy geladen!
      outgoingLinks: cached.outgoingLinks,
      incomingLinks: [],
      tags: cached.tags,
      headings: cached.headings,
      blocks: cached.blocks,
      sourcePdf: cached.sourcePdf,
      taskStats: cached.taskStats, // Task-Stats aus Cache für Vault-Statistiken
      createdAt: new Date(cached.createdAt),
      modifiedAt: new Date(cached.modifiedAt)
    }
    // Collect cached frontmatter for dataview
    if (cached.frontmatter) {
      frontmatterMap.set(cached.id, cached.frontmatter)
    }
    newCache.notes[relativePath] = cached
    notes.push(note)
  }

  // 5. Nur NEUE Dateien laden und parsen
  let fromDisk = 0
  if (newPaths.length > 0) {
    const readStart = Date.now()
    const newContents = await window.electronAPI.readFilesBatch(basePath, newPaths) as Record<string, string | null>
    console.log(`[Sidebar] ${newPaths.length} neue Dateien in ${Date.now() - readStart}ms gelesen`)

    for (const relativePath of newPaths) {
      const content = newContents[relativePath]
      if (content === null) continue

      const mtime = mtimeMap.get(relativePath)!
      fromDisk++
      try {
        const fullPath = `${basePath}/${relativePath}`
        const note = await createNoteFromFile(fullPath, relativePath, content)

        // Task-Stats extrahieren für Cache
        const taskStats = extractTaskStatsForCache(content)
        note.taskStats = taskStats

        // Frontmatter für Dataview Cache extrahieren
        const frontmatter = parseFrontmatter(content)
        // Add to frontmatter map for dataview
        frontmatterMap.set(note.id, frontmatter)

        // Zum Cache hinzufügen
        newCache.notes[relativePath] = {
          id: note.id,
          path: note.path,
          title: note.title,
          outgoingLinks: note.outgoingLinks,
          tags: note.tags,
          headings: note.headings,
          blocks: note.blocks,
          sourcePdf: note.sourcePdf,
          taskStats: taskStats,
          frontmatter: frontmatter,  // Frontmatter für Dataview
          mtime: mtime,
          createdAt: note.createdAt.getTime(),
          modifiedAt: note.modifiedAt.getTime()
        }
        notes.push(note)
      } catch {
        // Datei konnte nicht geparst werden
      }
    }
  }

  console.log(`[Sidebar] ${fromCache} aus Cache (ohne Content), ${fromDisk} neu geparst`)

  // 5. PDF Companion Handling (auch aus Batch-Ergebnis)
  if (pdfCompanionEnabled && companionPaths.size > 0) {
    // Companions wurden schon im Batch gelesen, hole sie aus allContents
    // Aber sie wurden gefiltert - lade sie separat mit Batch
    const companionPathsArray = Array.from(companionPaths)
    const companionContents = await window.electronAPI.readFilesBatch(basePath, companionPathsArray) as Record<string, string | null>

    for (const companionPath of companionPathsArray) {
      const content = companionContents[companionPath]
      if (!content) continue

      const mtime = mtimeMap.get(companionPath)
      const cached = cachedNotes[companionPath]

      // Extrahiere source PDF
      const sourceMatch = content.match(/source:\s*"([^"]+)"/)
      const companionDir = companionPath.substring(0, companionPath.lastIndexOf('/'))
      const sourcePdf = sourceMatch
        ? (companionDir ? `${companionDir}/${sourceMatch[1]}` : sourceMatch[1])
        : undefined

      if (cached && mtime && cached.mtime === mtime) {
        // Cache-Hit
        const note: Note = {
          id: cached.id,
          path: cached.path,
          title: cached.title,
          content,
          outgoingLinks: cached.outgoingLinks,
          incomingLinks: [],
          tags: cached.tags,
          headings: cached.headings,
          blocks: cached.blocks,
          sourcePdf,
          taskStats: cached.taskStats,
          createdAt: new Date(cached.createdAt),
          modifiedAt: new Date(cached.modifiedAt)
        }
        newCache.notes[companionPath] = cached
        notes.push(note)
      } else {
        // Cache-Miss
        try {
          const fullPath = `${basePath}/${companionPath}`
          const note = await createNoteFromFile(fullPath, companionPath, content)
          note.sourcePdf = sourcePdf

          // Task-Stats extrahieren
          const taskStats = extractTaskStatsForCache(content)
          note.taskStats = taskStats

          if (mtime) {
            newCache.notes[companionPath] = {
              id: note.id,
              path: note.path,
              title: note.title,
              outgoingLinks: note.outgoingLinks,
              tags: note.tags,
              headings: note.headings,
              blocks: note.blocks,
              sourcePdf,
              taskStats,
              mtime,
              createdAt: note.createdAt.getTime(),
              modifiedAt: note.modifiedAt.getTime()
            }
          }
          notes.push(note)
        } catch {
          // Companion konnte nicht geparst werden
        }
      }
    }
  }

  // 6. Populate dataview store's frontmatter cache
  // This is critical because notes are loaded without content, so frontmatter must come from cache
  const dataviewState = useDataviewStore.getState()
  const currentFmCache = new Map(dataviewState.frontmatterCache)
  for (const [noteId, fm] of frontmatterMap) {
    currentFmCache.set(noteId, fm)
  }
  useDataviewStore.setState({ frontmatterCache: currentFmCache })
  console.log(`[Sidebar] Dataview frontmatter cache populated with ${frontmatterMap.size} entries`)

  // 7. Cache speichern (im Hintergrund)
  window.electronAPI.saveNotesCache(basePath, newCache).catch(console.error)

  const elapsed = Date.now() - startTime
  console.log(`[Sidebar] ${notes.length} Notizen in ${elapsed}ms geladen (${fromCache} aus Cache, ${fromDisk} neu geparst)`)

  return notes
}
