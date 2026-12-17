// „Empfehlung für diesen Rechner“: sagt einem Einsteiger, welches lokale Modell hier passt, und
// richtet llama.cpp auf dem Mac und unter Linux (NVIDIA-Karte) mit einem Klick ein. Die Entscheidung steht in
// shared/llamacppSetup.ts, das Auslesen und Starten in main/llamacpp/ipc.ts. Für Windows verweist
// die Karte auf die geführte PolyStrata-Einrichtung weiter unten.
import { useCallback, useEffect, useRef, useState } from 'react'
import { connectLlamaCpp, isLocalSetupPending } from '../../utils/useLocalSetupAutoConnect'
import { useUIStore } from '../../stores/uiStore'
import { useTranslation } from '../../utils/translations'
import { LLAMACPP_MODEL_ALIAS, llamacppChosenState, type LlamaCppProbeResult } from '../../../shared/llamacppSetup'
import { CLOUD_PROVIDER_META, cloudRoutesForFeature } from '../../../shared/llmBackend'
import { Button, Card, Code, Details, Note, Row, SectionTitle, Toggle } from './SettingsUI'

const GB = 1024 ** 3
const POLL_MS = 10_000

export function LocalSetupCard({ onConnected, pageState, onLlamaCppOffered }: { onConnected?: () => void; /** Meldet, ob die Karte auf diesem Rechner llama.cpp samt Startknopf anbietet. */ onLlamaCppOffered?: (offered: boolean) => void; /** Verbindungszustand der Seite: ändert er sich (Aktualisieren, Seitenwechsel), fragt die Karte neu. */ pageState?: string }) {
  const { t, language } = useTranslation()
  const setOllama = useUIStore(s => s.setOllama)
  const usingIt = useUIStore(s => s.ollama.backend === 'lm-studio' && s.ollama.localServer === 'llamacpp' && s.ollama.selectedModel === LLAMACPP_MODEL_ALIAS)
  // Der Schalter fürs Mitstarten hängt an der Laufzeit, nicht am Modell: sonst verschwand er,
  // während das Mitstarten weiterlief (agy F04).
  const usingServer = useUIStore(s => s.ollama.backend === 'lm-studio' && s.ollama.localServer === 'llamacpp')
  const autoStart = useUIStore(s => s.ollama.localServerAutoStart === true)
  // Ein Cloud-Anbieter als Standardweg gewinnt gegen das lokale Standardmodell: dann stimmt
  // „ist jetzt das Standardmodell für Chat und Agent“ nicht, und die Karte sagt es.
  // Wirksam ist der Standardweg nur, wenn der Anbieter für Chat oder Auftrag wirklich freigegeben
  // ist und „KI nur auf diesem Rechner“ aus ist — sonst warnte die Karte vor etwas, das nicht
  // eintritt (agy F05).
  const cloudDefault = useUIStore(s => {
    const p = s.ollama.defaultCloudProvider
    if (!p || !CLOUD_PROVIDER_META[p]) return null
    const routes = [...cloudRoutesForFeature('notes-chat', s.ollama), ...cloudRoutesForFeature('note-agent', s.ollama)]
    return routes.some(r => r.provider === p) ? p : null
  })
  const selectedModel = useUIStore(s => s.ollama.selectedModel)
  const [probe, setProbe] = useState<LlamaCppProbeResult | null>(null)
  const [busy, setBusy] = useState(false)
  // Gespeichert, nicht im Bauteil: das Warten überlebt geschlossene Einstellungen und einen Neustart.
  const waiting = useUIStore(s => isLocalSetupPending(s.ollama.localSetupPendingSince)) && !usingIt
  const [justConnected, setJustConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const alive = useRef(true)
  // llama.cpp ist gewählt, aber der Server antwortet nicht (Fenster geschlossen, Rechner neu
  // gestartet). Vorher stand hier weiter „Verbunden“ und kein Knopf — zum Starten blieb nur der
  // Neustart der App (real, 16.12.2026, ki-einstellungen-logik.md).
  // Fünf Zustände statt „erreichbar ja/nein“: ein Server mit anderem Modell ist nicht verbunden,
  // ein ladender Server läuft nicht „nicht“, ein fremdes Programm auf dem Port ist kein Fall für
  // „Server starten“ (agy F36/F37).
  const chosen = usingIt && probe ? llamacppChosenState(probe.server) : null
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const isStarting = chosen === 'loading' || (chosen === 'down' && startedAt !== null)
  const canStart = chosen === 'down' || chosen === 'loading'

  const runProbe = useCallback(async (): Promise<LlamaCppProbeResult | null> => {
    const result = await window.electronAPI.llamacppProbe().catch(() => null)
    if (alive.current) setProbe(result)
    return result
  }, [])

  const connect = useCallback((result: LlamaCppProbeResult): boolean => {
    if (!connectLlamaCpp(result)) return false
    setJustConnected(true)
    onConnected?.()
    return true
  }, [onConnected])

  useEffect(() => {
    alive.current = true
    void runProbe()
    return () => { alive.current = false }
  }, [runProbe])

  // Die Seite hat neu geprüft: die Karte zieht nach, sonst widersprachen sich Kopf und Karte.
  useEffect(() => {
    if (pageState && pageState !== 'checking') void runProbe()
  }, [pageState, runProbe])

  // Das Verbinden selbst übernimmt useLocalSetupAutoConnect auf App-Ebene; hier nur die Anzeige nachziehen.
  useEffect(() => {
    if (!waiting && !canStart) return
    const timer = setInterval(() => { void runProbe() }, isStarting ? 3000 : POLL_MS)
    return () => clearInterval(timer)
  }, [waiting, canStart, isStarting, runProbe])

  // Auch bei laufendem Server weiter nachsehen: wird sein Fenster geschlossen, während die
  // Einstellungen offen sind, stand hier sonst bis zum nächsten „Aktualisieren“ „Verbunden“.
  // Leichte Abfrage, und erst zwei Fehlschläge nacheinander zählen: rechnet der Server an einer
  // langen Anfrage, bleibt eine einzelne Antwort aus, ohne dass er weg wäre (agy F39).
  useEffect(() => {
    if (chosen !== 'up') return
    let misses = 0
    const timer = setInterval(() => {
      void window.electronAPI.llamacppAlive().catch(() => null).then(server => {
        if (!alive.current) return
        if (server && llamacppChosenState(server) === 'up') { misses = 0; return }
        if (++misses >= 2) { misses = 0; void runProbe() }
      })
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [chosen, runProbe])

  // Kommt der Server nicht hoch, wird der Knopf nach anderthalb Minuten wieder frei.
  useEffect(() => {
    if (startedAt === null) return
    const timer = setTimeout(() => setStartedAt(null), 90_000)
    return () => clearTimeout(timer)
  }, [startedAt])

  // Sobald der gewählte Server (wieder) antwortet: Kopf und Modellliste der Seite nachziehen.
  // Ohne das blieb oben „nicht erreichbar“ stehen, bis jemand „Aktualisieren“ klickte.
  const up = chosen === 'up'
  const wasUp = useRef<boolean | null>(null)
  useEffect(() => {
    if (!probe) return
    if (wasUp.current === false && up) { setStartedAt(null); onConnected?.() }
    // Server weg: auch der Kopf der Seite soll das sagen.
    if (wasUp.current === true && !up && usingIt) onConnected?.()
    wasUp.current = up
  }, [up, probe, usingIt, onConnected])

  const setup = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const result = await window.electronAPI.llamacppSetup(true)
      if (!result.ok) { setError(result.error); return }
      const now = await runProbe()
      // Schon gewählt: nichts umzustellen, nur warten, bis der Server antwortet. Frisch gelesen —
      // die Freigabe der Ollama-Modelle kann Sekunden dauern, die Einstellung sich derweil ändern.
      const o = useUIStore.getState().ollama
      if (o.backend === 'lm-studio' && o.localServer === 'llamacpp' && o.selectedModel === LLAMACPP_MODEL_ALIAS) {
        if (now?.server.reachable) onConnected?.()
        else setStartedAt(Date.now())
        return
      }
      if (!(now && connect(now))) setOllama({ localSetupPendingSince: Date.now() })
    } finally {
      setBusy(false)
    }
  }

  // Der Hinweis der Seite bei „antwortet nicht“ nennt „Server starten“ nur, wenn es den Knopf hier
  // auch gibt: llama.cpp empfohlen UND eingerichtet (agy F40).
  const offersStart = !!probe && probe.recommendation.runtime === 'llamacpp' && probe.installed
  useEffect(() => { onLlamaCppOffered?.(offersStart) }, [offersStart, onLlamaCppOffered])

  const fmt = (n: number): string => n.toLocaleString(language === 'en' ? 'en-US' : 'de-DE', { maximumFractionDigits: 0 })

  if (!probe) {
    return (
      <>
        <SectionTitle title={t('localSetup.section')} />
        <Card><Note tone="muted">{t('localSetup.checking')}</Note></Card>
      </>
    )
  }

  const { facts, recommendation: rec } = probe
  // „Als Standard verwenden“ bei einem fremden Server verbindet dessen Modell, nicht das empfohlene.
  const recModel = 'model' in rec ? rec.model : undefined
  const connectedModel = (usingIt ? recModel : (selectedModel || recModel)) ?? ''
  const chip = facts.platform === 'darwin'
    ? t(facts.arch === 'arm64' ? 'localSetup.chip.appleSilicon' : 'localSetup.chip.intelMac')
    : t(facts.platform === 'win32' ? 'localSetup.chip.windows' : 'localSetup.chip.linux')
  const ram = fmt(Math.round(facts.totalRamBytes / GB))
  const hardware = facts.gpu
    ? t('localSetup.hardwareGpu', { chip, ram, gpu: facts.gpu.name.replace(/^NVIDIA\s+/i, ''), vram: fmt(Math.round(facts.gpu.vramBytes / GB)) })
    : t('localSetup.hardware', { chip, ram })
  const linux = facts.platform === 'linux'

  return (
    <>
      <SectionTitle title={t('localSetup.section')} meta={hardware} />
      <Card>
        {rec.runtime === 'llamacpp' && (() => {
          const gb = fmt(rec.plan.downloadGb)
          const freeGb = probe.freeDiskBytes === null ? null : probe.freeDiskBytes / GB
          // Schon installiert: kein Download mehr, also weder Hinweis noch Platzwarnung (agy F38).
          const needsDownload = !probe.server.reachable && !probe.installed
          const diskLow = needsDownload && freeGb !== null && freeGb < rec.plan.downloadGb + 5
          // „Verbunden“ nur, wenn unser Modell antwortet — oder eben ein anderer Server bewusst übernommen wurde.
          const connectedOk = chosen === 'up' || (justConnected && !usingIt)
          return (
            <>
              <Row label={t('localSetup.llamacpp.title', { model: rec.model })} hint={t(linux ? 'localSetup.llamacpp.whyLinux' : 'localSetup.llamacpp.why')} stacked>
                {usingIt
                  ? (canStart ? <Button variant="primary" onClick={() => { void setup() }} disabled={busy || isStarting}>{t('localSetup.llamacpp.restart')}</Button> : null)
                  : probe.server.reachable
                    ? <Button variant="primary" onClick={() => { if (connect(probe)) void window.electronAPI.ollamaReleaseModels().catch(() => undefined) }}>{t('localSetup.llamacpp.use')}</Button>
                    : <Button variant="primary" onClick={() => { void setup() }} disabled={busy || waiting}>{t(probe.installed ? 'localSetup.llamacpp.restart' : 'localSetup.llamacpp.action')}</Button>}
              </Row>
              <Note tone="muted">{t(rec.plan.measured ? 'localSetup.llamacpp.measured' : linux ? 'localSetup.llamacpp.unmeasuredLinux' : 'localSetup.llamacpp.unmeasured')}</Note>
              {needsDownload && <Note tone="muted">{t(linux ? 'localSetup.llamacpp.needsLinux' : 'localSetup.llamacpp.needs', { gb })}</Note>}
              {diskLow && <Note tone="warn">{t('localSetup.llamacpp.diskLow', { free: fmt(freeGb ?? 0), gb })}</Note>}
              {waiting && (
                <Note tone="warn" action={t('localSetup.cancelWait')} onAction={() => setOllama({ localSetupPendingSince: undefined })}>
                  {t('localSetup.llamacpp.waiting')}
                </Note>
              )}
              {canStart && <Note tone="warn">{t(isStarting ? 'localSetup.llamacpp.starting' : 'localSetup.llamacpp.down', { model: connectedModel })}</Note>}
              {chosen === 'other-model' && <Note tone="warn">{t('localSetup.llamacpp.otherModel', { port: probe.port, model: connectedModel })}</Note>}
              {connectedOk && !cloudDefault && <Note tone="ok">{t('localSetup.llamacpp.done', { model: connectedModel })}</Note>}
              {connectedOk && cloudDefault && (
                <Note tone="warn" action={t('localSetup.cloudDefault.action')} onAction={() => setOllama({ defaultCloudProvider: null })}>
                  {t('localSetup.cloudDefault', { model: connectedModel, provider: CLOUD_PROVIDER_META[cloudDefault].label })}
                </Note>
              )}
              {!usingIt && !justConnected && probe.server.reachable && (
                probe.server.models.includes(LLAMACPP_MODEL_ALIAS)
                  ? <Note tone="muted">{t('localSetup.llamacpp.running')}</Note>
                  : <Note tone="warn">{t('localSetup.llamacpp.foreign', { port: probe.port })}</Note>
              )}
              {!probe.server.reachable && probe.server.foreign && <Note tone="warn">{t('localSetup.llamacpp.portBusy', { port: probe.port })}</Note>}
              {error && <Note tone="danger">{error}</Note>}
              {usingServer && (
                <Row label={t('localSetup.autoStart.label')} hint={t('localSetup.autoStart.hint')}>
                  <Toggle checked={autoStart} onChange={next => setOllama({ localServerAutoStart: next })} ariaLabel={t('localSetup.autoStart.label')} />
                </Row>
              )}
              <Note tone="muted">{t('localSetup.llamacpp.stays')}</Note>
              {probe.command && <Details title={t('localSetup.llamacpp.command')}><Code>{probe.command}</Code></Details>}
            </>
          )
        })()}
        {rec.runtime === 'polystrata' && (
          <Row label={t('localSetup.polystrata.title')} hint={t('localSetup.polystrata.why')} />
        )}
        {rec.runtime === 'ollama' && (
          <>
            <Row
              label={rec.model ? t('localSetup.ollama.titleModel', { model: rec.model }) : t('localSetup.ollama.title')}
              hint={t(rec.reason === 'small-mac' ? 'localSetup.ollama.small' : rec.reason === 'intel-mac' ? 'localSetup.ollama.intel' : rec.reason === 'linux-small' ? 'localSetup.ollama.linuxSmall' : rec.reason === 'linux-driver' ? 'localSetup.ollama.linuxDriver' : 'localSetup.ollama.other')}
            />
            <Note tone="muted">{rec.model ? t('localSetup.ollama.pull', { model: rec.model }) : t('localSetup.ollama.matrix')}</Note>
          </>
        )}
      </Card>
    </>
  )
}
