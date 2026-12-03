import type { ReactElement } from 'react'
import { useUIStore } from '../../stores/uiStore'
import { useTranslation } from '../../utils/translations'
import { Card, Row, Note } from './SettingsUI'
import { usePolystrataStatus } from '../../utils/polystrataStatusClient'
import type { PolystrataMemoryReading } from '../../../shared/polystrataStatus'

const GB = 1024 ** 3
// Darunter wird es auf der Karte eng (Prefill-Puffer bei langen Texten, agy F05).
const TIGHT_FREE_BYTES = 1.5 * GB

// Speicherbild, wenn PolyStrata gewählt ist (docs/codex-collab/polystrata-agent-karten.md).
// Bewusst getrennt von der Ollama-Karte (MemoryPictureCard): keine Rechnung je Token, kein
// „Platz schaffen“ — nur was gerade belegt ist, aus PolyStratas /v1/status (sonst nvidia-smi).
export function PolystrataMemoryCard(): ReactElement {
  const { t, language } = useTranslation()
  const rawPort = useUIStore(s => s.ollama.lmStudioPort)
  const { status, loading, refresh, port } = usePolystrataStatus(rawPort, true)
  const locale = language === 'en' ? 'en-US' : 'de-DE'
  const gb = (bytes: number): string => (bytes / GB).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const fmt = (n: number): string => n.toLocaleString(locale)
  const recheck = { action: t('polystrata.live.recheck'), onAction: refresh, actionDisabled: loading }

  const bar = (title: string, r: PolystrataMemoryReading): ReactElement => {
    const free = r.totalBytes - r.usedBytes
    const pct = (b: number): string => `${(b / r.totalBytes) * 100}%`
    return (
      <div className="sui-membar-wrap">
        <div className="sui-membar" role="img" aria-label={`${title}: ${gb(r.usedBytes)} / ${gb(r.totalBytes)} GB`}>
          {r.usedBytes > 0 && <div className="sui-membar-seg is-model" style={{ width: pct(r.usedBytes) }} />}
          {free > 0 && <div className="sui-membar-seg is-free" style={{ width: pct(free) }} />}
        </div>
        <div className="sui-membar-legend">
          <span className="sui-membar-key"><b>{title}</b></span>
          <span className="sui-membar-key"><i className="sui-membar-dot is-model" />{t('polystrata.memory.used')} {gb(r.usedBytes)} GB</span>
          <span className="sui-membar-key"><i className="sui-membar-dot is-free" />{t('polystrata.memory.free')} {gb(free)} GB</span>
          <span className="sui-membar-total">{t('polystrata.memory.total', { gb: gb(r.totalBytes) })}</span>
        </div>
      </div>
    )
  }

  if (!status || status.state !== 'ready') {
    const text = !status
      ? (loading ? t('polystrata.live.checking', { port }) : t('polystrata.live.offline', { port }))
      : status.state === 'foreign' ? t('polystrata.live.foreign', { port })
      : status.state === 'loading' ? t('polystrata.live.loading')
      : t('polystrata.live.offline', { port })
    return (
      <Card>
        <Row label={t('polystrata.memory.label')} hint={t('polystrata.memory.hint')} />
        <Note tone={status?.state === 'foreign' ? 'warn' : 'muted'} {...recheck}>{text}</Note>
      </Card>
    )
  }

  const { gpu, ram, context, model, gpuName } = status
  const gpuFree = gpu ? gpu.totalBytes - gpu.usedBytes : null
  const gpuTitle = gpuName ? `${t('polystrata.memory.gpu')} · ${gpuName}` : t('polystrata.memory.gpu')
  const modelText = model ? ` ${t('polystrata.live.model', { model })}` : ''
  return (
    <Card>
      {gpu || ram
        ? (
          <Row label={t('polystrata.memory.label')} hint={t('polystrata.memory.hint')} stacked>
            <div className="sui-membar-wrap">
              {gpu && bar(gpuTitle, gpu)}
              {ram && bar(t('polystrata.memory.ram'), ram)}
            </div>
          </Row>
        )
        : <Row label={t('polystrata.memory.label')} hint={t('polystrata.memory.hint')} />}
      {/* Ohne Grafikspeicherwert trägt diese Note „Neu prüfen“ — der Knopf darf nie fehlen (agy G03). */}
      {!gpu && <Note tone="muted" {...recheck}>{t('polystrata.memory.noGpu')}{modelText}</Note>}
      {gpu && (
        <Note tone="muted" {...recheck}>
          {context
            ? t('polystrata.memory.summary', { used: gb(gpu.usedBytes), total: gb(gpu.totalBytes), free: gb(gpuFree ?? 0), n: fmt(context) })
            : t('polystrata.memory.summaryNoCtx', { used: gb(gpu.usedBytes), total: gb(gpu.totalBytes), free: gb(gpuFree ?? 0) })}
          {modelText}
        </Note>
      )}
      {gpuFree !== null && gpuFree < TIGHT_FREE_BYTES
        ? <Note tone="warn">{t('polystrata.memory.tight', { free: gb(gpuFree) })}</Note>
        : gpu && <Note tone="muted">{t('polystrata.memory.grow')}</Note>}
      {status.elastic && <Note tone="muted">{t('polystrata.memory.elastic')}</Note>}
      {status.gpuSource === 'nvidia-smi' && (
        <Note tone="muted">
          {t('polystrata.memory.smi')}
          {status.gpuCount && status.gpuCount > 1 ? ` ${t('polystrata.memory.smiMulti', { n: status.gpuCount })}` : ''}
        </Note>
      )}
      {status.needsKey && <Note tone="muted">{t('polystrata.memory.key')}</Note>}
    </Card>
  )
}
