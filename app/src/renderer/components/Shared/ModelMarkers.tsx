import { isHumanFavorite } from '../../../shared/modelCompatibility'

// Echte Inline-SVG-Marker statt Emoji — passt zum cleanen Look und
// rendert auf jeder Plattform identisch.

export function StarIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2l2.9 6.26 6.1.53-4.6 4.04 1.37 6.17L12 16.9l-5.77 3.1L7.6 12.83 3 8.79l6.1-.53z" />
    </svg>
  )
}

interface Props {
  model: string
  size?: number
}

/** Stern für Entwickler-Favoriten. MLX zeigt bewusst kein Apple-Logo (Nutzerentscheidung 22.12.2026). */
export function ModelMarkers({ model, size = 13 }: Props) {
  if (!isHumanFavorite(model)) return null
  return (
    <span title="Entwickler-Favorit" style={{ display: 'inline-flex', flexShrink: 0, color: '#e0a106' }}>
      <StarIcon size={Math.round(size * 0.92)} />
    </span>
  )
}
