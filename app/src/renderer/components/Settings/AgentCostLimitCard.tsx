import { useState } from 'react'
import { useUIStore, flushUISettings } from '../../stores/uiStore'
import { useTranslation } from '../../utils/translations'
import { Card, Row, Note, Select } from './SettingsUI'
import { AGENT_COST_LIMIT_STEPS_USD, normalizeAgentCostLimit } from '../../../shared/agentCostLimit'

// Kostengrenze je Cloud-Lauf des Notiz-Agenten (shared/agentCostLimit.ts). Der Main liest den
// Wert beim Laufstart selbst aus ui-settings.json — deshalb wird sofort geschrieben.
export function AgentCostLimitCard() {
  const { t, language } = useTranslation()
  const stored = useUIStore(s => s.noteAgentCostLimitUsd)
  const setStored = useUIStore(s => s.setNoteAgentCostLimitUsd)
  const [saveFailed, setSaveFailed] = useState(false)
  const value = normalizeAgentCostLimit(stored)
  const fmt = (n: number): string => n.toLocaleString(language === 'en' ? 'en-US' : 'de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  // Ein von Hand gesetzter Betrag außerhalb der Stufen bleibt wählbar.
  const steps = (AGENT_COST_LIMIT_STEPS_USD as readonly number[]).includes(value) ? [...AGENT_COST_LIMIT_STEPS_USD] : [...AGENT_COST_LIMIT_STEPS_USD, value].sort((a, b) => a - b)

  const change = async (next: number): Promise<void> => {
    const before = stored
    setStored(next)
    setSaveFailed(false)
    const ok = await flushUISettings()
    if (!ok) { setStored(before); setSaveFailed(true) }
  }

  return (
    <Card>
      <Row label={t('settings.agentCost.label')} hint={t('settings.agentCost.hint')}>
        <Select aria-label={t('settings.agentCost.label')} value={String(value)} onChange={e => { void change(Number(e.target.value)) }}>
          {steps.map(step => (
            <option key={step} value={String(step)}>{step === 0 ? t('settings.agentCost.off') : t('settings.agentCost.value', { n: fmt(step) })}</option>
          ))}
        </Select>
      </Row>
      {value === 0 && <Note tone="warn">{t('settings.agentCost.offNote')}</Note>}
      {saveFailed && <Note tone="danger">{t('settings.agentContext.saveFailed')}</Note>}
    </Card>
  )
}
