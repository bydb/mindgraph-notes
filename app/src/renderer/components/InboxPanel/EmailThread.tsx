import React, { useCallback, useMemo, useState } from 'react'
import { useTranslation } from '../../utils/translations'
import { splitMailBody } from '../../../shared/emailQuote'
import { buildThreadLookup, mailsOfThread, normalizeMessageId, threadSignature } from '../../../shared/emailThreads'
import { isSentMail } from '../../../shared/emailRelevance'
import type { EmailMessage } from '../../../shared/types'
import { buildReplyLookup, type TaskSource } from '../../../shared/taskReplies'
import { collectOwnAddresses } from '../../../shared/emailReply'
import { useUIStore } from '../../stores/uiStore'
import { ThreadTasks } from './ThreadTasks'

interface Props {
  mail: EmailMessage
  emails: EmailMessage[]
  open: boolean
  onToggle: () => void
  /** Mailtext als reiner Text mit anklickbaren Links, nie als HTML. */
  renderText: (text: string) => React.ReactNode
}

/**
 * Der Mailverlauf über der geöffneten Mail: je Mail eine Zeile, auf Klick der neu geschriebene Text.
 * NUR ANZEIGE — markiert nichts als gelesen, öffnet keine andere Mail, ändert keine Aufgabe.
 */
export function EmailThread({ mail, emails, open, onToggle, renderText }: Props): React.ReactElement | null {
  const { t, language } = useTranslation()
  // Die Bezüge ändern sich selten, die Liste bei jedem „gelesen“: nur dann neu verbinden.
  const links = useMemo(() => threadSignature(emails), [emails])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const thread = useMemo(() => mailsOfThread(emails, mail.id), [links, mail.id])
  const mailDate = useCallback((emailId: string) =>
    thread.find(m => normalizeMessageId(m.id) === normalizeMessageId(emailId))?.date ?? '', [thread])
  const accounts = useUIStore(s => s.email.accounts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const replies = useMemo(() => buildReplyLookup(emails, collectOwnAddresses(accounts)), [links, accounts])
  const inThread = useMemo(() => {
    const threadOf = buildThreadLookup(emails)
    const key = threadOf(mail.id)
    return (source: TaskSource) => threadOf(source.emailId) === key || threadOf(replies.mailOf(source)) === key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replies, mail.id])
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set())
  if (thread.length < 2) return null

  const when = (m: EmailMessage): string => {
    const date = new Date(m.date)
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(language === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  }
  const toggle = (id: string): void => setShown(old => {
    const next = new Set(old)
    if (!next.delete(id)) next.add(id)
    return next
  })

  return (
    <section className="inbox-thread" aria-label={t('inbox.thread.title')}>
      <button type="button" className="inbox-thread-toggle" aria-expanded={open} onClick={onToggle}>
        <span aria-hidden="true">{open ? '▾' : '▸'}</span> {t('inbox.thread.count', { count: thread.length })}
      </button>
      {open && <ThreadTasks inThread={inThread} mailDate={mailDate} replyTo={replies.replyTo} />}
      {open && (
        <ol>
          {thread.map(m => {
            const current = normalizeMessageId(m.id) === normalizeMessageId(mail.id)
            const own = isSentMail(m)
            const { fresh, quoted } = splitMailBody(m.bodyText, m.subject, !!m.inReplyTo)
            const text = fresh || m.snippet || ''
            const expanded = !current && shown.has(m.id)
            const head = (
              <>
                <span className="inbox-thread-who">{own ? t('inbox.thread.you') : m.from.name || m.from.address}</span>
                <span className="inbox-thread-when">{when(m)}</span>
                {!expanded && <span className="inbox-thread-preview">{current ? t('inbox.thread.current') : text.replace(/\s+/g, ' ').slice(0, 160)}</span>}
              </>
            )
            return (
              <li key={m.id} className={`${own ? 'own' : ''}${current ? ' current' : ''}`}>
                {current
                  ? <div className="inbox-thread-row" aria-current="true">{head}</div>
                  : <button type="button" className="inbox-thread-row" aria-expanded={expanded} onClick={() => toggle(m.id)}>{head}</button>}
                {expanded && (
                  <div className="inbox-thread-text">
                    <pre>{renderText(text)}</pre>
                    {quoted && <details><summary>{t('inbox.thread.quoted')}</summary><pre>{renderText(quoted)}</pre></details>}
                    {!!m.attachmentNames?.length && <p>{t('inbox.thread.files')}: {m.attachmentNames.join(', ')}</p>}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
