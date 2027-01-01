import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { useEmailStore } from '../../stores/emailStore'
import { collectOwnAddresses, collectReplyAllRecipients } from '../../../shared/emailReply'
import { findTrashFolder } from '../../../shared/emailFolders'
import { useUIStore } from '../../stores/uiStore'
import { useNotesStore } from '../../stores/notesStore'
import { useIsModuleEnabled } from '../../utils/modules'
import { useProjectStatusStore } from '../../stores/projectStatusStore'
import { useTranslation } from '../../utils/translations'
import { sanitizeHtml, sanitizeEmailHtml } from '../../utils/sanitize'
import { matchEmailToProjects, gateProjectMatch } from '../../utils/projectMatch'
import { EmailAIChatView } from './EmailAIChatView'
import { FolderPicker } from './FolderPicker'
import { IconCalendar, IconCheck, IconReply, IconTask } from '../Shared/Icons'
import { PanelHeader, PanelHeaderButton, PanelHeaderIconButton } from '../Shared/PanelHeader'
import { avatarInitial } from '../../utils/avatarInitial'
import type { EmailMessage } from '../../../shared/types'
import { EmailThread } from './EmailThread'
import { EventDraftCard } from './EventDraftCard'
import { localDateString, localDateToAllDayIso, type CalendarEventDraft } from '../../../shared/calendarEvent'
import { CLOUD_PROVIDER_META, cloudProviderForSentinel, isCloudProviderReady } from '../../../shared/llmBackend'
import { effectiveModuleModel } from '../../../shared/localServer'
import { visibleReason } from '../../../shared/emailVisibility'
import { buildAnswers, buildMailLabels } from '../../../shared/emailLabel'

const isMac = window.electronAPI.platform === 'darwin'

// URLs und E-Mail-Adressen im Klartext-Body anklickbar machen. Bewusst tolerant, aber
// ohne Satzzeichen am Ende in die URL zu ziehen.
const BODY_LINK_RE = /(https?:\/\/[^\s<>"']+)|(www\.[^\s<>"']+)|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g

function linkifyText(text: string, onLink: (href: string) => void): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  let last = 0
  let key = 0
  let m: RegExpExecArray | null
  BODY_LINK_RE.lastIndex = 0
  while ((m = BODY_LINK_RE.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index))
    const raw = m[0]
    const trail = raw.match(/[.,;:!?)\]}>"']+$/)?.[0] || ''
    const core = trail ? raw.slice(0, raw.length - trail.length) : raw
    const href = m[3] ? `mailto:${core}` : (m[2] ? `https://${core}` : core)
    nodes.push(
      <a key={`lnk-${key++}`} href={href} className="inbox-body-link" onClick={(e) => { e.preventDefault(); onLink(href) }}>{core}</a>
    )
    if (trail) nodes.push(trail)
    last = m.index + raw.length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

function base64ToUtf8(b64: string): string {
  try {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0))
    return new TextDecoder('utf-8').decode(bytes)
  } catch {
    return ''
  }
}

interface ParsedIcsEvent { title: string; startIso: string; durationMinutes: number; notes: string; allDay?: boolean; endDate?: string }

function parseIcsDate(value: string): Date | null {
  const m = value.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/)
  if (!m) return null
  const [, y, mo, d, hh, mi, ss, z] = m
  if (!hh) return new Date(+y, +mo - 1, +d, 0, 0, 0) // reines Datum
  if (z) return new Date(Date.UTC(+y, +mo - 1, +d, +hh, +mi, +(ss || '0')))
  // Ohne Z (auch bei TZID): als lokale Zeit interpretieren — pragmatisch, deckt Buchungssysteme ab.
  return new Date(+y, +mo - 1, +d, +hh, +mi, +(ss || '0'))
}

// Erstes VEVENT aus einer .ics-Datei in ein Kalender-Event übersetzen.
function parseIcsEvent(ics: string): ParsedIcsEvent | null {
  const unfolded = ics.replace(/\r?\n[ \t]/g, '') // RFC5545 line-unfolding
  const lines = unfolded.split(/\r?\n/)
  let inEvent = false
  const fields: Record<string, string> = {}
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { inEvent = true; continue }
    if (line === 'END:VEVENT') break
    if (!inEvent) continue
    const idx = line.indexOf(':')
    if (idx === -1) continue
    const left = line.slice(0, idx)
    const semi = left.indexOf(';')
    const name = (semi === -1 ? left : left.slice(0, semi)).toUpperCase()
    if (!(name in fields)) fields[name] = line.slice(idx + 1)
  }
  const decode = (s: string) => s.replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\')
  if (!fields['DTSTART']) return null
  const start = parseIcsDate(fields['DTSTART'])
  if (!start || isNaN(start.getTime())) return null
  let durationMinutes = 60
  if (fields['DTEND']) {
    const end = parseIcsDate(fields['DTEND'])
    if (end && !isNaN(end.getTime())) {
      const diff = Math.round((end.getTime() - start.getTime()) / 60000)
      if (diff > 0) durationMinutes = diff
    }
  }
  const title = decode(fields['SUMMARY'] || 'Termin')
  const loc = fields['LOCATION'] ? `Ort: ${decode(fields['LOCATION'])}` : ''
  const desc = fields['DESCRIPTION'] ? decode(fields['DESCRIPTION']) : ''
  const notes = [loc, desc].filter(Boolean).join('\n\n')

  // Ganztägig (DTSTART als reines Datum): Tage statt Minuten weitergeben. Vorher
  // wurde daraus ein Termin ab 00:00 Uhr, dessen Dauer der Kalender-Handler auf
  // 12 Stunden kappte — ein Zwei-Tage-Treffen stand als „0 bis 12 Uhr" im Kalender.
  if (/^\d{8}$/.test(fields['DTSTART'].trim())) {
    const startIso = localDateToAllDayIso(localDateString(start))
    if (!startIso) return null
    let endDate: string | undefined
    const end = fields['DTEND'] && /^\d{8}$/.test(fields['DTEND'].trim()) ? parseIcsDate(fields['DTEND']) : null
    if (end && !isNaN(end.getTime())) {
      // DTEND ist ausschließend: der letzte Tag ist der davor.
      const lastDay = localDateString(new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1, 12))
      if (lastDay > localDateString(start)) endDate = lastDay
    }
    return { title, startIso, durationMinutes: 60, notes, allDay: true, endDate }
  }
  return { title, startIso: start.toISOString(), durationMinutes, notes }
}

interface InboxPanelProps {
  onClose: () => void
}

export const InboxPanel: React.FC<InboxPanelProps> = ({ onClose }) => {
  const { t, language } = useTranslation()
  const { vaultPath } = useNotesStore()
  const {
    isFetching,
    isAnalyzing,
    fetchProgress,
    pendingBacklog,
    lastSendResult,
    clearLastSendResult,
    lastFetchErrors,
    clearFetchErrors,
    lastSuccessfulFetchAt,
    lastFetchedAt,
    drafts,
    openDraft,
    discardDraft,
    searchEmails,
    setSeen,
    removeLocalEmails,
    storeConflict,
    reloadAfterStoreConflict,
    analysisProgress,
    analysisError,
    clearAnalysisError,
    activeFilter,
    getFilteredEmails,
    setFilter,
    fetchEmails,
    selectedEmailId,
    setSelectedEmail,
    currentView,
    setCurrentView,
    startReply,
    startReplyAll,
    startForward,
    startNewEmail,
    setAiChatEmail,
    markReplyHandled,
    reanalyzeEmail
  } = useEmailStore()
  const { email: emailSettings } = useUIStore()
  const projectsRootFolder = useUIStore(s => s.projectsRootFolder)
  const projectRagEnabled = useIsModuleEnabled('project-rag')
  const ragEmbedModel = useUIStore(s => s.ollama.projectRagEmbeddingModel)
  const taskModelOverride = useUIStore(s => s.ollama.moduleModelOverrides?.['task-extraction'] || '')
  const globalModel = useUIStore(s => s.ollama.selectedModel || '')
  const llmBackend = useUIStore(s => s.ollama.backend)
  const openrouterSettings = useUIStore(s => s.ollama.openrouter)
  const llmbaseSettings = useUIStore(s => s.ollama.llmbase)
  // Semantisches Re-Ranking ambiger Projekt-Kandidaten (nur Sortierung, kein Auto-Assign).
  const [ambiguousRank, setAmbiguousRank] = useState<Record<string, number | null>>({})
  const projects = useProjectStatusStore(s => s.projects)
  const projectsLastLoadedAt = useProjectStatusStore(s => s.lastLoadedAt)
  const projectSynonyms = useProjectStatusStore(s => s.synonyms)
  const loadProjects = useProjectStatusStore(s => s.load)
  const loadAllSynonyms = useProjectStatusStore(s => s.loadAllSynonyms)
  const setEmailProject = useEmailStore(s => s.setEmailProject)

  const emails = useEmailStore(state => state.emails)
  const folders = useEmailStore(s => s.folders)
  const moveEmail = useEmailStore(s => s.moveEmail)
  const fetchAttachments = useEmailStore(s => s.fetchAttachments)
  const [searchQuery, setSearchQuery] = useState('')
  const [reminderStatus, setReminderStatus] = useState<Record<number, 'loading' | 'success' | 'error'>>({})
  const [showSummary, setShowSummary] = useState(false)
  const [showProjectDropdown, setShowProjectDropdown] = useState(false)
  const [showMoveDropdown, setShowMoveDropdown] = useState(false)
  const [moveStatus, setMoveStatus] = useState<'idle' | 'moving' | 'error'>('idle')
  const [moveError, setMoveError] = useState<string>('')
  // Body-Ansicht (Text mit klickbaren Links ↔ sanitisiertes HTML) + Anhang-Handling.
  const [bodyHtmlView, setBodyHtmlView] = useState(false)
  const [attachmentList, setAttachmentList] = useState<Array<{ filename: string; contentType: string; size: number; contentBase64: string | null; tooLarge: boolean }> | null>(null)
  const [attachmentError, setAttachmentError] = useState('')
  const [attachmentAction, setAttachmentAction] = useState<Record<number, 'busy' | 'done' | 'error'>>({})
  const [icsMsg, setIcsMsg] = useState('')
  // Terminvorschlag aus dem Mailtext. Entsteht erst auf Klick — der Modellaufruf
  // laeuft nicht bei jeder Mail mit, sondern nur wenn jemand ihn anfordert.
  const [eventDraft, setEventDraft] = useState<{ draft: CalendarEventDraft; problems: Array<{ field: string; message: string }> } | null>(null)
  const [eventBusy, setEventBusy] = useState(false)
  const [eventError, setEventError] = useState('')
  // Generation statt nur Boolean: Wechselt der Nutzer waehrend des Modellaufrufs
  // die Mail, darf die spaete Antwort nicht in der neuen Mail erscheinen.
  const eventRequestGeneration = useRef(0)
  // Platz fürs Lesen: Anhänge + Analyse-Details standardmäßig eingeklappt.
  // attachmentsExpanded wird pro Mail zurückgesetzt; analysisExpanded gilt für die Session
  // (wer die Details aufklappt, will sie meist auch bei der nächsten Mail sehen).
  const [attachmentsExpanded, setAttachmentsExpanded] = useState(false)
  const [analysisExpanded, setAnalysisExpanded] = useState(false)
  // Verlauf: zu, bis ihn jemand aufklappt; gilt dann wie die Analyse-Details für die Sitzung.
  const [threadOpen, setThreadOpen] = useState(false)

  // Body-/Anhang-State bei Mailwechsel zurücksetzen (sonst Leak aus der vorherigen Mail).
  useEffect(() => {
    eventRequestGeneration.current += 1
    setBodyHtmlView(false)
    setAttachmentList(null)
    setAttachmentError('')
    setAttachmentAction({})
    setIcsMsg('')
    setAttachmentsExpanded(false)
    setEventDraft(null)
    setEventBusy(false)
    setEventError('')
  }, [selectedEmailId])

  const openLink = useCallback((href: string) => {
    if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) {
      window.electronAPI.openExternal(href)
    }
  }, [])

  // Links im sanitisierten HTML-Body abfangen → immer extern öffnen, nie In-App-Navigation.
  const handleBodyHtmlClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = (e.target as HTMLElement).closest('a[href]') as HTMLAnchorElement | null
    if (!el) return
    e.preventDefault()
    openLink(el.getAttribute('href') || '')
  }, [openLink])

  const renderEmailBody = useCallback((email: EmailMessage) => {
    if (bodyHtmlView && email.bodyHtml) {
      return (
        <div
          className="inbox-body-html"
          onClick={handleBodyHtmlClick}
          dangerouslySetInnerHTML={{ __html: sanitizeEmailHtml(email.bodyHtml) }}
        />
      )
    }
    return <pre>{linkifyText(email.bodyText, openLink)}</pre>
  }, [bodyHtmlView, handleBodyHtmlClick, openLink])

  const renderBodyBlock = useCallback((email: EmailMessage) => (
    <div className="inbox-analysis-section">
      {email.bodyHtml && (
        <button
          className="inbox-bodyview-toggle"
          onClick={() => setBodyHtmlView(v => !v)}
          data-tooltip={bodyHtmlView ? t('inbox.detail.textView') : t('inbox.detail.htmlView')}
        >
          {bodyHtmlView ? t('inbox.detail.textView') : t('inbox.detail.htmlView')}
        </button>
      )}
      <div className="inbox-original-text">
        {renderEmailBody(email)}
      </div>
    </div>
  ), [bodyHtmlView, renderEmailBody, t])

  // Anhänge bei Bedarf vom Server nachladen (Inhalt wird beim Abruf nicht gespeichert).
  const ensureAttachments = useCallback(async () => {
    if (attachmentList) return attachmentList
    if (!selectedEmailId) return null
    setAttachmentError('')
    const res = await fetchAttachments(selectedEmailId)
    if (!res.success || !res.attachments) {
      setAttachmentError(res.error || t('inbox.detail.attachmentError'))
      return null
    }
    setAttachmentList(res.attachments)
    return res.attachments
  }, [attachmentList, selectedEmailId, fetchAttachments, t])

  const handleAttachment = useCallback(async (index: number, action: 'save' | 'calendar') => {
    setAttachmentAction(s => ({ ...s, [index]: 'busy' }))
    setIcsMsg('')
    setAttachmentError('')
    try {
      const list = await ensureAttachments()
      const att = list?.[index]
      if (!att || !att.contentBase64) {
        setAttachmentError(att?.tooLarge ? t('inbox.detail.attachmentTooLarge') : t('inbox.detail.attachmentError'))
        setAttachmentAction(s => ({ ...s, [index]: 'error' }))
        return
      }
      if (action === 'calendar') {
        const ev = parseIcsEvent(base64ToUtf8(att.contentBase64))
        if (!ev) {
          setAttachmentError(t('inbox.detail.icsParseError'))
          setAttachmentAction(s => ({ ...s, [index]: 'error' }))
          return
        }
        const r = await window.electronAPI.calendarCreateEvent(ev)
        if (r.success) {
          setIcsMsg(t('inbox.detail.icsAdded'))
          setAttachmentAction(s => ({ ...s, [index]: 'done' }))
        } else {
          setAttachmentError(r.error || t('inbox.detail.icsParseError'))
          setAttachmentAction(s => ({ ...s, [index]: 'error' }))
        }
      } else {
        const r = await window.electronAPI.emailSaveAttachment(att.filename, att.contentBase64)
        if (r.success) {
          setAttachmentAction(s => ({ ...s, [index]: 'done' }))
        } else if (r.canceled) {
          setAttachmentAction(s => { const n = { ...s }; delete n[index]; return n })
        } else {
          setAttachmentError(r.error || t('inbox.detail.attachmentError'))
          setAttachmentAction(s => ({ ...s, [index]: 'error' }))
        }
      }
    } catch (e) {
      setAttachmentError(e instanceof Error ? e.message : t('inbox.detail.attachmentError'))
      setAttachmentAction(s => ({ ...s, [index]: 'error' }))
    }
  }, [ensureAttachments, t])

  useEffect(() => {
    if (vaultPath && projectsRootFolder && projectsLastLoadedAt === null) {
      loadProjects(vaultPath, projectsRootFolder)
    }
  }, [vaultPath, projectsRootFolder, projectsLastLoadedAt, loadProjects])

  useEffect(() => {
    if (vaultPath && projects.length > 0) {
      loadAllSynonyms(vaultPath)
    }
  }, [vaultPath, projects, loadAllSynonyms])

  // Folder-Liste pro Account beim Öffnen des Panels einmal laden.
  const loadFolders = useEmailStore(s => s.loadFolders)
  const accountIds = useMemo(() => emailSettings.accounts.map(a => a.id), [emailSettings.accounts])
  useEffect(() => {
    for (const id of accountIds) {
      loadFolders(id).catch(() => { /* Fehler ist im Store gespeichert */ })
    }
  }, [accountIds, loadFolders])

  const filteredEmails = getFilteredEmails()
  const ownAddresses = useMemo(() => collectOwnAddresses(emailSettings.accounts), [emailSettings.accounts])
  const labelOf = useMemo(() => buildMailLabels(emails, ownAddresses), [emails, ownAddresses])
  const answered = useMemo(() => {
    const { of } = buildAnswers(emails, ownAddresses)
    return (mail: EmailMessage): boolean => of(mail) === 'me'
  }, [emails, ownAddresses])
  // Ein Symbol je Mail: was sie von mir will. Blass: eine Bitte in einer Kopie oder einem Verteiler.
  // Die Worte stehen im Hinweis.
  const mailSign = (email: EmailMessage): { hint: string; sign: React.ReactElement | null } => {
    const now = new Date()
    const label = labelOf(email, now)
    const reason = visibleReason(email, emailSettings.relevanceThreshold, answered, now)
    if (!label) {
      if (reason?.kind !== 'unchecked') return { hint: '', sign: null }
      const hint = `${t('inbox.reason.unchecked')}. ${t('inbox.reason.uncheckedHint')}`
      return { hint, sign: <span className="inbox-sign unchecked" role="img" aria-label={hint} title={hint} /> }
    }
    const direct = label.role === 'direct'
    const settled = label.state === 'answered' || label.state === 'team' || label.state === 'handled'
    const when = label.date ? new Date(`${label.date}T12:00:00`).toLocaleDateString(language === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short' }) : ''
    const words = label.role === 'direct' ? [] : [t(`inbox.label.${label.role}`)]
    if (direct || label.state !== 'read') words.push(t(!direct && label.state === 'reply' ? 'inbox.label.asks' : `inbox.label.${label.state}`))
    if (when) words.push(t('inbox.label.until', { when }))
    const below = reason?.kind === 'reply' || reason?.kind === 'due'
    const hint = [`${words.join(' · ').replace(/\.$/, '')}.`, t(`inbox.label.${label.role}Hint`), below ? t('inbox.reason.belowHint') : ''].filter(Boolean).join(' ')
    const icon = settled ? <IconCheck size={14} />
      : label.state === 'reply' ? <IconReply size={14} />
        : label.state === 'task' ? <IconTask size={direct ? 20 : 16} /> : null
    if (!icon && !when) return { hint, sign: null }
    return {
      hint,
      sign: (
        <span className={`inbox-sign ${settled ? 'settled' : direct ? label.state : 'aside'}`} role="img" aria-label={hint} title={hint}>
          {icon && <i>{icon}</i>}
          {when && <small>{when}</small>}
        </span>
      )
    }
  }

  // Suche: über ALLE Mails (alle Ordner, ohne Relevanz-/Ungelesen-Filter) in
  // Absender, Empfänger, Betreff und Text. Vorher nur Absender+Betreff der
  // bereits gefilterten Liste — eine gesendete Mail war damit unauffindbar.
  const isSearching = searchQuery.trim().length > 0
  const displayEmails = isSearching ? searchEmails(searchQuery) : filteredEmails
  const [showDrafts, setShowDrafts] = useState(false)

  const selectedEmail = selectedEmailId
    ? emails.find(e => e.id === selectedEmailId)
    : null

  const handleExtractEvent = useCallback(async () => {
    if (!selectedEmail) return
    const requestGeneration = ++eventRequestGeneration.current
    setEventBusy(true); setEventError(''); setEventDraft(null)
    try {
      // Exakt dieselbe Routing-Policy wie bei der Mail-Analyse: Der Tab-Wert kann
      // ein lokales Modell ODER ein Cloud-Sentinel sein. Ein Sentinel darf nie als
      // vermeintlicher Modellname an Ollama gehen.
      const analysisChoice = emailSettings.analysisModel?.trim() || ''
      const cloudProvider = cloudProviderForSentinel(analysisChoice)
      const cloudSettings = cloudProvider === 'openrouter'
        ? openrouterSettings
        : cloudProvider === 'llmbase'
          ? llmbaseSettings
          : undefined
      if (cloudProvider && !isCloudProviderReady(cloudSettings)) {
        setEventError(t('inbox.event.cloudUnavailable', { provider: CLOUD_PROVIDER_META[cloudProvider].label }))
        return
      }

      const localChoice = analysisChoice && !cloudProvider ? analysisChoice : ''
      const model = effectiveModuleModel({ backend: llmBackend, selected: globalModel, override: taskModelOverride, tabModel: localChoice })
      const cloud = cloudProvider && cloudSettings
        ? {
            provider: cloudProvider,
            model: cloudSettings.moduleModelOverrides?.['task-extraction']?.trim() || cloudSettings.model.trim(),
          }
        : null
      const now = new Date()
      const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
      const r = await window.electronAPI.emailExtractEvent({
        model,
        cloud,
        subject: selectedEmail.subject || '',
        body: selectedEmail.bodyText || '',
        from: selectedEmail.from?.address,
        todayIso,
      })
      if (requestGeneration !== eventRequestGeneration.current) return
      if (r.success && r.draft) setEventDraft({ draft: r.draft, problems: r.problems || [] })
      else if (r.noEvent) setEventError(t('inbox.event.noEvent'))
      else setEventError(r.error || t('inbox.event.failed'))
    } catch (e) {
      if (requestGeneration === eventRequestGeneration.current) {
        setEventError(e instanceof Error ? e.message : t('inbox.event.failed'))
      }
    } finally {
      if (requestGeneration === eventRequestGeneration.current) setEventBusy(false)
    }
  }, [selectedEmail, emailSettings.analysisModel, taskModelOverride, globalModel, llmBackend, openrouterSettings, llmbaseSettings, t])

  const projectMatches = useMemo(() => {
    if (!selectedEmail || projects.length === 0) return []
    return matchEmailToProjects(
      { subject: selectedEmail.subject, bodyText: selectedEmail.bodyText },
      projects,
      projectSynonyms
    )
  }, [selectedEmail, projects, projectSynonyms])

  // Konfidenz-Gate über das Roh-Match (Single-Source, geteilt mit dem Workflow-Runner).
  const projectGate = useMemo(() => gateProjectMatch(projectMatches), [projectMatches])

  // Aktives Projekt = User-Override falls gesetzt, sonst NUR bei hoher Konfidenz.
  // userProject === null bedeutet "explizit kein Projekt" → keine Auto-Anzeige.
  const activeProject = useMemo(() => {
    if (!selectedEmail) return null
    if (selectedEmail.userProject === null) return null
    if (selectedEmail.userProject) {
      const explicit = projects.find(p => p.folderRel === selectedEmail.userProject)
      if (explicit) return explicit
    }
    return projectGate.confidence === 'high' ? projectGate.top?.project || null : null
  }, [selectedEmail, projects, projectGate])

  // Kandidaten fürs Override-Dropdown: alle gematchten Projekte außer dem aktiven.
  const otherProjectCandidates = useMemo(() => {
    return projectMatches
      .map(m => m.project)
      .filter(p => !activeProject || p.folderRel !== activeProject.folderRel)
  }, [projectMatches, activeProject])

  const activeMatch = useMemo(() => {
    if (!activeProject) return null
    return projectMatches.find(m => m.project.folderRel === activeProject.folderRel) || null
  }, [projectMatches, activeProject])

  // Sichtbare Zustände (nur wenn kein Auto-Projekt zugeordnet ist und der User nicht
  // explizit "kein Projekt" gewählt hat).
  const autoCleared = selectedEmail?.userProject === null
  const showProjectSuggestion = !activeProject && !autoCleared && projectGate.confidence === 'low' && !!projectGate.top
  const showProjectAmbiguous = !activeProject && !autoCleared && projectGate.confidence === 'ambiguous' && projectGate.candidates.length > 0

  // Semantisches Re-Ranking NUR bei ambiger Lage: ordnet die Kandidatenliste per
  // bestehendem Projekt-Index um (kein Auto-Build, kein Sturm). Das Verdikt bleibt
  // 'ambiguous' — der User wählt weiterhin manuell. Identität/Gate unangetastet.
  useEffect(() => {
    if (!showProjectAmbiguous || !projectRagEnabled || !vaultPath || !selectedEmail) {
      setAmbiguousRank({})
      return
    }
    let cancelled = false
    const folderRels = projectGate.candidates.map(c => c.project.folderRel)
    const queryText = `${selectedEmail.subject || ''}\n${selectedEmail.bodyText || ''}`.trim()
    ;(async () => {
      try {
        const res = await window.electronAPI.projectRagRerankCandidates(vaultPath, queryText, folderRels, ragEmbedModel || 'bge-m3')
        if (cancelled || !res?.success) return
        const map: Record<string, number | null> = {}
        for (const r of res.ranking) map[r.folderRel] = r.score
        setAmbiguousRank(map)
      } catch {
        if (!cancelled) setAmbiguousRank({})
      }
    })()
    return () => { cancelled = true }
  }, [showProjectAmbiguous, projectRagEnabled, vaultPath, selectedEmail, projectGate, ragEmbedModel])

  // Kandidaten in Anzeige-Reihenfolge: bewertete (Score) zuerst absteigend,
  // unbewertete (kein Index) behalten ihre ursprüngliche relative Reihenfolge.
  const orderedAmbiguousCandidates = useMemo(() => {
    const cands = projectGate.candidates
    if (Object.keys(ambiguousRank).length === 0) return cands
    return cands
      .map((c, i) => ({ c, i, score: ambiguousRank[c.project.folderRel] }))
      .sort((a, b) => {
        const sa = a.score, sb = b.score
        if (sa == null && sb == null) return a.i - b.i
        if (sa == null) return 1
        if (sb == null) return -1
        return sb - sa
      })
      .map(x => x.c)
  }, [projectGate, ambiguousRank])
  const showProjectNone = !activeProject && !showProjectSuggestion && !showProjectAmbiguous

  useEffect(() => {
    setShowProjectDropdown(false)
    setShowMoveDropdown(false)
    setMoveStatus('idle')
    setMoveError('')
  }, [selectedEmailId])

  // Klick außerhalb schließt das Move-Dropdown.
  useEffect(() => {
    if (!showMoveDropdown) return
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (!target.closest('.inbox-move-wrapper')) {
        setShowMoveDropdown(false)
      }
    }
    window.addEventListener('mousedown', handler)
    return () => window.removeEventListener('mousedown', handler)
  }, [showMoveDropdown])

  // Folder-Liste für den "Verschieben"-Picker — kommt aus dem schon geladenen Folders-State
  // (FolderPicker triggert das auf Panel-Mount). Source-Folder rausfiltern + sortieren.
  const moveCandidates = useMemo(() => {
    if (!selectedEmail) return []
    const list = folders[selectedEmail.accountId] || []
    const source = selectedEmail.folder || 'INBOX'
    const SPECIAL_ORDER: Record<string, number> = {
      '\\Inbox': 0, '\\Drafts': 1, '\\Sent': 2, '\\Junk': 3, '\\Trash': 4, '\\Archive': 5, '\\All': 6
    }
    return list
      .filter(f => f.selectable !== false && f.path !== source)
      .sort((a, b) => {
        const aIsInbox = a.path === 'INBOX' || a.specialUse === '\\Inbox'
        const bIsInbox = b.path === 'INBOX' || b.specialUse === '\\Inbox'
        if (aIsInbox && !bIsInbox) return -1
        if (bIsInbox && !aIsInbox) return 1
        const aS = a.specialUse ? (SPECIAL_ORDER[a.specialUse] ?? 99) : 99
        const bS = b.specialUse ? (SPECIAL_ORDER[b.specialUse] ?? 99) : 99
        if (aS !== bS) return aS - bS
        return a.path.localeCompare(b.path, undefined, { sensitivity: 'base', numeric: true })
      })
  }, [selectedEmail, folders])

  // Papierkorb des Kontos — ohne erkannten Papierkorb gibt es keinen Löschen-Knopf.
  const trashFolder = useMemo(
    () => selectedEmail ? findTrashFolder(folders[selectedEmail.accountId]) : null,
    [selectedEmail, folders]
  )
  const [seenError, setSeenError] = useState('')
  const handleToggleSeen = useCallback(async (emailId: string, seen: boolean) => {
    if (!vaultPath) return
    setSeenError('')
    const res = await setSeen(vaultPath, emailId, seen)
    if (!res.success) {
      setSeenError(res.error || 'Markierung fehlgeschlagen')
      setTimeout(() => setSeenError(''), 5000)
    }
  }, [vaultPath, setSeen])
  const [confirmRemoveLocal, setConfirmRemoveLocal] = useState(false)
  const [confirmRemoveMissing, setConfirmRemoveMissing] = useState(false)
  useEffect(() => { setConfirmRemoveLocal(false) }, [selectedEmailId])
  const missingInView = useMemo(() => filteredEmails.filter(e => e.missingOnServer), [filteredEmails])

  const handleMove = useCallback(async (destination: string) => {
    if (!vaultPath || !selectedEmail) return
    setShowMoveDropdown(false)
    setMoveStatus('moving')
    setMoveError('')
    const result = await moveEmail(vaultPath, selectedEmail.id, destination)
    if (!result.success) {
      setMoveStatus('error')
      setMoveError(result.error || 'Fehler')
      setTimeout(() => { setMoveStatus('idle'); setMoveError('') }, 4000)
    } else {
      setMoveStatus('idle')
    }
  }, [vaultPath, selectedEmail, moveEmail])

  const handleOpenProjectStatus = useCallback((folderRel: string) => {
    const statusRel = `${folderRel}/_STATUS.md`
    const notesState = useNotesStore.getState()
    const note = notesState.getNoteByPath(statusRel)
    if (note) {
      notesState.selectNote(note.id)
      onClose()
      return
    }
    if (vaultPath) {
      window.electronAPI.showInFolder(`${vaultPath}/${statusRel}`).catch(() => {})
    }
  }, [vaultPath, onClose])

  const handlePickProject = useCallback(async (folderRel: string) => {
    if (!vaultPath || !selectedEmail) return
    await setEmailProject(vaultPath, selectedEmail.id, folderRel)
    setShowProjectDropdown(false)
    handleOpenProjectStatus(folderRel)
  }, [vaultPath, selectedEmail, setEmailProject, handleOpenProjectStatus])

  const handleClearProject = useCallback(async () => {
    if (!vaultPath || !selectedEmail) return
    await setEmailProject(vaultPath, selectedEmail.id, null)
    setShowProjectDropdown(false)
  }, [vaultPath, selectedEmail, setEmailProject])

  const handleRefresh = useCallback(async () => {
    if (!vaultPath || isFetching) return
    await fetchEmails(vaultPath, true)
  }, [vaultPath, isFetching, fetchEmails])

  // Erfolgsmeldung ohne Warnung verschwindet von selbst; MIT Warnung („nicht
  // unter Gesendet abgelegt") bleibt sie, bis der Nutzer sie wegklickt.
  useEffect(() => {
    if (!lastSendResult || lastSendResult.appendWarning || lastSendResult.localCopyPending) return
    const timer = setTimeout(clearLastSendResult, 5000)
    return () => clearTimeout(timer)
  }, [lastSendResult, clearLastSendResult])

  const accountLabel = useCallback((accountId: string) => {
    const acc = emailSettings.accounts.find(a => a.id === accountId)
    return acc ? (acc.name || acc.user) : accountId
  }, [emailSettings.accounts])

  const lastSuccessLabel = useCallback((accountId: string) => {
    const iso = lastSuccessfulFetchAt[accountId] || lastFetchedAt[accountId]
    if (!iso) return t('inbox.fetchNeverSucceeded')
    return t('inbox.fetchLastSuccess').replace('{time}', new Date(iso).toLocaleString())
  }, [lastSuccessfulFetchAt, lastFetchedAt, t])

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))

    if (days === 0) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    } else if (days === 1) {
      return 'Gestern'
    } else if (days < 7) {
      return date.toLocaleDateString([], { weekday: 'short' })
    }
    return date.toLocaleDateString([], { day: '2-digit', month: '2-digit' })
  }

  const getSentimentColor = (sentiment?: string) => {
    switch (sentiment) {
      case 'positive': return '#22c55e'
      case 'negative': return '#ef4444'
      case 'urgent': return '#f59e0b'
      default: return '#94a3b8'
    }
  }

  const getSentimentLabel = (sentiment?: string) => {
    switch (sentiment) {
      case 'positive': return t('inbox.sentiment.positive')
      case 'negative': return t('inbox.sentiment.negative')
      case 'urgent': return t('inbox.sentiment.urgent')
      default: return t('inbox.sentiment.neutral')
    }
  }

  const handleCreateReminder = useCallback(async (action: Record<string, unknown> | string, index: number) => {
    if (!selectedEmail) return
    setReminderStatus(prev => ({ ...prev, [index]: 'loading' }))

    try {
      let title: string
      let dueDate: string | undefined
      let dueTime: string | undefined

      if (typeof action === 'object' && action !== null) {
        title = String(action.action || action.beschreibung || '')
        const rawDate = String(action.date || action.datum || '')
        const rawTime = String(action.time || action.uhrzeit || '')
        dueDate = rawDate.match(/^\d{4}-\d{2}-\d{2}$/) ? rawDate : undefined
        const timeMatch = rawTime.match(/(\d{1,2}:\d{2})/)
        dueTime = timeMatch ? timeMatch[1] : undefined
      } else {
        title = String(action)
        const isoMatch = title.match(/(\d{4}-\d{2}-\d{2})/)
        dueDate = isoMatch ? isoMatch[1] : undefined
        const timeMatch = title.match(/(\d{1,2}:\d{2})/)
        dueTime = timeMatch ? timeMatch[1] : undefined
      }

      const notes = `Von: ${selectedEmail.from.name || selectedEmail.from.address}\nBetreff: ${selectedEmail.subject}`

      const result = await window.electronAPI.createAppleReminder({
        title: title.substring(0, 200),
        notes,
        dueDate,
        dueTime
      })

      setReminderStatus(prev => ({ ...prev, [index]: result.success ? 'success' : 'error' }))
    } catch {
      setReminderStatus(prev => ({ ...prev, [index]: 'error' }))
    }
  }, [selectedEmail])

  // View-Switcher Header (shared across all views) — geteilter PanelHeader (Karteikarten-Standard)
  const renderHeader = (showBack?: boolean, backAction?: () => void) => (
    <PanelHeader
      icon={
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect width="20" height="16" x="2" y="4" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      }
      title={t('inbox.title')}
      onBack={showBack ? backAction : undefined}
      backTitle={t('inbox.detail.back')}
      onClose={onClose}
      closeTitle={t('panel.close')}
      actions={
        <>
          <PanelHeaderButton
            className={currentView === 'compose' ? 'active' : ''}
            onClick={() => startNewEmail()}
            data-tooltip={t('inbox.compose')}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
            <span>{t('inbox.compose.short')}</span>
          </PanelHeaderButton>
          <PanelHeaderIconButton
            onClick={handleRefresh}
            disabled={isFetching}
            data-tooltip={t('inbox.refresh')}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={isFetching ? 'spinning' : ''}>
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
              <path d="M16 16h5v5" />
            </svg>
          </PanelHeaderIconButton>
        </>
      }
    />
  )

  // Compose view
  if (currentView === 'compose') {
    return (
      <>
        <div className="inbox-panel inbox-panel-compose-shell">
          {/* Zurück lässt das Schreibfenster offen — es ist eigenständig (ComposeWindow an der App). */}
          {renderHeader(true, () => setCurrentView(selectedEmailId ? 'detail' : 'list'))}
          <div className="inbox-compose-shell-empty">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
            <span>{t('inbox.compose')}</span>
          </div>
        </div>
      </>
    )
  }

  // AI Chat view
  if (currentView === 'aiChat') {
    return (
      <div className="inbox-panel">
        {renderHeader(true, () => setCurrentView(selectedEmailId ? 'detail' : 'list'))}
        <div className="inbox-panel-content" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <EmailAIChatView />
        </div>
      </div>
    )
  }

  // Detail view
  if (selectedEmail && currentView === 'detail') {
    return (
      <div className="inbox-panel">
        {renderHeader(true, () => { setSelectedEmail(null); setCurrentView('list') })}
        <div className="inbox-panel-content">
          <div className="inbox-email-detail">
            <div className="inbox-email-detail-header">
              <h3>{selectedEmail.subject}</h3>
              <div className="inbox-email-detail-meta">
                <span className="inbox-email-from">{selectedEmail.from.name || selectedEmail.from.address}</span>
                <span className="inbox-email-date">{formatDate(selectedEmail.date)}</span>
              </div>
              {selectedEmail.missingOnServer && (
                <div className="inbox-missing-badge" role="note">{t('inbox.missingOnServer')}</div>
              )}
              {(selectedEmail.to?.length > 0 || (selectedEmail.cc?.length ?? 0) > 0) && (
                <div className="inbox-email-to">
                  {selectedEmail.to?.length > 0 && (
                    <span>{t('inbox.detail.to')}: {selectedEmail.to.map(r => r.name || r.address).join(', ')}</span>
                  )}
                  {(selectedEmail.cc?.length ?? 0) > 0 && (
                    <span> · {t('inbox.detail.cc')}: {selectedEmail.cc!.map(r => r.name || r.address).join(', ')}</span>
                  )}
                </div>
              )}
              {/* Needs reply indicator */}
              {selectedEmail.analysis?.needsReply && !selectedEmail.analysis.replyHandled && (
                <div className={`inbox-needs-reply ${selectedEmail.analysis.replyUrgency || 'medium'}`}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 17 4 12 9 7" />
                    <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
                  </svg>
                  <span>{t(`inbox.needsReply.${selectedEmail.analysis.replyUrgency || 'medium'}`)}</span>
                </div>
              )}
              {selectedEmail.analysis?.replyHandled && (
                <div className="inbox-needs-reply handled">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>{t('inbox.markedHandled')}</span>
                </div>
              )}

              {/* Attachments: Inhalt wird on-demand vom Server geladen (siehe handleAttachment) */}
              {selectedEmail.hasAttachments && selectedEmail.attachmentNames && selectedEmail.attachmentNames.length > 0 && (
                <div className="inbox-attachment-info">
                  {/* Eingeklappt: eine Zeile mit Anzahl + Namen; Aktionen (Speichern/Kalender) erst nach Aufklappen */}
                  <button
                    type="button"
                    className="inbox-attachment-header inbox-attachment-toggle"
                    onClick={() => setAttachmentsExpanded(v => !v)}
                    aria-expanded={attachmentsExpanded}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                    </svg>
                    <span>{selectedEmail.attachmentNames.length} {t('inbox.detail.attachments')}</span>
                    {!attachmentsExpanded && (
                      <span className="inbox-attachment-names">{selectedEmail.attachmentNames.join(' · ')}</span>
                    )}
                    <svg
                      className={`inbox-collapse-chevron ${attachmentsExpanded ? 'is-open' : ''}`}
                      width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>
                  {attachmentsExpanded && (
                  <div className="inbox-attachment-list">
                    {selectedEmail.attachmentNames.map((name, i) => {
                      const loaded = attachmentList?.[i]
                      const displayName = loaded?.filename || name
                      const isIcs = /\.ics$/i.test(displayName) || !!loaded?.contentType?.toLowerCase().includes('calendar')
                      const status = attachmentAction[i]
                      const busy = status === 'busy'
                      return (
                        <div key={i} className="inbox-attachment-row">
                          <span className="inbox-attachment-name" title={displayName}>{displayName}</span>
                          <span className="inbox-attachment-actions">
                            {isIcs && isMac && (
                              <button
                                className="inbox-attachment-btn"
                                onClick={() => handleAttachment(i, 'calendar')}
                                disabled={busy}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              >
                                {status === 'done' ? <span>✓</span> : <IconCalendar size={12} />}
                                {t('inbox.detail.addToCalendar')}
                              </button>
                            )}
                            <button
                              className="inbox-attachment-btn"
                              onClick={() => handleAttachment(i, 'save')}
                              disabled={busy}
                            >
                              {busy ? '…' : '💾'} {t('inbox.detail.saveAttachment')}
                            </button>
                          </span>
                        </div>
                      )
                    })}
                  </div>
                  )}
                  {icsMsg && <div className="inbox-attachment-ok">{icsMsg}</div>}
                  {attachmentError && <div className="inbox-attachment-err">{attachmentError}</div>}
                </div>
              )}

              {/* Termin aus dem Mailtext — greift auch bei Mails OHNE .ics-Anhang,
                  wo Ort, Datum und Konferenzlink nur im Fliesstext stehen.
                  Der Auslöser sitzt unten in der Aktionsleiste; hier steht nur die
                  Prüfkarte, sobald ein Termin gefunden wurde. */}
              {eventDraft && (
                <EventDraftCard
                  draft={eventDraft.draft}
                  problems={eventDraft.problems}
                  onClose={() => setEventDraft(null)}
                />
              )}

              {/* Action buttons */}
              <div className="inbox-email-actions">
                <button className="inbox-action-btn inbox-action-btn--primary" onClick={() => startReply(selectedEmail)} data-tooltip={t('inbox.reply.tooltip')}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 17 4 12 9 7" />
                    <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
                  </svg>
                  <span className="inbox-action-label">{t('inbox.reply')}</span>
                </button>
                {(() => {
                  // Reply-All nur zeigen, wenn es außer dem Absender weitere Empfänger gibt
                  const { to, cc } = collectReplyAllRecipients(selectedEmail, collectOwnAddresses(emailSettings.accounts))
                  return to.length + cc.length > 1 ? (
                    <button className="inbox-action-btn" onClick={() => startReplyAll(selectedEmail)} data-tooltip={t('inbox.replyAll.tooltip')}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="7 17 2 12 7 7" />
                        <polyline points="12 17 7 12 12 7" />
                        <path d="M22 18v-2a4 4 0 0 0-4-4H7" />
                      </svg>
                      <span className="inbox-action-label">{t('inbox.replyAll')}</span>
                    </button>
                  ) : null
                })()}
                <button className="inbox-action-btn" onClick={() => startForward(selectedEmail)} data-tooltip={t('inbox.forward.tooltip')}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="15 17 20 12 15 7" />
                    <path d="M4 18v-2a4 4 0 0 1 4-4h12" />
                  </svg>
                  <span className="inbox-action-label">{t('inbox.forward')}</span>
                </button>
                <button className="inbox-action-btn" onClick={() => setAiChatEmail(selectedEmail.id)} data-tooltip={t('inbox.discuss.tooltip')}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                  <span className="inbox-action-label">{t('inbox.discuss')}</span>
                </button>
                {/* Termin: gehört zu den Mail-Aktionen, nicht in eine eigene Zeile darüber.
                    Dadurch klappt er bei schmalem Panel wie die Nachbarn auf das Icon zusammen. */}
                <button
                  className="inbox-action-btn"
                  onClick={handleExtractEvent}
                  disabled={eventBusy}
                  data-tooltip={t('inbox.event.tooltip')}
                >
                  {eventBusy ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="spinning">
                      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                    </svg>
                  ) : (
                    <IconCalendar size={14} />
                  )}
                  <span className="inbox-action-label">
                    {eventBusy ? t('inbox.event.searching') : t('inbox.event.create')}
                  </span>
                </button>
                {selectedEmail.analysis?.needsReply && (
                  <button
                    className="inbox-action-btn"
                    onClick={() => vaultPath && markReplyHandled(vaultPath, selectedEmail.id, !selectedEmail.analysis?.replyHandled)}
                    data-tooltip={selectedEmail.analysis?.replyHandled ? t('inbox.markUnhandled') : t('inbox.markHandled')}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span className="inbox-action-label">{selectedEmail.analysis?.replyHandled ? t('inbox.markUnhandled') : t('inbox.markHandled')}</span>
                  </button>
                )}
                {/* Gelesen/Ungelesen: eigenständige Aktion, wirkt auch auf dem Server. */}
                {(() => {
                  const isSeen = selectedEmail.flags.includes('\\Seen')
                  const label = isSeen ? t('inbox.markUnread') : t('inbox.markRead')
                  return (
                    <button
                      className="inbox-action-btn"
                      onClick={() => void handleToggleSeen(selectedEmail.id, !isSeen)}
                      data-tooltip={label}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="4" width="20" height="16" rx="2" />
                        {isSeen ? <path d="M2 8l10 6 10-6" /> : <circle cx="18" cy="8" r="3" fill="currentColor" stroke="none" />}
                      </svg>
                      <span className="inbox-action-label">{label}</span>
                    </button>
                  )
                })()}
                {/* Löschen = Verschieben in den erkannten Papierkorb. Rückgängig über „Verschieben". */}
                {trashFolder && selectedEmail.uid > 0 && !selectedEmail.missingOnServer && (selectedEmail.folder || 'INBOX') !== trashFolder.path && (
                  <button
                    className="inbox-action-btn inbox-action-btn--danger"
                    onClick={() => handleMove(trashFolder.path)}
                    disabled={moveStatus === 'moving'}
                    data-tooltip={t('inbox.delete.tooltip').replace('{folder}', trashFolder.name || trashFolder.path)}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                      <path d="M10 11v6M14 11v6" />
                      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                    </svg>
                    <span className="inbox-action-label">{t('inbox.delete')}</span>
                  </button>
                )}
                {/* Nur noch lokal: auf dem Server verschwunden oder nie dort (keine UID). */}
                {(selectedEmail.missingOnServer || (selectedEmail.uid === 0 && !selectedEmail.uidPending)) && !confirmRemoveLocal && (
                  <button
                    className="inbox-action-btn inbox-action-btn--danger"
                    onClick={() => setConfirmRemoveLocal(true)}
                    data-tooltip={t('inbox.removeLocal.tooltip')}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    </svg>
                    <span className="inbox-action-label">{t('inbox.removeLocal')}</span>
                  </button>
                )}
                {/* Move-to-folder */}
                {selectedEmail.uid > 0 && (
                  <div className="inbox-move-wrapper">
                    <button
                      className={`inbox-action-btn ${showMoveDropdown ? 'is-open' : ''}`}
                      onClick={() => setShowMoveDropdown(v => !v)}
                      disabled={moveStatus === 'moving' || moveCandidates.length === 0}
                      data-tooltip={moveCandidates.length === 0 ? t('inbox.move.noFolders') : t('inbox.move.tooltip')}
                    >
                      {moveStatus === 'moving' ? (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="spinning">
                          <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                        </svg>
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                          <polyline points="12 11 12 17" />
                          <polyline points="9 14 12 17 15 14" />
                        </svg>
                      )}
                      <span className="inbox-action-label">{t('inbox.move')}</span>
                    </button>
                    {showMoveDropdown && moveCandidates.length > 0 && (
                      <div className="inbox-move-dropdown" role="menu">
                        <div className="inbox-move-dropdown-header">{t('inbox.move.header')}</div>
                        {moveCandidates.map(f => {
                          const segs = f.path.split(f.delimiter || '/').filter(Boolean)
                          const display = f.path === 'INBOX' ? 'Inbox' : (segs[segs.length - 1] || f.path)
                          return (
                            <button
                              key={f.path}
                              type="button"
                              className="inbox-move-dropdown-item"
                              onClick={() => handleMove(f.path)}
                              title={f.path}
                            >
                              <span>{display}</span>
                              {f.path !== display && (
                                <span className="inbox-move-dropdown-path">{f.path}</span>
                              )}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
              {moveStatus === 'error' && (
                <div className="inbox-move-error" role="alert">{moveError}</div>
              )}
              {seenError && (
                <div className="inbox-move-error" role="alert">{seenError}</div>
              )}
              {confirmRemoveLocal && (
                <div className="inbox-remove-confirm" role="alert">
                  <span>{t('inbox.removeLocal.confirm')}</span>
                  <div className="inbox-remove-confirm-actions">
                    <button type="button" className="inbox-store-conflict-action" onClick={() => setConfirmRemoveLocal(false)}>{t('inbox.compose.keep')}</button>
                    <button
                      type="button"
                      className="inbox-store-conflict-action is-danger"
                      onClick={() => { if (vaultPath) void removeLocalEmails(vaultPath, [selectedEmail.id]); setConfirmRemoveLocal(false) }}
                    >
                      {t('inbox.removeLocal.yes')}
                    </button>
                  </div>
                </div>
              )}
              {eventError && (
                <div className="inbox-event-error" role="alert">{eventError}</div>
              )}
            </div>

            <EmailThread
              key={selectedEmail.id}
              mail={selectedEmail}
              emails={emails}
              open={threadOpen}
              onToggle={() => setThreadOpen(v => !v)}
              renderText={text => linkifyText(text, openLink)}
            />

            {selectedEmail.analysis && (() => {
              const criticalCategories = ['phishing', 'spam', 'scam', 'malware', 'betrug']
              const hasCritical = selectedEmail.analysis.categories.some(cat => {
                const catStr = (typeof cat === 'string' ? cat : String(cat)).toLowerCase()
                return criticalCategories.some(c => catStr.includes(c))
              })

              return (
                <div className={`inbox-email-analysis ${hasCritical ? 'inbox-analysis-critical' : ''}`}>
                  {hasCritical && (
                    <div className="inbox-critical-warning">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                        <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                      </svg>
                      <span>Kritisch — möglicher Phishing/Spam</span>
                    </div>
                  )}

                  {/* Kompaktzeile: Kernfakten (Relevanz, Sentiment, Projekt) in EINER Zeile —
                      die volle Analyse-Karte nur auf Klick. Der Platz gehört dem Mail-Text. */}
                  <button
                    type="button"
                    className="inbox-analysis-compact"
                    onClick={() => setAnalysisExpanded(v => !v)}
                    aria-expanded={analysisExpanded}
                    title={analysisExpanded ? t('inbox.detail.hideAnalysis') : t('inbox.detail.showAnalysis')}
                  >
                    <span className="inbox-relevance-dot" aria-hidden="true" />
                    <span className="inbox-analysis-compact-item">
                      {selectedEmail.analysis.relevanceScore}% {t('inbox.detail.relevance')}
                    </span>
                    <span className="inbox-analysis-compact-sep">·</span>
                    <span className="inbox-analysis-compact-item">
                      <span className="inbox-sentiment-dot" style={{ background: getSentimentColor(selectedEmail.analysis.sentiment) }} />
                      {getSentimentLabel(selectedEmail.analysis.sentiment)}
                    </span>
                    {activeProject && (
                      <>
                        <span className="inbox-analysis-compact-sep">·</span>
                        <span className="inbox-analysis-compact-item inbox-analysis-compact-project">
                          {activeProject.marker.project || activeProject.folderName}
                        </span>
                      </>
                    )}
                    {!activeProject && showProjectSuggestion && projectGate.top && (
                      <>
                        <span className="inbox-analysis-compact-sep">·</span>
                        <span className="inbox-analysis-compact-item">
                          {t('inbox.detail.suggestion')}: {projectGate.top.project.marker.project || projectGate.top.project.folderName}
                        </span>
                        {/* kein <button> im <button> — Spans mit role, Klick stoppt das Toggle */}
                        <span
                          role="button"
                          tabIndex={0}
                          className="inbox-project-suggestion-accept"
                          onClick={(e) => { e.stopPropagation(); if (projectGate.top) handlePickProject(projectGate.top.project.folderRel) }}
                          title={t('inbox.detail.acceptSuggestion')}
                        >✓</span>
                        <span
                          role="button"
                          tabIndex={0}
                          className="inbox-project-suggestion-dismiss"
                          onClick={(e) => { e.stopPropagation(); handleClearProject() }}
                          title={t('inbox.detail.dismissSuggestion')}
                        >×</span>
                      </>
                    )}
                    <svg
                      className={`inbox-collapse-chevron ${analysisExpanded ? 'is-open' : ''}`}
                      width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  {analysisExpanded && (
                  <>
                  {/* Petrol redesign (Claude Design): „Warum relevant"-Box — Accent-Dot +
                      Uppercase-Label + Score, Accent-subtle-Fläche, dann die Gründe. */}
                  <div className="inbox-relevance-box">
                    <div className="inbox-relevance-box-header">
                      <span className="inbox-relevance-dot" aria-hidden="true" />
                      <span className="inbox-relevance-label">{t('inbox.detail.relevance')}</span>
                      <span className="inbox-relevance-level">{selectedEmail.analysis.relevanceScore}%</span>
                    </div>
                    <div className="inbox-relevance-bar">
                      <div
                        className="inbox-relevance-fill"
                        style={{ width: `${selectedEmail.analysis.relevanceScore}%` }}
                      />
                    </div>
                    {selectedEmail.analysis.relevanceReasons && selectedEmail.analysis.relevanceReasons.length > 0 && (
                      <div className="inbox-relevance-reasons">
                        {selectedEmail.analysis.relevanceReasons.map((reason, i) => (
                          <span key={i} className="inbox-relevance-reason">{reason}</span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="inbox-analysis-row">
                    <span className="inbox-analysis-label">{t('inbox.detail.sentiment')}</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span className="inbox-sentiment-dot" style={{ background: getSentimentColor(selectedEmail.analysis.sentiment) }} />
                      {getSentimentLabel(selectedEmail.analysis.sentiment)}
                    </span>
                  </div>

                  {selectedEmail.analysis.model && (
                    <div className="inbox-analysis-row">
                      <span className="inbox-analysis-label">{t('inbox.detail.model')}</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
                        {selectedEmail.analysis.model}
                        <button
                          type="button"
                          onClick={() => vaultPath && reanalyzeEmail(vaultPath, selectedEmail.id)}
                          disabled={isAnalyzing || !vaultPath}
                          title={t('inbox.detail.reanalyzeHint')}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '2px 8px',
                            fontSize: '11px',
                            background: 'transparent',
                            border: '1px solid var(--border-color)',
                            borderRadius: '4px',
                            cursor: isAnalyzing ? 'wait' : 'pointer',
                            opacity: isAnalyzing ? 0.5 : 1
                          }}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <polyline points="23 4 23 10 17 10"/>
                            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
                          </svg>
                          {t('inbox.detail.reanalyze')}
                        </button>
                      </span>
                    </div>
                  )}

                  {projects.length > 0 && (
                    <div className="inbox-analysis-row">
                      <span className="inbox-analysis-label">{t('inbox.detail.project')}</span>
                      <div className="inbox-project-row">
                        {/* ZUGEORDNET: hohe Konfidenz oder manueller Override */}
                        {activeProject && (
                          <button
                            type="button"
                            className={`inbox-project-chip priority-${activeProject.marker.priority} ${selectedEmail.userProject ? 'is-user-set' : ''}`}
                            onClick={() => handleOpenProjectStatus(activeProject.folderRel)}
                            title={(() => {
                              const base = t('inbox.detail.openProjectStatus')
                              if (selectedEmail.userProject) return `${base}\n${t('inbox.detail.matchManual')}`
                              if (activeMatch && activeMatch.matchedTerms.length > 0) {
                                return `${base}\n${t('inbox.detail.matchedTerms')}: ${activeMatch.matchedTerms.join(', ')}`
                              }
                              return base
                            })()}
                          >
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                            </svg>
                            <span>{activeProject.marker.project || activeProject.folderName}</span>
                          </button>
                        )}

                        {/* VORSCHLAG: niedrige Konfidenz, nicht automatisch zugeordnet */}
                        {showProjectSuggestion && projectGate.top && (
                          <div className="inbox-project-suggestion">
                            <span
                              className="inbox-project-suggestion-label"
                              title={projectGate.top.matchedTerms.length > 0
                                ? `${t('inbox.detail.matchedTerms')}: ${projectGate.top.matchedTerms.join(', ')}`
                                : undefined}
                            >
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z" />
                              </svg>
                              {t('inbox.detail.suggestion')}: {projectGate.top.project.marker.project || projectGate.top.project.folderName}
                            </span>
                            <button
                              type="button"
                              className="inbox-project-suggestion-accept"
                              onClick={() => projectGate.top && handlePickProject(projectGate.top.project.folderRel)}
                              title={t('inbox.detail.acceptSuggestion')}
                            >✓</button>
                            <button
                              type="button"
                              className="inbox-project-suggestion-dismiss"
                              onClick={handleClearProject}
                              title={t('inbox.detail.dismissSuggestion')}
                            >×</button>
                          </div>
                        )}

                        {/* MEHRDEUTIG: mehrere Projekte gleichauf — bewusst keine Vorauswahl */}
                        {showProjectAmbiguous && (
                          <div className="inbox-project-ambiguous">
                            <span className="inbox-project-ambiguous-label">{t('inbox.detail.ambiguous')}</span>
                            {orderedAmbiguousCandidates.map(m => (
                              <button
                                key={m.project.folderRel}
                                type="button"
                                className={`inbox-project-chip is-candidate priority-${m.project.marker.priority}`}
                                onClick={() => handlePickProject(m.project.folderRel)}
                              >
                                <span>{m.project.marker.project || m.project.folderName}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {/* KEIN PROJEKT erkannt */}
                        {showProjectNone && (
                          <span className="inbox-project-none">{t('inbox.detail.noMatch')}</span>
                        )}

                        {/* Override-Dropdown — in ALLEN Zuständen erreichbar */}
                        <div className="inbox-project-dropdown-wrapper">
                          <button
                            type="button"
                            className="inbox-project-more-btn"
                            onClick={() => setShowProjectDropdown(v => !v)}
                            title={t('inbox.detail.otherProjects')}
                          >
                            {showProjectDropdown ? '×' : '+'} {activeProject ? t('inbox.detail.other') : t('inbox.detail.assignProject')}
                          </button>
                          {showProjectDropdown && (
                            <div className="inbox-project-dropdown" role="menu">
                              {otherProjectCandidates.length > 0 && (
                                <div className="inbox-project-dropdown-section">
                                  <div className="inbox-project-dropdown-heading">{t('inbox.detail.suggestions')}</div>
                                  {otherProjectCandidates.map(p => (
                                    <button
                                      key={p.folderRel}
                                      type="button"
                                      className="inbox-project-dropdown-item"
                                      onClick={() => handlePickProject(p.folderRel)}
                                    >
                                      {p.marker.project || p.folderName}
                                    </button>
                                  ))}
                                </div>
                              )}
                              {projects.some(p => (!activeProject || p.folderRel !== activeProject.folderRel) && !otherProjectCandidates.some(c => c.folderRel === p.folderRel)) && (
                                <div className="inbox-project-dropdown-section">
                                  <div className="inbox-project-dropdown-heading">{t('inbox.detail.allProjects')}</div>
                                  {projects
                                    .filter(p => (!activeProject || p.folderRel !== activeProject.folderRel) && !otherProjectCandidates.some(c => c.folderRel === p.folderRel))
                                    .map(p => (
                                      <button
                                        key={p.folderRel}
                                        type="button"
                                        className="inbox-project-dropdown-item"
                                        onClick={() => handlePickProject(p.folderRel)}
                                      >
                                        {p.marker.project || p.folderName}
                                      </button>
                                    ))}
                                </div>
                              )}
                              {(activeProject || selectedEmail.userProject !== null) && (
                                <div className="inbox-project-dropdown-section">
                                  <button
                                    type="button"
                                    className="inbox-project-dropdown-item is-clear"
                                    onClick={handleClearProject}
                                  >
                                    {t('inbox.detail.noProject')}
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                  </>
                  )}

                  {renderBodyBlock(selectedEmail)}

                  {selectedEmail.analysis.summary && (
                    <>
                      <button
                        className="inbox-original-toggle"
                        onClick={() => setShowSummary(!showSummary)}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          {showSummary ? (
                            <polyline points="18 15 12 9 6 15" />
                          ) : (
                            <polyline points="6 9 12 15 18 9" />
                          )}
                        </svg>
                        {showSummary ? t('inbox.detail.hideSummary') : t('inbox.detail.showSummary')}
                      </button>
                      {showSummary && (
                        <div className="inbox-analysis-section">
                          <h4>{t('inbox.detail.summary')}</h4>
                          <p dangerouslySetInnerHTML={{ __html: sanitizeHtml(
                            selectedEmail.analysis.summary
                              .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
                              .replace(/\*(.+?)\*/g, '<em>$1</em>')
                          ) }} />
                        </div>
                      )}
                    </>
                  )}

                  {selectedEmail.analysis.categories.length > 0 && (
                    <div className="inbox-analysis-row">
                      <span className="inbox-analysis-label">{t('inbox.detail.categories')}</span>
                      <div className="inbox-categories">
                        {selectedEmail.analysis.categories.map((cat, i) => {
                          const catStr = typeof cat === 'string' ? cat : String(cat)
                          const isCritical = criticalCategories.some(c => catStr.toLowerCase().includes(c))
                          return (
                            <span key={i} className={`inbox-category-tag ${isCritical ? 'inbox-category-critical' : ''}`}>{catStr}</span>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {selectedEmail.analysis.suggestedActions && selectedEmail.analysis.suggestedActions.length > 0 && (
                    <div className="inbox-analysis-section">
                      <h4>{t('inbox.detail.suggestedActions')}</h4>
                      <div className="inbox-actions-list">
                        {selectedEmail.analysis.suggestedActions.map((action, i) => {
                          const isObj = typeof action === 'object' && action !== null
                          const obj = isObj ? action as Record<string, unknown> : null
                          const text = obj ? String(obj.action || obj.beschreibung || '') : String(action)
                          const date = obj ? String(obj.date || obj.datum || '') : ''
                          const time = obj ? String(obj.time || obj.uhrzeit || '') : ''
                          const timeMatch = time.match(/(\d{1,2}:\d{2})/)
                          const status = reminderStatus[i]

                          if (!text || text === '{}') return null

                          return (
                            <div key={i} className="inbox-action-item">
                              <span className="inbox-action-text">{text}</span>
                              <div className="inbox-action-meta">
                                {date && date.match(/^\d{4}-\d{2}-\d{2}$/) && (
                                  <span className="inbox-action-date">
                                    {date}{timeMatch ? ` ${timeMatch[1]}` : ''}
                                  </span>
                                )}
                                {isMac && (
                                  <button
                                    className={`inbox-reminder-btn ${status || ''}`}
                                    onClick={() => handleCreateReminder(action, i)}
                                    disabled={status === 'loading' || status === 'success'}
                                    title={status === 'success' ? t('inbox.detail.reminderCreated') : status === 'error' ? t('inbox.detail.reminderFailed') : 'Apple Reminder'}
                                  >
                                    {status === 'loading' ? (
                                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="spinning">
                                        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                                      </svg>
                                    ) : status === 'success' ? (
                                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <polyline points="20 6 9 17 4 12" />
                                      </svg>
                                    ) : status === 'error' ? (
                                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                                      </svg>
                                    ) : (
                                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                                        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                                      </svg>
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )
            })()}

            {!selectedEmail.analysis && renderBodyBlock(selectedEmail)}

          </div>
        </div>
      </div>
    )
  }

  // List view (default)
  return (
    <div className="inbox-panel">
      {renderHeader()}

      {/* Folder picker (one per account) */}
      {emailSettings.accounts.length > 0 && (
        <FolderPicker
          onFolderChange={() => {
            if (vaultPath) fetchEmails(vaultPath, true)
          }}
        />
      )}

      {/* Filter Bar */}
      <div className="inbox-filter-bar">
        <input
          type="text"
          className="inbox-search"
          placeholder={t('inbox.search')}
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
        <label className="inbox-filter-checkbox">
          <input
            type="checkbox"
            checked={activeFilter.onlyRelevant || false}
            onChange={e => setFilter({ onlyRelevant: e.target.checked })}
          />
          <span>{t('inbox.onlyRelevant')}</span>
        </label>
      </div>
      {isSearching && (
        <div className="inbox-search-scope">{t('inbox.searchScope').replace('{n}', String(emails.length))}</div>
      )}
      {/* Entwürfe: automatisch gesichert, hier wieder aufnehmbar oder ausdrücklich zu löschen. */}
      {drafts.length > 0 && (
        <div className="inbox-drafts">
          <button type="button" className="inbox-drafts-toggle" onClick={() => setShowDrafts(v => !v)} aria-expanded={showDrafts}>
            {drafts.length === 1 ? t('inbox.drafts.one') : t('inbox.drafts.many').replace('{n}', String(drafts.length))}
            <span className="inbox-drafts-chevron">{showDrafts ? '▾' : '▸'}</span>
          </button>
          {showDrafts && (
            <div className="inbox-drafts-list">
              {drafts.map(d => (
                <div key={d.id} className="inbox-draft-row">
                  <button type="button" className="inbox-draft-open" onClick={() => { openDraft(d.id); setShowDrafts(false) }} title={t('inbox.drafts.open')}>
                    <span className="inbox-draft-subject">{d.compose.subject || t('inbox.sendResult.noSubject')}</span>
                    <span className="inbox-draft-meta">
                      {d.compose.to[0] ? `${t('inbox.detail.to')}: ${d.compose.to[0].name || d.compose.to[0].address}` : ''}
                      {d.compose.to[0] ? ' · ' : ''}{formatDate(d.updatedAt)}
                    </span>
                  </button>
                  <button type="button" className="inbox-banner-close" onClick={() => void discardDraft(d.id)} title={t('inbox.drafts.delete')}>✕</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Progress */}
      {isFetching && fetchProgress && (
        <div className="inbox-progress">
          <span>{fetchProgress.status}</span>
          {fetchProgress.total > 0 && (
            <div className="inbox-progress-bar">
              <div style={{ width: `${(fetchProgress.current / fetchProgress.total) * 100}%` }} />
            </div>
          )}
        </div>
      )}
      {/* Versandergebnis: lebt hier, nicht im Compose-Fenster — das ist nach
          Erfolg schon abgebaut. Vorher hatte die Warnung „gesendet, aber nicht
          unter Gesendet abgelegt" keinen sichtbaren Ort. */}
      {lastSendResult && (
        <div className={`inbox-send-result${lastSendResult.appendWarning || lastSendResult.localCopyPending ? ' has-warning' : ''}`} role="status">
          <div className="inbox-send-result-text">
            <strong>{t(lastSendResult.transport === 'graph' ? 'inbox.sendResult.handedToMicrosoft' : 'inbox.sendResult.sent').replace('{subject}', lastSendResult.subject || t('inbox.sendResult.noSubject'))}</strong>
            {lastSendResult.appendWarning && <span>{lastSendResult.appendWarning}</span>}
            {lastSendResult.localCopyPending && <span>{t('inbox.sendResult.localCopyPending')}</span>}
          </div>
          <button type="button" className="inbox-banner-close" onClick={clearLastSendResult} title={t('common.close')}>✕</button>
        </div>
      )}
      {/* Abruffehler je Konto: Passwort fehlt, Anmeldung abgelehnt, Zeitueberschreitung.
          Vorher stand danach „Abruf fertig, 0 neu" — auch wenn kein Konto erreichbar war. */}
      {!isFetching && lastFetchErrors.length > 0 && (
        <div className="inbox-fetch-errors" role="alert">
          <div className="inbox-fetch-errors-text">
            <strong>{t('inbox.fetchErrorsTitle')}</strong>
            {lastFetchErrors.map((e, i) => (
              <span key={`${e.accountId}-${e.folder}-${i}`}>
                {e.accountId ? `${accountLabel(e.accountId)}${e.folder && e.folder !== 'INBOX' ? ` (${e.folder})` : ''}: ` : ''}{e.error}
                {e.accountId ? ` — ${lastSuccessLabel(e.accountId)}` : ''}
              </span>
            ))}
          </div>
          <button type="button" className="inbox-banner-close" onClick={clearFetchErrors} title={t('common.close')}>✕</button>
        </div>
      )}
      {/* Auf dem Server verschwundene Mails: sichtbar behandeln, nie still loeschen. */}
      {!isSearching && missingInView.length > 0 && (
        <div className="inbox-missing-banner" role="status">
          <div className="inbox-missing-banner-text">
            <strong>
              {missingInView.length === 1
                ? t('inbox.missingBanner.one')
                : t('inbox.missingBanner.many').replace('{n}', String(missingInView.length))}
            </strong>
            <span>{confirmRemoveMissing ? t('inbox.missingBanner.confirm').replace('{n}', String(missingInView.length)) : t('inbox.missingBanner.hint')}</span>
          </div>
          {confirmRemoveMissing ? (
            <div className="inbox-remove-confirm-actions">
              <button type="button" className="inbox-store-conflict-action" onClick={() => setConfirmRemoveMissing(false)}>{t('inbox.compose.keep')}</button>
              <button
                type="button"
                className="inbox-store-conflict-action is-danger"
                onClick={() => { if (vaultPath) void removeLocalEmails(vaultPath, missingInView.map(e => e.id)); setConfirmRemoveMissing(false) }}
              >
                {t('inbox.removeLocal.yes')}
              </button>
            </div>
          ) : (
            <button type="button" className="inbox-store-conflict-action" onClick={() => setConfirmRemoveMissing(true)}>
              {t('inbox.missingBanner.remove')}
            </button>
          )}
        </div>
      )}
      {/* Rueckstand sichtbar machen: Frueher fielen gekappte Mails still weg. */}
      {!isFetching && pendingBacklog > 0 && (
        <div className="inbox-backlog-hint">{t('inbox.backlogPending').replace('{n}', String(pendingBacklog))}</div>
      )}
      {/* Schreibkonflikt: Ein zweites Geraet hat die Mailliste geaendert, unser
          Speichern wurde deshalb abgelehnt. Frueher haette hier eine Seite still
          verloren — jetzt bleibt der eigene Stand erhalten und der Nutzer
          entscheidet. Kein Automatismus: Neu laden verwirft Ungespeichertes. */}
      {storeConflict && (
        <div className="inbox-store-conflict" role="alert">
          <div className="inbox-store-conflict-text">
            <strong>{t('inbox.storeConflictTitle')}</strong>
            <span>{t('inbox.storeConflictBody')}</span>
          </div>
          <button
            type="button"
            className="inbox-store-conflict-action"
            title={t('inbox.storeConflictReloadHint')}
            onClick={() => { if (vaultPath) void reloadAfterStoreConflict(vaultPath) }}
          >
            {t('inbox.storeConflictReload')}
          </button>
        </div>
      )}
      {isAnalyzing && analysisProgress && (
        <div className="inbox-progress">
          <span>{t('inbox.analyzing')} {analysisProgress.current}/{analysisProgress.total}</span>
          <div className="inbox-progress-bar">
            <div style={{ width: `${(analysisProgress.current / analysisProgress.total) * 100}%` }} />
          </div>
        </div>
      )}
      {analysisError && (
        <div
          className="inbox-progress"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '8px',
            background: 'color-mix(in srgb, #e5484d 14%, var(--bg-secondary, transparent))',
            border: '1px solid color-mix(in srgb, #e5484d 35%, transparent)',
            borderRadius: '6px',
            padding: '8px 10px',
          }}
        >
          <span style={{ fontSize: '12px', lineHeight: 1.4, color: 'var(--text-primary)' }}>⚠️ {analysisError}</span>
          <button
            type="button"
            onClick={clearAnalysisError}
            title={t('common.close')}
            style={{
              flexShrink: 0,
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              fontSize: '14px',
              lineHeight: 1,
              padding: '2px',
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Email List */}
      <div className="inbox-panel-content">
        {displayEmails.length === 0 ? (
          <div className="inbox-empty">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect width="20" height="16" x="2" y="4" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
            {/* Bei aktiver Suche ist der Relevanz-Filter pausiert — „Keine relevanten
                E-Mails" wäre dort falsch und sah aus, als hätte die Suche gefiltert. */}
            {isSearching ? (
              <>
                <p>{t('inbox.noSearchResults').replace('{q}', searchQuery.trim())}</p>
                <span>{t('inbox.noSearchResultsHint')}</span>
              </>
            ) : (
              <>
                <p>{emailSettings.accounts.length === 0 ? t('inbox.empty') : (activeFilter.onlyRelevant ? t('inbox.noRelevant') : t('inbox.empty'))}</p>
                <span>{emailSettings.accounts.length === 0 ? t('inbox.emptyHint') : (activeFilter.onlyRelevant ? t('inbox.noRelevantHint') : '')}</span>
              </>
            )}
          </div>
        ) : (
          <div className="inbox-list">
            {displayEmails.map(email => {
              const { hint, sign } = mailSign(email)
              return (
              <div
                key={email.id}
                className={`inbox-email-item ${!email.flags.includes('\\Seen') ? 'unread' : ''} ${email.sent ? 'sent' : ''} ${email.missingOnServer ? 'missing' : ''} ${selectedEmailId === email.id ? 'selected' : ''}`}
                title={email.missingOnServer ? t('inbox.missingOnServer') : hint || undefined}
                onClick={() => {
                  setSelectedEmail(email.id)
                  setCurrentView('detail')
                  // Opt-in: Gelesen-Zeichen auch auf dem Server setzen.
                  if (emailSettings.markSeenOnOpen && vaultPath && !email.flags.includes('\\Seen')) {
                    void setSeen(vaultPath, email.id, true)
                  }
                }}
              >
                <div className="inbox-email-avatar">
                  {email.sent ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="22" y1="2" x2="11" y2="13" />
                      <polygon points="22 2 15 22 11 13 2 9 22 2" />
                    </svg>
                  ) : (
                    avatarInitial(email.from.name, email.from.address) || (
                      // Kein Buchstabe im Namen (z. B. Absender heißt nur „📬") — dann ein
                      // Symbol statt eines Zeichens, nie ein halbes Emoji.
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="4" width="20" height="16" rx="2" />
                        <path d="m22 7-10 6L2 7" />
                      </svg>
                    )
                  )}
                </div>
                <div className="inbox-email-content">
                  <div className="inbox-email-top">
                    <span className="inbox-email-sender">
                      {email.sent ? `An: ${email.to[0]?.name || email.to[0]?.address || ''}` : (email.from.name || email.from.address)}
                    </span>
                    <span className="inbox-email-time">{formatDate(email.date)}</span>
                  </div>
                  <div className="inbox-email-subject">{email.subject}</div>
                  <div className="inbox-email-snippet">{email.snippet}</div>
                </div>
                <div className="inbox-email-indicators">
                  {sign}
                  {email.hasAttachments && (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <title>{email.attachmentNames?.join(', ') || 'Anhang'}</title>
                      <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                    </svg>
                  )}
                  {email.analysis && (
                    <span
                      className="inbox-sentiment-dot"
                      style={{ background: getSentimentColor(email.analysis.sentiment) }}
                      title={getSentimentLabel(email.analysis.sentiment)}
                    />
                  )}
                </div>
              </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
