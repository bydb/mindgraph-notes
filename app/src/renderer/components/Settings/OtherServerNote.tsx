/**
 * Ollama ist gewählt, aber ein anderer lokaler Modellserver läuft noch (PolyStrata unter Windows,
 * der llama.cpp-Server von MindGraph sonst). Dessen Modell belegt weiter den Speicher — Ollama
 * rechnet dann auf dem Prozessor und braucht für eine kurze Antwort über eine Minute (real,
 * 17.12.2026, Windows mit PolyStrata). Die App beendet den Server nicht selbst: er gehört dem
 * Nutzer und läuft in dessen Fenster. Deshalb der Hinweis.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from '../../utils/translations'
import { LLAMACPP_MODEL_ALIAS } from '../../../shared/llamacppSetup'
import { Note } from './SettingsUI'

const POLL_MS = 10_000

export function OtherServerNote({ pageState }: { pageState?: string }) {
  const { t } = useTranslation()
  const [running, setRunning] = useState<'PolyStrata' | 'llama.cpp' | null>(null)

  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  const probe = useCallback(async (): Promise<void> => {
    const api = window.electronAPI
    const found = api.platform === 'win32'
      ? await api.polystrataProbe().then(r => (r?.server.reachable ? 'PolyStrata' as const : null)).catch(() => null)
      // Nur der von MindGraph gestartete Server: auf Port 8080 lauschen auch fremde Dienste.
      : await api.llamacppProbe().then(r => (r?.server.reachable && r.server.models.includes(LLAMACPP_MODEL_ALIAS) ? 'llama.cpp' as const : null)).catch(() => null)
    if (alive.current) setRunning(found)
  }, [])

  useEffect(() => {
    if (pageState !== 'checking') void probe()
  }, [pageState, probe])

  // Solange der Hinweis steht, nachsehen, ob das Fenster inzwischen geschlossen wurde.
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => { void probe() }, POLL_MS)
    return () => clearInterval(timer)
  }, [running, probe])

  if (!running) return null
  return <Note tone="warn">{t('localSetup.otherServerRunning', { server: running })}</Note>
}
