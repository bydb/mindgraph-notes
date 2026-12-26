// Trennt in einer Mail den neu geschriebenen Text vom zitierten Verlauf.
//
// Warum: Die Mail-Analyse las den Anfang der Mail samt Zitat. Jede kurze Antwort („Danke, passt“)
// enthielt damit die ursprüngliche Bitte noch einmal, und das Modell legte dieselbe Aufgabe
// bei jeder Mail des Verlaufs neu an (gemessen 26.12.2026: 52 von 64 Aufgaben aus Verläufen
// mit mehreren Mails stammten aus Mails mit Zitat).
//
// Grundsatz: im Zweifel NICHT trennen. Ein übersehenes Zitat kostet eine doppelte Aufgabe, ein
// falscher Schnitt verschluckt eine echte.

export interface SplitMailBody {
  /** Neu geschriebener Text — nur daraus dürfen Aufgaben entstehen. */
  fresh: string
  /** Zitierter Verlauf, leer wenn keiner erkannt wurde. */
  quoted: string
}

// Nur das äußerste Präfix zählt: „WG: Re: …“ ist eine Weiterleitung, „Re: WG: …“ eine Antwort.
const FORWARD_SUBJECT = /^\s*(?:\[[^\]]{1,20}\]\s*)*(?:wg|fwd?|weitergeleitet)\s*:/i

const REPLY_SUBJECT = /^\s*(?:\[[^\]]{1,20}\]\s*)*(?:re|aw|antw|sv)\s*(?:\[\d+\])?:/i

const FORWARD_MARKER = /^[\s*_-]*(?:forwarded message|weitergeleitete nachricht|(?:anfang der )?weitergeleitete[nr]? (?:nachricht|e-?mail)|begin forwarded message)\b/i

const ORIGINAL_MARKER = /^\s*[-_]{2,}\s*(?:ursprüngliche nachricht|originalnachricht|original message|original-nachricht|original appointment|ursprünglicher termin)\s*[-_]{2,}/i

const HEADER_FROM = /^[\s*_]*(?:von|from)\s*:\**\s*\S/i
const HEADER_REST = [
  /^[\s*_]*(?:gesendet|sent|datum|date)(?:\s+(?:am|on))?\s*:/i,
  /^[\s*_]*(?:an|to)\s*:/i,
  /^[\s*_]*(?:betreff|subject)\s*:/i
]

/** „Am 3. Mai 2026 um 10:12 schrieb Max …:“ — auch über bis zu drei Zeilen umbrochen. */
function attributionLength(lines: string[], start: number, isReply: boolean): number {
  if (!/^\s*(?:am|on)\s+\S/i.test(lines[start])) return 0
  let joined = ''
  for (let n = 1; n <= 3 && start + n <= lines.length; n++) {
    const line = lines[start + n - 1]
    if (n > 1 && !line.trim()) return 0
    joined += ` ${line.trim()}`
    if (joined.length > 300) return 0
    // Uhrzeit oder Adresse gehört dazu, in Antworten genügt ein volles Datum. „Am Montag schrieb
    // ich:“ und „Am 12.05. schrieb die Leitung:“ sind kein Zitatkopf, außer es folgen >-Zeilen.
    if (/\b(?:schrieb|wrote)\b.*:\s*$/i.test(joined)) {
      if (/\d{1,2}:\d{2}|\S@\S/.test(joined) || (isReply && /\d{4}/.test(joined))) return n
      const after = lines.slice(start + n, start + n + 5).find(l => l.trim())
      return /\d/.test(joined) && after !== undefined && /^\s*>/.test(after) ? n : 0
    }
  }
  return 0
}

function isHeaderBlock(lines: string[], start: number): boolean {
  if (!HEADER_FROM.test(lines[start])) return false
  const next = lines.slice(start + 1, start + 8).filter(l => l.trim()).slice(0, 5)
  const found = HEADER_REST.filter(re => next.some(l => re.test(l))).length
  // „Von: Fachbereich 3 / Datum: … / Betreff: …“ kann auch eine Angabe im Text sein.
  return found === 3 ||
    (found === 2 && (/\S@\S/.test(lines[start]) || next.some(l => HEADER_REST[0].test(l) && /\d{1,2}:\d{2}/.test(l))))
}

/** `isReply`: Die Kopfdaten weisen die Mail als Antwort aus (inReplyTo), auch wenn der Betreff es nicht tut. */
export function splitMailBody(body: string, subject = '', isReply = false): SplitMailBody {
  const text = (body || '').replace(/\r\n?/g, '\n')
  const whole: SplitMailBody = { fresh: text.trim(), quoted: '' }
  // Bei Weiterleitungen steht die eigentliche Bitte oder der Termin gerade im hinteren Teil.
  if (FORWARD_SUBJECT.test(subject || '')) return whole

  const reply = isReply || REPLY_SUBJECT.test(subject || '')
  const lines = text.split('\n')
  const fresh: string[] = []
  const quoted: string[] = []
  let sawQuoteHead = false
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    // Zuerst die Zitatebene: Kopfzeilen und Marker INNERHALB des Zitats gelten nicht für die Mail.
    if (/^\s*>/.test(line)) {
      // Ohne Antwort und ohne Zitatkopf ist „> WICHTIG: …“ eine Hervorhebung.
      if (reply || sawQuoteHead) quoted.push(line)
      else fresh.push(line)
      continue
    }
    if (FORWARD_MARKER.test(line)) return whole
    // Ein Outlook-Kopf ohne jeden Hinweis auf eine Antwort ist eine eingefügte Fremdmail.
    if (ORIGINAL_MARKER.test(line) || (reply && isHeaderBlock(lines, i))) {
      quoted.push(lines.slice(i).join('\n'))
      break
    }
    const attribution = attributionLength(lines, i, reply)
    if (attribution > 0) {
      const after = lines.slice(i + attribution).find(l => l.trim())
      if (after !== undefined && /^\s*>/.test(after)) {
        // Zeilenweise zitiert: Antworten ZWISCHEN oder UNTER den Zitatzeilen bleiben erhalten.
        quoted.push(lines.slice(i, i + attribution).join('\n'))
        sawQuoteHead = true
        i += attribution - 1
        continue
      }
      quoted.push(lines.slice(i).join('\n'))
      break
    }
    fresh.push(line)
  }

  const freshText = fresh.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  // Ohne eigenen Text ist das „Zitat“ der ganze Inhalt (z. B. Weiterleitung ohne Präfix).
  if (!freshText) return whole
  return { fresh: freshText, quoted: quoted.join('\n').trim() }
}
