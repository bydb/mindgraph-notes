// Geführte PolyStrata-Einrichtung (Stufe 1): drei nummerierte, immer sichtbare Schritte mit
// Begründung — prüfen, laden und einrichten, verbinden. Die Entscheidungen stehen in
// shared/polystrataSetup.ts, das Auslesen und Starten in main/polystrata/ipc.ts.
import { useEffect, useState } from 'react'
import { useUIStore } from '../../stores/uiStore'
import { useTranslation, type TranslationKey } from '../../utils/translations'
import { firstChatModel } from '../../../shared/chatModels'
import { NVIDIA_DRIVER_URL, type PolystrataProbeResult, type PolystrataProgress } from '../../../shared/polystrataSetup'
import { ExternalLink } from '../Shared/ExternalLink'
import { Button, Card, Code, Note, Row, SectionTitle } from './SettingsUI'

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

  const runAction = async (action: 'install' | 'start') => {
    setBusy(true)
    setError(null)
    setWindowOpen(false)
    try {
      const result = action === 'install'
        ? await window.electronAPI.polystrataInstall()
        : await window.electronAPI.polystrataStart()
      if (result.ok) setWindowOpen(true)
      else setError(result.error)
      await runProbe()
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
    setConnect({ kind: 'done', model })
    onConnected?.()
  }

  const plan = probe?.assessment.plan ?? null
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
            : probe.installed
              ? t('polystrata.step2.startHint', { dir: probe.installDir })
              : t('polystrata.step2.hint', { tag: probe.tag, dir: probe.installDir, gb: plan.downloadGb })}
          disabled={!plan}
        >
          {probe?.installed && plan && (
            <Button variant="link" onClick={() => { void runAction('install') }} disabled={busy}>
              {t('polystrata.step2.reinstall')}
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() => { void runAction(probe?.installed ? 'start' : 'install') }}
            disabled={!plan || busy}
          >
            {probe?.installed ? t('polystrata.step2.start') : t('polystrata.step2.action')}
          </Button>
        </Row>
        {probe?.command && !probe.installed && (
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
