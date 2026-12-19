import React from 'react'
import type { UpdatePhase } from '../../../shared/updateFlow'

// Das MindGraph-Zeichen als Anzeige des Updaters (Geometrie wie Shared/MindGraphLogo).
// - Suchen: die drei Kanten zeichnen sich einmal ruhig auf, die Mitte zieht einen Ring.
// - Laden: ein Ring um das Zeichen füllt sich mit dem Fortschritt.
// - Bereit / aktuell: das Zeichen steht still, der Ring ist geschlossen.
// Keine Dauerschleife außer dem Ring beim Suchen und Prüfen, und nichts davon bei
// „Bewegung reduzieren“ (UpdateDialog.css).

const R = 46
const CIRCUMFERENCE = 2 * Math.PI * R

interface UpdateLogoProps {
  phase: UpdatePhase
  percent: number | null
}

export const UpdateLogo: React.FC<UpdateLogoProps> = ({ phase, percent }) => {
  const busy = phase === 'checking' || phase === 'verifying' || phase === 'restarting'
  const done = phase === 'ready' || phase === 'upToDate'
  const loading = phase === 'downloading'
  const quiet = phase === 'error' || phase === 'installerFailed' || phase === 'disabledByAdmin'
  const fraction = done ? 1 : loading ? Math.max(0, Math.min(100, percent ?? 0)) / 100 : 0
  const className = [
    'update-logo',
    busy ? 'is-busy' : '',
    loading ? 'is-loading' : '',
    done ? 'is-done' : '',
    quiet ? 'is-quiet' : ''
  ].filter(Boolean).join(' ')

  return (
    <svg className={className} width="96" height="96" viewBox="0 0 100 100" aria-hidden="true">
      <circle className="update-logo-track" cx="50" cy="50" r={R} fill="none" strokeWidth="3" />
      <circle
        className="update-logo-progress"
        cx="50"
        cy="50"
        r={R}
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={CIRCUMFERENCE}
        strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
        transform="rotate(-90 50 50)"
      />
      <circle className="update-logo-spinner" cx="50" cy="50" r={R} fill="none" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${CIRCUMFERENCE * 0.22} ${CIRCUMFERENCE}`} />
      <g transform="translate(22 22) scale(1.75)">
        <rect width="32" height="32" rx="8" fill="var(--accent-color)" />
        <g className="update-logo-edges" stroke="var(--accent-on)" strokeWidth={1.5} strokeLinecap="round">
          <line pathLength={1} x1="16" y1="16" x2="16" y2="7.5" />
          <line pathLength={1} x1="16" y1="16" x2="8" y2="23" />
          <line pathLength={1} x1="16" y1="16" x2="24" y2="23" />
          <line pathLength={1} x1="8" y1="23" x2="24" y2="23" />
        </g>
        <g className="update-logo-nodes" fill="var(--accent-on)">
          <circle cx="16" cy="16" r="3" />
          <circle cx="16" cy="7.5" r="2.3" />
          <circle cx="8" cy="23" r="2.3" />
          <circle cx="24" cy="23" r="2.3" />
        </g>
      </g>
    </svg>
  )
}
