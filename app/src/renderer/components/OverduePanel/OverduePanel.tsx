import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useNotesStore } from '../../stores/notesStore'
import { useUIStore } from '../../stores/uiStore'
import { useEmailStore } from '../../stores/emailStore'
import { useVaultSettingsStore } from '../../stores/vaultSettingsStore'
import { useTranslation } from '../../utils/translations'
import { extractTasks, buildTaskLine, type ExtractedTask } from '../../utils/linkExtractor'
import { splitTaskSections } from '../../utils/taskBuckets'
import { trackContextEvent } from '../../utils/contextMemory'
import { TriageView, newTriageSession, type TriageMailInfo, type TriageSession } from './TriageView'
import { taskWording, ROUND_SIZE, emptyTriage, focusLeads, isFocused, needsDecision, parseTriage, putBack, triageKey, type TriageState } from '../../../shared/taskTriage'
import { NowList } from './NowList'
import { personName } from '../../../shared/personName'
import { buildNow } from '../../../shared/nowImportant'
import { buildMailLabels } from '../../../shared/emailLabel'
import { PanelHeader, PanelHeaderIconButton } from '../Shared/PanelHeader'
import { IconCheck, IconChevronDown, IconClock, IconPlus, IconCalendar, IconReply, IconSparkle, IconTask, IconWarning } from '../Shared/Icons'
import { cloudProviderForSentinel } from '../../../shared/llmBackend'
import { isTaskPathExcluded } from '../../../shared/taskFolderFilter'
import type { EmailMessage } from '../../../shared/types'
import { buildThreadLookup, groupTasksByThread, isThreadOpen, normalizeMessageId, setThreadOpen, threadSignature, type TaskGroup } from '../../../shared/emailThreads'
import { taskDisplayText } from '../../../shared/taskExtractor'
import { buildReplyLookup, readTaskSource, type TaskReply, type TaskSource } from '../../../shared/taskReplies'
import { collectOwnAddresses } from '../../../shared/emailReply'
import { ReplyHint, ReplyLine } from '../Shared/ReplyHint'
import { DueStatus, DueTile, plainTopic } from './DueLook'
import { effectiveModuleModel } from '../../../shared/localServer'

interface TaskEntry extends ExtractedTask {
  noteId: string
  noteTitle: string
  notePath: string
  noteModifiedAt?: Date
  source?: TaskSource
  /** Kennung der Mail, wenn die Aufgabe aus einer Mail-Notiz stammt. */
  emailId?: string
  nth?: number
}

interface OverduePanelProps {
  onClose: () => void
  /** Wechselt zum Posteingang (die Mail ist dort schon ausgewählt). */
  onOpenInbox?: () => void
}

// Format Date → yyyy-mm-ddThh:mm für <input type="datetime-local">
function toDatetimeLocal(d: Date | undefined): string {
  if (!d) return ''
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${day}T${hh}:${mm}`
}

function fromDatetimeLocal(s: string): Date | undefined {
  if (!s) return undefined
  const parsed = new Date(s)
  return isNaN(parsed.getTime()) ? undefined : parsed
}

function getTodayStart(): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

// ============ TASK CARD ============
// Aussehen wie „Jetzt wichtig“ (NowList): zu eine Zeile, Schlagwörter und Ändern erst beim Aufklappen.
type UrgencyVariant = 'overdue' | 'today' | 'future' | 'undated'

const TaskCard: React.FC<{
  task: TaskEntry
  onSave: (task: TaskEntry, updates: Partial<ExtractedTask>) => Promise<void | boolean>
  onOpenNote: (task: TaskEntry) => void
  onTag?: (task: TaskEntry) => void
  tagging?: boolean
  availableTags: string[]
  /** Jemand von uns hat nach der Mail dieser Aufgabe schon geantwortet. */
  reply?: TaskReply
}> = ({ task, onSave, onOpenNote, onTag, tagging, availableTags, reply }) => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [editingText, setEditingText] = useState(false)
  const [textDraft, setTextDraft] = useState(task.text)
  const [addingTag, setAddingTag] = useState(false)
  const [tagDraft, setTagDraft] = useState('')
  const [showDateEdit, setShowDateEdit] = useState(false)
  const [dateDraft, setDateDraft] = useState(toDatetimeLocal(task.dueDate))
  const [saving, setSaving] = useState(false)

  // Als Zahl vergleichen: jedes Nachladen erzeugt ein neues Date-Objekt und setzte sonst eine
  // angefangene Eingabe zurück, obwohl sich an der Aufgabe nichts geändert hat.
  const dueMs = task.dueDate?.getTime()
  useEffect(() => { setTextDraft(task.text) }, [task.text])
  useEffect(() => { setDateDraft(toDatetimeLocal(dueMs === undefined ? undefined : new Date(dueMs))) }, [dueMs])

  const tagSuggestions = useMemo(() => {
    if (!tagDraft) return []
    const lower = tagDraft.toLowerCase()
    return availableTags
      .filter(tg => tg.toLowerCase().includes(lower) && !task.tags.includes(tg))
      .slice(0, 5)
  }, [tagDraft, availableTags, task.tags])

  const commit = async (updates: Partial<ExtractedTask>): Promise<void> => {
    setSaving(true)
    try {
      await onSave(task, updates)
    } finally {
      setSaving(false)
    }
  }

  const handleToggleComplete = (): void => {
    commit({ completed: !task.completed })
  }

  const handleTextSave = (): void => {
    setEditingText(false)
    if (textDraft.trim() && textDraft.trim() !== task.text) {
      commit({ text: textDraft.trim() })
    } else {
      setTextDraft(task.text)
    }
  }

  const handleAddTag = (tag: string): void => {
    const clean = tag.trim().replace(/^#/, '')
    if (!clean || task.tags.includes(clean)) return
    commit({ tags: [...task.tags, clean] })
    setTagDraft('')
    setAddingTag(false)
  }

  const handleRemoveTag = (tag: string): void => {
    commit({ tags: task.tags.filter(tg => tg !== tag) })
  }

  const handleDateSave = (): void => {
    setShowDateEdit(false)
    const newDate = fromDatetimeLocal(dateDraft)
    const oldMs = task.dueDate?.getTime()
    const newMs = newDate?.getTime()
    if (oldMs !== newMs) {
      commit({ dueDate: newDate })
    }
  }

  const handleClearDate = (): void => {
    setShowDateEdit(false)
    setDateDraft('')
    if (task.dueDate) commit({ dueDate: undefined })
  }

  const title = taskDisplayText(task.text)
  const topic = plainTopic(task.noteTitle)

  return (
    <article className={`now-row overdue-item${open ? ' is-open' : ''}${task.completed ? ' completed' : ''}${saving ? ' saving' : ''}`}>
      <div className="now-line">
        <button type="button" className="now-head" aria-expanded={open} title={open ? undefined : title} onClick={() => setOpen(v => !v)}>
          {task.dueDate ? <DueTile due={task.dueDate} /> : <span className="now-tile is-round is-plain" aria-hidden="true"><IconCalendar size={16} /></span>}
          <span className="now-text">
            <strong>{title || t('tasks.emptyText')}</strong>
            <span className="now-meta">
              {topic && topic !== title && <span className="now-topic" title={task.noteTitle}>{topic}</span>}
              {task.isCritical && <span className="now-status is-late"><IconWarning size={13} />{t('now.urgent')}</span>}
              {task.dueDate && <DueStatus due={task.dueDate} />}
            </span>
            {reply && !open && <ReplyLine reply={reply} />}
            {!open && task.tags.length > 0 && <span className="now-tags">{task.tags.map(tag => `#${tag}`).join('  ')}</span>}
          </span>
          <IconChevronDown size={16} />
        </button>
        <button type="button" className="now-check" onClick={handleToggleComplete} title={task.completed ? t('tasks.markOpen') : t('tasks.markDone')} aria-label={`${task.completed ? t('tasks.markOpen') : t('tasks.markDone')}: ${title}`}>
          {task.completed ? <IconCheck size={16} /> : <IconTask size={16} />}
        </button>
      </div>

      {open && (
        <div className="now-body">
          {editingText && (
            <input
              type="text"
              className="overdue-inline-input"
              value={textDraft}
              autoFocus
              onChange={e => setTextDraft(e.target.value)}
              onBlur={handleTextSave}
              onKeyDown={e => {
                if (e.key === 'Enter') { e.preventDefault(); handleTextSave() }
                if (e.key === 'Escape') { setTextDraft(task.text); setEditingText(false) }
              }}
            />
          )}
          {showDateEdit && (
            <div className="overdue-date-editor">
              <input
                type="datetime-local"
                className="overdue-date-input"
                value={dateDraft}
                autoFocus
                onChange={e => setDateDraft(e.target.value)}
                onBlur={handleDateSave}
                onKeyDown={e => {
                  if (e.key === 'Enter') { e.preventDefault(); handleDateSave() }
                  if (e.key === 'Escape') { setDateDraft(toDatetimeLocal(task.dueDate)); setShowDateEdit(false) }
                }}
              />
              {task.dueDate && (
                <button className="overdue-date-clear" onMouseDown={e => e.preventDefault()} onClick={handleClearDate} title={t('tasks.clearDate')}>×</button>
              )}
            </div>
          )}
          {reply && <ReplyHint reply={reply} />}
          <p className="now-links">
            <button type="button" onClick={() => onOpenNote(task)}>{t('triage.openNote')}</button>
            <button type="button" onClick={() => setShowDateEdit(true)}>{t(task.dueDate ? 'tasks.editDate' : 'now.setDate')}</button>
            <button type="button" onClick={() => setEditingText(true)}>{t('now.editText')}</button>
          </p>
        {/* Tags-Zeile */}
        <div className="overdue-item-tags">
          {task.tags.map(tag => (
            <span key={tag} className="overdue-tag-chip">
              #{tag}
              <button className="overdue-tag-remove" onClick={() => handleRemoveTag(tag)} title={t('tasks.removeTag')}>×</button>
            </span>
          ))}
          {addingTag ? (
            <div className="overdue-tag-adder">
              <input
                type="text"
                className="overdue-tag-input"
                placeholder={t('tasks.tagPlaceholder')}
                value={tagDraft}
                autoFocus
                onChange={e => setTagDraft(e.target.value)}
                onBlur={() => { if (!tagSuggestions.length) { handleAddTag(tagDraft); setAddingTag(false) } }}
                onKeyDown={e => {
                  if (e.key === 'Enter') { e.preventDefault(); handleAddTag(tagDraft) }
                  if (e.key === 'Escape') { setTagDraft(''); setAddingTag(false) }
                }}
              />
              {tagSuggestions.length > 0 && (
                <div className="overdue-tag-suggestions">
                  {tagSuggestions.map(sg => (
                    <button
                      key={sg}
                      className="overdue-tag-suggestion"
                      onMouseDown={e => { e.preventDefault(); handleAddTag(sg) }}
                    >
                      #{sg}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <button className="overdue-tag-add" onClick={() => setAddingTag(true)} title={t('tasks.addTag')}>
              + Tag
            </button>
          )}
          {onTag && !addingTag && (
            <button
              className={`overdue-tag-ai ${tagging ? 'busy' : ''}`}
              onClick={() => onTag(task)}
              disabled={tagging}
              title={t('tasks.aiTagOne')}
            >
              {tagging ? '⋯' : <IconSparkle size={11} />}
            </button>
          )}
        </div>
        </div>
      )}
    </article>
  )
}

// ============ QUICK-ADD ============
const QuickAdd: React.FC<{
  availableTags: string[]
  destinationOptions: { label: string; path: string }[]
  defaultDestination: string
  onAdd: (text: string, dueDate: Date | undefined, tags: string[], destinationPath: string) => Promise<void>
  onCancel: () => void
}> = ({ availableTags, destinationOptions, defaultDestination, onAdd, onCancel }) => {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [dateDraft, setDateDraft] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [tagDraft, setTagDraft] = useState('')
  const [destination, setDestination] = useState(defaultDestination)
  const [submitting, setSubmitting] = useState(false)
  const textRef = useRef<HTMLInputElement>(null)

  useEffect(() => { textRef.current?.focus() }, [])

  const tagSuggestions = useMemo(() => {
    if (!tagDraft) return []
    const lower = tagDraft.toLowerCase()
    return availableTags.filter(tg => tg.toLowerCase().includes(lower) && !tags.includes(tg)).slice(0, 5)
  }, [tagDraft, availableTags, tags])

  const handleSubmit = async (): Promise<void> => {
    if (!text.trim() || submitting) return
    setSubmitting(true)
    try {
      await onAdd(text.trim(), fromDatetimeLocal(dateDraft), tags, destination)
    } finally {
      setSubmitting(false)
    }
  }

  const addTag = (tag: string): void => {
    const clean = tag.trim().replace(/^#/, '')
    if (clean && !tags.includes(clean)) setTags([...tags, clean])
    setTagDraft('')
  }

  return (
    <div className="overdue-quickadd">
      <input
        ref={textRef}
        type="text"
        className="overdue-quickadd-text"
        placeholder={t('tasks.newTaskPlaceholder')}
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); handleSubmit() }
          if (e.key === 'Escape') onCancel()
        }}
      />

      <div className="overdue-quickadd-row">
        <input
          type="datetime-local"
          className="overdue-quickadd-date"
          value={dateDraft}
          onChange={e => setDateDraft(e.target.value)}
        />
        <select
          className="overdue-quickadd-destination"
          value={destination}
          onChange={e => setDestination(e.target.value)}
        >
          {destinationOptions.map(opt => (
            <option key={opt.path} value={opt.path}>{opt.label}</option>
          ))}
        </select>
      </div>

      <div className="overdue-quickadd-tags">
        {tags.map(tg => (
          <span key={tg} className="overdue-tag-chip">
            #{tg}
            <button className="overdue-tag-remove" onClick={() => setTags(tags.filter(x => x !== tg))}>×</button>
          </span>
        ))}
        <div className="overdue-tag-adder">
          <input
            type="text"
            className="overdue-tag-input"
            placeholder={t('tasks.tagPlaceholder')}
            value={tagDraft}
            onChange={e => setTagDraft(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && tagDraft.trim()) { e.preventDefault(); addTag(tagDraft) }
            }}
          />
          {tagSuggestions.length > 0 && (
            <div className="overdue-tag-suggestions">
              {tagSuggestions.map(sg => (
                <button key={sg} className="overdue-tag-suggestion" onMouseDown={e => { e.preventDefault(); addTag(sg) }}>
                  #{sg}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="overdue-quickadd-actions">
        <button className="overdue-quickadd-cancel" onClick={onCancel}>{t('cancel')}</button>
        <button
          className="overdue-quickadd-submit"
          onClick={handleSubmit}
          disabled={!text.trim() || submitting}
        >
          {t('tasks.createTask')}
        </button>
      </div>
    </div>
  )
}

/** So viele Einträge ohne Frist (ein Mailverlauf zählt einmal) zeigt das Fenster, bevor „Alle anzeigen“ kommt. */
const UNDATED_PREVIEW = 10

// Der Store meldet jede Änderung; die Signatur je Mailbestand nur einmal berechnen.
const linksCache = new WeakMap<EmailMessage[], string>()
function linksOf(emails: EmailMessage[]): string {
  let links = linksCache.get(emails)
  if (links === undefined) linksCache.set(emails, links = threadSignature(emails))
  return links
}

// Was „Jetzt wichtig“ an einer Mail beachtet; „gelesen“ gehört nicht dazu.
const ratingCache = new WeakMap<EmailMessage[], string>()
function ratingOf(emails: EmailMessage[]): string {
  let rating = ratingCache.get(emails)
  if (rating === undefined) {
    ratingCache.set(emails, rating = emails.map(({ analysis: a, flags }) =>
      `${a?.summary ?? ''}${JSON.stringify(a?.suggestedActions ?? '')}${a?.relevanceScore ?? ''},${a?.needsReply ? 1 : 0},${a?.replyHandled ? 1 : 0},${flags?.includes('\\Answered') ? 1 : 0}`).join('\n'))
  }
  return rating
}

// Bleibt über das Schließen des Fensters hinaus bestehen, je Vault. Nur im Speicher.
const triageSessions = new Map<string, TriageSession>()
function triageSession(vaultPath: string): TriageSession {
  let session = triageSessions.get(vaultPath)
  if (!session) triageSessions.set(vaultPath, session = newTriageSession())
  return session
}

const triageStorageKey = (vaultPath: string): string => `mindgraph:task-triage:${vaultPath}`

// ============ MAIN PANEL ============
export const OverduePanel: React.FC<OverduePanelProps> = ({ onClose, onOpenInbox }) => {
  const { t, language } = useTranslation()
  const { notes, vaultPath, selectNote, updateNote } = useNotesStore()
  const { taskExcludedFolders, taskIncludedFolders, email, ollama } = useUIStore()
  const setQuickEventModalOpen = useUIStore(state => state.setQuickEventModalOpen)
  const [allTasks, setAllTasks] = useState<TaskEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)
  const [showAllUndated, setShowAllUndated] = useState(false)
  // Mails nur für die Zuordnung zum Verlauf. Ohne Mailclient gruppiert die Mail-Kennung allein.
  // Der Bestand muss zu DIESEM Vault gehören; die Signatur ändert sich nur mit den Bezügen,
  // „gelesen“ oder eine Analyse zeichnet das Fenster nicht neu.
  const mailActive = useVaultSettingsStore(state => state.features.email) && email.enabled
  const threadLinks = useEmailStore(state =>
    mailActive && state.emailsVaultPath === vaultPath ? linksOf(state.emails) : '')
  const threadOf = useMemo(() => buildThreadLookup(threadLinks ? useEmailStore.getState().emails : []), [threadLinks])
  const mailRating = useEmailStore(state => mailActive && state.emailsVaultPath === vaultPath ? ratingOf(state.emails) : '')
  const [openThreads, setOpenThreads] = useState<ReadonlySet<string>>(new Set())
  const [editingKey, setEditingKey] = useState<string | null>(null)
  useEffect(() => { setOpenThreads(new Set()); setShowAllUndated(false) }, [vaultPath])
  // Entscheidungen aus „Einteilen“: nur auf diesem Gerät, die Notizen bleiben unberührt.
  const [triage, setTriage] = useState<TriageState>(() => vaultPath ? parseTriage(localStorage.getItem(triageStorageKey(vaultPath))) : emptyTriage())
  const [triageOpen, setTriageOpen] = useState(false)
  useEffect(() => {
    setTriage(vaultPath ? parseTriage(localStorage.getItem(triageStorageKey(vaultPath))) : emptyTriage())
    setTriageOpen(false)
  }, [vaultPath])
  const saveTriage = useCallback((next: TriageState) => {
    setTriage(next)
    if (!vaultPath) return
    try {
      localStorage.setItem(triageStorageKey(vaultPath), JSON.stringify(next))
    } catch {
      setErrorBanner(t('triage.saveFailed'))
    }
  }, [vaultPath, t])
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [errorBanner, setErrorBanner] = useState<string | null>(null)
  // KI-Tag-Befüllung (läuft lokal über Ollama, nutzer-ausgelöst, sequenziell, abbrechbar)
  const [taggingBusy, setTaggingBusy] = useState(false)
  const [taggingProgress, setTaggingProgress] = useState<{ done: number; total: number } | null>(null)
  const [singleTaggingKey, setSingleTaggingKey] = useState<string | null>(null)
  const taggingCancelRef = useRef(false)

  // Modell für die Tag-Analyse: Email-Tab → Modul-Override (task-extraction) → globales Modell.
  // '__openrouter__' ist ein Cloud-Sentinel (kein Ollama-Modellname) — fürs lokale Task-Tagging
  // strippen, sonst landet er roh als Modell bei Ollama → 404 'model not found'.
  const emailLocalModel = cloudProviderForSentinel(email.analysisModel) ? '' : email.analysisModel
  // Bei einem lokalen Server zählt nur dessen Standardmodell (Vorgaben ruhen).
  const taggingModel = effectiveModuleModel({ backend: ollama.backend, selected: ollama.selectedModel, override: ollama.moduleModelOverrides?.['task-extraction'], tabModel: emailLocalModel })

  // Alle im Vault bekannten Tags einmal aggregieren (für Autocomplete)
  const availableTags = useMemo(() => {
    const set = new Set<string>()
    for (const note of notes) {
      note.tags?.forEach(tg => set.add(tg))
    }
    return Array.from(set).sort()
  }, [notes])

  // Häufigste Vault-Tags als bevorzugtes Vokabular für die KI (hält Tags konsistent).
  const topTags = useMemo(() => {
    const freq = new Map<string, number>()
    for (const note of notes) note.tags?.forEach(tg => freq.set(tg, (freq.get(tg) || 0) + 1))
    return Array.from(freq.entries()).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([tg]) => tg)
  }, [notes])

  // Ziel-Optionen für Quick-Add: Daily Note (heute) + Inbox/Tasks.md + bereits bekannte Task-Notizen
  const destinationOptions = useMemo(() => {
    const today = new Date()
    const y = today.getFullYear()
    const m = String(today.getMonth() + 1).padStart(2, '0')
    const d = String(today.getDate()).padStart(2, '0')
    const dailyNotePath = `Daily Notes/${y}-${m}-${d}.md`

    const opts = [
      { label: `${t('tasks.destDaily')} (${y}-${m}-${d})`, path: dailyNotePath },
      { label: t('tasks.destInbox'), path: '00 - Inbox/Tasks.md' }
    ]

    // Task-Notizen die aktuell Tasks haben → auch als Ziel anbieten
    const taskNotes = notes
      .filter(n => (n.taskStats?.total ?? 0) > 0)
      .slice(0, 10)
      .map(n => ({ label: n.title, path: n.path }))
    for (const tn of taskNotes) {
      if (!opts.some(o => o.path === tn.path)) opts.push(tn)
    }
    return opts
  }, [notes, t])

  // Tasks laden
  useEffect(() => {
    // Eine verspätete Antwort (Vault gewechselt, Notizen neu geladen) darf die neuere Liste nicht ersetzen.
    let stale = false
    const loadTasks = async () => {
      if (!vaultPath) { setIsLoading(false); return }

      const tasks: TaskEntry[] = []
      const notesWithPotentialTasks = notes.filter(note =>
        ((note.taskStats?.total && note.taskStats.total > 0) || note.content) &&
        !isTaskPathExcluded(note.path, taskExcludedFolders, taskIncludedFolders)
      )

      const notesToLoad = notesWithPotentialTasks.filter(n => !n.content)
      const pathsToLoad = notesToLoad.map(n => n.path)

      let loadedContents: Record<string, string | null> = {}
      if (pathsToLoad.length > 0) {
        try {
          loadedContents = await window.electronAPI.readFilesBatch(vaultPath, pathsToLoad) as Record<string, string | null>
        } catch (error) {
          console.error('[OverduePanel] Failed to load note contents:', error)
        }
      }

      for (const note of notesWithPotentialTasks) {
        const content = note.content || loadedContents[note.path]
        if (!content) continue

        const taskSummary = extractTasks(content)
        const source = readTaskSource(content)
        const emailId = source?.emailId
        const seen = new Map<string, number>()
        for (const task of taskSummary.tasks) {
          // Auch Erledigte zählen mit, sonst rückten die übrigen beim Abhaken auf.
          const wording = taskWording(task.text)
          const nth = seen.get(wording) ?? 0
          seen.set(wording, nth + 1)
          // Alle unerledigten (auch ohne Datum — Inbox-artige Tasks sollen sichtbar sein)
          if (!task.completed) {
            tasks.push({
              ...task,
              nth,
              noteId: note.id,
              noteTitle: note.title,
              notePath: note.path,
              noteModifiedAt: note.modifiedAt,
              emailId,
              source
            })
          }
        }
      }

      tasks.sort((a, b) => {
        // ohne Datum ans Ende
        if (!a.dueDate && !b.dueDate) return 0
        if (!a.dueDate) return 1
        if (!b.dueDate) return -1
        return a.dueDate.getTime() - b.dueDate.getTime()
      })

      if (stale) return
      setAllTasks(tasks)
      setIsLoading(false)
    }

    loadTasks()
    return () => { stale = true }
  }, [notes, vaultPath, taskExcludedFolders, taskIncludedFolders, reloadTick])

  const { replyTo } = useMemo(
    () => buildReplyLookup(threadLinks ? useEmailStore.getState().emails : [], collectOwnAddresses(email.accounts)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [threadLinks, mailRating, email.accounts])

  const replyToTask = useCallback((task: TaskEntry) => task.source && replyTo(task.source), [replyTo])

  // Zurückgestelltes soll auch bei offenem Fenster wiederkommen.
  const [tick, setTick] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setTick(Date.now()), 5 * 60_000)
    return () => clearInterval(timer)
  }, [])
  const labelOf = useMemo(
    () => buildMailLabels(threadLinks ? useEmailStore.getState().emails : [], collectOwnAddresses(email.accounts)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [threadLinks, mailRating, email.accounts])
  const { rows: nowRows, moreMails } = useMemo(
    () => buildNow({ tasks: allTasks, mails: threadLinks ? useEmailStore.getState().emails : [], state: triage, now: Math.max(tick, Date.now()), threadOf, labelOf, replyTo: replyToTask }),
    [allTasks, threadLinks, triage, tick, threadOf, labelOf, replyToTask])
  const [restOpen, setRestOpen] = useState(false)
  useEffect(() => setRestOpen(false), [vaultPath])

  // Einmal je Aufgabenstand, Verlaufsstand und Kalendertag — nicht bei jedem Klick im Fenster.
  const dayKey = getTodayStart().getTime()
  const sections = useMemo(() => {
    // Was oben in „Jetzt wichtig“ steht, erscheint unten nicht noch einmal.
    const above = new Set(nowRows.flatMap(row => row.tasks))
    const below = allTasks.filter(task => !above.has(task))
    const focus = below.filter(task => isFocused(task, triage))
    const split = { focus, ...splitTaskSections(below.filter(task => !isFocused(task, triage)), new Date(dayKey)) }
    // Je Abschnitt gruppieren, nicht darüber hinweg: eine Aufgabe von heute darf nicht in der
    // zugeklappten Gruppe eines überfälligen Verlaufs verschwinden.
    const groups = {} as Record<keyof typeof split, TaskGroup<TaskEntry>[]>
    for (const id of Object.keys(split) as (keyof typeof split)[]) groups[id] = groupTasksByThread(split[id], threadOf)
    // Hier wurde einzeln entschieden, also auch einzeln zeigen; nur vermutliche Wiederholungen hängen zusammen.
    groups.focus = focusLeads(focus, triage, threadOf).map(([lead, ...rest]) => ({
      key: `focus:${triageKey(lead)}`, lead, rest, hiddenCritical: rest.filter(task => task.isCritical).length
    }))
    return groups
  }, [allTasks, nowRows, threadOf, dayKey, triage])

  const mailInfo = useMemo(() => {
    const mails = threadLinks && triageOpen ? useEmailStore.getState().emails : []
    const lastSent = new Map<string, number>()
    for (const mail of mails) {
      if (!mail.sent) continue
      const thread = threadOf(mail.id)
      lastSent.set(thread, Math.max(lastSent.get(thread) ?? 0, new Date(mail.date).getTime() || 0))
    }
    const infos = new Map<string, TriageMailInfo>()
    for (const mail of mails) {
      const answeredLater = !mail.sent && (lastSent.get(threadOf(mail.id)) ?? 0) > new Date(mail.date).getTime()
      infos.set(normalizeMessageId(mail.id), {
        senderName: mail.from.name, senderAddress: mail.from.address, subject: mail.subject, date: mail.date,
        summary: mail.analysis?.summary, answeredLater,
        waiting: !!mail.analysis?.needsReply && !mail.analysis.replyHandled && !answeredLater
      })
    }
    return (emailId: string) => infos.get(normalizeMessageId(emailId))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadLinks, mailRating, threadOf, triageOpen])

  const threadMails = useMemo(() => {
    const threads = new Map<string, EmailMessage[]>()
    for (const mail of threadLinks && triageOpen ? useEmailStore.getState().emails : []) {
      const thread = threadOf(mail.id)
      const list = threads.get(thread)
      if (list) list.push(mail)
      else threads.set(thread, [mail])
    }
    for (const list of threads.values()) list.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    return (emailId: string) => threads.get(threadOf(emailId)) ?? []
  }, [threadLinks, threadOf, triageOpen])

  const lastIncoming = useMemo(() => {
    const last = new Map<string, number>()
    for (const mail of threadLinks ? useEmailStore.getState().emails : []) {
      if (mail.sent) continue
      const thread = threadOf(mail.id)
      last.set(thread, Math.max(last.get(thread) ?? 0, new Date(mail.date).getTime() || 0))
    }
    return (emailId: string) => last.get(threadOf(emailId)) ?? 0
  }, [threadLinks, threadOf])

  const openDecisions = useMemo(() => {
    const now = Date.now()
    return allTasks.filter(task => needsDecision(task, triage, now, lastIncoming)).length
  }, [allTasks, triage, lastIncoming])

  const handleSaveTask = useCallback(async (task: TaskEntry, updates: Partial<ExtractedTask>, opts?: { skipReload?: boolean }): Promise<boolean> => {
    if (!vaultPath) return false
    const merged: ExtractedTask = { ...task, ...updates }
    const newLine = buildTaskLine({
      rawLine: task.rawLine,
      completed: merged.completed,
      text: merged.text,
      tags: merged.tags,
      dueDate: merged.dueDate
    })

    if (newLine === task.rawLine) return false

    const result = await window.electronAPI.tasksUpdateLine({
      vaultPath,
      relativePath: task.notePath,
      lineIndex: task.line,
      expectedOldLine: task.rawLine,
      newLine
    })

    if (!result.success) {
      setErrorBanner(result.error || t('tasks.saveError'))
      setTimeout(() => setErrorBanner(null), 4000)
      return false
    }

    trackContextEvent(vaultPath, {
      type: 'task_updated',
      noteId: task.noteId,
      notePath: task.notePath,
      noteTitle: task.noteTitle,
      source: 'tasks'
    }, { throttleMs: 30 * 1000 })

    // Im Batch (skipReload) sparen wir uns das teure Reload pro Aufgabe — der
    // Aufrufer frischt die berührten Notizen am Ende einmal auf.
    if (opts?.skipReload) return true

    // Content im Store aktualisieren, damit nächstes Rendering frisch ist
    try {
      const content = await window.electronAPI.readFile(`${vaultPath}/${task.notePath}`) as string
      updateNote(task.noteId, { content })
    } catch {
      // Fallback: einfach neu laden
    }
    setReloadTick(x => x + 1)
    return true
  }, [vaultPath, updateNote, t])

  // Nur das Kästchen ändern, nicht die Zeile neu aufbauen — so ist die Rücknahme zeichengenau.
  const handleTriageDone = useCallback(async (task: TaskEntry): Promise<(() => Promise<boolean>) | null> => {
    if (!vaultPath) return null
    const doneLine = task.rawLine.replace(/\[ \]/, '[x]')
    if (doneLine === task.rawLine) return null
    const write = async (from: string, to: string): Promise<boolean> => {
      const result = await window.electronAPI.tasksUpdateLine({ vaultPath, relativePath: task.notePath, lineIndex: task.line, expectedOldLine: from, newLine: to })
      if (!result.success) return false
      // Vault inzwischen gewechselt: die Zeile ist geschrieben, die Anzeige gehört schon einem anderen.
      if (useNotesStore.getState().vaultPath !== vaultPath) return true
      try {
        updateNote(task.noteId, { content: await window.electronAPI.readFile(`${vaultPath}/${task.notePath}`) as string })
      } catch { /* das Neuladen fängt es auf */ }
      setReloadTick(x => x + 1)
      return true
    }
    if (!(await write(task.rawLine, doneLine))) return null
    // Sofort aus der Liste nehmen, sonst zeigt die nächste Karte bis zum Neuladen dieselbe Aufgabe.
    setAllTasks(prev => prev.filter(x => !(x.noteId === task.noteId && x.line === task.line)))
    return () => write(doneLine, task.rawLine)
  }, [vaultPath, updateNote])

  const handleCreateTask = useCallback(async (
    text: string,
    dueDate: Date | undefined,
    tags: string[],
    destinationPath: string
  ): Promise<void> => {
    if (!vaultPath) return
    const taskLine = buildTaskLine({ completed: false, text, tags, dueDate })

    const result = await window.electronAPI.tasksCreate({
      vaultPath,
      relativePath: destinationPath,
      taskLine
    })

    if (!result.success) {
      setErrorBanner(result.error || t('tasks.saveError'))
      setTimeout(() => setErrorBanner(null), 4000)
      return
    }

    trackContextEvent(vaultPath, {
      type: 'task_created',
      notePath: result.relativePath || destinationPath,
      noteTitle: destinationPath.split('/').pop()?.replace(/\.md$/, '') || destinationPath,
      source: 'tasks'
    })

    setQuickAddOpen(false)
    // Die neue Aufgabe steht meist nicht unter „Jetzt wichtig“; zugeklappt sähe sie verloren aus.
    setRestOpen(true)
    setReloadTick(x => x + 1)
  }, [vaultPath, t])

  const openMail = (mail: EmailMessage): void => {
    useEmailStore.getState().setSelectedEmail(mail.id)
    useEmailStore.getState().setCurrentView('detail')
    setTriageOpen(false)
    onOpenInbox?.()
  }

  const handleOpenNote = (task: TaskEntry): void => {
    selectNote(task.noteId)
  }

  // Kandidaten-Tags für die KI: direkt im Text/Titel vorkommende Vault-Tags + häufigste Tags.
  const pickCandidateTags = useCallback((task: TaskEntry): string[] => {
    const hay = `${task.text} ${task.noteTitle}`.toLowerCase()
    const relevant = availableTags.filter(tg => tg.length >= 3 && hay.includes(tg.toLowerCase()))
    return Array.from(new Set([...relevant, ...topTags])).slice(0, 60)
  }, [availableTags, topTags])

  // Ein Task taggen: lokales Ollama fragen, vorgeschlagene Tags in die Notiz schreiben.
  const requestTagsForTask = useCallback(async (task: TaskEntry): Promise<string[] | null> => {
    const res = await window.electronAPI.tasksSuggestTags({
      model: taggingModel,
      taskText: task.text,
      noteTitle: task.noteTitle,
      candidateTags: pickCandidateTags(task),
      existingTags: task.tags
    })
    if (!res.success) {
      setErrorBanner(res.error || t('tasks.tagError'))
      setTimeout(() => setErrorBanner(null), 5000)
      return null
    }
    return (res.tags || []).filter(tg => !task.tags.includes(tg))
  }, [taggingModel, pickCandidateTags, t])

  const handleTagSingle = useCallback(async (task: TaskEntry): Promise<void> => {
    if (!taggingModel) {
      setErrorBanner(t('tasks.noModel'))
      setTimeout(() => setErrorBanner(null), 5000)
      return
    }
    const key = `${task.noteId}-${task.line}`
    setSingleTaggingKey(key)
    try {
      const newTags = await requestTagsForTask(task)
      if (newTags && newTags.length > 0) {
        await handleSaveTask(task, { tags: [...task.tags, ...newTags] })
      }
    } finally {
      setSingleTaggingKey(null)
    }
  }, [taggingModel, requestTagsForTask, handleSaveTask, t])

  // Alle noch ungetaggten Aufgaben sequenziell befüllen (schont schwache Hardware,
  // ein Ollama-Call nach dem anderen, jederzeit abbrechbar). Reload erst am Ende.
  const handleTagAll = useCallback(async (): Promise<void> => {
    if (taggingBusy) { taggingCancelRef.current = true; return }
    if (!taggingModel) {
      setErrorBanner(t('tasks.noModel'))
      setTimeout(() => setErrorBanner(null), 5000)
      return
    }
    // Nur Aufgaben mit Frist taggen — ohne Frist können es sehr viele sein; dort gibt es
    // den Knopf an der einzelnen Aufgabe.
    const targets = allTasks.filter(tk => tk.dueDate && tk.tags.length === 0)
    if (targets.length === 0) return
    setTaggingBusy(true)
    taggingCancelRef.current = false
    setTaggingProgress({ done: 0, total: targets.length })
    const touched = new Map<string, string>()
    try {
      for (let i = 0; i < targets.length; i++) {
        if (taggingCancelRef.current) break
        const target = targets[i]
        const newTags = await requestTagsForTask(target)
        if (newTags && newTags.length > 0) {
          const ok = await handleSaveTask(target, { tags: [...target.tags, ...newTags] }, { skipReload: true })
          if (ok) touched.set(target.noteId, target.notePath)
        }
        setTaggingProgress({ done: i + 1, total: targets.length })
      }
      // Berührte Notizen einmalig im Store auffrischen, dann ein einziges Reload.
      if (vaultPath) {
        for (const [noteId, notePath] of touched) {
          try {
            const content = await window.electronAPI.readFile(`${vaultPath}/${notePath}`) as string
            updateNote(noteId, { content })
          } catch { /* Reload fängt es auf */ }
        }
      }
    } finally {
      setTaggingBusy(false)
      setTaggingProgress(null)
      setReloadTick(x => x + 1)
    }
  }, [taggingBusy, taggingModel, allTasks, requestTagsForTask, handleSaveTask, vaultPath, updateNote, t])

  const renderSection = (id: keyof typeof sections, title: string, type: UrgencyVariant, maxGroups = Infinity) => {
    const groups = sections[id]
    if (groups.length === 0) return null
    const count = groups.reduce((n, g) => n + 1 + g.rest.length, 0)
    const cardKey = (task: TaskEntry): string => `${task.noteId}-${task.line}`
    // Alle Karten liegen als Geschwister in EINER Liste, auch die eingerückten: wandert eine Karte in eine
    // Gruppe hinein oder heraus, baut React sie sonst neu auf und eine angefangene Eingabe ist weg.
    const renderCard = (task: TaskEntry, nested: boolean) => (
      <div
        key={cardKey(task)}
        className={nested ? 'overdue-card overdue-card--nested' : 'overdue-card'}
        onFocus={e => { if (e.target instanceof HTMLInputElement) setEditingKey(cardKey(task)) }}
        onBlur={() => setEditingKey(null)}
      >
        <TaskCard
          reply={task.source ? replyTo(task.source) : undefined}
          task={task}
          onSave={handleSaveTask}
          onOpenNote={handleOpenNote}
          onTag={handleTagSingle}
          tagging={taggingBusy || singleTaggingKey === cardKey(task)}
          availableTags={availableTags}
        />
        {id === 'focus' && (
          <div className="overdue-focus-row">
            {triage.entries[triageKey(task)]?.step && <span>{t('triage.firstStep')}: {triage.entries[triageKey(task)].step}</span>}
            <button type="button" onClick={() => saveTriage(putBack(triage, task, Date.now()))}>{t('triage.putBack')}</button>
          </div>
        )}
      </div>
    )
    return (
      <div className={`overdue-section ${type}`}>
        <div className="overdue-section-header">
          <span className="overdue-section-title">{title}</span>
          <span className={`overdue-section-count ${type}`}>{count}</span>
        </div>
        <div className="overdue-section-list">
          {groups.flatMap((group, i) => {
            // Eine Karte, in der gerade getippt wird, bleibt sichtbar, auch wenn ihre Gruppe zu ist.
            const editing = (task: TaskEntry): boolean => cardKey(task) === editingKey
            if (i >= maxGroups && ![group.lead, ...group.rest].some(editing)) return []
            const lead = renderCard(group.lead, false)
            if (group.rest.length === 0) return [lead]
            const open = isThreadOpen(openThreads, id, group)
            const more = t(group.rest.length === 1 ? 'overdue.threadMoreOne' : 'overdue.threadMore', { count: group.rest.length })
            const label = open ? t('overdue.threadCollapse')
              : group.hiddenCritical > 0 ? `${more}, ${t('overdue.threadCritical', { count: group.hiddenCritical })}` : more
            return [
              lead,
              <button
                key={`toggle-${cardKey(group.lead)}`}
                type="button"
                className="overdue-thread-toggle"
                aria-expanded={open}
                aria-label={`${label}: ${taskDisplayText(group.lead.text)}`}
                onClick={() => setOpenThreads(prev => setThreadOpen(prev, id, group, !open))}
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="9 6 15 12 9 18"/>
                </svg>
                {label}
              </button>,
              ...group.rest.filter(task => open || editing(task)).map(task => renderCard(task, true))
            ]
          })}
        </div>
      </div>
    )
  }

  const shortDay = (d: string | number): string => new Date(d).toLocaleDateString(language === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short' })
  const nothingOpen = allTasks.length === 0 && nowRows.length === 0 && moreMails.length === 0
  const restCount = allTasks.length - nowRows.reduce((n, row) => n + row.tasks.length, 0) + moreMails.length

  return (
    <div className="overdue-panel">
      <PanelHeader
        icon={<IconClock size={14} />}
        title={t('tasks.title')}
        onClose={onClose}
        closeTitle={t('panel.close')}
        actions={
          <>
            <PanelHeaderIconButton onClick={() => setQuickAddOpen(v => !v)} title={t('tasks.addNew')}>
              <IconPlus size={14} />
            </PanelHeaderIconButton>
            <PanelHeaderIconButton onClick={() => setQuickEventModalOpen(true)} title={t('sidebar.newEvent')}>
              <IconCalendar size={14} />
            </PanelHeaderIconButton>
            <PanelHeaderIconButton
              className={`overdue-panel-ai ${taggingBusy ? 'busy' : ''}`}
              onClick={handleTagAll}
              title={taggingBusy ? t('tasks.tagAllStop') : t('tasks.tagAll')}
            >
              <IconSparkle size={14} />
            </PanelHeaderIconButton>
          </>
        }
      />

      {taggingProgress && (
        <div className="overdue-tagging-banner">
          <span className="overdue-tagging-spinner" />
          {t('tasks.taggingProgress')
            .replace('{done}', String(taggingProgress.done))
            .replace('{total}', String(taggingProgress.total))}
          <button className="overdue-tagging-stop" onClick={() => { taggingCancelRef.current = true }}>
            {t('tasks.tagAllStop')}
          </button>
        </div>
      )}

      {errorBanner && (
        <div className="overdue-error-banner">{errorBanner}</div>
      )}

      {triageOpen && vaultPath && createPortal(
        <TriageView
          tasks={allTasks}
          state={triage}
          onState={saveTriage}
          threadOf={threadOf}
          mailInfo={mailInfo}
          lastIncoming={lastIncoming}
          replyTo={replyToTask}
          threadMails={threadMails}
          session={triageSession(vaultPath)}
          onOpenMail={openMail}
          onDone={handleTriageDone}
          onOpenNote={task => { setTriageOpen(false); handleOpenNote(task) }}
          onClose={() => setTriageOpen(false)}
        />,
        document.body
      )}

      {quickAddOpen && createPortal(
        <div className="overdue-quickadd-overlay" onMouseDown={() => setQuickAddOpen(false)}>
          <div className="overdue-quickadd-modal" onMouseDown={e => e.stopPropagation()}>
            <div className="overdue-quickadd-modal-header">
              <div className="overdue-quickadd-modal-title">{t('tasks.addNew')}</div>
              <button className="overdue-panel-close" onClick={() => setQuickAddOpen(false)} title={t('panel.close')}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            <QuickAdd
              availableTags={availableTags}
              destinationOptions={destinationOptions}
              defaultDestination={destinationOptions[0]?.path || '00 - Inbox/Tasks.md'}
              onAdd={handleCreateTask}
              onCancel={() => setQuickAddOpen(false)}
            />
          </div>
        </div>,
        document.body
      )}

      <div className="overdue-panel-content">
        {isLoading ? (
          <div className="overdue-loading">
            <div className="overdue-spinner"></div>
            <p>{t('overdue.loading')}</p>
          </div>
        ) : (
          <>
            <NowList
              rows={nowRows}
              state={triage}
              onState={saveTriage}
              replyTo={replyToTask}
              onReply={mail => useEmailStore.getState().startReply(mail)}
              onOpenMail={openMail}
              onOpenNote={handleOpenNote}
              onDone={handleTriageDone}
              onHandled={async (mail, handled) => !!vaultPath && useEmailStore.getState().markReplyHandled(vaultPath, mail.id, handled)}
              quiet={nothingOpen}
            />
            {nothingOpen && (
              <div className="overdue-empty">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                  <polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
                <p>{t('overdue.noAppointments')}</p>
                <span>{t('overdue.allDone')}</span>
              </div>
            )}
            {restCount > 0 && (
              <button type="button" className="now-rest" aria-expanded={restOpen} onClick={() => setRestOpen(v => !v)}>
                {restOpen ? t('now.restHide') : t('now.rest', { count: restCount })}
              </button>
            )}
            {restOpen && (
              <>
                {openDecisions > 0 && (
                  <button type="button" className="overdue-triage-start" onClick={() => { if (vaultPath && triageSession(vaultPath).count >= ROUND_SIZE) triageSessions.delete(vaultPath); setTriageOpen(true) }}>
                    <strong>{t(vaultPath && triageSession(vaultPath).count % ROUND_SIZE > 0 ? 'triage.resume' : 'triage.title')}</strong>
                    <span>{t(openDecisions === 1 ? 'triage.openOne' : 'triage.open', { count: openDecisions })}</span>
                  </button>
                )}
                {renderSection('focus', t('triage.focus'), 'today')}
                {renderSection('overdue', t('overdue.overdue'), 'overdue')}
                {renderSection('today', t('overdue.today'), 'today')}
                {renderSection('thisWeek', t('overdue.thisWeek'), 'future')}
                {renderSection('nextWeek', t('overdue.nextWeek'), 'future')}
                {renderSection('later', t('overdue.later'), 'future')}
                {renderSection('undated', t('overdue.undated'), 'undated', showAllUndated ? Infinity : UNDATED_PREVIEW)}
                {sections.undated.length > UNDATED_PREVIEW && (
                  <button className="overdue-show-all" onClick={() => setShowAllUndated(v => !v)}>
                    {showAllUndated ? t('overdue.showLess') : t('overdue.showAll', { count: sections.undated.length })}
                  </button>
                )}
                {moreMails.length > 0 && (
                  <div className="overdue-section undated">
                    <div className="overdue-section-header">
                      <span className="overdue-section-title">{t('now.moreMails')}</span>
                      <span className="overdue-section-count undated">{moreMails.length}</span>
                    </div>
                    <div className="now-mails">
                      {moreMails.map(({ mail, until }) => (
                        <div key={mail.id} className="now-row">
                          <button type="button" className="now-head" title={t('triage.openMail')} onClick={() => openMail(mail)}>
                            <span className="now-tile is-round" aria-hidden="true"><IconReply size={18} /></span>
                            <span className="now-text">
                              <strong>{mail.subject}</strong>
                              <span className="now-meta">
                                <span className="now-topic" title={mail.from.address}>{personName(mail.from.name, mail.from.address)}</span>
                                <span className="now-status">{shortDay(mail.date)}{until ? ` · ${t('now.parked', { when: shortDay(until) })}` : ''}</span>
                              </span>
                            </span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
