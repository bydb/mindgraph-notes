/**
 * Zeitbezug in Fragen an die Notizen („diese Woche“, „gestern“) — ohne Modell, pur, getestet.
 *
 * Anlass (04.12.2026, docs/codex-collab/notizen-chat-zeitbezug.md): Die Frage „womit habe ich
 * mich in dieser Woche befasst“ zog Wochenberichte aus dem Mai heran, weil die Suche nur nach
 * Ähnlichkeit ging und das Modell kein heutiges Datum kannte.
 *
 * Bewusst eng (agy F04, F18): erkannt werden nur Rückblick-Wendungen relativ zu heute. Monatsnamen,
 * Jahre, Kalenderwochen und ausgeschriebene Daten lösen KEINEN Filter aus — dort ist „worum geht
 * es“ zu oft etwas anderes als „wann geschrieben“. Ein falsch gesetzter Filter blendet richtige
 * Notizen aus; im Zweifel gibt es deshalb keinen.
 */

import { lexicalQueryTokens } from './lexical'

export interface TimeScope {
  /** Ortszeit-Millis, inklusiv. */
  from: number
  /** Ortszeit-Millis, inklusiv (Tagesende ,999). */
  to: number
  /** Klartext für Prompt und Anzeige, z. B. „30.11.–05.12.2026“. */
  label: string
  /** Die erkannte Wendung, wie sie in der Frage steht. */
  matched: string
  /** Position der Wendung in der Frage (Ende exklusiv). */
  start: number
  end: number
}

type Kind =
  | { kind: 'day'; offset: number }
  | { kind: 'this-week' }
  | { kind: 'last-week' }
  | { kind: 'last-days'; days: number }
  | { kind: 'since-weekday'; weekday: number }

const B = '(?<![\\p{L}\\d])'
const E = '(?![\\p{L}\\d])'

const NUMBER_WORDS: Record<string, number> = {
  zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, vierzehn: 14,
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fourteen: 14
}
const NUMBER = `(\\d{1,3}|${Object.keys(NUMBER_WORDS).join('|')})`

// 0 = Sonntag wie `Date.getDay()`.
const WEEKDAYS: Record<string, number> = {
  sonntag: 0, montag: 1, dienstag: 2, mittwoch: 3, donnerstag: 4, freitag: 5, samstag: 6, sonnabend: 6,
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6
}
const WEEKDAY = `(${Object.keys(WEEKDAYS).join('|')})`

interface Pattern { re: RegExp; make: (m: RegExpExecArray) => Kind | null }

function countOf(raw: string): number {
  const n = /^\d+$/.test(raw) ? Number(raw) : NUMBER_WORDS[raw.toLowerCase()]
  return Number.isFinite(n) ? n : NaN
}

function lastDays(raw: string, perUnit: number): Kind | null {
  const n = countOf(raw)
  if (!Number.isFinite(n) || n < 1) return null
  const days = n * perUnit
  return days <= 365 ? { kind: 'last-days', days } : null
}

// Präpositionen gehören zur Wendung (agy F18), damit sie nicht als Suchwort übrig bleiben.
const PATTERNS: Pattern[] = [
  { re: new RegExp(`${B}vorgestern${E}`, 'giu'), make: () => ({ kind: 'day', offset: -2 }) },
  { re: new RegExp(`${B}gestern${E}`, 'giu'), make: () => ({ kind: 'day', offset: -1 }) },
  { re: new RegExp(`${B}heute${E}`, 'giu'), make: () => ({ kind: 'day', offset: 0 }) },
  { re: new RegExp(`${B}(?:(?:in|während)\\s+)?diese[rn]?\\s+woche${E}`, 'giu'), make: () => ({ kind: 'this-week' }) },
  { re: new RegExp(`${B}(?:(?:in|während)\\s+der\\s+)?(?:letzte[nr]?|vorige[nr]?|vergangene[nr]?)\\s+woche${E}`, 'giu'), make: () => ({ kind: 'last-week' }) },
  { re: new RegExp(`${B}(?:(?:in|während)\\s+)?(?:den|der)\\s+(?:letzten|vergangenen)\\s+${NUMBER}\\s+tage[n]?${E}`, 'giu'), make: (m) => lastDays(m[1], 1) },
  { re: new RegExp(`${B}(?:(?:in|während)\\s+)?(?:den|der)\\s+(?:letzten|vergangenen)\\s+${NUMBER}\\s+wochen${E}`, 'giu'), make: (m) => lastDays(m[1], 7) },
  { re: new RegExp(`${B}seit\\s+${WEEKDAY}${E}`, 'giu'), make: (m) => ({ kind: 'since-weekday', weekday: WEEKDAYS[m[1].toLowerCase()] }) },

  { re: new RegExp(`${B}the\\s+day\\s+before\\s+yesterday${E}`, 'giu'), make: () => ({ kind: 'day', offset: -2 }) },
  { re: new RegExp(`${B}yesterday${E}`, 'giu'), make: () => ({ kind: 'day', offset: -1 }) },
  { re: new RegExp(`${B}today${E}`, 'giu'), make: () => ({ kind: 'day', offset: 0 }) },
  { re: new RegExp(`${B}(?:during\\s+)?this\\s+week${E}`, 'giu'), make: () => ({ kind: 'this-week' }) },
  { re: new RegExp(`${B}(?:during\\s+)?last\\s+week${E}`, 'giu'), make: () => ({ kind: 'last-week' }) },
  { re: new RegExp(`${B}(?:(?:in|over|during)\\s+)?the\\s+(?:last|past)\\s+${NUMBER}\\s+days${E}`, 'giu'), make: (m) => lastDays(m[1], 1) },
  { re: new RegExp(`${B}(?:(?:in|over|during)\\s+)?the\\s+(?:last|past)\\s+${NUMBER}\\s+weeks${E}`, 'giu'), make: (m) => lastDays(m[1], 7) },
  { re: new RegExp(`${B}since\\s+${WEEKDAY}${E}`, 'giu'), make: (m) => ({ kind: 'since-weekday', weekday: WEEKDAYS[m[1].toLowerCase()] }) }
]

// „bis heute“ meint den ganzen Bestand, „Stand heute“ und „ab heute“ keinen Rückblick (agy F18).
// „seit gestern“, „vor dieser Woche“, „nach gestern“ meinen einen ANDEREN Zeitraum als die
// Wendung allein — ohne Sperre lief genau der umgekehrte Filter (agy F27). „seit <Wochentag>“ hat
// ein eigenes Muster und ist nicht betroffen.
// Zwischen Präposition und Wendung darf ein Artikel stehen („seit der letzten Woche“, „bis zur
// letzten Woche“, „since the last week“ — agy F32).
const NEGATIVE_BEFORE = /(?:^|[^\p{L}\d])(?:bis|ab|seit|vor|nach|until|up\s+to|as\s+of|since|before|after)\s+(?:(?:der|dem|den|zur|zum|zu|the)\s+)?$/iu
// „Stand heute“ — nur vor „heute“, denn „was stand gestern an“ ist ein Rückblick. Der Preis:
// „Was stand heute an?“ bekommt keinen Filter und läuft wie bisher.
const STAND_BEFORE = /(?:^|[^\p{L}\d])stand\s+$/iu
// Die Wendung ist ein Abschnittstitel, kein Zeitraum („im Abschnitt Diese Woche“).
const TITLE_BEFORE = /(?:^|[^\p{L}\d])(?:abschnitt|überschrift|titel|kapitel|section|heading|title|chapter)\s+$/iu
// Überschrift der Brain-Tagesnotiz.
const TITLE_AFTER = /^\s+im\s+fokus(?![\p{L}\d])/iu
// Paarige Anführungszeichen, auch einfache. Das gerade `'` nur an Wortgrenzen, damit ein
// Apostroph („today's“) kein Zitat öffnet (agy F28).
const QUOTED = [
  /[„“"«»][^„“”"«»]*[“”"»«]/gu,
  // Ein Apostroph mitten im Wort („team’s“, „today's“) schließt das Zitat nicht (agy F33).
  /[‚‘](?:[^‚‘’]|(?<=[\p{L}\d])’(?=[\p{L}\d]))*[‘’](?![\p{L}\d])/gu,
  /(?<![\p{L}\d])'(?:[^']|(?<=[\p{L}\d])'(?=[\p{L}\d]))*'(?![\p{L}\d])/gu
]

interface Found { start: number; end: number; kind: Kind }

function findAll(question: string): Found[] {
  const found: Found[] = []
  for (const p of PATTERNS) {
    p.re.lastIndex = 0
    for (let m = p.re.exec(question); m; m = p.re.exec(question)) {
      const start = m.index
      const end = start + m[0].length
      // Die längere Wendung gewinnt („vorgestern“ vor „gestern“, „the day before yesterday“).
      if (found.some((f) => start < f.end && end > f.start)) continue
      const kind = p.make(m)
      // Eine erkannte Form mit unbrauchbarem Wert (z. B. 0 Tage) zählt als mehrdeutig.
      found.push({ start, end, kind: kind ?? { kind: 'day', offset: Number.NaN } })
    }
  }
  return found
}

// Beginnt wie eine Frage oder Aufforderung, oder enthält ein Fragezeichen.
const WHOLE_QUESTION = /^(?:was|welche[rsnm]?|wer|wen|wem|wie|wo|wann|warum|wieso|womit|woran|worüber|wozu|gib|gebe|zeig|zeige|fasse|liste|nenne|such|suche|what|which|who|whom|how|where|when|why|give|show|summari[sz]e|list|tell|find)(?![\p{L}\d])|\?/iu

function inQuotes(question: string, start: number, end: number): boolean {
  // Steht die GANZE Frage in Anführungszeichen (aus einem Beispiel kopiert, real 10.12.2026), ist
  // das kein Zitat innerhalb der Frage — sonst liefe sie still ohne Zeitraum.
  // Nur, wenn darin erkennbar eine Frage oder Aufforderung steht: „Diese Woche“ oder "Yesterday"
  // allein bleiben gesuchte Titel (agy F39). Ein Satzzeichen hinter dem schließenden Zeichen zählt
  // nicht zur Frage ("Was war gestern los"?).
  const lead = question.length - question.trimStart().length
  const trimmed = question.trim()
  const body = trimmed.replace(/[?!.\s]+$/u, '')
  // Ein Fragezeichen direkt hinter dem schließenden Zeichen macht den Inhalt zur Frage (agy F44).
  const askedAfter = /\?[?!.\s]*$/u.test(trimmed.slice(body.length))
  for (const re of QUOTED) {
    re.lastIndex = 0
    for (let m = re.exec(question); m; m = re.exec(question)) {
      if (m.index === lead && m[0].length === body.length && (askedAfter || WHOLE_QUESTION.test(m[0].slice(1, -1).trim()))) continue
      if (start >= m.index && end <= m.index + m[0].length) return true
    }
  }
  return false
}

/** Die Wendung ist ein Abschnittstitel oder ein Zitat, keine Zeitangabe der Frage. */
function isMention(question: string, f: Found): boolean {
  return inQuotes(question, f.start, f.end) || TITLE_BEFORE.test(question.slice(0, f.start)) || TITLE_AFTER.test(question.slice(f.end))
}

const startOfDay = (y: number, m: number, d: number): number => new Date(y, m, d).getTime()
// Tagesende über Kalender-Arithmetik, nie über feste Millisekunden (Sommerzeit, agy F08).
const endOfDay = (y: number, m: number, d: number): number => new Date(y, m, d + 1).getTime() - 1

function rangeFor(kind: Kind, now: Date): { from: number; to: number } | null {
  const y = now.getFullYear()
  const m = now.getMonth()
  const d = now.getDate()
  // Ein Rückblick endet heute (Tagesende): eine Notiz mit Termindatum am kommenden Samstag gehört
  // nicht zu „diese Woche“, eine von heute Nachmittag schon (agy F18).
  const today = endOfDay(y, m, d)
  const mondayOffset = (now.getDay() + 6) % 7
  switch (kind.kind) {
    case 'day':
      if (!Number.isFinite(kind.offset)) return null
      return { from: startOfDay(y, m, d + kind.offset), to: endOfDay(y, m, d + kind.offset) }
    case 'this-week':
      return { from: startOfDay(y, m, d - mondayOffset), to: today }
    case 'last-week':
      return { from: startOfDay(y, m, d - mondayOffset - 7), to: endOfDay(y, m, d - mondayOffset - 1) }
    case 'last-days':
      // Heute zählt mit: „die letzten 7 Tage“ sind heute und die sechs Tage davor.
      return { from: startOfDay(y, m, d - (kind.days - 1)), to: today }
    case 'since-weekday': {
      // Am selben Wochentag heißt „seit Montag“: seit heute.
      const back = (now.getDay() - kind.weekday + 7) % 7
      return { from: startOfDay(y, m, d - back), to: today }
    }
  }
}

const pad = (n: number): string => String(n).padStart(2, '0')
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Ein Tag in der Sprache der Oberfläche: „05.12.2026“ / „5 Dec 2026“. */
export function formatScopeDay(ms: number, language: 'de' | 'en'): string {
  const d = new Date(ms)
  return language === 'de'
    ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`
    : `${d.getDate()} ${EN_MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

/** Zeitraum als Klartext: „30.11.–05.12.2026“ / „30 Nov – 5 Dec 2026“; ein Tag ohne Strich. */
export function formatScopeLabel(from: number, to: number, language: 'de' | 'en'): string {
  const a = new Date(from)
  const b = new Date(to)
  const sameDay = a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  if (sameDay) return formatScopeDay(to, language)
  const sameYear = a.getFullYear() === b.getFullYear()
  if (language === 'de') {
    const left = `${pad(a.getDate())}.${pad(a.getMonth() + 1)}.${sameYear ? '' : a.getFullYear()}`
    return `${left}–${formatScopeDay(to, 'de')}`
  }
  const left = `${a.getDate()} ${EN_MONTHS[a.getMonth()]}${sameYear ? '' : ` ${a.getFullYear()}`}`
  return `${left} – ${formatScopeDay(to, 'en')}`
}

/** Heutiges Datum mit Wochentag für den Prompt: „Samstag, 05.12.2026“ / „Saturday, 5 Dec 2026“. */
export function formatToday(now: number, language: 'de' | 'en'): string {
  const weekday = new Intl.DateTimeFormat(language === 'de' ? 'de-DE' : 'en-GB', { weekday: 'long' }).format(new Date(now))
  return `${weekday}, ${formatScopeDay(now, language)}`
}

/**
 * Der Zeitraum, den eine Frage meint — oder `null`, wenn keiner eindeutig erkennbar ist.
 * `null` heißt: die Frage läuft wie ohne diese Funktion.
 */
export function resolveTimeScope(question: string, now: Date, language: 'de' | 'en'): TimeScope | null {
  // Erst Zitate und Abschnittstitel aussortieren, dann zählen: „Was habe ich diese Woche im
  // Abschnitt ‚Diese Woche‘ geändert?“ hat genau EINE Zeitangabe (agy F28).
  const found = findAll(question).filter((f) => !isMention(question, f))
  // Zwei Zeitangaben in einer Frage sind mehrdeutig.
  if (found.length !== 1) return null
  const { start, end, kind } = found[0]
  const before = question.slice(0, start)
  if (NEGATIVE_BEFORE.test(before)) return null
  if (kind.kind === 'day' && kind.offset === 0 && STAND_BEFORE.test(before)) return null
  const range = rangeFor(kind, now)
  if (!range) return null
  return { ...range, label: formatScopeLabel(range.from, range.to, language), matched: question.slice(start, end), start, end }
}

/**
 * Wörter, die kein Thema sind: Fragen wie „Welche Notizen habe ich diese Woche geändert?“ tragen
 * nach Abzug der Zeitwendung nur noch solche — die Bedeutungssuche hätte nichts, wonach sie
 * suchen könnte, und meldete fälschlich „nichts gefunden“ (agy F17).
 */
const TOPIC_FREE = new Set([
  'notiz', 'notizen', 'datei', 'dateien', 'geändert', 'bearbeitet', 'erstellt', 'geschrieben', 'angelegt', 'gemacht',
  'passiert', 'neu', 'neue', 'neuen', 'getan', 'gearbeitet', 'beschäftigt', 'befasst', 'auseinandergesetzt',
  'womit', 'woran', 'worüber', 'wozu', 'stand', 'anstand', 'los', 'gab', 'lag', 'geschehen', 'erledigt', 'geschafft',
  'notes', 'note', 'files', 'file', 'changed', 'edited', 'created', 'written', 'done', 'happened', 'new', 'worked',
  'change', 'edit', 'create', 'write', 'work', 'happen', 'make', 'made', 'update', 'updated', 'modify', 'modified', 'wrote',
  'did', 'do', 'does', 'have', 'has', 'had', 'was', 'were', 'been', 'which', 'with', 'about', 'on', 'my', 'me', 'i',
  // Überblicksfragen (10.12.2026): „Was ist gestern alles vorgefallen, durchsuche alle relevanten
  // Dokumente und gib mir eine Zusammenfassung“ trug fünf solcher Wörter, galt deshalb als Frage
  // mit Thema und endete mit „nichts Passendes gefunden“ (bester Treffer 0,456).
  'vorgefallen', 'vorgefallene', 'vorkommnisse', 'ereignis', 'ereignisse', 'geschah', 'passierte', 'war', 'waren', 'gewesen', 'alle', 'alles',
  'durchsuche', 'durchsuchen', 'durchsuch', 'dokument', 'dokumente', 'dokumenten', 'unterlagen', 'überblick',
  'übersicht', 'zusammenfassung', 'wichtig', 'wichtige', 'wichtiges', 'wichtigen', 'wichtigste', 'wichtigsten',
  'everything', 'all', 'summary', 'overview', 'document', 'documents', 'search', 'important', 'from', 'that'
])
// „relevant“ in jeder Beugung, auch im häufigen Tippfehler „relavant“.
const TOPIC_FREE_STEM = /^rel[ae]vant/

export interface PreparedQuestion {
  scope: TimeScope | null
  /** Text für Einbettung und Wortabgleich; das Modell bekommt immer die unveränderte Frage. */
  searchText: string
  /** Zeitraum erkannt, aber kein Thema übrig: keine Suche, kein Modell. */
  needsTopic: boolean
}

/** Die Frage ohne die erkannte Zeitwendung, Leerraum zusammengezogen. */
export function stripTimePhrase(question: string, scope: Pick<TimeScope, 'start' | 'end'>): string {
  return `${question.slice(0, scope.start)} ${question.slice(scope.end)}`.replace(/\s+/g, ' ').replace(/ ([?!.,;:])/g, '$1').trim()
}

/** Zahl der Inhaltswörter, die ein Thema tragen können. */
const FILLER_ACRONYMS = new Set(['OK', 'HI', 'PS', 'NO', 'JA', 'SO', 'UND', 'NB'])

export function topicWordCount(text: string): number {
  const words = lexicalQueryTokens(text).filter((w) => !TOPIC_FREE.has(w) && !TOPIC_FREE_STEM.test(w)).length
  // Der Wortabgleich verwirft Wörter unter drei Zeichen und schreibt klein. Zwei Dinge gingen so
  // als Thema verloren (agy F39): Kürzel in Großbuchstaben („KI“, „IT“, „EU“) und das Hauptwort
  // „Waren“, das kleingeschrieben ein Hilfsverb ist.
  // Gesprächskürzel sind kein Thema (agy F44).
  const acronyms = (text.match(/(?<![\p{L}\d])\p{Lu}{2}(?![\p{L}\d])/gu) ?? []).filter((a) => !FILLER_ACRONYMS.has(a)).length
  const goods = /(?<=[\p{L}\d,;:]\s+)Waren(?![\p{L}\d])/u.test(text) ? 1 : 0
  return words + acronyms + goods
}

// Wörter, mit denen jemand ausdrücklich ALLES eines Zeitraums verlangt. Nur dann bleibt eine
// Frage ohne Thema eine Überblicksfrage; ein knappes „Und diese Woche?“ ist eine Folgefrage.
const OVERVIEW_WORDS = new Set([
  'alles', 'alle', 'zusammenfassen', 'fasse', 'summarize', 'summarise', 'vorgefallen', 'passiert', 'geschehen', 'los', 'zusammenfassung', 'überblick', 'übersicht', 'ereignisse', 'vorkommnisse',
  'everything', 'all', 'happened', 'summary', 'overview'
])

/** Verlangt die Frage ausdrücklich einen Überblick? Dann wird sie nicht als Folgefrage umgeschrieben (agy F36). */
export function asksForOverview(text: string): boolean {
  // Ohne den Auftragswort-Filter: der wirft gerade „alles“ und „Zusammenfassung“ weg (agy F43).
  return lexicalQueryTokens(text, { dropRequestWords: false, compoundHeads: false }).some((w) => OVERVIEW_WORDS.has(w))
}

export function prepareVaultQuestion(question: string, now: Date, language: 'de' | 'en'): PreparedQuestion {
  const scope = resolveTimeScope(question, now, language)
  if (!scope) return { scope: null, searchText: question, needsTopic: false }
  // Die Zeitwendung zöge sonst weiter Abschnitte nach oben, die „Diese Woche“ heißen.
  const rest = stripTimePhrase(question, scope)
  if (topicWordCount(rest) < 1) return { scope, searchText: rest, needsTopic: true }
  return { scope, searchText: rest, needsTopic: false }
}

// ─── Verträge für Anzeige und Speicherung ─────────────────────────────────────

/** Zeitraum einer Antwort, wie ihn Anzeige und gespeicherter Verlauf tragen. */
export interface VaultTimeScopeInfo {
  from: number
  to: number
  label: string
  /**
   * Stand des Tagesprotokolls auf diesem Rechner. Nicht 'ok' heißt: Bearbeitungen sind hier nicht
   * erfasst, es zählte nur das eigene Datum der Notizen.
   */
  dayLog: 'ok' | 'missing' | 'broken'
  /** Gesetzt, wenn das Protokoll erst NACH Beginn des Zeitraums anfängt. */
  loggedSince?: number
  /** Im Zeitraum konnte zeitweise nicht protokolliert werden. */
  gaps?: boolean
}

/** Warum eine Quelle im Zeitraum liegt: eigenes Notizdatum oder Bearbeitung laut Tagesprotokoll. */
export type VaultScopeReason = 'note-date' | 'edited'

const CHANGE_WORDS = /(?<![\p{L}\d])(?:geändert|verändert|bearbeitet|angepasst|changed|edited|modified)(?![\p{L}\d])/iu

/** Fragt die Frage nach Änderungen? Dann sagt die App dazu, dass Quellen nur den heutigen Stand zeigen. */
export function asksForChanges(question: string): boolean {
  return CHANGE_WORDS.test(question)
}
