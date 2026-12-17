// Geführte PolyStrata-Einrichtung (Stufe 1): drei nummerierte, immer sichtbare Schritte mit
// Begründung — prüfen, laden und einrichten, verbinden. Die Entscheidungen stehen in
// shared/polystrataSetup.ts, das Auslesen und Starten in main/polystrata/ipc.ts.
import { useEffect, useState } from 'react'
import { useUIStore } from '../../stores/uiStore'
import { useTranslation, type TranslationKey } from '../../utils/translations'
import { firstChatModel } from '../../../shared/chatModels'
import { connectPolystrata, isLocalSetupPending } from '../../utils/useLocalSetupAutoConnect'
import { polystrataHardwareBlocked, NVIDIA_DRIVER_URL, type PolystrataProbeResult, type PolystrataProgress } from '../../../shared/polystrataSetup'
import { ExternalLink } from '../Shared/ExternalLink'
import { Button, Card, Code, Note, Row, SectionTitle, Toggle } from './SettingsUI'

const TONE = { ok: 'ok', warn: 'warn', fail: 'danger' } as const

type ConnectState =
  | { kind: 'idle' }
  | { kind: 'waiting' }
  | { kind: 'noModel' }
  | { kind: 'done'; model: string }

export function PolystrataSetupCard({ onConnected }: { onConnected?: () => void }) {
  const { t } = useTranslation()
  const setOllama = useUIStore(s => s.setOllama)
  const [probe, setProbe] = useState<PolystrataProbeResult | null>(null)
  const [checking, setChecking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<PolystrataProgress | null>(null)
  const [windowOpen, setWindowOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [connect, setConnect] = useState<ConnectState>({ kind: 'idle' })

  useEffect(() => window.electronAPI.onPolystrataProgress(setProgress), [])
  // Gleich beim Öffnen prüfen: ein Einsteiger soll die Empfehlung sehen, ohne etwas anzuklicken.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void runProbe() }, [])

  const runProbe = async (): Promise<PolystrataProbeResult | null> => {
    setChecking(true)
    try {
      const result = await window.electronAPI.polystrataProbe()
      setProbe(result)
      return result
    } finally {
      setChecking(false)
    }
  }

  /** true = das Fenster wurde geöffnet. */
  const runAction = async (action: 'install' | 'start'): Promise<boolean> => {
    setBusy(true)
    setError(null)
    setWindowOpen(false)
    try {
      const result = action === 'install'
        ? await window.electronAPI.polystrataInstall(true)
        : await window.electronAPI.polystrataStart(true)
      if (result.ok) setWindowOpen(true)
      else setError(result.error)
      await runProbe()
      return result.ok
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  const runConnect = async () => {
    const result = await runProbe()
    if (!result || !result.server.reachable) { setConnect({ kind: 'waiting' }); return }
    const model = firstChatModel(result.server.models.map(name => ({ name })))
    if (!model) { setConnect({ kind: 'noModel' }); return }
    // PolyStrata spricht dasselbe Protokoll wie LM Studio und nutzt deshalb denselben Weg.
    setOllama({ enabled: true, backend: 'lm-studio', localServer: 'polystrata', lmStudioPort: result.port, selectedModel: model })
    // Das in Ollama geladene Modell freigeben, sonst liegt es neben dem von PolyStrata im Grafikspeicher.
    void window.electronAPI.ollamaReleaseModels().catch(() => undefined)
    setConnect({ kind: 'done', model })
    onConnected?.()
  }

  // Ein Klick: prüfen, laden und einrichten, verbinden — dieselben drei Schritte wie unten, nur
  // ohne Zwischenhalt. Der Download und das Laden des Modells dauern; deshalb fragt die Karte
  // danach von selbst nach, bis der Server antwortet.
  // Das Warten steht gespeichert im Store und das Verbinden läuft auf App-Ebene
  // (utils/useLocalSetupAutoConnect.ts): es überlebt geschlossene Einstellungen und einen Neustart.
  const auto = useUIStore(s => isLocalSetupPending(s.ollama.polystrataPendingSince))
  const connectedModel = useUIStore(s => s.ollama.backend === 'lm-studio' && s.ollama.localServer === 'polystrata' ? s.ollama.selectedModel : '')
  const usingServer = useUIStore(s => s.ollama.backend === 'lm-studio' && s.ollama.localServer === 'polystrata')
  const autoStart = useUIStore(s => s.ollama.localServerAutoStart === true)
  const runAll = async () => {
    setConnect({ kind: 'idle' })
    const result = await runProbe()
    if (!result?.assessment.plan) return
    // Schlug Laden oder Starten fehl, gibt es nichts, worauf zu warten wäre: sonst stünden Fehler
    // und „Einrichtung läuft“ nebeneinander und der Knopf bliebe 24 h gesperrt (agy F05).
    if (!result.server.reachable && !(await runAction(result.installed && result.modelInstalled ? 'start' : 'install'))) return
    const model = connectPolystrata(await runProbe())
    if (model) { setConnect({ kind: 'done', model }); onConnected?.() }
    else setOllama({ polystrataPendingSince: Date.now() })
  }
  // Hat die App inzwischen verbunden, zeigt die Karte das an.
  useEffect(() => {
    if (!auto && connectedModel && connect.kind === 'idle' && probe?.server.reachable) { setConnect({ kind: 'done', model: connectedModel }); onConnected?.() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, connectedModel])
  useEffect(() => {
    if (!auto) return
    const timer = setInterval(() => { void window.electronAPI.polystrataProbe().then(setProbe).catch(() => undefined) }, 10_000)
    return () => clearInterval(timer)
  }, [auto])

  const plan = probe?.assessment.plan ?? null
  // Liegt PolyStrata schon da, aber mit einem anderen Modell als dem empfohlenen (oder aus einem
  // älteren Stand), heißt der Schritt weiter „Laden und einrichten“.
  const ready = probe?.installed === true && probe.modelInstalled
  const progressText = progress
    ? progress.phase === 'download'
      ? t('polystrata.progress.download', { mb: Math.round((progress.receivedBytes ?? 0) / (1024 * 1024)) })
      : t(`polystrata.progress.${progress.phase}` as TranslationKey)
    : null

  return (
    <>
      <SectionTitle title={t('polystrata.section')} meta={t('polystrata.sectionMeta')} />
      <Card anchor="ai-polystrata">
        <Note>{t('polystrata.why')} {t('polystrata.experimental')}</Note>

        <Row
          label={plan ? t('polystrata.oneClick.title', { model: plan.label }) : t('polystrata.oneClick.titleNoPlan')}
          hint={plan
            ? t('polystrata.oneClick.hint', { gpu: probe?.assessment.gpu?.name ?? '', gb: plan.downloadGb })
            : probe ? t('polystrata.oneClick.hintNoPlan') : t('polystrata.checking')}
          stacked
        >
          <Button variant="primary" onClick={() => { void runAll() }} disabled={!plan || busy || checking || auto || connect.kind === 'done'}>
            {t('polystrata.oneClick.action')}
          </Button>
        </Row>
        {/* Karte oder Treiber reichen nicht: nicht nur auf Ollama verweisen, sondern hinführen (agy F22). */}
        {probe && !plan && usingServer && !checking && !busy && !probe.server.reachable && polystrataHardwareBlocked(probe.assessment) && (
          <Note tone="warn" action={t('polystrata.noPlan.useOllama')} onAction={() => setOllama({ backend: 'ollama', selectedModel: '', polystrataPendingSince: undefined })}>
            {t('polystrata.noPlan.switch')}
          </Note>
        )}
        {auto && (
          <Note tone="warn" action={t('localSetup.cancelWait')} onAction={() => setOllama({ polystrataPendingSince: undefined })}>
            {t('polystrata.oneClick.waiting')}
          </Note>
        )}
        {usingServer && (
          <Row label={t('localSetup.autoStart.label')} hint={t('localSetup.autoStart.hint')}>
            <Toggle checked={autoStart} onChange={next => setOllama({ localServerAutoStart: next })} ariaLabel={t('localSetup.autoStart.label')} />
          </Row>
        )}
        <Note>{t('polystrata.oneClick.steps')}</Note>

        <Row label={t('polystrata.step1.title')} hint={t('polystrata.step1.hint')}>
          <Button onClick={() => { void runProbe() }} disabled={checking || busy}>
            {checking ? t('polystrata.checking') : probe ? t('polystrata.step1.again') : t('polystrata.step1.action')}
          </Button>
        </Row>
        {probe?.assessment.checks.map(check => (
          <Note key={check.id} tone={TONE[check.status]}>
            {t(`polystrata.check.${check.code}` as TranslationKey, check.values)}
            {check.code === 'driver.old' && <> <ExternalLink href={NVIDIA_DRIVER_URL}>{t('polystrata.driverLink')}</ExternalLink></>}
          </Note>
        ))}

        <Row
          label={t('polystrata.step2.title')}
          hint={!probe || !plan
            ? t('polystrata.step2.hintNoPlan')
            : ready
              ? t('polystrata.step2.startHint', { dir: probe.installDir })
              : t('polystrata.step2.hint', { tag: probe.tag, dir: probe.installDir, gb: plan.downloadGb })}
          disabled={!plan}
        >
          {ready && plan && (
            <Button variant="link" onClick={() => { void runAction('install') }} disabled={busy}>
              {t('polystrata.step2.reinstall')}
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() => { void runAction(ready ? 'start' : 'install') }}
            disabled={!plan || busy}
          >
            {ready ? t('polystrata.step2.start') : t('polystrata.step2.action')}
          </Button>
        </Row>
        {probe?.command && !ready && (
          <Note>{t('polystrata.step2.command')} <Code>{probe.command}</Code></Note>
        )}
        {busy && progressText && <Note>{progressText}</Note>}
        {windowOpen && <Note tone="ok">{t('polystrata.step2.window')}</Note>}
        {error && <Note tone="danger">{t('polystrata.error', { error })}</Note>}

        <Row label={t('polystrata.step3.title')} hint={t('polystrata.step3.hint', { port: probe?.port ?? 8080 })}>
          <Button variant={probe?.server.reachable ? 'primary' : 'secondary'} onClick={() => { void runConnect() }} disabled={checking || busy}>
            {t('polystrata.step3.action')}
          </Button>
        </Row>
        {connect.kind === 'idle' && probe?.server.reachable && (
          <Note tone="ok">{t('polystrata.step3.already', { port: probe.port })}</Note>
        )}
        {connect.kind === 'waiting' && <Note tone="warn">{t('polystrata.step3.waiting', { port: probe?.port ?? 8080 })}</Note>}
        {connect.kind === 'noModel' && <Note tone="warn">{t('polystrata.step3.noModel')}</Note>}
        {connect.kind === 'done' && <Note tone="ok">{t('polystrata.step3.done', { model: connect.model })}</Note>}
      </Card>
    </>
  )
}
