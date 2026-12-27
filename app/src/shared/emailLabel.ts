// Ein Wort je Mail in der Liste: Was will sie von mir? Punkte und „braucht Antwort“ allein trennen
// das schlecht — in der Blindprobe wollte der Nutzer bei 7 von 10 solchen Mails nur Bescheid wissen,
// meist weil er in Kopie oder im Verteiler stand (27.12.2026). Kopien werden trotzdem nie versteckt:
// rund jede zwölfte hat er doch beantwortet. Nur Anzeige, keine Wirkung auf Notizen oder Aufgaben.
import { DEFAULT_RELEVANCE_THRESHOLD, isSentMail } from './emailRelevance'
import { normalizeMessageId } from './emailThreads'
import { upcomingDate } from './emailVisibility'
import { buildReplyLookup, isSharedMailbox } from './taskReplies'
import type { EmailMessage } from './types'

export interface MailLabel {
  /** Steht der Nutzer in „An“, nur in Kopie oder gar nicht (Verteiler, Blindkopie)? */
  role: 'direct' | 'cc' | 'list'
  /** `team`: jemand anders aus dem eigenen Haus hat geantwortet; `handled`: von Hand erledigt. */
  state: 'reply' | 'task' | 'read' | 'answered' | 'team' | 'handled'
  /** Früheste Frist ab heute, YYYY-MM-DD. */
  date?: string
}

const DAYS_14 = 14 * 864e5
const REPLY = /^\s*(?:re|aw|antw)\s*(?:\[\d+\])?\s*:/i
const core = (s: string): string => (s || '').replace(/^(?:\s*(?:re|aw|antw|wg|fwd?)\s*(?:\[\d+\])?\s*:)+/i, '').replace(/\s+/g, ' ').trim().toLowerCase()
const low = (a?: { address?: string }): string => (a?.address || '').trim().toLowerCase()

/** Ältere eigene Antworten tragen keinen Bezug: „AW:“ mit gleichem Betreff an den Absender, binnen 14 Tagen.
 *  Zählt nur für die jüngste passende Mail davor. */
function repliedBySubject(mails: EmailMessage[]): Set<string> {
  const incoming = new Map<string, EmailMessage[]>()
  for (const mail of mails) {
    if (isSentMail(mail) || !core(mail.subject)) continue
    for (const from of new Set([low(mail.from), ...(mail.replyTo || []).map(low)])) {
      const key = from + '\n' + core(mail.subject)
      incoming.set(key, [...(incoming.get(key) || []), mail])
    }
  }
  const found = new Set<string>()
  for (const sent of mails) {
    if (!isSentMail(sent) || sent.inReplyTo || !REPLY.test(sent.subject || '')) continue
    const at = Date.parse(sent.date)
    for (const to of new Set((sent.to || []).map(low))) {
      const before = (incoming.get(to + '\n' + core(sent.subject)) || [])
        .filter(m => { const gap = at - Date.parse(m.date); return gap > 0 && gap < DAYS_14 })
        .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0]
      if (before) found.add(normalizeMessageId(before.id))
    }
  }
  return found
}

export interface Answers {
  /** Eigene Adressen: Konten und Absender gesendeter Mails, ohne Sammelpostfächer. */
  own: ReadonlySet<string>
  /** `me`: selbst beantwortet; `team`: jemand anders aus dem Haus. Weiterleiten zählt nicht. */
  of: (mail: EmailMessage) => 'me' | 'team' | null
}

const answersCache = new WeakMap<EmailMessage[], { key: string; answers: Answers }>()

/** Die eine Prüfung für Symbol, „Nur relevante“ und Zähler — zwei verschiedene widersprachen sich in der Liste. */
export function buildAnswers(mails: EmailMessage[], ownAddresses: Iterable<string>): Answers {
  const own = new Set([...ownAddresses].map(a => a.trim().toLowerCase()))
  const key = [...own].sort().join(' ')
  const cached = answersCache.get(mails)
  if (cached?.key === key) return cached.answers
  // Einmal über das Sammelpostfach geschrieben macht dessen ganze Post nicht zu eigener.
  for (const mail of mails) if (isSentMail(mail) && low(mail.from) && !isSharedMailbox(low(mail.from))) own.add(low(mail.from))
  const { replyTo } = buildReplyLookup(mails, own)
  const bySubject = repliedBySubject(mails)
  const known = new Map<EmailMessage, 'me' | 'team' | null>()
  const find = (mail: EmailMessage): 'me' | 'team' | null => {
    if (bySubject.has(normalizeMessageId(mail.id)) || mail.flags?.includes('\\Answered')) return 'me'
    const reply = replyTo({ emailId: mail.id, title: mail.subject, date: mail.date.slice(0, 10), addresses: [low(mail.from)] })
    return reply ? (reply.own ? 'me' : 'team') : null
  }
  const answers: Answers = {
    own,
    of: mail => {
      let answer = known.get(mail)
      if (answer === undefined) known.set(mail, answer = find(mail))
      return answer
    }
  }
  answersCache.set(mails, { key, answers })
  return answers
}

export function buildMailLabels(mails: EmailMessage[], ownAddresses: Iterable<string>): (mail: EmailMessage, now: Date) => MailLabel | null {
  const { own, of } = buildAnswers(mails, ownAddresses)

  const roleOf = (mail: EmailMessage): MailLabel['role'] => {
    // Ohne bekannte eigene Adresse lässt sich nichts behaupten — dann wie direkt angeschrieben.
    if (!own.size || (mail.to || []).some(a => own.has(low(a)))) return 'direct'
    return (mail.cc || []).some(a => own.has(low(a))) ? 'cc' : 'list'
  }

  return (mail, now) => {
    const analysis = mail.analysis
    // 0 Punkte: Manipulationsverdacht. Was die Mail verlangt, wird nicht als Auftrag gezeigt.
    if (!analysis || isSentMail(mail) || !((analysis.relevanceScore ?? 0) > 0)) return null
    const role = roleOf(mail)
    // Werbung verlangt auch gern etwas; unter 30 Punkten zählt nur eine echte Rückfrage.
    const asks = analysis.relevanceScore >= DEFAULT_RELEVANCE_THRESHOLD
    const hasTask = asks && (analysis.suggestedActions ?? []).length > 0
    const date = asks ? upcomingDate(mail, now) : undefined
    const open = (state: MailLabel['state']): MailLabel => ({ role, state, ...(date ? { date } : {}) })
    if (analysis.replyHandled) return { role, state: 'handled' }
    if (!analysis.needsReply && !hasTask) return { role, state: 'read' }
    const answer = of(mail)
    if (answer) return open(answer === 'me' ? 'answered' : 'team')
    return open(analysis.needsReply ? 'reply' : 'task')
  }
}
