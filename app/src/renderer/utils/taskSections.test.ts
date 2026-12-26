import { afterAll, beforeAll, expect, it } from 'vitest'
import { splitTaskSections } from './taskBuckets'

const tz = process.env.TZ
beforeAll(() => { process.env.TZ = 'Europe/Berlin' })
afterAll(() => { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz })

const at = (y: number, m: number, d: number, h = 0): { noteTitle: string; dueDate: Date } => ({ noteTitle: `${d}.${m}. ${h}`, dueDate: new Date(y, m - 1, d, h) })
const names = (s: { noteTitle: string }[]): string[] => s.map(t => t.noteTitle)

it('trennt heute und morgen auch an der Zeitumstellung', () => {
  const spring = splitTaskSections([at(2027, 3, 28, 12), at(2027, 3, 29)], new Date(2027, 2, 28, 10))
  expect(names(spring.today)).toEqual(['28.3. 12'])
  expect(names(spring.nextWeek)).toEqual(['29.3. 0'])
  const autumn = splitTaskSections([at(2027, 10, 31, 23), at(2027, 11, 1)], new Date(2027, 9, 31, 10))
  expect(names(autumn.today)).toEqual(['31.10. 23'])
  expect(names(autumn.nextWeek)).toEqual(['1.11. 0'])
})
it('teilt die Wochen am Montag und verliert keine Aufgabe', () => {
  const tasks = [at(2026, 12, 20), at(2026, 12, 23), at(2026, 12, 27, 23), at(2026, 12, 28), at(2027, 1, 3, 23), at(2027, 1, 4), { noteTitle: 'ohne' }]
  const s = splitTaskSections(tasks, new Date(2026, 11, 23, 10))
  expect([s.overdue, s.today, s.thisWeek, s.nextWeek, s.later, s.undated].map(names)).toEqual([['20.12. 0'], ['23.12. 0'], ['27.12. 23'], ['28.12. 0', '3.1. 23'], ['4.1. 0'], ['ohne']])
})
