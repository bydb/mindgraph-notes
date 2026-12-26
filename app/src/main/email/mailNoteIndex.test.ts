import { afterEach, beforeEach, expect, it } from 'vitest'
import * as fs from 'fs/promises'
import * as os from 'os'
import * as path from 'path'
import { findNoteForEmail, rememberMailNote, resetMailNoteIndex, withMailNoteLock } from './mailNoteIndex'
import { readEmailId } from '../../shared/emailThreads'

let vault: string
const put = async (rel: string, id: string, body = ''): Promise<void> => {
  await fs.mkdir(path.dirname(path.join(vault, rel)), { recursive: true })
  await fs.writeFile(path.join(vault, rel), `---\ndate: 2026-12-01\nemail-id: "${id}"\ntags:\n  - email\n---\n${body}`)
}
beforeEach(async () => { resetMailNoteIndex(); vault = await fs.mkdtemp(path.join(os.tmpdir(), 'mailnote-')) })
afterEach(() => fs.rm(vault, { recursive: true, force: true }))

it('liest die Kennung nur aus dem Frontmatter', () => {
  expect(readEmailId('---\nemail-id: "<a@b>"\n---\n')).toBe('<a@b>')
  expect(readEmailId('---\r\nemail-id: <a@b>\r\n---\r\n')).toBe('<a@b>')
  expect(readEmailId('Text\nemail-id: "<a@b>"')).toBeNull()
  expect(readEmailId('---\ntitle: x\n---\nemail-id: "<a@b>"')).toBeNull()
})
it('findet Notizen in anderen Ordnern und bevorzugt den Mail-Ordner', async () => {
  await put('emails/x.md', '<1@x>')
  await put('Projekte/tief/y.md', '<2@x>')
  await put('mails/z.md', '<1@x>')
  await put('.mindgraph/backups/b.md', '<3@x>')
  expect(await findNoteForEmail(vault, '<1@x>', 'mails')).toBe(path.join('mails', 'z.md'))
  expect(await findNoteForEmail(vault, '<2@x>', 'mails')).toBe(path.join('Projekte', 'tief', 'y.md'))
  expect(await findNoteForEmail(vault, '<3@x>', 'mails')).toBeNull()
})
it('kennt neue und vergisst gelöschte Notizen ohne neuen Durchlauf', async () => {
  await put('mails/a.md', '<1@x>')
  expect(await findNoteForEmail(vault, '<1@x>', 'mails')).toBeTruthy()
  await put('mails/b.md', '<2@x>')
  rememberMailNote(vault, path.join('mails', 'b.md'), '<2@x>')
  expect(await findNoteForEmail(vault, '<2@x>', 'mails')).toBe(path.join('mails', 'b.md'))
  await fs.rm(path.join(vault, 'mails/a.md'))
  expect(await findNoteForEmail(vault, '<1@x>', 'mails')).toBeNull()
})

it('kennt den leeren Kopf, den offenen Kopf und den langen Kopf', async () => {
  expect(readEmailId('---\n---\nemail-id: "X"\n')).toBeNull()
  expect(readEmailId('---\nemail-id: "X"\nText ohne Ende')).toBeNull()
  await fs.mkdir(path.join(vault, 'mails'))
  await fs.writeFile(path.join(vault, 'mails/lang.md'), `---\nliste: ${'x'.repeat(5000)}\nemail-id: "<9@x>"\n---\n`)
  expect(await findNoteForEmail(vault, '<9@x>', 'mails')).toBe(path.join('mails', 'lang.md'))
})
it('findet eine gerade verschobene Notiz', async () => {
  await put('mails/a.md', '<1@x>')
  await findNoteForEmail(vault, '<1@x>', 'mails')
  await fs.mkdir(path.join(vault, 'Projekt'))
  await fs.rename(path.join(vault, 'mails/a.md'), path.join(vault, 'Projekt/b.md'))
  expect(await findNoteForEmail(vault, '<1@x>', 'mails')).toBe(path.join('Projekt', 'b.md'))
})
it('nimmt keine Sync-Konfliktkopie als Original', async () => {
  await put('mails/a.sync-conflict-2026-12-26.md', '<1@x>')
  expect(await findNoteForEmail(vault, '<1@x>', 'mails')).toBeNull()
  resetMailNoteIndex()
  await put('Projekt/a.md', '<1@x>')
  expect(await findNoteForEmail(vault, '<1@x>', 'mails')).toBe(path.join('Projekt', 'a.md'))
})
it('legt bei zwei gleichzeitigen Anfragen nur eine Notiz an', async () => {
  const create = (name: string) => withMailNoteLock(vault, '<1@x>', async () => {
    const hit = await findNoteForEmail(vault, '<1@x>', 'mails')
    if (hit) return hit
    await put(`mails/${name}.md`, '<1@x>')
    rememberMailNote(vault, path.join('mails', `${name}.md`), '<1@x>')
    return path.join('mails', `${name}.md`)
  })
  const [a, b] = await Promise.all([create('a'), create('b')])
  expect(a).toBe(b)
  expect(await fs.readdir(path.join(vault, 'mails'))).toHaveLength(1)
  await expect(withMailNoteLock(vault, '<1@x>', async () => { throw new Error('x') })).rejects.toThrow('x')
  expect(await withMailNoteLock(vault, '<1@x>', async () => 1)).toBe(1)
})
