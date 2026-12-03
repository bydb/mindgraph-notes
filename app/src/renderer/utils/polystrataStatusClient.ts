// Ein Laufzustand des PolyStrata-Servers für Kontextfenster- und Speicherbild-Karte.
// Beide hängen untereinander; fragten sie getrennt, zeigte die eine ein Fenster, während die andere
// „läuft nicht“ meldete (agy F07). Deshalb: ein Abruf je Port, kurz zwischengespeichert, und
// „Neu prüfen“ auf einer Karte aktualisiert beide — auch den Knopf-Zustand (agy G02).

import { useCallback, useEffect, useState } from 'react'
import { safePort, type PolystrataLiveStatus } from '../../shared/polystrataStatus'
import { POLYSTRATA_DEFAULT_PORT } from '../../shared/polystrataSetup'

const FRESH_MS = 15_000

// `started` = wann die Abfrage begann: eine ältere Antwort überschreibt keine jüngere.
const cache = new Map<number, { at: number; started: number; data: PolystrataLiveStatus | null }>()
const inFlight = new Map<number, Promise<PolystrataLiveStatus | null>>()
const listeners = new Set<() => void>()
const notify = (): void => { listeners.forEach(l => l()) }

/** Nur ein bereiter Server wird 15 s gemerkt. „Läuft nicht“ prüft beim nächsten Öffnen neu — sonst
 *  zeigten die Karten nach dem Starten von PolyStrata noch eine Weile den alten Stand (agy G02). */
function worthCaching(data: PolystrataLiveStatus | null): boolean {
  return data !== null && data.state !== 'offline'
}

function load(port: number, fresh: boolean): Promise<PolystrataLiveStatus | null> {
  const hit = cache.get(port)
  if (!fresh && hit && worthCaching(hit.data) && Date.now() - hit.at < FRESH_MS) return Promise.resolve(hit.data)
  // „Neu prüfen“ heißt neu prüfen, auch wenn gerade eine Abfrage läuft.
  const running = inFlight.get(port)
  if (running && !fresh) return running
  const startedAt = Date.now()
  let self: Promise<PolystrataLiveStatus | null> | null = null
  const p = (async (): Promise<PolystrataLiveStatus | null> => {
    let data: PolystrataLiveStatus | null = null
    try {
      data = await window.electronAPI.polystrataStatus(port)
    } catch {
      data = null
    }
    const known = cache.get(port)
    if (!known || known.started <= startedAt) cache.set(port, { at: Date.now(), started: startedAt, data })
    if (inFlight.get(port) === self) inFlight.delete(port)
    notify()
    return data
  })()
  self = p
  inFlight.set(port, p)
  notify()
  return p
}

export function usePolystrataStatus(rawPort: unknown, enabled: boolean): {
  status: PolystrataLiveStatus | null
  loading: boolean
  refresh: () => void
  /** Der tatsächlich abgefragte Port (Einstellung geprüft, sonst 8080) — für die Texte (agy G06). */
  port: number
} {
  const port = safePort(rawPort, POLYSTRATA_DEFAULT_PORT)
  const [status, setStatus] = useState<PolystrataLiveStatus | null>(() => cache.get(port)?.data ?? null)
  const [loading, setLoading] = useState(() => inFlight.has(port))

  useEffect(() => {
    if (!enabled) return
    const sync = (): void => {
      setStatus(cache.get(port)?.data ?? null)
      setLoading(inFlight.has(port))
    }
    listeners.add(sync)
    sync()
    void load(port, false)
    return () => { listeners.delete(sync) }
  }, [port, enabled])

  const refresh = useCallback(() => { void load(port, true) }, [port])

  return { status, loading, refresh, port }
}
