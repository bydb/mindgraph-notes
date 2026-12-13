import { useEffect, useState } from 'react'
import { useUIStore, flushUISettings } from '../../stores/uiStore'
import { useTranslation } from '../../utils/translations'
import { Card, Row, Note } from './SettingsUI'
import { AGENT_CONTEXT_DEFAULT, availableAgentContextSteps, normalizeAgentContextSetting } from '../../../shared/agentContext'
import { AGENT_ASSUMED_WINDOW, contextMismatch } from '../../../shared/polystrataStatus'
import { usePolystrataStatus } from '../../utils/polystrataStatusClient'
import { LLAMACPP_CONTEXT_MAX, llamacppContextFor, llamacppContextSteps } from '../../../shared/llamacppSetup'

type Info =
  | { state: 'loading' }
  | { state: 'not-local' }
  | { state: 'local'; modelMax: number | null; loaded: { sizeBytes: number; vramBytes: number; contextLength: number | null } | null; totalRamBytes: number }

// Kontextfenster lokaler Agentenläufe (shared/agentContext.ts). Der Main liest den Wert selbst aus
// ui-settings.json und begrenzt ihn beim Laufstart auf das Maximum des Modells — der Regler hier
// zeigt dieselbe Grenze, entscheidet sie aber nicht.
export function AgentContextCard() {
  const isPoly = useUIStore(s => s.ollama.backend === 'lm-studio' && s.ollama.localServer === 'polystrata')
  const isLlamaCpp = useUIStore(s => s.ollama.backend === 'lm-studio' && s.ollama.localServer === 'llamacpp')
  return isPoly ? <PolystrataContextCard /> : isLlamaCpp ? <LlamaCppContextCard /> : <OllamaContextCard />
}

// llama.cpp legt das Fenster beim Start fest (`-c`). Der Regler speichert denselben Wert wie bei
// Ollama; wirksam wird er über einen Neustart des Servers (`llamacpp-restart`), den der Nutzer hier
// ausdrücklich auslöst. Obergrenze und Messwerte: shared/llamacppSetup.ts (`LLAMACPP_CONTEXT_MAX`).
function LlamaCppContextCard() {
  const { t, language } = useTranslation()
  const stored = useUIStore(s => s.noteAgentLocalContextTokens)
  const setStored = useUIStore(s => s.setNoteAgentLocalContextTokens)
  // undefined = noch nicht gefragt, null = Server läuft nicht (oder nennt kein Fenster).
  const [running, setRunning] = useState<number | null | undefined>(undefined)
  const [restarting, setRestarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const fmt = (n: number): string => n.toLocaleString(language === 'en' ? 'en-US' : 'de-DE')
  const steps = llamacppContextSteps()
  const wanted = llamacppContextFor(stored)
  const index = Math.max(0, steps.indexOf(wanted))

  const probe = async (): Promise<number | null> => {
    const res = await window.electronAPI.llamacppProbe().catch(() => null)
    const now = res?.contextRunning ?? null
    setRunning(now)
    return now
  }
  useEffect(() => { void probe() }, [])
  // Nach dem Neustart lädt der Server das Modell: nachfragen, bis er mit dem neuen Fenster antwortet.
  useEffect(() => {
    if (!restarting) return
    let alive = true
    let tries = 0
    const timer = setInterval(() => {
      tries++
      void probe().then(now => {
        if (!alive) return
        if (now === wanted) setRestarting(false)
        else if (tries >= 60) { setRestarting(false); setError(t('settings.agentContext.llama.restartTimeout')) }
      })
    }, 5000)
    return () => { alive = false; clearInterval(timer) }
  }, [restarting, wanted])

  const change = async (next: number): Promise<void> => {
    const before = stored
    setStored(next)
    setSaveFailed(false)
    setError(null)
    // Sofort schreiben: der Main liest den Wert beim Serverstart aus ui-settings.json.
    const ok = await flushUISettings()
    if (!ok) { setStored(before); setSaveFailed(true) }
  }
  const restart = async (): Promise<void> => {
    setError(null)
    setRestarting(true)
    const res = await window.electronAPI.llamacppRestart().catch(e => ({ ok: false as const, error: e instanceof Error ? e.message : String(e) }))
    if (!res.ok) { setRestarting(false); setError(res.error) }
  }

  return (
    <Card>
      <Row label={t('settings.agentContext.llama.label')} hint={t('settings.agentContext.llama.hint')} stacked>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <input
            type="range"
            className="sui-range"
            aria-label={t('settings.agentContext.llama.label')}
            min={0}
            max={Math.max(1, steps.length - 1)}
            step={1}
            value={index}
            disabled={restarting}
            onChange={e => { void change(steps[Number(e.target.value)] ?? AGENT_CONTEXT_DEFAULT) }}
          />
          <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
            {t('settings.agentContext.value', { n: fmt(wanted) })}{wanted === AGENT_CONTEXT_DEFAULT ? ` · ${t('settings.agentContext.default')}` : ''}
          </span>
        </div>
      </Row>
      {restarting
        ? <Note tone="muted">{t('settings.agentContext.llama.restarting', { n: fmt(wanted) })}</Note>
        : running === undefined ? null
        : running === null
          ? <Note tone="muted">{t('settings.agentContext.llama.notRunning', { n: fmt(wanted) })}</Note>
          : running === wanted
            ? <Note tone="muted">{t('settings.agentContext.llama.running', { n: fmt(running) })}</Note>
            : <Note tone="warn" action={t('settings.agentContext.llama.restart')} onAction={() => { void restart() }}>{t('settings.agentContext.llama.restartNeeded', { n: fmt(wanted), running: fmt(running) })}</Note>}
      {normalizeAgentContextSetting(stored) > LLAMACPP_CONTEXT_MAX && <Note tone="muted">{t('settings.agentContext.llama.clamped', { n: fmt(normalizeAgentContextSetting(stored)), max: fmt(LLAMACPP_CONTEXT_MAX) })}</Note>}
      <Note tone="muted">{t('settings.agentContext.llama.measured', { max: fmt(LLAMACPP_CONTEXT_MAX) })}</Note>
      {error && <Note tone="danger">{error}</Note>}
      {saveFailed && <Note tone="danger">{t('settings.agentContext.saveFailed')}</Note>}
    </Card>
  )
}

// PolyStrata legt das Fenster beim Start fest — kein Regler, nur ablesen und bei Abweichung warnen
// (docs/codex-collab/polystrata-agent-karten.md, agy Frage 2). Der Agent rechnet auf diesem Weg
// weiter mit AGENT_ASSUMED_WINDOW; das gemeldete Fenster ändert das Budget (noch) nicht.
function PolystrataContextCard() {
  const { t, language } = useTranslation()
  const rawPort = useUIStore(s => s.ollama.lmStudioPort)
  const { status, loading, refresh, port } = usePolystrataStatus(rawPort, true)
  const fmt = (n: number): string => n.toLocaleString(language === 'en' ? 'en-US' : 'de-DE')
  const ready = status?.state === 'ready'
  const n = ready ? status.context : null
  const mismatch = contextMismatch(n)
  const recheck = { action: t('polystrata.live.recheck'), onAction: refresh, actionDisabled: loading }
  const stateText = !status
    ? (loading ? t('polystrata.live.checking', { port }) : t('polystrata.live.offline', { port }))
    : status.state === 'foreign' ? t('polystrata.live.foreign', { port })
    : status.state === 'loading' ? t('polystrata.live.loading')
    : status.state === 'offline' ? t('polystrata.live.offline', { port })
    : null
  return (
    <Card>
      <Row label={t('polystrata.context.label')} hint={t('polystrata.context.hint')} />
      {n
        ? <Note tone="muted" {...recheck}>{t('polystrata.context.reported', { n: fmt(n) })}{status?.model ? ` ${t('polystrata.live.model', { model: status.model })}` : ''}</Note>
        : <Note tone={status?.state === 'foreign' ? 'warn' : 'muted'} {...recheck}>{stateText ? `${stateText} ` : ''}{t('polystrata.context.unknown', { n: fmt(AGENT_ASSUMED_WINDOW) })}</Note>}
      {n && mismatch === 'smaller' && <Note tone="warn">{t('polystrata.context.smaller', { n: fmt(n), assumed: fmt(AGENT_ASSUMED_WINDOW) })}</Note>}
      {n && mismatch === 'larger' && <Note tone="muted">{t('polystrata.context.larger', { n: fmt(n), assumed: fmt(AGENT_ASSUMED_WINDOW) })}</Note>}
    </Card>
  )
}

function OllamaContextCard() {
  const { t, language } = useTranslation()
  const stored = useUIStore(s => s.noteAgentLocalContextTokens)
  const setStored = useUIStore(s => s.setNoteAgentLocalContextTokens)
  const model = useUIStore(s => s.ollama.moduleModelOverrides?.['note-agent'] || s.ollama.selectedModel || '')
  const isLmStudio = useUIStore(s => s.ollama.backend === 'lm-studio')
  const [info, setInfo] = useState<Info>({ state: 'loading' })
  const [saveFailed, setSaveFailed] = useState(false)

  useEffect(() => {
    let alive = true
    if (isLmStudio || !model) { setInfo({ state: 'not-local' }); return }
    setInfo({ state: 'loading' })
    window.electronAPI.noteAgentContextInfo({ model }).then(res => {
      if (!alive) return
      if (!res.success || !res.local) { setInfo({ state: 'not-local' }); return }
      setInfo({ state: 'local', modelMax: res.modelMax ?? null, loaded: res.loaded ?? null, totalRamBytes: res.totalRamBytes ?? 0 })
    }).catch(() => { if (alive) setInfo({ state: 'not-local' }) })
    return () => { alive = false }
  }, [model, isLmStudio])

  const fmt = (n: number): string => n.toLocaleString(language === 'en' ? 'en-US' : 'de-DE')
  const gb = (bytes: number): string => (bytes / 1024 ** 3).toLocaleString(language === 'en' ? 'en-US' : 'de-DE', { maximumFractionDigits: 1 })
  const wanted = normalizeAgentContextSetting(stored)
  const steps = info.state === 'local' ? availableAgentContextSteps(info.modelMax) : [AGENT_CONTEXT_DEFAULT]
  const index = Math.max(0, steps.reduce((best, step, i) => (step <= wanted ? i : best), 0))
  const effective = steps[index]
  const disabled = info.state !== 'local' || steps.length < 2

  const change = async (next: number): Promise<void> => {
    const before = stored
    setStored(next)
    setSaveFailed(false)
    // Sofort schreiben: der Main liest den Wert beim Laufstart aus ui-settings.json.
    const ok = await flushUISettings()
    if (!ok) { setStored(before); setSaveFailed(true) }
  }

  return (
    <Card>
      <Row label={t('settings.agentContext.label')} hint={t('settings.agentContext.hint')} stacked>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <input
            type="range"
            className="sui-range"
            aria-label={t('settings.agentContext.label')}
            min={0}
            max={Math.max(1, steps.length - 1)}
            step={1}
            value={index}
            disabled={disabled}
            onChange={e => { void change(steps[Number(e.target.value)] ?? AGENT_CONTEXT_DEFAULT) }}
          />
          <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
            {t('settings.agentContext.value', { n: fmt(effective) })}{effective === AGENT_CONTEXT_DEFAULT ? ` · ${t('settings.agentContext.default')}` : ''}
          </span>
        </div>
      </Row>
      {info.state === 'not-local' && <Note tone="muted">{t('settings.agentContext.notLocal')}</Note>}
      {info.state === 'local' && (
        <Note tone="muted">
          {info.modelMax
            ? t('settings.agentContext.modelMax', { model, n: fmt(info.modelMax) })
            : t('settings.agentContext.modelMaxUnknown', { model })}
          {' '}
          {info.loaded
            // Ohne Fensterangabe: Ollama meldet bei MLX-Modellen weiter das zuerst geladene Fenster,
            // auch wenn ein Lauf längst mehr verarbeitet (gemessen 24.11.2026).
            ? t('settings.agentContext.loadedNoCtx', {
                size: gb(info.loaded.sizeBytes),
                ram: gb(info.totalRamBytes),
                gpu: Math.round((info.loaded.vramBytes / info.loaded.sizeBytes) * 100)
              })
            : t('settings.agentContext.notLoaded', { ram: gb(info.totalRamBytes) })}
        </Note>
      )}
      {info.state === 'local' && wanted > effective && <Note tone="warn">{t('settings.agentContext.clamped', { n: fmt(wanted) })}</Note>}
      {info.state === 'local' && effective > AGENT_CONTEXT_DEFAULT && <Note tone="warn">{t('settings.agentContext.raised')}</Note>}
      {saveFailed && <Note tone="danger">{t('settings.agentContext.saveFailed')}</Note>}
    </Card>
  )
}
