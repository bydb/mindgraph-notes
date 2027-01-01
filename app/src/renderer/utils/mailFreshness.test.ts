import { expect, it } from 'vitest'
import { localIsoDate } from '../../shared/emailTasks'
import { mailFreshness } from './mailFreshness'

const base = { accountIds: ['a', 'b'], isFetching: false, hasErrors: false, sinceStart: {}, stored: {} }
const early = '2027-01-01T06:00:00.000Z', late = '2027-01-02T06:00:00.000Z'

it('F10: das älteste Konto bestimmt den Stand', () => {
  expect(mailFreshness({ ...base, sinceStart: { a: late }, stored: { a: early, b: early } })).toEqual({ kind: 'asOf', at: new Date(early) })
  expect(mailFreshness({ ...base, sinceStart: { a: late, b: late }, stored: { a: early, b: early } })).toEqual({ kind: 'asOf', at: new Date(late) })
})

it('F10: nennt laufenden, fehlgeschlagenen und fehlenden Abruf', () => {
  expect(mailFreshness({ ...base, isFetching: true })).toEqual({ kind: 'fetching' })
  expect(mailFreshness({ ...base, hasErrors: true, stored: { a: late, b: late } })).toEqual({ kind: 'failed' })
  expect(mailFreshness({ ...base, stored: { a: late } })).toEqual({ kind: 'never' })
  expect(mailFreshness({ ...base, accountIds: [] })).toBeNull()
})

it('F10: um 0:30 Uhr Ortszeit gilt schon der neue Tag', () => {
  expect(localIsoDate(new Date(2027, 6, 2, 0, 30))).toBe('2027-07-02')
})
