/** Gelöschte Fassungen bleiben wiederherstellbar, auch wenn ihr Pfad neu belegt wird. `npm test` */
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import Database from 'better-sqlite3'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-server-'))
const DB = path.join(dir, 'sync.db')
process.env.DB_PATH = DB
const s: typeof import('../src/storage') = require('../src/storage')

const V = 'mg-test', W = 'mg-fremd'
const h = (p: string): string => crypto.createHash('sha256').update(p).digest('hex')
const put = (p: string, c: string, v = V): void => s.storeFile(v, h(p), Buffer.from('iv'), Buffer.from('tag'), Buffer.from(c), h(c), c.length, 1, p)
const get = (p: string): string | undefined => s.getFile(V, h(p))?.encryptedData.toString()
const raw = <T>(sql: string): T => { const d = new Database(DB); try { return d.prepare(sql).get() as T } finally { d.close() } }
const exec = (sql: string): void => { const d = new Database(DB); d.exec(sql); d.close() }
const size = (): number => raw<{ total_size: number }>(`SELECT total_size FROM vault_meta WHERE vault_id='${V}'`).total_size
const heute = new Date().toISOString().slice(0, 10)

beforeEach(() => { s.initDatabase(); s.registerVault(V); s.registerVault(W) })
afterEach(() => { s.closeDatabase(); for (const f of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, f)) })

test('gelöschte Fassung überlebt den Upload und kommt neben die aktive Datei zurück', () => {
  put('D/a.md', 'YY'); s.deleteFile(V, h('D/a.md')); put('D/a.md', 'Z')
  assert.deepEqual(s.getDeletedManifest(V), {})
  const [v] = s.getDeletedFiles(V)
  assert.equal(v.originalPath, 'D/a.md'); assert.equal(v.size, 2)
  assert.equal(s.restoreFile(V, v.path), true)
  assert.equal(get('D/a.md'), 'Z')
  assert.equal(get(`D/a.restored-${heute}.md`), 'YY')
  assert.ok(s.getManifest(V)[`D/a.restored-${heute}.md`])
  assert.equal(size(), 3)
  assert.equal(s.getDeletedFiles(V).length, 0)
})

test('mehrere Fassungen bleiben einzeln erhalten; ist der Pfad frei, kommt sie an ihren Ort', () => {
  for (const c of ['1', '22', '333']) { put('a.md', c); s.deleteFile(V, h('a.md')) }
  assert.deepEqual(s.getDeletedFiles(V).map(f => f.size).sort(), [1, 2, 3])
  const erste = s.getDeletedFiles(V).find(f => f.size === 1)!
  assert.equal(s.restoreFile(V, erste.path), true)
  assert.equal(get('a.md'), '1')
  assert.deepEqual(s.getDeletedFiles(V).map(f => f.size).sort(), [2, 3])
  assert.equal(size(), 1)
  for (const f of s.getDeletedFiles(V)) assert.equal(s.restoreFile(V, f.path), true)
  assert.deepEqual(Object.values(s.getManifest(V)).map(f => f.size).sort(), [1, 2, 3])
  assert.equal(size(), 6)
})

test('unveränderte Rückkehr erscheint nicht als gelöscht, taucht nach einer Bearbeitung aber auf', () => {
  put('a.md', 'X'); s.deleteFile(V, h('a.md')); put('a.md', 'X')
  assert.equal(s.getDeletedFiles(V).length, 0)
  put('a.md', 'neu')
  assert.equal(s.getDeletedFiles(V).length, 1)
})

test('fremder Vault kommt nicht heran; Frist und Vault-Löschung räumen auf', () => {
  put('a.md', 'Y'); s.deleteFile(V, h('a.md')); put('a.md', 'Z')
  const [v] = s.getDeletedFiles(V)
  assert.equal(s.getDeletedFiles(W).length, 0)
  assert.equal(s.restoreFile(W, v.path), false)
  for (const p of ['version:', 'version:x', 'version:999', "version:1' OR 1", 'version:1e0', 'version:01', 'version: 1', 'version:-1', 'version:99999999999999999999', 1 as unknown as string]) assert.equal(s.restoreFile(V, p), false)
  exec('UPDATE deleted_versions SET deleted_at = unixepoch() - 89*86400'); assert.equal(s.purgeDeletedFiles(), 0)
  exec('UPDATE deleted_versions SET deleted_at = unixepoch() - 91*86400'); assert.equal(s.purgeDeletedFiles(), 1)
  put('b.md', 'Y'); s.deleteFile(V, h('b.md')); put('b.md', 'Z'); s.deleteVault(V)
  assert.equal(raw<{ n: number }>('SELECT count(*) n FROM deleted_versions').n, 0)
})

test('bestehende Datenbank ohne die Tabelle wird ergänzt, Inhalte bleiben', () => {
  put('a.md', 'Y'); put('b.md', 'B'); s.deleteFile(V, h('a.md')); s.closeDatabase()
  exec('DROP TABLE deleted_versions'); s.initDatabase()
  assert.equal(get('b.md'), 'B'); put('a.md', 'Z')
  assert.equal(s.getDeletedFiles(V).length, 1)
})

test('F39: wird die wiederhergestellte Datei ersetzt, ist die Fassung weiter da', () => {
  put('a.md', 'Y'); s.deleteFile(V, h('a.md')); put('a.md', 'Z')
  assert.equal(s.restoreFile(V, s.getDeletedFiles(V)[0].path), true)
  put(`a.restored-${heute}.md`, 'W')
  const [v] = s.getDeletedFiles(V)
  assert.equal(v.originalPath, 'a.md')
  assert.equal(s.restoreFile(V, v.path), true)
  assert.equal(get(`a.restored-${heute}-2.md`), 'Y'); assert.equal(get(`a.restored-${heute}.md`), 'W'); assert.equal(get('a.md'), 'Z')
})

test('F40: Vault-Löschung ist unteilbar, Reste aus einem Rückwechsel verschwinden', () => {
  put('a.md', 'Y'); s.deleteFile(V, h('a.md')); put('a.md', 'Z')
  exec(`CREATE TRIGGER stop BEFORE DELETE ON deleted_versions BEGIN SELECT RAISE(ABORT, 'nein'); END`)
  assert.throws(() => s.deleteVault(V)); assert.equal(get('a.md'), 'Z')
  exec('DROP TRIGGER stop')
  // Der alte Server löscht den Vault ohne die neue Tabelle; danach wird er neu angelegt.
  exec(`DELETE FROM files; DELETE FROM vault_meta WHERE vault_id='${V}'`)
  s.registerVault(V); s.closeDatabase(); s.initDatabase()
  assert.equal(s.getDeletedFiles(V).length, 0)
})

test('ein gewöhnlicher Neustart behält die Fassungen', () => {
  put('a.md', 'Y'); s.deleteFile(V, h('a.md')); put('a.md', 'Z'); s.closeDatabase(); s.initDatabase()
  assert.equal(s.getDeletedFiles(V).length, 1)
})

test('F41: gleicher Inhalt wird einmal aufgehoben; volle Ablage lehnt ab, statt zu verlieren', () => {
  for (let i = 0; i < 16; i++) { put('a.md', 'X'); s.deleteFile(V, h('a.md')) }
  put('a.md', 'neu')
  assert.equal(raw<{ n: number }>('SELECT count(*) n FROM deleted_versions').n, 2)
  s.deleteFile(V, h('a.md'))
  exec(`UPDATE deleted_versions SET file_size = ${s.MAX_DELETED_VERSION_BYTES}`)
  assert.throws(() => put('a.md', 'Z'), /deleted versions/)
  assert.equal(s.getDeletedFiles(V).length, 3); assert.equal(size(), 0)
})

test('F43: lange Namen bleiben auf jedem Gerät gültig', () => {
  for (const name of ['a'.repeat(240) + '.md', 'ü'.repeat(120) + '.md', 'a.' + 'b'.repeat(240)]) {
    const p = `D/${name}`
    put(p, 'Y'); s.deleteFile(V, h(p)); put(p, 'Z')
    assert.equal(s.restoreFile(V, s.getDeletedFiles(V)[0].path), true)
  }
  const names = Object.keys(s.getManifest(V)).filter(p => p.includes('.restored-'))
  assert.equal(names.length, 3)
  for (const p of names) { assert.ok(Buffer.byteLength(path.basename(p)) <= 255); assert.match(p, /^D\/.+\.restored-[\d-]+(\.md)?$/) }
})

test('F44: eine verstellte Serveruhr kostet keine Fassung', () => {
  put('a.md', 'Y'); s.deleteFile(V, h('a.md')); put('a.md', 'Z')
  exec('UPDATE vault_meta SET created_at = created_at + 100'); s.closeDatabase(); s.initDatabase()
  assert.equal(s.getDeletedFiles(V).length, 1)
})

test('F45: eine beschädigte jüngere Kopie verdrängt die intakte ältere nicht, und umgekehrt', () => {
  for (const kaputt of [0, 1]) {
    const p = `n${kaputt}.md`
    for (const i of [0, 1]) {
      put(p, 'Y')
      if (i === kaputt) exec(`UPDATE files SET auth_tag = x'00' WHERE original_path = '${p}'`)
      s.deleteFile(V, h(p))
    }
    put(p, 'W')
    const tags = s.getDeletedFiles(V).filter(f => f.originalPath === p).map(f => raw<{ t: string }>(`SELECT hex(auth_tag) t FROM deleted_versions WHERE id = ${f.path.slice(8)}`).t)
    assert.deepEqual(tags.sort(), ['00', Buffer.from('tag').toString('hex')].sort())
  }
})

test('F45: ist die wiederhergestellte Kopie unlesbar, bleibt die andere erreichbar', () => {
  for (let i = 0; i < 2; i++) { put('a.md', 'Y'); s.deleteFile(V, h('a.md')) }
  put('a.md', 'W')
  const [x, y] = s.getDeletedFiles(V)
  assert.equal(s.restoreFile(V, x.path), true)
  assert.equal(s.reportUnreadable(V, h(`a.restored-${heute}.md`), h('Y')), 'noted')
  assert.ok(s.getDeletedFiles(V).some(f => f.path === y.path))
  assert.equal(s.restoreFile(V, y.path), true)
  assert.equal(get(`a.restored-${heute}-2.md`), 'Y')
})

test('F46: wiederholte Anfragen erzeugen keine weiteren Kopien, die Vault-Grenze gilt', () => {
  put('a.md', 'Y'); s.deleteFile(V, h('a.md')); put('a.md', 'Z')
  const [v] = s.getDeletedFiles(V)
  exec('UPDATE vault_meta SET total_size = 5368709120')
  assert.throws(() => s.restoreFile(V, v.path), /storage limit/)
  assert.equal(s.getDeletedFiles(V).length, 1)
  exec('UPDATE vault_meta SET total_size = 1')
  for (let i = 0; i < 3; i++) assert.equal(s.restoreFile(V, v.path), true)
  assert.equal(Object.keys(s.getManifest(V)).length, 2); assert.equal(size(), 2)
})

test('F47: bei voller Ablage kommt die Fassung daneben', () => {
  put('a.md', 'Y'); s.deleteFile(V, h('a.md')); put('a.md', 'ZZ')
  const [v] = s.getDeletedFiles(V)
  s.deleteFile(V, h('a.md'))
  exec(`INSERT INTO deleted_versions (vault_id, file_path, original_path, file_hash, file_size, modified_at, deleted_at, iv, auth_tag, encrypted_data) VALUES ('${V}','f','f','f',${s.MAX_DELETED_VERSION_BYTES} - 1,1,unixepoch(),x'00',x'00',x'00')`)
  assert.equal(s.restoreFile(V, v.path), true)
  assert.equal(get(`a.restored-${heute}.md`), 'Y')
  assert.ok(s.getDeletedFiles(V).some(f => f.size === 2))
})

test('agy F01: ein riesiger Name blockiert den Server nicht', () => {
  const p = 'a'.repeat(500_000) + '.md'
  put(p, 'Y'); s.deleteFile(V, h(p)); put(p, 'Z')
  const start = Date.now()
  assert.equal(s.restoreFile(V, s.getDeletedFiles(V)[0].path), true)
  assert.ok(Date.now() - start < 500)
})

test('F51: Überschriebenes füllt höchstens die halbe Ablage und blockiert nie einen Upload', () => {
  const ueber = (c: string): void => s.storeFile(V, h('a.md'), Buffer.from('iv'), Buffer.from('tag'), Buffer.from(c), h(c), c.length, 1, 'a.md', true)
  put('a.md', 'Y'); ueber('ZZ')
  assert.deepEqual(s.getDeletedFiles(V).map(f => f.size), [1]); assert.equal(size(), 2)
  exec(`UPDATE deleted_versions SET file_size = ${s.MAX_DELETED_VERSION_BYTES / 2}`)
  ueber('WWW')
  assert.equal(get('a.md'), 'WWW'); assert.equal(s.getDeletedFiles(V).length, 1); assert.equal(size(), 3)
})
