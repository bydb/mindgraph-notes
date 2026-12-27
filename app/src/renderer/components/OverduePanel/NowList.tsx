import React, { useEffect, useRef, useState } from 'react'
import { personName } from '../../../shared/personName'
import { useTranslation } from '../../utils/translations'
import { taskDisplayText } from '../../../shared/taskExtractor'
import { normalizeMessageId } from '../../../shared/emailThreads'
import { finishTasks, groupNow, moreIn, postponeRow, suggestedStep, type NowGroup, type NowRow } from '../../../shared/nowImportant'
import { triageKey, type TriageState, type TriageTask } from '../../../shared/taskTriage'
import type { TaskReply } from '../../../shared/taskReplies'
import type { EmailMessage } from '../../../shared/types'
import { ReplyHint, ReplyLine } from '../Shared/ReplyHint'
import { DueStatus, DueTile, daysTo, plainTopic } from './DueLook'
import { IconCheck, IconChevronDown, IconClock, IconPin, IconReply, IconWarning } from '../Shared/Icons'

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

/** `group`/`index`: wo die Zeile stand; dort erscheint „Rückgängig“. */
interface Undo { id: number; text: string; steps: (() => Promise<boolean>)[]; key: string; group: NowGroup; index: number }

/** So viele Rücknahmen stehen sichtbar in der Liste; ältere rücken nach, sobald eine benutzt ist. */
const UNDO_SHOWN = 3

/** „Jetzt wichtig“: eine Zeile je Vorgang. Auswahl und Reihenfolge stehen in shared/nowImportant. */
export function NowList<T extends TriageTask>({ rows, state, onState, replyTo, onReply, onOpenMail, onOpenNote, onDone, onHandled, quiet }: Props<T>): React.ReactElement {
  const { t, language } = useTranslation()
  const locale = language === 'de' ? 'de-DE' : 'en-GB'
  // undefined: noch nichts angefasst, dann ist der erste Vorgang offen.
  const [openKey, setOpenKey] = useState<string | null | undefined>(undefined)
  const [listOpen, setListOpen] = useState(false)
  const root = useRef<HTMLElement>(null)
  const nextId = useRef(0)
  // Stapel: nach zwei schnellen Schritten lassen sich beide zurücknehmen, der jüngste zuerst.
  const [undos, setUndos] = useState<Undo[]>([])
  const [error, setError] = useState<string | null>(null)
  // Der Knopf von eben ist weg; ohne neues Ziel finge die Tastatur wieder oben im Fenster an.
  const focusUndo = useRef<number | null>(null)
  // Nach „Rückgängig“ zurück auf den Vorgang, sobald er wieder in der Liste steht.
  const focusRow = useRef<string | null>(null)
  useEffect(() => {
    const head = focusRow.current && [...(root.current?.querySelectorAll<HTMLElement>('.now-head') ?? [])].find(x => x.dataset.row === focusRow.current)
    if (!head) return
    head.focus()
    focusRow.current = null
  }, [undos, rows])
  useEffect(() => {
    if (focusUndo.current === null) return
    focusRow.current = null
    root.current?.querySelector<HTMLElement>(`[data-undo="${focusUndo.current}"]`)?.focus()
    focusUndo.current = null
  }, [undos])
  const busy = useRef(false)
  // Schreiben dauert; bis dahin kann sich der Stand geändert haben. Immer auf dem neuesten aufbauen.
  const latest = useRef(state)
  useEffect(() => { latest.current = state }, [state])
  const save = (next: TriageState): void => { latest.current = next; onState(next) }

  const day = (d: Date | string | number, weekday = false): string => new Date(d).toLocaleDateString(locale, { ...(weekday ? { weekday: 'short' as const } : {}), day: 'numeric', month: 'short' })
  const dueLabel = (due: Date): string => {
    const days = daysTo(due)
    return days < 0 ? t('now.overdue', { when: day(due) }) : days === 0 ? t('now.today') : t('now.until', { when: day(due, true) })
  }
  const since = (mail: EmailMessage): string => {
    const days = Math.max(0, -daysTo(mail.date))
    return days === 0 ? t('now.sinceToday') : days === 1 ? t('now.sinceOne') : t('now.since', { count: days })
  }
  const name = (m: EmailMessage): string => m.sent ? t('triage.mailByYou') : personName(m.from.name, m.from.address)
  const topicOf = (row: NowRow<T>): string => plainTopic(row.topic)
  const titleOf = (row: NowRow<T>): string =>
    (row.tasks[0] && taskDisplayText(row.tasks[0].text)) || suggestedStep(row.waiting[0]) || topicOf(row)

  const once = async (work: () => Promise<void>): Promise<void> => {
    if (busy.current) return
    busy.current = true
    try { await work() } finally { busy.current = false }
  }

  const visible = undos.slice(-UNDO_SHOWN)
  /** Zeilen einer Gruppe samt der Rücknahmen an ihrer alten Stelle. */
  const itemsOf = (id: NowGroup, list: NowRow<T>[]): (NowRow<T> | Undo)[] => {
    const items: (NowRow<T> | Undo)[] = [...list]
    for (const undo of visible) if (undo.group === id) items.splice(Math.min(undo.index, items.length), 0, undo)
    return items
  }
  const groups = groupNow(rows).map(({ id, rows: list }) => ({ id, items: itemsOf(id, list) }))
  const isUndo = (item: NowRow<T> | Undo): item is Undo => 'steps' in item
  const firstKey = groups.flatMap(g => g.items).find(item => !isUndo(item))?.key ?? null
  const current = openKey === undefined ? firstKey : openKey
  // Ab der ersten Berührung festhalten: eine neue Mail darf den offenen Vorgang nicht unter dem Zeiger austauschen.
  const pin = (): void => { if (openKey === undefined && firstKey) setOpenKey(firstKey) }
  const toggle = (key: string): void => { setListOpen(false); setOpenKey(current === key ? null : key) }

  const remember = (row: NowRow<T>, text: string, steps: Undo['steps'], error: string | null, gone: boolean): void => {
    const id = nextId.current++
    const index = Math.max(0, groups.find(g => g.id === row.group)?.items.findIndex(item => item.key === row.key && !isUndo(item)) ?? 0)
    setError(error)
    setUndos(list => [...list, { id, text, steps, key: row.key, group: row.group, index }].slice(-20))
    if (!gone) return
    // Nichts klappt von selbst auf: ein zweiter Klick darf nicht den nächsten Vorgang erledigen.
    setOpenKey(null)
    setListOpen(false)
    focusUndo.current = id
  }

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
    remember(row, `${titleOf(row)}: ${t('triage.returns', { when })}`,
      [async () => { restore(before, next, Object.keys(next.entries).filter(key => next.entries[key] !== before.entries[key])); return true }], null, true)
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
      if (await onHandled(mail, true)) steps.push(() => onHandled(mail, false))
      else unsaved = true
    }
    const what = tasks.length + mails.length === 1 && row.tasks.length + row.waiting.length > 1
      ? tasks[0] ? taskDisplayText(tasks[0].text) : mails[0].subject : row.tasks.length + row.waiting.length > 1 ? topicOf(row) : titleOf(row)
    const problem = failed ? t('triage.doneFailed') : unsaved ? t('now.unsaved') : null
    const all = !failed && !unsaved && tasks.length === row.tasks.length && mails.length === row.waiting.length
    if (steps.length > 0) remember(row, t('now.finished', { what }), steps, problem, all)
    else setError(problem)
  })

  const undo = (target: Undo): Promise<void> => once(async () => {
    // Jeder Teil für sich: eine inzwischen geänderte Notiz hält die übrigen nicht auf.
    const left: Undo['steps'] = []
    for (const step of [...target.steps].reverse()) if (!(await step())) left.unshift(step)
    setUndos(list => list.flatMap(u => u.id !== target.id ? [u] : left.length > 0 ? [{ ...u, steps: left }] : []))
    if (left.length === 0) { setOpenKey(target.key); focusRow.current = target.key }
    setError(left.length > 0 ? t('triage.undoFailed') : null)
  })

  const move = (event: React.KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const heads = [...(root.current?.querySelectorAll<HTMLElement>('.now-head') ?? [])]
    heads[heads.indexOf(event.currentTarget) + (event.key === 'ArrowDown' ? 1 : -1)]?.focus()
  }

  const renderUndo = (item: Undo): React.ReactElement => (
    <div key={`undo-${item.id}`} className="now-undo" role="status" tabIndex={-1} data-undo={item.id}>
      <IconCheck size={14} />
      <span title={item.text}>{item.text}</span>
      <button type="button" onClick={() => void undo(item)}>{t('triage.undo')}</button>
    </div>
  )

  /** Kalenderblatt bei einer Frist, sonst Pfeil (jemand wartet), Nadel oder Warnzeichen. */
  const renderTile = (row: NowRow<T>): React.ReactElement => {
    const due = row.tasks[0]?.dueDate
    if (row.group === 'waiting' || (!due && row.waiting[0])) return <span className="now-tile is-round" aria-hidden="true"><IconReply size={18} /></span>
    if (!due) return <span className={`now-tile is-round${row.group === 'due' ? ' is-late' : ''}`} aria-hidden="true">{row.group === 'due' ? <IconWarning size={18} /> : <IconPin size={18} />}</span>
    return <DueTile due={due} />
  }

  const renderStatus = (row: NowRow<T>): React.ReactElement | null => {
    const lead = row.tasks[0]
    const asking = row.waiting[0]
    if (row.group === 'waiting' && asking) return <span className="now-status">{since(asking)}{lead?.dueDate && ` · ${daysTo(lead.dueDate) < 0 ? dueLabel(lead.dueDate) : t('now.until', { when: day(lead.dueDate) })}`}</span>
    if (!lead?.dueDate) return row.group === 'due' ? <span className="now-status is-late"><IconWarning size={13} />{t('now.urgent')}</span> : asking ? <span className="now-status">{since(asking)}</span> : null
    return <DueStatus due={lead.dueDate} />
  }

  const renderRow = (row: NowRow<T>): React.ReactElement => {
    const { mail, latest: newest } = row
    const lead: T | undefined = row.tasks[0]
    const asking = row.waiting[0]
    const open = current === row.key
    const title = titleOf(row)
    const reply = lead && replyTo(lead)
    const step = lead && state.entries[triageKey(lead)]?.step
    const more = moreIn(row)
    const single = more === 0
    const bodyId = `now-body-${row.key.replace(/\W+/g, '-')}`
    return (
      <article key={row.key} className={open ? 'now-row is-open' : 'now-row'}>
        <button type="button" className="now-head" data-row={row.key} aria-expanded={open} aria-controls={open ? bodyId : undefined} title={open ? undefined : title} onKeyDown={move} onClick={() => toggle(row.key)}>
          {renderTile(row)}
          <span className="now-text">
            <strong>{title}</strong>
            <span className="now-meta">
              {mail && <span className="now-who" title={mail.from.address}>{name(mail)}</span>}
              {row.topic && topicOf(row) !== title && <span className="now-topic" title={row.topic}>{topicOf(row)}</span>}
              {renderStatus(row)}
            </span>
            {reply && !open && <ReplyLine reply={reply} />}
          </span>
          <IconChevronDown size={16} />
        </button>
        {open && (
          <div className="now-body" id={bodyId}>
            {!lead && asking?.analysis?.summary && asking.analysis.summary !== title && <p>{asking.analysis.summary}</p>}
            {step && <p className="now-last">{t('triage.firstStep')}: {step}</p>}
            {reply ? <ReplyHint reply={reply} />
              : newest && (!asking || normalizeMessageId(newest.id) !== normalizeMessageId(asking.id)) && <p className="now-last">{t('now.last', { who: name(newest), when: day(newest.date) })}</p>}
            <p className="now-links">
              {asking && row.group !== 'waiting' && <span>{t('now.waitingShort', { when: day(asking.date) })}</span>}
              {mail && <button type="button" onClick={() => onOpenMail(mail)}>{t('now.openMail')}</button>}
              {lead && <button type="button" onClick={() => onOpenNote(lead)}>{t('triage.openNote')}</button>}
            </p>
            <div className="now-actions">
              {mail && <button type="button" className={asking ? 'primary' : ''} onClick={() => onReply(mail)}><IconReply size={15} />{t('now.reply')}</button>}
              <button type="button" onClick={() => later(row)}><IconClock size={15} />{t('now.later')}</button>
              {/* Mehreres nie mit einem Klick abhaken: erst zeigen, was dazugehört. */}
              <button type="button" onClick={() => single ? void finish(row, row.tasks, row.waiting) : setListOpen(true)}><IconCheck size={15} />{t(single ? 'triage.done' : 'now.doneChoose')}</button>
              {!single && (
                <button type="button" className="now-more" aria-expanded={listOpen} onClick={() => setListOpen(v => !v)}>
                  {listOpen ? t('now.less') : t(more === 1 ? 'now.moreOne' : 'now.more', { count: more })}
                </button>
              )}
            </div>
            {listOpen && !single && (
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
          </div>
        )}
      </article>
    )
  }

  return (
    <section ref={root} className="now-list" aria-label={t('now.title')} onPointerEnter={pin} onFocus={pin}>
      {!quiet && <h3>{t('now.title')}</h3>}
      {error && <div className="now-message is-error" role="alert"><span>{error}</span></div>}
      {!quiet && rows.length === 0 && <p className="now-empty">{t('now.empty')}</p>}
      {groups.filter(g => g.items.length > 0).map(({ id, items }) => (
        <div key={id} className="now-group" role="group" aria-label={t(`now.group.${id}` as Parameters<typeof t>[0])}>
          {!quiet && (
            <div className="now-group-head">
              <h4>{t(`now.group.${id}` as Parameters<typeof t>[0])}</h4>
              {id !== 'picked' && <span>{t(id === 'due' ? 'now.order.due' : 'now.order.waiting')}</span>}
            </div>
          )}
          {items.map(item => isUndo(item) ? renderUndo(item) : renderRow(item))}
        </div>
      ))}
    </section>
  )
}
