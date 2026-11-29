import { useEffect, useState } from 'react'
import { useTranslation } from '../../utils/translations'
import type { WebhookTargetView } from '../../../shared/webhookTargets'

// Ziel-Auswahl des Bausteins „n8n-Webhook auslösen“. Die Ziele liegen im Main (verschlüsselt, nur
// über Systemdialog angelegt); der Ablauf speichert nur die Kennung.
export function WebhookTargetField({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { t } = useTranslation()
  const [targets, setTargets] = useState<WebhookTargetView[]>([])
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ name: '', url: '', secretHeaderName: '', secretValue: '' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const reload = async () => {
    const res = await window.electronAPI.webhookTargetsList()
    setTargets(res.targets ?? [])
    if (!res.success) setError(res.error || null)
  }
  useEffect(() => { void reload() }, [])

  const add = async () => {
    setError(null); setBusy(true)
    const res = await window.electronAPI.webhookTargetAdd({
      name: form.name, url: form.url,
      ...(form.secretHeaderName.trim() || form.secretValue ? { secretHeaderName: form.secretHeaderName, secretValue: form.secretValue } : {})
    })
    setBusy(false)
    if (!res.success || !res.target) { setError(res.error || t('webhookTarget.failed')); return }
    setForm({ name: '', url: '', secretHeaderName: '', secretValue: '' })
    setAdding(false)
    await reload()
    onChange(res.target.id)
  }
  const remove = async () => {
    if (!value) return
    setError(null)
    const res = await window.electronAPI.webhookTargetRemove(value)
    if (!res.success) { if (res.error && res.error !== 'Nicht entfernt.') setError(res.error); return }
    await reload()
    onChange('')
  }

  const current = targets.find(x => x.id === value)
  return (
    <div className="wf-webhook">
      <select className="wf-input" value={value} onChange={e => onChange(e.target.value)}>
        <option value="">—</option>
        {targets.map(x => <option key={x.id} value={x.id}>{x.name} ({x.origin})</option>)}
        {value && !current && <option value={value}>{t('webhookTarget.missing')}</option>}
      </select>
      <div className="wf-webhook__actions">
        {!adding && <button type="button" className="wf-btn wf-btn--ghost" onClick={() => setAdding(true)}>{t('webhookTarget.new')}</button>}
        {current && !adding && <button type="button" className="wf-btn wf-btn--ghost" onClick={() => void remove()}>{t('webhookTarget.remove')}</button>}
      </div>
      {adding && (
        <div className="wf-webhook__form">
          <input className="wf-input" placeholder={t('webhookTarget.name')} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          <input className="wf-input" placeholder="https://n8n.example/webhook/…" value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} />
          <input className="wf-input" placeholder={t('webhookTarget.headerName')} value={form.secretHeaderName} onChange={e => setForm({ ...form, secretHeaderName: e.target.value })} />
          <input className="wf-input" type="password" placeholder={t('webhookTarget.headerValue')} value={form.secretValue} onChange={e => setForm({ ...form, secretValue: e.target.value })} />
          <div className="wf-webhook__actions">
            <button type="button" className="wf-btn" disabled={busy || !form.name.trim() || !form.url.trim()} onClick={() => void add()}>{t('webhookTarget.add')}</button>
            <button type="button" className="wf-btn wf-btn--ghost" onClick={() => { setAdding(false); setError(null); setForm({ name: '', url: '', secretHeaderName: '', secretValue: '' }) }}>{t('webhookTarget.cancel')}</button>
          </div>
        </div>
      )}
      <p className="wf-inspector__desc">{t('webhookTarget.whatIsSent')}</p>
      {error && <p className="wf-issue wf-issue--error">{error}</p>}
    </div>
  )
}
