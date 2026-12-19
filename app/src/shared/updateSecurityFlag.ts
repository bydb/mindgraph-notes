// Kennzeichen „Sicherheitsupdate“ in den Release-Notes (18.12.2026).
//
// Updates lädt die App nur noch auf Befehl — mit einer Ausnahme: Sicherheitsupdates lädt sie
// weiter von selbst. Woran sie eines erkennt: die LETZTE nichtleere Zeile des CHANGELOG-Eintrags
// lautet wörtlich
//
//   Sicherheitsupdate: ja
//
// Der Eintrag wandert beim Release in die Beschreibung auf GitHub. Der Selbst-Updater bekommt
// sie als von GitHub gerendertes HTML (Atom-Feed), der Handweg (Linux, portable Fassung) als
// Markdown. Beide Formen werden hier auf Zeilen zurückgeführt.
//
// Nur die letzte Zeile zählt: ein Eintrag, der den Mechanismus im Fließtext erklärt und die
// Zeile dabei zitiert, löst nichts aus.
//
// Vertrauensgrenze: Wer die Release-Beschreibung auf GitHub ändern darf, kann ein gewöhnliches
// Release von selbst laden lassen. Installiert wird trotzdem nur, was signiert ist.

import type { UpdateNotes } from './updateFlow'

const FLAG_LINE = /^sicherheitsupdate:\s*ja$/i

const ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'"
}

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, body: string) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10)
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return whole
      // Geschütztes Leerzeichen wie ein gewöhnliches behandeln.
      return code === 160 ? ' ' : String.fromCodePoint(code)
    }
    const known = ENTITIES[body.toLowerCase()]
    return known === undefined ? whole : known
  })
}

/**
 * HTML auf Textzeilen zurückführen: Absätze, Listenpunkte, Überschriften und Umbrüche werden
 * zu Zeilenwechseln, BEVOR die Tags fallen — sonst kleben zwei Absätze auf einer Zeile.
 */
export function htmlToLines(html: string): string[] {
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|ul|ol|h[1-6]|blockquote|pre|tr|table|section)\s*>/gi, '\n')
    .replace(/<(p|div|li|ul|ol|h[1-6]|blockquote|pre|tr|table|section)(\s[^>]*)?>/gi, '\n')
  const text = decodeEntities(withBreaks.replace(/<[^>]*>/g, ''))
  return text.split(/\r?\n/).map(line => line.trim())
}

function lastNonEmpty(lines: string[]): string {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].trim()) return lines[i].trim()
  }
  return ''
}

export function hasSecurityFlag(notes: UpdateNotes | null | undefined): boolean {
  if (!notes || !notes.text) return false
  const lines = notes.format === 'html' ? htmlToLines(notes.text) : notes.text.split(/\r?\n/)
  return FLAG_LINE.test(lastNonEmpty(lines))
}

/** Markdown: die Kennzeichen-Zeile am Ende entfernen (Was-ist-neu-Dialog, Update-Dialog). */
export function stripSecurityFlagMarkdown(markdown: string): string {
  const lines = markdown.split(/\r?\n/)
  let last = lines.length - 1
  while (last >= 0 && !lines[last].trim()) last--
  if (last < 0 || !FLAG_LINE.test(lines[last].trim())) return markdown
  return lines.slice(0, last).join('\n').replace(/\s+$/, '')
}

const INLINE_TAGS = 'strong|b|em|i|u|code|span'
const INLINE_TAG = `</?(?:${INLINE_TAGS})(?:\\s[^>]*)?>`
// Die Kennzeichen-Zeile im rohen HTML: Doppelpunkt und Leerraum auch als Zeichenverweis,
// Auszeichnung auch mitten in der Zeile (`<strong>Sicherheitsupdate:</strong> ja`).
const FLAG_IN_HTML = new RegExp(
  `sicherheitsupdate(?:${INLINE_TAG})*(?::|&#0*58;|&#x0*3a;|&colon;)(?:\\s|&nbsp;|&#0*160;|&#x0*a0;|${INLINE_TAG})*ja`,
  'gi'
)

/**
 * HTML: die Kennzeichen-Zeile am Ende entfernen — in jeder Form, in der hasSecurityFlag sie
 * erkennt: als eigener Absatz oder Listenpunkt (auch in einem umschließenden Container, auch
 * fett/kursiv ausgezeichnet) oder nach einem Umbruch im letzten Absatz.
 * Auszeichnung wird nur PAARWEISE abgetragen. Ginge das nicht auf, bleibt der Text unverändert:
 * lieber eine sichtbare Steuerzeile als kaputtes HTML.
 */
export function stripSecurityFlagHtml(html: string): string {
  if (!hasSecurityFlag({ format: 'html', text: html })) return html
  let match: RegExpExecArray | null = null
  for (const m of html.matchAll(FLAG_IN_HTML)) match = m
  if (!match) return html
  let head = html.slice(0, match.index)
  let tail = html.slice(match.index + match[0].length)
  // Hinter der Zeile dürfen nur noch schließende Tags stehen.
  if (!/^(?:\s|<\/[a-z0-9]+\s*>)*$/i.test(tail)) return html

  const openerAtEnd = (tag?: string): RegExp => new RegExp(`<(${tag ?? INLINE_TAGS})(?:\\s[^>]*)?>\\s*$`, 'i')
  const closerAtStart = (tag: string): RegExp => new RegExp(`^\\s*</${tag}\\s*>`, 'i')

  // Auszeichnung, die IN der Zeile auf- oder zugeht, braucht ihr Gegenstück davor bzw. dahinter.
  const open: string[] = []
  for (const t of match[0].matchAll(/<(\/?)([a-z0-9]+)[^>]*>/gi)) {
    const name = t[2].toLowerCase()
    if (!t[1]) { open.push(name); continue }
    if (open[open.length - 1] === name) { open.pop(); continue }
    if (open.length > 0) return html
    const opener = openerAtEnd(name).exec(head)
    if (!opener) return html
    head = head.slice(0, opener.index)
  }
  while (open.length > 0) {
    const name = open.pop() as string
    if (!closerAtStart(name).test(tail)) return html
    tail = tail.replace(closerAtStart(name), '')
  }
  // Auszeichnung um die Zeile herum (<strong>…</strong>): nur als Paar.
  for (;;) {
    const opener = openerAtEnd().exec(head)
    if (!opener || !closerAtStart(opener[1]).test(tail)) break
    head = head.slice(0, opener.index)
    tail = tail.replace(closerAtStart(opener[1]), '')
  }
  const block = /<(p|div|li)(?:\s[^>]*)?>\s*$/i.exec(head)
  if (block && closerAtStart(block[1]).test(tail)) {
    // Eigener Block: samt öffnendem und schließendem Tag entfernen, äußere Container bleiben.
    head = head.slice(0, block.index)
    tail = tail.replace(closerAtStart(block[1]), '')
  } else {
    // Letzte Zeile eines Absatzes: den Umbruch davor mit entfernen.
    head = head.replace(/(?:<br\s*\/?>\s*|\n\s*)$/i, '')
  }
  return (head.replace(/\s+$/, '') + tail.replace(/^\s+/, '')).replace(/\s+$/, '')
}

export function stripSecurityFlag(notes: UpdateNotes | null): UpdateNotes | null {
  if (!notes) return null
  const text = notes.format === 'html' ? stripSecurityFlagHtml(notes.text) : stripSecurityFlagMarkdown(notes.text)
  return text === notes.text ? notes : { format: notes.format, text }
}
