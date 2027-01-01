import type { EmailMessage } from '../types'

/** Ändert sich, sobald eine Mail für einen Mail-Auslöser neu infrage kommt oder anders bewertet ist. Zählen genügt
 *  nicht: Eine Antwort, die nach der Analyse als nicht relevant gilt, ändert weder die Zahl der Mails noch die der
 *  relevanten, soll „Antwort erhalten“ aber auslösen. Bereits gelaufene Workflows gehören nicht dazu. */
export const emailTriggerSignal = (emails: EmailMessage[]): string =>
  emails.filter(e => !e.sent && e.analysis && !e.analysis.replyHandled)
    .map(e => `${e.id}:${e.analysis?.relevant ? 1 : 0}${e.analysis?.needsReply ? 1 : 0}`).join('\n')
