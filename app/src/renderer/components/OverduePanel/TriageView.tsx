import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from '../../utils/translations'
import { taskDisplayText } from '../../../shared/taskExtractor'
import { splitMailBody } from '../../../shared/emailQuote'
import { normalizeMessageId } from '../../../shared/emailThreads'
import type { EmailMessage } from '../../../shared/types'
import type { TaskReply } from '../../../shared/taskReplies'
import { ReplyHint } from '../Shared/ReplyHint'
import { FOCUS_LIMIT, ROUND_SIZE, STUCK_AFTER, buildCards, decide, focusLeads, keepApart, laterUntil, putBack, recordDone, repeatToDrop, triageKey, tomorrow, waitFor, type LastIncoming, type TriageAction, type TriageCard, type TriageState, type TriageTask } from '../../../shared/taskTriage'

/** Was die Karte über die zugehörige Mail weiß. */
export interface TriageMailInfo {
  senderName: string
  senderAddress: string
  subject: string
  date: string
  summary?: string
  /** Jemand wartet auf Antwort. */
  waiting: boolean
  /** Der Nutzer hat im Verlauf nach dieser Mail noch geschrieben. */
  answeredLater: boolean
}

interface HistoryStep { before: TriageState; key: string; revert?: () => Promise<boolean>; counted: boolean }

/** Überlebt das Schließen: wer zwischendurch Notiz oder Mail öffnet, kommt zu derselben Karte zurück. */
export interface TriageSession { key: string | null; count: number; history: HistoryStep[] }
export const newTriageSession = (): TriageSession => ({ key: null, count: 0, history: [] })

interface Props<T extends TriageTask> {
  tasks: T[]
  state: TriageState
  onState: (state: TriageState) => void
  threadOf: (emailId: string) => string
  mailInfo: (emailId: string) => TriageMailInfo | undefined
  lastIncoming: LastIncoming
  /** Jemand von uns hat auf die Mail dieser Aufgabe schon geantwortet. */
  replyTo: (task: T) => TaskReply | undefined
  /** Der ganze Mailverlauf, zeitlich sortiert. */
  threadMails: (emailId: string) => EmailMessage[]
  /** Wird fortgeschrieben, damit ein Wiederöffnen dort weitermacht. */
  session: TriageSession
  onOpenMail: (mail: EmailMessage) => void
  /** Hakt die Aufgabe in der Notiz ab; liefert eine Rücknahme oder null, wenn es nicht ging. */
  onDone: (task: T) => Promise<(() => Promise<boolean>) | null>
  onOpenNote: (task: T) => void
  onClose: () => void
}

type Direction = 'right' | 'left' | 'down'
const ACTION: Record<Direction, TriageAction> = { right: 'focus', left: 'later', down: 'done' }
const DRAG_LIMIT = 120
const WHEEL_LIMIT = 170
const EXIT_MS = 180

export function TriageView<T extends TriageTask>({ tasks, state, onState, threadOf, mailInfo, lastIncoming, replyTo, threadMails, session, onOpenMail, onDone, onOpenNote, onClose }: Props<T>): React.ReactElement {
  const { t, language } = useTranslation()
  const [now, setNow] = useState(() => Date.now())
  const replies = useMemo(() => new Map(tasks.map(task => [task, replyTo(task)])), [tasks, replyTo])
  const cards = useMemo(
    () => buildCards(tasks, state, now, threadOf, id => mailInfo(id)?.waiting ?? false, lastIncoming, task => !!replies.get(task)),
    [tasks, state, now, threadOf, mailInfo, lastIncoming, replies]
  )
  // Die gezeigte Karte festhalten: kommt während des Lesens eine neue Mail dazu, darf sie sich nicht
  // unter dem Finger austauschen.
  const [currentKey, setCurrentKey] = useState<string | null>(session.key)
  const card = cards.find(c => c.key === currentKey)
    // Eine neue Mail kann eine frühere Wiederholung nach vorn bringen; die Karte bleibt dieselbe.
    ?? cards.find(c => c.kind === 'mail' && c.rest.some(r => `mail:${triageKey(r)}` === currentKey)) ?? cards[0]
  useEffect(() => { setCurrentKey(card?.key ?? null) }, [card?.key])

  const [count, setCount] = useState(session.count)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [leaving, setLeaving] = useState<Direction | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [step, setStep] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [history, setHistory] = useState<HistoryStep[]>(session.history)
  useEffect(() => { Object.assign(session, { key: card?.key ?? null, count, history }) }, [session, card?.key, count, history])
  // Zuletzt zurückgestellte Karte: dazu kann der Nutzer festhalten, worauf er wartet.
  const [parked, setParked] = useState<{ card: TriageCard<T>; until: number } | null>(null)
  const [waitText, setWaitText] = useState('')
  const [swap, setSwap] = useState<{ card: TriageCard<T>; step?: string } | null>(null)
  const focus = useMemo(() => focusLeads(tasks, state, threadOf), [tasks, state, threadOf])
  const busy = useRef(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const roundDone = count >= ROUND_SIZE
  const stuck = !!card && card.pushes >= STUCK_AFTER

  useEffect(() => { rootRef.current?.focus() }, [card?.key, roundDone])
  useEffect(() => { setExpanded(false); setStep('') }, [card?.key])

  const act = useCallback(async (dir: Direction, current: TriageCard<T> | undefined, firstStep?: string, base: TriageState = state, force = false) => {
    if (!current || busy.current || roundDone) return
    if (dir === 'right' && !force && focus.length >= FOCUS_LIMIT) {
      setOffset({ x: 0, y: 0 })
      setSwap({ card: current, step: firstStep })
      return
    }
    setSwap(null)
    setParked(null)
    setWaitText('')
    busy.current = true
    setMessage(null)
    setLeaving(dir)
    await new Promise(r => setTimeout(r, EXIT_MS))
    try {
      const at = Date.now()
      const sender = current.lead.emailId ? mailInfo(current.lead.emailId)?.senderAddress : undefined
      let revert: (() => Promise<boolean>) | undefined
      if (dir === 'down') {
        const undo = await onDone(current.lead)
        if (!undo) { setMessage(t('triage.doneFailed')); return }
        revert = undo
        onState(recordDone(state, current.lead, at, sender))
      } else {
        onState(decide(base, current, dir === 'right' ? 'focus' : 'later', at, { step: firstStep, sender }))
        if (dir === 'left') {
          setParked({ card: current, until: laterUntil(current, at) })
          // Ein schon hinterlegter Grund gilt weiter: zeigen, damit man ihn ändern oder leeren kann.
          setWaitText(base.entries[triageKey(current.lead)]?.waitFor ?? '')
        }
      }
      setNow(at)
      setHistory(h => [...h, { before: state, key: current.key, revert, counted: true }])
      setCount(c => c + 1)
    } finally {
      setLeaving(null)
      setOffset({ x: 0, y: 0 })
      busy.current = false
    }
  }, [roundDone, mailInfo, onDone, onState, state, focus.length, t])

  // „Ist das dieselbe?“ — nur die doppelten werden abgehakt, eine bleibt immer offen.
  const merge = async (current: TriageCard<T>, drop: T[]): Promise<void> => {
    if (busy.current || drop.length === 0) return
    busy.current = true
    setMessage(null)
    const reverts: (() => Promise<boolean>)[] = []
    try {
      let next = state
      for (const task of drop) {
        const undone = await onDone(task)
        if (!undone) { setMessage(t('triage.doneFailed')); break }
        reverts.push(undone)
        const entries = { ...next.entries }
        delete entries[triageKey(task)]
        next = { ...next, entries }
      }
      if (reverts.length === 0) return
      onState(next)
      const revert = async (): Promise<boolean> => {
        while (reverts.length > 0) {
          if (!(await reverts[reverts.length - 1]())) return false
          reverts.pop()
        }
        return true
      }
      // Fällt die Karte selbst weg, war das eine Entscheidung; sonst steht sie noch aus.
      const counted = drop.includes(current.lead) && current.rest.every(r => drop.includes(r))
      setHistory(h => [...h, { before: state, key: current.key, revert, counted }])
      if (counted) setCount(c => c + 1)
    } finally {
      busy.current = false
      rootRef.current?.focus()
    }
  }

  const separate = (current: TriageCard<T>, other: T): void => {
    if (busy.current) return
    setHistory(h => [...h, { before: state, key: current.key, counted: false }])
    onState([current.lead, ...current.rest, ...current.known].reduce((s, m) => m === other ? s : keepApart(s, m, other), state))
    rootRef.current?.focus()
  }

  const undo = useCallback(async () => {
    const last = history[history.length - 1]
    if (!last || busy.current) return
    busy.current = true
    try {
      if (last.revert && !(await last.revert())) { setMessage(t('triage.undoFailed')); return }
      onState(last.before)
      setHistory(h => h.slice(0, -1))
      if (last.counted) setCount(c => Math.max(0, c - 1))
      setCurrentKey(last.key)
      setParked(null)
      setSwap(null)
      setMessage(null)
    } finally {
      busy.current = false
    }
  }, [history, onState, t])

  // Immer die aktuelle Fassung in den Fenster-Listenern, ohne sie bei jeder Karte neu anzumelden.
  const live = useRef({ act, undo, card, onClose, swap })
  live.current = { act, undo, card, onClose, swap }

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const typing = e.target instanceof HTMLInputElement
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (live.current.swap) setSwap(null); else live.current.onClose(); return }
      if (live.current.swap) return
      if (typing) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); void live.current.undo(); return }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const dir = ({ ArrowRight: 'right', ArrowLeft: 'left', ArrowDown: 'down' } as Record<string, Direction>)[e.key]
      if (!dir) return
      e.preventDefault(); e.stopPropagation()
      // Gedrückt halten wischt nicht durch den ganzen Stapel.
      if (!e.repeat) void live.current.act(dir, live.current.card)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  // Zwei Finger auf dem Trackpad. Nach einem Wisch laufen Schwung-Ereignisse nach; bis sie enden,
  // zählt nichts, sonst entschiede ein Wisch gleich mehrere Karten.
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    let sum = 0
    let locked = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const onWheel = (e: WheelEvent): void => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) && sum === 0 && !locked) return
      e.preventDefault()
      clearTimeout(timer)
      timer = setTimeout(() => { sum = 0; locked = false; if (!busy.current) setOffset({ x: 0, y: 0 }) }, 180)
      if (locked || busy.current || live.current.swap) return
      sum -= e.deltaX
      setOffset({ x: sum, y: 0 })
      if (Math.abs(sum) >= WHEEL_LIMIT) {
        locked = true
        void live.current.act(sum > 0 ? 'right' : 'left', live.current.card)
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => { el.removeEventListener('wheel', onWheel); clearTimeout(timer) }
  }, [])

  const drag = useRef<{ x: number; y: number } | null>(null)
  const dirOf = (o: { x: number; y: number }, limit: number): Direction | null =>
    Math.abs(o.x) >= Math.abs(o.y) ? (o.x >= limit ? 'right' : o.x <= -limit ? 'left' : null) : o.y >= limit ? 'down' : null

  const reply = card && replies.get(card.lead)
  const info = card?.lead.emailId ? mailInfo(card.lead.emailId) : undefined
  const mails = useMemo(() => {
    const id = card?.lead.emailId
    if (!id) return []
    const all = threadMails(id)
    const own = all.find(mail => normalizeMessageId(mail.id) === normalizeMessageId(id))
    return own ? [own, ...all.filter(mail => mail !== own)] : all
  }, [card?.lead.emailId, threadMails])
  const similar = card?.kind === 'mail' ? [...card.known, ...card.rest] : []
  const listed = card?.kind === 'mail' ? card.others : card?.rest ?? []
  const hint = leaving ?? dirOf(offset, 40)
  const formatDue = (d: Date): string => d.toLocaleDateString(language === 'de' ? 'de-DE' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'long' })
  const formatReturn = (ms: number): string => new Date(ms).toDateString() === new Date(now).toDateString()
    ? t('triage.laterToday') : new Date(ms).toLocaleDateString(language === 'de' ? 'de-DE' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  const today = new Date(new Date(now).setHours(0, 0, 0, 0))
  const total = Math.min(ROUND_SIZE, count + cards.length)
  const focusCount = focus.length
  const shift = leaving === 'right' ? 'translate(110%, 0) rotate(8deg)' : leaving === 'left' ? 'translate(-110%, 0) rotate(-8deg)' : leaving === 'down' ? 'translate(0, 70%)'
    : `translate(${offset.x}px, ${Math.max(0, offset.y)}px) rotate(${offset.x / 40}deg)`

  return (
    <div className="triage-overlay" ref={rootRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('triage.title')}>
      <div className="triage-top">
        <span>{t('triage.title')}</span>
        {card && !roundDone && <span className="triage-progress">{t('triage.progress', { n: count + 1, total })}</span>}
        <span className="triage-top-actions">
          <button type="button" onClick={() => void undo()} disabled={history.length === 0}>{t('triage.undo')}</button>
          <button type="button" onClick={onClose}>{t('triage.close')}</button>
        </span>
      </div>

      {message && <div className="triage-message" role="alert">{message}</div>}

      {swap && (
        <div className="triage-swap" role="group" aria-label={t('triage.full', { count: focus.length })}>
          <strong>{t('triage.full', { count: focus.length })}</strong>
          {focus.map(group => (
            <button key={`${group[0].notePath}-${group[0].line}`} type="button" onClick={() => void act('right', swap.card, swap.step, group.reduce((s, task) => putBack(s, task, tomorrow(Date.now())), state), true)}>
              {taskDisplayText(group[0].text)}
            </button>
          ))}
          <span className="triage-swap-foot">
            <button type="button" onClick={() => void act('right', swap.card, swap.step, state, true)}>{t('triage.addAnyway')}</button>
            <button type="button" onClick={() => setSwap(null)}>{t('triage.cancel')}</button>
          </span>
        </div>
      )}

      {parked && !swap && (
        <form className="triage-parked" onSubmit={e => { e.preventDefault(); onState(waitFor(state, parked.card, waitText)); setParked(null); rootRef.current?.focus() }}>
          <span>{t('triage.parked', { when: formatReturn(parked.until) })}</span>
          <input value={waitText} onChange={e => setWaitText(e.target.value)} placeholder={t('triage.waitPlaceholder')} aria-label={t('triage.waitPlaceholder')} />
          <button type="submit" disabled={waitText.trim() === (state.entries[triageKey(parked.card.lead)]?.waitFor ?? '')}>{t('triage.waitSave')}</button>
        </form>
      )}

      {!card || roundDone ? (
        <div className="triage-end">
          <h2>{card ? t('triage.roundDone') : t('triage.allDone')}</h2>
          <p>{t(focusCount === 1 ? 'triage.focusCountOne' : 'triage.focusCount', { count: focusCount })}{card ? ` ${t('triage.remaining', { count: cards.length })}` : ''}</p>
          <div className="triage-end-actions">
            <button type="button" className="triage-primary" onClick={onClose}>{t('triage.toFocus')}</button>
            {card && <button type="button" onClick={() => { setCount(0); setHistory([]) }}>{t('triage.another')}</button>}
          </div>
        </div>
      ) : (
        <>
          <div className={`triage-stage${mails.length > 0 ? ' with-mail' : ''}`}>
            <div
              key={card.key + count}
              className={`triage-card${leaving || (offset.x === 0 && offset.y === 0) ? ' animated' : ''}${hint ? ` to-${hint}` : ''}`}
              style={{ transform: shift, opacity: leaving ? 0 : 1 }}
              onPointerDown={e => {
                if (busy.current || e.button !== 0 || (e.target as HTMLElement).closest('button, input')) return
                drag.current = { x: e.clientX, y: e.clientY }
                e.currentTarget.setPointerCapture(e.pointerId)
              }}
              onPointerMove={e => { if (drag.current) setOffset({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y }) }}
              onPointerUp={e => {
                if (!drag.current) return
                const dir = dirOf({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y }, DRAG_LIMIT)
                drag.current = null
                if (dir) void act(dir, card)
                else setOffset({ x: 0, y: 0 })
              }}
              onPointerCancel={() => { drag.current = null; setOffset({ x: 0, y: 0 }) }}
            >
              <div className="triage-stamp" aria-hidden="true">{hint && t(hint === 'left' && stuck ? 'triage.leave' : `triage.${ACTION[hint]}` as 'triage.focus')}</div>
              <div className="triage-meta">
                {card.lead.dueDate
                  ? <span className={card.lead.dueDate < today ? 'is-overdue' : ''}>{card.lead.dueDate < today ? `${t('overdue.overdue')}: ` : `${t('triage.until')} `}{formatDue(card.lead.dueDate)}</span>
                  : <span>{t('overdue.undated')}</span>}
                {info?.waiting && <span className="is-waiting">{t('triage.waiting')}</span>}
              </div>
              <h2 className="triage-text">{taskDisplayText(card.lead.text)}</h2>
              <p className="triage-source">{info ? `${info.senderName || info.senderAddress} · ${info.subject}` : card.lead.noteTitle}</p>
              {info?.summary && <p className="triage-summary">{info.summary}</p>}
              {card.arrived && <p className="triage-hint">{t('triage.arrived', { what: card.arrived })}</p>}
              {reply && <ReplyHint reply={reply} />}
              {!reply && info?.answeredLater && <p className="triage-hint">{t('triage.answeredLater')}</p>}
              {similar.length > 0 && (
                <div className="triage-repeats" role="group" aria-label={t('triage.sameTitle')}>
                  <strong>{t(card.known.length > 0 ? 'triage.sameKnown' : 'triage.sameTitle')}</strong>
                  {similar.map(other => {
                    const drop = repeatToDrop(card, other)
                    const keep = drop === other ? card.lead : other
                    const sameDue = card.lead.dueDate?.getTime() === other.dueDate?.getTime()
                    const due = (task: T): string => task.dueDate ? formatDue(task.dueDate) : t('triage.noDue')
                    const mail = other.emailId ? mailInfo(other.emailId) : undefined
                    return (
                      <div key={triageKey(other)} className="triage-repeat">
                        <p>{taskDisplayText(other.text)}<small>{due(other)}{mail ? ` · ${t('triage.fromMail', { when: new Date(mail.date).toLocaleDateString(language === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short' }) })}` : ''}</small></p>
                        {sameDue
                          ? <button type="button" onClick={() => void merge(card, [drop])}>{t('triage.same')}</button>
                          : [keep, drop].map(valid => (
                            <button key={triageKey(valid)} type="button" onClick={() => void merge(card, [valid === keep ? drop : keep])}>{t('triage.sameDue', { due: due(valid) })}</button>
                          ))}
                        <button type="button" onClick={() => separate(card, other)}>{t('triage.notSame')}</button>
                      </div>
                    )
                  })}
                  {similar.length > 1 && card.known.length === 0 && (
                    <button type="button" onClick={() => void merge(card, card.rest)}>{t('triage.sameAll', { count: similar.length, due: card.lead.dueDate ? formatDue(card.lead.dueDate) : t('triage.noDue') })}</button>
                  )}
                </div>
              )}
              {listed.length > 0 && (
                <>
                  <button type="button" className="triage-more" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>
                    {expanded ? t('overdue.threadCollapse') : t(card.kind === 'mail' ? 'triage.moreThread' : 'triage.moreList', { count: listed.length })}
                  </button>
                  {expanded && <ul className="triage-rest">{listed.map(r => <li key={`${r.notePath}-${r.line}`}>{taskDisplayText(r.text)}{r.dueDate ? ` · ${formatDue(r.dueDate)}` : ''}</li>)}</ul>}
                </>
              )}
              {stuck && (
                <form className="triage-stuck" onSubmit={e => { e.preventDefault(); if (step.trim()) void act('right', card, step) }}>
                  <strong>{t('triage.stuck', { count: card.pushes })}</strong>
                  <div className="triage-step">
                    <input value={step} onChange={e => setStep(e.target.value)} placeholder={t('triage.stepPlaceholder')} aria-label={t('triage.stepPlaceholder')} />
                    <button type="submit" disabled={!step.trim()}>{t('triage.stepStart')}</button>
                  </div>
                  <button type="button" onClick={() => void act('right', card, t('triage.helpStep'))}>{t('triage.help')}</button>
                </form>
              )}
              <button type="button" className="triage-open" onClick={() => onOpenNote(card.lead)}>{t('triage.openNote')}</button>
            </div>
            {mails.length > 0 && <MailPane key={card.key} mails={mails} onOpenMail={onOpenMail} />}
          </div>
          <div className="triage-actions">
            <button type="button" className="left" onClick={() => void act('left', card)}><kbd>←</kbd>{t(stuck ? 'triage.leave' : 'triage.later')}<small>{t('triage.returns', { when: formatReturn(laterUntil(card, now)) })}</small></button>
            <button type="button" className="down" onClick={() => void act('down', card)}><kbd>↓</kbd>{t('triage.done')}<small>{card.rest.length > 0 ? t('triage.doneOneHint') : t('triage.doneHint')}</small></button>
            <button type="button" className="right" onClick={() => void act('right', card)}><kbd>→</kbd>{t('triage.focus')}<small>{t('triage.focusHint')}</small></button>
          </div>
        </>
      )}
    </div>
  )
}

/** Der Originaltext neben der Karte: zum Entscheiden reichen Aufgabe und Zusammenfassung oft nicht. */
function MailPane({ mails, onOpenMail }: { mails: EmailMessage[]; onOpenMail: (mail: EmailMessage) => void }): React.ReactElement {
  const { t, language } = useTranslation()
  const [own, ...others] = mails
  const when = (mail: EmailMessage): string => new Date(mail.date).toLocaleString(language === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  const who = (mail: EmailMessage): string => mail.sent ? t('triage.mailByYou') : mail.from.name || mail.from.address
  const body = (mail: EmailMessage): React.ReactElement => {
    const { fresh, quoted } = splitMailBody(mail.bodyText, mail.subject, !!mail.inReplyTo)
    return (
      <>
        <pre>{fresh || mail.snippet}</pre>
        {quoted && <details><summary>{t('triage.mailQuoted')}</summary><pre>{quoted}</pre></details>}
        {!!mail.attachmentNames?.length && <p className="triage-mail-files">{t('triage.mailFiles')}: {mail.attachmentNames.join(', ')}</p>}
      </>
    )
  }
  return (
    <section className="triage-mail" aria-label={t('triage.mail')} tabIndex={0}>
      <header>
        <div><strong>{own.subject}</strong><span>{who(own)} · {when(own)}</span></div>
        <button type="button" onClick={() => onOpenMail(own)}>{t('triage.openMail')}</button>
      </header>
      {body(own)}
      {others.length > 0 && <h3>{t(others.length === 1 ? 'triage.mailOthersOne' : 'triage.mailOthers', { count: others.length })}</h3>}
      {others.map(mail => <details key={mail.id}><summary>{who(mail)} · {when(mail)}</summary>{body(mail)}</details>)}
    </section>
  )
}
