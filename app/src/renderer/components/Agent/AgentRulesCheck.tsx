// Abgleich eines Laufs mit dem Regelwerk-Ordner (shared/agentRules.ts). Erscheint nur, wenn der
// Vault einen Regelordner hat UND ein Ergebnis vorliegt. Ein Hinweis, nie eine Sperre: die
// Ergebniskarten darunter lassen sich unabhängig davon übernehmen.

import { useTranslation } from '../../utils/translations'
import { openVaultNote } from '../../utils/openVaultNote'
import type { AgentRulesRunStatus, RuleFinding, RuleCheckReport } from '../../../shared/agentRules'

/** Regel als Knopf: öffnet die Regel-Notiz, damit sich jede Meldung am Wortlaut nachprüfen lässt. */
function RuleLink({ rule, suffix }: { rule: { id: string; title: string; path: string }; suffix?: string }) {
  const { t } = useTranslation()
  return (
    <button type="button" className="agent-rules-link" title={t('agentRules.openRule', { path: rule.path })} onClick={() => { void openVaultNote(rule.path) }}>
      {rule.id} {rule.title}{suffix ?? ''}
    </button>
  )
}

function RuleLinks({ rules, partialLabel }: { rules: Array<{ id: string; title: string; path: string; partial?: boolean }>; partialLabel?: string }) {
  return <>{rules.map((r, i) => <span key={r.id}>{i > 0 && ' · '}<RuleLink rule={r} suffix={r.partial && partialLabel ? ` (${partialLabel})` : ''} /></span>)}</>
}

function FindingLine({ kind, finding }: { kind: 'deviation' | 'unclear' | 'withdrawn'; finding: RuleFinding }) {
  const { t } = useTranslation()
  const proven = finding.state === 'ok'
  const label = proven
    ? t(kind === 'deviation' ? 'agentRules.deviation' : kind === 'withdrawn' ? 'agentRules.withdrawn' : 'agentRules.unclear')
    : t(finding.state === 'unknown' ? 'agentRules.unknownRule' : finding.state === 'unread' ? 'agentRules.unreadRule' : 'agentRules.unproven')
  return (
    <div className={`ai-bar-agent-web-item agent-rules-item${proven && kind === 'deviation' ? ' is-deviation' : ''}${proven ? '' : ' is-unproven'}`}>
      <strong>{label}</strong> · {finding.rule ? <RuleLink rule={finding.rule} /> : finding.ref || '?'}
      {finding.note && <> — {finding.note}</>}
      {proven && finding.quote && <div className="agent-rules-quote">„{finding.quote}“{finding.partial ? ` (${t('agentRules.partial')})` : ''}</div>}
    </div>
  )
}

/** Was das Modell als geprüft nannte, ohne dass es trägt: nicht gelesen oder nicht im Regelwerk. */
function Claimed({ report }: { report: RuleCheckReport }) {
  const { t } = useTranslation()
  return (
    <>
      {report.unread.length > 0 && (
        <div className="ai-bar-agent-web-item is-unproven">{t('agentRules.claimedUnread')}: <RuleLinks rules={report.unread} /></div>
      )}
      {report.withdrawn?.map((f, i) => <FindingLine key={`w${i}`} kind="withdrawn" finding={f} />)}
      {report.unknown.length > 0 && (
        <div className="ai-bar-agent-web-item is-unproven">{t('agentRules.claimedUnknown')}: {report.unknown.join(' · ')}</div>
      )}
    </>
  )
}

export function AgentRulesCheck({ status }: { status: AgentRulesRunStatus }) {
  const { t } = useTranslation()
  if (status.kind === 'folder-missing' || status.kind === 'no-rules') {
    return (
      <div className="ai-bar-agent-web agent-rules">
        <div className="ai-bar-agent-web-summary">{t(status.kind === 'folder-missing' ? 'agentRules.folderMissing' : 'agentRules.noRules', { folder: status.folder })}</div>
      </div>
    )
  }
  if (status.kind === 'unchecked' || status.report.checked.length === 0) {
    const report = status.kind === 'checked' ? status.report : null
    return (
      <div className="ai-bar-agent-web agent-rules">
        <div className="ai-bar-agent-web-summary">{t('agentRules.unchecked')}</div>
        <div className="ai-bar-agent-web-item">{t(report ? 'agentRules.uncheckedNothingRead' : 'agentRules.uncheckedNoReport', { folder: status.folder })}</div>
        {report?.deviations.map((f, i) => <FindingLine key={`d${i}`} kind="deviation" finding={f} />)}
        {report?.unclear.map((f, i) => <FindingLine key={`u${i}`} kind="unclear" finding={f} />)}
        {report && <Claimed report={report} />}
        {report && report.noRuleFor.length > 0 && (
          <div className="ai-bar-agent-web-item">{t('agentRules.noRuleFor')}: {report.noRuleFor.join(' · ')}</div>
        )}
      </div>
    )
  }
  const { report } = status
  const proven = report.deviations.filter(f => f.state === 'ok').length
  return (
    <div className="ai-bar-agent-web agent-rules">
      <div className="ai-bar-agent-web-summary">
        {t('agentRules.checked', { n: report.checked.length })}
        {' · '}{proven === 0 ? t('agentRules.noDeviation') : t(proven === 1 ? 'agentRules.deviationCountOne' : 'agentRules.deviationCount', { n: proven })}
        {(report.withdrawn?.length ?? 0) > 0 && <>{' · '}{t('agentRules.withdrawnCount', { n: report.withdrawn?.length ?? 0 })}</>}
      </div>
      <div className="ai-bar-agent-web-item">
        <RuleLinks rules={report.checked} partialLabel={t('agentRules.partial')} />
      </div>
      {report.deviations.map((f, i) => <FindingLine key={`d${i}`} kind="deviation" finding={f} />)}
      {report.unclear.map((f, i) => <FindingLine key={`u${i}`} kind="unclear" finding={f} />)}
      <Claimed report={report} />
      {report.noRuleFor.length > 0 && (
        <div className="ai-bar-agent-web-item">{t('agentRules.noRuleFor')}: {report.noRuleFor.join(' · ')}</div>
      )}
      <div className="ai-bar-agent-web-item agent-rules-foot">{t('agentRules.hint', { folder: status.folder })}</div>
    </div>
  )
}
