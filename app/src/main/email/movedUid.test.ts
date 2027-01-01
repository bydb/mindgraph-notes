import { expect, it, vi } from 'vitest'
import { findMovedUid } from './movedUid'

const client = (found: number[] | false, messageId?: string) => {
  const release = vi.fn()
  return { release, getMailboxLock: async () => ({ release }), search: vi.fn(async () => found), fetchOne: async () => ({ envelope: { messageId } }) }
}

it.each([
  ['passender Treffer', [42], '<m1@x.example>', 42],
  ['Treffer nur als Teilstring', [42], '<m1@x.example.org>', undefined],
  ['Treffer ohne Message-ID', [42], undefined, undefined],
  ['mehrere Treffer', [42, 43], '<m1@x.example>', undefined],
  ['kein Treffer', [], undefined, undefined],
  ['Suche abgelehnt', false, undefined, undefined]
] as const)('%s', async (_name, found, envelope, expected) => {
  const c = client(found === false ? false : [...found], envelope)
  expect(await findMovedUid(c, 'Archiv', '<m1@x.example>')).toBe(expected)
  expect(c.release).toHaveBeenCalledTimes(1)
})
