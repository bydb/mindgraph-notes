// Übersicht der Notizen eines Zeitraums — die Antwort der App auf eine Frage ohne Thema
// („Was ist gestern alles vorgefallen?“). Kein Modell war beteiligt; klickbar sind nur Pfade,
// die der Main aus Tagesprotokoll und Notizdatum geliefert hat. Genutzt vom Petrol-Chat
// (Schalter „Notizen“) und vom Notiz-Chat (Modus „Vault“).
import { useState } from 'react'
import { useNotesStore } from '../../stores/notesStore'
import { useTranslation } from '../../utils/translations'
import { openVaultNote } from '../../utils/openVaultNote'
import { overviewNoteName, type VaultOverviewDay, type VaultTimeOverview } from '../../../shared/rag/timeOverview'

/** „1 Notiz“ / „3 Notizen“. */
export function overviewCount(t: (key: 'petrolChat.vaultOverviewCountOne' | 'petrolChat.vaultOverviewCount', params?: Record<string, string | number>) => string, n: number): string {
  return n === 1 ? t('petrolChat.vaultOverviewCountOne') : t('petrolChat.vaultOverviewCount', { n })
}

/** So viele Notizen zeigt ein Tag, bevor „weitere anzeigen“ kommt. */
const DAY_FOLD = 8

function Day({ day, lang, onOpen }: { day: VaultOverviewDay; lang: 'de' | 'en'; onOpen: (path: string) => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const shown = open ? day.notes : day.notes.slice(0, DAY_FOLD)
  const rest = day.notes.length - shown.length
  const heading = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-GB', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(day.day))
  return (
    <div className="vault-overview-day">
      <div className="vault-overview-day-head">{heading} · {overviewCount(t, day.notes.length)}</div>
      <ul className="vault-overview-notes">
        {shown.map((n) => (
          <li key={n.path}>
            <button type="button" className="vault-overview-link" title={n.path} onClick={() => onOpen(n.path)}>{overviewNoteName(n.path)}</button>
            <span className="vault-overview-reason">{t(n.reason === 'created' ? 'petrolChat.vaultOverviewCreated' : n.reason === 'edited' ? 'petrolChat.vaultOverviewEdited' : 'petrolChat.vaultOverviewDated')}</span>
          </li>
        ))}
      </ul>
      {rest > 0 && (
        <button type="button" className="vault-overview-more" onClick={() => setOpen(true)}>{t('petrolChat.vaultOverviewMore', { n: rest })}</button>
      )}
    </div>
  )
}

/** `vaultPath`: der Vault, zu dem die Liste gehört. Ist inzwischen ein anderer offen, öffnet ein Klick nichts (agy F41). */
export function VaultTimeOverviewList({ overview, vaultPath }: { overview: VaultTimeOverview; vaultPath?: string | null }) {
  const { t, language } = useTranslation()
  const lang = language === 'en' ? 'en' : 'de'
  const [notice, setNotice] = useState<string | null>(null)
  if (overview.total === 0) return null
  const onOpen = (path: string): void => {
    if (vaultPath && useNotesStore.getState().vaultPath !== vaultPath) { setNotice(t('petrolChat.vaultOverviewOtherVault')); return }
    setNotice(null)
    void openVaultNote(path).then((ok) => { if (!ok) setNotice(t('petrolChat.vaultOverviewMissing', { name: overviewNoteName(path) })) })
  }
  return (
    <div className="vault-overview">
      {notice && <div className="vault-overview-cut" role="status">{notice}</div>}
      {overview.days.map((d) => <Day key={d.day} day={d} lang={lang} onOpen={onOpen} />)}
      {overview.cut > 0 && <div className="vault-overview-cut">{t('petrolChat.vaultOverviewCut', { shown: overview.total - overview.cut, total: overview.total })}</div>}
    </div>
  )
}

/** Der Satz über der Liste — in beiden Chats derselbe. */
export function overviewLeadKey(overview: VaultTimeOverview): 'petrolChat.vaultOverviewLead' | 'petrolChat.vaultOverviewEmpty' {
  return overview.total > 0 ? 'petrolChat.vaultOverviewLead' : 'petrolChat.vaultOverviewEmpty'
}
