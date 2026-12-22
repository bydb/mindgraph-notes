/** Befunde F01–F10 aus docs/codex-collab/sync-rueckkehr-geloeschter-pfad.md, mit zwei Geräten nachgestellt. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import fs from 'fs/promises'
import os from 'os'
import path from 'path'
import { FakeRelay, PASSPHRASE, VAULT_ID } from './testRelay'
import { hashPath } from './crypto'
import { removeEmptiedFolders } from './trash'
import { existsOnDisk, isSameFile } from './spelling'

vi.mock('electron', () => ({
  BrowserWindow: { getAllWindows: () => [] },
  safeStorage: { isEncryptionAvailable: () => false }
}))

const { SyncEngine } = await import('./syncEngine')
type Engine = InstanceType<typeof SyncEngine>
type Inner = { excludeConfig: { folders: string[]; extensions: string[] }; uploadFile: (p: string) => Promise<unknown> }

describe('Sync verliert keine Datei still', () => {
  let relay: FakeRelay
  let A: string
  let B: string
  let engines: Engine[]

  beforeEach(async () => {
    engines = []
    relay = await FakeRelay.start()
    relay.recordTombstones = true
    A = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-a-'))
    B = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-b-'))
    // Genug Unbeteiligte, damit die Löschbremse einzelne Verluste nicht zufällig auffängt.
    for (let i = 0; i < 40; i++) await write(A, `rest-${i}.md`, `Rest ${i}\n`)
  })
  afterEach(async () => {
    for (const e of engines) { e.disconnect(); await e.flushLog() }
    await relay?.stop()
    for (const v of [A, B]) await fs.rm(v, { recursive: true, force: true })
  })

  const connect = async (vault: string): Promise<Engine> => {
    const e = new SyncEngine()
    engines.push(e)
    await e.join(vault, VAULT_ID, PASSPHRASE, relay.url)
    return e
  }
  const inner = (e: Engine): Inner => e as unknown as Inner
  const write = async (v: string, p: string, s: string): Promise<void> => {
    await fs.mkdir(path.dirname(path.join(v, p)), { recursive: true })
    await fs.writeFile(path.join(v, p), s)
  }
  const read = (v: string, p: string): Promise<string | null> => fs.readFile(path.join(v, p), 'utf-8').catch(() => null)
  const move = (v: string, a: string, b: string): Promise<void> => fs.rename(path.join(v, a), path.join(v, b))
  const drop = (v: string, p: string): Promise<void> => fs.unlink(path.join(v, p))
  const server = (): string[] => relay.paths().filter(p => !p.startsWith('rest-'))
  const both = async (): Promise<[Engine, Engine]> => {
    const a = await connect(A); await a.sync()
    const b = await connect(B); await b.sync()
    return [a, b]
  }

  for (const force of [false, true]) {
    it(`F01: verlorene Löschquittung, dann zurückgeschoben (erzwungen: ${force})`, async () => {
      for (let i = 0; i < 30; i++) await write(A, `a${i}.md`, `Text ${i}`)
      const [a] = await both()
      for (let i = 0; i < 30; i++) { await move(A, `a${i}.md`, `b${i}.md`); relay.failDeletes.add(`a${i}.md`) }
      await a.sync()
      for (let i = 0; i < 30; i++) {
        relay.files.delete(hashPath(`a${i}.md`))
        relay.tombstones[`a${i}.md`] = { deletedAt: 1 }
        await move(A, `b${i}.md`, `a${i}.md`)
      }
      relay.failDeletes.clear()
      expect((await a.sync(force)).error).toBeUndefined()
      expect(server()).toHaveLength(30)
      expect(await read(A, 'a7.md')).toBe('Text 7')
    })
  }

  it('F01: Absturz nach der Quittung, bevor das Manifest gespeichert war', async () => {
    await write(A, 'a.md', 'X')
    const [a] = await both()
    const manifestPath = path.join(A, '.mindgraph/sync-manifest.json')
    await move(A, 'a.md', 'b.md')
    await a.sync()
    const stand = JSON.parse(await fs.readFile(manifestPath, 'utf-8'))
    a.disconnect()
    stand.files['a.md'] = { ...stand.files['b.md'] }
    await fs.writeFile(manifestPath, JSON.stringify(stand))
    await move(A, 'b.md', 'a.md')
    await (await connect(A)).sync()
    expect(await read(A, 'a.md')).toBe('X')
    expect(server()).toEqual(['a.md'])
  })

  it('F02: nach aufgehobenem Ausschluss kommt eine anderswo gelöschte Datei sichtbar zurück', async () => {
    await write(A, 'D/a.md', 'alt')
    const [a, b] = await both()
    inner(b).excludeConfig = { folders: ['D'], extensions: [] }
    await b.sync()
    await write(A, 'D/a.md', 'neuere Fassung'); await a.sync()
    await drop(A, 'D/a.md'); await a.sync()
    inner(b).excludeConfig = { folders: [], extensions: [] }
    await b.sync(); await a.sync()
    // Die gelöschte „neuere Fassung" bleibt auf dem Server wiederherstellbar (deleted_versions).
    expect(await read(B, 'D/a.md')).toBe('alt')
    expect(await read(A, 'D/a.md')).toBe('alt')
  })

  it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)('F02: nicht lesbar ist nicht gelöscht (Datei und Ordner)', async () => {
    await write(A, 'a.md', 'X'); await write(A, 'D/b.md', 'Y')
    const [a] = await both()
    await fs.chmod(path.join(A, 'a.md'), 0); await fs.chmod(path.join(A, 'D'), 0)
    try {
      await a.sync()
      expect(server()).toEqual(['D/b.md', 'a.md'])
    } finally {
      await fs.chmod(path.join(A, 'a.md'), 0o644); await fs.chmod(path.join(A, 'D'), 0o755)
    }
    await drop(A, 'a.md'); await a.sync()
    expect(server()).toEqual(['D/b.md'])
  })

  it('F03: blockierter Papierkorb wird gemeldet und macht aus der Löschung keinen Upload', async () => {
    await write(A, 'a.md', 'alt'); await write(B, 'a.md', 'alt')
    for (let i = 0; i < 40; i++) await write(B, `rest-${i}.md`, `Rest ${i}\n`)
    const a = await connect(A); await a.sync()
    await drop(A, 'a.md'); await a.sync()
    await write(B, '.sync-trash', 'x')
    const b = await connect(B)
    expect((await b.sync()).error).toMatch(/could not be moved to trash/)
    await b.sync()
    expect(server()).toEqual([])
    await drop(B, '.sync-trash'); await b.sync()
    expect(await read(B, 'a.md')).toBeNull()
  })

  it('F05: bearbeitet schlägt gelöscht, in beide Richtungen', async () => {
    await write(A, 'a.md', 'alt'); await write(A, 'c.md', 'alt c')
    const [a, b] = await both()
    await drop(A, 'a.md'); await a.sync()
    await write(B, 'a.md', 'offline bearbeitet')
    await write(B, 'c.md', 'neu von B'); await b.sync()
    await drop(A, 'c.md'); await a.sync()
    expect(await read(B, 'a.md')).toBe('offline bearbeitet')
    expect(await read(A, 'a.md')).toBe('offline bearbeitet')
    expect(await read(A, 'c.md')).toBe('neu von B')
  })

  for (const force of [false, true]) {
    it(`F07: ohne angekommenen Ersatz bleibt die alte Serverkopie (erzwungen: ${force})`, async () => {
      await write(A, 'a.md', 'X')
      const [a, b] = await both()
      await move(A, 'a.md', 'b.md')
      const upload = inner(a).uploadFile
      inner(a).uploadFile = async () => { throw new Error('Vault storage limit exceeded') }
      expect((await a.sync(force)).success).toBe(false)
      inner(a).uploadFile = upload
      await b.sync()
      expect(await read(B, 'a.md')).toBe('X')
      await a.sync(); await b.sync()
      expect(server()).toEqual(['b.md'])
      expect(await read(B, 'b.md')).toBe('X')
      expect(await read(B, 'a.md')).toBeNull()
    })
  }

  it('F08: geänderte Groß-/Kleinschreibung kommt an, auch bei Ordnern', async () => {
    await write(A, 'a.md', 'X'); await write(A, 'ordner/n1.md', '1'); await write(A, 'ordner/n2.md', '2')
    const [a, b] = await both()
    await move(A, 'a.md', 'A.md'); await move(A, 'ordner', 'Ordner')
    await a.sync()
    for (const e of [b, b, a, b]) expect((await e.sync()).error).toBeUndefined()
    expect(server()).toEqual(['A.md', 'Ordner/n1.md', 'Ordner/n2.md'])
    for (const v of [A, B]) {
      expect(await fs.readdir(v)).toEqual(expect.arrayContaining(['A.md', 'Ordner']))
      expect(await read(v, 'Ordner/n2.md')).toBe('2')
    }
  })

  it('F08: ein Download überschreibt keine andere Datei, die nur anders geschrieben ist', async () => {
    await write(A, 'a.md', 'klein')
    const [a] = await both()
    if (!(await isSameFile(A, 'a.md', 'A.md'))) return // Dateisystem unterscheidet Groß/Klein
    relay.seed('A.md', 'GROSS', 2000)
    expect((await a.sync()).error).toMatch(/download\(s\) failed/)
    expect(await read(A, 'a.md')).toBe('klein')
    expect(server()).toEqual(['A.md', 'a.md'])
  })

  it('F09: Systemdateien gehen in den Papierkorb, Verweise bleiben unberührt', async () => {
    await write(B, 'O/Thumbs.db', 'eigene')
    await fs.symlink(A, path.join(B, 'Link'), 'junction')
    expect(await removeEmptiedFolders(B, ['O/x.md', 'Link/x.md'])).toEqual(['O'])
    expect(await read(B, '.sync-trash/O/Thumbs.db')).toBe('eigene')
    expect(await existsOnDisk(B, 'Link')).toBe(true)
  })

  it('F10: Erzwingen gilt nur für den gezeigten Löschplan', async () => {
    for (let i = 0; i < 70; i++) await write(A, `n${i}.md`, `Text ${i}`)
    const [a, b] = await both()
    const weg = async (von: number, bis: number): Promise<void> => {
      for (let i = von; i < bis; i++) { relay.files.delete(hashPath(`n${i}.md`)); relay.tombstones[`n${i}.md`] = { deletedAt: 1 } }
    }
    await weg(0, 30)
    expect((await b.sync(true)).error).toMatch(/SAFETY/)      // noch nichts gezeigt
    await weg(30, 60)
    expect((await b.sync(true)).error).toMatch(/SAFETY/)      // 30 weitere, nie gezeigt
    expect(await read(B, 'n0.md')).toBe('Text 0')
    expect((await b.sync(true)).error).toBeUndefined()
    expect(await read(B, 'n0.md')).toBeNull()
    void a
  })
  it('F11: zwei Serverdateien mit gleichem Namen bis auf Groß/Klein bleiben beide erhalten', async () => {
    relay.seed('a.md', 'x'); relay.seed('A.md', 'y')
    const b = await connect(B)
    for (let i = 0; i < 3; i++) await b.sync()
    expect(server()).toEqual(['A.md', 'a.md'])
    expect([...relay.files.values()].map(f => f.hash)).toHaveLength(2)
    expect(await read(B, 'A.md')).toBe('y')
  })

  it('F12: im Ausschluss lokal entfernt löscht nicht auf dem Server', async () => {
    await write(A, 'D/a.md', 'X')
    const [a] = await both()
    inner(a).excludeConfig = { folders: ['D'], extensions: [] }; await a.sync()
    await drop(A, 'D/a.md')
    inner(a).excludeConfig = { folders: [], extensions: [] }; await a.sync()
    expect(await read(A, 'D/a.md')).toBe('X')
    expect(server()).toEqual(['D/a.md'])
  })

  it('F12: Ausschluss mitten im Lauf löscht nichts', async () => {
    await write(A, 'D/a.md', 'X')
    const [a] = await both()
    const e = a as unknown as { getRemoteManifest: () => Promise<unknown> }
    const original = e.getRemoteManifest.bind(a)
    e.getRemoteManifest = async () => { const m = await original(); inner(a).excludeConfig = { folders: ['D'], extensions: [] }; return m }
    await a.sync(); e.getRemoteManifest = original
    inner(a).excludeConfig = { folders: [], extensions: [] }; await a.sync()
    expect(await read(A, 'D/a.md')).toBe('X')
    expect(server()).toEqual(['D/a.md'])
  })

  it('F13: eine nie gesehene Altdatei kommt sichtbar zurück, statt still zu verschwinden', async () => {
    await write(A, 'D/a.md', 'alt'); await write(B, 'D/a.md', 'alt')
    const a = await connect(A); await a.sync(); await drop(A, 'D/a.md'); await a.sync()
    const b = await connect(B)
    inner(b).excludeConfig = { folders: ['D'], extensions: [] }; await b.sync()
    inner(b).excludeConfig = { folders: [], extensions: [] }; await b.sync(); await a.sync()
    expect(await read(A, 'D/a.md')).toBe('alt')
    expect(await read(B, 'D/a.md')).toBe('alt')
  })

  it('agy F03: neue Notiz auf B an einem Ort, den nur A je hatte', async () => {
    const [a, b] = await both()
    await write(A, 'Notiz.md', 'von A'); await a.sync(); await drop(A, 'Notiz.md'); await a.sync(); await b.sync()
    await write(B, 'Notiz.md', 'neu von B'); await b.sync(); await a.sync()
    expect(await read(B, 'Notiz.md')).toBe('neu von B')
    expect(await read(A, 'Notiz.md')).toBe('neu von B')
  })

  it('agy F03: verschoben UND bearbeitet an einen anderswo gelöschten Ort', async () => {
    await write(A, 'Alt.md', 'Text')
    const [a, b] = await both()
    await write(A, 'Notiz.md', 'von A'); await a.sync(); await drop(A, 'Notiz.md'); await a.sync()
    await drop(B, 'Alt.md'); await write(B, 'Notiz.md', 'Text!'); await b.sync(); await a.sync()
    expect(await read(B, 'Notiz.md')).toBe('Text!')
    expect(await read(A, 'Notiz.md')).toBe('Text!')
  })

  it('F15: eine Kopie, die gleich überschrieben wird, gilt nicht als überlebend', async () => {
    for (const p of ['a', 'b', 'c']) await write(A, `${p}.md`, 'X')
    const [a] = await both()
    relay.files.delete(hashPath('a.md')); relay.tombstones['a.md'] = { deletedAt: 1 }
    relay.seed('c.md', 'Y', Date.now() + 5000)
    await drop(A, 'b.md'); await a.sync()
    expect(await read(A, 'a.md')).toBe('X')
    expect(server()).toEqual(['a.md', 'c.md'])
  })

  it('F16: unveränderte Rückkehr überschreibt keinen neueren Serverstand', async () => {
    await write(A, 'a.md', 'X')
    const [a, b] = await both()
    await drop(A, 'a.md'); relay.failDeletes.add('a.md'); await a.sync(); relay.failDeletes.clear()
    relay.seed('a.md', 'Y', Date.now() - 60000)
    await write(A, 'a.md', 'X'); await a.sync(); await b.sync()
    expect(await read(A, 'a.md')).toBe('Y')
    expect(await read(B, 'a.md')).toBe('Y')
  })

  it('F17: eine fällige lokale Löschung wird nie zur Server-Löschung', async () => {
    await write(A, 'a.md', 'alt'); await write(B, 'a.md', 'alt')
    const a = await connect(A); await a.sync(); await drop(A, 'a.md'); await a.sync()
    await write(B, '.sync-trash', 'x')
    const b = await connect(B); await b.sync()
    await drop(B, 'a.md')
    relay.seed('a.md', 'alt'); delete relay.tombstones['a.md']
    await b.sync()
    expect(server()).toEqual(['a.md'])
    expect(await read(B, 'a.md')).toBe('alt')
  })

  it('F29: ändert sich der Ersatz während des Laufs, bleiben die alten Kopien', async () => {
    await write(A, 'a.md', 'X'); await write(A, 'b.md', 'X')
    const [a, b] = await both()
    await move(A, 'a.md', 'c.md'); await a.sync(); await drop(B, 'b.md')
    const e = b as unknown as { getRemoteManifest: () => Promise<unknown> }
    const original = e.getRemoteManifest.bind(b)
    e.getRemoteManifest = async () => { const m = await original(); relay.seed('c.md', 'Y', Date.now()); return m }
    await b.sync()
    expect(await read(B, 'a.md')).toBe('X')
    expect(server()).toEqual(['b.md', 'c.md'])
  })

  it('F20/F22: eine einzige ungezeigte Löschung hält Erzwingen an, die Liste ist vollständig', async () => {
    for (let i = 0; i < 7; i++) await write(A, `n${i}.md`, `Text ${i}`)
    const [, b] = await both()
    const weg = (i: number): void => { relay.files.delete(hashPath(`n${i}.md`)); relay.tombstones[`n${i}.md`] = { deletedAt: 1 } }
    for (let i = 0; i < 6; i++) weg(i)
    const erste = await b.sync()
    expect(erste.error).toMatch(/SAFETY/)
    expect(erste.failures?.map(f => [f.kind, f.path])).toEqual([0, 1, 2, 3, 4, 5].map(i => ['would-delete-local', `n${i}.md`]))
    weg(6)
    const zweite = await b.sync(true)
    expect(zweite.error).toMatch(/SAFETY.* 7\/47/)
    expect(zweite.failures).toHaveLength(7)
    expect(await read(B, 'n0.md')).toBe('Text 0')
    expect((await b.sync(true)).success).toBe(true)
  })
  const konfliktkopien = async (vault: string): Promise<string[]> => {
    const namen = (await fs.readdir(vault)).filter(n => n.includes('.sync-conflict-'))
    return (await Promise.all(namen.map(n => fs.readFile(path.join(vault, n), 'utf-8')))).sort()
  }

  it('beide Geräte bearbeiten dieselbe Notiz, die hiesige ist neuer: die andere Fassung bleibt als Kopie', async () => {
    await write(A, 'a.md', 'X')
    const [a, b] = await both()
    await write(A, 'a.md', 'von A'); await a.sync()
    await write(B, 'a.md', 'von B'); await fs.utimes(path.join(B, 'a.md'), new Date(), new Date(Date.now() + 5000))
    await b.sync(); await a.sync()
    expect(await read(A, 'a.md')).toBe('von B')
    expect([...await konfliktkopien(A), ...await konfliktkopien(B)]).toEqual(['von A'])
  })

  it('zwei Konflikte am selben Tag: die zweite Kopie überschreibt die erste nicht', async () => {
    await write(A, 'a.md', 'X')
    const [a, b] = await both()
    for (const n of [1, 2]) {
      await write(B, 'a.md', `B${n}`)
      await write(A, 'a.md', `A${n}`); await fs.utimes(path.join(A, 'a.md'), new Date(), new Date(Date.now() + 5000 * n))
      await a.sync(); await b.sync()
    }
    expect(await konfliktkopien(B)).toEqual(['B1', 'B2'])
  })
  // Dass der Server die gelöschte Fassung dabei aufhebt (F32–F38), prüft mindgraph-sync-server/test.
  it('F34: eine Offline-Bearbeitung überlebt die Löschung auf dem anderen Gerät', async () => {
    await write(A, 'a.md', 'X')
    const [a, b] = await both()
    await write(A, 'a.md', 'Y'); await a.sync(); await drop(A, 'a.md'); await a.sync()
    await write(B, 'a.md', 'Z'); await b.sync(); await a.sync()
    expect(await read(A, 'a.md')).toBe('Z')
  })
})
