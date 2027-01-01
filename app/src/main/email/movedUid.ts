import { normalizeMessageId } from '../../shared/emailThreads'

/** Der Teil von ImapFlow, der hier gebraucht wird. */
export interface UidLookupClient {
  getMailboxLock(folder: string): Promise<{ release(): void }>
  search(query: object, options: { uid: boolean }): Promise<number[] | false>
  fetchOne(uid: string, query: object, options: { uid: boolean }): Promise<{ envelope?: { messageId?: string } } | false>
}

/** Neue Nummer einer verschobenen Mail, wenn der Server sie nicht nennt. Nur bei genau einem Treffer, dessen
 *  Umschlag dieselbe Message-ID trägt: Die IMAP-Suche vergleicht Teilstrings, und Mails ohne Message-ID führt
 *  die App unter einer eigenen Ersatzkennung. Im Zweifel unbekannt, sonst trifft die nächste Aktion eine fremde Mail. */
export async function findMovedUid(client: UidLookupClient, folder: string, messageId: string): Promise<number | undefined> {
  const wanted = normalizeMessageId(messageId)
  if (!wanted) return undefined
  const lock = await client.getMailboxLock(folder)
  try {
    const found = await client.search({ header: { 'message-id': wanted } }, { uid: true })
    if (!found || found.length !== 1) return undefined
    const hit = await client.fetchOne(String(found[0]), { envelope: true }, { uid: true })
    const actual = hit ? hit.envelope?.messageId : undefined
    return actual && normalizeMessageId(actual) === wanted ? found[0] : undefined
  } finally {
    lock.release()
  }
}
