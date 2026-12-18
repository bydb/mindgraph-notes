// Lauf-Anzeige des Notiz-Agenten: Provenienz, Protokoll, Web-Herkunft,
// Ergebnis-Karten mit Vorschau und die Merken-Zeile.
//
// Aus AiActionBar herausgelöst, weil der Agent jetzt zwei Zuhause hat (Macher-Leiste
// unter der Notiz und Agent-Tab). Zwei Implementierungen derselben Karten wären
// zwei Orte für dieselben Fehler.

import { AgentAnswerText, planQuestionsOf } from './AgentAnswerText'
import { composePlanReply } from '../../../shared/agentPlanQuestions'
import { AgentRulesCheck } from './AgentRulesCheck'
import { useUIStore } from '../../stores/uiStore'
import { computerStepLabel } from '../../../shared/computerControl'
import { agentStepLabel } from '../../../shared/agentStepLabels'
import { useEffect, useMemo, useRef, useState } from 'react'
import { findPluginEditorClaim, isPluginResultFormat, needsExternalApp, type PluginEditorClaim } from '../../utils/resultFormats'
import { useTranslation } from '../../utils/translations'
import { ModelLogo } from '../Shared/ModelLogo'
import { SkillReferencePrompt } from './SkillReferencePrompt'
import type { AcceptOpenTarget, AgentRunUiState } from '../../stores/noteAgentStore'
import { contextGauge, type ContextSnapshot } from '../../../shared/contextBudget'
import type { McpRunProvenance } from '../../../shared/types'
import { endsWithQuestion } from '../../../shared/agentClosingQuestion'

export interface AgentPreviewResponse {
  success: boolean
  kind?: string
  binary?: boolean
  text?: string
  truncated?: boolean
  error?: string
}

interface Props {
  run: AgentRunUiState
  onCancel: () => void
  onAccept: (resultId: string, openAfter?: AcceptOpenTarget) => void
  onDiscard: (resultId: string) => void
  onPreview: (resultId: string) => Promise<AgentPreviewResponse>
  onDismiss: () => void
  onRemember: (text: string) => Promise<{ success: boolean; relPath?: string; error?: string }>
  /** Antwort auf die letzte Nachricht — setzt den Lauf mit allem bisher Gelesenen fort. */
  onContinue?: (answer: string) => Promise<boolean>
  /** Dazwischenreden: Hinweis an den laufenden Lauf — kommt vor dem nächsten Arbeitsschritt beim Agenten an. */
  onInterject?: (text: string) => Promise<{ ok: true } | { ok: false; code: string }>
}

/**
 * Abschlusstext eines Laufs. Der Store hält nur den Ausgang — übersetzt wird hier,
 * damit dieselbe Logik in beiden Oberflächen identisch aussieht.
 */
export function useAgentFinalText(run: AgentRunUiState): string {
  const { t } = useTranslation()
  if (run.phase !== 'review') return ''
  switch (run.outcome) {
    case 'evicted': return t('aiBar.agent.evicted')
    case 'cancelled': return t('aiBar.agent.cancelled')
    case 'error': return `${t('aiBar.agent.errorPrefix')}: ${run.errorText || '?'}`
    case 'ok':
      // Iterations-Limit sichtbar machen: sonst liest sich der letzte Modelltext
      // („Ich erstelle jetzt…") wie ein laufender Prozess, obwohl der Lauf vorbei ist.
      return [run.text, run.hitMaxIterations ? t('aiBar.agent.maxIterations') : ''].filter(Boolean).join('\n\n')
    default: return ''
  }
}

/** „m:ss" seit Laufstart — tickt jede Sekunde, solange der Lauf läuft. */
function useElapsedLabel(startedAt: number | null, running: boolean): string {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [running])
  if (!startedAt) return ''
  const total = Math.max(0, Math.floor((now - startedAt) / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/**
 * Aktive Plugin-Datei-Editoren (Endung → Plugin), nur geladen, wenn eine Karte ein Plugin-Format
 * trägt. Folgt Aktivieren/Abschalten von Plugins, damit Knopf und Hinweis nicht veralten.
 */
function usePluginEditorClaims(needed: boolean): PluginEditorClaim[] {
  const [claims, setClaims] = useState<PluginEditorClaim[]>([])
  useEffect(() => {
    if (!needed) return
    let cancelled = false
    const load = async (): Promise<void> => {
      try {
        const res = await window.electronAPI.pluginRenderers()
        if (cancelled) return
        setClaims(res.ok
          ? res.data.flatMap(d => d.fileEditors.flatMap(fe => fe.extensions.map(ext => ({
            pluginId: d.pluginId,
            editorId: fe.editorId,
            extension: ext.toLowerCase()
          }))))
          : [])
      } catch {
        if (!cancelled) setClaims([])
      }
    }
    void load()
    const off = window.electronAPI.onPluginRenderersChanged(() => { void load() })
    return () => {
      cancelled = true
      off()
    }
  }, [needed])
  return claims
}

/**
 * Kontext-Balken: wie voll der Arbeitsspeicher des Modells in diesem Lauf ist und was das
 * für den Lauf bedeutet. Die drei Stufen sind die Punkte, an denen der Lauf sich wirklich
 * anders verhält (shared/contextBudget.ts) — keine geschätzte „Qualität“.
 */
function ContextMeter({ context, running, turns, hitTurnLimit }: { context: ContextSnapshot; running: boolean; turns?: { used: number; max: number }; hitTurnLimit: boolean }) {
  const { t } = useTranslation()
  const locale = useUIStore(st => st.language) === 'en' ? 'en-US' : 'de-DE'
  const g = contextGauge(context)
  const percent = Math.round(g.usedShare * 100)
  const fmt = (n: number): string => Math.round(n).toLocaleString(locale)
  // Was an der Zahl unsicher ist, steht dabei — sonst täuscht der Balken Genauigkeit vor.
  const caveats = [
    !context.measured ? t('aiBar.agent.context.estimated') : '',
    context.source === 'assumed' ? t('aiBar.agent.context.windowAssumed') : '',
    context.source === 'catalog' ? t('aiBar.agent.context.windowCatalog') : '',
    context.source === 'server' ? t('aiBar.agent.context.windowServer') : ''
  ].filter(Boolean).join(' · ')
  // Vorne der Anteil, die Token-Zahlen als Zusatz: die nackten Zahlen sagten Laien nichts (Bedientest 12/2026).
  const label = `${t('aiBar.agent.context.label')}: ${percent} % ${t('aiBar.agent.context.usedWord')}`
  const tokenNote = `${fmt(context.used)} ${t('aiBar.agent.context.turnsOf')} ${fmt(context.window)} Token`
  return (
    <div className={`ai-bar-agent-context ai-bar-agent-context-${g.level}`}>
      <div className="ai-bar-agent-context-head">
        <span>{label}</span>
        <span className="ai-bar-agent-context-caveat">{[tokenNote, caveats].filter(Boolean).join(' · ')}</span>
      </div>
      <div
        className="ai-bar-agent-context-track"
        role="progressbar"
        aria-label={t('aiBar.agent.context.label')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        title={t('aiBar.agent.context.reserveTitle')}
      >
        <div className="ai-bar-agent-context-used" style={{ width: `${g.usedShare * 100}%` }} />
        <div className="ai-bar-agent-context-reserve" style={{ width: `${g.reserveShare * 100}%` }} />
      </div>
      {/* Zweite Grenze neben dem Platz: die Zahl der Modellaufrufe. Ohne sie endete ein Lauf
          bei grünem Balken scheinbar grundlos (real, 11.11.2026). */}
      {turns && (
        <div className="ai-bar-agent-context-turns" title={t('aiBar.agent.context.turnsHint')}>
          <span>{t('aiBar.agent.context.turns')} {turns.used} {t('aiBar.agent.context.turnsOf')} {turns.max}</span>
          <div className="ai-bar-agent-context-dots" aria-hidden="true">
            {Array.from({ length: turns.max }, (_, i) => (
              <span key={i} className={i < turns.used ? 'ai-bar-agent-context-dot ai-bar-agent-context-dot-used' : 'ai-bar-agent-context-dot'} />
            ))}
          </div>
        </div>
      )}
      <div className={hitTurnLimit ? 'ai-bar-agent-context-note ai-bar-agent-context-note-limit' : 'ai-bar-agent-context-note'}>
        {hitTurnLimit
          ? t('aiBar.agent.context.ended.turnLimit')
          : t(`aiBar.agent.context.${running ? 'running' : 'ended'}.${g.level}`)}
      </div>
    </div>
  )
}

export function AgentRunPanel({ run, onCancel, onAccept, onDiscard, onPreview, onDismiss, onRemember, onContinue, onInterject }: Props) {
  const { t } = useTranslation()
  const en = useUIStore(st => st.language) === 'en'
  const finalText = useAgentFinalText(run)
  // Ein Lauf mit lokalem 27B-Modell dauert real zehn Minuten. Ohne Uhr sieht das
  // wie ein Hänger aus; mit Uhr sieht man, dass etwas passiert und wie lange schon.
  const elapsed = useElapsedLabel(run.startedAt, run.phase === 'running')

  const pluginClaims = usePluginEditorClaims([...run.results, ...(run.earlier ?? [])].some(r => isPluginResultFormat(r.suggestedName)))

  // Antworten und weitermachen: nur nach einem erfolgreichen Lauf ohne Webrecherche (dort gilt
  // „genau ein Ergebnis“). Offene Karten zuerst entscheiden — der Folgelauf ersetzt die Anzeige.
  const [replyText, setReplyText] = useState('')
  const canContinue = !!onContinue && run.phase === 'review' && run.outcome === 'ok' && !run.webResearch
  // Karten früherer Durchgänge, die beim Antworten offen waren — weiter übernehmbar.
  const earlier = run.earlier ?? []
  const openCards = [...run.results, ...earlier].some(r => r.state === 'pending')
  // Das Feld wächst mit dem Text; „Größer“ gibt Platz für längere Antworten (mehrere Punkte, Stilvorgaben).
  const [replyLarge, setReplyLarge] = useState(false)
  // Arbeitsschritte sind eingeklappt: während des Laufs steht nur der jüngste da, danach nur die Zahl.
  const [stepsOpen, setStepsOpen] = useState(false)
  // Nach „Erst abstimmen“ ist die Antwort der nächste Schritt: Feld gleich groß zeigen.
  // Nicht nach einem Halt am Rundenlimit oder an der Kostengrenze: dann steht kein Entwurf da, und
  // „Passt so – bauen lassen“ würde etwas freigeben, das niemand gesehen hat (agy F24).
  const awaitsPlanAnswer = run.planFirst === true && run.phase === 'review' && run.outcome === 'ok' && !run.hitMaxIterations && !run.stoppedAtCostLimit
  useEffect(() => { if (awaitsPlanAnswer) setReplyLarge(true) }, [awaitsPlanAnswer])
  // Rückfragen mit Antworten zum Anklicken: je Frage höchstens eine Antwort, ein zweiter Klick nimmt sie zurück.
  const planQuestions = useMemo(
    () => (awaitsPlanAnswer && canContinue ? planQuestionsOf(run.text || '')?.questions ?? [] : []),
    [awaitsPlanAnswer, canContinue, run.text])
  const [picks, setPicks] = useState<Record<number, string>>({})
  const pickOption = (question: number, option: string) => setPicks(cur => {
    const next = { ...cur }
    if (next[question] === option) delete next[question]
    else next[question] = option
    return next
  })
  const pickedCount = planQuestions.filter(q => picks[q.number] && q.options.includes(picks[q.number])).length
  const replyRef = useRef<HTMLTextAreaElement>(null)
  const asksBack = run.outcome === 'ok' && endsWithQuestion(run.text || '')
  useEffect(() => {
    const el = replyRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }, [replyText, replyLarge, canContinue])
  // Dazwischenreden während des Laufs. Was beim Laufende noch nicht angekommen ist, wandert ins
  // Antwortfeld — der Nutzer soll nie ins Leere geschrieben haben.
  const [noteText, setNoteText] = useState('')
  const [noteError, setNoteError] = useState('')
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const waitingNotes = (run.interjections ?? []).filter(i => !i.delivered)
  // Sperren gegen doppeltes Enter/Doppelklick, solange der Aufruf läuft (agy F13).
  const sendingNote = useRef(false)
  const sendingReply = useRef(false)
  const shownRunId = useRef(run.runId)
  shownRunId.current = run.runId
  const submitNote = async () => {
    if (!onInterject || !noteText.trim() || sendingNote.current) return
    sendingNote.current = true
    try {
      const res = await onInterject(noteText.trim())
      if (res.ok) { setNoteText(''); setNoteError(''); return }
      setNoteError(t(res.code === 'too-long' ? 'aiBar.agent.noteTooLong' : res.code === 'too-many' ? 'aiBar.agent.noteTooMany' : res.code === 'too-late' ? 'aiBar.agent.noteTooLate' : 'aiBar.agent.noteNotRunning'))
    } finally { sendingNote.current = false }
  }
  // Neuer Lauf: angefangener Hinweis, Fehlertext und Feldgröße des vorigen bleiben nicht stehen.
  useEffect(() => {
    setNoteText('')
    setNoteError('')
    // Auch die angefangene Antwort: sie ginge sonst mit dem nächsten Lauf oder Tab hinaus (agy F25).
    // Läuft vor dem Vorbefüllen mit verpassten Hinweisen weiter unten.
    setReplyText('')
    // Nicht pauschal zuklappen: beim Wiederkommen in den Tab läuft dieser Effekt auch, und beim Abstimmen bleibt das Feld groß (agy F20).
    setReplyLarge(awaitsPlanAnswer)
    setStepsOpen(false)
    setPicks({})
  }, [run.runId])
  useEffect(() => {
    const el = noteRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }, [noteText, run.phase])
  const missedNotes = run.phase === 'review' ? waitingNotes.map(i => i.text) : []
  const missedKey = missedNotes.join('\n\n')
  const prefilledFor = useRef<string | null>(null)
  useEffect(() => {
    if (!missedKey || prefilledFor.current === run.runId) return
    prefilledFor.current = run.runId
    setReplyText(cur => (cur.trim() ? cur : missedKey))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missedKey, run.runId])
  // `agree`: der Knopf nach „Erst abstimmen“ geht auch ohne Eingabe und heißt dann „Passt so“.
  // Enter im leeren Feld tut das nicht — ein Bau-Durchgang soll nicht versehentlich starten.
  const submitReply = async (agree = false) => {
    if (!onContinue || sendingReply.current) return
    const composed = composePlanReply(planQuestions, picks, replyText, { question: t('aiBar.agent.planQuestionWord') })
    const text = composed || (agree && awaitsPlanAnswer ? t('aiBar.agent.replyPlanOkText') : '')
    if (!text) return
    sendingReply.current = true
    const sentFor = run.runId
    try {
      // Nur bei gestartetem Folgelauf leeren — sonst wäre die Antwort nach einer Ablehnung weg.
      // Und nur, wenn noch derselbe Lauf angezeigt wird: nach einem Tabwechsel gehören Feld und
      // Auswahl einem anderen Lauf (agy F25).
      if (await onContinue(text) && shownRunId.current === sentFor) { setReplyText(''); setPicks({}) }
    } finally { sendingReply.current = false }
  }
  const replyEmpty = !replyText.trim() && pickedCount === 0

  // Mitlernen (Stufe 3): Merksatz-Eingabe in der Review-Phase.
  const memoryEnabled = useUIStore(st => st.noteAgentMemoryEnabled)
  const [rememberText, setRememberText] = useState('')
  const [rememberFeedback, setRememberFeedback] = useState<{ kind: 'saved'; relPath: string } | { kind: 'error'; text: string } | null>(null)
  // true, sobald der Nutzer selbst getippt/geleert hat — dann überschreibt kein Vorschlag mehr.
  const rememberTouched = useRef(false)

  useEffect(() => {
    if (!run.rememberSuggestion || rememberTouched.current || rememberText.trim()) return
    setRememberText(run.rememberSuggestion)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.rememberSuggestion])

  // Neuer Lauf → Merken-Zeile zurücksetzen (sonst klebt der Vorschlag des Vorläufers).
  useEffect(() => {
    if (run.phase === 'running') {
      setRememberText('')
      setRememberFeedback(null)
      rememberTouched.current = false
    }
  }, [run.phase])

  const submitRemember = async () => {
    if (!rememberText.trim()) return
    const res = await onRemember(rememberText.trim())
    if (res.success) {
      setRememberText('')
      setRememberFeedback({ kind: 'saved', relPath: res.relPath || 'Skills/Agent-Gedächtnis.md' })
      setTimeout(() => setRememberFeedback(f => (f?.kind === 'saved' ? null : f)), 5000)
    } else {
      setRememberFeedback({ kind: 'error', text: res.error || t('aiBar.agent.rememberError') })
    }
  }

  // Vorschau-Zustand pro Ergebnis-Karte (lazy geladen, gecacht bis Dismiss).
  const [previews, setPreviews] = useState<Record<string, { open: boolean; loading: boolean; text?: string; binary?: boolean; truncated?: boolean; error?: string }>>({})

  const togglePreview = async (resultId: string) => {
    const cur = previews[resultId]
    if (cur?.open) {
      setPreviews(p => ({ ...p, [resultId]: { ...cur, open: false } }))
      return
    }
    if (cur && !cur.loading) {
      setPreviews(p => ({ ...p, [resultId]: { ...cur, open: true } }))
      return
    }
    setPreviews(p => ({ ...p, [resultId]: { open: true, loading: true } }))
    const res = await onPreview(resultId)
    setPreviews(p => ({
      ...p,
      [resultId]: {
        open: true,
        loading: false,
        text: res.text,
        binary: res.binary,
        truncated: res.truncated,
        error: res.success ? undefined : (res.error || '?')
      }
    }))
  }

  // Im Agent-Tab steht das Ergebnis unter dem Auftragsformular und damit oft unter dem
  // sichtbaren Bereich: sobald der Lauf fertig ist, die erste Ergebniskarte samt Knöpfen
  // ins Bild holen. In der Macher-Leiste scrollt das Feld selbst — dort nichts tun.
  const rootRef = useRef<HTMLDivElement>(null)
  const inReview = run.phase === 'review'
  // Nur beim Übergang vom laufenden zum fertigen Lauf, nicht bei jedem Zurückkehren in den Tab (agy F06).
  const sawRunning = useRef(run.phase === 'running')
  useEffect(() => {
    if (run.phase === 'running') { sawRunning.current = true; return }
    const root = rootRef.current
    if (!inReview || !sawRunning.current || !root || !root.closest('.agent-view')) return
    sawRunning.current = false
    const target = root.querySelector('.ai-bar-agent-card') ?? root
    target.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [inReview, run.phase])

  if (run.phase === 'idle') return null

  return (
    <div className="ai-bar-agent" ref={rootRef}>
      {run.shellAccess && <div className="ai-bar-cloud-hint">{t('aiBar.shell.runHint')}</div>}
      {run.computerAccess && <div className="ai-bar-cloud-hint">{t('aiBar.computer.runHint')}</div>}
      {/* Provenienz: Modell + Datenweg des Laufs (analog zum Block-Diff-Kopf) */}
      {run.model && (
        <div className="ai-bar-agent-prov" title={run.model}>
          <ModelLogo model={run.model} size={13} />
          <span className="ai-bar-agent-prov-model">{run.model}</span>
          <span className="ai-bar-agent-prov-route">
            {/* Laufbefund aus dem Main (lokal nur nach Prüfung, Ollama-Cloud als Cloud) —
                vorher galt alles ohne cloudLabel als „lokal“. */}
            · {run.route
              ? run.route.kind === 'cloud'
                ? `${t('aiBar.agent.provCloud')} (${run.route.providerLabel})`
                : run.route.kind === 'local'
                  ? t('aiBar.agent.provLocal')
                  : t('aiBar.agent.provUnverified')
              : run.cloudLabel ? `${t('aiBar.agent.provCloud')} (${run.cloudLabel})` : t('aiBar.agent.provLocal')}
          </span>
        </div>
      )}
      {run.followUp && (
        <div className="ai-bar-agent-followup">{t('aiBar.agent.followUpLabel')}: {run.followUp}</div>
      )}
      {run.context && <ContextMeter context={run.context} running={run.phase === 'running'} turns={run.turns} hitTurnLimit={run.phase !== 'running' && run.hitMaxIterations} />}
      {run.steps.length > 0 && (
        <div className="ai-bar-agent-steps">
          <button type="button" className="ai-bar-agent-steps-toggle" aria-expanded={stepsOpen} onClick={() => setStepsOpen(o => !o)}>
            <span className={`ai-bar-agent-steps-caret ${stepsOpen ? 'is-open' : ''}`} aria-hidden="true" />
            {t('aiBar.agent.stepsTitle')} · {run.steps.length}
            <span className="ai-bar-agent-steps-action">{t(stepsOpen ? 'aiBar.agent.stepsHide' : 'aiBar.agent.stepsShow')}</span>
          </button>
          {(stepsOpen ? run.steps : run.phase === 'running' ? run.steps.slice(-1) : []).map(s => (
            <div key={s.seq} className="ai-bar-agent-step" style={s.skill === 'shell_execute' || s.skill.startsWith('mcp__') ? { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: 240, overflowY: 'auto' } : undefined} title={s.skill}>{s.seq}. {computerStepLabel(s.skill, en ? 'en' : 'de') ?? agentStepLabel(s.skill, en ? 'en' : 'de') ?? s.skill}{s.summary ? ` — ${s.summary}` : ''}</div>
          ))}
        </div>
      )}
      {run.phase === 'running' && (
        <div className="ai-bar-agent-row">
          <span className="ai-bar-agent-working">
            {t('aiBar.agent.working')}{elapsed ? ` ${t('aiBar.agent.elapsed')} ${elapsed}` : ''}
            {run.steps.length > 0 ? ` · ${run.steps.length} ${t('aiBar.agent.stepsLabel')}` : ''}
          </span>
          <button type="button" className="ai-bar-cancel" onClick={onCancel}>{t('aiBar.cancel')}</button>
        </div>
      )}
      {run.phase === 'running' && onInterject && (
        <div className="ai-bar-agent-reply ai-bar-agent-note">
          <div className="ai-bar-agent-reply-head">
            <span className="ai-bar-agent-reply-title">{t('aiBar.agent.noteTitle')}</span>
          </div>
          <textarea
            ref={noteRef}
            className="ai-bar-context-search ai-bar-agent-reply-input"
            rows={2}
            placeholder={t('aiBar.agent.notePlaceholder')}
            value={noteText}
            onChange={e => { setNoteText(e.target.value); setNoteError('') }}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submitNote() }
            }}
          />
          <div className="ai-bar-agent-reply-foot">
            <span className="ai-bar-agent-reply-hint">{noteError || t('aiBar.agent.noteHint')}</span>
            <button type="button" className="ai-bar-send" onClick={() => void submitNote()} disabled={!noteText.trim()}>
              {t('aiBar.agent.noteSend')}
            </button>
          </div>
          {waitingNotes.map((n, i) => (
            <div key={i} className="ai-bar-agent-note-waiting">{t('aiBar.agent.noteWaiting')}: {n.text}</div>
          ))}
        </div>
      )}
      {run.phase === 'review' && (
        <>
          {finalText && (run.outcome === 'ok'
            ? <AgentAnswerText text={finalText} plan={awaitsPlanAnswer} choose={awaitsPlanAnswer && canContinue ? { picks, onPick: pickOption } : undefined} />
            : <div className="ai-bar-agent-text">{finalText}</div>)}
          {missedNotes.length > 0 && (
            <div className="ai-bar-agent-note-missed">
              {t(canContinue ? 'aiBar.agent.noteMissed' : 'aiBar.agent.noteMissedNoReply')}
              {missedNotes.map((n, i) => <div key={i} className="ai-bar-agent-note-waiting">{n}</div>)}
            </div>
          )}
          {canContinue && (
            <div className={replyLarge ? 'ai-bar-agent-reply ai-bar-agent-reply-large' : 'ai-bar-agent-reply'}>
              <div className="ai-bar-agent-reply-head">
                <span className="ai-bar-agent-reply-title">
                  {t(awaitsPlanAnswer ? 'aiBar.agent.replyTitlePlan' : asksBack ? 'aiBar.agent.replyTitleQuestion' : 'aiBar.agent.replyTitle')}
                </span>
                <button type="button" className="agent-card-link-btn" aria-expanded={replyLarge} onClick={() => setReplyLarge(v => !v)}>
                  {t(replyLarge ? 'aiBar.agent.replyShrink' : 'aiBar.agent.replyEnlarge')}
                </button>
              </div>
              <textarea
                ref={replyRef}
                className="ai-bar-context-search ai-bar-agent-reply-input"
                rows={replyLarge ? 8 : 2}
                placeholder={t(planQuestions.some(q => q.options.length > 0) ? 'aiBar.agent.replyPlaceholderPicks' : awaitsPlanAnswer ? 'aiBar.agent.replyPlaceholderPlan' : 'aiBar.agent.replyPlaceholder')}
                value={replyText}
                onChange={e => setReplyText(e.target.value)}
                onKeyDown={e => {
                  // Enter sendet, Umschalt+Enter macht eine neue Zeile; nicht während einer Zeicheneingabe (IME).
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submitReply() }
                }}
              />
              <div className="ai-bar-agent-reply-foot">
                <span className="ai-bar-agent-reply-hint">
                  {pickedCount > 0 ? `${t('aiBar.agent.replyPicked')}: ${pickedCount} · ` : ''}{openCards ? t('aiBar.agent.replyKeepsCards') : t('aiBar.agent.replyKeys')}
                </span>
                <button type="button" className="ai-bar-send" onClick={() => void submitReply(true)} disabled={replyEmpty && !awaitsPlanAnswer}>
                  {t(awaitsPlanAnswer ? (replyEmpty ? 'aiBar.agent.replyPlanOk' : 'aiBar.agent.replyBuild') : 'aiBar.agent.reply')}
                </button>
              </div>
            </div>
          )}
          {/* Webrecherche-Provenienz: „N Suchen · M Seiten" inkl. Fehlversuchen (P1-1). */}
          {run.web && (run.web.searchCount > 0 || run.web.fetchCount > 0) && (
            <div className="ai-bar-agent-web">
              <div className="ai-bar-agent-web-summary">
                {run.web.searchCount} {t('aiBar.web.searchesLabel')} · {run.web.fetchCount} {t('aiBar.web.pagesLabel')}
              </div>
              {run.web.queries.map((q, i) => (
                <div key={`q${i}`} className="ai-bar-agent-web-item">
                  {t('aiBar.web.searchItem')}: „{q.query}"{q.status !== 'ok' ? ` (${t('aiBar.web.failed')})` : ''}
                </div>
              ))}
              {run.web.fetches.map((f, i) => (
                <div key={`f${i}`} className="ai-bar-agent-web-item" title={f.url}>
                  {t('aiBar.web.pageItem')}: {f.title || f.url}{f.browserOnly ? ` (${t('aiBar.web.browserOnly')})` : f.status !== 'ok' ? ` (${t('aiBar.web.failed')})` : f.partial ? ` (${t('aiBar.web.partial')})` : ''}
                  {/* Nicht lesbare Händlersuche: ein Klick zur Seite im System-Browser (Codex F18). */}
                  {f.browserOnly && /^https?:\/\//i.test(f.url) && (
                    <>{' '}<button type="button" className="agent-card-link-btn" onClick={() => void window.electronAPI.openExternal(f.url)}>{t('aiBar.web.open')}</button></>
                  )}
                </div>
              ))}
            </div>
          )}
          {run.mcp && <McpProvenanceBlock mcp={run.mcp} />}
          {run.rules && run.results.length > 0 && <AgentRulesCheck status={run.rules} />}
          {[...run.results, ...earlier].map(r => (
            <div key={r.resultId} className="ai-bar-agent-card">
              {r.fromRunId && <div className="ai-bar-agent-card-earlier">{t('aiBar.agent.earlierCard')}</div>}
              <div className="ai-bar-agent-card-head">
                <span className="ai-bar-agent-card-name" title={r.suggestedName}>{r.suggestedName}</span>
                <span className="ai-bar-agent-card-meta">{r.summary}</span>
              </div>
              {r.sources.length > 0 && (
                <div className="ai-bar-agent-card-sources">{t('aiBar.agent.sources')}: {r.sources.join(', ')}</div>
              )}
              {/* Vorschau vor der Entscheidung: exakt der Inhalt, der bei
                  „Übernehmen" in den Vault geschrieben würde. */}
              {r.state === 'pending' && previews[r.resultId]?.open && (
                <div className="ai-bar-agent-preview">
                  {previews[r.resultId].loading ? (
                    <span className="ai-bar-agent-preview-loading">…</span>
                  ) : previews[r.resultId].error ? (
                    <span className="ai-bar-context-error">{previews[r.resultId].error}</span>
                  ) : previews[r.resultId].binary ? (
                    <span className="ai-bar-agent-preview-binary">{t('aiBar.agent.previewBinary')}</span>
                  ) : (
                    <>
                      {isPluginResultFormat(r.suggestedName) && (
                        <div className="ai-bar-agent-preview-label">{t('aiBar.agent.previewSource')}</div>
                      )}
                      <pre>{previews[r.resultId].text}</pre>
                      {previews[r.resultId].truncated && (
                        <div className="ai-bar-agent-preview-truncated">{t('aiBar.agent.previewTruncated')}</div>
                      )}
                    </>
                  )}
                </div>
              )}
              {r.state === 'pending' ? (
                <div className="ai-bar-agent-card-actions">
                  <button type="button" className="ai-bar-cancel ai-bar-agent-preview-btn" onClick={() => void togglePreview(r.resultId)}>
                    {previews[r.resultId]?.open ? t('aiBar.agent.previewHide') : t('aiBar.agent.preview')}
                  </button>
                  <button type="button" className="ai-bar-cancel" onClick={() => onDiscard(r.resultId)}>{t('aiBar.discard')}</button>
                  {needsExternalApp(r.suggestedName) && (
                    <button type="button" className="ai-bar-cancel" onClick={() => onAccept(r.resultId, true)}>
                      {t('aiBar.agent.acceptAndOpen')}
                    </button>
                  )}
                  {(() => {
                    const claim = isPluginResultFormat(r.suggestedName) ? findPluginEditorClaim(r.suggestedName, pluginClaims) : null
                    return claim ? (
                      <button type="button" className="ai-bar-cancel" onClick={() => onAccept(r.resultId, { pluginId: claim.pluginId, editorId: claim.editorId })}>
                        {t('aiBar.agent.acceptAndOpenInApp')}
                      </button>
                    ) : null
                  })()}
                  <button type="button" className="ai-bar-send" onClick={() => onAccept(r.resultId)}>{t('aiBar.agent.accept')}</button>
                </div>
              ) : (
                <div className="ai-bar-agent-card-state">
                  {r.state === 'accepted' ? `${t('aiBar.agent.accepted')}: ${r.finalName || r.suggestedName}` : t('aiBar.agent.discardedState')}
                </div>
              )}
              {/* Einbettungszeile erst nach dem Übernehmen, aus dem echten Pfad: der Name kann sich
                  dabei ändern (Codex F14), und der volle Pfad trifft auch bei Namensdoppeln. */}
              {r.state === 'accepted' && r.finalRelPath && isPluginResultFormat(r.finalRelPath) && (
                <div className="ai-bar-agent-card-hint">
                  {t('aiBar.agent.embedLine')} <code className="ai-bar-agent-embed-line">{`![[${r.finalRelPath}]]`}</code>
                </div>
              )}
              {r.state === 'pending' && isPluginResultFormat(r.suggestedName) && !findPluginEditorClaim(r.suggestedName, pluginClaims) && (
                <div className="ai-bar-agent-card-hint">{t('aiBar.agent.excalidrawNoPlugin')}</div>
              )}
              {r.error && <div className="ai-bar-context-error">{r.error}</div>}
            </div>
          ))}
          {/* Zeitbilanz: Referenzzeit des Skills erfragen, sobald alle Karten entschieden sind */}
          <SkillReferencePrompt run={run} />
          {/* Mitlernen (Stufe 3): bestätigter Merksatz → Agent-Gedächtnis-Notiz. Nur bei eingeschaltetem
              Gedächtnis (Einstellungen → KI, Standard aus) — das Feld nach jedem Lauf empfand der Nutzer als störend. */}
          {memoryEnabled && (<>
          <div className="ai-bar-agent-remember">
            <input
              className="ai-bar-context-search"
              placeholder={t('aiBar.agent.rememberPlaceholder')}
              value={rememberText}
              onChange={e => { rememberTouched.current = true; setRememberText(e.target.value); if (rememberFeedback?.kind === 'error') setRememberFeedback(null) }}
              onKeyDown={e => { if (e.key === 'Enter') void submitRemember() }}
            />
            <button type="button" className="ai-bar-cancel" onClick={() => void submitRemember()} disabled={!rememberText.trim()}>
              {t('aiBar.agent.remember')}
            </button>
          </div>
          {rememberFeedback?.kind === 'saved' && (
            <div className="ai-bar-agent-remember-saved">&#10003; {t('aiBar.agent.remembered')} — {rememberFeedback.relPath}</div>
          )}
          {rememberFeedback?.kind === 'error' && (
            <div className="ai-bar-context-error">{rememberFeedback.text}</div>
          )}
          </>)}
          <div className="ai-bar-agent-row">
            <span />
            <button type="button" className="ai-bar-cancel" onClick={onDismiss}>{t('aiBar.agent.close')}</button>
          </div>
        </>
      )}
    </div>
  )
}


/**
 * Externe Werkzeuge (MCP): was im Lauf wirklich lief, inkl. Fehlversuchen, gekürzter und
 * gedeckelter Aufrufe (E12). Gleiche Optik wie die Web-Herkunft — lokal, nie gesendet.
 */
function McpProvenanceBlock({ mcp }: { mcp: McpRunProvenance }) {
  const en = useUIStore(st => st.language) === 'en'
  if (mcp.calls.length === 0 && mcp.skipped.length === 0 && mcp.blocked.length === 0) return null
  return (
    <div className="ai-bar-agent-web">
      <div className="ai-bar-agent-web-summary">
        {en ? 'External tools' : 'Externe Werkzeuge'}: {mcp.calls.length} {en ? (mcp.calls.length === 1 ? 'call' : 'calls') : (mcp.calls.length === 1 ? 'Aufruf' : 'Aufrufe')}
        {' · '}{mcp.servers.map(s => s.label).join(', ')}
      </div>
      {mcp.calls.map((c, i) => (
        <div key={`c${i}`} className="ai-bar-agent-web-item" title={c.error}>
          {c.server}: {c.tool} — {c.ok
            ? `${c.chars.toLocaleString(en ? 'en-US' : 'de-DE')} ${en ? 'chars' : 'Zeichen'}, ${(c.ms / 1000).toFixed(1)} s${c.truncated ? (en ? ', truncated' : ', gekürzt') : ''}${c.capped?.length ? (en ? `, capped: ${c.capped.join(', ')}` : `, gedeckelt: ${c.capped.join(', ')}`) : ''}`
            : (en ? 'failed' : 'fehlgeschlagen')}
        </div>
      ))}
      {mcp.skipped.map((s, i) => (
        <div key={`s${i}`} className="ai-bar-agent-web-item">{en ? 'Not offered' : 'Nicht angeboten'}: {s}</div>
      ))}
      {mcp.blocked.map((b, i) => (
        <div key={`b${i}`} className="ai-bar-agent-web-item">{en ? 'Blocked during the run' : 'Im Lauf gesperrt'}: {b.server} — {b.reason}</div>
      ))}
    </div>
  )
}
