import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { promises as fs } from 'fs'
import * as os from 'os'
import * as path from 'path'
import { readVaultSettings, updateVaultSettings, saveVaultFeatures, VaultSettingsUnreadableError } from './vaultSettingsFile'
import { setSkillEnabled } from './noteAgent/skillsLoader'

let vault: string
let outside: string
const file = () => path.join(vault, '.mindgraph', 'vault-settings.json')
const onDisk = async () => JSON.parse(await fs.readFile(file(), 'utf-8'))

beforeEach(async () => {
  vault = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mindgraph-vsettings-')))
  outside = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mindgraph-vsettings-out-')))
})
afterEach(async () => {
  await fs.rm(vault, { recursive: true, force: true })
  await fs.rm(outside, { recursive: true, force: true })
})

describe('vault-settings.json — eine Stelle für alle Leser und Schreiber', () => {
  it('fehlende Datei liest sich als null und wird beim ersten Schreiben angelegt', async () => {
    expect(await readVaultSettings(vault)).toBeNull()
    await updateVaultSettings(vault, (c) => ({ ...c, skillsDisabled: ['x'] }))
    expect(await onDisk()).toEqual({ skillsDisabled: ['x'] })
  })

  it('ein Schreiber ändert nur sein Feld — fremde Schlüssel bleiben', async () => {
    await fs.mkdir(path.dirname(file()), { recursive: true })
    await fs.writeFile(file(), JSON.stringify({ schemaVersion: 1, features: { email: true }, vaultRag: { enabled: true } }))
    await updateVaultSettings(vault, (c) => ({ ...c, skillsDisabled: ['a'] }))
    expect(await onDisk()).toEqual({ schemaVersion: 1, features: { email: true }, vaultRag: { enabled: true }, skillsDisabled: ['a'] })
  })

  it('gleichzeitige Schreiber verlieren nichts', async () => {
    await Promise.all(
      Array.from({ length: 12 }, (_, i) => updateVaultSettings(vault, (c) => ({ ...c, [`k${i}`]: i })))
    )
    const data = await onDisk()
    for (let i = 0; i < 12; i++) expect(data[`k${i}`]).toBe(i)
  })

  it('unlesbare Datei wird nicht überschrieben', async () => {
    await fs.mkdir(path.dirname(file()), { recursive: true })
    await fs.writeFile(file(), '{ "features": { "email": tr')
    await expect(readVaultSettings(vault)).rejects.toBeInstanceOf(VaultSettingsUnreadableError)
    await expect(updateVaultSettings(vault, (c) => ({ ...c, x: 1 }))).rejects.toBeInstanceOf(VaultSettingsUnreadableError)
    expect(await fs.readFile(file(), 'utf-8')).toBe('{ "features": { "email": tr')
    // Ein gescheiterter Schreiber blockiert die folgenden nicht.
    await fs.writeFile(file(), '{}')
    await updateVaultSettings(vault, (c) => ({ ...c, x: 2 }))
    expect(await onDisk()).toEqual({ x: 2 })
  })

  it('ein JSON-Array oder null gilt als unlesbar', async () => {
    await fs.mkdir(path.dirname(file()), { recursive: true })
    await fs.writeFile(file(), '[]')
    await expect(readVaultSettings(vault)).rejects.toBeInstanceOf(VaultSettingsUnreadableError)
  })

  it('hinterlässt keine temporären Dateien', async () => {
    await updateVaultSettings(vault, (c) => ({ ...c, a: 1 }))
    await updateVaultSettings(vault, (c) => ({ ...c, b: 2 }))
    expect(await fs.readdir(path.dirname(file()))).toEqual(['vault-settings.json'])
  })

  it('folgt keinem Symlink aus dem Vault heraus — weder beim Lesen noch beim Schreiben', async () => {
    await fs.writeFile(path.join(outside, 'vault-settings.json'), JSON.stringify({ geheim: true }))
    await fs.symlink(outside, path.join(vault, '.mindgraph'))
    await expect(readVaultSettings(vault)).rejects.toThrow(/Symlink/)
    await expect(updateVaultSettings(vault, (c) => ({ ...c, x: 1 }))).rejects.toThrow(/Symlink/)
    expect(JSON.parse(await fs.readFile(path.join(outside, 'vault-settings.json'), 'utf-8'))).toEqual({ geheim: true })
  })

  it('folgt auch keinem Symlink auf der Datei selbst', async () => {
    await fs.mkdir(path.join(vault, '.mindgraph'))
    await fs.writeFile(path.join(outside, 'fremd.json'), JSON.stringify({ geheim: true }))
    await fs.symlink(path.join(outside, 'fremd.json'), file())
    await expect(readVaultSettings(vault)).rejects.toThrow(/Symlink/)
    await expect(updateVaultSettings(vault, (c) => ({ ...c, x: 1 }))).rejects.toThrow(/Symlink/)
  })
})

describe('Härtung nach Prüfrunde 4 (F15)', () => {
  it('ein Symlink auf eine Datei INNERHALB des Vaults wird abgewiesen', async () => {
    await fs.mkdir(path.join(vault, '.mindgraph'))
    await fs.writeFile(path.join(vault, 'Notiz.md'), '{"x":1}')
    await fs.symlink(path.join(vault, 'Notiz.md'), file())
    await expect(readVaultSettings(vault)).rejects.toThrow(/Symlink/)
    await expect(updateVaultSettings(vault, (c) => ({ ...c, y: 2 }))).rejects.toThrow(/Symlink/)
    expect(await fs.readFile(path.join(vault, 'Notiz.md'), 'utf-8')).toBe('{"x":1}')
  })

  it('ein hängender Symlink nach außen wird nicht beschrieben', async () => {
    await fs.mkdir(path.join(vault, '.mindgraph'))
    await fs.symlink(path.join(outside, 'gibt-es-noch-nicht.json'), file())
    await expect(updateVaultSettings(vault, (c) => ({ ...c, y: 2 }))).rejects.toThrow()
    expect(await fs.readdir(outside)).toEqual([])
  })

  it('zwei Schreibweisen desselben Vaults teilen sich eine Warteschlange', async () => {
    const link = path.join(outside, 'vault-link')
    await fs.symlink(vault, link)
    const variants = [vault, link, vault + path.sep, path.join(vault, '.', '')]
    await Promise.all(
      Array.from({ length: 16 }, (_, i) => updateVaultSettings(variants[i % variants.length], (c) => ({ ...c, [`k${i}`]: i })))
    )
    const data = await onDisk()
    for (let i = 0; i < 16; i++) expect(data[`k${i}`]).toBe(i)
  })
})

describe('Schalter aus den Vault-Einstellungen (Renderer) — die beiden Verlustfälle', () => {
  it('ein Schalter löscht keine Main-seitige Änderung, die nach dem Laden des Stores kam', async () => {
    await fs.mkdir(path.dirname(file()), { recursive: true })
    await fs.writeFile(file(), JSON.stringify({ schemaVersion: 1, features: { email: false } }))
    // Store hat geladen (kennt weder vaultRag noch skillsDisabled). Danach ändert der Main:
    await updateVaultSettings(vault, (c) => ({ ...c, vaultRag: { enabled: true, excludeFolders: [] } }))
    await setSkillEnabled(vault, 'protokoll', false)
    // Jetzt legt der Nutzer einen Schalter um; der Store schickt seinen alten Stand.
    expect(await saveVaultFeatures(vault, { schemaVersion: 1, features: { email: true } })).toBe(true)
    expect(await onDisk()).toEqual({
      schemaVersion: 1,
      features: { email: true },
      vaultRag: { enabled: true, excludeFolders: [] },
      skillsDisabled: ['protokoll']
    })
  })

  it('Datei ohne features (vom Skill-Schalter angelegt): der erste Schalter erhält skillsDisabled', async () => {
    await setSkillEnabled(vault, 'elternbrief', false)
    expect(await onDisk()).toEqual({ skillsDisabled: ['elternbrief'] })
    await saveVaultFeatures(vault, { schemaVersion: 1, features: { email: true } })
    expect(await onDisk()).toEqual({ skillsDisabled: ['elternbrief'], schemaVersion: 1, features: { email: true } })
  })

  it('übernimmt nur Wahrheitswerte und nur features — fremde Schlüssel aus dem Renderer werden ignoriert', async () => {
    await updateVaultSettings(vault, (c) => ({ ...c, vaultRag: { enabled: true } }))
    await saveVaultFeatures(vault, { features: { email: true, x: 'ja' }, vaultRag: { enabled: false }, agentRules: { folder: '..' } })
    expect(await onDisk()).toEqual({ vaultRag: { enabled: true }, schemaVersion: 1, features: { email: true } })
  })

  it('ohne features wird nichts geschrieben', async () => {
    expect(await saveVaultFeatures(vault, { schemaVersion: 1 })).toBe(false)
    expect(await saveVaultFeatures(vault, null)).toBe(false)
    expect(await readVaultSettings(vault)).toBeNull()
  })

  it('unlesbare Datei: Schalter und Skill-Schalter scheitern, die Datei bleibt', async () => {
    await fs.mkdir(path.dirname(file()), { recursive: true })
    await fs.writeFile(file(), 'kaputt')
    await expect(saveVaultFeatures(vault, { features: { email: true } })).rejects.toBeInstanceOf(VaultSettingsUnreadableError)
    await expect(setSkillEnabled(vault, 'x', false)).rejects.toBeInstanceOf(VaultSettingsUnreadableError)
    expect(await fs.readFile(file(), 'utf-8')).toBe('kaputt')
  })

  it('ein einzelner Schalter lässt die anderen Schalter auf der Platte stehen (F16)', async () => {
    await saveVaultFeatures(vault, { features: { email: false, readwise: false } })
    // Zweites Fenster oder Sync schaltet email ein:
    await saveVaultFeatures(vault, { features: { email: true } })
    // Erstes Fenster (kennt noch email:false) legt nur readwise um:
    await saveVaultFeatures(vault, { features: { readwise: true } })
    expect((await onDisk()).features).toEqual({ email: true, readwise: true })
  })
})
