import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { classifyChange, isIgnoredVaultPath, watchVaultTree, type VaultWatcher } from './treeWatcher'

const file = (mtimeMs: number, size: number) => ({ dir: false as const, mtimeMs, size })
const dir = { dir: true as const }

describe('classifyChange', () => {
  it('meldet neue Dateien und Ordner', () => {
    expect(classifyChange(undefined, file(1, 10))).toEqual(['add'])
    expect(classifyChange(undefined, dir)).toEqual(['addDir'])
  })

  it('meldet Verschwundenes nach seiner Art', () => {
    expect(classifyChange(file(1, 10), null)).toEqual(['unlink'])
    expect(classifyChange(dir, null)).toEqual(['unlinkDir'])
    expect(classifyChange(undefined, null)).toEqual([])
  })

  it('meldet eine Änderung nur bei anderer Zeit oder Größe', () => {
    expect(classifyChange(file(1, 10), file(2, 10))).toEqual(['change'])
    expect(classifyChange(file(1, 10), file(1, 11))).toEqual(['change'])
    expect(classifyChange(file(1, 10), file(1, 10))).toEqual([])
    expect(classifyChange(dir, dir)).toEqual([])
  })

  it('behandelt den Wechsel zwischen Datei und Ordner als Weg und Neu', () => {
    expect(classifyChange(file(1, 10), dir)).toEqual(['unlink', 'addDir'])
    expect(classifyChange(dir, file(1, 10))).toEqual(['unlinkDir', 'add'])
  })
})

describe('isIgnoredVaultPath', () => {
  it('überspringt alles mit führendem Punkt, auf jeder Ebene', () => {
    expect(isIgnoredVaultPath('.mindgraph/backups/a.bak')).toBe(true)
    expect(isIgnoredVaultPath('Ordner/.DS_Store')).toBe(true)
    expect(isIgnoredVaultPath('Ordner/Notiz.md')).toBe(false)
    expect(isIgnoredVaultPath('Ordner/v1.2 Notiz.md')).toBe(false)
  })
})

// Der echte Ereignisstrom: nur unter macOS im Einsatz, also nur dort geprüft.
describe.runIf(process.platform === 'darwin')('watchVaultTree (macOS)', () => {
  let root = ''
  let watcher: VaultWatcher | null = null
  const events: string[] = []

  const start = async (prepare?: () => void): Promise<void> => {
    root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mg-watch-')))
    prepare?.()
    events.length = 0
    watcher = watchVaultTree(root, (event, absPath) => events.push(`${event} ${path.relative(root, absPath)}`))
    await watcher.ready
    // FSEvents braucht einen Moment, bis der Strom steht.
    await new Promise((r) => setTimeout(r, 300))
  }
  const until = async (check: () => boolean): Promise<void> => {
    const end = Date.now() + 8000
    while (!check() && Date.now() < end) await new Promise((r) => setTimeout(r, 50))
  }

  afterEach(() => {
    watcher?.close()
    watcher = null
    if (root) fs.rmSync(root, { recursive: true, force: true })
  })

  it('meldet Anlegen, Ändern und Löschen einer Datei', async () => {
    await start(() => fs.writeFileSync(path.join(root, 'alt.md'), 'eins'))
    fs.writeFileSync(path.join(root, 'neu.md'), 'hallo')
    await until(() => events.includes('add neu.md'))
    fs.writeFileSync(path.join(root, 'alt.md'), 'eins und zwei')
    await until(() => events.includes('change alt.md'))
    fs.rmSync(path.join(root, 'alt.md'))
    await until(() => events.includes('unlink alt.md'))
    expect(events).toEqual(expect.arrayContaining(['add neu.md', 'change alt.md', 'unlink alt.md']))
    expect(events).not.toContain('add alt.md')
  }, 20000)

  it('meldet nichts für den Anfangsstand und nichts für versteckte Pfade', async () => {
    await start(() => {
      fs.mkdirSync(path.join(root, 'Ordner'))
      fs.writeFileSync(path.join(root, 'Ordner', 'a.md'), 'a')
    })
    fs.mkdirSync(path.join(root, '.mindgraph'))
    fs.writeFileSync(path.join(root, '.mindgraph', 'x.bak'), 'x')
    fs.writeFileSync(path.join(root, 'Ordner', 'b.md'), 'b')
    await until(() => events.includes(`add ${path.join('Ordner', 'b.md')}`))
    expect(events).toEqual([`add ${path.join('Ordner', 'b.md')}`])
  }, 20000)

  it('meldet einen hereingeschobenen Ordner samt Inhalt und sein Verschwinden', async () => {
    const outside = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mg-watch-out-')))
    try {
      fs.mkdirSync(path.join(outside, 'Paket', 'Tief'), { recursive: true })
      fs.writeFileSync(path.join(outside, 'Paket', 'eins.md'), '1')
      fs.writeFileSync(path.join(outside, 'Paket', 'Tief', 'zwei.md'), '2')
      await start()
      fs.renameSync(path.join(outside, 'Paket'), path.join(root, 'Paket'))
      const inner = `add ${path.join('Paket', 'Tief', 'zwei.md')}`
      await until(() => events.includes(inner))
      expect(events).toEqual(expect.arrayContaining([
        'addDir Paket', `add ${path.join('Paket', 'eins.md')}`, `addDir ${path.join('Paket', 'Tief')}`, inner
      ]))
      expect(events.indexOf('addDir Paket')).toBe(0)

      events.length = 0
      fs.renameSync(path.join(root, 'Paket'), path.join(outside, 'Paket'))
      await until(() => events.includes('unlinkDir Paket'))
      expect(events).toEqual(expect.arrayContaining([
        `unlink ${path.join('Paket', 'eins.md')}`, `unlink ${path.join('Paket', 'Tief', 'zwei.md')}`,
        `unlinkDir ${path.join('Paket', 'Tief')}`, 'unlinkDir Paket'
      ]))
      expect(events[events.length - 1]).toBe('unlinkDir Paket')
    } finally {
      fs.rmSync(outside, { recursive: true, force: true })
    }
  }, 20000)

  it('hält unabhängig von der Dateizahl keinen Zeiger je Datei offen', async () => {
    const openFds = (): number => fs.readdirSync('/dev/fd').length
    const before = openFds()
    await start(() => {
      for (let d = 0; d < 10; d++) {
        fs.mkdirSync(path.join(root, `o${d}`))
        for (let f = 0; f < 60; f++) fs.writeFileSync(path.join(root, `o${d}`, `n${f}.md`), 'x')
      }
    })
    expect(openFds() - before).toBeLessThan(20)
  }, 20000)
})
