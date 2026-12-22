/**
 * Eine Datei kehrt an einen Pfad zurück, an dem sie schon einmal gelöscht wurde.
 *
 * Realer Fall (Sync-Test 22.12.2026): 60 Notizen Umzug → Archiv → zurück. Der alte Löschvermerk
 * galt weiter: die Bremse hielt an, „Sync erzwingen" räumte beide Orte leer.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import fs from 'fs/promises'
import os from 'os'
import path from 'path'
import { FakeRelay, PASSPHRASE, VAULT_ID } from './testRelay'

vi.mock('electron', () => ({
  BrowserWindow: { getAllWindows: () => [] },
  safeStorage: { isEncryptionAvailable: () => false }
}))

const { SyncEngine } = await import('./syncEngine')
type Engine = InstanceType<typeof SyncEngine>

describe('Rückkehr an einen früher gelöschten Pfad', () => {
  let relay: FakeRelay
  let mac: string
  let windows: string
  let engines: Engine[]

  beforeEach(async () => {
    engines = []
    relay = await FakeRelay.start()
    relay.recordTombstones = true
    mac = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-mac-'))
    windows = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-win-'))
  })

  afterEach(async () => {
    for (const e of engines) { e.disconnect(); await e.flushLog() }
    await relay?.stop()
    for (const v of [mac, windows]) await fs.rm(v, { recursive: true, force: true })
  })

  async function connect(vault: string): Promise<Engine> {
    const engine = new SyncEngine()
    engines.push(engine)
    await engine.join(vault, VAULT_ID, PASSPHRASE, relay.url)
    return engine
  }
  const count = async (vault: string, folder: string): Promise<number> =>
    (await fs.readdir(path.join(vault, folder)).catch(() => [])).length
  const ok = async (engine: Engine): Promise<void> => {
    expect((await engine.sync()).error).toBeUndefined()
  }

  for (const anzahl of [3, 60]) {
    it(`${anzahl} Notizen: hin und zurück bleibt auf beiden Geräten erhalten`, async () => {
      await fs.mkdir(path.join(mac, 'Umzug'))
      await fs.mkdir(path.join(mac, 'Archiv'))
      // Unbeteiligte Notizen: unter der Schwelle greift die Löschbremse nicht, der Verlust wäre still.
      for (let i = 0; i < 100; i++) await fs.writeFile(path.join(mac, `rest-${i}.md`), `Rest ${i}\n`)
      for (let i = 0; i < anzahl; i++) await fs.writeFile(path.join(mac, `Umzug/n${i}.md`), `Inhalt ${i}\n`)
      const a = await connect(mac)
      const b = await connect(windows)
      await ok(a); await ok(b)
      expect(await count(windows, 'Umzug')).toBe(anzahl)

      await fs.rename(path.join(mac, 'Umzug'), path.join(mac, 'Archiv/Umzug'))
      await ok(a); await ok(b)
      expect(await count(windows, 'Archiv/Umzug')).toBe(anzahl)

      await fs.rename(path.join(mac, 'Archiv/Umzug'), path.join(mac, 'Umzug'))
      await ok(a)
      expect(await count(mac, 'Umzug')).toBe(anzahl)
      await ok(b)
      await ok(a)

      expect(relay.paths()).toHaveLength(anzahl + 100)
      expect(await count(mac, 'Umzug')).toBe(anzahl)
      expect(await count(windows, 'Umzug')).toBe(anzahl)
      expect(await count(windows, 'Archiv/Umzug')).toBe(0)
    })
  }

  it('eine auf dem Mac wieder angelegte Notiz kommt auf dem anderen Gerät an', async () => {
    const a = await connect(mac)
    const b = await connect(windows)
    for (let i = 0; i < 20; i++) await fs.writeFile(path.join(mac, `rest-${i}.md`), `Rest ${i}\n`)
    await fs.writeFile(path.join(mac, 'notiz.md'), 'erste Fassung\n')
    await ok(a); await ok(b)
    await fs.unlink(path.join(mac, 'notiz.md'))
    await ok(a); await ok(b)
    await expect(fs.access(path.join(windows, 'notiz.md'))).rejects.toThrow()
    await fs.writeFile(path.join(mac, 'notiz.md'), 'neue Fassung\n')
    await ok(a); await ok(b); await ok(a)
    expect(await fs.readFile(path.join(windows, 'notiz.md'), 'utf-8')).toBe('neue Fassung\n')
    // Danach muss Löschen in der Gegenrichtung weiter funktionieren.
    await fs.unlink(path.join(windows, 'notiz.md'))
    await ok(b); await ok(a)
    await expect(fs.access(path.join(mac, 'notiz.md'))).rejects.toThrow()
    expect(relay.paths()).toHaveLength(20)
  })

  it('ein neu verbundenes Gerät mit alter Vault-Kopie belebt Gelöschtes weiter nicht', async () => {
    for (const v of [mac, windows]) {
      await fs.writeFile(path.join(v, 'alt.md'), 'alt\n')
      await fs.writeFile(path.join(v, 'bleibt.md'), 'bleibt\n')
    }
    const a = await connect(mac)
    await ok(a)
    await fs.unlink(path.join(mac, 'alt.md'))
    await ok(a)
    await ok(await connect(windows))
    expect(relay.paths()).toEqual(['bleibt.md'])
    await expect(fs.access(path.join(windows, 'alt.md'))).rejects.toThrow()
  })
})
