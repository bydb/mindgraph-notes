import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import * as fs from 'fs/promises'
import * as os from 'os'
import * as path from 'path'
import { canonicalizeAllowingMissing, resolveInsideBase } from './safePath'

let root = ''
let realRoot = ''
beforeAll(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-safepath-'))
  realRoot = await fs.realpath(root)
  await fs.mkdir(path.join(root, 'vault', 'vorhanden'), { recursive: true })
  await fs.mkdir(path.join(root, 'aussen'), { recursive: true })
  await fs.symlink(path.join(root, 'aussen'), path.join(root, 'vault', 'link-nach-aussen'))
})
afterAll(async () => { await fs.rm(root, { recursive: true, force: true }) })

describe('canonicalizeAllowingMissing (F39)', () => {
  it('vorhandener Pfad → realpath', async () => {
    expect(await canonicalizeAllowingMissing(path.join(root, 'vault', 'vorhanden'))).toBe(path.join(realRoot, 'vault', 'vorhanden'))
  })
  it('zweistufig fehlender Zielordner wird an den tiefsten vorhandenen Vorfahren gehängt', async () => {
    const p = path.join(root, 'vault', 'Bereich', 'Notizen', 'neu.md')
    expect(await canonicalizeAllowingMissing(p)).toBe(path.join(realRoot, 'vault', 'Bereich', 'Notizen', 'neu.md'))
  })
  it('Symlink nach außen im vorhandenen Teil wird aufgelöst (und kann dann außerhalb erkannt werden)', async () => {
    const p = path.join(root, 'vault', 'link-nach-aussen', 'x', 'y.md')
    expect(await canonicalizeAllowingMissing(p)).toBe(path.join(realRoot, 'aussen', 'x', 'y.md'))
  })
  it('`..` durch fehlende Segmente hindurch landet sichtbar außerhalb (der Aufrufer weist es ab)', async () => {
    const out = await canonicalizeAllowingMissing(path.join(root, 'vault', 'fehlt', '..', '..', 'aussen', 'z.md'))
    expect(out).toBe(path.join(realRoot, 'aussen', 'z.md'))
    expect(out.startsWith(path.join(realRoot, 'vault') + path.sep)).toBe(false)
  })
})

// Security-Audit 03.12.2026: validatePath prüfte nur lexisch; über einen Ordner-Symlink im Vault
// lasen, schrieben und löschten mehrere Handler außerhalb (real nachgestellt).
describe('resolveInsideBase (validatePath)', () => {
  const vault = () => path.join(root, 'vault')
  it('normale Pfade im Vault bleiben erlaubt und kommen lexisch zurück', () => {
    expect(resolveInsideBase(vault(), 'vorhanden/notiz.md')).toBe(path.join(vault(), 'vorhanden', 'notiz.md'))
    expect(resolveInsideBase(vault(), 'neu/tief/datei.png')).toBe(path.join(vault(), 'neu', 'tief', 'datei.png'))
  })
  it('lexisches ../ wird weiter abgewiesen', () => {
    expect(() => resolveInsideBase(vault(), '../aussen/geheim.txt')).toThrow('Path traversal detected')
  })
  it('Ordner-Symlink nach außen wird abgewiesen — vorhandenes und fehlendes Ziel', () => {
    expect(() => resolveInsideBase(vault(), 'link-nach-aussen')).toThrow(/Symlink/)
    expect(() => resolveInsideBase(vault(), 'link-nach-aussen/geheim.txt')).toThrow(/Symlink/)
    expect(() => resolveInsideBase(vault(), 'link-nach-aussen/neu/x.plist')).toThrow(/Symlink/)
  })
  it('Basis innerhalb des Vaults (Unterordner) prüft ebenfalls gegen Symlinks', () => {
    expect(() => resolveInsideBase(path.join(vault(), 'link-nach-aussen'), 'x.png')).not.toThrow()
    expect(() => resolveInsideBase(path.join(vault(), 'vorhanden'), '../link-nach-aussen/x.png')).toThrow()
  })
  it('Vault selbst über einen Symlink erreicht (z. B. Cloud-Ordner) bleibt nutzbar', async () => {
    const alias = path.join(root, 'vault-alias')
    await fs.symlink(path.join(root, 'vault'), alias).catch(() => {})
    expect(resolveInsideBase(alias, 'vorhanden/notiz.md')).toBe(path.join(alias, 'vorhanden', 'notiz.md'))
    expect(() => resolveInsideBase(alias, 'link-nach-aussen/x')).toThrow(/Symlink/)
  })
  it('Symlink innerhalb des Vaults auf einen anderen Vault-Ordner bleibt erlaubt', async () => {
    const inner = path.join(root, 'vault', 'kurzweg')
    await fs.symlink(path.join(root, 'vault', 'vorhanden'), inner).catch(() => {})
    expect(() => resolveInsideBase(vault(), 'kurzweg/notiz.md')).not.toThrow()
  })
})
