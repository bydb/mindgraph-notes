import { useEffect } from 'react'
import { useWorkflowStore } from '../../stores/workflowStore'
import { useNotesStore, createNoteFromFile } from '../../stores/notesStore'
import { useTranslation, type TranslationKey } from '../../utils/translations'
import type { RunRecord, RunRecordSummary } from '../../../shared/workflow/runRecord'

// Verlauf eines Ablaufs aus dem Laufprotokoll (Main, .mindgraph/workflow-runs). Zeigt, was
// protokolliert ist — und sagt dazu, was nicht: Das Protokoll enthält keine Arbeitsinhalte.

function when(iso: string, language: string): string {
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return iso
  return d.toLocaleString(language === 'en' ? 'en-GB' : 'de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** Dauer lesbar; fehlt sie, steht „nicht gemessen“ da — nie 0. */
function duration(ms: number | undefined, notMeasured: string): string {
  if (ms === undefined) return notMeasured
  if (ms < 1000) return `${ms} ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`
  // Erst auf ganze Sekunden runden, dann teilen — sonst „1 min 60 s“ (Prüfung F05).
  const sec = Math.round(ms / 1000)
  return `${Math.floor(sec / 60)} min ${sec % 60} s`
}

async function openNote(noteRel: string): Promise<void> {
  const vp = useNotesStore.getState().vaultPath
  if (!vp) return
  try {
    const ns = useNotesStore.getState()
    let note = ns.getNoteByPath(noteRel)
    if (!note) {
      const abs = `${vp}/${noteRel}`
      const content = await window.electronAPI.readFile(abs)
      note = await createNoteFromFile(abs, noteRel, content)
      useNotesStore.getState().addNote(note)
    }
    useNotesStore.getState().selectNote(note.id)
  } catch (e) {
    console.warn('[workflow] Notiz aus dem Verlauf konnte nicht geöffnet werden:', e)
  }
}

function Detail({ record, onBack }: { record: RunRecord; onBack: () => void }) {
  const { t, language } = useTranslation()
  const notMeasured = t('workflowRunHistory.notMeasured')
  return (
    <div className="wf-history-detail">
      <div className="wf-runpanel__head">
        <span className={`wf-run-status wf-run-status--${record.status}`}>
          {when(record.startedAt, language)} · {t(`workflowRunHistory.trigger.${record.trigger}` as TranslationKey)} · {t(`workflowRunHistory.status.${record.status}` as TranslationKey)} · {duration(record.durationMs, notMeasured)}
        </span>
        <button className="wf-btn wf-btn--ghost" onClick={onBack}>{t('workflowRunHistory.back')}</button>
      </div>
      {record.error && <div className="wf-run-error">{record.error}</div>}
      <ol className="wf-run-steps">
        {record.steps.map((step, idx) => {
          const out = Object.values(step.outputs).reduce((n, d) => n + (d.chars ?? 0), 0)
          return (
            <li key={step.nodeId + idx} className={`wf-run-step wf-run-step--${step.status}`}>
              <span className="wf-run-step__label">{idx + 1}. {step.label}</span>
              <span className="wf-run-step__log">
                {t(`workflowRunHistory.stepStatus.${step.status}` as TranslationKey)} · {duration(step.durationMs, notMeasured)}
                {step.model ? ` · ${step.model}` : ''}
                {step.modelTried ? ` · ${t('workflowRunHistory.modelTried', { model: step.modelTried })}` : ''}
                {step.external ? ` · ${t('workflowRunHistory.external', { target: step.external.target, origin: step.external.origin, status: step.external.status ? String(step.external.status) : '—' })}` : ''}
                {out > 0 ? ` · ${t('workflowRunHistory.outputChars', { count: out.toLocaleString(language === 'en' ? 'en-GB' : 'de-DE') })}` : ''}
              </span>
              {step.error && <span className="wf-run-step__err">{step.error}</span>}
            </li>
          )
        })}
      </ol>
      {record.written?.length > 0 && (
        <div className="wf-run-handoff">
          {t('workflowRunHistory.written')}{' '}
          {record.written.map(w => (
            <button key={w.noteRel} className="wf-btn wf-btn--ghost" onClick={() => void openNote(w.noteRel)}>{w.noteRel.split('/').pop()}</button>
          ))}
        </div>
      )}
      {record.approval && <div className="wf-history-note">{t(`workflowRunPanel.approval.${record.approval.decision}` as TranslationKey)}{record.approval.decidedAt ? ` · ${when(record.approval.decidedAt, language)}` : ''}</div>}
      {record.result && (
        <div className="wf-run-handoff">
          {t(`workflowRunHistory.result.${record.result.kind}` as TranslationKey)}
          {record.result.noteRel && (
            <> · <button className="wf-btn wf-btn--ghost" onClick={() => void openNote(record.result!.noteRel!)}>{record.result.noteRel.split('/').pop()}</button></>
          )}
        </div>
      )}
      <div className="wf-history-note">
        {t('workflowRunHistory.notRecordedTitle')}
        <ul>{record.notRecorded.map((line, i) => <li key={i}>{line}</li>)}</ul>
        {t('workflowRunHistory.definition', { hash: record.definitionHash.slice(0, 12) })}
      </div>
    </div>
  )
}

function Row({ run, onOpen }: { run: RunRecordSummary; onOpen: () => void }) {
  const { t, language } = useTranslation()
  return (
    <li className={`wf-run-step wf-run-step--${run.status === 'failed' || run.status === 'cancelled' ? 'failed' : run.status === 'waiting' ? 'pending' : 'success'}`}>
      <button className="wf-btn wf-btn--ghost wf-history-row" onClick={onOpen}>
        <span className="wf-run-step__label">{when(run.startedAt, language)}</span>
        <span className="wf-run-step__log">
          {t(`workflowRunHistory.trigger.${run.trigger}` as TranslationKey)} · {t(`workflowRunHistory.status.${run.status}` as TranslationKey)}
          {run.failedStep ? ` (${run.failedStep})` : ''}
          {' · '}{duration(run.durationMs, t('workflowRunHistory.notMeasured'))}
          {run.models.length ? ` · ${run.models.join(', ')}` : ''}
          {run.resultKind ? ` · ${t(`workflowRunHistory.result.${run.resultKind}` as TranslationKey)}` : ''}
          {run.writtenCount ? ` · ${t('workflowRunHistory.writtenCount', { count: run.writtenCount })}` : ''}
          {run.approval ? ` · ${t(`workflowRunPanel.approval.${run.approval}` as TranslationKey)}` : ''}
        </span>
      </button>
    </li>
  )
}

export function WorkflowRunHistory() {
  const { t, language } = useTranslation()
  const vaultPath = useNotesStore(s => s.vaultPath)
  const workflowId = useWorkflowStore(s => s.workflow.id)
  const run = useWorkflowStore(s => s.run)
  const history = useWorkflowStore(s => s.history)
  const oldest = useWorkflowStore(s => s.historyOldest)
  const more = useWorkflowStore(s => s.historyMore)
  const error = useWorkflowStore(s => s.historyError)
  const record = useWorkflowStore(s => s.historyRecord)
  const loadHistory = useWorkflowStore(s => s.loadHistory)
  const recordWarning = useWorkflowStore(s => s.recordWarning)
  const pending = useWorkflowStore(s => s.pending)
  const openPending = useWorkflowStore(s => s.openPending)
  const openRecord = useWorkflowStore(s => s.openHistoryRecord)

  // Neu laden beim Öffnen, beim Wechsel des Ablaufs und nach jedem Lauf.
  useEffect(() => {
    if (vaultPath) void loadHistory(vaultPath)
  }, [vaultPath, workflowId, run, loadHistory])

  if (!vaultPath) return null
  if (record && record.workflowId === workflowId) return <Detail record={record} onBack={() => void openRecord(vaultPath, null)} />

  return (
    <div className="wf-history">
      {error && <div className="wf-run-error">{error}</div>}
      {recordWarning && <div className="wf-run-error">{t('workflowRunHistory.recordFailedBackground', { error: recordWarning })}</div>}
      {pending.length > 0 && (
        <div className="wf-approval">
          <div className="wf-approval__head">{t('workflowRunHistory.pendingTitle', { count: pending.length })}</div>
          <ol className="wf-run-steps">
            {pending.map(p => (
              <li key={p.runId} className="wf-run-step">
                <button className="wf-btn wf-btn--ghost wf-history-row" onClick={() => void openPending(vaultPath, p.runId)}>
                  <span className="wf-run-step__label">{when(p.pausedAt, language)}</span>
                  <span className="wf-run-step__log">{p.label} · {t(`workflowRunHistory.trigger.${p.trigger}` as TranslationKey)} · {t('workflowRunPanel.approvalExpires', { date: when(p.expiresAt, language) })}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
      {history.length === 0 && pending.length === 0 && !error && <div className="wf-history-note">{t('workflowRunHistory.empty')}</div>}
      <ol className="wf-run-steps">
        {history.map(h => <Row key={h.runId} run={h} onOpen={() => void openRecord(vaultPath, h.runId)} />)}
      </ol>
      <div className="wf-history-note">
        {more ? `${t('workflowRunHistory.more')} ` : ''}
        {oldest && history.length > 0 ? `${t('workflowRunHistory.since', { date: when(oldest, language) })} ` : ''}
        {t('workflowRunHistory.noContent')}
      </div>
    </div>
  )
}
