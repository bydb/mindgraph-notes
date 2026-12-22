import { registerMoveFlush, moveBlocksSave, flushMarkdownForMove } from '../../utils/editorMoves'
import React, { useEffect, useRef, useCallback, useState, useMemo, memo } from 'react'
import { EditorState, Compartment } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { markdown } from '@codemirror/lang-markdown'
import { syntaxHighlighting, defaultHighlightStyle, LanguageDescription } from '@codemirror/language'
import { javascript } from '@codemirror/lang-javascript'
import { html } from '@codemirror/lang-html'
import { css as cssLanguage } from '@codemirror/lang-css'
import MarkdownIt from 'markdown-it'
import taskLists from 'markdown-it-task-lists'
import footnote from 'markdown-it-footnote'
import texmath from 'markdown-it-texmath'
import TurndownService from 'turndown'
import { tables as turndownTables } from 'turndown-plugin-gfm'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import 'katex/contrib/mhchem/mhchem.js'  // Chemie-Support (mhchem)
import mermaid from 'mermaid'
import { useNotesStore, createNoteFromFile } from '../../stores/notesStore'
import { useUIStore, WORDPRESS_DEFAULTS, type EditorExportKind } from '../../stores/uiStore'
import { usePluginConfig } from '../../plugins/config'
import { useTabStore } from '../../stores/tabStore'
import { useShallow } from 'zustand/react/shallow'
import { useTranslation } from '../../utils/translations'
import { sanitizeHtml, escapeHtml } from '../../utils/sanitize'
import { extractLinks, extractTags, extractTitle, extractHeadings, extractBlocks, resolvePluginFileLink, findNoteForWikilink, straightenQuotes } from '../../utils/linkExtractor'
import { applyHighlights, clearHighlights, matchRanges } from '../../utils/inNoteSearch'
import { resolvePluginEmbedTarget, buildPluginEmbedFrame, mountPluginEmbedBody, parsePluginEmbedSize } from '../../utils/pluginEmbeds'
import { WikilinkAutocomplete, AutocompleteMode, BlockSelectionInfo } from './WikilinkAutocomplete'
import { FileKindIcon } from './FileKindIcon'
import { openVaultFileLink } from '../../utils/openVaultFileLink'
import { resolveFileLink } from '../../../shared/resolveFileLink'
import { embedCandidatePaths } from '../../../shared/embedCandidates'
import type { FileEntry } from '../../../shared/types'
import { flattenFilePaths, planFileDrop, parseVaultFilesDrag, VAULT_FILES_DRAG_TYPE, type VaultFileKind } from '../../../shared/fileLinkTarget'
import { suggestLinkTargets, firstSelectableIndex, stepSelectableIndex } from '../../../shared/linkSuggestions'
import { SlashCommandMenu } from './SlashCommandMenu'
import { livePreviewExtension } from './extensions/livePreview'
import { imageHandlingExtension } from './extensions/imageHandling'
import { languageToolExtension, setLanguageToolMatches, setCorrectionHighlights, setLtErrorClickHandler, type LanguageToolMatch, type LanguageToolPopupMatch } from './extensions/languageTool'
import { AiActionBar, type AiProposalMeta } from './AiActionBar'
import { diffLines } from '../../utils/blockDiff'
import { dataviewExtension, setDataviewNotes, setDataviewLanguage, setDataviewViewMode, setNoteClickHandler } from './extensions/dataview'
import { useDataviewStore } from '../../stores/dataviewStore'
import { PropertiesPanel } from './PropertiesPanel'
import { FormattingToolbar } from './FormattingToolbar'
import { AIContextMenu, AIResult } from './AIContextMenu'
import { AIImageDialog } from './AIImageDialog'
import { PublishToWordPressModal } from './PublishToWordPressModal'
import { insertAIResultWithFootnote } from '../../utils/aiFootnote'
import {
  ANNO_COLORS,
  AnnoColorDef,
  computePageFromRange,
  findQuoteLocation,
  getFrontmatterField,
  noteBaseName,
  annotationRelPathFor,
  buildAnnotationFileHeader,
  buildAnnotationBlock,
  makeAnnotationId,
  parseAnnotationAnchors,
  applyStoredHighlights
} from '../../utils/annotations'
import { isImageFile, findImageInVault, extractImageFromDataTransfer, fileToBase64 } from '../../utils/imageUtils'
import { highlightCode } from '../../utils/highlightSetup'
import { renderedCodeBlockRule } from '../../utils/wysiwygCodeBlockRule'
import { noteEmbedRule, renderNoteEmbedHtml } from '../../utils/wysiwygNoteEmbedRule'
import { speak, stopSpeaking } from '../../utils/voice/tts'
import { markdownToSpeakable } from '../../../shared/speakableText'
import { startDictation, type DictationHandle } from '../../utils/voice/stt'
import { useIsModuleEnabled } from '../../utils/modules'
import { useVoiceStore } from '../../stores/voiceStore'
import { getNoteKind, stripNoteKindMarker, splitZettelTitle, addTagToFrontmatter, getFrontmatterTags } from '../../utils/noteKind'
import { setAiProvenanceInContent, getAiProvenance, todayIsoDate } from '../../../shared/aiProvenance'
import { ContextPanel } from './ContextPanel'
import { NoteDocumentHeader, deriveCreatedDate, formatCreatedDate } from './NoteDocumentHeader'
import { isBrainNote, brainNoteLabel } from '../../utils/brainNote'
import { BrainIcon } from '../BrainIcon'
import { readClipboardText, writeClipboardText } from '../../utils/clipboard'
import { cloudRoutesForFeature, cloudProviderForSentinel, type CloudProviderId } from '../../../shared/llmBackend'
import { useNoteAgentStore, EMPTY_AGENT_SCOPE, type AcceptOpenTarget } from '../../stores/noteAgentStore'
import { chatModelsOnly } from '../../../shared/chatModels'
import { resolveAgentModel } from '../../../shared/localServer'
import { loadOllamaModels } from '../../utils/ollamaModels'


const markdownCodeLanguages = [
  LanguageDescription.of({
    name: 'javascript',
    alias: ['js', 'node', 'nodejs', 'mjs', 'cjs'],
    support: javascript(),
  }),
  LanguageDescription.of({
    name: 'typescript',
    alias: ['ts', 'cts', 'mts'],
    support: javascript({ typescript: true }),
  }),
  LanguageDescription.of({
    name: 'jsx',
    support: javascript({ jsx: true }),
  }),
  LanguageDescription.of({
    name: 'tsx',
    support: javascript({ jsx: true, typescript: true }),
  }),
  LanguageDescription.of({
    name: 'html',
    alias: ['xml'],
    support: html(),
  }),
  LanguageDescription.of({
    name: 'css',
    support: cssLanguage(),
  }),
]

// Akzeptiert "Start"/"Startzeit" bzw. "Ende"/"Endzeit", die Zeit außerhalb (**Start:** 07:53)
// ODER innerhalb der Fett-Markierung (**Startzeit: 07:53**), optional als Listenpunkt, inkl. NBSP.
function parseWorkTimeLine(line: string, label: 'Start' | 'Ende'): number | null {
  const labelPattern = label === 'Start' ? 'Start(?:zeit)?' : 'End(?:e|zeit)'
  const match = line.match(new RegExp(`^\\s*(?:[-*]\\s*)?(?:\\*\\*|__)?${labelPattern}\\s*:\\s*(?:\\*\\*|__)?\\s*(\\d{1,2})[:.](\\d{2})\\s*(?:\\*\\*|__)?\\s*$`, 'i'))
  if (!match) return null

  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null

  return hours * 60 + minutes
}

function formatWorkDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return `${hours}h ${minutes}m`
}

// Liest eine "**Pause:** 30 min"-Zeile im angegebenen Zeilenfenster; 0 wenn keine gefunden.
function parseWorkTimePause(lines: string[], from: number, to: number): number {
  for (let i = Math.max(0, from); i <= to && i < lines.length; i++) {
    const m = lines[i].match(/^\s*(?:[-*]\s*)?(?:\*\*|__)?Pause\s*:\s*(?:\*\*|__)?\s*(\d+)\s*min/i)
    if (m) return Number(m[1])
  }
  return 0
}

function updateWorkTimeFields(content: string): string {
  const newline = content.includes('\r\n') ? '\r\n' : '\n'
  const lines = content.split(/\r?\n/)
  let changed = false

  for (let startIndex = 0; startIndex < lines.length; startIndex++) {
    const startMinutes = parseWorkTimeLine(lines[startIndex], 'Start')
    if (startMinutes === null) continue

    const endMinutes = parseWorkTimeLine(lines[startIndex + 1] ?? '', 'Ende')
    if (endMinutes === null) continue

    // Arbeitszeit-Zeile in den nächsten Zeilen suchen (eine Pause-/Leerzeile darf dazwischen liegen)
    let workTimeIndex = -1
    let workTimePrefix = ''
    for (let i = startIndex + 2; i <= startIndex + 5 && i < lines.length; i++) {
      const m = lines[i].match(/^(\s*(?:[-*]\s*)?(?:\*\*|__)?Arbeitszeit\s*:\s*(?:\*\*|__)?\s*).*$/i)
      if (m) {
        workTimeIndex = i
        workTimePrefix = m[1]
        break
      }
      // Bei der nächsten Start-Zeile abbrechen, um nicht in den Folgetag zu greifen
      if (parseWorkTimeLine(lines[i], 'Start') !== null) break
    }
    if (workTimeIndex === -1) continue

    // Pause kann vor der Arbeitszeit-Zeile (Start/Ende/Pause/Arbeitszeit) oder darunter
    // (Arbeitszeit/Leerzeile/Pause) stehen → großzügiges Fenster um den Block herum.
    const pauseMinutes = parseWorkTimePause(lines, startIndex + 1, workTimeIndex + 2)
    const grossMinutes = endMinutes >= startMinutes
      ? endMinutes - startMinutes
      : endMinutes + (24 * 60) - startMinutes
    const durationMinutes = Math.max(0, grossMinutes - pauseMinutes)
    // Genau ein Leerzeichen vor dem Wert — turndown strippt den Template-Space sonst → "…:**9h 12m"
    const prefix = workTimePrefix.replace(/[ \t\u00a0]+$/, '')
    const nextLine = `${prefix} ${formatWorkDuration(durationMinutes)}`

    if (lines[workTimeIndex] !== nextLine) {
      lines[workTimeIndex] = nextLine
      changed = true
    }
  }

  return changed ? lines.join(newline) : content
}

// Mermaid initialisieren
mermaid.initialize({
  startOnLoad: false,
  theme: 'dark',
  securityLevel: 'strict',
  fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif'
})

// Formatierungs-Kontextmenü Komponente
interface FormatMenuProps {
  x: number
  y: number
  onFormat: (type: string) => void
  onClose: () => void
  previewMode?: boolean
  onOpenAI?: () => void
}

const FormatMenu: React.FC<FormatMenuProps> = memo(({ x, y, onFormat, onClose, previewMode, onOpenAI }) => {
  const { t } = useTranslation()
  const menuRef = useRef<HTMLDivElement>(null)
  const [adjustedPos, setAdjustedPos] = useState({ x, y })

  // Position anpassen um im Viewport zu bleiben
  useEffect(() => {
    if (menuRef.current) {
      const rect = menuRef.current.getBoundingClientRect()
      const padding = 8
      let newX = x
      let newY = y

      // Rechter Rand
      if (x + rect.width + padding > window.innerWidth) {
        newX = window.innerWidth - rect.width - padding
      }
      // Unterer Rand
      if (y + rect.height + padding > window.innerHeight) {
        newY = window.innerHeight - rect.height - padding
      }
      // Mindestens am Rand
      newX = Math.max(padding, newX)
      newY = Math.max(padding, newY)

      if (newX !== x || newY !== y) {
        setAdjustedPos({ x: newX, y: newY })
      }
    }
  }, [x, y])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [onClose])

  const svgProps = { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

  const icons = {
    cut: <svg {...svgProps}><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>,
    copy: <svg {...svgProps}><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>,
    paste: <svg {...svgProps}><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/></svg>,
    bold: <svg {...svgProps}><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg>,
    italic: <svg {...svgProps}><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg>,
    code: <svg {...svgProps}><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>,
    strikethrough: <svg {...svgProps}><line x1="4" y1="12" x2="20" y2="12"/><path d="M16 4c-1.5 0-3 .5-3 2 0 3 6 3 6 6 0 1.5-1.5 2-3 2"/><path d="M8 20c1.5 0 3-.5 3-2 0-3-6-3-6-6 0-1.5 1.5-2 3-2"/></svg>,
    link: <svg {...svgProps}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>,
    wikilink: <svg {...svgProps}><rect x="2" y="6" width="7" height="12" rx="1"/><rect x="15" y="6" width="7" height="12" rx="1"/><line x1="9" y1="12" x2="15" y2="12"/></svg>,
    task: <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><path d="M9 12l2 2 4-4"/></svg>,
    taskReminder: <svg {...svgProps}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
    footnote: <svg {...svgProps}><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/><circle cx="17" cy="6" r="3" fill="currentColor" stroke="none"/></svg>,
    heading: <svg {...svgProps}><path d="M4 4v16"/><path d="M20 4v16"/><path d="M4 12h16"/></svg>,
    quote: <svg {...svgProps}><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V21z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3z"/></svg>,
    note: <svg {...svgProps}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>,
    tip: <svg {...svgProps}><line x1="9" y1="18" x2="15" y2="18"/><line x1="10" y1="22" x2="14" y2="22"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/></svg>,
    warning: <svg {...svgProps}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
    summary: <svg {...svgProps}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>,
  }

  const formatOptions = previewMode ? [
    { type: 'copy', label: t('format.copy'), icon: icons.copy, shortcut: 'Cmd+C' },
  ] : [
    { type: 'cut', label: t('format.cut'), icon: icons.cut, shortcut: 'Cmd+X' },
    { type: 'copy', label: t('format.copy'), icon: icons.copy, shortcut: 'Cmd+C' },
    { type: 'paste', label: t('format.paste'), icon: icons.paste, shortcut: 'Cmd+V' },
    { type: 'divider', label: '', icon: '', shortcut: '' },
    { type: 'bold', label: t('format.bold'), icon: icons.bold, shortcut: 'Cmd+B' },
    { type: 'italic', label: t('format.italic'), icon: icons.italic, shortcut: 'Cmd+I' },
    { type: 'code', label: t('format.code'), icon: icons.code, shortcut: 'Cmd+`' },
    { type: 'strikethrough', label: t('format.strikethrough'), icon: icons.strikethrough, shortcut: '' },
    { type: 'link', label: t('format.link'), icon: icons.link, shortcut: '' },
    { type: 'wikilink', label: t('format.wikilink'), icon: icons.wikilink, shortcut: '' },
    { type: 'divider', label: '', icon: '', shortcut: '' },
    { type: 'task', label: t('format.task'), icon: icons.task, shortcut: '' },
    { type: 'task-reminder', label: t('format.taskReminder'), icon: icons.taskReminder, shortcut: '' },
    { type: 'footnote', label: t('format.footnote'), icon: icons.footnote, shortcut: '' },
    { type: 'divider', label: '', icon: '', shortcut: '' },
    { type: 'heading1', label: t('format.heading1'), icon: icons.heading, shortcut: '' },
    { type: 'heading2', label: t('format.heading2'), icon: icons.heading, shortcut: '' },
    { type: 'heading3', label: t('format.heading3'), icon: icons.heading, shortcut: '' },
    { type: 'divider', label: '', icon: '', shortcut: '' },
    { type: 'quote', label: t('format.quote'), icon: icons.quote, shortcut: '' },
    { type: 'callout-note', label: 'Callout: Note', icon: icons.note, shortcut: '' },
    { type: 'callout-tip', label: 'Callout: Tip', icon: icons.tip, shortcut: '' },
    { type: 'callout-warning', label: 'Callout: Warning', icon: icons.warning, shortcut: '' },
    { type: 'callout-summary', label: 'Callout: Summary', icon: icons.summary, shortcut: '' },
  ]

  return (
    <div
      ref={menuRef}
      className="format-menu"
      onMouseDown={e => e.preventDefault()}
      style={{
        position: 'fixed',
        left: adjustedPos.x,
        top: adjustedPos.y,
        zIndex: 1000
      }}
    >
      {onOpenAI && (
        <>
          <button
            className="format-menu-item"
            onClick={() => { onOpenAI(); onClose() }}
            title={t('ai.assistant')}
          >
            <span className="format-menu-icon">🤖</span>
            <span className="format-menu-label">{t('ai.assistant')}</span>
            <span className="format-menu-shortcut">Cmd+Shift+A</span>
          </button>
          <div className="format-menu-divider" />
        </>
      )}
      {formatOptions.map((option, index) => (
        option.type === 'divider' ? (
          <div key={index} className="format-menu-divider" />
        ) : (
          <button
            key={option.type}
            className="format-menu-item"
            onClick={() => onFormat(option.type)}
            title={option.shortcut || option.label}
          >
            <span className="format-menu-icon">{option.icon}</span>
            <span className="format-menu-label">{option.label}</span>
            {option.shortcut && <span className="format-menu-shortcut">{option.shortcut}</span>}
          </button>
        )
      ))}
    </div>
  )
})

FormatMenu.displayName = 'FormatMenu'

// Markdown-it instance mit Optionen
const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  breaks: true,
  highlight: highlightCode
})

// Quellzeile an Block-Elementen (Sprung zur Textstelle aus dem Vault-Chat, F28): 0-basierte
// Body-Zeile + `env.sourceLineOffset` (Zeilen des Frontmatters) = 0-basierte Dateizeile.
// Callouts werden VOR dem Rendern durch HTML ersetzt, das mehr Zeilen hat als der Quelltext —
// danach wären alle Zeilenangaben verschoben (real: Sprung sechs Zeilen zu früh). Deshalb trägt
// jeder Callout-Wrapper `data-line-delta` (Zeilen im HTML minus Zeilen im Quelltext), und die
// Regel zieht die aufgelaufene Differenz von allen folgenden Blöcken ab.
md.core.ruler.push('source_lines', (state) => {
  const offset = Number((state.env as { sourceLineOffset?: number })?.sourceLineOffset ?? 0)
  let delta = 0
  for (const token of state.tokens) {
    if (!token.map) continue
    if (token.nesting === 1) {
      token.attrSet('data-source-line', String(Math.max(0, token.map[0] - delta + offset)))
    }
    if (token.type === 'html_block') {
      const m = /data-line-delta="(-?\d+)"/.exec(token.content)
      if (m) delta += Number(m[1])
    }
  }
})

// Task-Listen Plugin aktivieren (für - [ ] und - [x] Syntax)
// WICHTIG: label:false. Mit label:true+labelAfter:true rendert das Plugin den Task-Text
// DOPPELT — einmal als gerendertes Inline-Content, einmal als Rohtext im <label
// class="task-list-item-label">. Im WYSIWYG-Roundtrip (Lesen-Modus → turndown) serialisiert
// Turndown BEIDE Kopien → exponentielle Verdopplung des Task-Textes bei jedem (Auto-)Speichern
// (2→4→8→16…) plus Backslash-Wachstum auf `**`/`__`. Betraf nur Task-Zeilen. Empirisch
// reproduziert; label:false liefert genau EINE Kopie. Die Checkbox bleibt klickbar über
// `data-line` (processTaskCheckboxes + Click-Handler) — das native <label>-Klick-Toggle
// brauchen wir nicht (der App-Handler arbeitet ohnehin auf der Markdown-Quelle).
md.use(taskLists, {
  enabled: true,
  label: false
})

// Fußnoten Plugin aktivieren (für [^1] Syntax)
md.use(footnote)

// LaTeX/Math Plugin mit KaTeX (inkl. Chemie-Support via mhchem)
// Beide Delimiter-Formate: $...$ und \(...\)
const katexOptions = { throwOnError: false, trust: false, strict: false }
md.use(texmath, { engine: katex, delimiters: 'dollars', katexOptions })
md.use(texmath, { engine: katex, delimiters: 'brackets', katexOptions })

const wysiwygTurndown = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
})

// GFM-Tabellen müssen den WYSIWYG-Roundtrip überstehen. Ohne diese Regel hat Turndown
// keine Tabellen-Behandlung und flacht das gerenderte <table> zu Einzelzeilen ab
// (Datenverlust). Nur `tables` einbinden — NICHT das volle `gfm`-Bundle, dessen
// `taskListItems` mit der Custom-`taskCheckbox`-Regel unten kollidieren würde.
wysiwygTurndown.use(turndownTables)

// Turndown's Default-Escape macht aus `[`, `]` und `\` Backslash-Escapes — im
// WYSIWYG-Roundtrip zerstört das Wikilinks und Task-Datumsmarker
// (`(@[[2026-05-08]])`) und verdoppelt bei jedem Commit die Backslashes
// (Korruptionsmuster 0 → 1 → 3 → 7 …). Auch `_` escapen wir nicht, weil es in
// Dateinamen/Identifiern omnipräsent ist. Block-Start-Marker (Headings, Quotes,
// Listen) bleiben escaped, damit Klartext nicht plötzlich zu Block-Syntax wird.
wysiwygTurndown.escape = (input: string) =>
  input
    // Idempotent: ein bereits escaptes `\*` NICHT erneut zu `\\*` verdoppeln (sonst
    // Backslash-Wachstum bei jedem Roundtrip auf schon leicht beschädigten Notizen).
    .replace(/(?<!\\)\*/g, '\\*')
    .replace(/^-/g, '\\-')
    .replace(/^\+ /g, '\\+ ')
    .replace(/^(=+)/g, '\\$1')
    .replace(/^(#{1,6}) /g, '\\$1 ')
    .replace(/`/g, '\\`')
    .replace(/^~~~/g, '\\~~~')
    .replace(/^>/g, '\\>')
    .replace(/^(\d+)\. /g, '$1\\. ')

wysiwygTurndown.addRule('wikilink', {
  filter: (node) => node.nodeName === 'A' && (node as HTMLElement).classList.contains('wikilink'),
  replacement: (content, node) => {
    const el = node as HTMLElement
    const target = el.getAttribute('data-link') || content
    const fragment = el.getAttribute('data-fragment') || ''
    const linkTarget = `${target}${fragment ? `#${fragment}` : ''}`
    return content && content !== linkTarget ? `[[${linkTarget}|${content}]]` : `[[${linkTarget}]]`
  }
})

wysiwygTurndown.addRule('taskCheckbox', {
  filter: (node) => node.nodeName === 'INPUT' && (node as HTMLInputElement).type === 'checkbox',
  replacement: (_content, node) => ((node as HTMLInputElement).checked ? '[x] ' : '[ ] ')
})

// Code-Blöcke: rekonstruiert Zeilenumbrüche aus den .code-line-Spans des
// Lesen-Modus-Renderings — Turndowns Default presste jeden Code-Block auf EINE
// Zeile zusammen (Details + Regressionstest in utils/wysiwygCodeBlockRule.ts).
wysiwygTurndown.addRule('renderedCodeBlock', renderedCodeBlockRule)

// Notiz-Einbettung ![[Notiz]]: ohne diese Regel schrieb der Lesen-Modus den eingebetteten
// Notizinhalt als Text in die Notiz (Details in utils/wysiwygNoteEmbedRule.ts).
wysiwygTurndown.addRule('noteEmbed', noteEmbedRule)

wysiwygTurndown.addRule('wikiImage', {
  filter: (node) => {
    if (node.nodeName !== 'IMG') return false
    const el = node as HTMLElement
    const dataSrc = el.getAttribute('data-src')
    const src = el.getAttribute('src') || ''
    const alt = el.getAttribute('alt') || ''
    return Boolean(dataSrc) || (src.startsWith('data:image') && isImageFile(alt))
  },
  replacement: (_content, node) => {
    const el = node as HTMLElement
    const src = el.getAttribute('data-src') || el.getAttribute('alt') || ''
    const width = (el as HTMLImageElement).style.width?.replace('px', '')
    return src ? `![[${src}${width ? `|${width}` : ''}]]` : ''
  }
})

wysiwygTurndown.addRule('math', {
  filter: (node) => node.nodeName === 'SPAN' && (node as HTMLElement).classList.contains('katex'),
  replacement: (_content, node) => {
    const el = node as HTMLElement
    const tex = el.querySelector('annotation[encoding="application/x-tex"]')?.textContent || ''
    if (!tex) return ''

    const display = Boolean(el.closest('.katex-display'))
    return display ? `\n\n$$\n${tex}\n$$\n\n` : `$${tex}$`
  }
})

// Embed-Rekonstruktion: Die markdown-it-Renderer ersetzen `![[file.pdf]]`, ` ```mermaid`-Blöcke etc.
// durch dekorierte DOM-Container. Beim WYSIWYG-Roundtrip müssen wir die Original-Syntax aus den
// data-Attributen wiederherstellen, sonst gehen die Embeds beim Speichern verloren.
wysiwygTurndown.addRule('pdfEmbed', {
  filter: (node) => node.nodeName === 'DIV' && (node as HTMLElement).classList.contains('pdf-embed'),
  replacement: (_content, node) => {
    const filename = (node as HTMLElement).getAttribute('data-filename') || ''
    return filename ? `\n\n![[${filename}]]\n\n` : ''
  }
})

wysiwygTurndown.addRule('officeEmbed', {
  filter: (node) => node.nodeName === 'DIV' && (node as HTMLElement).classList.contains('office-embed'),
  replacement: (_content, node) => {
    const filename = (node as HTMLElement).getAttribute('data-filename') || ''
    return filename ? `\n\n![[${filename}]]\n\n` : ''
  }
})

// Plugin-Embed (R2): rekonstruiert ![[datei.ext]] aus data-filename — der gemountete
// Plugin-Inhalt (SVG etc.) darf NIE in die Markdown-Quelle wandern. Die Größen-Syntax
// (data-width/data-height) muss den Roundtrip überleben, sonst verliert jeder WYSIWYG-Save sie.
wysiwygTurndown.addRule('pluginEmbed', {
  filter: (node) => node.nodeName === 'DIV' && (node as HTMLElement).classList.contains('plugin-embed'),
  replacement: (_content, node) => {
    const el = node as HTMLElement
    const filename = el.getAttribute('data-filename') || ''
    const width = el.getAttribute('data-width')
    const height = el.getAttribute('data-height')
    const sizeSuffix = width ? `|${width}${height ? `x${height}` : ''}` : ''
    return filename ? `\n\n![[${filename}${sizeSuffix}]]\n\n` : ''
  }
})

wysiwygTurndown.addRule('mermaidContainer', {
  filter: (node) => node.nodeName === 'DIV' && (node as HTMLElement).classList.contains('mermaid-container'),
  replacement: (_content, node) => {
    const el = node as HTMLElement
    // Nach Mermaid-Render ist der <pre>-Inhalt durch SVG ersetzt → data-source nutzen
    const source = el.getAttribute('data-source') ||
      el.querySelector('pre.mermaid')?.textContent?.trim() || ''
    return source ? `\n\n\`\`\`mermaid\n${source}\n\`\`\`\n\n` : ''
  }
})

wysiwygTurndown.addRule('dataviewContainer', {
  filter: (node) => node.nodeName === 'DIV' && (node as HTMLElement).classList.contains('dataview-preview-container'),
  replacement: (_content, node) => {
    const query = (node as HTMLElement).getAttribute('data-query') || ''
    return query ? `\n\n\`\`\`dataview\n${query}\n\`\`\`\n\n` : ''
  }
})

// Callout-Roundtrip: Liest die in `processCallouts` gesetzten data-Attribute, rekonstruiert
// `> [!type][+-] title\n> body…`. Body-HTML wird rekursiv durch Turndown gejagt und mit
// `> `-Präfix versehen. Ohne diese Regel zerlegt Turndown <details>/<div class="callout">
// in Klartext und der Callout verschwindet bei jedem WYSIWYG-Save.
wysiwygTurndown.addRule('callout', {
  filter: (node) => {
    if (node.nodeName !== 'DETAILS' && node.nodeName !== 'DIV') return false
    return (node as HTMLElement).hasAttribute('data-callout-type')
  },
  replacement: (_content, node) => {
    const el = node as HTMLElement
    const type = el.getAttribute('data-callout-type') || 'note'
    const fold = el.getAttribute('data-callout-fold') || ''
    const title = el.getAttribute('data-callout-title') || ''

    const bodyEl = el.querySelector(':scope > .callout-content') as HTMLElement | null
    let bodyMarkdown = ''
    if (bodyEl) {
      bodyMarkdown = wysiwygTurndown.turndown(bodyEl.innerHTML).trim()
    }

    const titleLine = `> [!${type}]${fold}${title ? ' ' + title : ''}`
    const bodyLines = bodyMarkdown
      ? bodyMarkdown
          .split('\n')
          .map((line) => (line.length > 0 ? `> ${line}` : '>'))
          .join('\n')
      : ''

    return '\n\n' + titleLine + (bodyLines ? '\n' + bodyLines : '') + '\n\n'
  }
})

/**
 * Bild aus `![[…]]` als Data-URL laden: Notizordner, Vault-Wurzel, übliche Anhangordner,
 * zuletzt die eindeutige Namenssuche im Dateibaum. Gemeinsam für die eigene Notiz und für
 * Bilder in eingebetteten Notizen (dort relativ zum Ordner der EINGEBETTETEN Notiz).
 */
async function resolveImageDataUrl(dataSrc: string, vaultPath: string, noteDir: string, fileTree: FileEntry[]): Promise<string | null> {
  // Absoluter Pfad zuerst (Bild außerhalb des Vaults), sonst Reihenfolge aus embedCandidatePaths
  const possiblePaths = [
    ...(dataSrc.startsWith('/') ? [dataSrc] : []),
    ...embedCandidatePaths(dataSrc, noteDir, ['.attachments', 'attachments', 'assets', 'images']).map(rel => `${vaultPath}/${rel}`),
  ]
  for (const imagePath of possiblePaths) {
    const result = await window.electronAPI.readImageAsDataUrl(imagePath)
    if (result.success && result.dataUrl) return result.dataUrl
  }
  // Fallback: Obsidian-artige Suche im ganzen Vault (nur bei eindeutigem Namen)
  if (fileTree.length > 0) {
    const foundPath = findImageInVault(dataSrc, fileTree)
    if (foundPath) {
      const result = await window.electronAPI.readImageAsDataUrl(`${vaultPath}/${foundPath}`)
      if (result.success && result.dataUrl) return result.dataUrl
    }
  }
  return null
}

/** Gibt es die Datei schon? Lesen statt eigener IPC — ein Fehler heißt „nicht da“. */
async function vaultFileExists(fullPath: string): Promise<boolean> {
  try {
    await window.electronAPI.readFile(fullPath)
    return true
  } catch {
    return false
  }
}

function stripFrontmatterRaw(content: string): { frontmatter: string; body: string } {
  const match = content.match(/^(---\s*\n[\s\S]*?\n---\s*\n?)/)
  if (!match) return { frontmatter: '', body: content }
  return { frontmatter: match[1], body: content.slice(match[1].length) }
}

function editablePreviewHtmlToMarkdown(root: HTMLElement, currentContent: string): string {
  const clone = root.cloneNode(true) as HTMLElement
  // Nur reine UI-Artefakte entfernen (Copy-Buttons, Fold-Toggles). Die Embed-Container
  // bleiben drin und werden von den Turndown-Regeln in Original-Markdown rekonstruiert.
  clone.querySelectorAll('.code-copy-btn, .fold-toggle').forEach(el => el.remove())
  // Annotation-Highlights auspacken (Overlay-Schicht, gehört nicht in die Markdown-Quelle):
  // <mark class="anno-mark …">Text</mark> → Text
  clone.querySelectorAll('mark.anno-mark').forEach(el => {
    const parent = el.parentNode
    if (!parent) return
    while (el.firstChild) parent.insertBefore(el.firstChild, el)
    parent.removeChild(el)
  })
  // Turndown's blankRule fängt leere Block-Elemente vor den Custom-Rules ab. In Production
  // haben unsere Embeds immer Inhalt (Loading-Spinner, Icons, SVG), aber als Sicherheitsnetz
  // injizieren wir ein Zero-Width-Space, falls ein Container doch mal leer ist.
  clone.querySelectorAll('.pdf-embed, .office-embed, .mermaid-container, .dataview-preview-container, .plugin-embed, .wikilink-embed').forEach(el => {
    if (!el.textContent || !el.textContent.trim()) {
      el.appendChild(document.createTextNode('​'))
    }
  })
  const bodyMarkdown = wysiwygTurndown.turndown(clone).replace(/\n{3,}/g, '\n\n').trim()
  const { frontmatter } = stripFrontmatterRaw(currentContent)
  return `${frontmatter}${bodyMarkdown}${bodyMarkdown ? '\n' : ''}`
}

// Session-Highlight: umschließt die Selektion mit <mark class="anno-mark …">.
// Reine Anzeigeschicht — wird im turndown-Clone wieder ausgepackt (s.u.), berührt
// die Markdown-Quelle also nie. DOM-Mutation via Range löst KEIN onInput aus → kein Commit.
function applyAnnotationHighlight(range: Range, className: string, annoId: string): void {
  const make = () => {
    const mark = document.createElement('mark')
    mark.className = `anno-mark ${className}`
    mark.dataset.annoId = annoId
    return mark
  }
  try {
    range.surroundContents(make())
  } catch {
    // Selektion über Element-/Blockgrenzen: extractContents-Fallback
    try {
      const mark = make()
      mark.appendChild(range.extractContents())
      range.insertNode(mark)
    } catch {
      /* Highlight ist optional — die Annotationen-Datei wurde trotzdem geschrieben */
    }
  }
  window.getSelection()?.removeAllRanges()
}

// Entfernt eine Highlight-Marke aus dem DOM und behält den Text (Auspacken).
function unwrapAnnotationMark(mark: HTMLElement): void {
  const parent = mark.parentNode
  if (!parent) return
  while (mark.firstChild) parent.insertBefore(mark.firstChild, mark)
  parent.removeChild(mark)
  parent.normalize?.()
}

// Custom image renderer für Standard-Markdown ![alt](url) Syntax
const defaultImageRender = md.renderer.rules.image
md.renderer.rules.image = (tokens, idx, options, env, self) => {
  const token = tokens[idx]
  const src = token.attrGet('src') || ''
  const alt = token.content || ''

  // Prüfe ob es ein lokales Bild ist (kein http/https/data URL)
  if (src && !src.startsWith('http') && !src.startsWith('data:')) {
    // Parse Größe aus alt: "alt|300" oder "alt|300x200"
    let width: number | null = null
    let height: number | null = null
    let cleanAlt = alt

    const sizeMatch = alt.match(/^(.*)?\|(\d+)(?:x(\d+))?$/)
    if (sizeMatch) {
      cleanAlt = sizeMatch[1] || ''
      width = parseInt(sizeMatch[2], 10)
      height = sizeMatch[3] ? parseInt(sizeMatch[3], 10) : null
    }

    const style = width ? `style="width: ${width}px${height ? `; height: ${height}px` : ''}"` : ''
    return `<img class="md-image" data-src="${md.utils.escapeHtml(src)}" alt="${md.utils.escapeHtml(cleanAlt)}" ${style}>`
  }

  // Für externe URLs: Standard-Renderer verwenden
  if (defaultImageRender) {
    return defaultImageRender(tokens, idx, options, env, self)
  }
  return `<img src="${md.utils.escapeHtml(src)}" alt="${md.utils.escapeHtml(alt)}">`
}

// Custom renderer für [[wikilinks]], ![[embeds]] und ![[images]]
md.renderer.rules.text = (tokens, idx) => {
  const content = tokens[idx].content

  // Konvertiere ![[embeds]] - unterscheide zwischen Bildern, PDFs und Notiz-Embeds
  let result = content.replace(/!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_match: string, linkText: string, sizeOrAlias: string | undefined, offset: number) => {
    // Prüfe ob es sich um ein Bild handelt
    if (isImageFile(linkText)) {
      // Bild-Embed: ![[bild.png]] oder ![[bild.png|300]] oder ![[bild.png|300x200]]
      let width: number | null = null
      let height: number | null = null

      if (sizeOrAlias) {
        const sizeMatch = sizeOrAlias.match(/^(\d+)(?:x(\d+))?$/)
        if (sizeMatch) {
          width = parseInt(sizeMatch[1], 10)
          height = sizeMatch[2] ? parseInt(sizeMatch[2], 10) : null
        }
      }

      const style = width ? `style="width: ${width}px${height ? `; height: ${height}px` : ''}"` : ''
      // Behalte den originalen Pfad - wird später aufgelöst
      return `<img class="md-image" data-src="${md.utils.escapeHtml(linkText)}" alt="${md.utils.escapeHtml(linkText)}" ${style}>`
    }

    // Prüfe ob es sich um ein PDF handelt
    if (linkText.toLowerCase().endsWith('.pdf')) {
      // PDF-Embed: ![[document.pdf]]
      return `<div class="pdf-embed" data-filename="${md.utils.escapeHtml(linkText)}">
        <div class="pdf-embed-loading">Lade PDF: ${md.utils.escapeHtml(linkText)}...</div>
      </div>`
    }

    // Office-Dateien: Excel/Word/PowerPoint — Platzhalter mit Link zum Öffnen
    const lowerLink = linkText.toLowerCase()
    const officeMatch = /\.(xlsx|xls|docx|doc|pptx|ppt)(#.*)?$/.exec(lowerLink)
    if (officeMatch) {
      const ext = officeMatch[1]
      const icon = (ext === 'xlsx' || ext === 'xls') ? '📊' : (ext === 'docx' || ext === 'doc') ? '📝' : '📽️'
      const typeLabel = (ext === 'xlsx' || ext === 'xls') ? 'Excel' : (ext === 'docx' || ext === 'doc') ? 'Word' : 'PowerPoint'
      return `<div class="office-embed" data-filename="${md.utils.escapeHtml(linkText)}" data-ext="${ext}">
        <span class="office-embed-icon">${icon}</span>
        <span class="office-embed-label">${typeLabel}-Datei:</span>
        <span class="office-embed-name">${md.utils.escapeHtml(linkText)}</span>
      </div>`
    }

    // Plugin-Embed (R2): ![[skizze.excalidraw]] — Endung von einem aktiven Renderer-Plugin
    // geclaimt und Datei existiert im Vault. Platzhalter-Div; Hydration mountet den Embed.
    // Größen-Syntax ![[datei.ext|400]] / ![[datei.ext|400x300]] wandert als data-Attribute mit.
    if (resolvePluginEmbedTarget(linkText)) {
      const embedSize = parsePluginEmbedSize(sizeOrAlias)
      const sizeAttrs = embedSize
        ? ` data-width="${embedSize.width}"${embedSize.height ? ` data-height="${embedSize.height}"` : ''}`
        : ''
      return `<div class="plugin-embed" data-filename="${md.utils.escapeHtml(linkText)}"${sizeAttrs}>
        <div class="plugin-embed-loading">Lade ${md.utils.escapeHtml(linkText)}...</div>
      </div>`
    }

    // Notiz-Embed: ![[noteName]] oder ![[noteName#heading]] oder ![[noteName#^blockid]]
    // Steht die Einbettung allein im Absatz → Block, sonst im Fließtext (Codex F12/F31).
    const aloneInParagraph = tokens.length === 1 && content.trim() === _match
    return renderNoteEmbedHtml({
      linkText, sizeOrAlias, inline: !aloneInParagraph,
      spaceBefore: /\s/.test(content[offset - 1] ?? ''),
      spaceAfter: /\s/.test(content[offset + _match.length] ?? ''),
      escapeHtml: md.utils.escapeHtml
    })
  })

  // Konvertiere [[wikilinks]] zu klickbaren Links — inklusive Pipe-Alias-Syntax
  // [[target|displayText]] (Obsidian-kompatibel).
  result = result.replace(/\[\[([^\]]+)\]\]/g, (_, linkText) => {
    // Pipe trennt Ziel und Anzeigetext: [[target|display]]
    const pipeIndex = linkText.indexOf('|')
    const targetPart = pipeIndex > -1 ? linkText.substring(0, pipeIndex) : linkText
    const explicitDisplay = pipeIndex > -1 ? linkText.substring(pipeIndex + 1) : null

    // Parse target: noteName#heading oder noteName#^blockid
    const hashIndex = targetPart.indexOf('#')
    const noteName = hashIndex > -1 ? targetPart.substring(0, hashIndex) : targetPart
    const fragment = hashIndex > -1 ? targetPart.substring(hashIndex + 1) : ''

    // Display: explizit gesetzt → den nehmen, sonst den vollen Target-Part (mit Fragment)
    const displayText = explicitDisplay !== null ? explicitDisplay : targetPart

    // Das Ziel gerade schreiben: der Typograph hat im gerenderten Text bereits `'` → `’`
    // ersetzt; so bleibt das Ziel auflösbar und der WYSIWYG-Roundtrip schreibt keine
    // veränderten Wikilinks zurück (Anzeige darf typografisch bleiben).
    return `<a href="#" class="wikilink" data-link="${md.utils.escapeHtml(straightenQuotes(noteName))}" data-fragment="${md.utils.escapeHtml(straightenQuotes(fragment))}">${md.utils.escapeHtml(displayText)}</a>`
  })

  return result
}

// Custom fence renderer für Mermaid-Diagramme und Dataview
const defaultFenceRender = md.renderer.rules.fence
md.renderer.rules.fence = (tokens, idx, options, env, self) => {
  const token = tokens[idx]
  const info = token.info.trim().toLowerCase()

  if (info === 'mermaid') {
    const code = token.content.trim()
    const id = `mermaid-${idx}-${Date.now()}`
    // data-source preserves the original code even after Mermaid replaces the <pre> with SVG —
    // the WYSIWYG round-trip needs it to reconstruct the ```mermaid block.
    return `<div class="mermaid-container" data-source="${md.utils.escapeHtml(code)}"><pre class="mermaid" id="${id}">${code}</pre></div>`
  }

  // Dataview code blocks - render as placeholder, will be processed after render
  if (info === 'dataview') {
    const query = token.content.trim()
    const id = `dataview-${idx}-${Date.now()}`
    return `<div class="dataview-preview-container" id="${id}" data-query="${md.utils.escapeHtml(query)}">
      <div class="dataview-loading"><span class="dataview-spinner"></span></div>
    </div>`
  }

  // Fallback zum Standard-Renderer
  if (defaultFenceRender) {
    return defaultFenceRender(tokens, idx, options, env, self)
  }
  return `<pre><code class="language-${info}">${md.utils.escapeHtml(token.content)}</code></pre>`
}

// Verarbeitet Task-Checkboxen und fügt data-Attribute für Interaktivität hinzu
function processTaskCheckboxes(html: string, sourceContent: string): string {
  // Finde alle Task-Zeilen im Quelltext (in der Reihenfolge wie sie erscheinen)
  const lines = sourceContent.split('\n')
  const taskLines: number[] = []

  for (let i = 0; i < lines.length; i++) {
    // Task-Zeile: beginnt mit - [ ], - [x], * [ ], etc.
    if (/^(\s*[-*+]|\s*\d+\.)\s*\[[x\s]\]/i.test(lines[i])) {
      taskLines.push(i)
    }
  }

  let taskIndex = 0

  // Das markdown-it-task-lists Plugin rendert (OHNE Leerzeichen zwischen Attributen!):
  // <input class="task-list-item-checkbox"type="checkbox" id="...">
  // oder mit checked: <input class="task-list-item-checkbox" checked=""type="checkbox"...>
  // Wir ersetzen das komplett mit unserer Version
  return html.replace(/<input\s+class="task-list-item-checkbox"[^>]*>/gi, (match) => {
    const isChecked = match.includes('checked')
    const lineIndex = taskLines[taskIndex] ?? -1
    taskIndex++

    const checkedAttr = isChecked ? ' checked' : ''
    return `<input class="task-list-item-checkbox task-checkbox" type="checkbox"${checkedAttr} data-line="${lineIndex}" data-checked="${isChecked}">`
  })
}

// Parst YAML-Frontmatter und gibt Titel + restlichen Content zurück
function parseFrontmatter(content: string): { title: string | null; body: string } {
  const frontmatterRegex = /^---\s*\n([\s\S]*?)\n---\s*\n?/
  const match = content.match(frontmatterRegex)

  if (!match) {
    return { title: null, body: content }
  }

  const frontmatter = match[1]
  const body = content.replace(frontmatterRegex, '')

  // Extrahiere Titel aus Frontmatter
  const titleMatch = frontmatter.match(/^title:\s*["']?(.+?)["']?\s*$/m)
  const title = titleMatch ? titleMatch[1] : null

  return { title, body }
}

// Konvertiert Bilder gefolgt von Kursivtext zu Figure mit Caption
function processFigures(html: string): string {
  // Pattern: <img ...> followed (possibly with whitespace) by <em>caption</em>
  // Wrap in <figure> with <figcaption>
  return html.replace(
    /(<img[^>]*class="md-image"[^>]*>)\s*(?:<br\s*\/?>)?\s*<em>([^<]+)<\/em>/gi,
    (_match, imgTag, caption) => {
      return `<figure class="md-figure">${imgTag}<figcaption>${caption}</figcaption></figure>`
    }
  )
}

// Callout Icons
const calloutIcons: Record<string, string> = {
  note: '📝',
  tip: '💡',
  hint: '💡',
  important: '❗',
  warning: '⚠️',
  caution: '⚠️',
  danger: '🔴',
  error: '❌',
  bug: '🐛',
  example: '📋',
  quote: '💬',
  cite: '💬',
  info: 'ℹ️',
  todo: '☑️',
  success: '✅',
  check: '✅',
  done: '✅',
  question: '❓',
  help: '❓',
  faq: '❓',
  attention: '⚡',
  failure: '❌',
  fail: '❌',
  missing: '❌',
  abstract: '📄',
  summary: '📄',
  tldr: '📄'
}

// Konvertiert Obsidian Callouts zu HTML (mit Verschachtelung und Markdown im Titel)
function processCallouts(content: string, lineBase = 0): string {
  // Callout Pattern: > [!type](+|-) optional title
  // Gefolgt von > content lines
  // `[ \t]+` statt `\s+`: `\s` frisst den Zeilenumbruch, dann wurde bei einem Callout
  // ohne eigenen Titel die erste Inhaltszeile samt „> " zum Titel (sichtbar als
  // „! > erste Zeile …" im Lesen-Modus).
  const calloutRegex = /^>\s*\[!(\w+)\]([+-])?(?:[ \t]+(.+))?\n((?:>.*\n?)*)/gm

  const result = content.replace(calloutRegex, (_match: string, type: string, foldModifier: string | undefined, customTitle: string | undefined, body: string, matchIndex: number) => {
    const calloutType = type.toLowerCase()
    const title = customTitle || type.charAt(0).toUpperCase() + type.slice(1)
    const isFoldable = foldModifier === '+' || foldModifier === '-'
    const isCollapsed = foldModifier === '-'

    // Entferne ein > am Anfang jeder Zeile im Body
    const cleanBody = body
      .split('\n')
      .map((line: string) => line.replace(/^>\s?/, ''))
      .join('\n')
      .trim()

    // Rekursiv verschachtelte Callouts verarbeiten
    const processedBody = processCallouts(cleanBody)

    const icon = calloutIcons[calloutType] || '📌'
    const escapedType = md.utils.escapeHtml(calloutType)
    // Titel wird als Inline-Markdown gerendert (für Bold, Links, Code etc.)
    const renderedTitle = md.renderInline(title)
    const renderedBody = md.render(processedBody)

    // Roundtrip-Metadaten: Beim WYSIWYG-Speichern liest die Turndown-`callout`-Regel
    // diese Attribute, um `> [!type][+-] title`-Markdown rekonstruieren zu können.
    // Ohne sie strippt Turndown's Default-Behandlung von <details>/<div> die Callout-
    // Struktur stillschweigend (Bug: lange Callouts mit mehrzeiligem Body wurden zu
    // Klartext mit Emoji-Präfix reduziert).
    const escapedTitle = md.utils.escapeHtml(customTitle || '')
    const foldAttr = isFoldable ? (isCollapsed ? '-' : '+') : ''
    const dataAttrs = `data-callout-type="${escapedType}" data-callout-fold="${foldAttr}" data-callout-title="${escapedTitle}"`

    // Zeilenversatz für die Quellzeilen-Regel (`source_lines`): nur der äußere Wrapper trägt
    // ihn, innere Marker verschachtelter Callouts werden entfernt, sonst zählten sie doppelt.
    // Innere Blöcke tragen Zeilen relativ zum Callout-Text — für den Quellsprung wertlos und
    // irreführend, deshalb raus; der Wrapper selbst bekommt die Dateizeile des Callouts.
    const innerBody = renderedBody.replace(/ data-line-delta="-?\d+"/g, '').replace(/ data-source-line="\d+"/g, '')
    const countNl = (text: string): number => (text.match(/\n/g) ?? []).length
    const startLine = lineBase + countNl(content.slice(0, matchIndex))
    const html = isFoldable
      ? `<details class="callout callout-${escapedType}"${isCollapsed ? '' : ' open'} ${dataAttrs}>
      <summary class="callout-title">${icon} ${renderedTitle}<span class="callout-fold-indicator"></span></summary>
      <div class="callout-content">${innerBody}</div>
    </details>\n`
      : `<div class="callout callout-${escapedType}" ${dataAttrs}>
      <div class="callout-title">${icon} ${renderedTitle}</div>
      <div class="callout-content">${innerBody}</div>
    </div>\n`
    const lineDelta = countNl(html) - countNl(_match)
    return html.replace(/^<(details|div)/, `<$1 data-line-delta="${lineDelta}" data-source-line="${startLine}"`)
  })

  return result
}

type ViewMode = 'edit' | 'preview' | 'live-preview'

// „Zuletzt: PDF · gestern 14:32" — kompakte Zeitangabe für das Export-Menü.
function formatExportTime(at: number, language: 'de' | 'en'): string {
  const d = new Date(at)
  const now = new Date()
  const locale = language === 'de' ? 'de-DE' : 'en-US'
  const time = d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === now.toDateString()) return time
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (d.toDateString() === yesterday.toDateString()) {
    return `${language === 'de' ? 'gestern' : 'yesterday'} ${time}`
  }
  return `${d.toLocaleDateString(locale)} ${time}`
}

// Compartment for live preview extension (created once, reused)
const livePreviewCompartment = new Compartment()
// Compartment for dataview extension
const dataviewCompartment = new Compartment()

interface MarkdownEditorProps {
  noteId?: string  // Optional: spezifische Notiz anzeigen (für Text-Split)
  isSecondary?: boolean  // Ist dies das sekundäre Panel im Text-Split?
}

export const MarkdownEditor: React.FC<MarkdownEditorProps> = ({ noteId, isSecondary = false }) => {
  const { t } = useTranslation()
  const editorRef = useRef<HTMLDivElement>(null)
  // Wurzel dieser Editor-Instanz — nötig, um Tastenkürzel vom window-Listener auf den
  // eigenen Editor zu beschränken (Split-View rendert zwei Instanzen nebeneinander).
  const containerRef = useRef<HTMLDivElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const editablePreviewRef = useRef<HTMLDivElement>(null)

  // ─── Suche in der Notiz (Lesen-Modus, ⌘F) ─────────────────────────────────
  // Markierung über die CSS-Highlight-Schnittstelle: das DOM bleibt unberührt, sonst
  // schriebe das Autosave des Lesen-Modus die Markierungen über turndown in die Notiz.
  const [findOpen, setFindOpen] = useState(false)
  const [findQuery, setFindQuery] = useState('')
  const [findIndex, setFindIndex] = useState(0)
  const [findCount, setFindCount] = useState(0)
  /** Zähler, der die Trefferberechnung erneut anstößt (nach DOM-Austausch, Codex F47). */
  const [findRefresh, setFindRefresh] = useState(0)
  const findRangesRef = useRef<Range[]>([])
  const findInputRef = useRef<HTMLInputElement>(null)

  const scrollToMatch = useCallback((index: number) => {
    const range = findRangesRef.current[index]
    const scroller = previewRef.current
    if (!range || !scroller) return
    const rect = range.getBoundingClientRect()
    const box = scroller.getBoundingClientRect()
    if (rect.height === 0 && rect.width === 0) return
    if (rect.top < box.top + 60 || rect.bottom > box.bottom - 60) {
      scroller.scrollBy({ top: rect.top - box.top - box.height / 3, behavior: 'smooth' })
    }
  }, [])

  // Aktive Plugin-Embed-Mounts der Preview, per Platzhalter-Element getrackt (R2).
  const pluginEmbedMountsRef = useRef(new Map<Element, { dispose: () => void }>())
  const viewRef = useRef<EditorView | null>(null)
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const previewEditTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const isPreviewDomEditingRef = useRef(false)
  // Fokuswechsel (z.B. vom Lesen-Modus zur Macher-Leiste) dürfen keinen
  // HTML→Markdown-Roundtrip auslösen. Nur echte DOM-Änderungen werden committed.
  const isPreviewDomDirtyRef = useRef(false)
  const lastSavedContentRef = useRef<string>('')
  const isExternalUpdateRef = useRef(false)
  const currentNoteIdRef = useRef<string | null>(null)  // Track current note ID for async operations
  const dictationHandleRef = useRef<DictationHandle | null>(null)  // Aktive Diktat-Session, falls vorhanden

  const { vaultPath, selectedNoteId, secondarySelectedNoteId, notes, updateNote, selectNote, selectSecondaryNote, addNote, fileTree, setFileTree, navigateBack, navigateForward, canNavigateBack, canNavigateForward } = useNotesStore(
    useShallow(s => ({ vaultPath: s.vaultPath, selectedNoteId: s.selectedNoteId, secondarySelectedNoteId: s.secondarySelectedNoteId, notes: s.notes, updateNote: s.updateNote, selectNote: s.selectNote, selectSecondaryNote: s.selectSecondaryNote, addNote: s.addNote, fileTree: s.fileTree, setFileTree: s.setFileTree, navigateBack: s.navigateBack, navigateForward: s.navigateForward, canNavigateBack: s.canNavigateBack, canNavigateForward: s.canNavigateForward }))
  )
  const { pendingTemplateInsert, setPendingTemplateInsert, pendingAgentContext, setPendingAgentContext, ollama, editorHeadingFolding, outlineStyle, editorShowWordCount, editorHeaderActions, languageTool, setLanguageTool, editorDefaultView, showFormattingToolbar, setShowFormattingToolbar, showRawEditor, readingModeHintDismissed, setReadingModeHintDismissed, editorShowContextPanel, setEditorShowContextPanel, editorLastExport, setEditorLastExport, speech } = useUIStore(
    useShallow(s => ({ pendingTemplateInsert: s.pendingTemplateInsert, setPendingTemplateInsert: s.setPendingTemplateInsert, pendingAgentContext: s.pendingAgentContext, setPendingAgentContext: s.setPendingAgentContext, ollama: s.ollama, editorHeadingFolding: s.editorHeadingFolding, outlineStyle: s.outlineStyle, editorShowWordCount: s.editorShowWordCount, editorHeaderActions: s.editorHeaderActions, languageTool: s.languageTool, setLanguageTool: s.setLanguageTool, editorDefaultView: s.editorDefaultView, showFormattingToolbar: s.showFormattingToolbar, setShowFormattingToolbar: s.setShowFormattingToolbar, showRawEditor: s.showRawEditor, readingModeHintDismissed: s.readingModeHintDismissed, setReadingModeHintDismissed: s.setReadingModeHintDismissed, editorShowContextPanel: s.editorShowContextPanel, setEditorShowContextPanel: s.setEditorShowContextPanel, editorLastExport: s.editorLastExport, setEditorLastExport: s.setEditorLastExport, speech: s.speech }))
  )
  const [wordpress] = usePluginConfig('wordpress', WORDPRESS_DEFAULTS)

  // Verwende die übergebene noteId oder die primary/secondary Selection
  const effectiveNoteId = noteId ?? (isSecondary ? secondarySelectedNoteId : selectedNoteId)
  const selectedNote = notes.find(n => n.id === effectiveNoteId)
  // Pfad der Notiz DIESER Editorinstanz für Drops aus dem Dateibaum. Die CodeMirror-
  // Extensions werden einmal gebaut, deshalb Ref statt Closure (Split: Codex F09).
  const dropNotePathRef = useRef<string | null>(null)
  dropNotePathRef.current = selectedNote?.path ?? null

  // Voice: Sprache-Modul + aktueller Status für Preview-Vorlese-Button
  const speechEnabled = useIsModuleEnabled('speech')
  const voiceStatus = useVoiceStore(s => s.status)
  const voiceContext = useVoiceStore(s => s.activeContextId)
  const isPreviewSpeaking = (voiceStatus === 'speaking' || voiceStatus === 'transcribing') && voiceContext === 'preview'

  const [isSaving, setIsSaving] = useState(false)
  const [isExportingMp3, setIsExportingMp3] = useState(false)
  // Initial-Wert aus dem konfigurierten Standardmodus, damit der erste Render
  // schon im richtigen Modus ist (nicht erst nach dem Notiz-Load-Effekt).
  const [viewMode, setViewMode] = useState<ViewMode>(editorDefaultView)
  const [previewContent, setPreviewContent] = useState('')
  const [contentVersion, setContentVersion] = useState(0)
  const loadedImagesRef = useRef<Map<string, string>>(new Map())
  const [imagesLoadedVersion, setImagesLoadedVersion] = useState(0)
  const [formatMenu, setFormatMenu] = useState<{ x: number; y: number; ai?: { selectedText: string; selectionStart: number; selectionEnd: number } } | null>(null)
  // Kopfzeilen-Dropdowns („Ruhige Kopfzeile"): Export-Menü + LanguageTool-Menü.
  const [showExportMenu, setShowExportMenu] = useState(false)
  const [showLtMenu, setShowLtMenu] = useState(false)
  const exportMenuRef = useRef<HTMLDivElement | null>(null)
  const ltMenuRef = useRef<HTMLDivElement | null>(null)
  const [propertiesCollapsed, setPropertiesCollapsed] = useState(false)
  const [foldedHeadings, setFoldedHeadings] = useState<Set<string>>(new Set())
  const [aiMenu, setAiMenu] = useState<{ x: number; y: number; selectedText: string; selectionStart: number; selectionEnd: number } | null>(null)
  // Macher-Leiste: Anweisung → KI-Vorschlag als Block-Diff → Übernehmen/Verwerfen.
  const [aiBarOpen, setAiBarOpen] = useState(false)
  const [aiPhase, setAiPhase] = useState<'idle' | 'generating' | 'review'>('idle')
  const aiGenerationRef = useRef(0)
  const [aiProposal, setAiProposal] = useState<(AiProposalMeta & { from: number; to: number; newText: string }) | null>(null)
  // Ambienter Copilot: Tag-Vorschläge auf Knopf → bestätigen ins Frontmatter.
  const [aiTagSuggestions, setAiTagSuggestions] = useState<string[]>([])
  const [aiTagsLoading, setAiTagsLoading] = useState(false)
  // Modellwahl für die Macher-Leiste (lokales Override; '' = globales Standardmodell).
  const [aiModel, setAiModel] = useState('')
  const [aiModels, setAiModels] = useState<Array<{ name: string }>>([])
  const [aiModelsRetry, setAiModelsRetry] = useState(0)
  const aiModelsSource = useRef<string | null>(null)
  // Cloud (OpenRouter/LLMBase) für Inline-Notiz-KI: pro Provider ein Eintrag im
  // Modell-Dropdown. Der Notiz-Agent (Modus B) hat ein EIGENES Cloud-Opt-in — der
  // Provider-Eintrag im Picker erscheint, sobald dort eines der beiden Features
  // freigeschaltet ist; welcher Pfad ihn nutzen darf, prüft der jeweilige Submit
  // (Modus A: note-edit, B: note-agent).
  const noteEditRoutes = useMemo(() => cloudRoutesForFeature('note-edit', ollama), [ollama])
  const agentRoutes = useMemo(() => cloudRoutesForFeature('note-agent', ollama), [ollama])
  const cloudPickerRoutes = useMemo(
    () => [...noteEditRoutes, ...agentRoutes.filter(r => !noteEditRoutes.some(n => n.provider === r.provider))],
    [noteEditRoutes, agentRoutes]
  )
  const defaultAiCloudProvider = cloudPickerRoutes[0]?.provider ?? null
  // KI nutzbar: lokales Standardmodell ODER ein freigegebener Anbieter. Vorher zählte nur das
  // lokale Modell — wer allein über einen Anbieter arbeitet, bekam weder Leiste noch Menü.
  const aiUsable = ollama.enabled && (!!ollama.selectedModel || cloudPickerRoutes.length > 0)
  const [aiCloudProvider, setAiCloudProvider] = useState<CloudProviderId | null>(null)
  useEffect(() => { setAiCloudProvider(defaultAiCloudProvider) }, [defaultAiCloudProvider])
  const activeAiCloudRoute = aiCloudProvider
    ? (cloudPickerRoutes.find(r => r.provider === aiCloudProvider) ?? null)
    : null
  // Notiz-Agent: Anhänge, Zielordner und Lauf liegen im noteAgentStore, gekeyt auf die
  // Note-ID („Bereich"). Der Store hält auch die Event-Hörer — sie können nur EINMAL
  // pro Renderer registriert werden, und der Agent-Tab braucht sie ebenfalls.
  const agentScope = useNoteAgentStore(s => (effectiveNoteId ? s.scopes[effectiveNoteId] : undefined) ?? EMPTY_AGENT_SCOPE)
  const agentAttachments = agentScope.attachments
  const agentAttachError = agentScope.attachError
  const agentTargetFolder = agentScope.targetFolder
  const agentRunState = agentScope.run
  const [showAIImageDialog, setShowAIImageDialog] = useState(false)
  const [showPublishWpModal, setShowPublishWpModal] = useState(false)
  const [previewToolbar, setPreviewToolbar] = useState<{ x: number; y: number } | null>(null)
  const [previewLinkInput, setPreviewLinkInput] = useState<{ kind: 'url' | 'wiki'; value: string } | null>(null)
  // Kurzer Hinweis im Editor (mehrdeutiger Dateilink, abgelehnter Drop). Verschwindet nach 5 s.
  const [editorHint, setEditorHint] = useState<string | null>(null)
  const editorHintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const showEditorHint = useCallback((text: string) => {
    if (editorHintTimerRef.current) clearTimeout(editorHintTimerRef.current)
    setEditorHint(text)
    editorHintTimerRef.current = setTimeout(() => setEditorHint(null), 5000)
  }, [])
  useEffect(() => () => { if (editorHintTimerRef.current) clearTimeout(editorHintTimerRef.current) }, [])
  // Für Callbacks aus einmal gebauten Extensions (CodeMirror): immer die aktuelle Sprache.
  const showEditorHintRef = useRef<(names: string[]) => void>(() => {})
  showEditorHintRef.current = (names: string[]) => showEditorHint(t('editor.dropUnsupported', { names: names.join(', ') }))
  const [previewWikilinkIndex, setPreviewWikilinkIndex] = useState(0)
  const savedPreviewRangeRef = useRef<Range | null>(null)

  // LanguageTool State
  const [ltMatches, setLtMatches] = useState<LanguageToolMatch[]>([])
  const [ltIsChecking, setLtIsChecking] = useState(false)
  const [ltStatus, setLtStatus] = useState<'idle' | 'ok' | 'error'>('idle')
  const [ltErrorMessage, setLtErrorMessage] = useState<string | null>(null)
  const [ltPopup, setLtPopup] = useState<{ x: number; y: number; match: LanguageToolPopupMatch } | null>(null)
  const ltCheckTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  // One-click Auto-Korrektur (wie im Mail-Compose): wendet die beste Korrektur auf
  // alle Treffer an. Funktioniert in allen Modi inkl. Lesen, da auf dem Markdown gearbeitet wird.
  const [ltAutoCorrecting, setLtAutoCorrecting] = useState(false)
  const [ltCorrectedCount, setLtCorrectedCount] = useState(0)
  const ltCorrectedTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Wikilink Hover Preview State
  const [hoverPreview, setHoverPreview] = useState<{
    x: number
    y: number
    noteName: string
    html: string
    title: string
    showAbove?: boolean
  } | null>(null)
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const activeWikilinkRef = useRef<HTMLElement | null>(null)

  // Wikilink Autocomplete State
  const [autocomplete, setAutocomplete] = useState<{
    isOpen: boolean
    mode: AutocompleteMode
    targetNote: string | null
    triggerPos: number
    query: string
    wikilinkStart: number  // Position von [[ - wichtig für korrektes Einfügen bei Mausklick
  } | null>(null)

  // Slash Command Menu State
  const [slashMenu, setSlashMenu] = useState<{
    isOpen: boolean
    triggerPos: number
    query: string
  } | null>(null)

  // Dataview: Update notes in extension and rebuild indexes when notes change
  const dataviewRebuildIndexes = useDataviewStore(s => s.rebuildIndexes)
  const language = useUIStore(s => s.language)

  useEffect(() => {
    // Rebuild dataview indexes when notes change
    if (notes.length > 0) {
      dataviewRebuildIndexes(notes)
    }
  }, [notes, dataviewRebuildIndexes])

  useEffect(() => {
    // Update dataview extension with current notes
    console.log('[MarkdownEditor] Notes effect - viewRef:', !!viewRef.current, 'notes:', notes.length)
    if (viewRef.current && notes.length > 0) {
      console.log('[MarkdownEditor] Dispatching setDataviewNotes with', notes.length, 'notes')
      viewRef.current.dispatch({
        effects: setDataviewNotes.of(notes)
      })
    }
  }, [notes])

  useEffect(() => {
    // Update dataview language
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: setDataviewLanguage.of(language)
      })
    }
  }, [language])

  useEffect(() => {
    // Update dataview view mode - only show results in live-preview mode
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: setDataviewViewMode.of(viewMode)
      })
    }
  }, [viewMode])

  // Sprung zur Quellenstelle (Vault-Chat, F28): nur für DIESE Notiz, nur wenn der geladene
  // Inhalt dieselbe Fassung ist (sourceHash), sonst sichtbarer Hinweis statt stillem Sprung.
  const pendingSourceTarget = useTabStore(s => s.pendingSourceTarget)
  const setPendingSourceTarget = useTabStore(s => s.setPendingSourceTarget)
  // Beim Notizwechsel per Quellenklick trägt `previewContent` für einen Render noch den Text der
  // VORHERIGEN Notiz unter der neuen Notiz-ID — der Hash passt dann kurz nicht (real, 19.09.2026:
  // falscher Hinweis „Quelle geändert" beim zweiten Klick). Deshalb gilt eine Abweichung erst als
  // „geändert", wenn sie über eine kurze Karenz bestehen bleibt; passt der Inhalt vorher, wird gesprungen.
  const SOURCE_JUMP_GRACE_MS = 1500
  const sourceMismatchRef = useRef<{ token: number; since: number } | null>(null)
  const [sourceJumpRetry, setSourceJumpRetry] = useState(0)
  useEffect(() => {
    const target = pendingSourceTarget
    if (!target || isSecondary || !effectiveNoteId || target.noteId !== effectiveNoteId) return
    // Ziel aus einem anderen Vault: nie anwenden, aufräumen (F28).
    if (target.vaultPath !== vaultPath) { setPendingSourceTarget(null); return }
    const content = viewMode === 'preview' ? previewContent : (viewRef.current?.state.doc.toString() ?? '')
    if (!content) return
    let cancelled = false
    let graceTimer: ReturnType<typeof setTimeout> | null = null
    // Sprung zur 0-basierten Zeile: Lesen-Modus über `data-source-line` (größte Zeile ≤ Ziel,
    // Ziel 0 = Anfang), Schreiben/Markdown über CodeMirror-Selection und Scroll.
    const jumpTo = (lineIdx: number, highlight = true): void => {
      if (viewMode === 'preview') {
        const root = editablePreviewRef.current
        if (!root) return
        if (lineIdx === 0 && !highlight) {
          // Nächster scrollender Vorfahr (im Lesen-Modus `.editor-preview`), sonst der Wurzelknoten.
          let scroller: HTMLElement | null = root
          while (scroller && !(scroller.scrollHeight > scroller.clientHeight && /(auto|scroll)/.test(getComputedStyle(scroller).overflowY))) {
            scroller = scroller.parentElement
          }
          ;(scroller ?? root).scrollTo({ top: 0, behavior: 'smooth' })
          return
        }
        let best: HTMLElement | null = null
        let bestLine = -1
        root.querySelectorAll<HTMLElement>('[data-source-line]').forEach(el => {
          const l = Number(el.getAttribute('data-source-line'))
          if (l <= lineIdx && l >= bestLine) { bestLine = l; best = el }
        })
        const el = best ?? root.querySelector<HTMLElement>('[data-source-line]')
        if (el) {
          el.scrollIntoView({ block: 'center', behavior: 'smooth' })
          el.classList.add('source-jump-highlight')
          setTimeout(() => el.classList.remove('source-jump-highlight'), 2500)
        }
      } else {
        const view = viewRef.current
        if (!view) return
        const line = view.state.doc.line(Math.min(view.state.doc.lines, lineIdx + 1))
        view.dispatch({
          selection: { anchor: line.from },
          effects: EditorView.scrollIntoView(line.from, { y: lineIdx === 0 ? 'start' : 'center' })
        })
        view.focus()
      }
    }
    const run = async () => {
      // Ohne Hash ist der Anfang das ausdrückliche Ziel (Quelle geändert, Codex F28).
      if (target.sourceHash === null) {
        setPendingSourceTarget(null)
        jumpTo(0, false)
        return
      }
      const canonical = content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical))
      const hash = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('')
      if (cancelled) return
      if (hash !== target.sourceHash) {
        const now = Date.now()
        const m = sourceMismatchRef.current
        if (!m || m.token !== target.token) sourceMismatchRef.current = { token: target.token, since: now }
        if (now - (sourceMismatchRef.current?.since ?? now) < SOURCE_JUMP_GRACE_MS) {
          // Karenz: Ziel behalten, kurz später erneut prüfen (Inhalt der Notiz kommt evtl. noch).
          graceTimer = setTimeout(() => setSourceJumpRetry(n => n + 1), 250)
          return
        }
        // Abweichung bleibt: sichtbarer Hinweis UND Rückfall auf den Anfang, nicht irgendwo stehen bleiben.
        sourceMismatchRef.current = null
        setPendingSourceTarget(null)
        jumpTo(0, false)
        window.dispatchEvent(new CustomEvent('mindgraph:sourceJump', { detail: { status: 'changed', noteId: target.noteId } }))
        return
      }
      sourceMismatchRef.current = null
      setPendingSourceTarget(null)
      jumpTo(Math.max(0, target.line - 1))
      window.dispatchEvent(new CustomEvent('mindgraph:sourceJump', { detail: { status: 'ok', noteId: target.noteId } }))
    }
    // Zwei Frames warten, damit Vorschau/Editor den Inhalt gezeichnet haben.
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => { void run() }))
    return () => { cancelled = true; cancelAnimationFrame(raf); if (graceTimer) clearTimeout(graceTimer) }
  }, [pendingSourceTarget, effectiveNoteId, viewMode, previewContent, isSecondary, vaultPath, setPendingSourceTarget, sourceJumpRetry])

  // Set up note click handler for dataview
  useEffect(() => {
    setNoteClickHandler((notePath: string) => {
      const note = notes.find(n => n.path === notePath)
      if (note) {
        selectNote(note.id)
      }
    })
  }, [notes, selectNote])

  // Template in aktuelle Notiz einfügen (Cmd+Shift+T)
  useEffect(() => {
    if (!pendingTemplateInsert || !viewRef.current) return

    const view = viewRef.current
    const { content, cursorPosition } = pendingTemplateInsert

    // An Cursor-Position einfügen
    const cursor = view.state.selection.main.head
    view.dispatch({
      changes: { from: cursor, to: cursor, insert: content },
      selection: cursorPosition !== undefined
        ? { anchor: cursor + cursorPosition }
        : { anchor: cursor + content.length }
    })

    view.focus()
    setPendingTemplateInsert(null)
  }, [pendingTemplateInsert, setPendingTemplateInsert])

  // Formatierung anwenden
  const applyFormat = useCallback(async (type: string) => {
    // In Preview-Modus: Kontextmenü wird per DOM erzeugt, nicht über React
    if (!viewRef.current) {
      setFormatMenu(null)
      return
    }

    const view = viewRef.current
    const { from, to } = view.state.selection.main
    const selectedText = view.state.doc.sliceString(from, to)

    // Clipboard-Aktionen
    if (type === 'copy') {
      if (selectedText) {
        await writeClipboardText(selectedText)
      }
      setFormatMenu(null)
      return
    }

    if (type === 'cut') {
      if (selectedText) {
        await writeClipboardText(selectedText)
        view.dispatch({
          changes: { from, to, insert: '' }
        })
      }
      setFormatMenu(null)
      return
    }

    if (type === 'paste') {
      try {
        const clipboardText = await readClipboardText()
        view.dispatch({
          changes: { from, to, insert: clipboardText },
          selection: { anchor: from + clipboardText.length }
        })
      } catch (error) {
        console.error('Fehler beim Einfügen:', error)
      }
      setFormatMenu(null)
      return
    }

    // Voice: vorlesen (Auswahl oder ganze Notiz)
    if (type === 'voice-speak') {
      const textToRead = selectedText.trim() || view.state.doc.toString()
      if (textToRead.trim()) speak(textToRead, { contextId: 'editor' })
      setFormatMenu(null)
      return
    }
    if (type === 'voice-stop') {
      stopSpeaking()
      setFormatMenu(null)
      return
    }

    // Voice: diktieren (Toggle)
    if (type === 'voice-dictate') {
      setFormatMenu(null)
      try {
        const handle = await startDictation({
          contextId: 'editor',
          onTranscript: (text) => {
            const v = viewRef.current
            if (!v) return
            const cursor = v.state.selection.main
            const insertText = cursor.from === cursor.to ? text : text
            v.dispatch({
              changes: { from: cursor.from, to: cursor.to, insert: insertText },
              selection: { anchor: cursor.from + insertText.length }
            })
            v.focus()
          }
        })
        dictationHandleRef.current = handle
      } catch (err) {
        console.error('[voice-dictate] start failed:', err)
      }
      return
    }
    if (type === 'voice-dictate-stop') {
      setFormatMenu(null)
      const handle = dictationHandleRef.current
      dictationHandleRef.current = null
      if (handle) {
        try { await handle.stop() } catch (err) { console.error('[voice-dictate] stop failed:', err) }
      }
      return
    }

    let replacement = ''
    let cursorOffset = 0

    switch (type) {
      case 'bold':
        replacement = `**${selectedText}**`
        cursorOffset = selectedText ? 0 : 2
        break
      case 'italic':
        replacement = `*${selectedText}*`
        cursorOffset = selectedText ? 0 : 1
        break
      case 'code':
        replacement = `\`${selectedText}\``
        cursorOffset = selectedText ? 0 : 1
        break
      case 'strikethrough':
        replacement = `~~${selectedText}~~`
        cursorOffset = selectedText ? 0 : 2
        break
      case 'link':
        replacement = `[${selectedText}](url)`
        cursorOffset = selectedText ? -1 : 1
        break
      case 'wikilink':
        replacement = `[[${selectedText}]]`
        cursorOffset = selectedText ? 0 : 2
        break
      case 'heading1':
        replacement = `# ${selectedText}`
        break
      case 'heading2':
        replacement = `## ${selectedText}`
        break
      case 'heading3':
        replacement = `### ${selectedText}`
        break
      case 'quote':
        replacement = `> ${selectedText}`
        break
      case 'callout-note':
        replacement = `> [!note] Notiz\n> ${selectedText || 'Inhalt hier...'}`
        break
      case 'callout-tip':
        replacement = `> [!tip] Tipp\n> ${selectedText || 'Inhalt hier...'}`
        break
      case 'callout-warning':
        replacement = `> [!warning] Warnung\n> ${selectedText || 'Inhalt hier...'}`
        break
      case 'callout-summary':
        replacement = `> [!summary] Zusammenfassung\n> ${selectedText || 'Inhalt hier...'}`
        break
      case 'bulletList': {
        const bulletLines = view.state.doc.sliceString(
          view.state.doc.lineAt(from).from,
          view.state.doc.lineAt(to).to
        )
        const lineFrom = view.state.doc.lineAt(from).from
        const lineTo = view.state.doc.lineAt(to).to
        const lines = bulletLines.split('\n')
        const allBullets = lines.every(l => /^\s*- /.test(l))
        const toggled = allBullets
          ? lines.map(l => l.replace(/^(\s*)- /, '$1')).join('\n')
          : lines.map(l => /^\s*- /.test(l) ? l : `- ${l}`).join('\n')
        view.dispatch({
          changes: { from: lineFrom, to: lineTo, insert: toggled },
          selection: { anchor: lineFrom + toggled.length }
        })
        setFormatMenu(null)
        view.focus()
        return
      }
      case 'numberedList': {
        const numLines = view.state.doc.sliceString(
          view.state.doc.lineAt(from).from,
          view.state.doc.lineAt(to).to
        )
        const numLineFrom = view.state.doc.lineAt(from).from
        const numLineTo = view.state.doc.lineAt(to).to
        const nLines = numLines.split('\n')
        const allNumbered = nLines.every(l => /^\s*\d+\.\s/.test(l))
        const numToggled = allNumbered
          ? nLines.map(l => l.replace(/^(\s*)\d+\.\s/, '$1')).join('\n')
          : nLines.map((l, i) => /^\s*\d+\.\s/.test(l) ? l : `${i + 1}. ${l}`).join('\n')
        view.dispatch({
          changes: { from: numLineFrom, to: numLineTo, insert: numToggled },
          selection: { anchor: numLineFrom + numToggled.length }
        })
        setFormatMenu(null)
        view.focus()
        return
      }
      case 'horizontalRule':
        replacement = `\n---\n`
        cursorOffset = 0
        break
      case 'task':
        replacement = `- [ ] ${selectedText || 'Aufgabe'}`
        break
      case 'task-reminder': {
        // Generiere Datum für morgen 10:00
        const tomorrow = new Date()
        tomorrow.setDate(tomorrow.getDate() + 1)
        const year = tomorrow.getFullYear()
        const month = String(tomorrow.getMonth() + 1).padStart(2, '0')
        const day = String(tomorrow.getDate()).padStart(2, '0')
        replacement = `- [ ] ${selectedText || 'Aufgabe'} (@[[${year}-${month}-${day}]] 10:00)`
        break
      }
      case 'footnote': {
        // Finde die nächste freie Fußnoten-Nummer
        const docContent = view.state.doc.toString()
        const existingFootnotes = docContent.match(/\[\^(\d+)\]/g) || []
        const usedNumbers = existingFootnotes.map(fn => parseInt(fn.match(/\d+/)?.[0] || '0'))
        let nextNumber = 1
        while (usedNumbers.includes(nextNumber)) {
          nextNumber++
        }

        // Füge Referenz an Cursor-Position ein
        const footnoteRef = `[^${nextNumber}]`
        // Definition am Ende - mit Platzhalter für den Fußnotentext
        const footnoteDefinition = `\n\n[^${nextNumber}]: `

        // Berechne neue Positionen nach dem Einfügen
        const docLength = view.state.doc.length
        const refLength = footnoteRef.length
        const selectionDiff = to - from // Länge des ersetzten Textes

        // Neue Position für Cursor: Am Ende der Fußnoten-Definition
        // docLength - selectionDiff + refLength + footnoteDefinition.length
        const newCursorPos = docLength - selectionDiff + refLength + footnoteDefinition.length

        view.dispatch({
          changes: [
            { from, to, insert: footnoteRef },
            { from: docLength, to: docLength, insert: footnoteDefinition }
          ],
          selection: { anchor: newCursorPos }
        })
        setFormatMenu(null)
        view.focus()
        return
      }
      default:
        return
    }

    view.dispatch({
      changes: { from, to, insert: replacement },
      selection: { anchor: from + replacement.length - cursorOffset }
    })

    setFormatMenu(null)
    view.focus()
  }, [])

  const savingRef = useRef<Promise<void>>(Promise.resolve())
  const saveFailedRef = useRef(false)
  const saveContent = useCallback((content: string) => {
    const save = async () => {
      if (!vaultPath || !selectedNote || moveBlocksSave(selectedNote.path) ||
          useNotesStore.getState().vaultPath !== vaultPath ||
          useNotesStore.getState().getNoteById(selectedNote.id)?.path !== selectedNote.path) return
      if (content === lastSavedContentRef.current) {
        saveFailedRef.current = false
        return
      }
      if (content.length === 0 && lastSavedContentRef.current.length > 0) {
        saveFailedRef.current = true
        console.error('[MarkdownEditor] Blocked empty autosave for non-empty note:', selectedNote.path)
        return
      }

      setIsSaving(true)

      try {
        const fullPath = `${vaultPath}/${selectedNote.path}`
        await window.electronAPI.writeFile(fullPath, content)

        saveFailedRef.current = false
        lastSavedContentRef.current = content

        // Update note in store - markiere als externes Update
        const fileName = selectedNote.path.split('/').pop() || selectedNote.path
        isExternalUpdateRef.current = true
        const newTitle = extractTitle(content, fileName)
        updateNote(selectedNote.id, {
          content,
          title: newTitle,
          outgoingLinks: extractLinks(content),
          tags: extractTags(content),
          headings: extractHeadings(content),
          blocks: extractBlocks(content),
          modifiedAt: new Date()
        })

        // Tab-Titel synchronisieren
        useTabStore.getState().updateTabTitle(selectedNote.id, newTitle)

        // Reset flag nach kurzer Verzögerung
        setTimeout(() => {
          isExternalUpdateRef.current = false
        }, 100)

      } catch (error) {
        saveFailedRef.current = true
        console.error('Fehler beim Speichern:', error)
      } finally {
        setIsSaving(false)
      }
    }
    savingRef.current = savingRef.current.then(save)
    return savingRef.current
  }, [selectedNote, vaultPath, updateNote])

  // Debounced save bei Änderungen
  const handleDocChange = useCallback((content: string) => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }
    saveTimeoutRef.current = setTimeout(() => {
      saveTimeoutRef.current = null
      saveContent(content)
    }, 500)
  }, [saveContent])

  // Handle properties panel changes
  const handlePropertiesChange = useCallback((newContent: string) => {
    // Update CodeMirror editor content
    if (viewRef.current) {
      const currentContent = viewRef.current.state.doc.toString()
      if (currentContent !== newContent) {
        viewRef.current.dispatch({
          changes: {
            from: 0,
            to: currentContent.length,
            insert: newContent
          }
        })
      }
    }
    // Trigger save
    saveContent(newContent)
  }, [saveContent])

  // LanguageTool: Text prüfen (YAML-Header wird ausgeschlossen)
  const checkLanguageTool = useCallback(async () => {
    if (!viewRef.current || !languageTool.enabled) return

    const content = viewRef.current.state.doc.toString()
    if (!content.trim()) {
      setLtMatches([])
      setLtStatus('idle')
      setLtErrorMessage(null)
      viewRef.current.dispatch({
        effects: setLanguageToolMatches.of([])
      })
      return
    }

    // Strip YAML frontmatter from check (but remember offset for positioning)
    let textToCheck = content
    let frontmatterOffset = 0
    const yamlMatch = content.match(/^---\n[\s\S]*?\n---\n/)
    if (yamlMatch) {
      frontmatterOffset = yamlMatch[0].length
      textToCheck = content.substring(frontmatterOffset)
    }

    if (!textToCheck.trim()) {
      setLtMatches([])
      setLtStatus('idle')
      setLtErrorMessage(null)
      viewRef.current.dispatch({
        effects: setLanguageToolMatches.of([])
      })
      return
    }

    setLtIsChecking(true)
    setLtErrorMessage(null)
    try {
      const mode = languageTool.mode || 'local'
      const result = await window.electronAPI.languagetoolAnalyze(
        textToCheck,
        languageTool.language === 'auto' ? undefined : languageTool.language,
        mode,
        mode === 'local' ? languageTool.url : undefined,
        mode === 'api' ? languageTool.apiUsername : undefined,
        mode === 'api' ? languageTool.apiKey : undefined
      )

      if (result.success && result.matches) {
        // Adjust offsets to account for stripped frontmatter
        const adjustedMatches = result.matches.map(match => ({
          ...match,
          offset: match.offset + frontmatterOffset
        }))

        const ignoredRules = languageTool.ignoredRules || []
        const filteredMatches = adjustedMatches
          .map(match => {
            const matchText = content.substring(match.offset, match.offset + match.length)
            // Drop replacements whose only difference is leading/trailing whitespace —
            // those look identical to the original text in the suggestion button and
            // tricked users into accepting silent newline insertions/removals.
            const meaningful = (match.replacements || []).filter(
              r => r.value.trim() !== matchText.trim()
            )
            return { ...match, replacements: meaningful }
          })
          .filter(match => {
            // Drop matches with no meaningful replacements left
            if (!match.replacements || match.replacements.length === 0) return false
            // Drop user-ignored rules
            const matchText = content.substring(match.offset, match.offset + match.length)
            return !ignoredRules.some(r => r.ruleId === match.rule.id && r.text === matchText)
          })

        setLtMatches(filteredMatches)
        setLtStatus('ok')
        // Update CodeMirror decorations
        if (viewRef.current) {
          viewRef.current.dispatch({
            effects: setLanguageToolMatches.of(filteredMatches)
          })
        }
      } else {
        setLtStatus('error')
        setLtErrorMessage(result.error || t('languagetool.error'))
        console.error('[LanguageTool] Error:', result.error)
      }
    } catch (error) {
      setLtStatus('error')
      setLtErrorMessage(error instanceof Error ? error.message : t('languagetool.error'))
      console.error('[LanguageTool] Check failed:', error)
    } finally {
      setLtIsChecking(false)
    }
  }, [languageTool.enabled, languageTool.language, languageTool.url, languageTool.mode, languageTool.apiUsername, languageTool.apiKey, languageTool.ignoredRules, t])

  // LanguageTool: Auto-Check bei Änderungen
  useEffect(() => {
    if (!languageTool.enabled || !languageTool.autoCheck || viewMode === 'preview') return

    // Clear previous timeout
    if (ltCheckTimeoutRef.current) {
      clearTimeout(ltCheckTimeoutRef.current)
    }

    // Set new timeout when content changes
    const handleChange = () => {
      if (ltCheckTimeoutRef.current) {
        clearTimeout(ltCheckTimeoutRef.current)
      }
      ltCheckTimeoutRef.current = setTimeout(checkLanguageTool, languageTool.autoCheckDelay)
    }

    // Initial check
    handleChange()

    return () => {
      if (ltCheckTimeoutRef.current) {
        clearTimeout(ltCheckTimeoutRef.current)
      }
    }
  }, [languageTool.enabled, languageTool.autoCheck, languageTool.autoCheckDelay, previewContent, viewMode, checkLanguageTool])

  // Voice: Bei Notizwechsel oder Unmount TTS stoppen und laufende Diktate abbrechen.
  useEffect(() => {
    return () => {
      stopSpeaking()
      const handle = dictationHandleRef.current
      dictationHandleRef.current = null
      if (handle) handle.cancel()
    }
  }, [selectedNoteId])

  // LanguageTool: Clear matches when note changes
  useEffect(() => {
    setLtMatches([])
    setLtStatus('idle')
    setLtErrorMessage(null)
    setLtPopup(null)
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: setLanguageToolMatches.of([])
      })
    }
  }, [effectiveNoteId])

  // LanguageTool: Apply suggestion
  const applyLtSuggestion = useCallback((replacement: string, from: number, to: number) => {
    const view = viewRef.current
    if (!view) return

    // Cursor erhalten: bisherige Position durch die Korrektur mappen, ohne ans Ende des
    // korrigierten Worts zu springen. Lag der Cursor in der korrigierten Range, landet er
    // hinter der Einfügung; sonst bleibt er relativ wo er war.
    const prev = view.state.selection.main
    const lengthDiff = replacement.length - (to - from)
    const mapPos = (pos: number): number => {
      if (pos <= from) return pos
      if (pos >= to) return pos + lengthDiff
      return from + replacement.length
    }

    view.dispatch({
      changes: { from, to, insert: replacement },
      selection: { anchor: mapPos(prev.anchor), head: mapPos(prev.head) },
      scrollIntoView: false,
    })
    setLtPopup(null)
    view.focus()

    // Re-check after applying
    if (languageTool.autoCheck) {
      setTimeout(checkLanguageTool, 500)
    }
  }, [languageTool.autoCheck, checkLanguageTool])

  // LanguageTool: Ignore a match (remove from list and persist)
  const ignoreLtMatch = useCallback((from: number, to: number, ruleId: string, text: string) => {
    // Remove the match from the list
    const newMatches = ltMatches.filter(m => !(m.offset === from && m.offset + m.length === to))
    setLtMatches(newMatches)

    // Update CodeMirror decorations
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: setLanguageToolMatches.of(newMatches)
      })
    }

    // Persist the ignored rule (only if not already ignored)
    const alreadyIgnored = languageTool.ignoredRules?.some(r => r.ruleId === ruleId && r.text === text)
    if (!alreadyIgnored) {
      setLanguageTool({
        ignoredRules: [...(languageTool.ignoredRules || []), { ruleId, text }]
      })
    }

    setLtPopup(null)
  }, [ltMatches, languageTool.ignoredRules, setLanguageTool])

  // LanguageTool: Setup click handler for error elements via CodeMirror extension
  useEffect(() => {
    if (!languageTool.enabled) {
      setLtErrorClickHandler(null)
      return
    }

    setLtErrorClickHandler((event: MouseEvent, matchData: string) => {
      try {
        const match = JSON.parse(matchData) as LanguageToolPopupMatch
        setLtPopup({
          x: event.clientX,
          y: event.clientY,
          match
        })
      } catch (err) {
        console.error('[LanguageTool] Failed to parse match data:', err)
      }
    })

    return () => {
      setLtErrorClickHandler(null)
    }
  }, [languageTool.enabled])

  // LanguageTool: Close popup when clicking outside
  useEffect(() => {
    if (!ltPopup) return
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (target.closest('.lt-popup')) return
      setLtPopup(null)
    }
    // Delay so the opening mousedown doesn't immediately close it
    const timer = setTimeout(() => document.addEventListener('mousedown', handleOutsideClick), 0)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('mousedown', handleOutsideClick)
    }
  }, [ltPopup])

  // Wikilink Autocomplete Selection Handler
  const handleAutocompleteSelect = useCallback(async (value: string, mode: AutocompleteMode, blockInfo?: BlockSelectionInfo) => {
    if (!viewRef.current || !autocomplete) return

    // Tag-Modus: Einfach den Tag einfügen
    if (mode === 'tag') {
      const view = viewRef.current
      const start = autocomplete.wikilinkStart
      const cursor = view.state.selection.main.head

      // Tag mit # einfügen (ersetze #query durch #value)
      const insertion = `#${value}`
      view.dispatch({
        changes: { from: start, to: cursor, insert: insertion },
        selection: { anchor: start + insertion.length }
      })

      setAutocomplete(null)
      view.focus()
      return
    }

    // Neue Notiz erstellen wenn angefordert
    if (blockInfo?.createNewNote && blockInfo.newNoteName && vaultPath) {
      try {
        // Bestimme den aktuellen Ordner basierend auf der ausgewählten Notiz
        const currentFolder = selectedNote?.path
          ? selectedNote.path.substring(0, selectedNote.path.lastIndexOf('/'))
          : ''

        // Erstelle Dateiname und Pfad
        const fileName = blockInfo.newNoteName.endsWith('.md')
          ? blockInfo.newNoteName
          : `${blockInfo.newNoteName}.md`
        const relativePath = currentFolder ? `${currentFolder}/${fileName}` : fileName
        const fullPath = `${vaultPath}/${relativePath}`

        // Initialer Inhalt mit Titel
        const initialContent = `# ${blockInfo.newNoteName}\n\n`

        // Nie eine vorhandene Datei überschreiben (Codex F25): Store/Baum können
        // veraltet sein, deshalb zusätzlich auf der Platte nachsehen.
        if (!(await vaultFileExists(fullPath))) {
          await window.electronAPI.writeFile(fullPath, initialContent)
          console.log(`Neue Notiz erstellt: ${relativePath}`)

          // Notiz zum Store hinzufügen
          const newNote = await createNoteFromFile(fullPath, relativePath, initialContent)
          addNote(newNote)

          // FileTree aktualisieren
          const tree = await window.electronAPI.readDirectory(vaultPath)
          setFileTree(tree)
        }
      } catch (error) {
        console.error('Fehler beim Erstellen der neuen Notiz:', error)
      }
    }

    // Wenn eine neue Block-ID generiert werden muss, erst in Zieldatei einfügen
    if (blockInfo?.needsBlockId && blockInfo.targetNotePath && blockInfo.targetLine !== undefined && blockInfo.generatedId) {
      try {
        const fullPath = `${vaultPath}/${blockInfo.targetNotePath}`
        const targetContent = await window.electronAPI.readFile(fullPath)
        const lines = targetContent.split('\n')

        // Block-ID am Ende der Zeile einfügen
        if (blockInfo.targetLine < lines.length) {
          const originalLine = lines[blockInfo.targetLine]
          // Entferne trailing whitespace und füge Block-ID hinzu
          lines[blockInfo.targetLine] = originalLine.trimEnd() + ` ^${blockInfo.generatedId}`

          // Datei speichern
          const newContent = lines.join('\n')
          await window.electronAPI.writeFile(fullPath, newContent)

          console.log(`Block-ID ^${blockInfo.generatedId} in ${blockInfo.targetNotePath} eingefügt`)
        }
      } catch (error) {
        console.error('Fehler beim Einfügen der Block-ID:', error)
        // Trotzdem fortfahren mit dem Wikilink
      }
    }

    const view = viewRef.current

    // Verwende die gespeicherte Startposition statt der aktuellen Cursor-Position
    // Dies ist wichtig, weil beim Mausklick der Cursor sich verschoben haben könnte
    const start = autocomplete.wikilinkStart

    // Suche das Ende des aktuellen Wikilink-Texts (alles bis ]] oder Zeilenende)
    const docLength = view.state.doc.length
    let end = start
    const content = view.state.doc.toString()

    // Finde das Ende: Suche nach ]] oder nimm die Position nach dem Query
    for (let i = start; i < docLength && i < start + 200; i++) {
      const char = content[i]
      // Stoppe bei Zeilenumbruch
      if (char === '\n') {
        end = i
        break
      }
      // Prüfe auf ]]
      if (char === ']' && content[i + 1] === ']') {
        end = i + 2
        break
      }
      end = i + 1
    }

    // Kompletten Wikilink einfügen
    const insertion = `[[${value}]]`
    view.dispatch({
      changes: { from: start, to: end, insert: insertion },
      selection: { anchor: start + insertion.length }
    })

    setAutocomplete(null)
    view.focus()
  }, [autocomplete, vaultPath, selectedNote, addNote, setFileTree])

  // AI Result Handler - Fügt Ergebnis mit Fußnote ein
  const handleAIResult = useCallback((result: AIResult) => {
    if (!result.success || !result.result || !viewRef.current || !aiMenu) {
      console.error('[AI] Fehler:', result.error)
      setAiMenu(null)
      return
    }

    const view = viewRef.current
    const currentContent = view.state.doc.toString()

    // Ergebnis mit Fußnote einfügen
    const { newContent, newCursorPos } = insertAIResultWithFootnote(
      currentContent,
      aiMenu.selectionStart,
      aiMenu.selectionEnd,
      result
    )

    // Editor aktualisieren
    view.dispatch({
      changes: { from: 0, to: currentContent.length, insert: newContent },
      selection: { anchor: newCursorPos }
    })

    setAiMenu(null)
    view.focus()
  }, [aiMenu])

  // ===== Macher-Leiste: Anweisung → KI-Vorschlag (Block-Diff) → Übernehmen/Verwerfen =====
  const aiActionLabel = (preset: string | null, instruction: string): string => {
    switch (preset) {
      case 'rewrite': return 'Umschreiben'
      case 'shorten': return 'Kürzen'
      case 'structure': return 'Strukturieren'
      case 'tone': return 'Ton anpassen'
      default: return instruction ? `„${instruction.slice(0, 40)}${instruction.length > 40 ? '…' : ''}"` : 'Bearbeiten'
    }
  }

  // ── Notiz-Agent: Anhänge, Zielordner, Lauf — Zustand und IPC im noteAgentStore ──
  const agentAttachFromDialog = useCallback(() => {
    if (effectiveNoteId) void useNoteAgentStore.getState().attachFromDialog(effectiveNoteId)
  }, [effectiveNoteId])

  const agentAttachFolderFromDialog = useCallback(() => {
    if (effectiveNoteId) void useNoteAgentStore.getState().attachFolderFromDialog(effectiveNoteId)
  }, [effectiveNoteId])

  const agentAttachVaultFile = useCallback((relPath: string) => {
    if (effectiveNoteId && vaultPath) void useNoteAgentStore.getState().attachVaultPath(effectiveNoteId, vaultPath, relPath)
  }, [effectiveNoteId, vaultPath])

  const agentDetach = useCallback((id: string) => {
    if (effectiveNoteId) void useNoteAgentStore.getState().detach(effectiveNoteId, id)
  }, [effectiveNoteId])

  const agentSetTargetFolder = useCallback((rel: string | null) => {
    if (effectiveNoteId) useNoteAgentStore.getState().setTargetFolder(effectiveNoteId, rel)
  }, [effectiveNoteId])

  const agentRunStart = useCallback(async (instruction: string, opts?: { webResearch?: boolean; shellAccess?: boolean; computerAccess?: boolean; instructionMs?: number }) => {
    if (!effectiveNoteId || !vaultPath || !agentTargetFolder) return
    // Cloud-Routing nur mit eigenem 'note-agent'-Opt-in (Entscheidung 7): der
    // Cloud-Eintrag im Picker allein reicht nicht — der gewählte Provider muss
    // note-agent explizit freigeschaltet haben.
    let cloud: { model: string; provider: CloudProviderId } | null = null
    let cloudLabel: string | null = null
    if (activeAiCloudRoute) {
      const agentRoute = agentRoutes.find(r => r.provider === activeAiCloudRoute.provider)
      if (!agentRoute) {
        useNoteAgentStore.getState().setAttachError(effectiveNoteId, t('aiBar.agent.cloudNotEnabled'))
        return
      }
      cloud = { model: agentRoute.model, provider: agentRoute.provider }
      cloudLabel = agentRoute.label
    }
    const view = viewRef.current
    const noteContent = view ? view.state.doc.toString() : (selectedNote?.content || '')
    // Dokumentierte Modell-Präzedenz (CLAUDE.md): explizite Auswahl in der Leiste →
    // Modul-Override aus den Einstellungen → globales Modell. Ohne das mittlere Glied
    // zeigte die Kompatibilitäts-UI einen Agenten-Override an, der nie wirkte.
    // Eine Vorgabe, die der laufende lokale Server nicht anbietet, wird übersprungen (agy F07).
    const model = resolveAgentModel({
      tabModel: aiModel, override: ollama.moduleModelOverrides?.['note-agent'], selected: ollama.selectedModel,
      backend: ollama.backend, available: aiModels.map(m => m.name)
    }).model
    await useNoteAgentStore.getState().startRun(effectiveNoteId, {
      vaultPath,
      noteId: effectiveNoteId,
      noteContent,
      instruction,
      model,
      // Ohne Backend liefe eine LM-Studio-Auswahl gegen Ollama — der Picker oben
      // wird bei backend === 'lm-studio' aus LM Studios /v1/models befüllt.
      localBackend: ollama.backend === 'lm-studio' ? 'lmstudio' : 'ollama',
      lmStudioPort: ollama.lmStudioPort,
      cloud,
      cloudLabel,
      webResearch: !!opts?.webResearch,
      shellAccess: opts?.shellAccess === true,
      computerAccess: opts?.computerAccess === true,
      instructionMs: opts?.instructionMs
    })
  }, [effectiveNoteId, vaultPath, agentTargetFolder, activeAiCloudRoute, agentRoutes, ollama, aiModel, aiModels, selectedNote, t])

  const agentRunCancel = useCallback(() => {
    if (effectiveNoteId) useNoteAgentStore.getState().cancelRun(effectiveNoteId)
  }, [effectiveNoteId])

  const agentResultAccept = useCallback(async (resultId: string, openAfter?: AcceptOpenTarget) => {
    if (effectiveNoteId) await useNoteAgentStore.getState().acceptResult(effectiveNoteId, resultId, openAfter)
  }, [effectiveNoteId])

  const agentResultDiscard = useCallback(async (resultId: string) => {
    if (effectiveNoteId) await useNoteAgentStore.getState().discardResult(effectiveNoteId, resultId)
  }, [effectiveNoteId])

  // Vorschau vor der Übernahme: liest die Staging-Datei read-only via Main.
  const agentResultPreview = useCallback(async (resultId: string) => {
    if (!effectiveNoteId) return { success: false, error: 'Kein aktiver Lauf' }
    return useNoteAgentStore.getState().previewResult(effectiveNoteId, resultId)
  }, [effectiveNoteId])

  // Mitlernen (Stufe 3): Merksatz in die Agent-Gedächtnis-Notiz (Skills/Agent-Gedächtnis.md).
  // Feedback (Erfolg + Fehler) rendert das AgentRunPanel direkt an der Merken-Zeile.
  const agentRemember = useCallback(async (text: string): Promise<{ success: boolean; relPath?: string; error?: string }> => {
    if (!vaultPath) return { success: false, error: 'Kein Vault geöffnet' }
    return window.electronAPI.noteAgentRemember(vaultPath, text)
  }, [vaultPath])

  const agentRunDismiss = useCallback(() => {
    if (effectiveNoteId) useNoteAgentStore.getState().dismissRun(effectiveNoteId)
  }, [effectiveNoteId])

  // Entscheidung 12 (revidiert 09/2026): Ein Notizwechsel bricht den Lauf NICHT
  // mehr ab. Ein Agentenlauf dauert mit einem lokalen 27B-Modell rund zehn Minuten;
  // wer währenddessen eine Quelle nachliest, verlor vorher Lauf und Ergebnis ohne
  // Vorwarnung. Lauf und Karten bleiben an ihre Notiz
  // gebunden und erscheinen dort wieder, sobald sie geöffnet wird.

  // „Mit KI bearbeiten" (z.B. aus dem PDF-Viewer): sobald die Ziel-Notiz aktiv ist,
  // die Datei als Kontext anhängen und die Macher-Leiste öffnen.
  useEffect(() => {
    if (!pendingAgentContext || isSecondary || !effectiveNoteId) return
    if (pendingAgentContext.noteId !== effectiveNoteId) return
    // Doppel-Anhänge verhindert der Store über den vollen Pfad (Basisnamen sind
    // nicht eindeutig — gleichnamige Dateien in verschiedenen Ordnern).
    const relPath = pendingAgentContext.relPath
    setPendingAgentContext(null)
    setAiBarOpen(true)
    agentAttachVaultFile(relPath)
  }, [pendingAgentContext, setPendingAgentContext, isSecondary, effectiveNoteId, agentAttachVaultFile])

  const aiGenerate = useCallback(async (instruction: string, preset: string | null) => {
    const view = viewRef.current
    if (!view || !ollama.enabled) return
    const model = aiModel || ollama.selectedModel
    // Cloud-Routing (note-edit): aktiv, wenn der im Dropdown gewählte Provider
    // note-edit freigeschaltet hat.
    const noteEditRoute = activeAiCloudRoute
      ? (noteEditRoutes.find(r => r.provider === activeAiCloudRoute.provider) ?? null)
      : null
    // Cloud im Picker gewählt, aber note-edit dort nicht freigeschaltet (nur note-agent):
    // nicht stillschweigend lokal ausweichen — klare Meldung.
    if (activeAiCloudRoute && !noteEditRoute) {
      if (effectiveNoteId) useNoteAgentStore.getState().setAttachError(effectiveNoteId, t('aiBar.context.cloudNotEnabledEdit'))
      setAiPhase('idle')
      return
    }
    if (!model && !noteEditRoute) return

    // Scope: Auswahl, sonst der ganze Body (Frontmatter ausgeklammert).
    const sel = view.state.selection.main
    let from = sel.from
    let to = sel.to
    if (from === to) {
      const content = view.state.doc.toString()
      const fm = content.match(/^---\n[\s\S]*?\n---\n/)
      from = fm ? fm[0].length : 0
      to = view.state.doc.length
    }
    const oldText = view.state.doc.sliceString(from, to)
    if (!oldText.trim()) return

    let action: 'summarize' | 'improve' | 'custom' = 'custom'
    let customPrompt = instruction.trim()
    if (preset === 'rewrite') { action = 'improve'; customPrompt = instruction.trim() }
    else if (preset === 'shorten') { action = 'summarize'; customPrompt = '' }
    else if (preset === 'structure') { action = 'custom'; customPrompt = `Strukturiere den folgenden Text klarer (sinnvolle Überschriften/Listen, Inhalt und Sprache beibehalten). Gib NUR den überarbeiteten Markdown zurück, ohne Kommentar.${instruction ? '\nZusätzlich: ' + instruction : ''}` }
    else if (preset === 'tone') { action = 'custom'; customPrompt = `Überarbeite den Ton des folgenden Textes (klar, freundlich-professionell, Inhalt beibehalten). Gib NUR den überarbeiteten Markdown zurück, ohne Kommentar.${instruction ? '\nVorgabe: ' + instruction : ''}` }
    else { action = 'custom'; customPrompt = instruction.trim() }

    if (action === 'custom' && !customPrompt) return

    setAiPhase('generating')
    // Abbrechen stoppt die Anfrage nicht, nur die Anzeige. Eine später eintreffende
    // Antwort darf dann nicht mehr als Vorschlag aufspringen — sonst legt sie sich
    // mitten in einen laufenden Agentenlauf und verdeckt dessen Protokoll.
    const generation = ++aiGenerationRef.current
    try {
      const req = {
        model,
        prompt: action === 'custom' ? customPrompt : '',
        action: action as 'translate' | 'summarize' | 'continue' | 'improve' | 'custom' | 'ocr-cleanup',
        originalText: oldText,
        customPrompt: action === 'custom' ? customPrompt : undefined,
        // Notiz-Agent Phase 1: Main-seitig registrierte Kontext-Dateien mitgeben.
        contextAttachmentIds: agentAttachments.length > 0 ? agentAttachments.map(a => a.id) : undefined
      }
      // Cloud-Routing (OpenRouter/LLMBase) für Inline-Notiz-KI — nur wenn 'note-edit' per zweitem Opt-in frei.
      const cloud = noteEditRoute ? { model: noteEditRoute.model, provider: noteEditRoute.provider } : null
      const response = cloud
        ? await window.electronAPI.ollamaGenerate({ ...req, cloud })
        : ollama.backend === 'lm-studio'
          ? await window.electronAPI.lmstudioGenerate({ ...req, port: ollama.lmStudioPort })
          : await window.electronAPI.ollamaGenerate(req)
      const result = response as AIResult
      if (generation !== aiGenerationRef.current) return
      if (!result.success || !result.result) {
        // Fehler sichtbar machen (z.B. fail-closed bei nicht lesbarer Kontext-Datei).
        if (result.error && effectiveNoteId) useNoteAgentStore.getState().setAttachError(effectiveNoteId, result.error)
        setAiPhase('idle')
        return
      }
      const newText = result.result.trim()
      const ops = diffLines(oldText, newText)
      setAiProposal({
        from,
        to,
        newText,
        ops,
        action: aiActionLabel(preset, instruction),
        // result.model trägt bei Cloud-Routing `openrouter/<modell>` — sonst das lokale Modell.
        model: result.model || model,
        date: (result.timestamp || '').slice(0, 10)
      })
      setAiPhase('review')
    } catch (e) {
      console.error('[AI-Bar] Generierung fehlgeschlagen:', e)
      setAiPhase('idle')
    }
  }, [ollama, aiModel, activeAiCloudRoute, noteEditRoutes, agentAttachments, t])

  const aiAcceptProposal = useCallback(() => {
    const view = viewRef.current
    const p = aiProposal
    if (!view || !p) return
    const content = view.state.doc.toString()
    // 1. Scope ersetzen, 2. durable Provenienz (Modell/Datum) ins Frontmatter.
    const afterScope = content.slice(0, p.from) + p.newText + content.slice(p.to)
    const finalContent = setAiProvenanceInContent(afterScope, p.model, p.date || todayIsoDate())
    // Frontmatter wird oben eingefügt → Scope verschiebt sich um diesen Delta.
    const fmDelta = finalContent.length - afterScope.length
    const newFrom = p.from + fmDelta
    const newTo = newFrom + p.newText.length
    view.dispatch({
      changes: { from: 0, to: content.length, insert: finalContent },
      effects: setCorrectionHighlights.of([{ from: newFrom, to: newTo }]),
      scrollIntoView: false
    })
    // Lesen-Modus: Vorschau neu rendern.
    if (viewMode === 'preview') {
      isPreviewDomEditingRef.current = false
      setPreviewContent(finalContent)
    }
    setTimeout(() => viewRef.current?.dispatch({ effects: setCorrectionHighlights.of([]) }), 4000)
    setAiProposal(null)
    setAiPhase('idle')
    setAiBarOpen(false)
  }, [aiProposal, viewMode])

  const aiDiscardProposal = useCallback(() => {
    aiGenerationRef.current += 1
    setAiProposal(null)
    setAiPhase('idle')
  }, [])

  const aiSuggestTags = useCallback(async () => {
    const view = viewRef.current
    if (!view || !ollama.enabled || !ollama.selectedModel) return
    const content = view.state.doc.toString()
    const fm = content.match(/^---\n[\s\S]*?\n---\n/)
    const body = (fm ? content.slice(fm[0].length) : content).slice(0, 6000)
    if (!body.trim()) return
    const existing = new Set(getFrontmatterTags(content).map(t => t.toLowerCase()))
    setAiTagsLoading(true)
    try {
      const req = {
        model: ollama.selectedModel,
        prompt: 'Schlage 3–7 prägnante Themen-Tags für den folgenden Text vor. Nur die Tags, kommagetrennt, kleingeschrieben, ohne # und ohne Erklärung.',
        action: 'custom' as const,
        originalText: body,
        customPrompt: 'Schlage 3–7 prägnante Themen-Tags für den folgenden Text vor. Nur die Tags, kommagetrennt, kleingeschrieben, ohne # und ohne Erklärung.'
      }
      const response = ollama.backend === 'lm-studio'
        ? await window.electronAPI.lmstudioGenerate({ ...req, port: ollama.lmStudioPort })
        : await window.electronAPI.ollamaGenerate(req)
      const result = response as AIResult
      if (result.success && result.result) {
        const tags = result.result
          .split(/[,\n]+/)
          .map(s => s.trim().replace(/^[#\-*\d.\s]+/, '').replace(/\s+/g, '-').toLowerCase())
          .filter(t => t.length >= 2 && t.length <= 40 && !existing.has(t))
        setAiTagSuggestions(Array.from(new Set(tags)).slice(0, 7))
      }
    } catch (e) {
      console.error('[AI-Bar] Tag-Vorschläge fehlgeschlagen:', e)
    } finally {
      setAiTagsLoading(false)
    }
  }, [ollama])

  const aiAcceptTag = useCallback((tag: string) => {
    const view = viewRef.current
    if (!view) return
    const content = view.state.doc.toString()
    const next = addTagToFrontmatter(content, tag)
    if (next !== content) {
      view.dispatch({ changes: { from: 0, to: content.length, insert: next }, scrollIntoView: false })
      if (viewMode === 'preview') {
        isPreviewDomEditingRef.current = false
        setPreviewContent(next)
      }
    }
    setAiTagSuggestions(prev => prev.filter(t => t !== tag))
  }, [viewMode])

  const aiDismissTag = useCallback((tag: string) => {
    setAiTagSuggestions(prev => prev.filter(t => t !== tag))
  }, [])

  // Modell-Liste laden, sobald die Leiste geöffnet wird (für den Modell-Picker).
  useEffect(() => {
    // Die Liste gehört zu genau einem Backend samt Port. Nach einem Wechsel neu laden — sonst
    // zeigte die Leiste weiter die Modelle des vorherigen Programms (agy F17).
    const source = `${ollama.backend}:${ollama.lmStudioPort}`
    if (!aiBarOpen || !ollama.enabled || aiModelsSource.current === source) return
    if (aiModelsSource.current !== null) { setAiModels([]); aiModelsSource.current = null }
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    ;(async () => {
      try {
        if (ollama.backend === 'lm-studio') {
          // Server noch nicht bereit: bei offener Leiste alle 10 s neu fragen (agy F07).
          const result = await window.electronAPI.lmstudioModelsState(ollama.lmStudioPort)
          if (cancelled) return
          if (result.state === 'unreachable') timer = setTimeout(() => setAiModelsRetry(n => n + 1), 10_000)
          else { setAiModels(chatModelsOnly(result.models)); aiModelsSource.current = source }
          return
        }
        const list = await loadOllamaModels()
        if (!cancelled && Array.isArray(list)) { setAiModels(chatModelsOnly(list)); aiModelsSource.current = source }
      } catch (e) {
        console.error('[AI-Bar] Modell-Liste laden fehlgeschlagen:', e)
      }
    })()
    return () => { cancelled = true; if (timer) clearTimeout(timer) }
  }, [aiBarOpen, ollama.enabled, ollama.backend, ollama.lmStudioPort, aiModelsRetry])

  // AI-generiertes Bild einfügen
  const handleAIImageInsert = useCallback((markdownImage: string) => {
    if (!viewRef.current) return

    const view = viewRef.current
    const { from } = view.state.selection.main

    // Bild an Cursor-Position einfügen mit Zeilenumbrüchen
    const insertText = `\n${markdownImage}\n`

    view.dispatch({
      changes: { from, to: from, insert: insertText },
      selection: { anchor: from + insertText.length }
    })

    view.focus()
  }, [])

  // Editor erstellen/zerstören bei Notizwechsel
  useEffect(() => {
    if (!editorRef.current || !effectiveNoteId) return

    // Läufe dieses Effects sind abbrechbar: Der Guard über currentNoteIdRef fängt nur den
    // NOTIZWECHSEL während des async Loads ab — nicht den Doppel-Lauf für DIESELBE Notiz
    // (StrictMode-Remount, schnelle Re-Selektion X→Y→X). Ohne cancelled-Flag hängen dann
    // ZWEI EditorViews gestapelt im DOM: oben die verwaiste (stale, kein viewRef), unten die
    // echte — sichtbar erst beim Wechsel Lesen→Schreiben, weil preview den Container versteckt.
    let cancelled = false

    // Speichere die aktuelle Note ID im ref für async Prüfung
    currentNoteIdRef.current = effectiveNoteId

    // Clear image cache when note changes
    loadedImagesRef.current.clear()

    // Finde die Notiz direkt im useEffect (nicht die gecachte selectedNote Variable)
    const currentNote = notes.find(n => n.id === effectiveNoteId)
    if (!currentNote) return

    console.log('[MarkdownEditor] Loading note:', effectiveNoteId, 'path:', currentNote.path)

    // Alten Editor zerstören
    if (viewRef.current) {
      // Vorher speichern falls nötig
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
        saveTimeoutRef.current = null
      }
      viewRef.current.destroy()
      viewRef.current = null
    }

    // DOM-Element explizit leeren um sicherzustellen, dass kein alter Content bleibt
    if (editorRef.current) {
      editorRef.current.innerHTML = ''
    }

    // Content von Datei laden (nicht aus Store!)
    const loadAndCreateEditor = async () => {
      // Speichere die ID zum Zeitpunkt des Starts
      const noteIdAtStart = effectiveNoteId
      const notePath = currentNote.path

      let content = ''

      try {
        const fullPath = `${vaultPath}/${notePath}`
        console.log('[MarkdownEditor] Reading file:', fullPath)
        content = await window.electronAPI.readFile(fullPath)
        lastSavedContentRef.current = content
      } catch (error) {
        console.error('Fehler beim Laden:', error)
        content = currentNote.content
        lastSavedContentRef.current = content
      }

      // Abbrechen wenn dieser Lauf abgebrochen wurde oder sich die Notiz geändert hat (ref!)
      if (cancelled || currentNoteIdRef.current !== noteIdAtStart) {
        console.log('[MarkdownEditor] Run cancelled or note changed during load, aborting. Was:', noteIdAtStart, 'Now:', currentNoteIdRef.current)
        return
      }

      console.log('[MarkdownEditor] Setting content for:', noteIdAtStart, 'length:', content.length)

      // Notizwechsel: das "wird gerade im Lesen-Modus editiert"-Guard IMMER lösen, sonst
      // bleibt es von einem vorherigen Commit (refreshPreview=false) auf true hängen und
      // der innerHTML-Effekt rendert den neuen Body nicht — Titel neu, Body alt (v0.7.x-Bug).
      isPreviewDomEditingRef.current = false
      isPreviewDomDirtyRef.current = false
      if (previewEditTimeoutRef.current) {
        clearTimeout(previewEditTimeoutRef.current)
        previewEditTimeoutRef.current = null
      }

      // Set preview content and apply configured default view mode
      setPreviewContent(content)
      // Leere bzw. frisch erstellte Notizen (nur "# Titel") direkt im Schreiben-Modus
      // öffnen: im Lesen-Modus würde getipptes Markdown vom Turndown-Roundtrip
      // escaped (\## …) und ist damit dauerhaft kaputt — Erstkontakt-Falle.
      const isEffectivelyEmpty = content.replace(/^#\s.*$/m, '').trim() === ''
      setViewMode(editorDefaultView === 'preview' && isEffectivelyEmpty ? 'live-preview' : editorDefaultView)
      setContentVersion(v => v + 1)

      if (!editorRef.current) return

      const state = EditorState.create({
        doc: content,
        extensions: [
          lineNumbers(),
          highlightActiveLine(),
          EditorView.lineWrapping,
          history(),
          markdown({ codeLanguages: markdownCodeLanguages }),
          syntaxHighlighting(defaultHighlightStyle),
          keymap.of([
            // Tab/Shift+Tab for list indentation (outlining)
            {
              key: 'Tab',
              run: (view) => {
                const { state } = view
                const line = state.doc.lineAt(state.selection.main.head)
                const lineText = line.text

                // Check if line is a list item
                const listMatch = lineText.match(/^(\s*)([-*+]|\d+\.)\s/)
                if (listMatch) {
                  // Indent: add 2 spaces at the beginning
                  view.dispatch({
                    changes: { from: line.from, to: line.from, insert: '  ' },
                    selection: { anchor: state.selection.main.head + 2 }
                  })
                  return true
                }
                // Default tab behavior (insert tab/spaces)
                view.dispatch({
                  changes: { from: state.selection.main.head, to: state.selection.main.head, insert: '  ' },
                  selection: { anchor: state.selection.main.head + 2 }
                })
                return true
              }
            },
            {
              key: 'Shift-Tab',
              run: (view) => {
                const { state } = view
                const line = state.doc.lineAt(state.selection.main.head)
                const lineText = line.text

                // Check if line starts with spaces (can be outdented)
                const indentMatch = lineText.match(/^(\s{2,})/)
                if (indentMatch) {
                  // Outdent: remove 2 spaces from the beginning
                  const spacesToRemove = Math.min(2, indentMatch[1].length)
                  view.dispatch({
                    changes: { from: line.from, to: line.from + spacesToRemove, insert: '' },
                    selection: { anchor: Math.max(line.from, state.selection.main.head - spacesToRemove) }
                  })
                  return true
                }
                return true
              }
            },
            ...defaultKeymap,
            ...historyKeymap
          ]),
          // Image handling for drag & drop and paste
          imageHandlingExtension({
            vaultPath: vaultPath || '',
            getImagesFolder: () => useUIStore.getState().imagesFolder || '.attachments',
            getFileDropContext: () => {
              const st = useNotesStore.getState()
              return { ctx: { allPaths: flattenFilePaths(st.fileTree), notes: st.notes }, currentNotePath: dropNotePathRef.current }
            },
            onFileDropSkipped: (names) => showEditorHintRef.current(names)
          }),
          // Live Preview extension compartment (starts empty, can be reconfigured)
          livePreviewCompartment.of([]),
          // Dataview extension for live query rendering
          dataviewCompartment.of(dataviewExtension()),
          // LanguageTool extension for grammar/spell checking
          languageToolExtension({ enabled: languageTool.enabled }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              const newContent = update.state.doc.toString()
              const contentWithWorkTime = updateWorkTimeFields(newContent)
              if (contentWithWorkTime !== newContent) {
                update.view.dispatch({
                  changes: {
                    from: 0,
                    to: newContent.length,
                    insert: contentWithWorkTime
                  }
                })
                return
              }

              handleDocChange(newContent)
              if (!isPreviewDomEditingRef.current) {
                setPreviewContent(newContent)
              }
            }

            // Slash Command & Wikilink Autocomplete Trigger-Erkennung
            if (update.docChanged || update.selectionSet) {
              const cursor = update.state.selection.main.head
              const line = update.state.doc.lineAt(cursor)
              const textBefore = line.text.slice(0, cursor - line.from)

              // Slash Command Detection (VOR Wikilink, da / am Zeilenanfang oder nach Leerzeichen)
              const slashMatch = textBefore.match(/(?:^|\s)\/([\w-]*)$/)
              if (slashMatch) {
                const slashPos = cursor - slashMatch[0].length + (slashMatch[0].startsWith('/') ? 0 : 1)
                setSlashMenu({
                  isOpen: true,
                  triggerPos: slashPos,
                  query: slashMatch[1]
                })
                // Close wikilink autocomplete if open. Funktionales Update zwingend:
                // `autocomplete` im Listener-Closure ist der Stand bei Editor-Erstellung
                // (immer null) — ein direkter Read würde das Schließen dauerhaft skippen.
                setAutocomplete(prev => (prev ? null : prev))
                return
              }

              // Close slash menu if no match
              setSlashMenu(null)

              // [[Note#^ öffnet Block-Autocomplete (muss vor heading geprüft werden)
              const blockMatch = textBefore.match(/\[\[([^\]#]+)#\^([^\]]*)$/)
              if (blockMatch) {
                setAutocomplete({
                  isOpen: true,
                  mode: 'block',
                  targetNote: blockMatch[1],
                  triggerPos: cursor - blockMatch[2].length,
                  query: blockMatch[2],
                  wikilinkStart: cursor - blockMatch[0].length
                })
                return
              }

              // [[Note# öffnet Heading-Autocomplete
              const headingMatch = textBefore.match(/\[\[([^\]#]+)#([^\]^]*)$/)
              if (headingMatch) {
                setAutocomplete({
                  isOpen: true,
                  mode: 'heading',
                  targetNote: headingMatch[1],
                  triggerPos: cursor - headingMatch[2].length,
                  query: headingMatch[2],
                  wikilinkStart: cursor - headingMatch[0].length
                })
                return
              }

              // [[ öffnet Note-Autocomplete
              const noteMatch = textBefore.match(/\[\[([^\]#]*)$/)
              if (noteMatch) {
                setAutocomplete({
                  isOpen: true,
                  mode: 'note',
                  targetNote: null,
                  triggerPos: cursor - noteMatch[1].length,
                  query: noteMatch[1],
                  wikilinkStart: cursor - noteMatch[0].length
                })
                return
              }

              // # öffnet Tag-Autocomplete (aber nicht am Zeilenanfang = Überschrift, nicht nach [ = Wikilink-Fragment)
              const tagMatch = textBefore.match(/(?:^|[^\[#])#([a-zA-Z0-9_\-/äöüÄÖÜß]*)$/)
              if (tagMatch) {
                // Prüfe ob es keine Überschrift ist (# am Zeilenanfang mit Leerzeichen danach)
                const lineStart = textBefore.lastIndexOf('\n') + 1
                const lineText = textBefore.substring(lineStart)
                const isHeading = /^#{1,6}\s/.test(lineText)
                // Einzelnes # am Zeilenanfang ist meist eine werdende Überschrift —
                // Popup erst öffnen, sobald ein Tag-Zeichen folgt (#tag geht weiterhin,
                // "## " und "# " öffnen nie und Enter tippt ungestört weiter).
                const couldBeHeading = lineText === '#'

                if (!isHeading && !couldBeHeading) {
                  setAutocomplete({
                    isOpen: true,
                    mode: 'tag',
                    targetNote: null,
                    triggerPos: cursor - tagMatch[1].length,
                    query: tagMatch[1],
                    wikilinkStart: cursor - tagMatch[1].length - 1 // -1 für das #
                  })
                  return
                }
              }

              // Schließen wenn kein Match. Funktionales Update zwingend (stale closure,
              // siehe oben) — sonst bleibt das Popup offen und fängt Enter/Tab ab.
              setAutocomplete(prev => (prev ? null : prev))
            }
          }),
          EditorView.theme({
            '&': {
              height: '100%',
              fontSize: '14px'
            },
            '.cm-scroller': {
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              overflow: 'auto'
            },
            '.cm-content': {
              padding: '16px'
            },
            '.cm-line': {
              padding: '0 8px'
            }
          })
        ]
      })

      // Nochmalige Prüfung direkt vor Editor-Erstellung
      if (cancelled || currentNoteIdRef.current !== noteIdAtStart || !editorRef.current) {
        console.log('[MarkdownEditor] Run cancelled or note changed before editor creation, aborting. Was:', noteIdAtStart, 'Now:', currentNoteIdRef.current)
        return
      }

      // Defensiv: falls doch schon eine View existiert (Doppel-Lauf-Restrisiko), erst aufräumen —
      // new EditorView({parent}) hängt sonst kommentarlos eine ZWEITE View in den Container.
      if (viewRef.current) {
        viewRef.current.destroy()
        viewRef.current = null
      }
      editorRef.current.innerHTML = ''

      const view = new EditorView({
        state,
        parent: editorRef.current
      })

      viewRef.current = view
      console.log('[MarkdownEditor] Editor created successfully for:', noteIdAtStart)

      // Dispatch current notes and viewMode to the dataview extension
      if (notes.length > 0) {
        console.log('[MarkdownEditor] Editor created, dispatching', notes.length, 'notes, viewMode:', viewMode)
        view.dispatch({
          effects: [
            setDataviewNotes.of(notes),
            setDataviewLanguage.of(language),
            setDataviewViewMode.of(viewMode)
          ]
        })
      }
    }

    loadAndCreateEditor()

    return () => {
      // In-flight-Load dieses Laufs verwerfen + View zerstören: verhindert die verwaiste
      // Zweit-View beim Doppel-Lauf (s.o.). viewRef auf null setzen, damit der Unmount-
      // Cleanup unten nicht doppelt destroy() ruft.
      cancelled = true
      saveFailedRef.current = false
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
        saveTimeoutRef.current = null
      }
      if (viewRef.current) {
        viewRef.current.destroy()
        viewRef.current = null
      }
      if (editorRef.current) {
        editorRef.current.innerHTML = ''
      }
    }
  }, [effectiveNoteId]) // Bei Notizwechsel neu erstellen (effectiveNoteId statt selectedNoteId für Text-Split Support)

  // Externe Updates (z.B. durch Graph-Verbindungen) im Editor anzeigen
  useEffect(() => {
    if (!viewRef.current || !selectedNote || isExternalUpdateRef.current) return

    const currentEditorContent = viewRef.current.state.doc.toString()

    // Editor ist Autorität, solange lokale Änderungen nicht persistiert sind
    // (Debounce-Save ausstehend oder Doc dem letzten Save voraus). Sonst
    // überschreibt der Save→Watcher→Store-Roundtrip beim schnellen Tippen das
    // Doc mit veraltetem Disk-Stand: frische Zeichen verschwinden und der
    // Cursor springt ans Dokumentende. Die isExternalUpdateRef-Schutzfrist
    // (100 ms) ist kürzer als die Watcher-Latenz und reicht allein nicht.
    if (saveTimeoutRef.current || currentEditorContent !== lastSavedContentRef.current) return

    // Nur aktualisieren wenn der Content sich unterscheidet UND
    // es nicht vom Editor selbst kommt
    if (selectedNote.content !== currentEditorContent &&
        selectedNote.content !== lastSavedContentRef.current) {

      // Content wurde extern geändert (z.B. durch Graph)
      // Lade den aktuellen Datei-Content
      const loadExternalChanges = async () => {
        if (!vaultPath) return

        try {
          const fullPath = `${vaultPath}/${selectedNote.path}`
          const fileContent = await window.electronAPI.readFile(fullPath)

          if (!viewRef.current) return

          // Re-Check nach dem async read: während readFile lief, kann der User
          // weitergetippt haben — dann gewinnt der Editor (siehe Guard oben).
          const nowContent = viewRef.current.state.doc.toString()
          if (saveTimeoutRef.current || nowContent !== lastSavedContentRef.current) return

          if (fileContent !== nowContent) {
            lastSavedContentRef.current = fileContent
            setPreviewContent(fileContent)
            viewRef.current.dispatch({
              changes: {
                from: 0,
                to: nowContent.length,
                insert: fileContent
              }
            })
          }
        } catch (error) {
          console.error('Fehler beim Laden externer Änderungen:', error)
        }
      }

      loadExternalChanges()
    }
  }, [selectedNote?.content, selectedNote?.modifiedAt])

  // Cleanup
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
      if (previewEditTimeoutRef.current) {
        clearTimeout(previewEditTimeoutRef.current)
      }
      if (viewRef.current) {
        viewRef.current.destroy()
      }
    }
  }, [])

  // Live writing mode: Cmd/Ctrl-click opens wikilinks, normal click keeps editing.
  useEffect(() => {
    const handleLivePreviewWikilinkOpen = (e: CustomEvent<{ target: string; fragment: string }>) => {
      const linkText = e.detail.target
      const fragment = e.detail.fragment || ''
      if (!linkText) return

      const linkedNote = findNoteForWikilink(linkText, notes)
      if (!linkedNote) {
        // Kein Notiz-Treffer: Datei (PDF, Bild, Office, Plugin) wie im Dateibaum öffnen (Codex F20)
        const fileRes = openVaultFileLink(linkText, fileTree)
        if (fileRes.status === 'found') return
        if (fileRes.status === 'ambiguous') {
          showEditorHint(t('editor.linkAmbiguous', { count: fileRes.count, name: linkText }))
          return
        }
        // Rückfall: unscharfe Plugin-Dateisuche wie bisher
        const pluginFile = resolvePluginFileLink(linkText, fileTree)
        if (pluginFile) {
          useTabStore.getState().openPluginEditorTab(
            pluginFile.pluginEditor.pluginId,
            pluginFile.path,
            pluginFile.pluginEditor.editorId,
            pluginFile.name
          )
        }
        return
      }

      if (isSecondary) {
        selectSecondaryNote(linkedNote.id)
      } else {
        selectNote(linkedNote.id)
      }

      if (!fragment || !vaultPath) return

      setTimeout(async () => {
        try {
          const fullPath = `${vaultPath}/${linkedNote.path}`
          const content = await window.electronAPI.readFile(fullPath)
          const lines = content.split('\n')
          let targetLine = -1

          if (fragment.startsWith('^')) {
            const blockId = fragment.substring(1)
            targetLine = lines.findIndex(line =>
              line.match(new RegExp(`\\^${blockId}\\s*$`))
            )
          } else {
            targetLine = lines.findIndex(line => {
              const match = line.match(/^#{1,6}\s+(.+)$/)
              return match && match[1].trim().toLowerCase() === fragment.toLowerCase()
            })
          }

          if (targetLine >= 0 && viewRef.current) {
            const view = viewRef.current
            const lineInfo = view.state.doc.line(targetLine + 1)
            view.dispatch({
              selection: { anchor: lineInfo.from },
              scrollIntoView: true
            })
          }
        } catch (error) {
          console.error('Fehler beim Navigieren zum Fragment:', error)
        }
      }, 100)
    }

    window.addEventListener('live-preview-wikilink-open', handleLivePreviewWikilinkOpen as EventListener)
    return () => {
      window.removeEventListener('live-preview-wikilink-open', handleLivePreviewWikilinkOpen as EventListener)
    }
  }, [notes, fileTree, isSecondary, selectNote, selectSecondaryNote, vaultPath, showEditorHint, t])

  const updatePreviewToolbarPosition = useCallback(() => {
    const root = editablePreviewRef.current
    if (!root) return

    // Solange der User die Link-URL eingibt, Toolbar an Ort und Stelle lassen.
    if (previewLinkInput !== null) return

    const selection = window.getSelection()
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed || !root.contains(selection.anchorNode)) {
      setPreviewToolbar(null)
      return
    }

    const range = selection.getRangeAt(0)
    const rect = range.getBoundingClientRect()
    if (!rect.width && !rect.height) {
      setPreviewToolbar(null)
      return
    }

    setPreviewToolbar({
      x: Math.max(12, Math.min(window.innerWidth - 260, rect.left + rect.width / 2 - 120)),
      y: Math.max(56, rect.top - 42)
    })
  }, [previewLinkInput])

  const commitEditablePreview = useCallback((refreshPreview: boolean) => {
    const root = editablePreviewRef.current
    const view = viewRef.current
    if (!root || !view) return
    if (!isPreviewDomDirtyRef.current) {
      if (refreshPreview) isPreviewDomEditingRef.current = false
      return
    }

    const currentContent = view.state.doc.toString()
    const turndowned = editablePreviewHtmlToMarkdown(root, currentContent)
    // Arbeitszeit auch im WYSIWYG-/Lesen-Pfad berechnen — sonst überschreibt dieser
    // turndown-Roundtrip einen zuvor (im Editor) berechneten Wert wieder mit leer.
    const nextContent = updateWorkTimeFields(turndowned)
    if (nextContent === currentContent) {
      isPreviewDomDirtyRef.current = false
      if (refreshPreview) isPreviewDomEditingRef.current = false
      return
    }

    // Hat die Berechnung den Inhalt verändert, MUSS die Vorschau neu rendern: damit der
    // berechnete Wert sichtbar wird und der nächste Roundtrip ihn nicht erneut löscht.
    const mustRefresh = refreshPreview || nextContent !== turndowned

    isPreviewDomEditingRef.current = true
    view.dispatch({
      changes: { from: 0, to: currentContent.length, insert: nextContent }
    })
    saveContent(nextContent)
    isPreviewDomDirtyRef.current = false

    if (mustRefresh) {
      isPreviewDomEditingRef.current = false
      setPreviewContent(nextContent)
    }
  }, [saveContent])

  useEffect(() => {
    if (!selectedNote) return
    return registerMoveFlush(selectedNote.path, () => flushMarkdownForMove({
      previewTimer: previewEditTimeoutRef,
      saveTimer: saveTimeoutRef,
      commitPreview: commitEditablePreview,
      read: () => viewRef.current?.state.doc.toString(),
      save: saveContent,
      writing: savingRef,
      failed: saveFailedRef,
      dirty: isPreviewDomDirtyRef
    }), containerRef.current)
  }, [selectedNote, commitEditablePreview, saveContent])

  // One-Klick-Auto-Korrektur wie im Mail-Compose: prüft den Text per LanguageTool und
  // wendet die beste Korrektur auf ALLE Treffer an (back-to-front, disjunkt). Arbeitet auf
  // dem Markdown-Dokument → funktioniert in allen Modi inkl. Lesen (Vorschau rendert neu).
  const autoCorrectLanguageTool = useCallback(async () => {
    const view = viewRef.current
    if (!view || !languageTool.enabled || ltAutoCorrecting) return

    // Im Lesen-Modus offene contentEditable-Änderungen zuerst ins Dokument schreiben.
    if (viewMode === 'preview') {
      commitEditablePreview(false)
    }

    const content = view.state.doc.toString()
    if (!content.trim()) return

    // Frontmatter ausklammern, Offsets später zurückrechnen.
    let textToCheck = content
    let frontmatterOffset = 0
    const yamlMatch = content.match(/^---\n[\s\S]*?\n---\n/)
    if (yamlMatch) {
      frontmatterOffset = yamlMatch[0].length
      textToCheck = content.substring(frontmatterOffset)
    }

    if (ltCorrectedTimeoutRef.current) {
      clearTimeout(ltCorrectedTimeoutRef.current)
      ltCorrectedTimeoutRef.current = null
    }
    setLtAutoCorrecting(true)
    setLtCorrectedCount(0)
    try {
      const mode = languageTool.mode || 'local'
      const result = await window.electronAPI.languagetoolAnalyze(
        textToCheck,
        languageTool.language === 'auto' ? undefined : languageTool.language,
        mode,
        mode === 'local' ? languageTool.url : undefined,
        mode === 'api' ? languageTool.apiUsername : undefined,
        mode === 'api' ? languageTool.apiKey : undefined
      )
      if (!result.success || !result.matches || result.matches.length === 0) {
        return
      }

      const ignoredRules = languageTool.ignoredRules || []
      const candidates = result.matches
        .map(m => ({ ...m, offset: m.offset + frontmatterOffset }))
        .map(m => {
          const matchText = content.substring(m.offset, m.offset + m.length)
          const meaningful = (m.replacements || []).filter(r => r.value.trim() !== matchText.trim())
          return { match: m, matchText, replacement: meaningful[0]?.value }
        })
        .filter(c => c.replacement !== undefined && !ignoredRules.some(r => r.ruleId === c.match.rule.id && r.text === c.matchText))
        .sort((a, b) => a.match.offset - b.match.offset)

      // Überlappende Treffer entfernen (CM-Changes müssen disjunkt sein) — frühesten behalten.
      const picks: typeof candidates = []
      let lastEnd = -1
      for (const c of candidates) {
        if (c.match.offset >= lastEnd) {
          picks.push(c)
          lastEnd = c.match.offset + c.match.length
        }
      }
      if (picks.length === 0) return

      const changes = picks.map(c => ({
        from: c.match.offset,
        to: c.match.offset + c.match.length,
        insert: c.replacement as string
      }))
      // Highlight-Ranges in Koordinaten NACH den Changes (kumulativer Versatz).
      let shift = 0
      const highlights = picks.map(c => {
        const insert = c.replacement as string
        const from = c.match.offset + shift
        const to = from + insert.length
        shift += insert.length - c.match.length
        return { from, to }
      })

      // Alte Unterstreichungen leeren (Text ändert sich) + Changes + grünes Aufblitzen.
      view.dispatch({
        changes,
        effects: [setLanguageToolMatches.of([]), setCorrectionHighlights.of(highlights)],
        scrollIntoView: false
      })
      setLtMatches([])

      // Lesen-Modus: Vorschau explizit neu rendern (Guard isPreviewDomEditingRef lösen).
      if (viewMode === 'preview') {
        isPreviewDomEditingRef.current = false
        setPreviewContent(view.state.doc.toString())
      }

      setLtCorrectedCount(picks.length)
      ltCorrectedTimeoutRef.current = setTimeout(() => {
        setLtCorrectedCount(0)
        viewRef.current?.dispatch({ effects: setCorrectionHighlights.of([]) })
        ltCorrectedTimeoutRef.current = null
      }, 4300)
    } catch (err) {
      console.error('[LanguageTool] Auto-Korrektur fehlgeschlagen:', err)
    } finally {
      setLtAutoCorrecting(false)
    }
  }, [languageTool, viewMode, ltAutoCorrecting, commitEditablePreview])

  const rememberPreviewSelection = useCallback(() => {
    const root = editablePreviewRef.current
    const selection = window.getSelection()
    if (!root || !selection || selection.rangeCount === 0) return

    const range = selection.getRangeAt(0)
    if (root.contains(range.commonAncestorContainer)) {
      savedPreviewRangeRef.current = range.cloneRange()
    }
  }, [])

  const insertTextInPreviewAtSelection = useCallback((text: string): boolean => {
    const root = editablePreviewRef.current
    if (viewMode !== 'preview' || !root || !text) return false

    const selection = window.getSelection()
    const activeRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null
    const range = activeRange && root.contains(activeRange.commonAncestorContainer)
      ? activeRange.cloneRange()
      : savedPreviewRangeRef.current

    if (!range || !root.contains(range.commonAncestorContainer)) return false

    root.focus()
    selection?.removeAllRanges()
    selection?.addRange(range)

    if (document.queryCommandSupported?.('insertText')) {
      document.execCommand('insertText', false, text)
    } else {
      range.deleteContents()
      const textNode = document.createTextNode(text)
      range.insertNode(textNode)
      range.setStartAfter(textNode)
      range.setEndAfter(textNode)
      selection?.removeAllRanges()
      selection?.addRange(range)
    }

    rememberPreviewSelection()
    isPreviewDomDirtyRef.current = true
    commitEditablePreview(true)
    return true
  }, [commitEditablePreview, rememberPreviewSelection, viewMode])

  // Listen for insert-text-at-cursor events (e.g. from Zotero citations)
  useEffect(() => {
    const handleInsertText = (e: CustomEvent<string>) => {
      const text = e.detail
      if (!viewRef.current || !text) return

      if (insertTextInPreviewAtSelection(text)) return

      const view = viewRef.current
      const { from, to } = view.state.selection.main

      view.dispatch({
        changes: { from, to, insert: text },
        selection: { anchor: from + text.length }
      })

      // Focus the editor
      view.focus()
    }

    window.addEventListener('insert-text-at-cursor', handleInsertText as EventListener)
    return () => {
      window.removeEventListener('insert-text-at-cursor', handleInsertText as EventListener)
    }
  }, [insertTextInPreviewAtSelection])

  // Listen for insert-footnote events (from Zotero citations as footnotes)
  useEffect(() => {
    const handleInsertFootnote = (e: CustomEvent<{ citation: string; citekey: string }>) => {
      const { citation } = e.detail
      if (!viewRef.current || !citation) return

      const view = viewRef.current
      const docContent = view.state.doc.toString()

      // Finde die nächste freie Fußnoten-Nummer
      const existingFootnotes = docContent.match(/\[\^(\d+)\]/g) || []
      const usedNumbers = existingFootnotes.map(fn => parseInt(fn.match(/\d+/)?.[0] || '0'))
      let nextNumber = 1
      while (usedNumbers.includes(nextNumber)) {
        nextNumber++
      }

      const footnoteRef = `[^${nextNumber}]`
      const footnoteDefinition = `\n\n[^${nextNumber}]: ${citation}`

      if (insertTextInPreviewAtSelection(footnoteRef)) {
        const updatedContent = view.state.doc.toString()
        view.dispatch({
          changes: { from: updatedContent.length, to: updatedContent.length, insert: footnoteDefinition }
        })
        const finalContent = view.state.doc.toString()
        setPreviewContent(finalContent)
        saveContent(finalContent)
        return
      }

      const { from, to } = view.state.selection.main
      const docLength = view.state.doc.length

      // Einfügen: Referenz an Cursor, Definition am Ende
      view.dispatch({
        changes: [
          { from, to, insert: footnoteRef },
          { from: docLength, to: docLength, insert: footnoteDefinition }
        ],
        selection: { anchor: from + footnoteRef.length }
      })

      view.focus()
    }

    window.addEventListener('insert-footnote', handleInsertFootnote as EventListener)
    return () => {
      window.removeEventListener('insert-footnote', handleInsertFootnote as EventListener)
    }
  }, [insertTextInPreviewAtSelection, saveContent])

  const scheduleEditablePreviewCommit = useCallback(() => {
    isPreviewDomEditingRef.current = true
    isPreviewDomDirtyRef.current = true
    updatePreviewToolbarPosition()
    if (previewEditTimeoutRef.current) clearTimeout(previewEditTimeoutRef.current)
    previewEditTimeoutRef.current = setTimeout(() => {
      commitEditablePreview(false)
    }, 1200)
  }, [commitEditablePreview, updatePreviewToolbarPosition])

  // Lesen-Modus Drag&Drop: document-level capture-Listener.
  // Wichtig in Electron: ohne preventDefault auf dragover **am Window** öffnet macOS die
  // gedroppte Datei via Quick Look / Vorschau — der Drop kommt nie im JS an. Daher prevent
  // wir dragover GLOBAL wenn Files dabei sind, sobald wir im Preview-Modus sind. Den Drop
  // selbst behandeln wir nur, wenn er innerhalb des Editable landet — ansonsten reicht der
  // dragover-Prevent, damit macOS nichts macht und der Drop verpufft.
  useEffect(() => {
    if (viewMode !== 'preview') return
    const editable = editablePreviewRef.current
    if (!editable) return

    const isInsidePreview = (target: EventTarget | null): boolean => {
      if (!(target instanceof Node)) return false
      return editable.contains(target)
    }

    const onDragOver = (e: DragEvent) => {
      const dt = e.dataTransfer
      if (!dt) return
      const hasVaultFiles = dt.types.includes(VAULT_FILES_DRAG_TYPE)
      const hasFiles = hasVaultFiles || dt.types.includes('Files') || dt.types.includes('text/uri-list')
      if (!hasFiles) return
      // Nur Drops in DIESE Vorschau übernehmen: der Listener hängt dokumentweit in der
      // Capture-Phase. Ohne die Prüfung schluckte ein Lesen-Editor im Split jeden Finder-Drop,
      // auch auf eine Excalidraw-Fläche (Codex F03). Der Default für Drops ins Leere bleibt
      // beim globalen Handler in App.tsx.
      if (!isInsidePreview(e.target)) return
      // Hart blocken — Default + andere capture-listener (z.B. CodeMirro im hidden Editor).
      e.preventDefault()
      e.stopPropagation()
      e.stopImmediatePropagation()
      dt.dropEffect = 'copy'
    }

    const onDrop = async (e: DragEvent) => {
      const dt = e.dataTransfer
      if (!dt) return

      // Dateien aus dem Dateibaum → Link bzw. Einbettung als Markdown-Text. Vor dem
      // Finder-Zweig, nur im getroffenen Editor, und auch bei Ablehnung übernehmen
      // (Codex F06/F17). Der Text läuft über turndown, das `[`, `]` und `!` nicht escaped.
      if (dt.types.includes(VAULT_FILES_DRAG_TYPE)) {
        if (!isInsidePreview(e.target)) return
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        const st = useNotesStore.getState()
        const plan = planFileDrop(
          parseVaultFilesDrag(dt.getData(VAULT_FILES_DRAG_TYPE)),
          { allPaths: flattenFilePaths(st.fileTree), notes: st.notes },
          dropNotePathRef.current
        )
        if (plan.skipped.length > 0) showEditorHintRef.current(plan.skipped)
        if (!plan.markdown) return
        type DocCaretV = Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null }
        const range: Range | null = (document as DocCaretV).caretRangeFromPoint?.(e.clientX, e.clientY) ?? null
        // Nie IN einen vorhandenen Link, eine Einbettung oder Code einfügen: sonst entsteht
        // `[[A|Text [[B]]]]` (real im Test, 17.11.2026). Dann direkt dahinter.
        if (range) {
          const startEl = range.startContainer.nodeType === Node.ELEMENT_NODE
            ? range.startContainer as Element
            : range.startContainer.parentElement
          const blocker = startEl?.closest('a, .wikilink, .wikilink-embed, .pdf-embed, .office-embed, .plugin-embed, code, pre')
          if (blocker && editable.contains(blocker)) {
            range.setStartAfter(blocker)
            range.collapse(true)
          }
        }
        const inEditable = !!range && editable.contains(range.startContainer)
        let lastNode: Node
        if (plan.block) {
          // Eigene Absätze hinter dem Block, in dem gedroppt wurde
          let anchor: Node | null = inEditable ? range!.startContainer : null
          while (anchor && anchor.parentNode !== editable) anchor = anchor.parentNode
          const frag = document.createDocumentFragment()
          for (const line of plan.markdown.split('\n')) {
            const p = document.createElement('p')
            p.textContent = line
            frag.appendChild(p)
          }
          lastNode = frag.lastChild!
          if (anchor) editable.insertBefore(frag, anchor.nextSibling)
          else editable.appendChild(frag)
        } else {
          let text = plan.markdown
          if (inEditable && range!.startContainer.nodeType === Node.TEXT_NODE) {
            const data = (range!.startContainer as Text).data
            const prev = data[range!.startOffset - 1]
            const next = data[range!.startOffset]
            if (prev && !/\s/.test(prev)) text = ` ${text}`
            if (next && !/\s/.test(next)) text = `${text} `
          }
          const node = document.createTextNode(text)
          if (inEditable) range!.insertNode(node)
          else {
            const p = document.createElement('p')
            p.appendChild(node)
            editable.appendChild(p)
          }
          lastNode = node
        }
        const sel = window.getSelection()
        if (sel) {
          const after = document.createRange()
          after.setStartAfter(lastNode)
          after.collapse(true)
          sel.removeAllRanges()
          sel.addRange(after)
        }
        // Ohne Dirty-Flag beendet commitEditablePreview stumm ohne Speichern (Codex F01).
        isPreviewDomDirtyRef.current = true
        commitEditablePreview(true)
        return
      }

      const hasFiles = dt.types.includes('Files') || dt.types.includes('text/uri-list')
      if (!hasFiles) return
      if (!isInsidePreview(e.target)) return
      // Hart blocken — verhindert macOS Quick Look + andere Listener.
      e.preventDefault()
      e.stopPropagation()
      e.stopImmediatePropagation()
      if (!vaultPath) return

      type DocCaret = Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null }
      const dropRange: Range | null = (document as DocCaret).caretRangeFromPoint?.(e.clientX, e.clientY) ?? null
      const imagesFolder = useUIStore.getState().imagesFolder || '.attachments'

      // Strategie 1: echtes File-Objekt aus dem Finder-Drop — der Preload liest den Pfad selbst
      // (webUtils.getPathForFile); Pfad-Strings aus dataTransfer nimmt main für Quellen von außen
      // nicht mehr an (Security-Audit 03.12.2026).
      const droppedImage = Array.from(dt.files).find(f => isImageFile(f.name))

      let relPath: string | null = null
      let fileName: string | null = null

      try {
        const byPath = droppedImage
          ? await window.electronAPI.copyDroppedImageToAttachments(vaultPath, droppedImage, imagesFolder)
          : null
        if (byPath?.success) {
          relPath = byPath.relativePath || null
          fileName = byPath.fileName || null
        } else {
          if (byPath) console.warn('[PreviewDrop] Copy by path failed, falling back to Base64:', byPath.error)
          // Strategie 2: File-Objekt aus dataTransfer.files → Base64 → main writes it.
          // Greift, wenn das File keinen Pfad hat (z. B. Bild aus dem Browser gezogen).
          const imageFile = await extractImageFromDataTransfer(dt)
          if (!imageFile) {
            console.log('[PreviewDrop] No image file in dataTransfer')
            return
          }
          const base64 = await fileToBase64(imageFile)
          const result = await window.electronAPI.writeImageFromBase64(vaultPath, base64, imageFile.name || 'dropped-image', imagesFolder)
          if (!result.success) {
            console.error('[PreviewDrop] Write base64 failed:', result.error)
            return
          }
          relPath = result.relativePath || null
          fileName = result.fileName || null
        }

        if (!relPath) return

        // Sofortige Bildanzeige: Bild als Data-URL laden und src setzen.
        // Ohne src würde das <img> erst nach Re-Render aus Markdown sichtbar werden.
        // Außerdem den Cache prefillen, damit der reguläre Image-Loader nach dem Commit
        // den Wert nicht erneut von Disk lesen muss.
        let dataUrl = ''
        try {
          const r = await window.electronAPI.readImageAsDataUrl(`${vaultPath}/${relPath}`)
          if (r.success && r.dataUrl) {
            dataUrl = r.dataUrl
            loadedImagesRef.current.set(relPath, r.dataUrl)
          }
        } catch (loadErr) {
          console.warn('[PreviewDrop] Sofort-Load fehlgeschlagen, src bleibt leer:', loadErr)
        }

        const img = document.createElement('img')
        img.setAttribute('class', 'md-image')
        img.setAttribute('data-src', relPath)
        img.setAttribute('alt', fileName || '')
        if (dataUrl) img.setAttribute('src', dataUrl)

        // markdown-it im Lesen-Modus parst `Text![[file]]` NICHT als Image-Wikilink —
        // das `!` muss durch Whitespace vom vorigen Text getrennt sein. Daher Bracketing
        // mit Leerzeichen vor und nach dem Bild, falls nicht schon Whitespace da ist.
        const needsLeadingSpace = (() => {
          if (!dropRange) return false
          const node = dropRange.startContainer
          if (node.nodeType !== Node.TEXT_NODE) return false
          const offset = dropRange.startOffset
          if (offset === 0) return false
          const prev = (node as Text).data[offset - 1]
          return !!prev && !/\s/.test(prev)
        })()
        const needsTrailingSpace = (() => {
          if (!dropRange) return false
          const node = dropRange.startContainer
          if (node.nodeType !== Node.TEXT_NODE) return false
          const offset = dropRange.startOffset
          const text = (node as Text).data
          if (offset >= text.length) return false
          const next = text[offset]
          return !!next && !/\s/.test(next)
        })()

        if (dropRange && editable.contains(dropRange.startContainer)) {
          const fragment = document.createDocumentFragment()
          if (needsLeadingSpace) fragment.appendChild(document.createTextNode(' '))
          fragment.appendChild(img)
          if (needsTrailingSpace) fragment.appendChild(document.createTextNode(' '))
          dropRange.insertNode(fragment)
          const sel = window.getSelection()
          if (sel) {
            const after = document.createRange()
            after.setStartAfter(img)
            after.collapse(true)
            sel.removeAllRanges()
            sel.addRange(after)
          }
        } else {
          // Fallback: ans Ende; Block-Image braucht Leerzeile davor
          editable.appendChild(document.createTextNode(' '))
          editable.appendChild(img)
        }

        // Sofort committen statt 1.2s zu warten — sonst sieht der User das Bild nicht
        // im Markdown-Source und ein anschließender Modus-Wechsel würde es verlieren.
        isPreviewDomDirtyRef.current = true
        commitEditablePreview(true)
      } catch (err) {
        console.error('[PreviewDrop] Error:', err)
      }
    }

    document.addEventListener('dragover', onDragOver, { capture: true })
    document.addEventListener('drop', onDrop, { capture: true })
    return () => {
      document.removeEventListener('dragover', onDragOver, { capture: true } as EventListenerOptions)
      document.removeEventListener('drop', onDrop, { capture: true } as EventListenerOptions)
    }
  }, [viewMode, vaultPath, commitEditablePreview])

  const applyPreviewCommand = useCallback((command: string, value?: string) => {
    editablePreviewRef.current?.focus()
    document.execCommand(command, false, value)
    scheduleEditablePreviewCommit()
    updatePreviewToolbarPosition()
  }, [scheduleEditablePreviewCommit, updatePreviewToolbarPosition])

  const openPreviewLinkInput = useCallback((kind: 'url' | 'wiki') => {
    // Range jetzt speichern — sobald das Input fokussiert ist, geht die Selection
    // im editable verloren und das spätere Einfügen hätte kein Ziel mehr.
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return
    savedPreviewRangeRef.current = sel.getRangeAt(0).cloneRange()
    setPreviewLinkInput({ kind, value: '' })
    setPreviewWikilinkIndex(0)
  }, [])

  // Wikilink-Vorschläge mit derselben Logik wie das CodeMirror-Popup: alle Vault-Dateien
  // (auch PDF, Bild, Office), Notizen über H1/Dateiname/Frontmatter-Titel, Ziel nach
  // `buildFileLinkTarget` (Codex F24). Nur aktiv, wenn das Wikilink-Eingabefeld offen ist.
  type PreviewWikilinkSuggestion = { id: string; label: string; sublabel: string; value: string; isCreate: boolean; kind: VaultFileKind | 'create'; disabled: boolean }
  const previewWikilinkSuggestions = useMemo(() => {
    if (previewLinkInput?.kind !== 'wiki') return [] as PreviewWikilinkSuggestion[]
    const typed = previewLinkInput.value.trim()
    const { items, exactMatch } = suggestLinkTargets(typed, flattenFilePaths(fileTree), notes, 8)
    const matching: PreviewWikilinkSuggestion[] = items.map(sg => ({
      id: sg.path,
      label: sg.label,
      sublabel: sg.target === null ? t('wikilink.unsupportedChars', { chars: (sg.blockedBy ?? []).join(' ') }) : sg.path,
      value: sg.target ?? '',
      isCreate: false,
      kind: sg.kind,
      disabled: sg.target === null
    }))
    const hasForeignExtension = /\.[a-z0-9]{1,5}$/i.test(typed) && !/\.md$/i.test(typed)
    if (typed && !exactMatch && !hasForeignExtension) {
      matching.push({ id: '__create__', label: typed, sublabel: t('wikilink.createNewNote'), value: typed, isCreate: true, kind: 'create', disabled: false })
    }
    return matching
  }, [previewLinkInput, notes, fileTree, t])

  const insertPreviewWikilink = useCallback((target: string, displayFromRange: string) => {
    const safeTarget = target.replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const display = displayFromRange.trim() || target
    const safeDisplay = display.replace(/</g, '&lt;').replace(/>/g, '&gt;')
    document.execCommand('insertHTML', false,
      `<a href="#" class="wikilink" data-link="${safeTarget}" data-fragment="">${safeDisplay}</a>`)
  }, [])

  const confirmPreviewLink = useCallback((overrideValue?: string, overrideIsCreate?: boolean) => {
    const range = savedPreviewRangeRef.current
    const state = previewLinkInput
    if (!state) return
    const value = (overrideValue ?? state.value).trim()
    const isCreate = overrideIsCreate ?? false

    setPreviewLinkInput(null)
    savedPreviewRangeRef.current = null
    if (!range || !value) return

    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
    editablePreviewRef.current?.focus()
    const rangeText = range.toString()

    if (state.kind === 'url') {
      document.execCommand('createLink', false, value)
    } else {
      insertPreviewWikilink(value, rangeText)

      // Wenn eine neue Notiz angelegt werden soll: physisch im Vault erstellen,
      // analog zum bestehenden CodeMirror-Autocomplete-Flow.
      if (isCreate && vaultPath) {
        ;(async () => {
          try {
            const currentFolder = selectedNote?.path
              ? selectedNote.path.substring(0, selectedNote.path.lastIndexOf('/'))
              : ''
            const fileName = value.endsWith('.md') ? value : `${value}.md`
            const relativePath = currentFolder ? `${currentFolder}/${fileName}` : fileName
            const fullPath = `${vaultPath}/${relativePath}`
            const initialContent = `# ${value}\n\n`
            if (await vaultFileExists(fullPath)) return
            await window.electronAPI.writeFile(fullPath, initialContent)
            const newNote = await createNoteFromFile(fullPath, relativePath, initialContent)
            addNote(newNote)
            const tree = await window.electronAPI.readDirectory(vaultPath)
            setFileTree(tree)
          } catch (error) {
            console.error('Fehler beim Erstellen der neuen Notiz:', error)
          }
        })()
      }
    }
    scheduleEditablePreviewCommit()
  }, [previewLinkInput, scheduleEditablePreviewCommit, insertPreviewWikilink, vaultPath, selectedNote, addNote, setFileTree])

  const cancelPreviewLink = useCallback(() => {
    setPreviewLinkInput(null)
    savedPreviewRangeRef.current = null
  }, [])

  // Beim Tippen den Auswahl-Index zurücksetzen, damit immer das oberste Item highlighted ist.
  useEffect(() => {
    setPreviewWikilinkIndex(firstSelectableIndex(previewWikilinkSuggestions))
  }, [previewLinkInput?.value, previewWikilinkSuggestions])

  // Handle wikilink and checkbox clicks in preview
  // Annotation löschen: Block per id aus der Sidecar-Datei entfernen + Marke auspacken.
  const deleteAnnotationById = useCallback(async (mark: HTMLElement) => {
    const annoId = mark.dataset.annoId
    if (!annoId || !selectedNote || !vaultPath) return
    const relPath = annotationRelPathFor(selectedNote.path)
    try {
      await window.electronAPI.deleteAnnotation(vaultPath, relPath, annoId)
      unwrapAnnotationMark(mark)
    } catch (err) {
      console.error('[Annotation] Löschen fehlgeschlagen:', err)
    }
  }, [selectedNote, vaultPath])

  const handlePreviewClick = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement

    // Klick auf ein Annotations-Highlight → kleines Löschmenü (per DOM, bewahrt Position)
    const annoMark = target.closest('.anno-mark') as HTMLElement | null
    if (annoMark) {
      e.preventDefault()
      e.stopPropagation()
      document.getElementById('anno-delete-menu')?.remove()
      const menu = document.createElement('div')
      menu.id = 'anno-delete-menu'
      menu.className = 'format-menu'
      menu.style.position = 'fixed'
      menu.style.left = `${e.clientX}px`
      menu.style.top = `${e.clientY}px`
      menu.style.zIndex = '10000'
      menu.onmousedown = ev => ev.preventDefault()
      const delBtn = document.createElement('button')
      delBtn.className = 'format-menu-item'
      delBtn.innerHTML = '<span class="format-menu-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg></span><span class="format-menu-label">' + t('anno.delete') + '</span>'
      delBtn.onclick = async () => { menu.remove(); await deleteAnnotationById(annoMark) }
      menu.appendChild(delBtn)
      const container = target.closest('.editor-container') || document.body
      container.appendChild(menu)
      const rect = menu.getBoundingClientRect()
      if (rect.right > window.innerWidth) menu.style.left = `${window.innerWidth - rect.width - 8}px`
      if (rect.bottom > window.innerHeight) menu.style.top = `${window.innerHeight - rect.height - 8}px`
      const handleOutside = (ev: MouseEvent) => {
        if (!menu.contains(ev.target as Node)) {
          menu.remove()
          document.removeEventListener('mousedown', handleOutside)
        }
      }
      setTimeout(() => document.addEventListener('mousedown', handleOutside), 0)
      return
    }

    // Copy code block to clipboard
    const copyButton = target.closest('.code-copy-btn') as HTMLButtonElement | null
    if (copyButton) {
      e.preventDefault()
      e.stopPropagation()

      const pre = copyButton.closest('pre')
      const code = pre?.querySelector('code')
      const codeText = code?.textContent ?? ''

      if (!codeText) return

      writeClipboardText(codeText)
        .then(() => {
          const copyLabel = t('format.copy')
          const copiedLabel = t('settings.sync.copied')
          copyButton.textContent = copiedLabel
          copyButton.classList.add('copied')

          window.setTimeout(() => {
            copyButton.textContent = copyLabel
            copyButton.classList.remove('copied')
          }, 1200)
        })
        .catch((error) => {
          console.error('Failed to copy code block:', error)
        })

      return
    }

    // Office-Embed Click: öffnet die Datei im OfficeViewer
    const officeEmbed = target.closest('.office-embed') as HTMLElement | null
    if (officeEmbed) {
      e.preventDefault()
      const filename = officeEmbed.getAttribute('data-filename') || ''
      const ext = (officeEmbed.getAttribute('data-ext') || '').toLowerCase()
      const officeType: 'excel' | 'word' | 'powerpoint' | null =
        ext === 'xlsx' || ext === 'xls' ? 'excel' :
        ext === 'docx' || ext === 'doc' ? 'word' :
        ext === 'pptx' || ext === 'ppt' ? 'powerpoint' : null
      if (!filename || !officeType || !vaultPath) return

      // Suche die Datei im Vault (relative zum Notizverzeichnis, dann root, dann fuzzy)
      const noteDir = selectedNote?.path ? selectedNote.path.substring(0, selectedNote.path.lastIndexOf('/')) : ''
      const candidates = embedCandidatePaths(filename, noteDir)
      ;(async () => {
        for (const rel of candidates) {
          try {
            await window.electronAPI.readFileBinary(`${vaultPath}/${rel}`)
            useNotesStore.getState().selectOffice(rel, officeType)
            return
          } catch {
            // next
          }
        }
        // Rückfall: Dateibaum, exakter Pfad oder eindeutiger Dateiname. Vorher fragte das
        // find-image-in-vault, das nur Bild-/PDF-Endungen kennt — eine Office-Datei in einem
        // anderen Ordner wurde so nie gefunden, der Klick tat nichts.
        const res = resolveFileLink(filename, flattenFilePaths(fileTree))
        if (res.status === 'found') useNotesStore.getState().selectOffice(res.path, officeType)
        else if (res.status === 'ambiguous') showEditorHint(t('editor.linkAmbiguous', { count: res.count, name: filename }))
      })()
      return
    }

    // Externe Links (Markdown [text](url)) — im contentEditable folgt der Browser
    // einem Klick nicht automatisch; daher hier explizit via shell.openExternal öffnen.
    const anchor = target.closest('a') as HTMLAnchorElement | null
    if (anchor && !anchor.classList.contains('wikilink')) {
      const href = anchor.getAttribute('href') || ''
      if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:') || href.startsWith('tel:')) {
        e.preventDefault()
        e.stopPropagation()
        if (window.electronAPI?.openExternal) {
          window.electronAPI.openExternal(href)
        } else {
          window.open(href, '_blank', 'noopener,noreferrer')
        }
        return
      }
    }

    // Wikilink click handling — closest() statt direkter classList-Check, damit auch
    // verschachtelte Formatierung im Linktext (z.B. fett/kursiv) den Wikilink trifft.
    // Im Lesen-Modus öffnet jeder Klick die Notiz (analog zu externen Links).
    const wikilinkEl = (target.closest('.wikilink') as HTMLAnchorElement | null)
    if (wikilinkEl) {
      e.preventDefault()
      e.stopPropagation()
      const linkText = wikilinkEl.getAttribute('data-link')
      const fragment = wikilinkEl.getAttribute('data-fragment') || ''

      if (linkText) {
        // Pfad, Titel oder Dateiname — Links mit Ordnerpfad müssen genauso öffnen.
        const linkedNote = findNoteForWikilink(linkText, notes)

        if (linkedNote) {
          // In sekundärem Panel: Note dort öffnen, sonst im primären
          if (isSecondary) {
            selectSecondaryNote(linkedNote.id)
          } else {
            selectNote(linkedNote.id)
          }

          // Wenn Fragment vorhanden, nach kurzer Verzögerung zur Position scrollen
          if (fragment) {
            setTimeout(async () => {
              try {
                const fullPath = `${vaultPath}/${linkedNote.path}`
                const content = await window.electronAPI.readFile(fullPath)
                const lines = content.split('\n')

                let targetLine = -1

                if (fragment.startsWith('^')) {
                  // Block-Referenz: Suche nach ^blockid
                  const blockId = fragment.substring(1)
                  targetLine = lines.findIndex(line =>
                    line.match(new RegExp(`\\^${blockId}\\s*$`))
                  )
                } else {
                  // Heading-Referenz: Suche nach ## Heading
                  targetLine = lines.findIndex(line => {
                    const match = line.match(/^#{1,6}\s+(.+)$/)
                    return match && match[1].trim().toLowerCase() === fragment.toLowerCase()
                  })
                }

                // Scrolle im Editor zur Zeile
                if (targetLine >= 0 && viewRef.current) {
                  const view = viewRef.current
                  const lineInfo = view.state.doc.line(targetLine + 1)
                  view.dispatch({
                    selection: { anchor: lineInfo.from },
                    scrollIntoView: true
                  })
                }
              } catch (error) {
                console.error('Fehler beim Navigieren zum Fragment:', error)
              }
            }, 100)
          }
        } else {
          // Kein Notiz-Treffer: Datei (PDF, Bild, Office, Plugin) wie im Dateibaum öffnen (Codex F20)
          const fileRes = openVaultFileLink(linkText, fileTree)
          if (fileRes.status === 'ambiguous') {
            showEditorHint(t('editor.linkAmbiguous', { count: fileRes.count, name: linkText }))
          }
          // Rückfall: unscharfe Plugin-Dateisuche wie bisher
          const pluginFile = fileRes.status === 'none' ? resolvePluginFileLink(linkText, fileTree) : null
          if (pluginFile) {
            useTabStore.getState().openPluginEditorTab(
              pluginFile.pluginEditor.pluginId,
              pluginFile.path,
              pluginFile.pluginEditor.editorId,
              pluginFile.name
            )
          }
        }
      }
      return
    }

    // Checkbox click handling
    if (target.classList.contains('task-checkbox') || target.classList.contains('task-list-item-checkbox') || (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'checkbox')) {
      const lineIndexStr = target.getAttribute('data-line')
      if (lineIndexStr === null || lineIndexStr === '-1') return

      const lineIndex = parseInt(lineIndexStr, 10)
      const lines = previewContent.split('\n')

      if (lineIndex >= 0 && lineIndex < lines.length) {
        const line = lines[lineIndex]

        // Toggle checkbox state
        let newLine: string
        if (/\[\s\]/.test(line)) {
          // Unchecked -> Checked
          newLine = line.replace(/\[\s\]/, '[x]')
        } else if (/\[x\]/i.test(line)) {
          // Checked -> Unchecked
          newLine = line.replace(/\[x\]/i, '[ ]')
        } else {
          return
        }

        lines[lineIndex] = newLine
        const newContent = lines.join('\n')

        // Update preview content
        setPreviewContent(newContent)

        // Update editor if available
        if (viewRef.current) {
          const currentContent = viewRef.current.state.doc.toString()
          viewRef.current.dispatch({
            changes: {
              from: 0,
              to: currentContent.length,
              insert: newContent
            }
          })
        }

        // SOFORT speichern (ohne Debounce) für instant Canvas-Update
        saveContent(newContent)
      }
      return
    }
  }, [notes, fileTree, selectNote, selectSecondaryNote, isSecondary, vaultPath, previewContent, saveContent, t, deleteAnnotationById, showEditorHint])

  // Process headings to add fold toggles
  const processHeadingFolds = useCallback((html: string): string => {
    if (!editorHeadingFolding) return html

    // Wrap content in a container for easier manipulation
    const parser = new DOMParser()
    const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html')
    const container = doc.body.firstChild as HTMLElement

    if (!container) return html

    const headings = container.querySelectorAll('h1, h2, h3, h4, h5, h6')
    let headingIndex = 0

    headings.forEach((heading) => {
      const level = parseInt(heading.tagName[1])
      const headingId = `fold-heading-${headingIndex++}`
      heading.setAttribute('data-fold-id', headingId)

      // Add fold toggle button
      const toggle = doc.createElement('span')
      toggle.className = 'fold-toggle'
      toggle.setAttribute('data-fold-target', headingId)
      toggle.setAttribute('data-fold-level', level.toString())
      toggle.textContent = '▼'
      toggle.title = 'Abschnitt zuklappen'
      heading.insertBefore(toggle, heading.firstChild)

      // Wrap following content until next heading of same or higher level
      const wrapper = doc.createElement('div')
      wrapper.className = 'fold-content'
      wrapper.setAttribute('data-fold-parent', headingId)

      let sibling = heading.nextElementSibling
      const siblings: Element[] = []

      while (sibling) {
        const siblingTagName = sibling.tagName.toLowerCase()
        if (/^h[1-6]$/.test(siblingTagName)) {
          const siblingLevel = parseInt(siblingTagName[1])
          if (siblingLevel <= level) break
        }
        siblings.push(sibling)
        sibling = sibling.nextElementSibling
      }

      if (siblings.length > 0) {
        heading.after(wrapper)
        siblings.forEach(s => wrapper.appendChild(s))
      }
    })

    return container.innerHTML
  }, [editorHeadingFolding])

  // Rendered markdown (mit Frontmatter-Titel, Callouts, Figures und interaktiven Checkboxen)
  const { frontmatterTitle, renderedMarkdown, bodyStartsWithH1 } = useMemo(() => {
    const { title, body } = parseFrontmatter(previewContent)
    const sourceLineOffset = (previewContent.slice(0, previewContent.length - body.length).match(/\n/g) ?? []).length
    const withCallouts = processCallouts(body, sourceLineOffset)
    const htmlContent = md.render(withCallouts, { sourceLineOffset })
    const withFigures = processFigures(htmlContent)
    const withInteractiveCheckboxes = processTaskCheckboxes(withFigures, previewContent)
    const withFoldableHeadings = processHeadingFolds(withInteractiveCheckboxes)

    // Embed cached images directly into HTML so they survive React re-renders
    let finalHtml = withFoldableHeadings
    if (loadedImagesRef.current.size > 0) {
      finalHtml = finalHtml.replace(/(<img\s+class="md-image"\s+)data-src="([^"]+)"/g, (match, prefix, dataSrc) => {
        const cachedUrl = loadedImagesRef.current.get(dataSrc)
        if (cachedUrl) {
          return `${prefix}data-src="${dataSrc}" src="${cachedUrl}"`
        }
        return match
      })
    }

    return {
      frontmatterTitle: title,
      renderedMarkdown: finalHtml,
      // Beginnt der Body mit einer H1, unterdrückt der Dokument-Kopf seinen Titel —
      // sonst stünden zwei große Titel übereinander.
      bodyStartsWithH1: /^\s*#\s/.test(body)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewContent, processHeadingFolds, imagesLoadedVersion])

  // Treffer neu suchen, wenn Suchtext oder gerenderter Inhalt sich ändern.
  useEffect(() => {
    if (!findOpen || viewMode !== 'preview') {
      clearHighlights()
      findRangesRef.current = []
      setFindCount(0)
      return
    }
    const root = editablePreviewRef.current
    if (!root) return
    const ranges = matchRanges(root, findQuery)
    findRangesRef.current = ranges
    setFindCount(ranges.length)
    setFindIndex((prev) => (ranges.length === 0 ? 0 : Math.min(prev, ranges.length - 1)))
  }, [findOpen, findQuery, viewMode, renderedMarkdown, findRefresh])

  // Markierung setzen und zum aktuellen Treffer scrollen.
  useEffect(() => {
    if (!findOpen || viewMode !== 'preview') return
    applyHighlights(findRangesRef.current, findIndex)
    scrollToMatch(findIndex)
  }, [findOpen, findIndex, findCount, viewMode, scrollToMatch])

  useEffect(() => () => clearHighlights(), [])

  // Wird die Vorschau neu aufgebaut (nachgeladene Bilder, Faltungen, Dataview), zeigen die Ranges
  // auf abgehängte Knoten und die Markierung verschwindet lautlos (Codex F47). Ein Beobachter
  // sucht dann neu; `findRefresh` stößt denselben Effekt an wie eine Änderung des Suchtexts.
  useEffect(() => {
    if (!findOpen || viewMode !== 'preview') return
    const root = editablePreviewRef.current
    if (!root) return
    let timer: ReturnType<typeof setTimeout> | null = null
    const observer = new MutationObserver(() => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => setFindRefresh((n) => n + 1), 120)
    })
    observer.observe(root, { childList: true, subtree: true, characterData: true })
    return () => { observer.disconnect(); if (timer) clearTimeout(timer) }
  }, [findOpen, viewMode])

  const findStep = useCallback((delta: number) => {
    const n = findRangesRef.current.length
    if (n === 0) return
    setFindIndex((prev) => (prev + delta + n) % n)
  }, [])

  const closeFind = useCallback(() => {
    setFindOpen(false)
    clearHighlights()
    findRangesRef.current = []
    setFindCount(0)
  }, [])

  // Add copy buttons to fenced code blocks in preview mode
  useEffect(() => {
    if (viewMode !== 'preview' || !previewRef.current) return

    const applyCodeCopyButtons = () => {
      const root = previewRef.current
      if (!root) return

      const codeBlocks = root.querySelectorAll('pre > code')
      for (const codeBlock of Array.from(codeBlocks)) {
        const pre = codeBlock.parentElement as HTMLElement | null
        if (!pre || pre.querySelector('.code-copy-btn')) continue

        const copyButton = document.createElement('button')
        copyButton.type = 'button'
        copyButton.className = 'code-copy-btn'
        copyButton.textContent = t('format.copy')
        copyButton.setAttribute('aria-label', t('format.copy'))

        pre.classList.add('code-copy-enabled')
        pre.appendChild(copyButton)
      }
    }

    applyCodeCopyButtons()

    // Embedded note/content rendering mutates the preview DOM after initial render.
    const observer = new MutationObserver(() => applyCodeCopyButtons())
    observer.observe(previewRef.current, { childList: true, subtree: true })

    return () => observer.disconnect()
  }, [viewMode, renderedMarkdown, t, contentVersion])

  // Wort- und Zeichenzähler
  const documentStats = useMemo(() => {
    const text = previewContent || ''

    // Entferne Frontmatter für Statistik
    let cleanText = text
    if (cleanText.startsWith('---')) {
      const endOfFrontmatter = cleanText.indexOf('---', 3)
      if (endOfFrontmatter !== -1) {
        cleanText = cleanText.substring(endOfFrontmatter + 3)
      }
    }

    // Zeichen (ohne Leerzeichen und Zeilenumbrüche für "echte" Zeichen)
    const characters = cleanText.length
    const charactersNoSpaces = cleanText.replace(/\s/g, '').length

    // Wörter (einfache Methode: Split auf Whitespace, filter leere)
    const words = cleanText.trim().split(/\s+/).filter(w => w.length > 0).length

    // Lesezeit (durchschnittlich 250 Wörter pro Minute)
    const readingTimeMinutes = Math.ceil(words / 250)

    return { words, characters, charactersNoSpaces, readingTimeMinutes }
  }, [previewContent])

  // Handle fold toggles in preview
  useEffect(() => {
    if (viewMode !== 'preview' || !previewRef.current || !editorHeadingFolding) return

    const handleFoldToggle = (e: Event) => {
      const toggle = e.target as HTMLElement
      if (!toggle.classList.contains('fold-toggle')) return

      const foldId = toggle.getAttribute('data-fold-target')
      if (!foldId) return

      const content = previewRef.current?.querySelector(`[data-fold-parent="${foldId}"]`)
      if (!content) return

      const isFolded = content.classList.contains('folded')

      if (isFolded) {
        content.classList.remove('folded')
        toggle.textContent = '▼'
        toggle.title = 'Abschnitt zuklappen'
        toggle.classList.remove('folded')
        setFoldedHeadings(prev => {
          const newSet = new Set(prev)
          newSet.delete(foldId)
          return newSet
        })
      } else {
        content.classList.add('folded')
        toggle.textContent = '▶'
        toggle.title = 'Abschnitt aufklappen'
        toggle.classList.add('folded')
        setFoldedHeadings(prev => {
          const newSet = new Set(prev)
          newSet.add(foldId)
          return newSet
        })
      }
    }

    previewRef.current.addEventListener('click', handleFoldToggle)

    // Restore fold states
    foldedHeadings.forEach(foldId => {
      const toggle = previewRef.current?.querySelector(`[data-fold-target="${foldId}"]`)
      const content = previewRef.current?.querySelector(`[data-fold-parent="${foldId}"]`)
      if (toggle && content) {
        content.classList.add('folded')
        toggle.textContent = '▶'
        toggle.classList.add('folded')
      }
    })

    return () => {
      previewRef.current?.removeEventListener('click', handleFoldToggle)
    }
  }, [viewMode, renderedMarkdown, editorHeadingFolding, foldedHeadings])

  // Mermaid-Diagramme rendern nach Content-Update
  useEffect(() => {
    if (viewMode === 'preview') {
      // Kurze Verzögerung damit das DOM aktualisiert ist
      const timer = setTimeout(async () => {
        try {
          // Alle Mermaid-Container finden und rendern
          const mermaidElements = document.querySelectorAll('.mermaid:not([data-processed])')
          if (mermaidElements.length > 0) {
            await mermaid.run({
              nodes: mermaidElements as NodeListOf<HTMLElement>
            })
          }
        } catch (error) {
          console.error('Mermaid rendering error:', error)
        }
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [renderedMarkdown, viewMode])

  // Dataview queries in preview mode
  const dataviewExecuteQuery = useDataviewStore(s => s.executeQuery)
  useEffect(() => {
    console.log('[Dataview Effect] viewMode:', viewMode, 'previewRef:', !!previewRef.current)
    if (viewMode !== 'preview' || !previewRef.current) return

    const processDataviewBlocks = () => {
      const dataviewContainers = previewRef.current?.querySelectorAll('.dataview-preview-container:not([data-processed])')
      console.log('[Dataview Effect] Found containers:', dataviewContainers?.length || 0)
      if (!dataviewContainers || dataviewContainers.length === 0) return

      // Import renderResult for rendering
      import('../../utils/dataview').then(({ renderResult }) => {
        for (const container of Array.from(dataviewContainers)) {
          const query = container.getAttribute('data-query')
          console.log('[Dataview Effect] Processing query:', query?.slice(0, 50))
          if (!query) continue

          try {
            // Execute query using the store (has frontmatter cache)
            const result = dataviewExecuteQuery(query, notes)
            const html = renderResult(result, { language })
            console.log('[Dataview Effect] Result HTML length:', html.length, 'rows:', result.rows?.length)
            container.innerHTML = sanitizeHtml(html)
            container.setAttribute('data-processed', 'true')

          // Add click handlers for note links
          const links = container.querySelectorAll('.dataview-link')
          for (const link of Array.from(links)) {
            link.addEventListener('click', (e) => {
              e.preventDefault()
              const notePath = (link as HTMLElement).dataset.notePath
              if (notePath) {
                const note = notes.find(n => n.path === notePath)
                if (note) {
                  selectNote(note.id)
                }
              }
            })
          }
          } catch (error) {
            console.error('Dataview rendering error:', error)
            container.innerHTML = `<div class="dataview-error">Error: ${escapeHtml(error instanceof Error ? error.message : 'Unknown error')}</div>`
            container.setAttribute('data-processed', 'true')
          }
        }
      })
    }

    // Delay to let the DOM update
    const timer = setTimeout(processDataviewBlocks, 50)
    return () => clearTimeout(timer)
  }, [renderedMarkdown, viewMode, notes, language, selectNote, dataviewExecuteQuery, contentVersion])

  // Prozessiere Wikilink-Embeds in der Preview
  useEffect(() => {
    if (viewMode !== 'preview' || !previewRef.current) return

    const processEmbeds = async () => {
      const embedElements = previewRef.current?.querySelectorAll('.wikilink-embed')
      if (!embedElements || embedElements.length === 0) return

      for (const embedEl of Array.from(embedElements)) {
        const noteName = embedEl.getAttribute('data-note')
        const fragment = embedEl.getAttribute('data-fragment') || ''
        const isBlock = embedEl.getAttribute('data-is-block') === 'true'

        if (!noteName) continue

        // Finde die Zielnotiz — gleicher Resolver wie beim Klick, damit auch
        // ![[ordner/Notiz]] bei gleichnamigen Notizen die richtige trifft (Codex F02).
        const targetNote = findNoteForWikilink(noteName, notes)

        if (!targetNote || !vaultPath) {
          embedEl.innerHTML = `<div class="wikilink-embed-error">Notiz "${escapeHtml(noteName)}" nicht gefunden</div>`
          continue
        }

        try {
          const fullPath = `${vaultPath}/${targetNote.path}`
          const content = await window.electronAPI.readFile(fullPath)
          let embedContent = ''

          if (fragment && isBlock) {
            // Block-Embed: Nur den spezifischen Block zeigen
            const blockId = fragment.substring(1) // Entferne ^
            const lines = content.split('\n')
            const blockLine = lines.find(line => line.match(new RegExp(`\\^${blockId}\\s*$`)))

            if (blockLine) {
              // Entferne die Block-ID aus dem angezeigten Content
              embedContent = blockLine.replace(/\s*\^[a-zA-Z0-9-_]+\s*$/, '')
            } else {
              embedContent = `Block ^${blockId} nicht gefunden`
            }
          } else if (fragment) {
            // Heading-Embed: Inhalt unter der Überschrift bis zur nächsten gleichen/höheren Ebene
            const lines = content.split('\n')
            let startLine = -1
            let headingLevel = 0

            // Finde die Überschrift
            for (let i = 0; i < lines.length; i++) {
              const match = lines[i].match(/^(#{1,6})\s+(.+)$/)
              if (match && match[2].trim().toLowerCase() === fragment.toLowerCase()) {
                startLine = i
                headingLevel = match[1].length
                break
              }
            }

            if (startLine >= 0) {
              // Sammle Inhalt bis zur nächsten gleichen/höheren Überschrift
              const contentLines = [lines[startLine]]
              for (let i = startLine + 1; i < lines.length; i++) {
                const match = lines[i].match(/^(#{1,6})\s+/)
                if (match && match[1].length <= headingLevel) break
                contentLines.push(lines[i])
              }
              embedContent = contentLines.join('\n')
            } else {
              embedContent = `Überschrift "${fragment}" nicht gefunden`
            }
          } else {
            // Ganze Notiz einbetten (ohne Frontmatter)
            embedContent = content.replace(/^---[\s\S]*?---\n*/m, '')
          }

          // Render den Content als Markdown
          const renderedEmbed = md.render(embedContent)
          embedEl.innerHTML = `
            <div class="wikilink-embed-content">
              <div class="wikilink-embed-header">
                <span class="wikilink-embed-icon">📎</span>
                <a href="#" class="wikilink" data-link="${escapeHtml(noteName)}" data-fragment="${escapeHtml(fragment)}">${escapeHtml(noteName)}${fragment ? '#' + escapeHtml(fragment) : ''}</a>
              </div>
              <div class="wikilink-embed-body">${sanitizeHtml(renderedEmbed)}</div>
            </div>
          `
          // Bilder der eingebetteten Notiz nachladen. Der normale Bild-Lader sieht nur das
          // Markdown der eigenen Notiz; diese <img data-src> entstehen erst hier (vorher:
          // kaputtes Bildsymbol mit Pfad). Relativ zum Ordner der eingebetteten Notiz.
          const embedNoteDir = targetNote.path.includes('/') ? targetNote.path.substring(0, targetNote.path.lastIndexOf('/')) : ''
          for (const img of Array.from(embedEl.querySelectorAll<HTMLImageElement>('img[data-src]'))) {
            const dataSrc = img.getAttribute('data-src')
            if (!dataSrc || img.getAttribute('src')) continue
            const cacheKey = `${embedNoteDir}::${dataSrc}`
            const dataUrl = loadedImagesRef.current.get(cacheKey) ?? await resolveImageDataUrl(dataSrc, vaultPath, embedNoteDir, fileTree)
            if (dataUrl) {
              loadedImagesRef.current.set(cacheKey, dataUrl)
              img.setAttribute('src', dataUrl)
            }
          }
        } catch (error) {
          console.error('Fehler beim Laden des Embeds:', error)
          embedEl.innerHTML = `<div class="wikilink-embed-error">Fehler beim Laden von "${escapeHtml(noteName)}"</div>`
        }
      }
    }

    // Kurze Verzögerung um sicherzustellen dass das DOM bereit ist
    const timer = setTimeout(processEmbeds, 50)
    return () => clearTimeout(timer)
  }, [renderedMarkdown, viewMode, notes, vaultPath, contentVersion, fileTree])


  // Load images in preview mode — resolves data-src to data URLs and caches them
  useEffect(() => {
    if (viewMode !== 'preview' || !vaultPath) return

    // Find all uncached image sources from the raw rendered HTML
    const uncachedSources: string[] = []
    const dataSrcRegex = /data-src="([^"]+)"/g
    let match
    while ((match = dataSrcRegex.exec(renderedMarkdown)) !== null) {
      if (!loadedImagesRef.current.has(match[1])) {
        uncachedSources.push(match[1])
      }
    }
    if (uncachedSources.length === 0) return

    const noteDir = selectedNote?.path ? selectedNote.path.substring(0, selectedNote.path.lastIndexOf('/')) : ''
    let cancelled = false

    const loadImages = async () => {
      let newImagesLoaded = false

      for (const dataSrc of uncachedSources) {
        if (cancelled) return

        try {
          const dataUrl = await resolveImageDataUrl(dataSrc, vaultPath, noteDir, fileTree)
          if (dataUrl) {
            loadedImagesRef.current.set(dataSrc, dataUrl)
            newImagesLoaded = true
          }
        } catch (error) {
          console.error('[Preview] Image load error:', error)
        }
      }

      // Trigger re-render to embed cached images into renderedMarkdown
      if (newImagesLoaded && !cancelled) {
        setImagesLoadedVersion(v => v + 1)
      }
    }

    const timer = setTimeout(loadImages, 50)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [renderedMarkdown, viewMode, vaultPath, selectedNote?.path, fileTree, contentVersion])

  // Blob-URLs der PDF-Einbettungen im Lesen-Modus. Jede hält die ganze PDF im Speicher, bis
  // sie freigegeben wird — vorher nie: gemessen +48 MB je Öffnen einer Notiz mit drei 20-MB-
  // PDFs, ohne Rückgang (17.11.2026). Freigegeben wird, was in keinem iframe mehr steckt.
  const pdfBlobUrlsRef = useRef<Set<string>>(new Set())
  const releaseDetachedPdfBlobUrls = useCallback(() => {
    const inUse = new Set(Array.from(document.querySelectorAll('iframe')).map(f => f.getAttribute('src') || ''))
    for (const url of pdfBlobUrlsRef.current) {
      if (!inUse.has(url)) {
        URL.revokeObjectURL(url)
        pdfBlobUrlsRef.current.delete(url)
      }
    }
  }, [])
  // Beim Schließen des Editors alles freigeben
  useEffect(() => () => {
    for (const url of pdfBlobUrlsRef.current) URL.revokeObjectURL(url)
    pdfBlobUrlsRef.current.clear()
  }, [])

  // Load PDFs in preview mode
  useEffect(() => {
    // Nach jedem Neuzeichnen/Moduswechsel: was nicht mehr angezeigt wird, freigeben.
    // Im nächsten Takt, damit React das alte DOM schon ersetzt hat.
    const sweep = setTimeout(releaseDetachedPdfBlobUrls, 0)
    if (viewMode !== 'preview' || !previewRef.current || !vaultPath) return () => clearTimeout(sweep)

    const loadPdfs = async () => {
      const pdfElements = previewRef.current?.querySelectorAll('.pdf-embed[data-filename]')
      if (!pdfElements || pdfElements.length === 0) return

      // Get current note's directory for relative path resolution
      const noteDir = selectedNote?.path ? selectedNote.path.substring(0, selectedNote.path.lastIndexOf('/')) : ''

      for (const pdfEl of Array.from(pdfElements)) {
        const filename = pdfEl.getAttribute('data-filename')
        if (!filename || pdfEl.getAttribute('data-loaded')) continue

        try {
          // Try multiple possible locations for the PDF
          const possiblePaths = embedCandidatePaths(filename, noteDir, ['.attachments', 'attachments']).map(rel => `${vaultPath}/${rel}`)

          let pdfBase64: string | null = null
          let foundPath: string | null = null
          let ambiguousCount = 0

          for (const pdfPath of possiblePaths) {
            try {
              pdfBase64 = await window.electronAPI.readFileBinary(pdfPath)
              foundPath = pdfPath
              break
            } catch {
              // Try next path
            }
          }

          // Fallback: vault-wide search
          if (!pdfBase64) {
            const searchResult = await window.electronAPI.findImageInVault(vaultPath, filename)
            ambiguousCount = searchResult.ambiguous ?? 0
            if (searchResult.success && searchResult.path) {
              try {
                pdfBase64 = await window.electronAPI.readFileBinary(searchResult.path)
                foundPath = searchResult.path
              } catch {
                // Failed to read
              }
            }
          }

          if (pdfBase64 && foundPath) {
            // Convert base64 to blob URL
            const byteCharacters = atob(pdfBase64)
            const byteNumbers = new Array(byteCharacters.length)
            for (let i = 0; i < byteCharacters.length; i++) {
              byteNumbers[i] = byteCharacters.charCodeAt(i)
            }
            const byteArray = new Uint8Array(byteNumbers)
            const blob = new Blob([byteArray], { type: 'application/pdf' })
            const blobUrl = URL.createObjectURL(blob)
            pdfBlobUrlsRef.current.add(blobUrl)

            // KEIN sandbox-Attribut am iframe — das ist Absicht, nicht vergessen.
            // Gemessen 29.08.2026 (Electron 41.10.7 / Chromium 145): Mit sandbox
            // (auch "allow-scripts allow-same-origin" oder leer) laedt Chromiums
            // PDF-Betrachter gar nicht erst, der Rahmen bleibt WEISS. Ohne sandbox
            // rendert er das PDF in einem chrome-extension://-Frame — also unter
            // fremder Origin, die Same-Origin-Policy trennt es ohnehin vom
            // App-Dokument. Praeparierte PDFs (OpenAction-JavaScript, URI-OpenAction,
            // Seiten-/AA) loesten weder setWindowOpenHandler noch eine Navigation aus.
            // Siehe Memory project-pdf-embed-iframes-no-sandbox.
            // Replace loading placeholder with actual PDF embed
            pdfEl.innerHTML = `
              <div class="pdf-embed-header">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M4 1C3.45 1 3 1.45 3 2V14C3 14.55 3.45 15 4 15H12C12.55 15 13 14.55 13 14V5.41C13 5.15 12.89 4.9 12.71 4.71L10.29 2.29C10.1 2.11 9.85 2 9.59 2H4Z" fill="#ffebee" stroke="#e53935" stroke-width="0.8"/>
                  <text x="8" y="11" text-anchor="middle" font-size="5" font-weight="bold" fill="#e53935">PDF</text>
                </svg>
                <span class="pdf-embed-filename">${escapeHtml(filename)}</span>
              </div>
              <iframe class="pdf-embed-frame" src="${blobUrl}" style="width: 100%; height: 70vh; min-height: 500px; border: none;"></iframe>
            `
            pdfEl.setAttribute('data-loaded', 'true')
          } else {
            // Show error
            pdfEl.innerHTML = `
              <div class="pdf-embed-error">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M4 1C3.45 1 3 1.45 3 2V14C3 14.55 3.45 15 4 15H12C12.55 15 13 14.55 13 14V5.41C13 5.15 12.89 4.9 12.71 4.71L10.29 2.29C10.1 2.11 9.85 2 9.59 2H4Z" fill="#ffebee" stroke="#e53935" stroke-width="0.8"/>
                  <text x="8" y="11" text-anchor="middle" font-size="5" font-weight="bold" fill="#e53935">PDF</text>
                </svg>
                <span>${ambiguousCount > 1
                  ? `PDF mehrdeutig: ${ambiguousCount} Dateien heißen ${escapeHtml(filename)}. Bitte mit Ordnerpfad verlinken.`
                  : `PDF nicht gefunden: ${escapeHtml(filename)}`}</span>
              </div>
            `
          }
        } catch (error) {
          console.error('[Preview] PDF load error:', error)
        }
      }
    }

    const timer = setTimeout(loadPdfs, 100)
    return () => { clearTimeout(timer); clearTimeout(sweep) }
  }, [renderedMarkdown, viewMode, vaultPath, selectedNote?.path, contentVersion, releaseDetachedPdfBlobUrls])

  useEffect(() => {
    const editable = editablePreviewRef.current
    if (!editable || isPreviewDomEditingRef.current) return
    editable.innerHTML = sanitizeHtml(renderedMarkdown)
  }, [renderedMarkdown, contentVersion])

  // Plugin-Embeds (R2) in der Preview hydratisieren: mountet den vom Renderer-Plugin registrierten
  // Read-only-Embed in die .plugin-embed-Platzhalter. MUSS NACH dem innerHTML-Effect definiert sein
  // (Effects laufen in Definitionsreihenfolge — vorher gäbe es die frischen Platzhalter noch nicht).
  // Mounts werden per Element-Identität getrackt statt pro Lauf neu gebaut: während des WYSIWYG-
  // Editierens ändert sich renderedMarkdown bei jedem Tastendruck, das DOM bleibt aber stehen
  // (isPreviewDomEditingRef) — ein Dispose/Remount pro Keystroke wäre teuer und flackerte.
  useEffect(() => {
    const mounts = pluginEmbedMountsRef.current

    // Verwaiste Mounts wegräumen (innerHTML-Replace hat die Elemente aus dem DOM genommen).
    for (const [el, entry] of [...mounts]) {
      if (!el.isConnected) {
        entry.dispose()
        mounts.delete(el)
      }
    }

    if (viewMode !== 'preview' || !previewRef.current) return

    const embedElements = previewRef.current.querySelectorAll('.plugin-embed')
    for (const embedEl of Array.from(embedElements)) {
      const filename = embedEl.getAttribute('data-filename')
      if (!filename || mounts.has(embedEl)) continue

      embedEl.textContent = '' // Loading-Platzhalter verwerfen

      const target = resolvePluginEmbedTarget(filename)
      if (!target) {
        const err = document.createElement('div')
        err.className = 'plugin-embed-hint'
        err.textContent = `Datei "${filename}" nicht gefunden`
        embedEl.appendChild(err)
        mounts.set(embedEl, { dispose: () => {} })
        continue
      }

      const { pluginId, editorId } = target.pluginEditor
      const widthAttr = parseInt(embedEl.getAttribute('data-width') || '', 10)
      const heightAttr = parseInt(embedEl.getAttribute('data-height') || '', 10)
      const embedSize = Number.isFinite(widthAttr)
        ? { width: widthAttr, height: Number.isFinite(heightAttr) ? heightAttr : null }
        : null
      const { frame, body } = buildPluginEmbedFrame(filename, () => {
        useTabStore.getState().openPluginEditorTab(pluginId, target.path, editorId, target.name)
      }, embedSize)
      embedEl.appendChild(frame)
      mounts.set(embedEl, { dispose: mountPluginEmbedBody(body, pluginId, editorId, target.path) })
    }
  }, [renderedMarkdown, viewMode, fileTree, contentVersion])

  // Unmount-Cleanup für Plugin-Embed-Mounts (das Tracking oben disposed nur verwaiste Elemente).
  useEffect(() => {
    const mounts = pluginEmbedMountsRef.current
    return () => {
      for (const [, entry] of mounts) entry.dispose()
      mounts.clear()
    }
  }, [])

  // Phase 2: gespeicherte Annotationen beim Öffnen wieder als Highlight-Overlay einfärben.
  // Liest die co-lokierte Sidecar-Datei und verankert die Zitate im frisch gerenderten
  // Preview-DOM. Die Markdown-Quelle bleibt unangetastet; läuft nach jedem Render erneut.
  useEffect(() => {
    if (viewMode !== 'preview') return
    const root = editablePreviewRef.current
    if (!root || !selectedNote || !vaultPath) return
    let cancelled = false
    const abs = `${vaultPath}/${annotationRelPathFor(selectedNote.path)}`
    // readFileOptional: die Sidecar-Datei fehlt bei den meisten Notizen — das ist
    // der Normalfall und darf keinen Error-Log im Main-Prozess erzeugen.
    window.electronAPI.readFileOptional(abs)
      .then(content => {
        if (cancelled || !content || isPreviewDomEditingRef.current) return
        const anchors = parseAnnotationAnchors(content)
        if (anchors.length) applyStoredHighlights(root, anchors)
      })
      .catch(() => { /* Lesefehler → nichts einzufärben */ })
    return () => { cancelled = true }
  }, [renderedMarkdown, contentVersion, viewMode, selectedNote?.path, vaultPath])

  // Wikilink Hover Preview
  useEffect(() => {
    if (viewMode !== 'preview' || !previewRef.current) return

    const clearAllTimeouts = () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current)
        hoverTimeoutRef.current = null
      }
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current)
        hideTimeoutRef.current = null
      }
    }

    const showPreview = async (target: HTMLElement, noteName: string) => {
      // Find the linked note
      const linkedNote = notes.find(n => {
        const titleLower = n.title.toLowerCase()
        const linkLower = noteName.toLowerCase()
        const fileNameWithoutExt = n.path.split('/').pop()?.replace('.md', '').toLowerCase() || ''
        return titleLower === linkLower || fileNameWithoutExt === linkLower
      })

      if (!linkedNote || !vaultPath) {
        return
      }

      try {
        const fullPath = `${vaultPath}/${linkedNote.path}`
        const content = await window.electronAPI.readFile(fullPath)
        const { body } = parseFrontmatter(content)
        const withCallouts = processCallouts(body)
        const html = processFigures(md.render(withCallouts))

        // Position the preview near the link
        const rect = target.getBoundingClientRect()
        const previewHeight = 300 // approximate max height
        const previewWidth = 400
        const gap = 8

        // Calculate x position (don't go off right edge)
        let x = rect.left
        if (x + previewWidth > window.innerWidth - 20) {
          x = window.innerWidth - previewWidth - 20
        }
        if (x < 20) x = 20

        // Calculate y position - prefer below, but show above if not enough space
        let y: number
        let showAbove = false

        if (rect.bottom + gap + previewHeight > window.innerHeight - 20) {
          // Not enough space below, show above
          y = rect.top - gap
          showAbove = true
        } else {
          // Show below
          y = rect.bottom + gap
        }

        setHoverPreview({
          x,
          y,
          noteName,
          html,
          title: linkedNote.title,
          showAbove
        })
      } catch (error) {
        console.error('Fehler beim Laden der Hover-Preview:', error)
      }
    }

    const scheduleHide = () => {
      clearAllTimeouts()
      hideTimeoutRef.current = setTimeout(() => {
        // Check if mouse is over wikilink or preview
        const hoverPreviewEl = document.querySelector('.wikilink-hover-preview')
        const isOverPreview = hoverPreviewEl && hoverPreviewEl.matches(':hover')
        const isOverWikilink = activeWikilinkRef.current && activeWikilinkRef.current.matches(':hover')

        if (!isOverPreview && !isOverWikilink) {
          setHoverPreview(null)
          activeWikilinkRef.current = null
        }
      }, 150)
    }

    const handleMouseMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement

      // Check if we're over a wikilink
      if (target.classList.contains('wikilink')) {
        const noteName = target.getAttribute('data-link')
        if (!noteName) return

        // Cancel any pending hide
        if (hideTimeoutRef.current) {
          clearTimeout(hideTimeoutRef.current)
          hideTimeoutRef.current = null
        }

        // If this is a new wikilink, show preview after delay
        if (activeWikilinkRef.current !== target) {
          activeWikilinkRef.current = target
          clearAllTimeouts()

          hoverTimeoutRef.current = setTimeout(() => {
            showPreview(target, noteName)
          }, 400)
        }
      }
    }

    const handleMouseLeave = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      const relatedTarget = e.relatedTarget as HTMLElement | null

      // Check if leaving a wikilink
      if (target.classList.contains('wikilink')) {
        // Check if moving to the preview popup
        const hoverPreviewEl = document.querySelector('.wikilink-hover-preview')
        if (relatedTarget && hoverPreviewEl && hoverPreviewEl.contains(relatedTarget)) {
          // Moving to preview, don't hide
          return
        }
        scheduleHide()
      }
    }

    const previewEl = previewRef.current
    previewEl.addEventListener('mousemove', handleMouseMove)
    previewEl.addEventListener('mouseout', handleMouseLeave)

    return () => {
      previewEl.removeEventListener('mousemove', handleMouseMove)
      previewEl.removeEventListener('mouseout', handleMouseLeave)
      clearAllTimeouts()
    }
  }, [viewMode, notes, vaultPath])

  // Bewusster Moduswechsel (Button oder Cmd+E) erledigt den einmaligen
  // Lesemodus-Hinweis — der Nutzer hat den Mechanismus dann gefunden.
  const markModeHintSeen = () => {
    if (!readingModeHintDismissed) setReadingModeHintDismissed(true)
  }

  const handleSetViewMode = (mode: ViewMode) => {
    markModeHintSeen()
    setViewMode(mode)
  }

  // Toggle view mode (cycles depending on showRawEditor setting)
  const toggleViewMode = () => {
    markModeHintSeen()
    setViewMode(prev => {
      if (showRawEditor) {
        // Full cycle: edit -> live-preview -> preview -> edit
        if (prev === 'edit') return 'live-preview'
        if (prev === 'live-preview') return 'preview'
        return 'edit'
      } else {
        // Simplified: live-preview <-> preview
        return prev === 'preview' ? 'live-preview' : 'preview'
      }
    })
  }

  // Reconfigure live preview extension when view mode changes
  useEffect(() => {
    if (!viewRef.current) return

    const extension = viewMode === 'live-preview'
      ? livePreviewExtension({ vaultPath: vaultPath || '' })
      : []
    viewRef.current.dispatch({
      effects: livePreviewCompartment.reconfigure(extension)
    })
  }, [viewMode, vaultPath])

  // Keyboard shortcuts for toggle and formatting
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'e') {
        e.preventDefault()
        toggleViewMode()
      }
      // ⌘F: Suche in der Notiz — nur im Lesen-Modus (Markdown/Schreiben hat die CodeMirror-Suche).
      if ((e.metaKey || e.ctrlKey) && e.key === 'f' && !e.shiftKey && viewMode === 'preview' && !isSecondary) {
        e.preventDefault()
        setFindOpen(true)
        requestAnimationFrame(() => { findInputRef.current?.focus(); findInputRef.current?.select() })
      }
      // Formatierungs-Shortcuts im Edit- und Live-Preview-Modus
      if ((viewMode === 'edit' || viewMode === 'live-preview') && viewRef.current && (e.metaKey || e.ctrlKey)) {
        switch (e.key) {
          case 'b':
            e.preventDefault()
            applyFormat('bold')
            break
          case 'i':
            e.preventDefault()
            applyFormat('italic')
            break
          case 'k':
            e.preventDefault()
            applyFormat('link')
            break
          case '`':
            e.preventDefault()
            applyFormat('code')
            break
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [viewMode, applyFormat, isSecondary])

  // Annotation aus dem Lesen-Modus: Zitat + Zitation an die co-lokierte Sammeldatei
  // anhängen und die Stelle sitzungsweise einfärben. Quelle bleibt unverändert (Overlay).
  const annotateSelection = useCallback(async (quote: string, range: Range, colorDef: AnnoColorDef) => {
    if (!selectedNote || !vaultPath) return
    const root = editablePreviewRef.current
    const content = viewRef.current?.state.doc.toString() ?? previewContent
    const page = root ? computePageFromRange(root, range) : null
    const loc = findQuoteLocation(content, quote)
    const now = new Date()
    const id = makeAnnotationId(now)
    const sourceNoteName = noteBaseName(selectedNote.path)
    const anchor = {
      id,
      color: colorDef.key,
      page,
      quote,
      prefix: loc?.prefix ?? '',
      suffix: loc?.suffix ?? '',
      occ: loc?.occ ?? 1
    }
    const block = buildAnnotationBlock({ quote, color: colorDef, page, sourceNoteName, anchor, now })
    const header = buildAnnotationFileHeader({
      sourceNoteName,
      sourcePdf: getFrontmatterField(content, 'source'),
      now
    })
    const relPath = annotationRelPathFor(selectedNote.path)
    try {
      await window.electronAPI.appendAnnotation(vaultPath, relPath, block, header)
      applyAnnotationHighlight(range, colorDef.className, id)
    } catch (err) {
      console.error('[Annotation] Append fehlgeschlagen:', err)
    }
  }, [selectedNote, vaultPath, previewContent])

  // Preview-Kontextmenü: Per DOM erzeugen um React-Rerender zu vermeiden (bewahrt Selektion)
  const handlePreviewContextMenu = useCallback((e: React.MouseEvent) => {
    const selection = window.getSelection()
    const selectedText = selection?.toString() || ''
    if (!selectedText) return

    e.preventDefault()

    // Range jetzt klonen — Klicks im Menü würden die Live-Selektion sonst verlieren.
    const annoRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null

    // Vorheriges Menü entfernen
    document.getElementById('preview-copy-menu')?.remove()

    const menu = document.createElement('div')
    menu.id = 'preview-copy-menu'
    menu.className = 'format-menu'
    menu.style.position = 'fixed'
    menu.style.left = `${e.clientX}px`
    menu.style.top = `${e.clientY}px`
    menu.style.zIndex = '10000'
    menu.onmousedown = (ev) => ev.preventDefault()

    const copyBtn = document.createElement('button')
    copyBtn.className = 'format-menu-item'
    copyBtn.innerHTML = '<span class="format-menu-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></span><span class="format-menu-label">' + t('format.copy') + '</span><span class="format-menu-shortcut">Cmd+C</span>'
    copyBtn.onclick = async () => {
      // Wie ⌘C kopieren: der Browser legt neben dem Text auch das HTML ab. Nur Text
      // (selection.toString) verlor die Adressen beschrifteter Links — beim Einfügen
      // in die Mail kam „Merkur“ ohne Ziel an (real, 12.11.2026).
      let copied = false
      try {
        const live = window.getSelection()
        if (annoRange && live && live.toString() !== selectedText) {
          live.removeAllRanges()
          live.addRange(annoRange)
        }
        copied = document.execCommand('copy')
      } catch { copied = false }
      if (!copied) await writeClipboardText(selectedText)
      menu.remove()
    }
    menu.appendChild(copyBtn)

    // Annotieren ▸ Farben (Zotero-artig): hängt das Zitat + Zitation an die
    // co-lokierte „… - Annotationen.md" an und färbt die Stelle sitzungsweise ein.
    if (selectedNote && vaultPath && annoRange) {
      const divider = document.createElement('div')
      divider.className = 'format-menu-divider'
      menu.appendChild(divider)

      const annoRow = document.createElement('div')
      annoRow.className = 'format-menu-item anno-menu-row'
      const label = document.createElement('span')
      label.className = 'format-menu-label'
      label.textContent = t('anno.annotate')
      annoRow.appendChild(label)

      const swatches = document.createElement('span')
      swatches.className = 'anno-swatches'
      ANNO_COLORS.forEach((colorDef: AnnoColorDef) => {
        const btn = document.createElement('button')
        btn.className = `anno-swatch ${colorDef.className}`
        btn.title = t(colorDef.labelKey)
        btn.onclick = async () => {
          menu.remove()
          await annotateSelection(selectedText, annoRange, colorDef)
        }
        swatches.appendChild(btn)
      })
      annoRow.appendChild(swatches)
      menu.appendChild(annoRow)
    }

    // In editor-container einfügen für korrekte CSS-Variablen
    const container = (e.target as HTMLElement).closest('.editor-container') || document.body
    container.appendChild(menu)
    const rect = menu.getBoundingClientRect()
    if (rect.right > window.innerWidth) menu.style.left = `${window.innerWidth - rect.width - 8}px`
    if (rect.bottom > window.innerHeight) menu.style.top = `${window.innerHeight - rect.height - 8}px`

    // Klick außerhalb schließt Menü
    const handleOutside = (ev: MouseEvent) => {
      if (!menu.contains(ev.target as Node)) {
        menu.remove()
        document.removeEventListener('mousedown', handleOutside)
      }
    }
    setTimeout(() => document.addEventListener('mousedown', handleOutside), 0)
  }, [t, selectedNote, vaultPath, annotateSelection])

  const handleEditorContextMenu = useCallback((e: React.MouseEvent) => {
    if (viewMode === 'preview' || !viewRef.current) return

    e.preventDefault()

    const view = viewRef.current
    const { from, to } = view.state.selection.main
    const selectedText = view.state.doc.sliceString(from, to)

    // Alt+Rechtsklick mit Text selektiert und Ollama verfügbar: direkt AI-Menü
    if (e.altKey && selectedText.length > 0 && aiUsable) {
      setAiMenu({
        x: e.clientX,
        y: e.clientY,
        selectedText,
        selectionStart: from,
        selectionEnd: to
      })
      setFormatMenu(null)
      return
    }

    // Normaler Rechtsklick: Format-Menü (mit optionalem KI-Eintrag, wenn Text selektiert + Ollama aktiv)
    const aiInfo = selectedText.length > 0 && aiUsable
      ? { selectedText, selectionStart: from, selectionEnd: to }
      : undefined
    setFormatMenu({ x: e.clientX, y: e.clientY, ai: aiInfo })
    setAiMenu(null)
  }, [viewMode, ollama.enabled, ollama.selectedModel, aiUsable])

  // Tastenkombinationen: Cmd+Shift+F = Format-Menü, Cmd+Shift+A = KI-Leiste, Cmd+Shift+I = Bild
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || !e.shiftKey) return
      // Mit gedrücktem Shift ist e.key der GROSSBUCHSTABE ('A') — ein Vergleich
      // gegen 'a' matcht nie. Deshalb normalisieren, sonst sind alle drei Shortcuts tot.
      const key = e.key.toLowerCase()

      // Der Listener hängt am window, damit der Shortcut auch im Lesen-Modus greift (dort
      // hat CodeMirror keinen Fokus). Preis: er sieht auch Tastendrücke aus fremden Panels.
      // Deshalb Tipp-Ziele AUSSERHALB dieser Editor-Instanz ignorieren (Inbox-Compose,
      // Notes-Chat, Suchfeld, zweiter Editor im Split-View) — sonst öffnet ⌘⇧A die KI-Leiste
      // hinter dem Panel, in dem gerade getippt wird.
      const target = e.target instanceof HTMLElement ? e.target : null
      const typingElsewhere = Boolean(
        target?.closest('input, textarea, [contenteditable="true"]') &&
        !containerRef.current?.contains(target)
      )
      if (typingElsewhere) return

      // Cmd+Shift+A öffnet die Macher-Leiste unten (Auswahl = Scope, sonst ganze Notiz) —
      // in ALLEN Modi, auch im Lesen-Modus (dem Default, in dem die Leiste den Shortcut anzeigt).
      if (key === 'a') {
        // Ohne verfügbare KI gibt es nichts zu öffnen — dann das Kürzel NICHT schlucken,
        // sonst verschwindet es wirkungslos (z.B. Select-all in einem fremden Kontext).
        if (!aiUsable) return
        e.preventDefault()
        setAiBarOpen(true)
        setFormatMenu(null)
        setAiMenu(null)
        return
      }

      if (viewMode === 'preview' || !viewRef.current) return
      const view = viewRef.current
      const { from } = view.state.selection.main
      const coords = view.coordsAtPos(from)

      // Cmd+Shift+F für Format-Menü
      if (key === 'f') {
        e.preventDefault()
        if (coords) {
          setFormatMenu({ x: coords.left, y: coords.top })
          setAiMenu(null)
        }
      }

      // Cmd+Shift+I für KI-Bildgenerierung
      if (key === 'i') {
        if (!ollama.enabled) return
        e.preventDefault()
        setShowAIImageDialog(true)
        setFormatMenu(null)
        setAiMenu(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [viewMode, ollama.enabled, ollama.selectedModel, aiUsable])

  // Refresh editor when switching to edit or live-preview mode
  useEffect(() => {
    if ((viewMode === 'edit' || viewMode === 'live-preview') && viewRef.current) {
      // Force CodeMirror to recalculate its layout
      requestAnimationFrame(() => {
        viewRef.current?.requestMeasure()
      })
    }
  }, [viewMode])

  // PDF Export
  const handleExportDocx = useCallback(async () => {
    if (!selectedNote) return
    const baseName = (selectedNote.path.split('/').pop() || 'notiz').replace(/\.md$/, '')
    // selectedNote.content can still be an empty cache placeholder until the
    // editor lazy-loads it — read fresh from disk so the export is never blank.
    let content = selectedNote.content
    if (vaultPath) {
      try {
        const fileContent = await window.electronAPI.readFile(`${vaultPath}/${selectedNote.path}`)
        if (fileContent) content = fileContent
      } catch {
        // keep whatever the store has
      }
    }
    const res = await window.electronAPI.officeExportDocx(content, baseName)
    if (res.success) {
      console.log('DOCX exportiert nach:', res.filePath)
    } else if (!res.canceled) {
      console.error('DOCX Export fehlgeschlagen:', res.error)
    }
    return res.success === true
  }, [selectedNote, vaultPath])

  /**
   * Vertont die Notiz und speichert sie als MP3.
   *
   * Bewusst immer der ganze Notiztext (`previewContent`), nie eine Auswahl: im
   * Lesen-Modus liefert eine Auswahl gerenderten DOM-Text ohne Markdown-Struktur —
   * eine Tabelle hätte dort keine `|` mehr und würde trotz Filter mitgesprochen.
   * Ein Podcast muss reproduzierbar sein.
   *
   * Der voiceStore bleibt unangetastet: Ein Export während laufender Wiedergabe darf
   * den Sprech-Status nicht überschreiben, sonst springt der Stop-Knopf auf „Play"
   * zurück, während noch Ton läuft. Fehler gehen trotzdem in den Voice-Toast, weil es
   * die einzige sichtbare Fehlerstelle für Sprachsachen ist.
   */
  const handleExportMp3 = useCallback(async () => {
    if (!selectedNote || isExportingMp3) return false
    const fileName = selectedNote.path.split('/').pop() || 'notiz.md'

    let content = previewContent
    if (vaultPath) {
      try {
        const fresh = await window.electronAPI.readFile(`${vaultPath}/${selectedNote.path}`)
        if (fresh) content = fresh
      } catch {
        // Was im Editor steht, ist gut genug
      }
    }

    const spoken = markdownToSpeakable(content)
    if (!spoken.trim()) {
      useVoiceStore.getState().setError(t('editor.exportMp3Empty'))
      return false
    }

    setIsExportingMp3(true)
    try {
      const res = await window.electronAPI.elevenlabsExportMp3({
        text: spoken,
        defaultFileName: fileName,
        voiceId: speech.elevenlabsVoiceId,
        modelId: speech.elevenlabsModel || 'eleven_multilingual_v2',
        stability: speech.elevenlabsStability,
        similarity: speech.elevenlabsSimilarity
      })
      if (res.success) {
        console.log('MP3 exportiert nach:', res.path)
        return true
      }
      if (!res.canceled && res.error) useVoiceStore.getState().setError(res.error)
      return false
    } finally {
      setIsExportingMp3(false)
    }
  }, [selectedNote, isExportingMp3, previewContent, vaultPath, speech, t])

  const handleExportPDF = useCallback(async (pdfStyle: 'standard' | 'remarkable-book' = 'standard') => {
    if (!selectedNote) return

    const fileName = selectedNote.path.split('/').pop() || 'notiz.md'

    // Erstelle vollständigen HTML-Inhalt mit Titel
    let htmlContent = ''
    if (frontmatterTitle) {
      htmlContent += `<h1>${frontmatterTitle}</h1>`
    }
    htmlContent += renderedMarkdown

    // KI-Provenienz mitgeben: `htmlContent` ist der gerenderte Body, das
    // Frontmatter mit `ki-modell` ist darin nicht mehr enthalten. Ohne diesen
    // Durchreicher verließe eine KI-geschriebene Notiz die App ungekennzeichnet.
    const provenance = getAiProvenance(previewContent)

    const result = await window.electronAPI.exportPDF(
      fileName,
      htmlContent,
      frontmatterTitle || selectedNote.title,
      vaultPath || undefined,
      selectedNote.path || undefined,
      pdfStyle,
      provenance?.model
    )

    if (result.success) {
      console.log('PDF exportiert nach:', result.path)
    } else if (result.error !== 'Abgebrochen') {
      console.error('PDF Export fehlgeschlagen:', result.error)
    }
    return result.success === true
  }, [selectedNote, frontmatterTitle, renderedMarkdown, vaultPath, previewContent])

  // Kopfzeilen-Dropdowns: Klick außerhalb schließt beide Menüs.
  useEffect(() => {
    if (!showExportMenu && !showLtMenu) return
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node
      if (exportMenuRef.current?.contains(target) || ltMenuRef.current?.contains(target)) return
      setShowExportMenu(false)
      setShowLtMenu(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [showExportMenu, showLtMenu])

  // Export-Menü: eine Aktion ausführen und bei Erfolg als „Zuletzt" merken.
  // WordPress öffnet nur das Modal — gemerkt wird dort nichts (Modal kann abbrechen).
  const runExport = useCallback(async (kind: EditorExportKind) => {
    setShowExportMenu(false)
    if (kind === 'wordpress') {
      setShowPublishWpModal(true)
      return
    }
    let ok = false
    if (kind === 'pdf') ok = (await handleExportPDF('standard')) === true
    else if (kind === 'remarkable') ok = (await handleExportPDF('remarkable-book')) === true
    else if (kind === 'docx') ok = (await handleExportDocx()) === true
    else if (kind === 'mp3') ok = (await handleExportMp3()) === true
    if (ok) setEditorLastExport({ kind, at: Date.now() })
  }, [handleExportPDF, handleExportDocx, handleExportMp3, setEditorLastExport])

  if (!selectedNote) {
    return (
      <div className="editor-empty">
        <p>{t('editor.placeholder.select')}</p>
        <p className="hint">{t('editor.placeholder.create')}</p>
      </div>
    )
  }
  const selectedNoteKind = getNoteKind(selectedNote)
  const selectedNoteIsBrain = isBrainNote(selectedNote)
  const rawHeaderTitle = selectedNoteIsBrain
    ? brainNoteLabel(selectedNote)
    : selectedNoteKind ? stripNoteKindMarker(selectedNote.title) : selectedNote.title
  // „Ruhige Kopfzeile": Zettel-Zeitstempel aus dem Titel in einen stillen Mono-Chip auslagern.
  const { zettelId, displayTitle: selectedNoteDisplayTitle } = selectedNoteIsBrain
    ? { zettelId: null, displayTitle: rawHeaderTitle }
    : splitZettelTitle(rawHeaderTitle)
  // Breadcrumb: unmittelbarer Elternordner der Notiz (Vault-Root → kein Breadcrumb).
  const parentFolder = selectedNote.path.includes('/')
    ? selectedNote.path.split('/').slice(-2, -1)[0]
    : null
  const wordpressAvailable = Boolean(editorHeaderActions.wordpress && wordpress.enabled && wordpress.baseUrl)
  // MP3 nur mit ElevenLabs: die Systemstimme liefert keinen Datenstrom, aus dem eine
  // Datei werden könnte. Und wer bewusst die lokale Stimme gewählt hat, darf aus dem
  // Export-Menü keinen Cloud-Aufruf auslösen.
  const mp3Available = Boolean(
    editorHeaderActions.mp3 && speechEnabled && speech.ttsEngine === 'elevenlabs' && speech.elevenlabsVoiceId
  )
  const exportAvailable = editorHeaderActions.pdf || editorHeaderActions.docx || editorHeaderActions.remarkable || wordpressAvailable || mp3Available
  // „Titel im Dokument" (Design 1c): Titel + Eigenschaften-Zeile wandern aus der
  // Kopfzeile in den Dokumentbereich. Frontmatter-title hat Vorrang vor dem Dateinamen.
  const docHeaderTitle = bodyStartsWithH1 ? null : (frontmatterTitle || selectedNoteDisplayTitle)
  const docCreatedDate = deriveCreatedDate(previewContent, zettelId, selectedNote.createdAt)
  const docCreatedLabel = docCreatedDate ? formatCreatedDate(docCreatedDate, language) : null
  const docProvenance = getAiProvenance(previewContent)
  const exportKindLabels: Record<EditorExportKind, string> = {
    pdf: t('editor.exportMenu.pdf'),
    docx: t('editor.exportMenu.docx'),
    remarkable: t('editor.exportMenu.remarkable'),
    wordpress: t('editor.exportMenu.wordpress'),
    mp3: t('editor.exportMenu.mp3')
  }

  return (
    <div className="editor-container" ref={containerRef}>
      <div className="editor-header">
        {!isSecondary && (
          <div className="editor-nav-buttons">
            <button
              className="nav-btn"
              onClick={navigateBack}
              disabled={!canNavigateBack()}
              title={t('editor.back')}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6"/>
              </svg>
            </button>
            <button
              className="nav-btn"
              onClick={navigateForward}
              disabled={!canNavigateForward()}
              title={t('editor.forward')}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
          </div>
        )}
        {/* Ruhige Kopfzeile (1c): nur noch gedämpfter Breadcrumb — Titel, Zettel-ID
            und Autorschaft leben jetzt im Dokument-Kopf (NoteDocumentHeader). */}
        <div className="editor-title-group editor-title-group-quiet">
          <span className="editor-breadcrumb" title={selectedNote.path}>
            {selectedNoteIsBrain && <BrainIcon size={13} title={t('brain.noteLabel')} />}
            {parentFolder && <>{parentFolder} / </>}
            <span className="editor-breadcrumb-title">{selectedNoteDisplayTitle}</span>
          </span>
        </div>
        <div className="editor-header-right">
          {isSaving && <span className="saving-indicator">{t('editor.saving')}</span>}
          {isSecondary && (
            <button
              className="close-secondary-btn"
              onClick={() => selectSecondaryNote(null)}
              title={t('editor.closeSecondaryPanel')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          )}
          {/* LanguageTool: EIN Icon mit Fehler-Badge, Aktionen (Prüfen/Korrigieren) im Menü */}
          {editorHeaderActions.languageTool && languageTool.enabled && (
            <div className="header-menu-wrap" ref={ltMenuRef}>
              <button
                className={`lt-icon-btn ${(ltIsChecking || ltAutoCorrecting) ? 'checking' : ''} ${showLtMenu ? 'open' : ''}`}
                onClick={() => { setShowLtMenu(v => !v); setShowExportMenu(false) }}
                title={ltErrorMessage || (ltStatus === 'ok'
                  ? (ltMatches.length > 0
                    ? t('languagetool.errorsFound', { count: ltMatches.length })
                    : t('languagetool.noErrors'))
                  : t('languagetool.check'))}
              >
                {(ltIsChecking || ltAutoCorrecting) ? (
                  <svg width="15" height="15" viewBox="0 0 16 16" className="lt-spinner">
                    <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="20 10" />
                  </svg>
                ) : (
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                    <path d="M13.5 4.5L6 12L2.5 8.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                )}
                {ltStatus === 'error' && (
                  <span className="lt-error-badge">!</span>
                )}
                {ltStatus !== 'error' && ltMatches.length > 0 && (
                  <span className="lt-error-badge">{ltMatches.length}</span>
                )}
              </button>
              {showLtMenu && (
                <div className="header-menu">
                  <button
                    className="header-menu-item"
                    disabled={ltIsChecking || viewMode === 'preview'}
                    onClick={() => { setShowLtMenu(false); checkLanguageTool() }}
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                      <path d="M13.5 4.5L6 12L2.5 8.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    {ltIsChecking ? t('languagetool.checking') : t('languagetool.check')}
                    {ltStatus === 'ok' && (
                      <span className="header-menu-meta">
                        {ltMatches.length > 0
                          ? t('languagetool.errorsFound', { count: ltMatches.length })
                          : t('languagetool.noErrors')}
                      </span>
                    )}
                  </button>
                  <button
                    className="header-menu-item"
                    disabled={ltAutoCorrecting}
                    onClick={() => { setShowLtMenu(false); autoCorrectLanguageTool() }}
                    title={t('languagetool.autoCorrectHint')}
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                      <path d="M1.5 8.5L4.5 11.5L9 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M8.5 10.5L10 12L14.5 6.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    {ltAutoCorrecting
                      ? t('languagetool.autoCorrecting')
                      : ltCorrectedCount > 0
                        ? t('languagetool.corrected', { count: ltCorrectedCount })
                        : t('languagetool.autoCorrect')}
                  </button>
                </div>
              )}
            </div>
          )}
          {viewMode !== 'preview' && (
            <button
              className={`formatting-toolbar-toggle ${showFormattingToolbar ? 'active' : ''}`}
              onClick={() => setShowFormattingToolbar(!showFormattingToolbar)}
              title={showFormattingToolbar ? t('toolbar.hide') : t('toolbar.show')}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 6h16"/>
                <path d="M4 12h10"/>
                <path d="M4 18h6"/>
              </svg>
            </button>
          )}
          {/* Export: EIN Button mit Menü statt PDF/reMarkable/DOCX/WP-Einzelbuttons */}
          {exportAvailable && (
            <div className="header-menu-wrap" ref={exportMenuRef}>
              <button
                className={`export-btn export-menu-btn ${showExportMenu ? 'open' : ''}`}
                onClick={() => { setShowExportMenu(v => !v); setShowLtMenu(false) }}
                title={t('editor.exportAs')}
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                  <path d="M14 10V13C14 13.5523 13.5523 14 13 14H3C2.44772 14 2 13.5523 2 13V10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M8 2V10M8 10L5 7M8 10L11 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                {t('editor.export')}
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9"/>
                </svg>
              </button>
              {showExportMenu && (
                <div className="header-menu">
                  <div className="header-menu-label">{t('editor.exportAs')}</div>
                  {editorHeaderActions.pdf && (
                    <button className="header-menu-item" onClick={() => runExport('pdf')} title={t('editor.exportPdf')}>
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                        <path d="M14 10V13C14 13.5523 13.5523 14 13 14H3C2.44772 14 2 13.5523 2 13V10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M8 2V10M8 10L5 7M8 10L11 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                      {t('editor.exportMenu.pdf')}
                    </button>
                  )}
                  {editorHeaderActions.docx && (
                    <button className="header-menu-item" onClick={() => runExport('docx')} title={t('editor.exportDocx')}>
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                        <path d="M14 10V13C14 13.5523 13.5523 14 13 14H3C2.44772 14 2 13.5523 2 13V10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M8 2V10M8 10L5 7M8 10L11 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                      {t('editor.exportMenu.docx')}
                    </button>
                  )}
                  {editorHeaderActions.remarkable && (
                    <button className="header-menu-item" onClick={() => runExport('remarkable')} title={t('editor.exportPdfRemarkable')}>
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                        <rect x="3" y="2" width="10" height="12" rx="1" stroke="currentColor" strokeWidth="1.5"/>
                        <path d="M6 5.5h4M6 8h4M6 10.5h2.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
                      </svg>
                      {t('editor.exportMenu.remarkable')}
                    </button>
                  )}
                  {mp3Available && (
                    <button
                      className="header-menu-item"
                      onClick={() => runExport('mp3')}
                      disabled={isExportingMp3}
                      title={t('editor.exportMp3')}
                    >
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                        <path d="M6 11V3.5l6-1V10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        <circle cx="4.5" cy="11.5" r="1.8" stroke="currentColor" strokeWidth="1.5"/>
                        <circle cx="10.5" cy="10" r="1.8" stroke="currentColor" strokeWidth="1.5"/>
                      </svg>
                      {isExportingMp3 ? t('editor.exportMp3Running') : t('editor.exportMenu.mp3')}
                    </button>
                  )}
                  {wordpressAvailable && (
                    <button className="header-menu-item" onClick={() => runExport('wordpress')} title={t('editor.publishWp')}>
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5"/>
                        <path d="M2.5 8h11M8 2.5c1.8 2 2.8 3.8 2.8 5.5S9.8 11.5 8 13.5M8 2.5C6.2 4.5 5.2 6.3 5.2 8S6.2 11.5 8 13.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
                      </svg>
                      {t('editor.exportMenu.wordpress')}
                    </button>
                  )}
                  {editorLastExport && (
                    <div className="header-menu-footer">
                      {t('editor.exportMenu.last', {
                        label: exportKindLabels[editorLastExport.kind] ?? editorLastExport.kind,
                        time: formatExportTime(editorLastExport.at, language)
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          {/* Kontextspalte ein-/ausblenden */}
          {!isSecondary && (
            <button
              className={`context-toggle-btn ${editorShowContextPanel ? 'active' : ''}`}
              onClick={() => setEditorShowContextPanel(!editorShowContextPanel)}
              title={editorShowContextPanel ? t('editor.contextPanel.hide') : t('editor.contextPanel.show')}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2"/>
                <line x1="15" y1="3" x2="15" y2="21"/>
              </svg>
            </button>
          )}
          <div className="view-mode-toggle">
            {showRawEditor && (
              <button
                className={`toggle-btn ${viewMode === 'edit' ? 'active' : ''}`}
                onClick={() => handleSetViewMode('edit')}
                title={t('editor.modeMarkdown')}
              >
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                  <path d="M11.5 2.5L13.5 4.5L5 13H3V11L11.5 2.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            )}
            <button
              className={`toggle-btn ${viewMode === 'live-preview' ? 'active' : ''}`}
              onClick={() => handleSetViewMode('live-preview')}
              title={t('editor.modeWrite')}
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                <path d="M8 3C4.5 3 1.5 8 1.5 8C1.5 8 4.5 13 8 13C11.5 13 14.5 8 14.5 8C14.5 8 11.5 3 8 3Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M11.5 2.5L13.5 4.5L10 8L8.5 6.5L11.5 2.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            <button
              className={`toggle-btn ${viewMode === 'preview' ? 'active' : ''}`}
              onClick={() => handleSetViewMode('preview')}
              title={t('editor.modeRead')}
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                <path d="M8 3C4.5 3 1.5 8 1.5 8C1.5 8 4.5 13 8 13C11.5 13 14.5 8 14.5 8C14.5 8 11.5 3 8 3Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                <circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="1.5"/>
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Einmaliger Hinweis für den Default-Lesemodus: Notizen öffnen read-only,
          ohne diesen Hinweis wirkt das Dokument „eingefroren", bis man Cmd+E kennt. */}
      {viewMode === 'preview' && !readingModeHintDismissed && (
        <div className="reading-mode-hint">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M8 7.5V11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            <circle cx="8" cy="5.2" r="0.9" fill="currentColor"/>
          </svg>
          <span className="reading-mode-hint-text">{t('editor.readingModeHint')}</span>
          <button
            className="reading-mode-hint-switch"
            onClick={() => handleSetViewMode('live-preview')}
          >
            {t('editor.readingModeHint.switch')}
          </button>
          <button
            className="reading-mode-hint-dismiss"
            onClick={() => setReadingModeHintDismissed(true)}
          >
            {t('editor.readingModeHint.dismiss')}
          </button>
        </div>
      )}

      {/* Properties Panel for editing frontmatter */}
      {viewMode !== 'preview' && (
        <PropertiesPanel
          content={viewRef.current?.state.doc.toString() || selectedNote?.content || ''}
          onContentChange={handlePropertiesChange}
          collapsed={propertiesCollapsed}
          onToggleCollapsed={() => setPropertiesCollapsed(!propertiesCollapsed)}
        />
      )}

      {/* Formatting Toolbar */}
      {showFormattingToolbar && viewMode !== 'preview' && (
        <FormattingToolbar
          onFormat={applyFormat}
          viewRef={viewRef}
        />
      )}

      {/* Schreiben-Modus: nur der Dokument-Titel (Eigenschaften zeigt das PropertiesPanel) */}
      {viewMode === 'live-preview' && (
        <NoteDocumentHeader
          compact
          title={docHeaderTitle}
          kind={null}
          createdLabel={null}
          zettelId={null}
          aiProvenance={null}
        />
      )}
      <div className="editor-main">
      <div
        className={`editor-content ${viewMode !== 'preview' ? 'visible' : 'hidden'} ${viewMode === 'live-preview' ? 'live-preview-mode' : ''}`}
        ref={editorRef}
        onContextMenu={handleEditorContextMenu}
      />
      <div
        className={`editor-preview ${viewMode === 'preview' ? 'visible' : 'hidden'}${outlineStyle !== 'default' ? ` outline-${outlineStyle}` : ''}`}
        onClick={handlePreviewClick}
        onContextMenu={handlePreviewContextMenu}
        ref={previewRef}
      >
        {findOpen && viewMode === 'preview' && (
          <div className="note-find-bar" onMouseDown={(e) => e.stopPropagation()}>
            <input
              ref={findInputRef}
              type="text"
              value={findQuery}
              placeholder={t('editor.findPlaceholder')}
              onChange={(e) => { setFindQuery(e.target.value); setFindIndex(0) }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') { e.preventDefault(); closeFind() }
                if (e.key === 'Enter') { e.preventDefault(); findStep(e.shiftKey ? -1 : 1) }
              }}
            />
            <span className="note-find-count">
              {findQuery.trim().length < 2 ? '' : findCount === 0 ? t('editor.findNone') : `${findIndex + 1}/${findCount}`}
            </span>
            <button onClick={() => findStep(-1)} disabled={findCount === 0} title={t('editor.findPrev')} aria-label={t('editor.findPrev')}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
            </button>
            <button onClick={() => findStep(1)} disabled={findCount === 0} title={t('editor.findNext')} aria-label={t('editor.findNext')}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
            <button onClick={closeFind} title={t('editor.findClose')} aria-label={t('editor.findClose')}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        )}
        {previewToolbar && viewMode === 'preview' && (
          <div
            className="preview-edit-toolbar"
            style={{ left: previewToolbar.x, top: previewToolbar.y }}
            onMouseDown={e => e.preventDefault()}
          >
            {previewLinkInput !== null ? (
              <>
                <input
                  type={previewLinkInput.kind === 'url' ? 'url' : 'text'}
                  className="preview-edit-toolbar-input"
                  placeholder={previewLinkInput.kind === 'url' ? 'https://...' : t('editor.noteName')}
                  autoFocus
                  value={previewLinkInput.value}
                  onChange={e => setPreviewLinkInput({ kind: previewLinkInput.kind, value: e.target.value })}
                  onKeyDown={e => {
                    // Wikilink-Modus: Pfeiltasten navigieren durch die Vorschläge,
                    // Enter wählt das aktuelle Item (oder fügt den freien Text ein, wenn keine Items).
                    if (previewLinkInput.kind === 'wiki' && previewWikilinkSuggestions.length > 0) {
                      if (e.key === 'ArrowDown') {
                        e.preventDefault()
                        setPreviewWikilinkIndex(i => stepSelectableIndex(previewWikilinkSuggestions, i, 1))
                        return
                      }
                      if (e.key === 'ArrowUp') {
                        e.preventDefault()
                        setPreviewWikilinkIndex(i => stepSelectableIndex(previewWikilinkSuggestions, i, -1))
                        return
                      }
                    }
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      if (previewLinkInput.kind === 'wiki' && previewWikilinkSuggestions[previewWikilinkIndex]) {
                        const item = previewWikilinkSuggestions[previewWikilinkIndex]
                        if (item.disabled) return
                        confirmPreviewLink(item.value, item.isCreate)
                      } else {
                        confirmPreviewLink()
                      }
                    } else if (e.key === 'Escape') {
                      e.preventDefault()
                      cancelPreviewLink()
                    }
                  }}
                />
                <button onClick={() => confirmPreviewLink()} title={previewLinkInput.kind === 'url' ? t('editor.insertLink') : t('editor.insertWikilink')}>✓</button>
                <button onClick={cancelPreviewLink} title={t('editor.cancel')}>✕</button>
                {previewLinkInput.kind === 'wiki' && previewWikilinkSuggestions.length > 0 && (
                  <div className="preview-wikilink-suggestions wikilink-autocomplete">
                    <div className="wikilink-autocomplete-list">
                      {previewWikilinkSuggestions.map((item, idx) => (
                        <div
                          key={item.id}
                          className={`wikilink-autocomplete-item ${idx === previewWikilinkIndex ? 'selected' : ''} ${item.isCreate ? 'create-new' : ''} ${item.disabled ? 'disabled' : ''}`}
                          aria-disabled={item.disabled || undefined}
                          onMouseDown={e => {
                            // mousedown statt click — sonst stiehlt der Klick den Fokus,
                            // und der Input-onBlur cancelt vor dem Confirm.
                            e.preventDefault()
                            if (item.disabled) return
                            confirmPreviewLink(item.value, item.isCreate)
                          }}
                          onMouseEnter={() => { if (!item.disabled) setPreviewWikilinkIndex(idx) }}
                        >
                          <span className={`wikilink-autocomplete-icon ${item.isCreate ? 'create-new' : ''}`}>
                            <FileKindIcon kind={item.kind} />
                          </span>
                          <span className="wikilink-autocomplete-label">{item.label}</span>
                          {item.sublabel && (
                            <span className={`wikilink-autocomplete-sublabel ${item.isCreate ? 'create-new' : ''}`}>{item.sublabel}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <button onClick={() => applyPreviewCommand('bold')} title={t('editor.bold')}>B</button>
                <button onClick={() => applyPreviewCommand('italic')} title={t('editor.italic')}><em>I</em></button>
                <button onClick={() => applyPreviewCommand('formatBlock', 'h1')} title={t('editor.heading1')}>H1</button>
                <button onClick={() => applyPreviewCommand('formatBlock', 'h2')} title={t('editor.heading2')}>H2</button>
                <button onClick={() => applyPreviewCommand('insertUnorderedList')} title={t('editor.bulletList')}>•</button>
                <button onClick={() => applyPreviewCommand('insertOrderedList')} title={t('editor.numberedList')}>1.</button>
                <button onClick={() => openPreviewLinkInput('url')} title={t('editor.externalLink')}>🔗</button>
                <button onClick={() => openPreviewLinkInput('wiki')} title={t('editor.wikilink')}>[[ ]]</button>
              </>
            )}
          </div>
        )}
        {speechEnabled && viewMode === 'preview' && (
          <div className="voice-preview-controls">
            <button
              className={`voice-preview-btn${isPreviewSpeaking ? ' active' : ''}`}
              onMouseDown={e => e.preventDefault() /* Selection im Preview erhalten */}
              onClick={() => {
                if (isPreviewSpeaking) {
                  stopSpeaking()
                  return
                }
                const sel = window.getSelection()
                let text = ''
                if (sel && previewRef.current && sel.rangeCount > 0) {
                  // Selection nur verwenden, wenn sie innerhalb der Preview liegt.
                  const range = sel.getRangeAt(0)
                  if (previewRef.current.contains(range.commonAncestorContainer)) {
                    text = sel.toString().trim()
                  }
                }
                if (!text) text = previewContent
                if (text) speak(text, { contextId: 'preview' })
              }}
              title={isPreviewSpeaking ? t('voice.stop') : t('voice.speak')}
              aria-label={isPreviewSpeaking ? t('voice.stop') : t('voice.speak')}
            >
              {isPreviewSpeaking ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="6" y="6" width="12" height="12" rx="1"/>
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>
                </svg>
              )}
            </button>
          </div>
        )}
        <NoteDocumentHeader
          title={docHeaderTitle}
          kind={selectedNoteIsBrain ? null : selectedNoteKind}
          createdLabel={docCreatedLabel}
          zettelId={zettelId}
          aiProvenance={docProvenance}
        />
        <div
          ref={editablePreviewRef}
          className="editor-preview-editable"
          contentEditable={viewMode === 'preview'}
          suppressContentEditableWarning
          spellCheck
          onFocus={() => {
            rememberPreviewSelection()
            updatePreviewToolbarPosition()
          }}
          onInput={scheduleEditablePreviewCommit}
          onKeyUp={() => {
            rememberPreviewSelection()
            updatePreviewToolbarPosition()
          }}
          onMouseUp={() => {
            rememberPreviewSelection()
            updatePreviewToolbarPosition()
          }}
          onBlur={(e) => {
            // Wenn der Fokus innerhalb der Toolbar landet (z.B. URL-Input), nicht committen
            // und Toolbar nicht ausblenden — der User ist mitten in einer Aktion.
            const next = e.relatedTarget as HTMLElement | null
            if (next && next.closest('.preview-edit-toolbar')) return

            if (previewEditTimeoutRef.current) {
              clearTimeout(previewEditTimeoutRef.current)
              previewEditTimeoutRef.current = null
            }
            commitEditablePreview(true)
            setPreviewToolbar(null)
          }}
        />
      </div>

      {/* Kontextspalte: Verknüpft / Ähnlich / Karteikarten an einem Ort */}
      {!isSecondary && editorShowContextPanel && (
        <ContextPanel note={selectedNote} />
      )}
      </div>

      {/* Editor Footer mit Statistiken */}
      {editorShowWordCount && (
        <div className="editor-footer">
          <span className="editor-stat" title={t('editor.words')}>
            {documentStats.words} {t('editor.words')}
          </span>
          <span className="editor-stat" title={t('editor.charactersTooltip')}>
            {documentStats.characters} {t('editor.characters')}
          </span>
          <span className="editor-stat" title={t('editor.readTime')}>
            ~{documentStats.readingTimeMinutes} {t('editor.readTimeMin')}
          </span>
          <span className="editor-footer-spacer" />
          {!isSecondary && (
            <button
              className="editor-footer-backlinks"
              onClick={() => setEditorShowContextPanel(!editorShowContextPanel)}
              title={editorShowContextPanel ? t('editor.contextPanel.hide') : t('editor.contextPanel.show')}
            >
              <span className="editor-footer-backlinks-arrow">←</span>
              {selectedNote.incomingLinks.length} {t('backlinks.title')}
            </button>
          )}
        </div>
      )}

      {/* Formatierungs-Kontextmenü */}
      {formatMenu && (
        <FormatMenu
          x={formatMenu.x}
          y={formatMenu.y}
          onFormat={applyFormat}
          onClose={() => setFormatMenu(null)}
          previewMode={viewMode === 'preview'}
          onOpenAI={formatMenu.ai ? () => {
            const ai = formatMenu.ai!
            setAiMenu({ x: formatMenu.x, y: formatMenu.y, selectedText: ai.selectedText, selectionStart: ai.selectionStart, selectionEnd: ai.selectionEnd })
          } : undefined}
        />
      )}

      {/* KI-Kontextmenü */}
      {aiMenu && (
        <AIContextMenu
          x={aiMenu.x}
          y={aiMenu.y}
          selectedText={aiMenu.selectedText}
          onClose={() => setAiMenu(null)}
          onResult={handleAIResult}
        />
      )}

      {/* KI-Bildgenerierung Dialog */}
      {showAIImageDialog && (
        <AIImageDialog
          onClose={() => setShowAIImageDialog(false)}
          onInsert={handleAIImageInsert}
        />
      )}

      {/* Publish to WordPress Modal */}
      {showPublishWpModal && selectedNote && vaultPath && (
        <PublishToWordPressModal
          note={selectedNote}
          vaultPath={vaultPath}
          fileTree={fileTree}
          onClose={() => setShowPublishWpModal(false)}
        />
      )}

      {/* Slash Command Menu */}
      {slashMenu?.isOpen && (
        <SlashCommandMenu
          view={viewRef.current}
          isOpen={slashMenu.isOpen}
          triggerPos={slashMenu.triggerPos}
          query={slashMenu.query}
          onClose={() => setSlashMenu(null)}
          onExecute={() => setSlashMenu(null)}
        />
      )}

      {editorHint && (
        <div className="editor-hint" role="status" onClick={() => setEditorHint(null)}>{editorHint}</div>
      )}

      {/* Wikilink Autocomplete */}
      {autocomplete?.isOpen && (
        <WikilinkAutocomplete
          view={viewRef.current}
          isOpen={autocomplete.isOpen}
          mode={autocomplete.mode}
          targetNote={autocomplete.targetNote}
          triggerPos={autocomplete.triggerPos}
          query={autocomplete.query}
          onClose={() => setAutocomplete(null)}
          onSelect={handleAutocompleteSelect}
        />
      )}

      {/* Wikilink Hover Preview */}
      {hoverPreview && (
        <div
          className={`wikilink-hover-preview ${hoverPreview.showAbove ? 'show-above' : ''}`}
          style={{
            position: 'fixed',
            left: hoverPreview.x,
            ...(hoverPreview.showAbove
              ? { bottom: window.innerHeight - hoverPreview.y }
              : { top: hoverPreview.y }),
            zIndex: 1000
          }}
          onMouseLeave={(e) => {
            // Check if moving back to a wikilink
            const relatedTarget = e.relatedTarget as HTMLElement | null
            if (relatedTarget && relatedTarget.classList.contains('wikilink')) {
              return // Don't hide, let the wikilink handler manage it
            }
            setHoverPreview(null)
            activeWikilinkRef.current = null
          }}
        >
          <div className="wikilink-hover-preview-header">
            <span className="wikilink-hover-preview-icon">📄</span>
            <span className="wikilink-hover-preview-title">{hoverPreview.title}</span>
          </div>
          <div
            className="wikilink-hover-preview-content"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(hoverPreview.html) }}
          />
        </div>
      )}

      {/* LanguageTool Error Popup */}
      {ltPopup && (
        <div
          className="lt-popup"
          style={{
            position: 'fixed',
            left: ltPopup.x,
            top: ltPopup.y,
            zIndex: 1001
          }}
        >
          <div className="lt-popup-header">
            <span className={`lt-popup-icon lt-${ltPopup.match.category}`}>
              {ltPopup.match.category === 'spelling' ? '📝' :
               ltPopup.match.category === 'grammar' ? '📖' :
               ltPopup.match.category === 'style' ? '✨' : '📌'}
            </span>
            <span className="lt-popup-message">{ltPopup.match.shortMessage || ltPopup.match.message}</span>
            <button
              className="lt-popup-close"
              onClick={() => setLtPopup(null)}
            >
              ✕
            </button>
          </div>
          {ltPopup.match.message !== ltPopup.match.shortMessage && (
            <div className="lt-popup-detail">{ltPopup.match.message}</div>
          )}
          {ltPopup.match.replacements && ltPopup.match.replacements.length > 0 && (
            <div className="lt-popup-suggestions">
              <div className="lt-popup-suggestions-label">{t('languagetool.suggestions')}:</div>
              <div className="lt-popup-suggestions-list">
                {ltPopup.match.replacements.slice(0, 5).map((r, i) => (
                  <button
                    key={i}
                    className="lt-suggestion-btn"
                    onClick={() => applyLtSuggestion(r.value, ltPopup.match.from, ltPopup.match.to)}
                  >
                    {r.value}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button
            className="lt-ignore-btn"
            onClick={() => {
              const text = viewRef.current?.state.doc.sliceString(ltPopup.match.from, ltPopup.match.to) || ''
              ignoreLtMatch(ltPopup.match.from, ltPopup.match.to, ltPopup.match.ruleId, text)
            }}
          >
            {t('languagetool.ignore')}
          </button>
        </div>
      )}
      {!isSecondary && (
        <AiActionBar
          scopeId={effectiveNoteId || undefined}
          open={aiBarOpen}
          onOpenChange={setAiBarOpen}
          phase={aiPhase}
          proposal={aiProposal}
          onGenerate={aiGenerate}
          onAccept={aiAcceptProposal}
          onDiscard={aiDiscardProposal}
          tagSuggestions={aiTagSuggestions}
          tagsLoading={aiTagsLoading}
          onSuggestTags={aiSuggestTags}
          onAcceptTag={aiAcceptTag}
          onDismissTag={aiDismissTag}
          model={activeAiCloudRoute ? activeAiCloudRoute.sentinel : (aiModel || ollama.selectedModel)}
          models={[...cloudPickerRoutes.map(r => ({ name: r.sentinel })), ...aiModels]}
          onModelChange={(name) => {
            const provider = cloudProviderForSentinel(name)
            if (provider) { setAiCloudProvider(provider) }
            else { setAiCloudProvider(null); setAiModel(name) }
          }}
          getModelLabel={(name) => cloudPickerRoutes.find(r => r.sentinel === name)?.label ?? name}
          attachments={agentAttachments}
          onAttachDialog={agentAttachFromDialog}
          onAttachFolderDialog={agentAttachFolderFromDialog}
          onAttachVaultFile={agentAttachVaultFile}
          onDetach={agentDetach}
          attachError={agentAttachError}
          targetFolder={agentTargetFolder}
          onTargetFolderChange={agentSetTargetFolder}
          agentRun={agentRunState}
          onAgentRun={agentRunStart}
          onAgentCancel={agentRunCancel}
          onAgentAccept={agentResultAccept}
          onAgentDiscard={agentResultDiscard}
          onAgentPreview={agentResultPreview}
          onAgentDismiss={agentRunDismiss}
          onRemember={agentRemember}
        />
      )}
    </div>
  )
}
