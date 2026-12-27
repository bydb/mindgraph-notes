import { describe, expect, it } from 'vitest'
import { openTasksOfThread } from './threadTasks'

const note = (path: string, id: string, ...lines: string[]) => ({ path, content: `---\nemail-id: "${id}"\n---\n\n${lines.join('\n')}\n` })
const inThread = (source: { emailId: string }): boolean => source.emailId !== '<fremd@x>'

describe('openTasksOfThread', () => {
  it('zeigt nur Offenes aus diesem Verlauf, früheste Frist zuerst, Ähnliches untereinander', () => {
    const got = openTasksOfThread([
      note('b.md', '<2@x>', '- [ ] Raum buchen (@[[2027-01-05]])', '- [x] Schon erledigt'),
      note('a.md', '<1@x>', '- [ ] Geräteliste schicken (@[[2027-01-04]])', '- [ ] Ohne Frist'),
      note('c.md', '<3@x>', '- [ ] Bitte Geräteliste schicken (@[[2027-01-09]])'),
      note('d.md', '<fremd@x>', '- [ ] Fremdes'),
      { path: 'e.md', content: '- [ ] Keine Mail-Notiz' }
    ], inThread)
    expect(got.map(t => [t.notePath, t.emailId, t.line >= 0])).toEqual([['a.md', '<1@x>', true], ['c.md', '<3@x>', true], ['b.md', '<2@x>', true], ['a.md', '<1@x>', true]])
  })
})
