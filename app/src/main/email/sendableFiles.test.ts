// Mail-Anhänge (Security-Audit 03.12.2026): email-send las jeden Anhang-Pfad aus dem Renderer —
// ein kompromittierter Renderer konnte so beliebige Dateien an eine selbst gewählte Adresse senden.
// Jetzt nur Anhänge aus der Anhang-Ablage und ein Signaturbild aus dem Vault bzw. genau die Datei,
// die die Signaturbild-Auswahl anlegt.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import * as fs from 'fs/promises'
import * as os from 'os'
import * as path from 'path'
import { checkSendableFiles } from './sendableFiles'

let root = ''
let staging = ''
let vault = ''
let otherVault = ''
let outside = ''

beforeAll(async () => {
  root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mg-sendable-')))
  staging = path.join(root, 'userData', 'forward-attachments')
  vault = path.join(root, 'vault')
  otherVault = path.join(root, 'alter-vault')
  outside = path.join(root, 'aussen')
  await fs.mkdir(path.join(staging, 'abc'), { recursive: true })
  await fs.mkdir(path.join(vault, '.mindgraph'), { recursive: true })
  await fs.mkdir(path.join(otherVault, '.mindgraph'), { recursive: true })
  await fs.mkdir(outside, { recursive: true })
  await fs.writeFile(path.join(staging, 'abc', 'Bericht.pdf'), 'PDF')
  await fs.writeFile(path.join(outside, 'id_dummy'), 'GEHEIM')
  await fs.writeFile(path.join(outside, 'signature-image.png'), 'PNG')
  await fs.writeFile(path.join(otherVault, '.mindgraph', 'signature-image.png'), 'PNG')
  await fs.writeFile(path.join(otherVault, '.mindgraph', 'emails.json'), '[]')
  await fs.symlink(path.join(outside, 'id_dummy'), path.join(staging, 'abc', 'link.txt'))
})
afterAll(async () => { await fs.rm(root, { recursive: true, force: true }) })

const deps = () => ({
  stagingRoot: () => staging,
  assertSafePath: async (p: string) => {
    const real = await fs.realpath(p)
    if (!real.startsWith(vault + path.sep)) throw new Error('außerhalb')
    return real
  }
})

describe('checkSendableFiles', () => {
  it('lässt Anhänge aus der Ablage durch', async () => {
    const r = await checkSendableFiles([{ path: path.join(staging, 'abc', 'Bericht.pdf'), filename: 'Bericht.pdf' }], undefined, deps())
    expect('error' in r).toBe(false)
  })
  it('weist einen Anhang außerhalb der Ablage ab', async () => {
    const r = await checkSendableFiles([{ path: path.join(outside, 'id_dummy'), filename: 'id_dummy' }], undefined, deps())
    expect(r).toEqual({ error: expect.stringContaining('nicht in der Anhang-Ablage') })
  })
  it('weist einen Symlink in der Ablage ab, der nach außen zeigt', async () => {
    const r = await checkSendableFiles([{ path: path.join(staging, 'abc', 'link.txt'), filename: 'link.txt' }], undefined, deps())
    expect('error' in r).toBe(true)
  })
  it('lässt fehlende Dateien stehen (meldet die Prüfung auf fehlende Anhänge)', async () => {
    const r = await checkSendableFiles([{ path: path.join(staging, 'weg.pdf'), filename: 'weg.pdf' }], undefined, deps())
    expect('error' in r).toBe(false)
  })
  it('weist einen Anhang ohne Pfad und eine Nicht-Liste ab', async () => {
    expect('error' in await checkSendableFiles([{ path: '', filename: 'x' }], undefined, deps())).toBe(true)
    expect('error' in await checkSendableFiles('x' as never, undefined, deps())).toBe(true)
  })
  it('Signaturbild: im Vault erlaubt, Signaturdatei eines anderen Vaults erlaubt', async () => {
    await fs.writeFile(path.join(vault, '.mindgraph', 'signature-image.jpg'), 'JPG')
    expect('error' in await checkSendableFiles(undefined, path.join(vault, '.mindgraph', 'signature-image.jpg'), deps())).toBe(false)
    expect('error' in await checkSendableFiles(undefined, path.join(otherVault, '.mindgraph', 'signature-image.png'), deps())).toBe(false)
  })
  it('Signaturbild: andere Dateien außerhalb des Vaults gehen nicht mit, die Mail aber schon', async () => {
    for (const p of [path.join(outside, 'id_dummy'), path.join(otherVault, '.mindgraph', 'emails.json'), path.join(outside, 'signature-image.png')]) {
      const r = await checkSendableFiles(undefined, p, deps())
      expect('error' in r).toBe(false)
      if ('error' in r) continue
      expect(r.signatureImagePath).toBeUndefined()
      expect(r.signatureNotice).toMatch(/ohne Signaturbild/)
    }
  })
  it('Signaturbild: eine fehlende Datei sperrt den Versand nicht', async () => {
    const r = await checkSendableFiles(undefined, path.join(vault, '.mindgraph', 'signature-image-gibt-es-nicht.png'), deps())
    expect('error' in r).toBe(false)
    if ('error' in r) return
    expect(r.signatureImagePath).toBeUndefined()
    expect(r.signatureNotice).toMatch(/nicht gefunden/)
  })
  it('Signaturbild: ohne gespeicherten Pfad kein Hinweis', async () => {
    for (const p of [undefined, '']) {
      const r = await checkSendableFiles(undefined, p, deps())
      expect(r).toMatchObject({ signatureImagePath: undefined })
      expect('signatureNotice' in r && r.signatureNotice).toBeFalsy()
    }
  })
  it('Signaturbild: ein erlaubtes Bild geht ohne Hinweis mit', async () => {
    await fs.writeFile(path.join(vault, '.mindgraph', 'signature-image.jpg'), 'JPG')
    const r = await checkSendableFiles(undefined, path.join(vault, '.mindgraph', 'signature-image.jpg'), deps())
    expect('error' in r).toBe(false)
    if ('error' in r) return
    expect(r.signatureImagePath).toBeTruthy()
    expect(r.signatureNotice).toBeUndefined()
  })
})
