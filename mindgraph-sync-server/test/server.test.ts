/** Der Server übersteht ungültige Nachrichten; echte Verbindung, eigener Prozess. */
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { WebSocket } from 'ws'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-server-ws-'))
const freePort = (): Promise<number> => new Promise(resolve => {
  const probe = net.createServer().listen(0, '127.0.0.1', () => {
    const { port } = probe.address() as net.AddressInfo
    probe.close(() => resolve(port))
  })
})

test('ungültige Nachrichten beenden den Prozess nicht, gültige funktionieren weiter', async () => {
  const port = await freePort()
  const server = spawn(process.execPath, [require.resolve('tsx/cli'), path.join(__dirname, '../src/server.ts')], {
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DB_PATH: path.join(dir, 's.db'), REQUIRE_ACTIVATION: 'false' }
  })
  after(() => { server.kill(); fs.rmSync(dir, { recursive: true, force: true }) })
  for (let i = 0; i < 100; i++) {
    if (await fetch(`http://127.0.0.1:${port}/health`).then(r => r.ok, () => false)) break
    await new Promise(r => setTimeout(r, 100))
  }
  const ws = new WebSocket(`ws://127.0.0.1:${port}`)
  await new Promise(r => ws.once('open', r))
  const ask = (raw: unknown): Promise<Record<string, unknown>> => new Promise((resolve, reject) => {
    ws.once('message', d => resolve(JSON.parse(String(d))))
    ws.once('close', () => reject(new Error('Verbindung beendet')))
    ws.send(typeof raw === 'string' ? raw : JSON.stringify(raw))
  })
  const vaultId = 'mg-1111-2222-3333-4444'
  for (const raw of ['null', '123', '[]', '"x"', 'kaputt', { type: 'register', vaultId: {} }, { type: 'register', vaultId: 1 }, { type: {} }]) {
    assert.equal((await ask(raw)).type, 'error')
  }
  assert.equal((await ask({ type: 'register', vaultId })).type, 'registered')
  const upload = { type: 'upload', vaultId, path: 'p', originalPath: 'a.md', iv: 'AA==', tag: 'AA==', data: 'AAAA' }
  for (const falsch of [{ path: {} }, { originalPath: 'a'.repeat(5000) }, { size: -1 }, { size: '1' }, { data: 5 }]) {
    assert.equal((await ask({ ...upload, ...falsch })).type, 'error')
  }
  for (const type of ['download', 'delete', 'restore-file', 'report-unreadable']) {
    assert.equal((await ask({ type, vaultId, path: {}, hash: 'x' })).type, 'error')
  }
  // Gemessene statt gemeldete Größe, auch ohne Prüfsumme.
  assert.equal((await ask({ ...upload, size: 1, hash: '' })).type, 'ack')
  const manifest = await ask({ type: 'get-manifest', vaultId })
  assert.equal((manifest.files as Record<string, { size: number }>)['a.md'].size, 3)
  // Codex F52: Änderungszeit vor 1970.
  assert.equal((await ask({ ...upload, path: 'alt', originalPath: 'alt.md', modifiedAt: -86_400_000 })).type, 'ack')

  // Codex F51: eine zweite Verbindung überschreibt, ohne nachgesehen zu haben.
  const connect = async (): Promise<(m: object) => Promise<Record<string, any>>> => {
    const c = new WebSocket(`ws://127.0.0.1:${port}`)
    await new Promise(r => c.once('open', r))
    after(() => c.close())
    const send = (m: object): Promise<Record<string, any>> => new Promise(resolve => {
      const onMessage = (d: unknown): void => {
        const answer = JSON.parse(String(d))
        if (answer.type === 'notify') return
        c.off('message', onMessage); resolve(answer)
      }
      c.on('message', onMessage); c.send(JSON.stringify({ vaultId, ...m }))
    })
    await send({ type: 'register' })
    return send
  }
  const A = await connect(), B = await connect()
  const put = (text: string, p = 'n.md'): object => ({ type: 'upload', path: p, originalPath: p, iv: 'AA==', tag: 'AA==', data: Buffer.from(text).toString('base64'), hash: text, size: text.length })
  const kept = async (): Promise<string[]> => (await A({ type: 'get-deleted-files' })).files.map((f: { originalPath: string; size: number }) => `${f.originalPath}:${f.size}`)
  await A({ type: 'get-manifest' }); await A(put('N')); await A(put('NN'))
  assert.deepEqual(await kept(), [], 'eigenes Weiterschreiben hebt nichts auf')
  await B(put('YYY'))
  assert.deepEqual(await kept(), ['n.md:2'], 'nie nachgesehen')
  await A({ type: 'get-manifest' }); await A(put('AAAA'))
  assert.deepEqual(await kept(), ['n.md:2'], 'Manifest gesehen')
  await B({ type: 'download', path: 'n.md' }); await B(put('BBBBB'))
  assert.deepEqual(await kept(), ['n.md:2'], 'Fassung geladen')
  await A(put('AAAAAA'))
  assert.deepEqual((await kept()).sort(), ['n.md:2', 'n.md:5'], 'gleichzeitig: Manifest älter als die Fassung')
  await A(put('1', '.mindgraph/emails.json')); await B(put('2', '.mindgraph/emails.json'))
  assert.equal((await kept()).length, 2, 'App-Daten nicht')
  ws.removeAllListeners('close'); ws.close()
})
