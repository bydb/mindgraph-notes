// Verbindet die App von selbst mit llama.cpp, sobald die Ein-Klick-Einrichtung fertig ist.
//
// Liegt auf App-Ebene, nicht in der Einstellungskarte: der erste Download dauert Stunden. In der
// Zeit schließt der Nutzer die Einstellungen, der Rechner schläft ein oder die App startet neu
// (real, 11.12.2026: nach 196 Minuten Download war das Fenster neu geladen, niemand verband mehr).
// Der Wartezustand steht deshalb gespeichert in `ollama.localSetupPendingSince`.
import { useEffect } from 'react'
import { useUIStore } from '../stores/uiStore'
import { LLAMACPP_MODEL_ALIAS, llamacppSetupSupported, type LlamaCppProbeResult } from '../../shared/llamacppSetup'
import type { PolystrataProbeResult } from '../../shared/polystrataSetup'
import { firstChatModel } from '../../shared/chatModels'

const POLL_MS = 10_000
let autoStartDone = false
/** Danach gilt ein Klick als verfallen — sonst stellt die App Tage später überraschend um. */
export const LOCAL_SETUP_PENDING_MAX_MS = 24 * 60 * 60 * 1000

export function isLocalSetupPending(since: number | undefined | null, now = Date.now()): boolean {
  return typeof since === 'number' && now - since >= 0 && now - since < LOCAL_SETUP_PENDING_MAX_MS
}

/**
 * Stellt auf den laufenden llama.cpp-Server um. false = Server (noch) nicht bereit.
 *
 * `ownServerOnly` (das Verbinden von selbst): nur, wenn der Server das von der Einrichtung
 * gestartete Modell unter seinem festen Namen meldet. Auf Port 8080 lauschen auch PolyStrata und
 * fremde Dienste — mit denen verbindet sich die App nicht ungefragt (agy F03). Beim ausdrücklichen
 * Klick „Als Standard verwenden“ gilt ersatzweise das erste Chat-Modell, nie blind das erste der
 * Liste (das kann ein Einbettungsmodell sein).
 */
export function connectLlamaCpp(result: LlamaCppProbeResult | null, opts: { ownServerOnly?: boolean } = {}): boolean {
  if (!result?.server.reachable) return false
  const own = result.server.models.includes(LLAMACPP_MODEL_ALIAS)
  if (opts.ownServerOnly && !own) return false
  const model = own ? LLAMACPP_MODEL_ALIAS : firstChatModel(result.server.models.map(name => ({ name })))
  if (!model) return false
  // llama.cpp spricht dasselbe Protokoll wie LM Studio und nutzt deshalb denselben Weg.
  useUIStore.getState().setOllama({
    enabled: true, backend: 'lm-studio', localServer: 'llamacpp', lmStudioPort: result.port,
    selectedModel: model, localSetupPendingSince: undefined, localServerAutoStart: true
  })
  return true
}

/** Stellt auf den laufenden PolyStrata-Server um. null = Server (noch) nicht bereit oder ohne Chat-Modell. */
export function connectPolystrata(result: PolystrataProbeResult | null): string | null {
  if (!result?.server.reachable) return null
  const model = firstChatModel(result.server.models.map(name => ({ name })))
  if (!model) return null
  // PolyStrata spricht dasselbe Protokoll wie LM Studio und nutzt deshalb denselben Weg.
  useUIStore.getState().setOllama({
    enabled: true, backend: 'lm-studio', localServer: 'polystrata', lmStudioPort: result.port,
    selectedModel: model, polystrataPendingSince: undefined, localServerAutoStart: true
  })
  return model
}

/**
 * Beendet das Warten auf beide Einrichtungen. Aufgerufen, wenn der Nutzer das Warten abbricht oder
 * die Laufzeit von Hand wechselt: sonst stellte die App bis zu 24 h später still wieder um (agy F03).
 */
export function clearLocalSetupPending(): void {
  const o = useUIStore.getState().ollama
  if (o.localSetupPendingSince === undefined && o.polystrataPendingSince === undefined) return
  useUIStore.getState().setOllama({ localSetupPendingSince: undefined, polystrataPendingSince: undefined })
}

export type AutoStartTarget = 'llamacpp' | 'polystrata' | null

/** Welcher Server beim App-Start mitgestartet wird. Nur der, den die Einrichtung selbst angelegt hat und der noch gewählt ist. */
export function autoStartTarget(o: { enabled?: boolean; backend?: string; localServer?: string; localServerAutoStart?: boolean }, platform: string): AutoStartTarget {
  if (!o.enabled || o.localServerAutoStart !== true || o.backend !== 'lm-studio') return null
  if (o.localServer === 'llamacpp' && llamacppSetupSupported(platform)) return 'llamacpp'
  if (o.localServer === 'polystrata' && platform === 'win32') return 'polystrata'
  return null
}

export function useLocalSetupAutoConnect(): void {
  const since = useUIStore(s => s.ollama.localSetupPendingSince)
  useEffect(() => {
    if (!isLocalSetupPending(since)) return
    let stop = false
    const tick = async (): Promise<void> => {
      if (!isLocalSetupPending(since)) { useUIStore.getState().setOllama({ localSetupPendingSince: undefined }); return }
      const result = await window.electronAPI.llamacppProbe().catch(() => null)
      if (!stop) connectLlamaCpp(result, { ownServerOnly: true })
    }
    void tick()
    const timer = setInterval(() => { void tick() }, POLL_MS)
    return () => { stop = true; clearInterval(timer) }
  }, [since])

  const polySince = useUIStore(s => s.ollama.polystrataPendingSince)
  useEffect(() => {
    if (!isLocalSetupPending(polySince)) return
    let stop = false
    const tick = async (): Promise<void> => {
      if (!isLocalSetupPending(polySince)) { useUIStore.getState().setOllama({ polystrataPendingSince: undefined }); return }
      const result = await window.electronAPI.polystrataProbe().catch(() => null)
      if (!stop) connectPolystrata(result)
    }
    void tick()
    const timer = setInterval(() => { void tick() }, POLL_MS)
    return () => { stop = true; clearInterval(timer) }
  }, [polySince])

  // Einmal je App-Start: den eingerichteten Server wieder starten, wenn er nicht läuft — sonst
  // steht der Einsteiger nach dem Neustart des Rechners vor „Server nicht erreichbar“. Das Ziel
  // wird erst bekannt, wenn die gespeicherten Einstellungen geladen sind; deshalb hängt der Effekt
  // am Ziel und `autoStartDone` sorgt für „nur einmal“. Läuft der Server schon, passiert nichts.
  const target = useUIStore(s => autoStartTarget(s.ollama, window.electronAPI.platform))
  useEffect(() => {
    if (!target || autoStartDone) return
    autoStartDone = true
    if (target === 'llamacpp') {
      // Nur starten, was eingerichtet ist: fehlt das Programm (kopiertes Profil, deinstalliert),
      // stieße ein bloßer App-Start sonst den vollen Download neu an (agy F04).
      void window.electronAPI.llamacppProbe().then(r => { if (r && r.installed && !r.server.reachable) return window.electronAPI.llamacppSetup() }).catch(() => undefined)
    } else {
      void window.electronAPI.polystrataProbe().then(r => { if (r && r.installed && !r.server.reachable) return window.electronAPI.polystrataStart() }).catch(() => undefined)
    }
  }, [target])
}
