// „Empfehlung für diesen Rechner“: sagt einem Einsteiger, welches lokale Modell hier passt, und
// richtet llama.cpp auf dem Mac und unter Linux (NVIDIA-Karte) mit einem Klick ein. Die Entscheidung steht in
// shared/llamacppSetup.ts, das Auslesen und Starten in main/llamacpp/ipc.ts. Für Windows verweist
// die Karte auf die geführte PolyStrata-Einrichtung weiter unten.
import { useCallback, useEffect, useRef, useState } from 'react'
import { connectLlamaCpp, isLocalSetupPending } from '../../utils/useLocalSetupAutoConnect'
import { useUIStore } from '../../stores/uiStore'
import { useTranslation } from '../../utils/translations'
import { LLAMACPP_MODEL_ALIAS, type LlamaCppProbeResult } from '../../../shared/llamacppSetup'
import { CLOUD_PROVIDER_META, cloudRoutesForFeature } from '../../../shared/llmBackend'
import { Button, Card, Code, Details, Note, Row, SectionTitle, Toggle } from './SettingsUI'

const GB = 1024 ** 3
const POLL_MS = 10_000

export function LocalSetupCard({ onConnected }: { onConnected?: () => void }) {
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

  // Das Verbinden selbst übernimmt useLocalSetupAutoConnect auf App-Ebene; hier nur die Anzeige nachziehen.
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => { void runProbe() }, POLL_MS)
    return () => clearInterval(timer)
  }, [waiting, runProbe])

  const setup = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const result = await window.electronAPI.llamacppSetup()
      if (!result.ok) { setError(result.error); return }
      const now = await runProbe()
      if (!(now && connect(now))) setOllama({ localSetupPendingSince: Date.now() })
    } finally {
      setBusy(false)
    }
  }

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
          const diskLow = !probe.server.reachable && freeGb !== null && freeGb < rec.plan.downloadGb + 5
          return (
            <>
              <Row label={t('localSetup.llamacpp.title', { model: rec.model })} hint={t(linux ? 'localSetup.llamacpp.whyLinux' : 'localSetup.llamacpp.why')} stacked>
                {usingIt
                  ? null
                  : probe.server.reachable
                    ? <Button variant="primary" onClick={() => { connect(probe) }}>{t('localSetup.llamacpp.use')}</Button>
                    : <Button variant="primary" onClick={() => { void setup() }} disabled={busy || waiting}>{t(probe.installed ? 'localSetup.llamacpp.restart' : 'localSetup.llamacpp.action')}</Button>}
              </Row>
              <Note tone="muted">{t(rec.plan.measured ? 'localSetup.llamacpp.measured' : linux ? 'localSetup.llamacpp.unmeasuredLinux' : 'localSetup.llamacpp.unmeasured')}</Note>
              {!probe.server.reachable && <Note tone="muted">{t(linux ? 'localSetup.llamacpp.needsLinux' : 'localSetup.llamacpp.needs', { gb })}</Note>}
              {diskLow && <Note tone="warn">{t('localSetup.llamacpp.diskLow', { free: fmt(freeGb ?? 0), gb })}</Note>}
              {waiting && (
                <Note tone="warn" action={t('localSetup.cancelWait')} onAction={() => setOllama({ localSetupPendingSince: undefined })}>
                  {t('localSetup.llamacpp.waiting')}
                </Note>
              )}
              {(justConnected || usingIt) && !cloudDefault && <Note tone="ok">{t('localSetup.llamacpp.done', { model: connectedModel })}</Note>}
              {(justConnected || usingIt) && cloudDefault && (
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
