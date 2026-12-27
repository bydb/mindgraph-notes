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
  /** `false`: nicht gespeichert. */
  onHandled: (mail: EmailMessage, handled: boolean) => Promise<boolean>
  /** Im ganzen Fenster ist nichts offen: dann nur noch die Rücknahme zeigen. */
  quiet: boolean
}

interface Undo { text: string; steps: (() => Promise<boolean>)[] }

/** „Jetzt wichtig“: eine Zeile je Vorgang. Auswahl und Reihenfolge stehen in shared/nowImportant. */
export function NowList<T extends TriageTask>({ rows, state, onState, replyTo, onReply, onOpenMail, onOpenNote, onDone, onHandled, quiet }: Props<T>): React.ReactElement {
  const { t, language } = useTranslation()
  const locale = language === 'de' ? 'de-DE' : 'en-GB'
  const [openKey, setOpenKey] = useState<string | null>(null)
  // Stapel: nach zwei schnellen Schritten lassen sich beide zurücknehmen, der jüngste zuerst.
  const [undos, setUndos] = useState<Undo[]>([])
  const [error, setError] = useState<string | null>(null)
  const busy = useRef(false)
  // Schreiben dauert; bis dahin kann sich der Stand geändert haben. Immer auf dem neuesten aufbauen.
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

  const remember = (undo: Undo): void => { setError(null); setUndos(list => [...list, undo].slice(-20)) }

  /** Nur zurücksetzen, was seit der Aktion niemand neu entschieden hat. */
  const restore = (before: TriageState, after: TriageState, keys: string[]): void => {
    const entries = { ...latest.current.entries }
    for (const key of keys) {
      if (entries[key] !== after.entries[key]) continue
      if (before.entries[key]) entries[key] = before.entries[key]
      else delete entries[key]
    }
    save({ ...latest.current, entries })
  }

  const later = (row: NowRow<T>): void => {
    // Zweiter Klick auf dieselbe Zeile, bevor sie weg ist: sonst merkte sich „Rückgängig“ den verschobenen Stand.
    if (busy.current || latest.current !== state) return
    const before = state
    const { state: next, until } = postponeRow(row, before, Date.now())
    save(next)
    const when = new Date(until).toDateString() === new Date().toDateString() ? t('triage.laterToday') : day(until, true)
    remember({
      text: `${row.topic}: ${t('triage.returns', { when })}`,
      steps: [async () => { restore(before, next, Object.keys(next.entries).filter(key => next.entries[key] !== before.entries[key])); return true }]
    })
  }

  const finish = (row: NowRow<T>, tasks: T[], mails: EmailMessage[]): Promise<void> => once(async () => {
    const steps: Undo['steps'] = []
    let failed = false
    for (const task of tasks) {
      const undo = await onDone(task)
      if (!undo) { failed = true; continue }
      const before = latest.current
      const after = finishTasks(row, [task], before, Date.now())
      save(after)
      steps.push(async () => {
        if (!(await undo())) return false
        restore(before, after, [triageKey(task)])
        return true
      })
    }
    // Ging eine Aufgabe nicht, wartet der Absender weiter.
    let unsaved = false
    for (const mail of failed ? [] : mails) {
      if (!(await onHandled(mail, true))) unsaved = true
      steps.push(() => onHandled(mail, false))
    }
    const what = tasks.length + mails.length === 1 && row.tasks.length + row.waiting.length > 1
      ? tasks[0] ? taskDisplayText(tasks[0].text) : mails[0].subject : row.topic
    if (steps.length > 0) remember({ text: t('now.finished', { what }), steps })
    if (failed) setError(t('triage.doneFailed'))
    else if (unsaved) setError(t('now.unsaved'))
  })

  const undo = (): Promise<void> => once(async () => {
    const last = undos[undos.length - 1]
    if (!last) return
    // Jeder Teil für sich: eine inzwischen geänderte Notiz hält die übrigen nicht auf.
    const left: Undo['steps'] = []
    for (const step of [...last.steps].reverse()) if (!(await step())) left.unshift(step)
    setUndos(list => list.flatMap(u => u !== last ? [u] : left.length > 0 ? [{ ...last, steps: left }] : []))
    setError(left.length > 0 ? t('triage.undoFailed') : null)
  })

  const last = undos[undos.length - 1]
  return (
    <section className="now-list" aria-label={t('now.title')}>
      {!quiet && <h3>{t('now.title')}</h3>}
      {error && <div className="now-message is-error" role="alert"><span>{error}</span></div>}
      {last && (
        <div className="now-message" role="status">
          <span>{last.text}</span>
          <button type="button" onClick={() => void undo()}>{t('triage.undo')}</button>
        </div>
      )}
      {!quiet && rows.length === 0 && <p className="now-empty">{t('now.empty')}</p>}
      {rows.map(row => {
        const { mail, latest: newest } = row
        const lead: T | undefined = row.tasks[0]
        const asking = row.waiting[0]
        const open = openKey === row.key
        const name = (m: EmailMessage): string => m.sent ? t('triage.mailByYou') : m.from.name || m.from.address
        const reply = lead && replyTo(lead)
        const overdue = !!lead?.dueDate && lead.dueDate.getTime() < today
        // Höchstens eine Aufgabe und eine Mail stehen vollständig in der Zeile; alles Weitere erst zeigen, dann abhaken.
        const more = Math.max(0, row.tasks.length - 1) + Math.max(0, row.waiting.length - 1)
        const single = more === 0
        return (
          <article key={row.key} className="now-row">
            <button type="button" className="now-topic" title={t(mail ? 'triage.openMail' : 'triage.openNote')} onClick={() => mail ? onOpenMail(mail) : lead && onOpenNote(lead)}>{row.topic}</button>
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
              : newest && (!asking || normalizeMessageId(newest.id) !== normalizeMessageId(asking.id)) && <p className="now-last">{t('now.last', { who: name(newest), when: day(newest.date) })}</p>}
            {!single && (
              <button type="button" className="now-more" aria-expanded={open} onClick={() => setOpenKey(open ? null : row.key)}>
                {open ? t('overdue.threadCollapse') : t(more === 1 ? 'now.moreOne' : 'now.more', { count: more })}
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
                {row.waiting.map(m => (
                  <div key={m.id}>
                    <span>{t('now.waiting', { who: name(m), when: day(m.date) })}<small>{m.subject}</small></span>
                    <button type="button" onClick={() => void finish(row, [], [m])}>{t('triage.done')}</button>
                  </div>
                ))}
                <button type="button" onClick={() => void finish(row, row.tasks, row.waiting)}>{t('now.finishAll', { count: row.tasks.length + row.waiting.length })}</button>
              </div>
            )}
            <div className="now-actions">
              {mail && <button type="button" className={asking ? 'primary' : ''} onClick={() => onReply(mail)}>{t('now.reply')}</button>}
              <button type="button" onClick={() => later(row)}>{t('now.later')}</button>
              {/* Mehreres nie mit einem Klick abhaken: erst zeigen, was dazugehört. */}
              <button type="button" onClick={() => single ? void finish(row, row.tasks, row.waiting) : setOpenKey(row.key)}>{t(single ? 'triage.done' : 'now.doneChoose')}</button>
            </div>
          </article>
        )
      })}
    </section>
  )
}
