import React, { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useShallow } from 'zustand/react/shallow'
import { useUpdateStore } from '../../stores/updateStore'
import { useTranslation } from '../../utils/translations'
import { releaseNotesHtml } from '../../utils/releaseNotesHtml'
import { UpdateLogo } from './UpdateLogo'
import './UpdateDialog.css'

// Update-Dialog (18.12.2026): reagiert auf Befehl. Öffnet sich über das Menü
// („Nach Updates suchen …“), die Einstellungen, die Befehlspalette oder die Hinweisleiste.
// Der Zustand kommt aus dem Main (stores/updateStore.ts); hier wird nur gezeigt und geklickt.

function formatBytes(n: number | null, language: string): string {
  if (n === null || !Number.isFinite(n) || n < 0) return ''
  const mb = n / (1024 * 1024)
  const digits = mb >= 100 ? 0 : 1
  const text = mb.toLocaleString(language === 'en' ? 'en-US' : 'de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return `${text} MB`
}

export const UpdateDialog: React.FC = () => {
  const { state, dialogOpen } = useUpdateStore(useShallow(s => ({ state: s.state, dialogOpen: s.dialogOpen })))
  const { t, language } = useTranslation()
  const [currentVersion, setCurrentVersion] = useState('')
  const platform = window.electronAPI.platform
  const isWin = platform === 'win32'
  const isMac = platform === 'darwin'

  useEffect(() => {
    if (!dialogOpen || currentVersion) return
    window.electronAPI.getAppVersion().then(setCurrentVersion).catch(() => undefined)
  }, [dialogOpen, currentVersion])

  useEffect(() => {
    if (!dialogOpen) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        useUpdateStore.getState().closeDialog()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [dialogOpen])

  const notesHtml = useMemo(() => releaseNotesHtml(state.notes), [state.notes])

  if (!dialogOpen) return null

  const { closeDialog, check, download, install } = useUpdateStore.getState()
  const version = state.version ?? ''
  const openReleasePage = (): void => {
    if (state.releaseUrl) void window.electronAPI.openExternal(state.releaseUrl)
  }

  let title = ''
  let detail = ''
  let primary: { label: string; onClick: () => void } | null = null
  let secondaryLabel = t('common.close')

  switch (state.phase) {
    case 'idle':
      title = t('update.dialog.idleTitle')
      detail = t('update.dialog.idleDetail')
      primary = { label: t('update.dialog.checkNow'), onClick: () => void check('manual') }
      break
    case 'checking':
      title = t('update.dialog.checkingTitle')
      detail = t('update.dialog.checkingDetail')
      break
    case 'upToDate':
      title = t('update.dialog.upToDateTitle')
      detail = t('update.dialog.upToDateDetail')
      break
    case 'available':
      title = t('update.dialog.availableTitle', { version })
      detail = t(isMac ? 'update.dialog.availableDetailMac' : 'update.dialog.availableDetail')
      primary = { label: t('update.dialog.downloadNow'), onClick: () => void download() }
      secondaryLabel = t('update.dialog.later')
      break
    case 'downloading':
      title = t('update.dialog.downloadingTitle', { version })
      detail = t('update.dialog.downloadingDetail')
      break
    case 'verifying':
      title = t('update.dialog.verifyingTitle')
      detail = t('update.dialog.verifyingDetail')
      break
    case 'ready':
      title = t('update.dialog.readyTitle', { version })
      detail = t(isWin ? 'update.dialog.readyDetailWin' : 'update.dialog.readyDetailMac')
      primary = { label: t('update.dialog.restartNow'), onClick: () => void install() }
      secondaryLabel = t('update.dialog.later')
      break
    case 'restarting':
      title = t('update.dialog.restartingTitle')
      detail = t(isWin ? 'update.dialog.restartingDetailWin' : 'update.dialog.restartingDetail')
      break
    case 'error':
      title = t('update.dialog.errorTitle')
      detail = t(`update.dialog.error.${state.errorReason ?? 'unknown'}`)
      primary = { label: t('update.dialog.retry'), onClick: () => void check('manual') }
      break
    case 'manual':
      title = t('update.dialog.availableTitle', { version })
      detail = t(state.manualReason === 'dev' ? 'update.dialog.manualDetailDev' : state.manualReason === 'installer-failed' ? 'update.dialog.installerFailedDetail' : 'update.dialog.manualDetail')
      primary = { label: t('update.dialog.openReleasePage'), onClick: openReleasePage }
      secondaryLabel = t('update.dialog.later')
      break
    case 'installerFailed':
      title = t('update.dialog.availableTitle', { version })
      detail = t('update.dialog.installerFailedDetail')
      primary = { label: t('update.dialog.openReleasePage'), onClick: openReleasePage }
      secondaryLabel = t('update.dialog.later')
      break
    case 'disabledByAdmin':
      title = t('update.dialog.disabledTitle')
      detail = t('update.dialog.disabledDetail')
      break
  }

  const showProgress = state.phase === 'downloading' || state.phase === 'verifying'
  const percent = state.phase === 'verifying' ? 100 : state.percent ?? 0
  const sizeText = state.transferred !== null && state.total
    ? t('update.dialog.progressSize', { done: formatBytes(state.transferred, language), total: formatBytes(state.total, language) })
    : ''
  const showNotes = !!notesHtml && ['available', 'downloading', 'verifying', 'ready', 'manual', 'installerFailed'].includes(state.phase)
  const selfUpdating = state.phase !== 'manual' && state.phase !== 'installerFailed'
  // Im Fehlerbild kein Sicherheits-Schild: dort zählt der Grund des Fehlers, und „lädt von
  // selbst“ wäre nach einem gescheiterten Download schlicht falsch.
  const showSecurity = state.security && state.phase !== 'error'
  const securityText = !showSecurity
    ? ''
    : !selfUpdating
      ? t('update.dialog.securityManual')
      : t(isWin ? 'update.dialog.securityAutoWin' : 'update.dialog.securityAuto')

  return createPortal(
    <div className="update-dialog-overlay" onMouseDown={e => { if (e.target === e.currentTarget) closeDialog() }}>
      <div className="update-dialog" role="dialog" aria-modal="true" aria-labelledby="update-dialog-title" data-phase={state.phase}>
        <button className="update-dialog-close" onClick={closeDialog} title={t('common.close')} aria-label={t('common.close')}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        <div className="update-dialog-head">
          <UpdateLogo phase={state.phase} percent={state.percent} />
          <div className="update-dialog-eyebrow">{t('update.dialog.title')}</div>
          <h2 id="update-dialog-title" className="update-dialog-title">{title}</h2>
          {showSecurity && <span className="update-dialog-badge">{t('update.dialog.security')}</span>}
          <p className="update-dialog-detail" aria-live="polite">{detail}</p>
          {securityText && <p className="update-dialog-detail is-security">{securityText}</p>}
        </div>

        {showProgress && (
          <div className="update-dialog-progress">
            <div
              className={`update-dialog-bar${state.phase === 'verifying' ? ' is-indeterminate' : ''}`}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <div className="update-dialog-bar-fill" style={{ width: `${percent}%` }} />
            </div>
            {state.phase === 'downloading' && (
              <div className="update-dialog-progress-text">
                <span>{t('update.dialog.progress', { percent: String(percent) })}</span>
                <span>{sizeText}</span>
              </div>
            )}
          </div>
        )}

        {showNotes && (
          <div className="update-dialog-notes">
            <div className="update-dialog-notes-label">{t('update.dialog.whatsNew')}</div>
            {/* Enger Filter für fremden Text: utils/releaseNotesHtml.ts */}
            <div className="update-dialog-notes-body" dangerouslySetInnerHTML={{ __html: notesHtml }} />
            {state.releaseUrl && (
              <button className="update-dialog-link" onClick={openReleasePage}>
                {t('update.dialog.viewOnGitHub')}
              </button>
            )}
          </div>
        )}

        <div className="update-dialog-foot">
          <span className="update-dialog-current">
            {currentVersion ? t('update.dialog.current', { version: currentVersion }) : ''}
          </span>
          <div className="update-dialog-actions">
            <button className="update-dialog-btn" onClick={closeDialog}>{secondaryLabel}</button>
            {primary && (
              <button className="update-dialog-btn is-primary" onClick={primary.onClick} autoFocus>
                {primary.label}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
