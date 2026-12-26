// Prüft, ob eine vom Modell genannte Frist oder Uhrzeit im Mailtext wirklich einen Anhalt hat.
//
// Ausgeschriebene Daten müssen passen (samt Jahr, wenn eines dasteht). Relative Angaben werden ab dem
// Versandtag NACHGERECHNET: Die erste Fassung suchte nur nach Wörtern wie „morgen“ oder „Freitag“, und
// schon „Guten Morgen“ stützte damit jedes geratene Datum (Codex R03, agy R02, 26.12.2026).

const MONTHS = [
  'jan(?:uar|uary)?|jänner', 'feb(?:ruar|ruary)?', 'märz|maerz|mär|mar(?:ch)?', 'apr(?:il)?', 'mai|may',
  'jun[ie]?', 'jul[iy]?', 'aug(?:ust)?', 'sept?(?:ember)?', 'okt(?:ober)?|oct(?:ober)?', 'nov(?:ember)?', 'dez(?:ember)?|dec(?:ember)?'
]
const ANY_MONTH = MONTHS.join('|')
const WEEKDAYS = ['sonntag|sunday', 'montag|monday', 'dienstag|tuesday', 'mittwoch|wednesday', 'donnerstag|thursday', 'freitag|friday', 'samstag|sonnabend|saturday']
const NUMBER_WORDS: [string, number][] = [
  ['eine[mnrs]?|ein|one|an?', 1], ['zwei|two', 2], ['drei|three', 3], ['vier|four', 4], ['fünf|five', 5], ['sechs|six', 6],
  ['sieben|seven', 7], ['acht|eight', 8], ['neun|nine', 9], ['zehn|ten', 10], ['elf|eleven', 11], ['zwölf|twelve', 12], ['vierzehn|fourteen', 14]
]
const COUNT = `\\d{1,3}|${NUMBER_WORDS.map(([w]) => w).join('|')}`

const B = '(?<![\\p{L}\\d])'   // Wortanfang, auch bei Umlauten
const E = '(?![\\p{L}\\d])'    // Wortende
const has = (text: string, pattern: string): boolean => new RegExp(pattern, 'iu').test(text)

/** „Guten Morgen“, „Schönes Wochenende“, „frohe Weihnachten“ sind Grüße, keine Fristen. */
const GREETING = new RegExp(
  `${B}(?:schön|gut|erholsam|angenehm|toll|sonnig|entspannt|froh|fröhlich|besinnlich|nice|great|good|lovely|happy|merry)\\p{L}*\\s+` +
  '(?:(?:und|erholsame\\p{L}*|neue\\p{L}*|start|ins?|die|das|den|rest)\\s+){0,3}' +
  `(?:morgen|wochenende|woche|weekend|week|weihnachten|weihnachtsfest|ostern|osterfest|pfingsten|silvester|neujahr|jahr|${WEEKDAYS.join('|')})${E}` +
  '|^[ \\t]*morgen(?:\\s+(?:zusammen|allerseits|\\p{Lu}\\p{L}+))?\\s*[,!]', 'gimu')

const DAY_MS = 86_400_000
const dayNumber = (y: number, m: number, d: number): number => Math.round(Date.UTC(y, m, d) / DAY_MS)

function isoWeek(day: number): number {
  const thursday = day - ((new Date(day * DAY_MS).getUTCDay() + 6) % 7) + 3
  const year = new Date(thursday * DAY_MS).getUTCFullYear()
  return Math.floor((thursday - dayNumber(year, 0, 1)) / 7) + 1
}

/** Steht das Datum ausgeschrieben da? Ein genanntes Jahr muss passen. */
function isWritten(y: number, mo: number, d: number, text: string): boolean {
  const month = MONTHS[mo - 1]
  // Vierstellig auch mit Abstand, zweistellig nur direkt angehängt („13.03.26“, nicht „13.03. 14 Uhr“).
  const year = '(?:\\.?,?\\s*(?<long>(?:19|20)\\d{2})(?!\\d)|[./-](?<short>\\d{2})(?![\\d:]))?'
  const patterns = [
    `(?<!\\d)0?${d}\\.\\s?0?${mo}(?!\\d)${year}`,                                    // 13.03. · 13.3.2026
    `(?<!\\d)0?${d}[/-]0?${mo}(?!\\d)${year}`, `(?<!\\d)0?${mo}/0?${d}(?!\\d)${year}`, // 13/03 · 03/13
    `(?<!\\d)0?${d}(?:\\.|st|nd|rd|th)?\\s*(?:of\\s+)?(?:${month})(?!\\p{L})${year}`,  // 13. März · 13th March
    `${B}(?:${month})\\.?\\s+0?${d}(?:st|nd|rd|th)?(?!\\d)${year}`,                  // March 13
    // „12. bis 14. März“, „12.-14.03.“, „12-14.03.“: der erste Tag steht ohne Monat da
    `(?<!\\d)0?${d}(?:\\.\\s*(?:-|–|bis|und|/|,)|\\s*(?:-|–|bis))\\s*(?:\\d{1,2}\\.\\s*(?:-|–|bis|und|/|,)\\s*)*\\d{1,2}\\.\\s*(?:0?${mo}(?!\\d)|(?:${month})(?!\\p{L}))${year}`
  ]
  for (const p of patterns) {
    for (const m of text.matchAll(new RegExp(p, 'giu'))) {
      const found = m.groups?.long ? Number(m.groups.long) : m.groups?.short ? 2000 + Number(m.groups.short) : y
      if (found === y) return true
    }
  }
  return false
}

/** Ergibt eine relative Angabe, ab dem Versandtag gerechnet, genau dieses Datum? */
function isComputed(y: number, mo: number, d: number, original: string, sent: Date): boolean {
  const text = original.replace(GREETING, ' ')
  const target = dayNumber(y, mo - 1, d)
  const base = dayNumber(sent.getFullYear(), sent.getMonth(), sent.getDate())
  const diff = target - base
  if (diff < 0) return false
  const weekday = new Date(target * DAY_MS).getUTCDay()
  const monday = base - ((new Date(base * DAY_MS).getUTCDay() + 6) % 7)
  const week = Math.floor((target - monday) / 7)
  const months = (y - sent.getFullYear()) * 12 + (mo - 1 - sent.getMonth())
  const lastDay = new Date(Date.UTC(y, mo, 0)).getUTCDate()
  const monthEnd = d >= lastDay - 2

  if (diff === 0 && has(text, `${B}(?:heute|heutige\\p{L}*|today|tonight)${E}`)) return true
  if (diff === 1 && has(text, `(?<!(?:am|heute|jeden|diesen)\\s)${B}(?:morgen|morgige\\p{L}*|tomorrow)${E}`)) return true
  if (diff === 2 && has(text, `${B}(?:übermorgen|day after tomorrow)${E}`)) return true

  if (diff <= 14 && has(text, `(?<!(?:letzte|vergangene|vorige|last)\\p{L}*\\s)${B}(?:${WEEKDAYS[weekday]})(?:s|(?:früh|vormittag|mittag|nachmittag|abend|morgen)s?)?${E}`)) return true
  if (week <= 1 && [5, 6, 0].includes(weekday) && has(text, `${B}(?:wochenende|weekend)${E}`)) return true

  // Nur ein Tag ohne Monat: „bis zum 13.“ meint den nächsten Dreizehnten.
  if (diff <= 31 && has(text, `${B}(?:am|bis|zum|vom|ab|dem|den|by the|on the|until the)\\s+0?${d}(?:\\.(?!\\s?\\d)|st|nd|rd|th)(?!\\s*(?:of\\s+)?(?:${ANY_MONTH})(?!\\p{L}))(?!\\s*(?:-|–|bis|und)\\s*\\d)`)) return true

  // Wochen
  const next = '(?:nächste|kommende|folgende|next|coming)\\p{L}*'
  const inWeek = (offset: number): boolean => week === offset
  if (inWeek(1) && has(text, `${B}${next}\\s+(?:woche|week)${E}`)) return true
  if (inWeek(2) && has(text, `${B}(?:übernächste\\p{L}*\\s+woche|week after next)${E}`)) return true
  if (inWeek(0) && has(text, `${B}(?:diese[rn]?|laufende\\p{L}*|this|(?:anfang|mitte|ende)\\s+der|end of the)\\s+(?:woche|week)${E}`)) return true
  for (const m of text.matchAll(new RegExp(`${B}(?:kw|kalenderwoche)\\s*(\\d{1,2})(?!\\d)`, 'giu'))) {
    if (diff <= 366 && Number(m[1]) === isoWeek(target)) return true
  }

  // Monate, Quartal, Jahr
  if (months <= 11 && has(text, `${B}(?:anfang|early)\\s+(?:${MONTHS[mo - 1]})(?!\\p{L})`) && d <= 10) return true
  if (months <= 11 && has(text, `${B}(?:mitte|mid)[\\s-]+(?:${MONTHS[mo - 1]})(?!\\p{L})`) && d >= 10 && d <= 20) return true
  if (months <= 11 && has(text, `${B}(?:ende|end of|late)\\s+(?:${MONTHS[mo - 1]})(?!\\p{L})`) && d >= 20) return true
  if (months <= 11 && has(text, `${B}(?:bis|im|by|in|until)\\s+(?:${MONTHS[mo - 1]})(?!\\p{L}|\\s*\\d{1,2}(?!\\d))`) && (d === 1 || monthEnd)) return true
  if (months === 0 && monthEnd && has(text, `${B}(?:monatsende|ende\\s+(?:des|diese[sn])\\s+monats|end of (?:the|this) month|diesen monat|this month)${E}`)) return true
  if (months === 1 && (d === 1 || monthEnd) && has(text, `${B}${next}\\s+(?:monats?|month)${E}`)) return true
  if (months <= 2 && monthEnd && mo % 3 === 0 && has(text, `${B}(?:quartalsende|ende\\s+(?:des|diese[sn])\\s+quartals|end of (?:the|this) quarter)${E}`)) return true
  if (months <= 11) {
    if (mo === 12 && d >= 28 && has(text, `${B}(?:jahresende|jahreswechsel|silvester|ende\\s+(?:des|diese[sn])\\s+jahres|end of (?:the|this) year|year end)${E}`)) return true
    if (mo === 1 && d === 1 && has(text, `${B}(?:neujahr|jahreswechsel|new year)${E}`)) return true
    if (mo === 12 && d >= 23 && d <= 26 && has(text, `${B}(?:weihnachten|christmas)${E}`)) return true
    if (((mo === 3 && d >= 20) || mo === 4) && has(text, `${B}(?:ostern|easter)${E}`)) return true
    if (((mo === 5 && d >= 8) || (mo === 6 && d <= 14)) && has(text, `${B}pfingsten${E}`)) return true
  }

  // Dauern: „in 48 Stunden“, „innerhalb von 10 Kalendertagen“, „zahlbar 14 Tage nach Erhalt“
  const span = new RegExp(`(?<!(?:vor|seit|since|last)\\s)${B}(${COUNT})\\s+(kalender|werk|arbeits|bank|business\\s+|working\\s+)?(stunde|tag|woche|monat|hour|day|week|month)\\p{L}*`, 'giu')
  for (const m of text.matchAll(span)) {
    const n = /^\d/.test(m[1]) ? Number(m[1]) : NUMBER_WORDS.find(([w]) => new RegExp(`^(?:${w})$`, 'iu').test(m[1]))?.[1] ?? 0
    const unit = m[3].toLowerCase()
    if (unit === 'stunde' || unit === 'hour') {
      const end = new Date(sent.getTime() + n * 3_600_000)
      if (n >= 12 && dayNumber(end.getFullYear(), end.getMonth(), end.getDate()) === target) return true
    } else if (unit === 'tag' || unit === 'day') {
      const working = !!m[2] && !/^kalender/i.test(m[2])
      if (working ? diff >= n && diff <= n + 2 * Math.ceil(n / 5) + 2 : Math.abs(diff - n) <= 1 && diff > 0) return true
    } else if (unit === 'woche' || unit === 'week') {
      if (Math.abs(diff - 7 * n) <= 3) return true
    } else if (months === n && Math.abs(d - sent.getDate()) <= 3 || (months === n && monthEnd && sent.getDate() > lastDay)) return true
  }
  return false
}

/**
 * Gibt der Mailtext einen Anhalt für dieses Datum her? Kein Beweis, dass die Frist zur Aufgabe
 * gehört, aber ein Datum ohne jeden Anhalt ist geraten.
 */
export function isDateSupported(isoDate: string, text: string, sentAt: string): boolean {
  const [y, mo, d] = isoDate.split('-').map(Number)
  if (text.includes(isoDate) || isWritten(y, mo, d, text)) return true
  const sent = new Date(sentAt)
  return !!sentAt && !isNaN(sent.getTime()) && isComputed(y, mo, d, text, sent)
}

const HOUR_WORDS = ['zwölf', 'eins?', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf']

// Kalenderdaten vor der Uhrzeitsuche entfernen: „13.03.2027“ ist nicht 13:03 Uhr.
const CALENDAR_DATE = /(?<!\d)(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4}|(?:0?[1-9]|[12]\d|3[01])\.\s?(?:0?[1-9]|1[0-2])\.(?:\s?(?:19|20)\d{2}|\d{2}(?![\d:]))?)(?!\d)/g

/** Steht die Uhrzeit im Text? Stunde und Minute müssen zusammen passen. */
export function isTimeSupported(time: string, original: string): boolean {
  const text = original.replace(CALENDAR_DATE, ' ')
  const [h, m] = time.split(':').map(Number)
  const mm = String(m).padStart(2, '0')
  const x = h === 0 ? '(?:0{1,2}|24)' : `0?${h}`
  const pm = '\\s*(?:p\\.?\\s?m(?!\\p{L})|uhr\\s+(?:mittags?|nachmittags?|abends?)|(?:nachmittags?|abends?))'
  const clock = "\\s*(?:uhr|h(?!\\p{L})|o'clock)"
  const to = '\\s*(?:-|–|bis|to|und)\\s*'
  const end = '\\d{1,2}(?:[:.]\\d{2})?'

  if (has(text, `(?<![\\d.:])${x}:${mm}(?![\\d:])(?!${h < 12 ? '\\s*p\\.?\\s?m(?!\\p{L})' : '\\s*$^'})`)) return true
  if (has(text, `(?<![\\d.:])${x}\\.${mm}(?!\\d)(?:${clock}|${to}${end}${clock})|${B}(?:um|von|gegen|at)\\s+${x}\\.${mm}(?!\\d)`)) return true
  if (has(text, `(?<![\\d.:])${x}(?:\\s*uhr\\s*|h)${mm}(?!\\d)`)) return true
  if (h > 12 && has(text, `(?<![\\d.:])0?${h - 12}${m === 0 ? '(?:[:.]00)?' : `[:.]${mm}`}(?:${to}${end})?${pm}`)) return true

  if (m === 0) {
    const am = h <= 12 ? `|\\s*${h === 12 ? 'p' : 'a'}\\.?\\s?m(?!\\p{L})` : ''
    // Folgt „9 Uhr abends“, ist 21 Uhr gemeint.
    const notPm = h < 12 ? '(?!\\s+(?:nachmittags?|abends?))' : ''
    if (has(text, `(?<![\\d.:])${x}(?:${clock}${notPm}${am}|${to}${end}${clock})`)) return true
    // „um 9“ ohne „Uhr“ nur, wenn danach nichts Gezähltes steht („um 9 Prozent“).
    if (has(text, `${B}(?:um|gegen|at)\\s+${x}(?=\\s*(?:$|[,;!?)]|\\.(?!\\d))|\\s+(?:im|in|bei|am|an|und|oder|bis|mit|vor|zum|zur|on|with)${E})`)) return true
    // „um 3 Uhr“ am Nachmittag ist üblich, „9 Uhr“ für 21 Uhr nicht.
    if (h >= 13 && h <= 18 && has(text, `(?<![\\d.:])${h - 12}${clock}`)) return true
    if (h === 12 && has(text, `${B}(?:noon|midday)${E}`)) return true
  }

  const hour = (n: number): string => `(?:0?${n % 12 === 0 ? 12 : n % 12}(?![\\d.:])|(?:${HOUR_WORDS[n % 12]})${E})`
  if (m === 30 && has(text, `${B}(?:halb\\s+${hour(h + 1)}|half past\\s+${hour(h)})`)) return true
  if (m === 15 && has(text, `${B}(?<!drei)viertel\\s+(?:nach\\s+${hour(h)}|${hour(h + 1)})`)) return true
  if (m === 45 && has(text, `${B}(?:viertel\\s+vor|dreiviertel)\\s+${hour(h + 1)}`)) return true
  return false
}
