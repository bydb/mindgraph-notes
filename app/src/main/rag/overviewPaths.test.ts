import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as fs from 'fs/promises'
import * as os from 'os'
import * as path from 'path'
import { OVERVIEW_MAX_FILE_BYTES, resolveOverviewNote } from './overviewPaths'

// agy F37: nur echte Markdown-Notizen im Vault, auch hinter Symlinks geprüft.
let root: string
let vault: string

beforeAll(async () => {
  root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mg-overview-')))
  vault = path.join(root, 'vault')
  await fs.mkdir(path.join(vault, '.mindgraph'), { recursive: true })
  await fs.mkdir(path.join(vault, 'Projekte'), { recursive: true })
  await fs.writeFile(path.join(vault, 'Projekte', 'A.md'), 'Inhalt')
  await fs.writeFile(path.join(vault, '.mindgraph', 'vault-settings.json'), '{}')
  await fs.writeFile(path.join(vault, '.mindgraph', 'intern.md'), 'intern')
  await fs.writeFile(path.join(vault, 'bild.png'), 'x')
  await fs.writeFile(path.join(root, 'aussen.md'), 'geheim')
  await fs.writeFile(path.join(vault, 'Gross.md'), Buffer.alloc(OVERVIEW_MAX_FILE_BYTES + 1, 97))
  await fs.symlink(path.join(vault, '.mindgraph', 'vault-settings.json'), path.join(vault, 'Getarnt.md'))
  await fs.symlink(path.join(vault, '.mindgraph', 'intern.md'), path.join(vault, 'Versteckt.md'))
  await fs.symlink(path.join(root, 'aussen.md'), path.join(vault, 'Raus.md'))
  await fs.symlink(path.join(vault, 'Projekte', 'A.md'), path.join(vault, 'Verweis.md'))
})
afterAll(async () => { await fs.rm(root, { recursive: true, force: true }) })

describe('resolveOverviewNote', () => {
  it('eine Notiz im Vault', async () => {
    expect(await resolveOverviewNote(vault, 'Projekte/A.md')).toBe(path.join(vault, 'Projekte', 'A.md'))
  })

  it('ein Symlink auf eine Notiz im Vault ist in Ordnung', async () => {
    expect(await resolveOverviewNote(vault, 'Verweis.md')).toBe(path.join(vault, 'Projekte', 'A.md'))
  })

  it.each([
    ['versteckter Ordner', '.mindgraph/intern.md'],
    ['keine Markdown-Datei', 'bild.png'],
    ['Einstellungsdatei', '.mindgraph/vault-settings.json'],
    ['Symlink auf eine Datei ohne .md', 'Getarnt.md'],
    ['Symlink in einen versteckten Ordner', 'Versteckt.md'],
    ['Symlink nach außen', 'Raus.md'],
    ['Pfad nach außen', '../aussen.md'],
    ['absoluter Pfad', path.join(os.tmpdir(), 'x.md')],
    ['zu große Datei', 'Gross.md'],
    ['fehlende Datei', 'Weg.md'],
    ['Ordner', 'Projekte']
  ])('abgewiesen: %s', async (_name, rel) => {
    expect(await resolveOverviewNote(vault, rel)).toBeNull()
  })
})
