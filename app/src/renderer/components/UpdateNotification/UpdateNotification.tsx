import React from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useUpdateStore } from '../../stores/updateStore'
import { useTranslation } from '../../utils/translations'
import { bannerKey, bannerVisible } from '../../../shared/updateFlow'

// Hinweisleiste: sagt nach der stillen Startprüfung nur, DASS es etwas gibt. Laden und
// Neustart liegen im Update-Dialog, den ein Klick hier öffnet. Solange der Dialog offen ist,
// schweigt die Leiste — beides zugleich wäre dieselbe Nachricht doppelt.

export const UpdateNotification: React.FC = () => {
  const { state, dialogOpen, dismissedBanner } = useUpdateStore(
    useShallow(s => ({ state: s.state, dialogOpen: s.dialogOpen, dismissedBanner: s.dismissedBanner }))
  )
  const { t } = useTranslation()

  if (dialogOpen || !bannerVisible(state) || dismissedBanner === bannerKey(state)) return null

  const version = state.version ?? ''
  const percent = String(state.percent ?? 0)
  const loading = state.phase === 'downloading' || state.phase === 'verifying'
  const ready = state.phase === 'ready'

  let text: string
  switch (state.phase) {
    case 'downloading':
      text = t(state.security ? 'update.securityDownloading' : 'update.downloading', { version, percent })
      break
    case 'verifying':
      text = t(state.security ? 'update.securityVerifying' : 'update.verifying', { version })
      break
    case 'ready':
      text = t(state.security && state.autoDownloaded ? 'update.securityReady' : 'update.ready', { version })
      break
    case 'installerFailed':
      text = t('update.installerFailed', { version })
      break
    default:
      text = t(state.security ? 'update.securityAvailable' : 'update.available', { version })
  }

  const { openDialog, dismissBanner } = useUpdateStore.getState()

  return (
    <div className="update-notification" role="status">
      <div className="update-notification-content">
        <svg className="update-notification-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {ready ? (
            <><circle cx="12" cy="12" r="10" /><polyline points="9 12 12 15 16 10" /></>
          ) : loading ? (
            <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></>
          ) : (
            <><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></>
          )}
        </svg>
        <span className="update-notification-text">{text}</span>
        <button className="update-notification-download" onClick={() => openDialog({ check: false })}>
          {ready ? t('update.restart') : t('update.view')}
        </button>
      </div>
      <button className="update-notification-dismiss" onClick={dismissBanner} title={t('common.close')} aria-label={t('common.close')}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  )
}
