// Rückfragen mit Antworten zum Anklicken (18.12.2026, Nutzerwunsch nach „Erst abstimmen“).
//
// Der Fragenteil der Abschlussantwort (agentAnswerSections.ts) wird in einzelne Fragen mit ihren
// Antwortvorschlägen zerlegt. Die Oberfläche zeigt die Vorschläge als Knöpfe; aus den angeklickten
// Antworten und dem Freitext entsteht EINE gewöhnliche Nutzerantwort für „Antworten und
// weitermachen“ — der Main sieht davon nichts Neues, es bleibt Text.
//
// Das Format steht im Promptblock (agentPlanFirst.ts): je Frage eine nummerierte Zeile, darunter
// die Antworten mit Spiegelstrich. Modelle halten das nicht immer ein. Deshalb gilt: findet sich
// keine einzige Frage, gibt es keine Zerlegung und die Oberfläche zeigt den Text wie bisher. Eine
// Frage ohne Antwortzeilen bleibt eine Frage ohne Knöpfe. Es geht kein Text verloren: was vor der
// ersten Frage steht, landet in `before`, was sich keiner Frage zuordnen lässt, in `after`.

export interface PlanQuestion {
  /** Nummer in der Anzeige und in der Antwort, ab 1 fortlaufend. */
  number: number
  /** Fragetext, wie ihn das Modell schrieb (mit Auszeichnung). */
  text: string
  /** Antwortvorschläge ohne Auszeichnung. Nur bei einer Frage mit Fragezeichen. */
  options: string[]
  /** Freier Text unter den Antworten dieser Frage (Begründung, überzählige Antworten). */
  note: string
}

export interface PlanQuestions {
  before: string
  questions: PlanQuestion[]
  /** Text nach der letzten Frage. */
  after: string
}

/** Mit mehr Fragen gibt es keine Zerlegung; der Promptblock verlangt höchstens drei. */
export const MAX_PLAN_QUESTIONS = 6
export const MAX_PLAN_OPTIONS = 6
/** Eine längere Zeile ist kein Antwortvorschlag mehr, sondern Erläuterung. */
export const MAX_PLAN_OPTION_CHARS = 200

// Gruppe 1: Auszeichnung VOR der Nummer, Gruppe 2: das Wort „Frage“, Gruppe 3: die Nummer,
// Gruppe 4: Auszeichnung, die VOR dem Trenner schließt („**Frage 1**: …“), Gruppe 5: der Rest.
const NUMBERED = /^\s*(?:#{1,6}\s*)?(\*\*|__)?\s*(Frage\s*)?(\d{1,2})\s*(\*\*|__)?\s*[.):]\s*(\S.*)$/i
// Nur Spiegelstriche und „a)“. „a.“ fehlt bewusst: „z. B. mit Beispielen“ wurde sonst zum Knopf
// „B. mit Beispielen“ (agy F23).
const BULLET = /^(\s*)(?:[-*•–]|[a-zA-Z]\))\s+(\S.*)$/
// „18. Dezember 2026 …“ ist ein Datum, keine Frage 18 (agy F23).
const MONTH = /^(?:jan|feb|mär|maer|mar|apr|mai|may|jun|jul|aug|sep|okt|oct|nov|dez|dec)[a-zäé]*\.?(?:\s|$)/i

interface NumberedLine { text: string; number: number; labelled: boolean }

function numberedLine(line: string): NumberedLine | null {
  const m = NUMBERED.exec(line)
  if (!m) return null
  const [, open, word, digits, closedBefore, rest] = m
  if (!word && MONTH.test(rest)) return null
  let text = rest
  if (open && !closedBefore) {
    // „**Frage 2:** Text“: schließende Marke entfernen. „**1. Ton?**“: Marke wieder vorn ansetzen.
    if (rest.startsWith(open)) text = rest.slice(open.length).trim()
    else if (rest.includes(open)) text = open + rest
  }
  return text ? { text, number: Number(digits), labelled: !!word } : null
}

// Zeichen, die man nicht sieht: Steuerzeichen, Zeichen ohne Breite, Richtungsmarken, Unicode-Tags.
// Sie kämen sonst ungesehen in Knopftext und Fragezitat und damit in die Nutzerantwort (agy F21).
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u2028-\u202F\u205F-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF9-\uFFFB]|[\u{E0000}-\u{E0FFF}]/gu

export function stripInvisible(text: string): string {
  return text.replace(/[\u2028\u2029\u202F\u205F]/g, ' ').replace(INVISIBLE, '')
}

/** Auszeichnung für Knopftext und zitierte Frage entfernen. */
export function plainPlanText(text: string): string {
  return stripInvisible(text).replace(/\*\*|__|`/g, '').replace(/(^|\s)[*_](?=\S)|(?<=\S)[*_](?=\s|[.,;:!?)]|$)/g, '$1').replace(/\s+/g, ' ').trim()
}

const indentWidth = (indent: string): number => indent.replace(/\t/g, '  ').length

export function parsePlanQuestions(input: string): PlanQuestions | null {
  const lines = stripInvisible(input.replace(/\r\n?/g, '\n')).split('\n')
  // Nummeriert heißt: es gibt eine Zeile „1. …“ oder „Frage n: …“.
  const numbered = lines.some(l => { const n = numberedLine(l); return !!n && (n.labelled || n.number === 1) })

  const before: string[] = []
  const questions: PlanQuestion[] = []
  let current: PlanQuestion | null = null
  let note: string[] = []
  // Nach einer Leerzeile gehört freier Text nicht mehr zum Fragetext.
  let closed = false
  const finish = () => { if (current) current.note = note.join('\n').trim(); note = [] }

  // Ohne Nummern: Spiegelstriche am Zeilenanfang sind die Fragen, eingerückte darunter die Antworten.
  const questionOf = (line: string): string | null => {
    if (numbered) {
      const n = numberedLine(line)
      // Eine nackte Nummer zählt nur in der Reihe (1, 2, 3 …) — sonst ist es eine Zahl im Text.
      return n && (n.labelled || n.number === questions.length + 1) ? n.text : null
    }
    const m = BULLET.exec(line)
    return m && indentWidth(m[1]) === 0 ? m[2] : null
  }
  const optionOf = (line: string): string | null => {
    const m = BULLET.exec(line)
    if (!m) return null
    if (!numbered && indentWidth(m[1]) < 2) return null
    return m[2]
  }

  for (const line of lines) {
    const q = questionOf(line)
    if (q !== null) {
      // Mehr Fragen, als die Oberfläche als Knöpfe zeigt: lieber der ganze Text als Antworten
      // an der falschen Frage (agy F22).
      if (questions.length >= MAX_PLAN_QUESTIONS) return null
      finish()
      current = { number: questions.length + 1, text: q.trim(), options: [], note: '' }
      questions.push(current)
      closed = false
      continue
    }
    if (!current) { before.push(line); continue }
    if (!line.trim()) { closed = true; if (note.length) note.push(line); continue }
    const o = optionOf(line)
    const option = o === null ? '' : plainPlanText(o)
    // Antworten nur direkt unter der Frage: nach freiem Text ist eine Liste eine Liste.
    if (option && option.length <= MAX_PLAN_OPTION_CHARS && current.options.length < MAX_PLAN_OPTIONS && !note.length) {
      if (!current.options.includes(option)) current.options.push(option)
      closed = true
      continue
    }
    if (!closed && !current.options.length) { current.text += `\n${line.trim()}`; continue }
    note.push(line)
  }
  finish()
  if (!questions.length) return null
  // Knöpfe nur unter einer Frage. Eine Liste mit Unterpunkten ohne Fragezeichen („Umfang: 6 Folien“
  // mit Aufzählung darunter) ist keine Rückfrage — dann bleibt der Text, wie er ist (agy F23).
  if (questions.some(q => q.options.length > 0 && !q.text.includes('?'))) return null
  if (!questions.some(q => q.text.includes('?'))) return null
  // Ohne Nummern ist die Zuordnung am unsichersten: dort muss jeder Punkt eine Frage sein.
  if (!numbered && questions.some(q => !q.text.includes('?'))) return null
  // Was nach der letzten Frage steht, gehört nicht mehr zu ihr.
  const last = questions[questions.length - 1]
  const after = last.note
  last.note = ''
  return { before: before.join('\n').trim(), questions, after }
}

export interface PlanReplyLabels {
  /** „Frage“ in der Sprache der Oberfläche. */
  question: string
}

const QUOTED_QUESTION_CHARS = 160

/**
 * Die Nutzerantwort für den Folgelauf: je angeklickter Antwort eine Zeile mit der zitierten Frage
 * (das Modell soll nicht an der Nummer raten müssen), danach der Freitext.
 */
export function composePlanReply(questions: PlanQuestion[], picks: Readonly<Record<number, string>>, extra: string, labels: PlanReplyLabels): string {
  const parts: string[] = []
  for (const q of questions) {
    const answer = picks[q.number]
    if (!answer || !q.options.includes(answer)) continue
    // Zitiert wird nur die erste Zeile der Frage — das, was fett über den Knöpfen steht.
    const plain = plainPlanText(q.text.split('\n')[0])
    const quoted = plain.length > QUOTED_QUESTION_CHARS ? `${plain.slice(0, QUOTED_QUESTION_CHARS - 1)}…` : plain
    parts.push(`${labels.question} ${q.number} („${quoted}“): ${answer}`)
  }
  const free = extra.trim()
  if (free) parts.push(free)
  return parts.join('\n\n')
}
