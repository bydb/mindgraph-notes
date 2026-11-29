// Baustein „n8n-Webhook auslösen“: sendet nur nach einer in DIESEM Lauf entschiedenen Freigabe,
// nur den freigegebenen Text (dazu Lauf-Kennung, Ablaufname, Idempotenz-Kennung), nie Mailinhalt.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import * as path from 'path'
import * as fs from 'fs/promises'
import { tmpdir } from 'os'
import { runWorkflow, type RunnerServices } from './runner'
import { createWebhookTargetStore } from './webhookTargets'
import { normalizeWebhookInput, webhookBody, webhookTargetIdFromName, isValidWebhookTargetId } from '../../shared/webhookTargets'
import { validateWorkflow } from '../../shared/workflow/validation'
import { buildRunRecord } from '../../shared/workflow/runRecord'
import type { Workflow } from '../../shared/workflow/model'
import type { StepObservation } from '../../shared/workflow/runRecord'
import * as http from 'http'
import type { AddressInfo } from 'net'
import { sendWebhook, WebhookError } from './webhookSend'
import { createMcpFetch } from '../mcp/httpFetch'

const SECRET_MAIL = 'Interner Mailtext mit Kontonummer GEHEIM-1234'

function services(overrides: Partial<RunnerServices> = {}): RunnerServices {
  return {
    resolveModel: () => 'm', isHardLocked: () => false, isCloudModel: () => false, isModuleActive: () => true,
    ollamaGenerate: async () => 'Entwurf', matchProject: async () => null, loadProjectContext: async () => '',
    ragRetrieve: async () => ({ contextText: '', chunkCount: 0 }), createNote: vi.fn(async () => 'x.md'), appendNote: async () => 'x.md',
    searchNotes: async () => [], createTask: vi.fn(async () => 'a.md'),
    callWebhook: vi.fn(async () => ({ status: 200, body: '{"ticket":"T-42"}', origin: 'https://n8n.example', targetName: 'n8n Tickets' })),
    ...overrides
  }
}

// Zeitplan → Freigabe → Webhook → Notiz
const WF: Workflow = {
  id: 'wf-wh', name: 'Ticket anlegen', version: 1, createdAt: 'x', updatedAt: 'y',
  nodes: [
    { id: 't', actionId: 'schedule.timer', position: { x: 0, y: 0 }, config: {} },
    { id: 'ok', actionId: 'human.approve', position: { x: 1, y: 0 }, config: {} },
    { id: 'wh', actionId: 'n8n.webhook', position: { x: 2, y: 0 }, config: { target: 'wh-n8n-tickets' } },
    { id: 'note', actionId: 'notes.create', position: { x: 3, y: 0 }, config: { folder: 'Z', title: 'T' } }
  ],
  edges: [
    { id: 'e1', fromNodeId: 't', fromPortId: 'text', toNodeId: 'ok', toPortId: 'text' },
    { id: 'e2', fromNodeId: 'ok', fromPortId: 'text', toNodeId: 'wh', toPortId: 'text' },
    { id: 'e3', fromNodeId: 'wh', fromPortId: 'text', toNodeId: 'note', toPortId: 'text' }
  ]
}

describe('Webhook im Lauf', () => {
  it('vor der Freigabe wird nichts gesendet; danach genau einmal, mit freigegebenem Text und Idempotenz-Kennung', async () => {
    const svc = services()
    let snap: Record<string, Record<string, unknown>> = {}
    const r1 = await runWorkflow(WF, { mode: 'execute', trigger: 'manual', seed: { text: 'Bitte Ticket für Raum 12' }, services: svc, runId: 'run-1-wh0001', onPause: s => { snap = s.outputs } })
    expect(r1.status).toBe('waiting')
    expect(svc.callWebhook).not.toHaveBeenCalled()
    const r2 = await runWorkflow(WF, { mode: 'execute', trigger: 'manual', seed: null, services: svc, runId: 'run-1-wh0001',
      resume: { outputs: snap, steps: r1.steps, startedAt: r1.startedAt, approval: { nodeId: 'ok', port: 'text', value: 'Ticket für Raum 14', decision: 'edited' } } })
    expect(r2.status).toBe('success')
    expect(svc.callWebhook).toHaveBeenCalledTimes(1)
    const [target, body, key] = (svc.callWebhook as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(target).toBe('wh-n8n-tickets')
    expect(key).toBe('run-1-wh0001:wh')
    expect(JSON.parse(body)).toEqual({ text: 'Ticket für Raum 14', lauf: 'run-1-wh0001', ablauf: 'Ticket anlegen', idempotenz: 'run-1-wh0001:wh' })
    // Die Antwort geht weiter.
    expect((svc.createNote as ReturnType<typeof vi.fn>).mock.calls[0][2]).toBe('{"ticket":"T-42"}')
    expect(r2.steps.find(s => s.nodeId === 'wh')?.log[0]).toMatch(/An „n8n Tickets“ \(https:\/\/n8n.example\) gesendet — Antwort 200/)
  })

  it('ohne entschiedene Freigabe im Lauf (am Fenster vorbei verdrahtet): der Runner sendet nicht', async () => {
    const bypass: Workflow = { ...WF, nodes: WF.nodes.filter(n => n.id !== 'ok'), edges: [{ id: 'x', fromNodeId: 't', fromPortId: 'text', toNodeId: 'wh', toPortId: 'text' }] }
    const svc = services()
    const r = await runWorkflow(bypass, { mode: 'execute', trigger: 'manual', seed: { text: 'x' }, services: svc })
    expect(r.status).toBe('failed')
    expect(r.error).toMatch(/direkt aus einer Freigabe/)
    expect(svc.callWebhook).not.toHaveBeenCalled()
  })

  it('eine Freigabe in einem anderen Zweig zählt nicht', async () => {
    const other: Workflow = {
      ...WF,
      nodes: [...WF.nodes, { id: 't2', actionId: 'schedule.timer', position: { x: 0, y: 1 }, config: {} }],
      edges: [WF.edges[0], { id: 'x', fromNodeId: 't2', fromPortId: 'text', toNodeId: 'wh', toPortId: 'text' }, WF.edges[2],
        { id: 'y', fromNodeId: 'ok', fromPortId: 'text', toNodeId: 'note', toPortId: 'text' }]
    }
    const svc = services()
    const r = await runWorkflow(other, { mode: 'execute', trigger: 'manual', seed: { text: 'x' }, services: svc })
    // Der Webhook-Zweig kommt vor oder nach dem Halt — gesendet wird in keinem Fall.
    expect(svc.callWebhook).not.toHaveBeenCalled()
    expect(['failed', 'waiting']).toContain(r.status)
  })

  it('Fehler des Dienstes stoppen den Lauf mit Meldung', async () => {
    const svc = services({ callWebhook: async () => { throw new Error('Webhook „n8n Tickets“: keine Antwort innerhalb von 60 s. Ob der Ablauf beim Dienst gestartet wurde, ist unbekannt — nicht ungeprüft wiederholen.') } })
    let snap: Record<string, Record<string, unknown>> = {}
    const r1 = await runWorkflow(WF, { mode: 'execute', trigger: 'manual', seed: { text: 'x' }, services: svc, onPause: s => { snap = s.outputs } })
    const r2 = await runWorkflow(WF, { mode: 'execute', trigger: 'manual', seed: null, services: svc, runId: r1.id, resume: { outputs: snap, steps: r1.steps, startedAt: r1.startedAt, approval: { nodeId: 'ok', port: 'text', value: 'x', decision: 'approved' } } })
    expect(r2.status).toBe('failed')
    expect(r2.error).toMatch(/nicht ungeprüft wiederholen/)
    expect(svc.createNote).not.toHaveBeenCalled()
  })

  it('Protokoll: Ziel, Origin, Status — kein Inhalt', async () => {
    const obs: StepObservation[] = []
    let snap: Record<string, Record<string, unknown>> = {}
    const svc = services()
    const r1 = await runWorkflow(WF, { mode: 'execute', trigger: 'manual', seed: { text: 'x' }, services: svc, onPause: s => { snap = s.outputs } })
    const r2 = await runWorkflow(WF, { mode: 'execute', trigger: 'manual', seed: null, services: svc, runId: r1.id, observe: o => { obs.push(o) },
      resume: { outputs: snap, steps: r1.steps, startedAt: r1.startedAt, approval: { nodeId: 'ok', port: 'text', value: 'Ticket für Raum 14', decision: 'edited' } } })
    const rec = buildRunRecord({ workflow: WF, run: r2, observations: obs, sha256: t => `s${t.length}`, hmac: t => `h${t.length}` })
    expect(rec.steps.find(s => s.nodeId === 'wh')?.external).toEqual({ targetId: 'wh-n8n-tickets', target: 'n8n Tickets', origin: 'https://n8n.example', status: 200 })
    expect(JSON.stringify(rec)).not.toContain('Raum 14')
    expect(JSON.stringify(rec)).not.toContain('T-42')
  })
})

describe('Ablaufprüfung', () => {
  it('Webhook ohne Freigabe davor oder ohne Ziel ist ein Fehler', () => {
    expect(validateWorkflow(WF).issues.filter(i => i.nodeId === 'wh')).toEqual([])
    const noApproval: Workflow = { ...WF, nodes: WF.nodes.filter(n => n.id !== 'ok'), edges: [{ id: 'x', fromNodeId: 't', fromPortId: 'text', toNodeId: 'wh', toPortId: 'text' }, WF.edges[2]] }
    expect(validateWorkflow(noApproval).issues.some(i => i.level === 'error' && i.nodeId === 'wh' && /direkt aus einer Freigabe/.test(i.message))).toBe(true)
    const noTarget: Workflow = { ...WF, nodes: WF.nodes.map(n => (n.id === 'wh' ? { ...n, config: {} } : n)) }
    expect(validateWorkflow(noTarget).issues.some(i => i.level === 'error' && i.nodeId === 'wh' && /Ziel wählen/.test(i.message))).toBe(true)
  })
})

describe('Regeln für Ziele und Körper', () => {
  it('Körper: freigegebener Text, Lauf, Ablauf, Idempotenz; von der Mail nur Kennung und Absender', () => {
    const { body, idempotencyKey } = webhookBody({ text: 'T', runId: 'run-1-a', workflowName: 'W', nodeId: 'wh', email: { id: 'm-1', from: 'a@b.de' } })
    expect(idempotencyKey).toBe('run-1-a:wh')
    expect(JSON.parse(body)).toEqual({ text: 'T', lauf: 'run-1-a', ablauf: 'W', idempotenz: 'run-1-a:wh', mail: { id: 'm-1', absender: 'a@b.de' } })
    expect(body).not.toContain(SECRET_MAIL)
  })
  it('Eingabe: Name, gültige Adresse, keine Zugangsdaten in der Adresse, Kopfzeile nur vollständig und sauber', () => {
    expect(normalizeWebhookInput({ name: ' n8n  Tickets ', url: 'https://n8n.example/webhook/abc#x' })).toMatchObject({ name: 'n8n Tickets' })
    expect(normalizeWebhookInput({ name: 'a', url: 'https://n8n.example/webhook/abc#x' }).url.toString()).toBe('https://n8n.example/webhook/abc')
    expect(() => normalizeWebhookInput({ name: '', url: 'https://x.example' })).toThrow(/Namen/)
    expect(() => normalizeWebhookInput({ name: 'a', url: 'ftp://x.example' })).toThrow(/http oder https/)
    expect(() => normalizeWebhookInput({ name: 'a', url: 'https://u:p@x.example' })).toThrow(/Zugangsdaten/)
    expect(() => normalizeWebhookInput({ name: 'a', url: 'https://x.example', secretHeaderName: 'Host', secretValue: 'x' })).toThrow(/nicht erlaubt/)
    expect(() => normalizeWebhookInput({ name: 'a', url: 'https://x.example', secretHeaderName: 'Authorization' })).toThrow(/geheimen Wert/)
    expect(() => normalizeWebhookInput({ name: 'a', url: 'https://x.example', secretHeaderName: 'Authorization', secretValue: 'Bearer a\nX: b' })).toThrow(/unzulässige Zeichen/)
  })
  it('Kennungen', () => {
    expect(webhookTargetIdFromName('n8n Tickets – Österreich')).toBe('wh-n8n-tickets-osterreich')
    expect(isValidWebhookTargetId('wh-a')).toBe(true)
    for (const bad of ['../x', 'wh-', 'wh-A', 'x-a', 5]) expect(isValidWebhookTargetId(bad)).toBe(false)
  })
})

describe('Freigabe-Pflicht: Umgehungen (Prüfung F01)', () => {
  const ai = { id: 'ai', actionId: 'ollama.transformText', position: { x: 1, y: 1 }, config: { instruction: 'x' } }
  it('KI-Schritt zwischen Freigabe und Webhook: Fehler in der Prüfung, im Lauf wird nicht gesendet', async () => {
    const wf: Workflow = { ...WF, nodes: [...WF.nodes, ai], edges: [WF.edges[0], { id: 'a1', fromNodeId: 'ok', fromPortId: 'text', toNodeId: 'ai', toPortId: 'text' }, { id: 'a2', fromNodeId: 'ai', fromPortId: 'text', toNodeId: 'wh', toPortId: 'text' }, WF.edges[2]] }
    expect(validateWorkflow(wf).issues.some(i => i.level === 'error' && i.nodeId === 'wh' && /direkt aus einer Freigabe/.test(i.message))).toBe(true)
    const svc = services()
    let snap: Record<string, Record<string, unknown>> = {}
    const r1 = await runWorkflow(wf, { mode: 'execute', trigger: 'manual', seed: { text: 'x' }, services: svc, onPause: p => { snap = p.outputs } })
    const r2 = await runWorkflow(wf, { mode: 'execute', trigger: 'manual', seed: null, services: svc, runId: r1.id, resume: { outputs: snap, steps: r1.steps, startedAt: r1.startedAt, approval: { nodeId: 'ok', port: 'text', value: 'harmlos', decision: 'approved' } } })
    expect(r2.status).toBe('failed')
    expect(svc.callWebhook).not.toHaveBeenCalled()
  })
  it('zweite Verbindung auf „text“ (z. B. roher Mailtext): Fehler, nichts gesendet', async () => {
    const wf: Workflow = { ...WF, nodes: [...WF.nodes, { id: 't2', actionId: 'schedule.timer', position: { x: 0, y: 2 }, config: {} }], edges: [...WF.edges, { id: 'x', fromNodeId: 't2', fromPortId: 'text', toNodeId: 'wh', toPortId: 'text' }] }
    expect(validateWorkflow(wf).issues.some(i => i.level === 'error' && i.nodeId === 'wh' && /nur EINE Verbindung/.test(i.message))).toBe(true)
    const svc = services()
    let snap: Record<string, Record<string, unknown>> = {}
    const r1 = await runWorkflow(wf, { mode: 'execute', trigger: 'manual', seed: { text: SECRET_MAIL }, services: svc, onPause: p => { snap = p.outputs } })
    await runWorkflow(wf, { mode: 'execute', trigger: 'manual', seed: null, services: svc, runId: r1.id, resume: { outputs: snap, steps: r1.steps, startedAt: r1.startedAt, approval: { nodeId: 'ok', port: 'text', value: 'harmlos', decision: 'approved' } } })
    expect(svc.callWebhook).not.toHaveBeenCalled()
  })
  it('Mail-Eingang: gesendet werden nur Kennung und Absender', async () => {
    const svc = services()
    const wf: Workflow = { ...WF, nodes: [...WF.nodes, { id: 'mail', actionId: 'email.selectedEmail', position: { x: 0, y: 3 }, config: {} }], edges: [...WF.edges, { id: 'm', fromNodeId: 'mail', fromPortId: 'email', toNodeId: 'wh', toPortId: 'email' }] }
    expect(validateWorkflow(wf).issues.filter(i => i.level === 'error')).toEqual([])
    let snap: Record<string, Record<string, unknown>> = {}
    const seed = { email: { id: 'm-7', from: 'a@b.de', subject: 'S', body: SECRET_MAIL, date: '2026-11-29' }, text: SECRET_MAIL }
    const r1 = await runWorkflow(wf, { mode: 'execute', trigger: 'manual', seed: seed as never, services: svc, onPause: p => { snap = p.outputs } })
    await runWorkflow(wf, { mode: 'execute', trigger: 'manual', seed: null, services: svc, runId: r1.id, resume: { outputs: snap, steps: r1.steps, startedAt: r1.startedAt, approval: { nodeId: 'ok', port: 'text', value: 'Kurzfassung', decision: 'edited' } } })
    const body = (svc.callWebhook as ReturnType<typeof vi.fn>).mock.calls[0]?.[1] as string
    expect(JSON.parse(body).mail).toEqual({ id: 'm-7', absender: 'a@b.de' })
    expect(body).not.toContain('GEHEIM-1234')
  })
  it('Fehlschlag wird mit Ziel und Status protokolliert (F06)', async () => {
    const svc = services({ callWebhook: async () => { throw Object.assign(new Error('Webhook „n8n Tickets“: HTTP 500'), { external: { targetId: 'wh-n8n-tickets', target: 'n8n Tickets', origin: 'https://n8n.example', status: 500 } }) } })
    const obs: StepObservation[] = []
    let snap: Record<string, Record<string, unknown>> = {}
    const r1 = await runWorkflow(WF, { mode: 'execute', trigger: 'manual', seed: { text: 'x' }, services: svc, onPause: p => { snap = p.outputs } })
    const r2 = await runWorkflow(WF, { mode: 'execute', trigger: 'manual', seed: null, services: svc, runId: r1.id, observe: o => { obs.push(o) }, resume: { outputs: snap, steps: r1.steps, startedAt: r1.startedAt, approval: { nodeId: 'ok', port: 'text', value: 'x', decision: 'approved' } } })
    const rec = buildRunRecord({ workflow: WF, run: r2, observations: obs, sha256: t => `s${t.length}`, hmac: t => `h${t.length}` })
    expect(rec.steps.find(x => x.nodeId === 'wh')?.external?.status).toBe(500)
  })
})

describe('Ablage der Ziele', () => {
  let dir: string
  beforeEach(async () => { dir = await fs.mkdtemp(path.join(tmpdir(), 'mg-wh-')) })
  afterEach(async () => { await fs.rm(dir, { recursive: true, force: true }) })
  const box = { available: () => true, encrypt: (s: string) => Buffer.from(`enc:${Buffer.from(s).toString('base64')}`), decrypt: (b: Buffer) => Buffer.from(b.toString().replace(/^enc:/, ''), 'base64').toString() }

  it('Adresse und Geheimnis nur verschlüsselt; Liste ohne beides; entfernen räumt auf', async () => {
    const store = createWebhookTargetStore(dir, box)
    const t = await store.add({ idBase: 'wh-n8n', name: 'n8n', url: 'https://n8n.example/webhook/abc-geheim', origin: 'https://n8n.example', secretHeaderName: 'Authorization' }, 'Bearer geheim')
    const t2 = await store.add({ idBase: 'wh-n8n', name: 'n8n', url: 'https://n8n.example/webhook/def', origin: 'https://n8n.example' })
    expect(t.id).toMatch(/^wh-n8n-[0-9a-f]{8}$/)
    expect(t2.id).not.toBe(t.id)
    expect(await store.list()).toEqual([{ id: t.id, name: 'n8n', origin: 'https://n8n.example', hasSecret: true }, { id: t2.id, name: 'n8n', origin: 'https://n8n.example', hasSecret: false }])
    const index = await fs.readFile(path.join(dir, 'webhook-targets.json'), 'utf-8')
    expect(index).not.toContain('abc-geheim')
    expect(index).not.toContain('geheim"')
    const enc = (await fs.readFile(path.join(dir, 'webhook-secrets', `${t.id}.enc`))).toString()
    expect(enc).not.toContain('abc-geheim')
    expect(await store.resolve(t.id)).toMatchObject({ url: 'https://n8n.example/webhook/abc-geheim', secret: { name: 'Authorization', value: 'Bearer geheim' } })
    expect((await store.resolve(t2.id)).secret).toBeNull()
    await store.remove(t.id)
    expect(await store.get(t.id)).toBeNull()
    await expect(fs.stat(path.join(dir, 'webhook-secrets', `${t.id}.enc`))).rejects.toThrow()
    // Neu anlegen unter gleichem Namen: neue Kennung, alte bleibt tot (F09).
    const t3 = await store.add({ idBase: 'wh-n8n', name: 'n8n', url: 'https://andere.example/h', origin: 'https://andere.example' })
    expect(t3.id).not.toBe(t.id)
    expect(await store.get(t.id)).toBeNull()
    expect((await fs.readdir(dir)).filter(f => f.endsWith('.tmp'))).toEqual([])
  })
  it('fehlende verschlüsselte Datei: Klartext-Meldung ohne lokalen Pfad', async () => {
    const store = createWebhookTargetStore(dir, box)
    const x = await store.add({ idBase: 'wh-x', name: 'X', url: 'https://x.example/h', origin: 'https://x.example' })
    await fs.rm(path.join(dir, 'webhook-secrets', `${x.id}.enc`))
    const err = (await store.resolve(x.id).then(() => null, e => e)) as Error
    expect(err.message).toMatch(/nicht lesbar/)
    expect(err.message).not.toContain(dir)
  })
  it('ohne verschlüsselten Speicher nichts ablegen', async () => {
    const store = createWebhookTargetStore(dir, { ...box, available: () => false })
    await expect(store.add({ idBase: 'wh-x', name: 'x', url: 'https://x.example', origin: 'https://x.example' })).rejects.toThrow(/nicht verfügbar/)
    expect(await store.list()).toEqual([])
  })
})

describe('Versand über den echten Netzweg (Prüfung F02, F03, F07)', () => {
  let server: http.Server
  let base: string
  let lastReq: { headers: http.IncomingHttpHeaders; body: string } | null = null
  beforeEach(async () => {
    server = http.createServer((req, res) => {
      let body = ''
      req.on('data', c => { body += c })
      req.on('end', () => {
        lastReq = { headers: req.headers, body }
        const p = req.url ?? ''
        if (p === '/ok') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ticket":"T-1"}') }
        else if (p === '/redirect') { res.writeHead(302, { Location: 'http://example.com/' }); res.end() }
        else if (p.startsWith('/geheim-')) { res.writeHead(404); res.end(`{"message":"The requested webhook \\"POST ${p.slice(1)}\\" is not registered."}`) }
        else if (p === '/gross') { res.writeHead(200); res.end('x'.repeat(5000)) }
        else if (p === '/haengt-kopf') { /* nie antworten */ }
        else if (p === '/haengt-koerper') { res.writeHead(200); res.write('teil') }
        else if (p === '/504') { res.writeHead(504); res.end('gateway') }
        else { res.writeHead(500); res.end(`Fehler mit ${body}`) }
      })
    })
    await new Promise<void>(r => server.listen(0, '127.0.0.1', () => r()))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterEach(async () => { server.closeAllConnections(); await new Promise(r => server.close(r)) })
  const send = (p: string, opts: { timeoutMs?: number; maxBytes?: number; approved?: boolean } = {}) => sendWebhook({
    targetName: 'Test', url: new URL(base + p), headers: { Authorization: 'Bearer s3cr3t' }, body: '{"text":"Arbeitstext"}', idempotencyKey: 'run-1-a:wh',
    timeoutMs: opts.timeoutMs ?? 5000,
    fetchFn: createMcpFetch({ ...(opts.approved === false ? {} : { approvedPrivateOrigin: base }), maxBytes: opts.maxBytes ?? 1024 * 1024, connectTimeoutMs: opts.timeoutMs ?? 5000 })
  })
  const fail = async (p: string, opts?: Parameters<typeof send>[1]) => (await send(p, opts).then(() => null, e => e)) as WebhookError

  it('Erfolg: Antwort zurück, Idempotenz und geheime Kopfzeile auf der Leitung', async () => {
    expect(await send('/ok')).toEqual({ status: 200, body: '{"ticket":"T-1"}' })
    expect(lastReq?.headers['idempotency-key']).toBe('run-1-a:wh')
    expect(lastReq?.headers.authorization).toBe('Bearer s3cr3t')
    expect(lastReq?.headers['content-type']).toBe('application/json')
  })
  it('Weiterleitung wird nicht verfolgt, ohne MCP-Wortlaut', async () => {
    const e = await fail('/redirect')
    expect(e.message).toMatch(/leitet weiter/)
    expect(e.message).not.toMatch(/MCP/)
  })
  it('404: kein geheimer Pfad und kein Antworttext in der Meldung', async () => {
    const e = await fail('/geheim-4f1c2a')
    expect(e.status).toBe(404)
    expect(e.message).toMatch(/kein aktiver Webhook/)
    expect(e.message).not.toContain('4f1c2a')
    expect(e.message).not.toMatch(/MCP/)
  })
  it('500: kein gespiegelter Arbeitstext, Ausgang unbekannt', async () => {
    const e = await fail('/500')
    expect(e.message).not.toContain('Arbeitstext')
    expect(e.unknownOutcome).toBe(true)
  })
  it('504: Ausgang unbekannt — nicht ungeprüft wiederholen', async () => {
    expect((await fail('/504')).message).toMatch(/nicht ungeprüft wiederholen/)
  })
  it('zu große Antwort: ehrliche Meldung, nicht als Erfolg', async () => {
    const e = await fail('/gross', { maxBytes: 1000 })
    expect(e.message).toMatch(/größer als erlaubt/)
    expect(e.unknownOutcome).toBe(true)
  })
  it('keine Kopfzeilen in der Zeit: Zeitüberschreitung, Ausgang unbekannt', async () => {
    const e = await fail('/haengt-kopf', { timeoutMs: 400 })
    expect(e.message).toMatch(/keine Antwort innerhalb/)
    expect(e.message).toMatch(/nicht ungeprüft wiederholen/)
  })
  it('Kopfzeilen da, Körper hängt: Zeitüberschreitung mit Status', async () => {
    const e = await fail('/haengt-koerper', { timeoutMs: 400 })
    expect(e.message).toMatch(/hat geantwortet \(HTTP 200\)/)
    expect(e.message).toMatch(/nicht ungeprüft wiederholen/)
  })
  it('Zeitüberschreitung des Betriebssystems wird als solche gemeldet (F10)', async () => {
    const { webhookErrorText } = await import('../../shared/webhookTargets')
    expect(webhookErrorText({ targetName: 'T', raw: 'connect ETIMEDOUT 10.0.0.1:443' }).message).toMatch(/keine Antwort in der erlaubten Zeit/)
  })
  it('privates Ziel ohne Freigabe: gesperrt, nichts angekommen', async () => {
    lastReq = null
    const e = await fail('/ok', { approved: false })
    expect(e).toBeInstanceOf(WebhookError)
    expect(lastReq).toBeNull()
  })
})
