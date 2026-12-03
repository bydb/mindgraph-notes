// Herkunft der Quelle (Security-Audit 03.12.2026): copy-file-to-vault und copy-image-to-attachments
// nahmen jeden Quellpfad aus dem Renderer an — ein kompromittierter Renderer konnte so beliebige
// Dateien (SSH-Schlüssel, .mindgraph anderer Vaults) in den Vault kopieren und lesen (real
// nachgestellt). Jetzt: String-Kanäle nur für Quellen im Vault, Quellen von außen nur über die
// *-dropped-*-Kanäle, die allein der Preload mit einem Pfad aus webUtils.getPathForFile erreicht.
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import * as fs from 'fs/promises'
import * as os from 'os'
import * as path from 'path'

const handlers = vi.hoisted(() => new Map<string, (...args: unknown[]) => unknown>())
vi.mock('electron', () => ({
  ipcMain: { handle: (ch: string, fn: (...args: unknown[]) => unknown) => handlers.set(ch, fn) }
}))

import { registerVaultImportIpc } from './ipc'
import { resolveInsideBase, canonicalizeAllowingMissing } from '../safePath'

let root = ''
let vault = ''
let outside = ''
type Result = { success: boolean; error?: string; relativePath?: string }
const trusted = { trusted: true }
const untrusted = { trusted: false }
const call = async (ch: string, event: object, ...args: unknown[]) => (await handlers.get(ch)!(event, ...args)) as Result

beforeAll(async () => {
  root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mg-vaultimport-')))
  vault = path.join(root, 'vault')
  outside = path.join(root, 'outside')
  await fs.mkdir(path.join(vault, 'Bilder'), { recursive: true })
  await fs.mkdir(outside, { recursive: true })
  await fs.writeFile(path.join(outside, 'id_dummy'), 'DUMMY-SECRET\n')
  await fs.writeFile(path.join(outside, 'foto.png'), 'PNG')
  await fs.writeFile(path.join(vault, 'Bilder', 'drin.png'), 'PNG-IM-VAULT')
  await fs.writeFile(path.join(vault, 'notiz.md'), '# Notiz')
  await fs.symlink(path.join(outside, 'id_dummy'), path.join(vault, 'link-auf-geheim'))

  const approved = vault
  registerVaultImportIpc({
    assertApprovedVault: (vp) => { if (path.resolve(vp) !== approved) throw new Error('Vault-Pfad nicht autorisiert') },
    validatePath: resolveInsideBase,
    assertSafePath: async (p) => {
      const real = await canonicalizeAllowingMissing(p)
      if (real !== approved && !real.startsWith(approved + path.sep)) throw new Error('Pfad außerhalb des Vaults')
      return real
    },
    isTrustedSender: (e) => (e as unknown as { trusted: boolean }).trusted
  })
})
afterAll(async () => { await fs.rm(root, { recursive: true, force: true }) })

describe('copy-file-to-vault / copy-image-to-attachments (String-Pfad)', () => {
  it('weist eine Quelle außerhalb des Vaults ab und kopiert nichts', async () => {
    const r = await call('copy-file-to-vault', trusted, vault, path.join(outside, 'id_dummy'), 'Inbox')
    expect(r.success).toBe(false)
    await expect(fs.access(path.join(vault, 'Inbox', 'id_dummy'))).rejects.toThrow()
    const img = await call('copy-image-to-attachments', trusted, vault, path.join(outside, 'foto.png'))
    expect(img.success).toBe(false)
  })
  it('weist einen Symlink im Vault ab, der nach außen zeigt', async () => {
    const r = await call('copy-file-to-vault', trusted, vault, path.join(vault, 'link-auf-geheim'), 'Inbox')
    expect(r.success).toBe(false)
  })
  it('kopiert weiterhin Quellen aus dem Vault', async () => {
    const r = await call('copy-file-to-vault', trusted, vault, path.join(vault, 'notiz.md'), 'Kopien')
    expect(r).toMatchObject({ success: true, relativePath: 'Kopien/notiz.md' })
    const img = await call('copy-image-to-attachments', trusted, vault, path.join(vault, 'Bilder', 'drin.png'))
    expect(img.success).toBe(true)
  })
  it('weist fremde Absender ab', async () => {
    const r = await call('copy-file-to-vault', untrusted, vault, path.join(vault, 'notiz.md'), 'Kopien')
    expect(r.success).toBe(false)
  })
})

describe('copy-dropped-* (Pfad aus dem Preload)', () => {
  it('kopiert eine Datei von außen', async () => {
    const r = await call('copy-dropped-file-to-vault', trusted, vault, path.join(outside, 'id_dummy'), 'Drop')
    expect(r).toMatchObject({ success: true, relativePath: 'Drop/id_dummy' })
    const img = await call('copy-dropped-image-to-attachments', trusted, vault, path.join(outside, 'foto.png'))
    expect(img.success).toBe(true)
  })
  it('weist Ordner als Quelle ab', async () => {
    const r = await call('copy-dropped-file-to-vault', trusted, vault, outside, 'Drop')
    expect(r.success).toBe(false)
  })
  it('weist fremde Absender ab', async () => {
    const r = await call('copy-dropped-file-to-vault', untrusted, vault, path.join(outside, 'id_dummy'), 'Drop')
    expect(r.success).toBe(false)
  })
})

describe('write-image-from-base64', () => {
  it('nimmt nur echte Bildendungen an', async () => {
    const plist = await call('write-image-from-base64', trusted, vault, 'data:image/plist;base64,QUJD', 'x')
    expect(plist.success).toBe(false)
    const png = await call('write-image-from-base64', trusted, vault, 'data:image/png;base64,QUJD', 'x')
    expect(png.success).toBe(true)
  })
})
