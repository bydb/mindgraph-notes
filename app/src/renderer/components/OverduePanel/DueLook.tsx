import React from 'react'
import { useTranslation } from '../../utils/translations'
import { IconClock, IconWarning } from '../Shared/Icons'

const DAY = 864e5
export const daysTo = (d: Date | string): number => Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / DAY)
const localeOf = (language: string): string => language === 'de' ? 'de-DE' : 'en-GB'

/** Notiznamen tragen oft ein Symbol vorn; in der Zeile sagt das schon die Kachel. */
export const plainTopic = (topic: string): string => topic.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '') || topic

/** Kalenderblatt: rot überfällig, orange binnen sieben Tagen, sonst grau. */
export function DueTile({ due }: { due: Date }): React.ReactElement {
  const { language } = useTranslation()
  const days = daysTo(due)
  return (
    <span className={`now-tile is-date${days < 0 ? ' is-late' : days <= 7 ? ' is-soon' : ''}`} aria-hidden="true">
      <small>{due.toLocaleDateString(localeOf(language), { month: 'short' }).replace('.', '')}</small>
      <b>{due.getDate()}</b>
    </span>
  )
}

/** Dieselbe Aussage in Worten, damit sie nicht an der Farbe hängt. Eine Uhrzeit steht nur da, wenn eine gesetzt ist. */
export function DueStatus({ due }: { due: Date }): React.ReactElement {
  const { t, language } = useTranslation()
  const locale = localeOf(language)
  const days = daysTo(due)
  const clock = due.getHours() || due.getMinutes() ? `, ${due.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}` : ''
  if (days < 0) return <span className="now-status is-late"><IconWarning size={13} />{days === -1 ? t('now.lateOne') : t('now.late', { count: -days })}</span>
  if (days <= 7) return <span className="now-status is-soon"><IconClock size={13} />{days === 0 ? t('now.today') : days === 1 ? t('now.tomorrow') : t('now.soon', { count: days })}{clock}</span>
  const year = due.getFullYear() !== new Date().getFullYear() && days > 180
  return <span className="now-status">{t('now.until', { when: due.toLocaleDateString(locale, { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' as const } : {}) }) })}{clock}</span>
}
