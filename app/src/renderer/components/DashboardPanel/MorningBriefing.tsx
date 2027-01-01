import React, { useEffect, useState } from 'react'
import { useNotesStore } from '../../stores/notesStore'
import { useUIStore } from '../../stores/uiStore'
import { useEmailStore } from '../../stores/emailStore'
import { useEventAgentBridge } from '../../stores/eventAgentBridge'
import { useTranslation } from '../../utils/translations'
import { buildDashboardSnapshot, formatRelativeDay, collectWeekFocus, collectFocusTasks, proposeTimeBlocks, type DashboardSnapshot } from '../../utils/dashboardData'
import { collectOwnAddresses } from '../../../shared/emailReply'
import { localIsoDate } from '../../../shared/emailTasks'
import { mailFreshness } from '../../utils/mailFreshness'
import { useVaultSettingsStore } from '../../stores/vaultSettingsStore'
import { taskDisplayText } from '../../../shared/taskExtractor'
import './MorningBriefing.css'

interface MorningBriefingProps {
  onClose: () => void
  onOpenDashboard: () => void
}

export const MorningBriefing: React.FC<MorningBriefingProps> = ({ onClose, onOpenDashboard }) => {
  const { t, language } = useTranslation()
  const locale = language === 'en' ? 'en-GB' : 'de-DE'
  const { notes, vaultPath } = useNotesStore()
  const { taskExcludedFolders, taskIncludedFolders, dashboard, setDashboard, taskLeadTime, email } = useUIStore()
  const emails = useEmailStore(state => state.emails)
  const mailActive = useVaultSettingsStore(state => state.features.email) && email.enabled
  const isFetching = useEmailStore(state => state.isFetching)
  const fetchErrors = useEmailStore(state => state.lastFetchErrors)
  const sinceStart = useEmailStore(state => state.lastSuccessfulFetchAt)
  const stored = useEmailStore(state => state.lastFetchedAt)
  const freshness = mailFreshness({
    accountIds: mailActive ? email.accounts.map(account => account.id) : [],
    isFetching, hasErrors: fetchErrors.length > 0, sinceStart, stored
  })
  const loadDashboardOffers = useEventAgentBridge(state => state.loadOffers)

  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const latestOffers = await loadDashboardOffers({ includeBookings: true })
      if (cancelled) return
      const snap = await buildDashboardSnapshot({
        notes,
        vaultPath,
        excludedFolders: taskExcludedFolders,
        includedFolders: taskIncludedFolders,
        emails,
        ownAddresses: collectOwnAddresses(email.accounts),
        dashboardOffers: latestOffers,
        bookingsSinceIso: dashboard.lastBriefingDate
          ? new Date(`${dashboard.lastBriefingDate}T00:00:00`).toISOString()
          : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        calendarDaysAhead: dashboard.calendarDaysAhead,
        includeCalendar: dashboard.briefingIncludeCalendar,
        taskLeadTime
      })
      if (!cancelled) setSnapshot(snap)
    })()
    return () => { cancelled = true }
  }, [notes, vaultPath, taskExcludedFolders, taskIncludedFolders, emails, email.accounts, loadDashboardOffers, dashboard.lastBriefingDate, dashboard.calendarDaysAhead, dashboard.briefingIncludeCalendar, taskLeadTime])

  const markSeen = () => {
    setDashboard({ lastBriefingDate: localIsoDate(new Date()) })
  }

  const handleClose = () => {
    markSeen()
    onClose()
  }

  const handleOpenDashboard = () => {
    markSeen()
    onOpenDashboard()
  }

  if (!snapshot) {
    return (
      <div className="briefing-overlay" onClick={handleClose}>
        <div className="briefing-modal" onClick={e => e.stopPropagation()}>
          <div className="briefing-loading">
            <div className="briefing-spinner"/>
          </div>
        </div>
      </div>
    )
  }

  const tasksTotal = snapshot.tasks.overdue.length + snapshot.tasks.today.length
  const emailsTotal = snapshot.emails.length
  const calendarToday = snapshot.calendar.filter(c => c.dayOffset === 0).length
  const bookingsTotal = snapshot.bookings.length

  // Wochen-Fokus + Timeblocking (heuristisch, sofort — kein LLM)
  const weekFocus = collectWeekFocus(snapshot.tasks, snapshot.calendar)
  const todaysEvents = snapshot.calendar.filter(c => c.dayOffset === 0).map(c => c.event)
  const timeBlocks = proposeTimeBlocks(collectFocusTasks(snapshot.tasks), todaysEvents)
  const hasWeekFocus = weekFocus.tasks.length > 0 || weekFocus.appointments.length > 0

  const nothing = tasksTotal === 0 && emailsTotal === 0 && calendarToday === 0 && bookingsTotal === 0 && !hasWeekFocus

  const formatTime = (iso: string) => {
    const d = new Date(iso.replace(' ', 'T'))
    return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
  }

  const now = new Date()
  const dateStr = now.toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: 'long' })

  return (
    <div className="briefing-overlay" onClick={handleClose}>
      <div className="briefing-modal" onClick={e => e.stopPropagation()}>
        <button className="briefing-close" onClick={handleClose} aria-label="close" title={t('panel.close')}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/>
            <line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>

        <header className="briefing-header">
          <h1>{t('briefing.title')}</h1>
          <p className="briefing-date">{dateStr}</p>
          <p className="briefing-subtitle">{t('briefing.subtitle')}</p>
          {freshness && (
            <p className={`briefing-mail-state${freshness.kind === 'failed' ? ' is-failed' : ''}`} role="status">
              {freshness.kind === 'asOf'
                ? t('briefing.mailsAsOf', { when: freshness.at.toDateString() === now.toDateString()
                  ? freshness.at.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
                  : freshness.at.toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) })
                : t(freshness.kind === 'fetching' ? 'briefing.mailsFetching' : freshness.kind === 'failed' ? 'briefing.mailsFailed' : 'briefing.mailsNever')}
            </p>
          )}
        </header>

        <div className="briefing-body">
          {nothing ? (
            <p className="briefing-empty">{t('briefing.nothingToday')}</p>
          ) : (
            <div className="briefing-grid">
              {hasWeekFocus && (
                <div className="briefing-card weekfocus briefing-card--wide">
                  <div className="briefing-card-label">{t('briefing.weekFocusTitle')}</div>
                  <ul className="briefing-card-list">
                    {weekFocus.tasks.map(task => (
                      <li key={`${task.noteId}-${task.line}`} className={task.reason === 'critical' || task.reason === 'overdue' ? 'overdue' : ''}>
                        {taskDisplayText(task.text)}
                      </li>
                    ))}
                    {weekFocus.appointments.slice(0, 4).map((item, i) => (
                      <li key={`appt-${i}`} className="appt">
                        <strong>{formatRelativeDay(item.dayOffset, t)}{item.event.allDay ? '' : ` · ${formatTime(item.event.startDate)}`}</strong> — {item.event.title}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {timeBlocks.length > 0 && (
                <div className="briefing-card timeblock briefing-card--wide">
                  <div className="briefing-card-label">{t('briefing.timeblockTitle')}</div>
                  <ul className="briefing-card-list">
                    {timeBlocks.map((b, i) => (
                      <li key={`tb-${i}`} className="block">
                        <strong>{formatTime(b.start.toISOString())}–{formatTime(b.end.toISOString())}</strong> — {taskDisplayText(b.task.text)}
                      </li>
                    ))}
                  </ul>
                  <div className="briefing-card-hint">{t('briefing.timeblockHint')}</div>
                </div>
              )}

              {tasksTotal > 0 && (
                <div className="briefing-card tasks">
                  <div className="briefing-card-value">{tasksTotal}</div>
                  <div className="briefing-card-label">
                    {t('briefing.tasksSummary', { count: tasksTotal, overdue: snapshot.tasks.overdue.length })}
                  </div>
                  <ul className="briefing-card-list">
                    {snapshot.tasks.overdue.slice(0, 2).map(task => (
                      <li key={`${task.noteId}-${task.line}`} className="overdue">{taskDisplayText(task.text)}</li>
                    ))}
                    {snapshot.tasks.today.slice(0, 3).map(task => (
                      <li key={`${task.noteId}-${task.line}`}>{taskDisplayText(task.text)}</li>
                    ))}
                  </ul>
                </div>
              )}

              {emailsTotal > 0 && (
                <div className="briefing-card emails">
                  <div className="briefing-card-value">{emailsTotal}</div>
                  <div className="briefing-card-label">{t('briefing.emailsSummary', { count: emailsTotal })}</div>
                  <ul className="briefing-card-list">
                    {snapshot.emails.slice(0, 3).map(item => (
                      <li key={item.email.id}>
                        <strong>{item.email.from.name || item.email.from.address}</strong> — {item.email.subject}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {calendarToday > 0 && (
                <div className="briefing-card calendar">
                  <div className="briefing-card-value">{calendarToday}</div>
                  <div className="briefing-card-label">{t('briefing.calendarSummary', { count: calendarToday })}</div>
                  <ul className="briefing-card-list">
                    {snapshot.calendar.filter(c => c.dayOffset === 0).slice(0, 4).map((item, i) => (
                      <li key={i}>
                        <strong>{item.event.allDay ? formatRelativeDay(0, t) : formatTime(item.event.startDate)}</strong> — {item.event.title}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {bookingsTotal > 0 && (
                <div className="briefing-card bookings">
                  <div className="briefing-card-value">{bookingsTotal}</div>
                  <div className="briefing-card-label">{t('briefing.bookingsSummary', { count: bookingsTotal })}</div>
                  <ul className="briefing-card-list">
                    {snapshot.bookings.slice(0, 3).map(item => (
                      <li key={item.booking.id}>
                        <strong>{item.booking.userName || item.booking.userEmail}</strong> → {item.offer.name}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <footer className="briefing-footer">
          <button className="briefing-btn-secondary" onClick={handleClose}>{t('briefing.close')}</button>
          <button className="briefing-btn-primary" onClick={handleOpenDashboard}>{t('briefing.openDashboard')}</button>
        </footer>
      </div>
    </div>
  )
}
