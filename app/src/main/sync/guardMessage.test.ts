import { describe, it, expect } from 'vitest'
import { buildGuardMessage, type GuardMessageInput } from './guardMessage'

const basis: GuardMessageInput = {
  scope: 'local', unmatched: ['a.md', 'b.md', 'c.md', 'd.md'], total: 8, reason: 'absolute',
  renames: 0, preserved: 0, intentional: 0, recordedOnServer: 0, alsoRemote: 0
}

describe('Meldung der Löschbremse', () => {
  it('nennt das andere Gerät statt eines Serverproblems, wenn jede Löschung vermerkt ist', () => {
    const de = buildGuardMessage({ ...basis, recordedOnServer: 4 }, 'de')
    expect(de).toMatch(/auf einem anderen Gerät gelöscht/)
    expect(de).not.toMatch(/Verbindungsproblem/)
    const en = buildGuardMessage({ ...basis, recordedOnServer: 4 }, 'en')
    expect(en).toMatch(/deleted on another device/)
    expect(en).not.toMatch(/connection problem/)
  })

  it('bleibt beim Verdacht, sobald auch nur eine Löschung unvermerkt ist', () => {
    const de = buildGuardMessage({ ...basis, recordedOnServer: 3 }, 'de')
    expect(de).toMatch(/Nur 3 davon/)
    expect(de).toMatch(/Verbindungsproblem/)
    expect(de).not.toMatch(/War das Absicht/)
    expect(buildGuardMessage(basis, 'de')).not.toMatch(/davon führt der Server/)
  })

  it('warnt, wenn Erzwingen auch auf dem Server löschen würde', () => {
    expect(buildGuardMessage({ ...basis, recordedOnServer: 4, alsoRemote: 7 }, 'de')).toMatch(/zusätzlich 7 Datei/)
    expect(buildGuardMessage({ ...basis, recordedOnServer: 4 }, 'de')).not.toMatch(/Achtung/)
  })

  it('trägt in jeder Fassung das Kennwort für den Erzwingen-Knopf', () => {
    for (const scope of ['local', 'remote'] as const) {
      for (const language of ['de', 'en'] as const) {
        expect(buildGuardMessage({ ...basis, scope }, language)).toMatch(/^SAFETY/)
      }
    }
  })
})
