import type { EmailMessage } from './types'

/** Alle eigenen Adressen (user + fromAddress aller Accounts), lowercase —
 *  damit Reply-All nicht an die eigene Adresse geht. */
export function collectOwnAddresses(accounts: Array<{ user?: string; fromAddress?: string }>): Set<string> {
  const own = new Set<string>()
  for (const a of accounts) {
    if (a.user && a.user.includes('@')) own.add(a.user.trim().toLowerCase())
    if (a.fromAddress) own.add(a.fromAddress.trim().toLowerCase())
  }
  return own
}

type Recipient = { name: string; address: string }

/** Konto, von dem eine Antwort/Weiterleitung ausgeht: das Konto, auf dem die Mail
 *  ankam. Nur wenn es dieses Konto nicht mehr gibt, das erste. Vorher nahmen
 *  Antworten, Allen antworten, Weiterleiten und „Als Antwort verwenden" (KI-Chat)
 *  immer `accounts[0]` — eine auf Konto B empfangene Mail ging von Konto A raus. */
export function resolveReplyAccountId(
  email: { accountId?: string },
  accounts: Array<{ id: string }>
): string {
  if (email.accountId && accounts.some(a => a.id === email.accountId)) return email.accountId
  return accounts[0]?.id || ''
}

/** Antwortziel: Reply-To vor From. Liefert zusätzlich `redirect`, wenn die
 *  Antwort dadurch NICHT an den Absender geht — das Compose-Fenster zeigt das an.
 *  Reply-To-Einträge ohne Adresse zählen nicht; ohne brauchbares Reply-To gilt From. */
export function resolveReplyTarget(
  email: Pick<EmailMessage, 'from'> & { replyTo?: Recipient[] }
): { to: Recipient[]; redirect?: { replyTo: string; from: string } } {
  const replyTo = (email.replyTo || []).filter(r => (r.address || '').trim())
  if (replyTo.length === 0) return { to: [email.from] }
  const fromAddr = (email.from.address || '').trim().toLowerCase()
  const sameAsFrom = replyTo.length === 1 && replyTo[0].address.trim().toLowerCase() === fromAddr
  if (sameAsFrom) return { to: [email.from] }
  return {
    to: replyTo,
    redirect: { replyTo: replyTo.map(r => r.address.trim()).join(', '), from: email.from.address }
  }
}

/** Empfänger für „Allen antworten": An = Antwortziel (Reply-To, sonst Absender) + übrige An-Empfänger, CC = übrige CC —
 *  jeweils ohne eigene Adressen und ohne Duplikate. Auch von der Button-Sichtbarkeit
 *  in der Detail-Ansicht genutzt (Reply-All nur zeigen, wenn es mehr als den Absender gibt). */
export function collectReplyAllRecipients(
  email: Pick<EmailMessage, 'from' | 'to' | 'cc'> & { replyTo?: Recipient[] },
  ownAddresses: Set<string>
): {
  to: { name: string; address: string }[]
  cc: { name: string; address: string }[]
} {
  const seen = new Set<string>()
  const keep = (r: { name: string; address: string }) => {
    const addr = (r.address || '').trim().toLowerCase()
    if (!addr || ownAddresses.has(addr) || seen.has(addr)) return false
    seen.add(addr)
    return true
  }
  const primary = resolveReplyTarget(email).to
  const to = [...primary, ...(email.to || [])].filter(keep)
  const cc = (email.cc || []).filter(keep)
  // Antwort auf eine eigene Mail: alle Kandidaten gefiltert → wenigstens das Antwortziel behalten
  if (to.length === 0 && cc.length === 0) to.push(primary[0])
  return { to, cc }
}

export type ReplyMode = 'reply' | 'all'

/** Adressen, die nur bei „Allen antworten“ dazukommen (Reply-All-Menge ohne Antwortziel), lowercase. */
function replyAllExtras(
  email: Pick<EmailMessage, 'from' | 'to' | 'cc'> & { replyTo?: Recipient[] },
  ownAddresses: Set<string>
): { to: Recipient[]; cc: Recipient[]; extra: Set<string> } {
  const all = collectReplyAllRecipients(email, ownAddresses)
  const primary = new Set(resolveReplyTarget(email).to.map(r => (r.address || '').trim().toLowerCase()))
  const extra = new Set(
    [...all.to, ...all.cc].map(r => r.address.trim().toLowerCase()).filter(a => !primary.has(a))
  )
  return { ...all, extra }
}

/** Gibt es bei dieser Mail überhaupt etwas umzuschalten? Gleiche Regel wie der
 *  „Allen antworten“-Knopf in der Detailansicht: mehr als nur das Antwortziel. */
export function canReplyAll(
  email: Pick<EmailMessage, 'from' | 'to' | 'cc'> & { replyTo?: Recipient[] },
  ownAddresses: Set<string>
): boolean {
  const { to, cc } = collectReplyAllRecipients(email, ownAddresses)
  return to.length + cc.length > 1
}

/** Aktueller Modus eines Antwortentwurfs: „all“, sobald alle zusätzlichen
 *  Reply-All-Empfänger in An oder CC stehen. */
export function currentReplyMode(
  recipients: { to: Recipient[]; cc?: Recipient[] },
  email: Pick<EmailMessage, 'from' | 'to' | 'cc'> & { replyTo?: Recipient[] },
  ownAddresses: Set<string>
): ReplyMode {
  const { extra } = replyAllExtras(email, ownAddresses)
  if (extra.size === 0) return 'reply'
  const present = new Set([...recipients.to, ...(recipients.cc || [])].map(r => (r.address || '').trim().toLowerCase()))
  for (const a of extra) if (!present.has(a)) return 'reply'
  return 'all'
}

/** Empfänger eines Antwortentwurfs zwischen „Antworten“ und „Allen antworten“
 *  umschalten. Der Text wird nicht angefasst.
 *
 *  `added` = Adressen (lowercase), die „Alle“ selbst eingefügt hat. „Absender“
 *  entfernt NUR diese — eine von Hand eingetragene Adresse bleibt stehen, auch
 *  wenn sie zufällig auch in der Originalmail stand (Codex F01). Fehlt `added`
 *  (Entwurf aus der Zeit vor dem Feld), gelten alle Reply-All-Zusätze als
 *  eingefügt. „Absender“ stellt außerdem das Antwortziel (Reply-To bzw.
 *  Absender) wieder her, falls es inzwischen gelöscht wurde (Codex F02). */
export function switchReplyRecipients(
  recipients: { to: Recipient[]; cc?: Recipient[] },
  email: Pick<EmailMessage, 'from' | 'to' | 'cc'> & { replyTo?: Recipient[] },
  ownAddresses: Set<string>,
  mode: ReplyMode,
  added?: string[]
): { to: Recipient[]; cc: Recipient[]; added: string[] } {
  const norm = (r: Recipient) => (r.address || '').trim().toLowerCase()
  const curTo = recipients.to
  const curCc = recipients.cc || []
  const { to: allTo, cc: allCc, extra } = replyAllExtras(email, ownAddresses)
  if (mode === 'reply') {
    const remove = added ? new Set(added.map(a => a.trim().toLowerCase())) : extra
    const to = curTo.filter(r => !remove.has(norm(r)))
    const cc = curCc.filter(r => !remove.has(norm(r)))
    const present = new Set([...to, ...cc].map(norm))
    const target = resolveReplyTarget(email).to.filter(r => (r.address || '').trim())
    const missing = target.filter(r => !present.has(norm(r)))
    return { to: [...missing, ...to], cc, added: [] }
  }
  const present = new Set([...curTo, ...curCc].map(norm))
  const to = [...curTo]
  const cc = [...curCc]
  const newlyAdded = new Set((added || []).map(a => a.trim().toLowerCase()))
  for (const r of allTo) if (!present.has(norm(r))) { to.push(r); present.add(norm(r)); if (extra.has(norm(r))) newlyAdded.add(norm(r)) }
  for (const r of allCc) if (!present.has(norm(r))) { cc.push(r); present.add(norm(r)); if (extra.has(norm(r))) newlyAdded.add(norm(r)) }
  return { to, cc, added: [...newlyAdded] }
}

/** Adressen, die „Allen antworten“ gegenüber „Antworten“ hinzufügt (lowercase) —
 *  Startwert für `replyAllAdded` eines frischen Reply-All-Entwurfs. */
export function replyAllAddedAddresses(
  email: Pick<EmailMessage, 'from' | 'to' | 'cc'> & { replyTo?: Recipient[] },
  ownAddresses: Set<string>
): string[] {
  return [...replyAllExtras(email, ownAddresses).extra]
}
