// Ordnet Mails und ihre Notizen einem Verlauf zu — nur für die ANZEIGE.
//
// Ein gemeinsamer Verlauf belegt keine gemeinsame Aufgabe (Codex F02): hier wird nichts
// zusammengelegt, abgehakt oder geändert. Verbunden wird allein über die Kopfdaten der Mails;
// gleicher Betreff genügt nicht, sonst landeten „Rechnung“ und „Rechnung“ zweier Absender zusammen.

interface ThreadMail {
  id: string
  inReplyTo?: string
  /** Üblich ist eine Liste; ältere Datensätze können eine Zeichenkette tragen. */
  references?: string[] | string
}

/** Message-IDs kommen mit und ohne spitze Klammern an. */
export function normalizeMessageId(id: string): string {
  return id.trim().replace(/^<|>$/g, '').toLowerCase()
}

/**
 * Alle brauchbaren Kennungen eines Bezugsfelds (es darf mehrere enthalten). Ohne „@“ ist es keine
 * Message-ID: Platzhalter wie „none“ verbanden sonst fremde Mails miteinander.
 */
function parseReferences(mail: ThreadMail): string[] {
  const raw = [mail.inReplyTo, ...(Array.isArray(mail.references) ? mail.references : [mail.references])]
  return raw.flatMap(r => typeof r === 'string' ? r.split(/[\s,<>]+/) : [])
    .filter(r => /^[^@]+@[^@]+$/.test(r)).map(normalizeMessageId)
}

/** Ändert sich nur, wenn sich Kennungen oder Bezüge ändern — nicht bei „gelesen“ oder einer Analyse. */
export function threadSignature(mails: ThreadMail[]): string {
  return mails.map(m => [m.id, ...parseReferences(m)].join(' ')).join('\n')
}

/** Kennung aus dem Frontmatter einer Mail-Notiz. Ein Treffer im Fließtext zählt nicht. */
export function readEmailId(content: string): string | null {
  const text = content.replace(/^\uFEFF/, '')
  // `(?:…\r?\n)??` lässt auch den leeren Kopf zu; ohne schließendes „---“ ist es keiner.
  const block = text.match(/^---\r?\n((?:[\s\S]*?\r?\n)??)---(?:\r?\n|$)/)
  const line = block?.[1].match(/^email-id:[ \t]*(.+?)[ \t]*\r?$/m)?.[1]
  if (!line) return null
  return line.replace(/^(["'])([\s\S]*)\1$/, '$2') || null
}

/** Liefert zu einer Mail-Kennung den Schlüssel ihres Verlaufs; unbekannte Mails stehen für sich. */
export function buildThreadLookup(mails: ThreadMail[]): (emailId: string) => string {
  const parent = new Map<string, string>()
  const find = (id: string): string => {
    let root = id
    while (parent.has(root) && parent.get(root) !== root) root = parent.get(root)!
    // Pfad kürzen, damit lange Verläufe schnell bleiben.
    for (let at = id; at !== root;) {
      const next = parent.get(at)!
      parent.set(at, root)
      at = next
    }
    return root
  }
  for (const mail of mails) {
    const id = normalizeMessageId(mail.id || '')
    if (!id) continue
    for (const ref of parseReferences(mail)) {
      const [a, b] = [find(id), find(ref)]
      // Der kleinere Schlüssel gewinnt: das Ergebnis hängt nicht von der Reihenfolge der Mails ab.
      if (a !== b) parent.set(a < b ? b : a, a < b ? a : b)
    }
  }
  return emailId => find(normalizeMessageId(emailId))
}

/** Alle Mails des Verlaufs, älteste zuerst; jede Kennung einmal. Ohne lesbares Datum ans Ende. */
export function mailsOfThread<T extends ThreadMail & { date: string }>(mails: T[], emailId: string): T[] {
  const threadOf = buildThreadLookup(mails)
  const key = threadOf(emailId)
  const found = new Map<string, T>()
  for (const mail of mails) {
    const id = normalizeMessageId(mail.id || '')
    if (id && threadOf(id) === key && !found.has(id)) found.set(id, mail)
  }
  const time = (mail: T): number => new Date(mail.date).getTime() || Number.MAX_SAFE_INTEGER
  return [...found.values()].sort((a, b) => time(a) - time(b))
}

export interface TaskGroup<T> {
  key: string
  /** Diese Aufgabe steht immer sichtbar da. */
  lead: T
  /** Weitere Aufgaben desselben Verlaufs, in der Reihenfolge des Abschnitts. */
  rest: T[]
  /** So viele der weiteren Aufgaben sind dringend. */
  hiddenCritical: number
}

/**
 * Fasst die Aufgaben EINES Abschnitts nach Verlauf zusammen. Die Reihenfolge des Abschnitts bleibt;
 * vorn steht die erste Aufgabe, also die früheste Frist. Dringendes dahinter meldet `hiddenCritical`.
 */
export function groupTasksByThread<T extends { emailId?: string; isCritical?: boolean }>(
  tasks: T[], threadOf: (emailId: string) => string
): TaskGroup<T>[] {
  const groups = new Map<string, T[]>()
  tasks.forEach((task, i) => {
    const key = task.emailId && normalizeMessageId(task.emailId) ? `mail:${threadOf(task.emailId)}` : `task:${i}`
    const members = groups.get(key)
    if (members) members.push(task)
    else groups.set(key, [task])
  })
  return [...groups].map(([key, members]) => {
    const [lead, ...rest] = members
    return { key, lead, rest, hiddenCritical: rest.filter(m => m.isCritical).length }
  })
}

// Offene Gruppen merken wir uns über ihre MAILS, nicht über den Gruppenschlüssel: der wechselt, sobald
// eine ältere Mail des Verlaufs nachgeladen wird, und die Gruppe klappte dann beim Lesen zu.
type MailTaskGroup = TaskGroup<{ emailId?: string }>
const memberKeys = (section: string, group: MailTaskGroup): string[] =>
  [group.lead, ...group.rest].flatMap(m => m.emailId ? [`${section}|${normalizeMessageId(m.emailId)}`] : [])

export function isThreadOpen(open: ReadonlySet<string>, section: string, group: MailTaskGroup): boolean {
  return memberKeys(section, group).some(k => open.has(k))
}

export function setThreadOpen(open: ReadonlySet<string>, section: string, group: MailTaskGroup, value: boolean): Set<string> {
  const next = new Set(open)
  for (const k of memberKeys(section, group)) {
    if (value) next.add(k)
    else next.delete(k)
  }
  return next
}
