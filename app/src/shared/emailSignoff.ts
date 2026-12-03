/**
 * Wer unterschreibt die Mail?
 *
 * Anlass (27.11.2026): Der E-Mail-Assistent schrieb „fertige“ Antworten, ohne zu wissen,
 * wer der Absender ist, und setzte einen Namen aus dem Kontext unter den Text. Zwei Mails
 * gingen mit fremdem Namen hinaus. Der Prompt nennt den Namen seitdem — aber ein Prompt
 * ist keine Garantie. Diese Prüfung ist die feste Grenze dahinter: Steht unter der
 * Grußformel ein Name, der nicht zum Absenderkonto gehört, wird der KI-Entwurf korrigiert
 * und der Versand gesperrt (Schreibfenster UND Main).
 *
 * Erkannt wird nur, was sich sicher erkennen lässt: die LETZTE Grußformel im eigenen Text
 * (vor Signatur und Zitat) und die Zeile danach. Eine Mail ohne Grußformel bleibt unberührt.
 */

export type SignoffStatus =
  /** Keine Grußformel am Ende gefunden — nichts zu prüfen. */
  | 'none'
  /** Grußformel ohne Namenszeile darunter. */
  | 'missing-name'
  /** Der Name unter der Grußformel gehört zum Absender. */
  | 'ok'
  /** Unter der Grußformel steht ein anderer Name. */
  | 'foreign'

export interface SignoffCheck {
  status: SignoffStatus
  /** Die gefundene Namenszeile (bei 'ok' und 'foreign'). */
  found?: string
}

const GREETING = new RegExp(
  '^(?:' +
    '(?:mit\\s+)?(?:(?:viele[nmr]?|liebe[nmr]?|beste[nmr]?|herzliche[nmr]?|herzlichste[nmr]?|freundliche[nmr]?|sch[oö]ne[nmr]?|sonnige[nmr]?|kollegiale[nmr]?|nette[nmr]?|vielen|lieben)\\s+)*' +
    '(?:gr[uü](?:ß|ss)(?:e|en)?|gruess(?:e|en)?)\\b.*' +
    '|mfg|lg|vg|bg' +
    '|(?:best|kind|warm)\\s+regards|regards|best\\s+wishes|best|cheers|sincerely|yours\\s+sincerely|yours\\s+faithfully|hochachtungsvoll' +
  ')[\\s,.!]*$',
  'i'
)

/** Wörter, die neben dem Namen stehen dürfen, ohne selbst Name zu sein. */
const FILLERS = new Set(['dein', 'deine', 'ihr', 'ihre', 'euer', 'eure', 'your', 'yours'])

/** Höchstens so viele Textzeilen dürfen der Grußformel folgen, sonst steht sie mitten im Text. */
const MAX_LINES_AFTER_GREETING = 4

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter(tok => tok.length >= 2)
}

/** Index der ersten Zeile hinter dem eigenen Text (Signatur-Trenner, Zitat, Weiterleitungskopf), -1 wenn keine. */
function ownTextEnd(lines: string[]): number {
  return lines.findIndex(line => {
    const trimmed = line.trim()
    return trimmed === '--'
      || trimmed.startsWith('>')
      || /^-{5,}\s*Weitergeleitete Nachricht/i.test(trimmed)
      || /^-{5,}\s*Forwarded message/i.test(trimmed)
      || /^Am .+ schrieb .+:$/.test(trimmed)
      || /^On .+ wrote:$/.test(trimmed)
  })
}

/** Zeilen des eigenen Textes: alles vor Signatur-Trenner, Zitat oder Weiterleitungskopf. */
function ownLines(body: string): string[] {
  const lines = body.replace(/\r\n?/g, '\n').split('\n')
  const end = ownTextEnd(lines)
  return end === -1 ? lines : lines.slice(0, end)
}

/** Sieht die Zeile wie ein Name aus (und nicht wie ein Satz, ein PS oder eine Telefonnummer)? */
function looksLikeName(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed || trimmed.length > 60) return false
  if (/[\d:?!@/]/.test(trimmed)) return false
  if (/\.\s*$/.test(trimmed) && !/\b\p{L}\.\s*$/u.test(trimmed)) return false
  const words = trimmed.split(/\s+/)
  return words.length <= 5
}

interface Located {
  lines: string[]
  /** Index der Grußzeile in `lines`. */
  greeting: number
  /** Index der Namenszeile, -1 wenn keine. */
  name: number
}

function locate(body: string): Located | null {
  const lines = ownLines(body)
  let greeting = -1
  for (let i = lines.length - 1; i >= 0; i--) {
    const trimmed = lines[i].trim()
    if (trimmed.length <= 60 && GREETING.test(trimmed)) { greeting = i; break }
  }
  if (greeting === -1) return null
  const following = lines.slice(greeting + 1).map((line, offset) => ({ line, index: greeting + 1 + offset })).filter(e => e.line.trim())
  if (following.length > MAX_LINES_AFTER_GREETING) return null
  const first = following[0]
  const name = first && looksLikeName(first.line) ? first.index : -1
  return { lines, greeting, name }
}

/** Gehört die Namenszeile zum Absender? Nachname genügt; sonst müssen alle Wörter vom Absender stammen. */
function belongsToSender(nameLine: string, senderName: string): boolean {
  const own = tokens(senderName)
  if (own.length === 0) return true
  const found = tokens(nameLine).filter(tok => !FILLERS.has(tok))
  if (found.length === 0) return true
  const lastName = own[own.length - 1]
  if (own.length > 1 && found.includes(lastName)) return true
  return found.every(tok => own.includes(tok))
}

/** Prüft die Unterschrift im eigenen Text gegen den Namen des Absenderkontos. */
export function checkSignoff(body: string, senderName: string | undefined | null): SignoffCheck {
  const sender = (senderName ?? '').trim()
  const located = locate(body ?? '')
  if (!located) return { status: 'none' }
  if (located.name === -1) return { status: 'missing-name' }
  const found = located.lines[located.name].trim()
  if (!sender) return { status: 'ok', found }
  return { status: belongsToSender(found, sender) ? 'ok' : 'foreign', found }
}

export interface EnforceSignoffOptions {
  /** Namen aus der beantworteten Mail (Absender, Empfänger, Reply-To). Steht ohne
   *  Grußformel einer davon als Schlusszeile da, wird er durch den Absendernamen
   *  ersetzt (Codex F05). Nur diese Namen — „Bis morgen“ sieht für die Erkennung
   *  genauso aus wie ein Name und darf nie überschrieben werden. */
  foreignNames?: string[]
  /** Die Signatur, die unter den Text kommt. Enthält sie den Absendernamen schon,
   *  wird er ohne Grußformel nicht noch einmal ergänzt (Codex F08). */
  signature?: string
}

/**
 * Setzt den Namen des Absenders unter die Grußformel: ersetzt einen fremden Namen,
 * ergänzt einen fehlenden. Ohne erkennbare Grußformel steht der Name als letzte Zeile
 * des eigenen Textes (vor Signatur und Zitat) — eine KI-Antwort geht nie ohne den
 * Namen des Absenders hinaus (Nutzerentscheidung 03.12.2026), es sei denn, die
 * Signatur trägt ihn schon. Ohne Absendernamen bleibt der Text, wie er ist.
 */
export function enforceSignoff(body: string, senderName: string | undefined | null, options: EnforceSignoffOptions = {}): string {
  const sender = (senderName ?? '').trim()
  if (!sender) return body
  const check = checkSignoff(body, sender)
  if (check.status === 'ok') return body
  if (check.status === 'none') return closeWithoutGreeting(body, sender, options)
  const normalized = body.replace(/\r\n?/g, '\n')
  const located = locate(normalized)
  if (!located) return body
  const all = normalized.split('\n')
  if (check.status === 'foreign') {
    all[located.name] = sender
  } else {
    all.splice(located.greeting + 1, 0, sender)
  }
  return all.join('\n')
}

/** Steht der Name (alle Wörter) schon im Text? Groß/Klein egal. */
function containsName(text: string, name: string): boolean {
  const own = tokens(name)
  if (own.length === 0) return false
  const found = new Set(tokens(text))
  return own.every(tok => found.has(tok))
}

/** Ist die Zeile einer der Namen aus der Mail? Alle Wörter der Zeile müssen zu diesem Namen gehören. */
function isForeignName(line: string, foreignNames: string[], sender: string): boolean {
  if (!looksLikeName(line) || belongsToSender(line, sender)) return false
  const found = tokens(line).filter(tok => !FILLERS.has(tok))
  if (found.length === 0) return false
  return foreignNames.some(name => {
    const toks = tokens(name)
    return toks.length > 0 && found.every(tok => toks.includes(tok))
  })
}

/** Ohne Grußformel: fremden Namen aus der Mail am Ende ersetzen bzw. entfernen,
 *  sonst den Absendernamen als letzte eigene Zeile anhängen (vor Signatur/Zitat). */
function closeWithoutGreeting(body: string, sender: string, options: EnforceSignoffOptions): string {
  const all = body.replace(/\r\n?/g, '\n').split('\n')
  const endIdx = ownTextEnd(all)
  const own = endIdx === -1 ? all : all.slice(0, endIdx)
  const rest = endIdx === -1 ? [] : all.slice(endIdx)
  while (own.length > 0 && !own[own.length - 1].trim()) own.pop()
  const signatureHasName = !!options.signature && containsName(options.signature, sender)
  const lastLine = own[own.length - 1]?.trim() ?? ''
  if (lastLine && looksLikeName(lastLine) && belongsToSender(lastLine, sender)) return body
  if (lastLine && isForeignName(lastLine, options.foreignNames || [], sender)) {
    own.pop()
    while (own.length > 0 && !own[own.length - 1].trim()) own.pop()
  } else if (signatureHasName) {
    return body
  }
  const ownText = signatureHasName ? own : (own.length > 0 ? [...own, '', sender] : [sender])
  if (rest.length === 0) return ownText.join('\n')
  return [...ownText, '', ...rest].join('\n')
}

/**
 * Kontowechsel im Schreibfenster: steht im eigenen Text eine Zeile, die genau der
 * alte Absendername ist (unter der Grußformel oder als Schlusszeile), wird sie
 * durch den neuen ersetzt (Codex F06). Alles andere bleibt unberührt.
 */
export function swapSenderName(body: string, oldName: string | undefined | null, newName: string | undefined | null): string {
  const from = (oldName ?? '').trim()
  const to = (newName ?? '').trim()
  if (!from || !to || from === to) return body
  const all = body.replace(/\r\n?/g, '\n').split('\n')
  const endIdx = ownTextEnd(all)
  const ownEnd = endIdx === -1 ? all.length : endIdx
  for (let i = ownEnd - 1; i >= 0; i--) {
    if (!all[i].trim()) continue
    if (all[i].trim() === from) { all[i] = all[i].replace(from, to); return all.join('\n') }
    // Nur die letzten Zeilen des eigenen Textes zählen (Grußformel + Name).
    if (ownEnd - i > MAX_LINES_AFTER_GREETING + 2) break
  }
  return body
}
