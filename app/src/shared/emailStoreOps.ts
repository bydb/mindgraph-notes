/**
 * Einzeländerungen an der Mailliste.
 *
 * Das Fenster schickt nie die ganze Liste zum Speichern, sondern nur, was sich ändert. Der Main trägt
 * es unter der Vault-Sperre in den FRISCH gelesenen Stand ein. Eine ganze Liste zurückzuschreiben hat
 * wiederholt Mails gelöscht, die das Fenster noch nicht kannte (01.01.2027). Dieselbe Funktion legt im
 * Fenster noch nicht abgelegte Änderungen über eine geladene Liste. Pur, und doppelt angewandt
 * ergibt jede Änderung dasselbe wie einmal.
 */
import type { EmailMessage } from './types'
import { normalizeMessageId } from './emailThreads'

/** Zeitstempel für eine neue Entscheidung: nie älter als die vorhandene. Sonst verlöre ein Klick gegen die
 *  Marke eines anderen Geräts, dessen Uhr etwas vorgeht. */
export function decisionStamp(previous: string | undefined, now: number = Date.now()): string {
  const before = previous ? Date.parse(previous) : NaN
  return new Date(Number.isFinite(before) && before >= now ? before + 1 : now).toISOString()
}

/** Nachgeholte Entscheidungen verlieren gegen jüngere, bei gleichem Stempel nach derselben Regel wie beim Sync
 *  (`emailMerge.ts`) — sonst entschiede die Reihenfolge, und zwei Geräte sähen Verschiedenes. */
const loses = (changedAt: string, current: string | undefined, losesTie: boolean): boolean =>
  !!current && (current > changedAt || (current === changedAt && losesTie))
const projectKey = (value: string | null | undefined): string => value === undefined ? '\u0000auto' : JSON.stringify(value)

export type EmailStoreOp =
  /** Kopie einer gesendeten Mail. Hat ein Abruf sie schon gebracht, wird diese nur als gesendet markiert. */
  | { type: 'sent'; email: EmailMessage }
  /** Auf dem Server verschoben. Gilt nur, solange die Mail noch am Ausgangsort steht. */
  | { type: 'moved'; id: string; fromFolder: string; fromUid: number; folder: string; uid: number }
  | { type: 'seen'; id: string; seen: boolean }
  | { type: 'replyHandled'; id: string; handled: boolean; changedAt: string }
  | { type: 'workflowRun'; id: string; workflowId: string; runId: string }
  /** `folderRel` fehlt: zurück auf automatische Zuordnung. */
  | { type: 'project'; id: string; folderRel?: string | null; changedAt: string }
  | { type: 'noteCreated'; id: string; notePath?: string }

export function emailOpId(op: EmailStoreOp): string {
  return op.type === 'sent' ? op.email.id : op.id
}

function changeOne(e: EmailMessage, op: Exclude<EmailStoreOp, { type: 'sent' }>): EmailMessage {
  switch (op.type) {
    case 'moved': {
      if ((e.folder || 'INBOX') !== op.fromFolder || e.uid !== op.fromUid) return e
      const next = { ...e, folder: op.folder, uid: op.uid }
      if (op.uid > 0) delete next.uidPending
      else next.uidPending = true
      return next
    }
    case 'seen': {
      const others = (e.flags || []).filter(f => f !== '\\Seen')
      return { ...e, flags: op.seen ? [...others, '\\Seen'] : others }
    }
    case 'replyHandled':
      // Auch das Zurücknehmen trägt einen Zeitstempel, sonst bliebe beim Zusammenführen zweier Geräte nur ODER.
      return e.analysis && !loses(op.changedAt, e.analysis.replyHandledChangedAt, !op.handled && !!e.analysis.replyHandled)
        ? { ...e, analysis: { ...e.analysis, replyHandled: op.handled, replyHandledAt: op.handled ? op.changedAt : undefined, replyHandledChangedAt: op.changedAt } }
        : e
    case 'workflowRun':
      return e.analysis
        ? { ...e, analysis: { ...e.analysis, workflowRuns: { ...(e.analysis.workflowRuns || {}), [op.workflowId]: op.runId } } }
        : e
    case 'project': {
      if (loses(op.changedAt, e.userProjectChangedAt, projectKey(op.folderRel) < projectKey(e.userProject))) return e
      const next = { ...e, userProjectChangedAt: op.changedAt }
      if (op.folderRel === undefined) delete next.userProject
      else next.userProject = op.folderRel
      return next
    }
    case 'noteCreated':
      return { ...e, noteCreated: true, notePath: op.notePath ?? e.notePath } as EmailMessage
    default:
      return e
  }
}

/** Trägt die Änderungen der Reihe nach ein. Betrifft keine davon die Liste, kommt dieselbe Liste zurück.
 *  `deleted` sind die Löschmarken der Datei: Eine danach gelöschte Versandkopie kehrt nicht zurück. */
export function applyEmailOps(emails: EmailMessage[], ops: readonly EmailStoreOp[], deleted: Record<string, string> = {}): EmailMessage[] {
  let out = emails
  const isDeleted = (email: EmailMessage): boolean => {
    const id = normalizeMessageId(email.id)
    return Object.entries(deleted).some(([key, at]) => normalizeMessageId(key) === id && !(email.fetchedAt > at))
  }
  for (const op of ops) {
    if (op.type === 'sent') {
      const id = normalizeMessageId(op.email.id)
      const at = out.findIndex(e => normalizeMessageId(e.id) === id)
      if (at < 0) { if (!isDeleted(op.email)) out = [...out, op.email] }
      else if (!out[at].sent) out = out.map((e, i) => i === at ? { ...op.email, ...e, sent: true } : e)
      continue
    }
    const at = out.findIndex(e => e.id === op.id)
    if (at < 0) continue
    const next = changeOne(out[at], op)
    if (next !== out[at]) out = out.map((e, i) => i === at ? next : e)
  }
  return out
}
