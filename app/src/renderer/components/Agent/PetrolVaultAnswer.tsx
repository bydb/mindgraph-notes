// Anzeige eines Notiz-Wechsels im Petrol-Chat (docs/codex-collab/petrol-chat-vault-wissen.md).
//
// Der Antworttext läuft über die Anzeige der Webantworten (`WebAnswerText`): Modell-Links bleiben
// Text, Bilder werden nicht ausgegeben — auch während die Antwort einläuft (Codex F05). Klickbar
// sind nur die Quellen, die die App aus den eingefrorenen Treffern baut; der Klick prüft im Main
// die Frische der Notiz (`vault-rag-locate-source`) und springt nie auf alte Stellen.

import { useEffect, useRef, useState } from 'react'
import { useTranslation } from '../../utils/translations'
import { useNotesStore } from '../../stores/notesStore'
import { useTabStore } from '../../stores/tabStore'
import { createSourceOpener, findNoteByVaultPath, type SourceJumpDeps } from '../../utils/sourceJump'
import { supportingSources } from '../../../shared/rag/citations'
import { formatScopeDay } from '../../../shared/rag/timeScope'
import type { PetrolChatMessage, VaultChatResult, VaultChatSource } from '../../../shared/petrolChat'
import type { VaultRagHitDto } from '../../../shared/types'
import { WebAnswerText } from './PetrolWebAnswer'
import { VaultTimeOverviewList, overviewCount } from '../Shared/VaultTimeOverviewList'

const noteName = (fileRel: string): string => fileRel.split('/').pop()?.replace(/\.md$/i, '') ?? fileRel

/** Wohin die Auszüge gingen — steht an jeder Notiz-Antwort und an jeder Meldung. */
export function VaultRouteLine({ vault }: { vault: Pick<VaultChatResult, 'route' | 'routeLabel'> }) {
  const { t } = useTranslation()
  return (
    <div className={`petrol-web-muted petrol-web-prov${vault.route === 'cloud' ? ' petrol-vault-out' : ''}`}>
      {t(vault.route === 'cloud' ? 'petrolChat.vaultRouteCloud' : 'petrolChat.vaultRouteLocal', { route: vault.routeLabel })}
    </div>
  )
}

/**
 * Feste Sätze der App zu einer Frage mit Zeitraum: was das Tagesprotokoll weiß und was nicht.
 * Keine Modellaussage — die Grenzen werden gesagt, nicht verschwiegen.
 */
export function VaultTimeNotes({ vault }: { vault: Pick<VaultChatResult, 'timeScope' | 'policyOutdated' | 'changeNote'> }) {
  const { t, language } = useTranslation()
  const lang = language === 'en' ? 'en' : 'de'
  const scope = vault.timeScope
  return (
    <>
      {vault.policyOutdated && <div className="petrol-web-muted">{t('petrolChat.vaultPolicyOutdated')}</div>}
      {vault.changeNote && <div className="petrol-web-muted">{t('petrolChat.vaultChangeNote')}</div>}
      {scope && (
        <div className="petrol-web-muted">
          {scope.dayLog !== 'ok' ? t('petrolChat.vaultScopeNoLog')
            : [
                t('petrolChat.vaultScopeBasis'),
                scope.loggedSince !== undefined ? t('petrolChat.vaultScopeSince', { date: formatScopeDay(scope.loggedSince, lang) }) : '',
                scope.gaps ? t('petrolChat.vaultScopeGaps') : ''
              ].filter(Boolean).join(' ')}
        </div>
      )}
    </>
  )
}

/** Quellen einer Notiz-Antwort: tragende zuerst, der Rest gekennzeichnet; Klick öffnet die Notiz an der Stelle. */
function VaultSources({ msg, vault, anchor, vaultPath }: { msg: PetrolChatMessage; vault: VaultChatResult; anchor: string; vaultPath: string | null }) {
  const { t, language } = useTranslation()
  const lang = language === 'en' ? 'en' : 'de'
  const [notice, setNotice] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  const show = (text: string) => {
    setNotice(text)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setNotice(null), 7000)
  }
  // Klick-Token, Vault-Bindung und exakte Pfadauflösung: dieselbe geprüfte Logik wie im Notiz-Chat.
  const depsRef = useRef<SourceJumpDeps | null>(null)
  depsRef.current = {
    getVaultPath: () => useNotesStore.getState().vaultPath,
    locate: (v, ref) => window.electronAPI.vaultRagLocateSource(v, ref),
    resolveNoteId: (fileRel, v) => findNoteByVaultPath(useNotesStore.getState().notes, fileRel, v)?.id ?? null,
    selectNote: id => useNotesStore.getState().selectNote(id),
    setPendingTarget: target => useTabStore.getState().setPendingSourceTarget(target),
    notify: (kind, detail) => show(
      kind === 'other-vault' ? t('notesChat.vaultOtherVault')
        : kind === 'missing' ? t('notesChat.vaultSourceMissing')
          : kind === 'changed' ? t('notesChat.vaultSourceChanged')
            : kind === 'relocated' ? t('notesChat.vaultSourceRelocated')
              : t('petrolChat.error', { error: detail ?? '' })
    )
  }
  const openRef = useRef(createSourceOpener({
    getVaultPath: () => depsRef.current!.getVaultPath(),
    locate: (v, ref) => depsRef.current!.locate(v, ref),
    resolveNoteId: (f, v) => depsRef.current!.resolveNoteId(f, v),
    selectNote: id => depsRef.current!.selectNote(id),
    setPendingTarget: target => depsRef.current!.setPendingTarget(target),
    notify: (kind, detail) => depsRef.current!.notify(kind, detail)
  }))
  const open = (s: VaultChatSource) => {
    // Das Gespräch gehört zum offenen Vault (ein Vault-Wechsel schließt es); der Öffner prüft es erneut.
    void openRef.current({ vaultPath: vaultPath ?? undefined }, s as unknown as VaultRagHitDto)
  }
  const used = new Set(vault.report ? supportingSources(vault.report) : [])
  const ordered = [...vault.sources.filter(s => used.has(s.n)), ...vault.sources.filter(s => !used.has(s.n))]
  return (
    <>
    {vault.overviewRead && (
      <div className="petrol-web-muted">
        {t('petrolChat.vaultSummaryBasis', { read: vault.overviewRead.read, total: vault.overviewRead.total })}
      </div>
    )}
    <details className="petrol-web-fold">
      <summary>
        <span className="petrol-web-fold-title">{t('petrolChat.vaultFoldTitle')}</span>
        <span className="petrol-web-fold-meta">{t('petrolChat.vaultFoldCount', { used: used.size, n: vault.sources.length })}</span>
      </summary>
      <div className="petrol-web-fold-body">
        <div className="petrol-web-sources is-folded">
          <ol>
            {ordered.map(s => (
              <li key={s.n} id={`${anchor}-${s.n}`} className={used.has(s.n) ? '' : 'is-unused'}>
                <span className="petrol-web-src-n">[{s.n}]</span>
                <button type="button" className="petrol-web-src-link" title={s.fileRel} onClick={() => open(s)}>
                  {s.heading ? `${noteName(s.fileRel)} › ${s.heading}` : noteName(s.fileRel)}
                </button>
                <span className="petrol-web-src-tags">
                  {t(used.has(s.n) ? 'petrolChat.webCited' : 'petrolChat.webNotCited')}
                  {s.scopeReason && s.scopeAt !== undefined && ` · ${t(s.scopeReason === 'edited' ? 'petrolChat.vaultSrcEdited' : 'petrolChat.vaultSrcDated', { date: formatScopeDay(s.scopeAt, lang) })}`}
                </span>
              </li>
            ))}
          </ol>
          {notice && <div className="petrol-chat-note is-warn" role="status">{notice}</div>}
          {vault.excludeMismatch && <div className="petrol-web-muted">{t('petrolChat.vaultExcludeMismatch')}</div>}
          {msg.restored && <div className="petrol-web-muted">{t('petrolChat.vaultRestored')}</div>}
          <VaultTimeNotes vault={{ timeScope: vault.timeScope, changeNote: vault.changeNote }} />
          <div className="petrol-web-muted">{t('petrolChat.vaultDisclaimer')}</div>
        </div>
        <VaultRouteLine vault={vault} />
      </div>
    </details>
    {vault.overviewRead && vault.overview && (
      <details className="petrol-web-fold">
        <summary>
          <span className="petrol-web-fold-title">{t('petrolChat.vaultOverviewFold')}</span>
          <span className="petrol-web-fold-meta">{overviewCount(t, vault.overview.total)}</span>
        </summary>
        <div className="petrol-web-fold-body"><VaultTimeOverviewList overview={vault.overview} /></div>
      </details>
    )}
    </>
  )
}

/** Fertige Antwort aus den Notizen: Text mit Quellennummern, darunter die eingeklappten Quellen. */
export function VaultAnswer({ msg, vaultPath, marks }: { msg: PetrolChatMessage; vaultPath: string | null; marks: boolean }) {
  const { t } = useTranslation()
  const anchor = `petrol-vsrc-${msg.at}`
  const vault = msg.vault
  return (
    <>
      <WebAnswerText answer={msg.content} report={vault?.report} anchor={anchor} marks={marks} />
      {vault && vault.sources.length > 0 && (
        <div className="petrol-web-block">
          {/* Sichtbar ohne Aufklappen: ein veralteter Index heißt, dass ein Zeitraum in der Frage nicht galt. */}
          {vault.policyOutdated && <div className="petrol-web-muted">{t('petrolChat.vaultPolicyOutdated')}</div>}
          <VaultSources msg={msg} vault={vault} anchor={anchor} vaultPath={vaultPath} />
        </div>
      )}
    </>
  )
}
