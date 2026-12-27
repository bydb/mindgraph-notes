// Vermutlich dieselbe Aufgabe, mehrfach aus einem Mailverlauf abgeleitet. Bewusst grob und nur ein
// VERDACHT: zwei Räume am selben Tag sehen genauso aus. Entscheiden muss immer der Mensch.

export interface RepeatTask {
  notePath: string
  text: string
  dueDate?: Date
}

const STOP = new Set('der die das den dem des ein eine einen einem einer und oder mit für von zu zum zur im in am an auf bis bei nach termin aufgabe the and for with'.split(' '))

const words = (text: string): Set<string> =>
  new Set(text.toLowerCase().replace(/[^\p{L}\d ]/gu, ' ').split(/\s+/).filter(w => (w.length > 2 || /\d/.test(w)) && !STOP.has(w)))

export function looksRepeated(a: RepeatTask, b: RepeatTask): boolean {
  // Was in EINER Notiz untereinander steht, hat die Mail selbst als getrennte Punkte genannt.
  if (a.notePath === b.notePath) return false
  const x = words(a.text)
  const y = words(b.text)
  const small = Math.min(x.size, y.size)
  if (small === 0) return false
  const share = [...x].filter(w => y.has(w)).length / small
  if (a.dueDate && b.dueDate && a.dueDate.toDateString() === b.dueDate.toDateString()) return share >= 0.3
  // Ein einzelnes gemeinsames Wort reicht ohne gleiche Frist nicht.
  return small >= 2 && share >= 0.6
}

/** Gleicher Wortlaut über Mailverläufe hinweg: dieselben Wörter, nur die Reihenfolge darf abweichen.
 *  „Raum Nord buchen“ und „Raum Süd buchen“ sind zwei Aufgaben. */
export function sameWording(a: RepeatTask, b: RepeatTask): boolean {
  const all = (text: string): string[] => text.toLowerCase().replace(/[^\p{L}\d ]/gu, ' ').split(/\s+/).filter(w => w && !STOP.has(w)).sort()
  const x = all(a.text)
  return x.length >= 2 && x.join(' ') === all(b.text).join(' ')
}
