import { useWorkflowStore } from '../../stores/workflowStore'
import type { WorkflowStepStatus } from '../../../shared/workflow/model'
import { useState } from 'react'
import { useTranslation } from '../../utils/translations'
import { WorkflowRunHistory } from './WorkflowRunHistory'

// Text-Ausgaben lesbar machen (Arrays → Zeilen, Strings direkt; Objekte wie
// Analyse/Projekt/json bleiben weg, da als Rohtext wenig hilfreich).
function outputText(val: unknown): string {
  if (Array.isArray(val)) return val.map(v => (typeof v === 'string' ? v : JSON.stringify(v))).join('\n')
  if (typeof val === 'string') return val.trim()
  return ''
}

const STEP_ICON: Record<WorkflowStepStatus, string> = {
  pending: '○',
  running: '◐',
  success: '✓',
  failed: '✗',
  skipped: '–'
}

/** Lauf oder Verlauf — der Verlauf ist auch ohne aktuellen Lauf erreichbar. */
export function WorkflowRunPanel() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'run' | 'history'>('run')
  return (
    <div className="wf-runpanel-wrap">
      <div className="wf-runpanel-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'run'} className={`wf-btn wf-btn--ghost ${tab === 'run' ? 'is-on' : ''}`} onClick={() => setTab('run')}>{t('workflowRunPanel.tabRun')}</button>
        <button role="tab" aria-selected={tab === 'history'} className={`wf-btn wf-btn--ghost ${tab === 'history' ? 'is-on' : ''}`} onClick={() => setTab('history')}>{t('workflowRunPanel.tabHistory')}</button>
      </div>
      {tab === 'run' ? <CurrentRun /> : <div className="wf-runpanel"><WorkflowRunHistory /></div>}
    </div>
  )
}

function CurrentRun() {
  const { t } = useTranslation()
  const run = useWorkflowStore(s => s.run)
  const running = useWorkflowStore(s => s.running)
  const clearRun = useWorkflowStore(s => s.clearRun)

  if (running) {
    return <div className="wf-runpanel"><div className="wf-runpanel__head">{t('workflowRunPanel.running')}</div></div>
  }
  if (!run) {
    return (
      <div className="wf-runpanel wf-runpanel--empty">
        <span>{t('workflowRunPanel.emptyHint')}</span>
      </div>
    )
  }

  return (
    <div className="wf-runpanel">
      <div className="wf-runpanel__head">
        <span className={`wf-run-status wf-run-status--${run.status}`}>
          {run.mode === 'simulate' ? t('workflowRunPanel.simulation') : t('workflowRunPanel.run')} · {run.status}
        </span>
        <button className="wf-btn wf-btn--ghost" onClick={clearRun}>{t('workflowRunPanel.close')}</button>
      </div>

      {run.error && <div className="wf-run-error">{run.error}</div>}
      {run.mode === 'execute' && run.recorded === true && <div className="wf-history-note">{t('workflowRunPanel.recorded')}</div>}
      {run.mode === 'execute' && run.recorded === false && <div className="wf-run-error">{t('workflowRunPanel.notRecorded', { error: run.recordError || '' })}</div>}

      <ol className="wf-run-steps">
        {run.steps.map((step, idx) => (
          <li key={step.nodeId + idx} className={`wf-run-step wf-run-step--${step.status}`}>
            <span className="wf-run-step__icon">{STEP_ICON[step.status]}</span>
            <span className="wf-run-step__label">{idx + 1}. {step.label}</span>
            <span className="wf-run-step__log">{step.log.join(' · ')}</span>
            {step.error && <span className="wf-run-step__err">{step.error}</span>}
            {step.outputs && (() => {
              // Ports wie `tasks` (Array) und `text` (Zeilen) tragen oft denselben Inhalt, und
              // `summary` ist nur der Anfang von `context` — im Panel stand derselbe Text
              // zweimal untereinander. Duplikate und Präfixe eines längeren Texts weglassen.
              const entries = Object.entries(step.outputs).map(([port, val]) => [port, outputText(val)] as const).filter(([, txt]) => txt)
              const shown = entries.filter(([port, txt], i) =>
                !entries.some(([p2, t2], j) => j !== i && p2 !== port && t2.length >= txt.length && t2.startsWith(txt) && (t2 !== txt || j < i))
              )
              return shown.map(([port, txt]) => <pre key={port} className="wf-run-step__out">{txt}</pre>)
            })()}
          </li>
        ))}
      </ol>

      {run.handoff && (
        <div className="wf-run-handoff">
          {t('workflowRunPanel.handoff', { target: run.handoff.kind === 'compose' ? t('workflowRunPanel.handoffCompose') : run.handoff.kind === 'task' ? t('workflowRunPanel.handoffTask') : t('workflowRunPanel.handoffNote') })}
        </div>
      )}
    </div>
  )
}
