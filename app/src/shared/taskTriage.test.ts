import { describe, expect, it } from 'vitest'
import { buildCards, countDecisions, decide, emptyTriage, isFocused, keepApart, moveTriage, repeatToDrop, needsDecision, parseTriage, focusLeads, laterUntil, putBack, recordDone, returnAt, triageKey, waitFor, type TriageTask } from './taskTriage'

const now = new Date(2026, 11, 26, 10).getTime()
const DAY = 864e5
const day = (n: number, h = 0): Date => new Date(2026, 11, 26 + n, h)
const task = (text: string, o: Partial<TriageTask> = {}): TriageTask => ({ notePath: 'a.md', noteTitle: 'A', text, line: 1, ...o })
const cards = (tasks: TriageTask[], state = emptyTriage(), at = now, waiting = (_: string): boolean => false) => buildCards(tasks, state, at, id => id, waiting)

describe('Wiedervorlage', () => {
  it('nach einer Woche, bei Frist spätestens am Tag davor, nie in der Vergangenheit', () => {
    expect(returnAt(now, null, 7)).toBe(day(7).getTime())
    expect(returnAt(now, day(30).getTime(), 7)).toBe(day(7).getTime())
    expect(returnAt(now, day(4, 15).getTime(), 7)).toBe(day(3).getTime())
    expect(returnAt(now, day(1, 9).getTime(), 7)).toBe(day(1).getTime())
    expect(returnAt(now, day(0, 17).getTime(), 7)).toBe(now + 3 * 3600_000)
    expect(returnAt(now, day(-3).getTime(), 7)).toBe(day(7).getTime())
    for (let d = -5; d < 40; d++) expect(returnAt(now, day(d, 12).getTime(), 7)).toBeGreaterThan(now)
  })
  it('fragt erneut, wenn sich Frist oder Text ändern, nicht bei verschobener Zeile', () => {
    const t = task('Raum buchen', { dueDate: day(20) })
    const state = decide(emptyTriage(), cards([t])[0], 'later', now)
    expect(needsDecision({ ...t, line: 99 }, state, now)).toBe(false)
    expect(needsDecision({ ...t, dueDate: day(2) }, state, now)).toBe(true)
    expect(needsDecision({ ...t, text: 'Raum stornieren' }, state, now)).toBe(true)
    expect(needsDecision(t, state, now + 8 * DAY)).toBe(true)
  })
})

describe('Karten', () => {
  it('Überfälliges, wartende Mails, Fristen, dann ohne Frist', () => {
    const list = [task('ohne', { notePath: 'x.md' }), task('Frist', { dueDate: day(2) }), task('wartet', { emailId: 'm', dueDate: day(20) }), task('alt', { dueDate: day(-1) })]
    expect(cards(list, emptyTriage(), now, id => id === 'm').map(c => c.lead.text)).toEqual(['alt', 'wartet', 'Frist', 'ohne'])
  })
  it('schon Beantwortetes zuerst, ein Verlauf bleibt beisammen, und nichts geht verloren', () => {
    const list = [task('alt', { dueDate: day(-1) }), task('offen', { emailId: 'm', dueDate: day(1) }), task('beantwortet', { emailId: 'm', line: 2, dueDate: day(3) }), task('auch', { emailId: 'n', notePath: 'n.md' })]
    const got = buildCards(list, emptyTriage(), now, id => id, () => false, () => 0, t => ['beantwortet', 'auch'].includes(t.text))
    expect(got.map(c => c.lead.text)).toEqual(['beantwortet', 'offen', 'auch', 'alt'])
  })
  it('jede Aufgabe steht auf genau einer Karte', () => {
    const list = [task('1', { emailId: 'm' }), task('2', { emailId: 'm', dueDate: day(1) }), task('3', { line: 9 }), task('4', { line: 3 }), task('5', { emailId: '', dueDate: day(1) })]
    const got = cards(list)
    expect(got.flatMap(c => [c.lead, ...c.rest]).map(t => t.text).sort()).toEqual(['1', '2', '3', '4', '5'])
    expect(got.find(c => c.kind === 'checklist')?.lead.text).toBe('4')
  })
  it('jede Aufgabe eines Verlaufs wird einzeln entschieden, bei einer Checkliste nur der nächste Schritt', () => {
    const mail = [task('Raum buchen', { emailId: 'm' }), task('Technik klären', { emailId: 'm', line: 2 })]
    const s1 = decide(emptyTriage(), cards(mail)[0], 'focus', now)
    expect(mail.map(t => isFocused(t, s1))).toEqual([true, false])
    expect(cards(mail, s1).map(c => [c.lead.text, c.others.map(o => o.text)])).toEqual([['Technik klären', ['Raum buchen']]])
    const list = [task('a'), task('b', { line: 2 })]
    const s2 = decide(emptyTriage(), cards(list)[0], 'focus', now)
    expect(list.map(t => isFocused(t, s2))).toEqual([true, false])
    expect(cards(list, s2, now + 8 * DAY)[0].rest).toHaveLength(1)
  })
  it('zählt das Verschieben und lässt danach bewusst länger liegen', () => {
    let state = emptyTriage(); let at = now
    const t = task('schwer')
    for (let i = 1; i <= 3; i++) { state = decide(state, cards([t], state, at)[0], 'later', at); expect(state.entries[triageKey(t)].pushes).toBe(i); at += 8 * DAY }
    state = decide(state, cards([t], state, at)[0], 'later', at)
    expect(needsDecision(t, state, at + 20 * DAY)).toBe(false)
    expect(needsDecision(t, state, at + 31 * DAY)).toBe(true)
  })
  it('erledigt lässt die übrigen Aufgaben der Karte stehen, zurücklegen fragt sofort wieder', () => {
    const list = [task('a', { emailId: 'm' }), task('b', { emailId: 'm', line: 2 })]
    const state = recordDone(emptyTriage(), list[0], now)
    expect(cards(list.slice(1), state)[0].lead.text).toBe('b')
    const focused = decide(emptyTriage(), cards(list)[0], 'focus', now, { step: ' anrufen ' })
    expect(focused.entries[triageKey(list[0])].step).toBe('anrufen')
    const back = putBack(focused, list[0], now)
    expect([isFocused(list[0], back), needsDecision(list[0], back, now), isFocused(list[1], back)]).toEqual([false, true, false])
  })
})

it('zählt mehrfaches Verschieben am selben Tag nur einmal', () => {
  const t = task('heute', { dueDate: day(0, 20) })
  let state = decide(emptyTriage(), cards([t])[0], 'later', now)
  const later = now + 4 * 3600_000
  state = decide(state, cards([t], state, later)[0], 'later', later)
  expect(state.entries[triageKey(t)].pushes).toBe(1)
})

it('kommt sofort zurück, wenn das Erwartete im Mailverlauf eintrifft', () => {
  const t = task('Fortbildung', { emailId: 'm' }), other = task('ohne Mail', { notePath: 'b.md' })
  const c = cards([t])[0]
  const parked = decide(emptyTriage(), c, 'later', now)
  const state = waitFor(parked, c, ' Teilnehmerzahl ')
  const at = now + DAY
  const get = (s: typeof state, last: number) => buildCards([t, other], s, at, id => id, () => false, () => last).filter(x => x.lead === t)
  expect(get(state, now - 1)).toHaveLength(0)
  expect(get(state, now + 1)[0].arrived).toBe('Teilnehmerzahl')
  expect(get(parked, now + 1)).toHaveLength(0)
  const again = decide(state, get(state, now + 1)[0], 'later', at)
  expect(buildCards([t], again, at + 1, id => id, () => false, () => now + 1)).toHaveLength(0)
})

it('zeigt vorab die früheste Wiederkehr und zählt verschiedene Aufgaben in „Jetzt dran“ einzeln', () => {
  const list = [task('a', { emailId: 'm', dueDate: day(4) }), task('b', { emailId: 'm', line: 2 }), task('c', { notePath: 'b.md' })]
  const [mail, , note] = cards(list)
  expect(laterUntil(mail, now)).toBe(day(3).getTime())
  const state = decide(decide(emptyTriage(), mail, 'focus', now), note, 'focus', now)
  expect(focusLeads(list, state, id => id).map(g => g.map(x => x.text))).toEqual([['a'], ['c']])
})

it('beschädigter Speicher ergibt einen leeren Stand', () => {
  for (const raw of [null, '', '{', 'null', '[]', '{"entries":{"a":null,"b":{"d":"x"}},"log":3}']) expect(parseTriage(raw)).toEqual(emptyTriage())
  const state = decide(emptyTriage(), cards([task('a')])[0], 'later', now)
  expect(parseTriage(JSON.stringify(state))).toEqual(state)
})

describe('vermutliche Wiederholungen', () => {
  const m = (text: string, note: string, o: Partial<TriageTask> = {}): TriageTask => task(text, { emailId: 'm', notePath: note, ...o })
  const list = [m('Geräteliste schicken', '1.md', { dueDate: day(5) }), m('Bitte Geräteliste schicken', '2.md', { dueDate: day(9) }), m('Raum buchen', '2.md', { line: 2 })]

  it('stehen auf einer Karte und gehen mit, Verschiedenes bleibt einzeln', () => {
    const got = cards(list)
    expect(got.map(c => [c.lead.text, c.rest.map(r => r.text), c.others.map(o => o.text)])).toEqual([
      ['Geräteliste schicken', ['Bitte Geräteliste schicken'], ['Raum buchen']], ['Raum buchen', [], ['Geräteliste schicken']]])
    const state = decide(emptyTriage(), got[0], 'later', now)
    expect(cards(list, state).map(c => c.lead.text)).toEqual(['Raum buchen'])
  })
  it('„Nicht dieselbe“ trennt dauerhaft und übersteht Entscheidungen und das Speichern', () => {
    let state = keepApart(emptyTriage(), list[1], list[0])
    expect(cards(list, state)).toHaveLength(3)
    state = parseTriage(JSON.stringify(recordDone(decide(state, cards(list, state)[2], 'later', now), list[2], now)))
    expect(cards(list, state)).toHaveLength(3)
  })
  it('vergleicht eine neue Mail mit dem, was schon entschieden ist, und lässt das Entschiedene stehen', () => {
    const state = decide(emptyTriage(), cards([list[0]])[0], 'focus', now)
    const [card] = cards(list.slice(0, 2), state)
    expect([card.lead, card.known]).toEqual([list[1], [list[0]]])
    expect(repeatToDrop(card, list[0])).toBe(list[1])
    const [fresh] = cards(list.slice(0, 2))
    expect(repeatToDrop(fresh, list[1])).toBe(list[1])
  })
  it('nur im selben Verlauf, und keine Aufgabe geht verloren', () => {
    const mixed = [...list, m('Geräteliste schicken', '3.md', { emailId: 'x' }), task('Geräteliste schicken', { notePath: '4.md' })]
    const got = cards(mixed)
    expect(got.flatMap(c => [c.lead, ...c.rest]).sort((a, b) => mixed.indexOf(a) - mixed.indexOf(b))).toEqual(mixed)
    expect(got).toHaveLength(4)
  })
})

it('F05: erneutes Aufschieben behält den Wartegrund, „Jetzt dran“ beendet ihn', () => {
  const t = task('Fortbildung', { emailId: 'm' }), c = cards([t])[0], at = now + 8 * DAY
  const state = waitFor(decide(emptyTriage(), c, 'later', now), c, 'Liste')
  const again = decide(state, c, 'later', at)
  expect(again.entries[triageKey(t)].waitFor).toBe('Liste')
  expect(needsDecision(t, again, at + 1, () => at - 1)).toBe(false)
  expect(needsDecision(t, again, at + 2, () => at + 1)).toBe(true)
  expect(waitFor(again, c, ' ').entries[triageKey(t)].waitFor).toBeUndefined()
  expect(decide(again, c, 'focus', at).entries[triageKey(t)].waitFor).toBeUndefined()
})

it('F06: bei gleichen Daten zählt allein die fortgeschrittene Uhr', () => {
  const t = task('a'), state = decide(emptyTriage(), cards([t])[0], 'later', now), until = state.entries[triageKey(t)].until
  expect([countDecisions([t], state, until - 1), countDecisions([t], state, until)]).toEqual([0, 1])
})

it('F07: Entscheidungen und „nicht dieselbe“ ziehen mit der Notiz um', () => {
  const a = task('a', { notePath: 'alt/1.md', nth: 1 }), b = task('b', { notePath: 'z.md' }), stale = task('a', { notePath: 'neu/1.md', nth: 1 })
  let state = waitFor(decide(emptyTriage(), cards([a])[0], 'later', now), cards([a])[0], 'Liste')
  state = keepApart(decide(state, cards([stale])[0], 'focus', now), a, b)
  const path = (p: string): string => p.replace(/^alt\//, 'neu/')
  const moved = moveTriage(state, path), a2 = { ...a, notePath: 'neu/1.md' }
  expect(Object.keys(moved.entries)).toEqual([triageKey(a2)])
  expect(moved.entries[triageKey(a2)]).toEqual(state.entries[triageKey(a)])
  expect(moved.apart).toEqual(keepApart(emptyTriage(), a2, b).apart)
  expect(moveTriage(moved, path)).toBe(moved)
})
