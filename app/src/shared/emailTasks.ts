// Aufgaben aus der Mail-Analyse: Vorschläge des Modells prüfen und als Notizzeilen schreiben.
//
// Zwei Regeln, beide aus echten Fehlern (26.12.2026):
// 1. Keine erfundene Frist. Früher galt „kein Datum erkennbar → morgen“, danach suchte der Schreiber
//    irgendein Datum und irgendeine Uhrzeit aus der Mail und hängte sie an jede Aufgabe. Jetzt hat eine
//    Aufgabe nur dann eine Frist, wenn sie zu ihr gehört und die Mail einen Anhalt dafür liefert.
// 2. Nur dieser Schreiber erzeugt Checkboxen und Fristen. Text aus der Mail darf keine einschleusen.
import { isDateSupported, isTimeSupported } from './emailDates'
import { splitMailBody } from './emailQuote'

export interface MailTask {
  action: string
  date?: string
  time?: string
}

/** YYYY-MM-DD in Ortszeit. `toISOString()` liefert nachts den Vortag. */
export function localIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function validIsoDate(value: unknown): string | undefined {
  const m = String(value ?? '').trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/)
  if (!m) return undefined
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(y, mo - 1, d)
  // new Date(2026, 1, 31) wird still zum 3. März — solche Werte sind keine Frist.
  return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d
    ? `${m[1]}-${m[2]}-${m[3]}` : undefined
}

export function validTime(value: unknown): string | undefined {
  const m = String(value ?? '').match(/(?:^|[^\d:])(\d{1,2}):(\d{2})(?![\d])/)
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return undefined
  return `${m[1].padStart(2, '0')}:${m[2]}`
}

/** Termine, die beim Versand der Mail schon vorbei waren, sind keine Aufgabe mehr. */
export function dropPastAppointments(tasks: MailTask[], sentAt: string): MailTask[] {
  const sent = new Date(sentAt)
  if (!sentAt || isNaN(sent.getTime())) return tasks
  const sentDay = localIsoDate(sent)
  // Nur Ereignisse („Termin mit …“, „Termin: …“). „Termin-Protokoll erstellen“ oder „Termin mit X
  // abstimmen“ ist Arbeit und bleibt auch überfällig stehen.
  const isEvent = (a: string): boolean =>
    /^termin(?:\s*:|\s+(?:mit|bei|am|im|zum|zur)\s)/i.test(a) && !/\s\p{Ll}{2,}(?:en|ern|eln)[.!]?$/u.test(a)
  return tasks.filter(t => !(t.date && t.date < sentDay && isEvent(t.action)))
}

/** Nimmt Fristen und Uhrzeiten weg, für die es in der Mail keinen Anhalt gibt. */
export function dropUnsupportedDates(tasks: MailTask[], mailText: string, sentAt: string): MailTask[] {
  return tasks.map(t => {
    const date = t.date && isDateSupported(t.date, mailText, sentAt) ? t.date : undefined
    // Eine Uhrzeit ohne Tag ist keine Frist.
    const time = date && t.time && isTimeSupported(t.time, mailText) ? t.time : undefined
    return { action: t.action, ...(date ? { date } : {}), ...(time ? { time } : {}) }
  })
}

// Platzhalter-Actions ("Keine Aktion erforderlich") erzeugen sonst Phantom-Tasks.
// Ganze-Klausel-Anker (…[.!]?$): nur wenn der Platzhalter die KOMPLETTE Action ist,
// nicht bei echten Tasks, die zufällig so beginnen ("Nicht erforderliche Unterlagen
// nachreichen", "Keine Aktion nötig, aber ruf zurück").
const JUNK_ACTION = /^\s*(keine\s+(weitere\s+)?aktion(\s+(erforderlich|nötig|notwendig|noetig))?|keine\s+handlung(\s+erforderlich)?|kein\s+handlungsbedarf|nicht\s+erforderlich|no\s+action(\s+(required|needed))?|not\s+required|n\/?a|\{\})\s*[.!]?\s*$/i

/**
 * Entschärft Checkboxen und Fristen-Marken in Text, der aus der Mail oder vom Modell stammt.
 * Wiederholt bis nichts mehr übrig ist: eine Marke in der Marke ergab nach EINEM Durchgang wieder
 * eine gültige. Backslashes zählen mit, weil der Editor sie vor Klammern beim Speichern entfernt.
 */
export function neutralizeTaskSyntax(text: string): string {
  let out = text
  for (let before = ''; before !== out;) {
    before = out
    out = out
      .replace(/^(\s*(?:>\s*)*(?:(?:[-*+]|\d{1,9}[.)])\s*)*)(?:\\*\[[ xX]\\*\]\s*)+/gm, '$1')
      .replace(/\(@\\*\[\\*\[([^\]\\]*)\\*\]\\*\]([^)]*)\)/g, '($1$2)')
  }
  // Unvollständige Reste: ohne „@“ direkt vor der Klammer liest sie kein Parser mehr als Frist.
  return out.replace(/\(@(?=\\*\[)/g, '(')
}

/** Ein Mail- oder Modellfeld als EINE Zeile ohne Aufgaben-Syntax. */
export function mailFieldLine(value: unknown): string {
  return neutralizeTaskSyntax(String(value ?? '').replace(/[\r\n\u2028\u2029]+/g, ' ').trim())
}

// Schlagwörter („#dringend“) zählen nicht, Kennungen („#101“, „#A“, „#AB12“) und Vorzeichen schon.
const TAG = /#(?=\p{L}{3})[\p{L}_/-]+(?![\p{L}\d_/-])/gu
const tagsOf = (s: string): string => [...new Set(s.toLowerCase().match(TAG) ?? [])].sort().join(' ')
/** Zwei VERSCHIEDENE Schlagwörter können auch Namen sein („#Nord“, „#Süd“): dann bleiben beide stehen. */
const sameTags = (a: string, b: string): boolean => !tagsOf(a) || !tagsOf(b) || tagsOf(a) === tagsOf(b)
const comparable = (s: string): string =>
  s.toLowerCase().replace(TAG, ' ')
    .replace(/(?<=^|\s)[+−-](?=\d)/g, sign => sign === '+' ? 'plus ' : 'minus ')
    .replace(/[^\p{L}\d]+/gu, ' ').trim()

/** Gleiche Handlung, gleiche Frist: nur wortgleiche Vorschläge, sonst bleiben beide stehen. */
export function dedupeTasks(tasks: MailTask[]): MailTask[] {
  const out: MailTask[] = []
  for (const task of tasks) {
    const key = comparable(task.action)
    const twin = out.findIndex(o =>
      comparable(o.action) === key && sameTags(o.action, task.action) &&
      (!o.date || !task.date || o.date === task.date) &&
      (!o.time || !task.time || o.time === task.time))
    if (twin === -1) out.push({ ...task })
    // Der genauere Vorschlag gewinnt; Datum und Uhrzeit bleiben ein Paar.
    else if ((!out[twin].date && task.date) || (out[twin].date === task.date && !out[twin].time && task.time)) {
      out[twin] = { ...out[twin], date: task.date, time: task.time }
    }
  }
  return out
}

/** Akzeptiert Objekte (auch mit deutschen Feldnamen) und Zeichenketten. */
function parseMailTasks(value: unknown): MailTask[] {
  if (!Array.isArray(value)) return []
  const out: MailTask[] = []
  for (const a of value) {
    let action = ''
    let date: string | undefined
    let time: string | undefined
    if (typeof a === 'string') {
      // Eine eingebettete Marke ist keine Angabe aus der Mail und zählt nicht als Frist.
      action = a.replace(/\(@\\*\[[^)]*\)/g, ' ')
      // Steht das Datum im Aufgabentext selbst, gehört es zu dieser Aufgabe.
      const de = action.match(/(?<!\d)(\d{1,2})\.(\d{1,2})\.(\d{4})(?!\d)/)
      date = validIsoDate(action.match(/\d{4}-\d{2}-\d{2}/)?.[0]) ??
        (de ? validIsoDate(`${de[3]}-${de[2].padStart(2, '0')}-${de[1].padStart(2, '0')}`) : undefined)
      time = date ? validTime(action) : undefined
    } else if (a && typeof a === 'object') {
      const o = a as Record<string, unknown>
      action = String(o.action ?? o.aufgabe ?? o.task ?? o.beschreibung ?? o.text ?? '')
      // Deutsche Schlüssel mitlesen — gemma/qwen schreiben auf deutscher Mail datum/uhrzeit.
      date = validIsoDate(o.date || o.datum)
      time = date ? validTime(o.time || o.uhrzeit || o.zeit) : undefined
    }
    // Zeilenumbrüche weg: ein Text aus der Mail darf die Aufgabenzeile nicht aufteilen.
    action = mailFieldLine(action).replace(/\s+/g, ' ').trim()
    if (!action || JUNK_ACTION.test(action)) continue
    out.push({ action, ...(date ? { date } : {}), ...(time ? { time } : {}) })
  }
  return out
}

export function normalizeMailTasks(value: unknown): MailTask[] {
  return dedupeTasks(parseMailTasks(value))
}

/**
 * Vorschläge des Modells gegen die Mail prüfen. Erst jeden einzeln, dann zusammenführen: sonst erbt
 * eine Aufgabe ohne Frist das geratene oder vergangene Datum ihres Zwillings.
 * Als Beleg zählt nur der neu geschriebene Text, in voller Länge, nicht das Zitat.
 */
export function checkMailTasks(value: unknown, mail: { subject: string; bodyText: string; sentAt: string; isReply?: boolean }): MailTask[] {
  const { fresh } = splitMailBody(mail.bodyText, mail.subject, mail.isReply)
  const dated = dropUnsupportedDates(parseMailTasks(value), `${mail.subject}\n${fresh}`, mail.sentAt)
  return dedupeTasks(dropPastAppointments(dated, mail.sentAt))
}

/** Aufgabenzeilen für die Mail-Notiz. Ohne Frist steht auch keine da. */
export function mailTaskLines(suggestedActions: unknown, urgent: boolean): string[] {
  return normalizeMailTasks(suggestedActions).map(t => {
    const reminder = t.date ? ` (@[[${t.date}]]${t.time ? ` ${t.time}` : ''})` : ''
    return `- [ ] ${t.action}${reminder}${urgent ? ' #dringend' : ''}`
  })
}
