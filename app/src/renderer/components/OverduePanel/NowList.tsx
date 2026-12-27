import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from '../../utils/translations'
import { taskDisplayText } from '../../../shared/taskExtractor'
import { normalizeMessageId } from '../../../shared/emailThreads'
import { finishTasks, postponeRow, type NowRow } from '../../../shared/nowImportant'
import { triageKey, type TriageState, type TriageTask } from '../../../shared/taskTriage'
import type { TaskReply } from '../../../shared/taskReplies'
import type { EmailMessage } from '../../../shared/types'
import { ReplyHint } from '../Shared/ReplyHint'

interface Props<T extends TriageTask> {
  rows: NowRow<T>[]
  state: TriageState
  onState: (state: TriageState) => void
  replyTo: (task: T) => TaskReply | undefined
  onReply: (mail: EmailMessage) => void
  onOpenMail: (mail: EmailMessage) => void
  onOpenNote: (task: T) => void
  /** Hakt in der Notiz ab; liefert eine Rücknahme oder null, wenn es nicht ging. */
  onDone: (task: T) => Promise<(() => Promise<boolean>) | null>
  onHandled: (mail: EmailMessage, handled: boolean) => Promise<void>
}

/** „Jetzt wichtig“: eine Zeile je Vorgang. Auswahl und Reihenfolge stehen in shared/nowImportant. */
export function NowList<T extends TriageTask>({ rows, state, onState, replyTo, onReply, onOpenMail, onOpenNote, onDone, onHandled }: Props<T>): React.ReactElement {
  const { t, language } = useTranslation()
  const locale = language === 'de' ? 'de-DE' : 'en-GB'
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [message, setMessage] = useState<{ text: string; undo?: () => Promise<boolean> } | null>(null)
  const busy = useRef(false)
  // Die Rücknahme läuft später als der Klick; bis dahin kann sich der Stand geändert haben.
  const latest = useRef(state)
  useEffect(() => { latest.current = state }, [state])
  const save = (next: TriageState): void => { latest.current = next; onState(next) }

  const day = (d: Date | string | number, weekday = false): string => new Date(d).toLocaleDateString(locale, { ...(weekday ? { weekday: 'short' as const } : {}), day: 'numeric', month: 'short' })
  const today = new Date().setHours(0, 0, 0, 0)
  const dueLabel = (due: Date): string => {
    const start = new Date(due).setHours(0, 0, 0, 0)
    return start < today ? t('now.overdue', { when: day(due) }) : start === today ? t('now.today') : t('now.until', { when: day(due, true) })
  }

  const once = async (work: () => Promise<void>): Promise<void> => {
    if (busy.current) return
    busy.current = true
    try { await work() } finally { busy.current = false }
  }

  /** Nur die Einträge dieses Vorgangs zurücksetzen, nicht inzwischen Entschiedenes. */
  const restore = (before: TriageState, keys: string[]): void => {
    const entries = { ...latest.current.entries }
    for (const key of keys) {
      if (before.entries[key]) entries[key] = before.entries[key]
      else delete entries[key]
    }
    save({ ...latest.current, entries })
  }

  const later = (row: NowRow<T>): void => {
    const before = latest.current
    const { state: next, until } = postponeRow(row, before, Date.now())
    const changed = Object.keys(next.entries).filter(key => next.entries[key] !== before.entries[key])
    save(next)
    const when = new Date(until).toDateString() === new Date().toDateString() ? t('triage.laterToday') : day(until, true)
    setMessage({ text: `${row.topic}: ${t('triage.returns', { when })}`, undo: async () => { restore(before, changed); return true } })
  }

  const finish = (row: NowRow<T>, tasks: T[], mails: EmailMessage[]): Promise<void> => once(async () => {
    const before = latest.current
    const done: { task: T; undo: () => Promise<boolean> }[] = []
    let failed = false
    for (const task of tasks) {
      const undo = await onDone(task)
      if (!undo) { failed = true; break }
      done.push({ task, undo })
    }
    // Ging eine Aufgabe nicht, bleibt der Vorgang stehen.
    const handled = failed ? [] : mails
    for (const mail of handled) await onHandled(mail, true)
    if (done.length > 0) save(finishTasks(row, done.map(d => d.task), before, Date.now()))
    if (done.length === 0 && handled.length === 0) { setMessage({ text: t('triage.doneFailed') }); return }
    const what = tasks.length === 1 && row.tasks.length > 1 ? taskDisplayText(tasks[0].text) : row.topic
    setMessage({
      text: failed ? t('triage.doneFailed') : t('now.finished', { what }),
      undo: async () => {
        while (done.length > 0) {
          if (!(await done[done.length - 1].undo())) return false
          restore(before, [triageKey(done.pop()!.task)])
        }
        for (const mail of handled) await onHandled(mail, false)
        return true
      }
    })
  })

  const undo = (): Promise<void> => once(async () => {
    if (!message?.undo) return
    setMessage(await message.undo() ? null : { text: t('triage.undoFailed') })
  })

  return (
    <section className="now-list" aria-label={t('now.title')}>
      <h3>{t('now.title')}</h3>
      {message && (
        <div className="now-message" role="status">
          <span>{message.text}</span>
          {message.undo && <button type="button" onClick={() => void undo()}>{t('triage.undo')}</button>}
        </div>
      )}
      {rows.length === 0 && <p className="now-empty">{t('now.empty')}</p>}
      {rows.map(row => {
        const { mail, latest: last } = row
        const [lead, ...rest] = row.tasks
        const asking = row.waiting[0]
        const open = openKey === row.key
        const name = (m: EmailMessage): string => m.sent ? t('triage.mailByYou') : m.from.name || m.from.address
        const reply = lead && replyTo(lead)
        const overdue = !!lead?.dueDate && lead.dueDate.getTime() < today
        const single = row.tasks.length < 2
        return (
          <article key={row.key} className="now-row">
            <button type="button" className="now-topic" title={t(mail ? 'triage.openMail' : 'triage.openNote')} onClick={() => mail ? onOpenMail(mail) : onOpenNote(lead)}>{row.topic}</button>
            <p className="now-why">
              {asking && <span>{t('now.waiting', { who: name(asking), when: day(asking.date) })}</span>}
              {!asking && mail && <span>{name(mail)}</span>}
              {lead?.dueDate && <span className={overdue ? 'is-overdue' : ''}>{dueLabel(lead.dueDate)}</span>}
            </p>
            {lead
              ? <button type="button" className="now-task" title={t('triage.openNote')} onClick={() => onOpenNote(lead)}>{taskDisplayText(lead.text)}</button>
              : asking?.analysis?.summary && <p className="now-summary">{asking.analysis.summary}</p>}
            {lead && state.entries[triageKey(lead)]?.step && <p className="now-last">{t('triage.firstStep')}: {state.entries[triageKey(lead)].step}</p>}
            {reply ? <ReplyHint reply={reply} />
              : last && (!asking || normalizeMessageId(last.id) !== normalizeMessageId(asking.id)) && <p className="now-last">{t('now.last', { who: name(last), when: day(last.date) })}</p>}
            {rest.length > 0 && (
              <button type="button" className="now-more" aria-expanded={open} onClick={() => setOpenKey(open ? null : row.key)}>
                {open ? t('overdue.threadCollapse') : t(rest.length === 1 ? 'now.moreOne' : 'now.more', { count: rest.length })}
              </button>
            )}
            {open && !single && (
              <div className="now-tasks">
                {row.tasks.map(task => (
                  <div key={`${task.notePath}-${task.line}`}>
                    <span>{taskDisplayText(task.text)}{task.dueDate && <small>{dueLabel(task.dueDate)}</small>}</span>
                    <button type="button" onClick={() => void finish(row, [task], [])}>{t('triage.done')}</button>
                  </div>
                ))}
                <button type="button" onClick={() => void finish(row, row.tasks, row.waiting)}>{t('now.finishAll', { count: row.tasks.length })}</button>
              </div>
            )}
            <div className="now-actions">
              {mail && <button type="button" className={asking ? 'primary' : ''} onClick={() => onReply(mail)}>{t('now.reply')}</button>}
              <button type="button" onClick={() => { if (!busy.current) later(row) }}>{t('now.later')}</button>
              {/* Mehrere Aufgaben nie mit einem Klick abhaken: erst zeigen, was dazugehört. */}
              <button type="button" onClick={() => single ? void finish(row, row.tasks, row.waiting) : setOpenKey(row.key)}>{t(single ? 'triage.done' : 'now.doneChoose')}</button>
            </div>
          </article>
        )
      })}
    </section>
  )
}
