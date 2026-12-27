import React, { useState } from 'react'
import { useTranslation } from '../../utils/translations'
import { IconReply } from './Icons'
import { splitMailBody } from '../../../shared/emailQuote'
import type { TaskReply } from '../../../shared/taskReplies'
import type { EmailMessage } from '../../../shared/types'

/** Derselbe Satz als reiner Text, für zugeklappte Zeilen. */
export function ReplyLine({ reply }: { reply: TaskReply }): React.ReactElement {
  const { t, language } = useTranslation()
  const when = new Date(reply.date).toLocaleDateString(language === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short' })
  return (
    <span className={reply.fromQuote ? 'reply-line from-quote' : 'reply-line'}>
      <IconReply size={12} />{reply.fromQuote ? t('tasks.reply.quoted', { who: reply.name, when }) : reply.own ? t('tasks.reply.own', { when }) : t('tasks.reply.other', { who: reply.name, when })}
    </span>
  )
}

/** „… hat am … geantwortet“ an einer Aufgabe, auf Klick mit dem Text der Antwort. Hakt nichts ab. */
export function ReplyHint({ reply }: { reply: TaskReply }): React.ReactElement {
  const { t, language } = useTranslation()
  const [open, setOpen] = useState(false)
  const { own, followUp } = reply
  const day = (m: { date: string }): string => new Date(m.date).toLocaleDateString(language === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short' })
  const who = (m: EmailMessage): string => m.from.name || m.from.address
  const text = (m: EmailMessage): string => splitMailBody(m.bodyText, m.subject, !!m.inReplyTo).fresh || m.snippet
  const when = day(reply)
  return (
    <div className={reply.fromQuote ? 'reply-hint from-quote' : 'reply-hint'}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(v => !v)}>
        <span aria-hidden="true">{open ? '▾' : '▸'}</span> {reply.fromQuote ? t('tasks.reply.quoted', { who: reply.name, when }) : own ? t('tasks.reply.own', { when }) : t('tasks.reply.other', { who: reply.name, when })}
      </button>
      {open && <pre>{reply.text}</pre>}
      {open && reply.fromQuote && <small>{t('tasks.reply.fromQuote')}</small>}
      {followUp && <small>{t('tasks.reply.followUp', { who: who(followUp), when: day(followUp) })}</small>}
      {open && followUp && <pre className="from-outside">{text(followUp)}</pre>}
    </div>
  )
}
