// Warum steht eine Mail in „Nur relevante“? Die Punktzahl allein versteckte zu viel: noch nicht
// ausgewertete Mails fehlten ganz, ebenso Mails unter der Schwelle, bei denen die Analyse selbst
// eine nötige Antwort oder eine laufende Frist erkannt hatte (27.12.2026).
//
// Betrifft nur die ANZEIGE. Notizen und Aufgaben entstehen weiter erst ab der Schwelle.
import { DEFAULT_RELEVANCE_THRESHOLD, isSentMail } from './emailRelevance'
import { localIsoDate } from './emailTasks'
import { normalizeMessageId } from './emailThreads'
import type { EmailMessage } from './types'

export type VisibleReason =
  | { kind: 'relevant' }
  | { kind: 'unchecked' }
  | { kind: 'reply' }
  /** Früheste Frist ab heute, YYYY-MM-DD. */
  | { kind: 'due'; date: string }

/** Kennungen der Mails, auf die der Nutzer schon geantwortet hat (`replyHandled` setzt nur ein Klick). */
export function answeredIds(mails: EmailMessage[]): ReadonlySet<string> {
  return new Set(mails.filter(m => m.inReplyTo && isSentMail(m)).map(m => normalizeMessageId(m.inReplyTo!)))
}

/** Früheste erkannte Frist ab heute, YYYY-MM-DD. */
export function upcomingDate(mail: EmailMessage, now: Date): string | undefined {
  const today = localIsoDate(now)
  return (mail.analysis?.suggestedActions ?? [])
    .map(a => typeof a === 'string' ? '' : String(a?.date || a?.datum || ''))
    .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= today).sort()[0]
}

/** `null`: unter der Schwelle und kein Grund, sie trotzdem zu zeigen. */
export function visibleReason(mail: EmailMessage, threshold: number, answered: ReadonlySet<string>, now: Date): VisibleReason | null {
  const analysis = mail.analysis
  // Eigene Mails werden nie ausgewertet; „noch nicht geprüft“ stünde dort für immer.
  if (!analysis) return isSentMail(mail) ? null : { kind: 'unchecked' }
  const score = analysis.relevanceScore ?? 0
  if (score >= threshold) return { kind: 'relevant' }
  // 0 Punkte vergibt die Analyse bei Manipulationsversuchen: die Mail darf sich nicht selbst nach vorn bringen.
  if (score > 0 && analysis.needsReply && !analysis.replyHandled && !answered.has(normalizeMessageId(mail.id))) return { kind: 'reply' }
  // Werbung nennt gern ein Ende („nur bis …“); darunter zählt ein Datum deshalb nicht.
  if (score < DEFAULT_RELEVANCE_THRESHOLD) return null
  const date = upcomingDate(mail, now)
  return date ? { kind: 'due', date } : null
}
