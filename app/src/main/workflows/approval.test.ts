// Freigabe mitten im Ablauf: Der Lauf hält am Baustein „Freigabe“ an, legt den Zwischenstand ab
// und läuft nach der Entscheidung nur mit den RESTLICHEN Schritten weiter — mit dem freigegebenen
// (ggf. geänderten) Text. Erledigte Schritte laufen nicht erneut.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import * as path from 'path'
import * as fs from 'fs/promises'
import { tmpdir } from 'os'
import { runWorkflow, type RunnerServices } from './runner'
import { savePendingRun, readPendingRun, deletePendingRun, listPendingRuns, approvalDeadline, APPROVAL_DAYS, claimPendingRun, releaseClaim, takeOrphanClaims, unclaimPendingRun } from './pendingRuns'
import { validateWorkflow } from '../../shared/workflow/validation'
import { buildRunRecord } from '../../shared/workflow/runRecord'
import { simulateWorkflow } from '../../shared/workflow/simulation'
import type { Workflow } from '../../shared/workflow/model'

const validatePath = (base: string, rel: string): string => {
  const abs = path.resolve(base, rel)
  if (!abs.startsWith(path.resolve(base) + path.sep)) throw new Error('außerhalb des Vaults')
  return abs
}

function services(overrides: Partial<RunnerServices> = {}): RunnerServices {
  return {
    resolveModel: () => 'qwen3.8:27b-mlx',
    isHardLocked: () => false,
    isCloudModel: () => false,
    isModuleActive: () => true,
    ollamaGenerate: vi.fn(async () => 'Entwurf: Wir bestätigen den Termin am Montag.'),
    matchProject: async () => null,
    loadProjectContext: async () => '',
    ragRetrieve: async () => ({ contextText: '', chunkCount: 0 }),
    createNote: vi.fn(async (folder: string) => `${folder}/Notiz.md`),
    appendNote: async () => 'Ziel/Notiz.md',
    searchNotes: async () => [],
    createTask: vi.fn(async () => 'Inbox/Aufgaben.md'),
    ...overrides
  }
}

// Aufgabe → Zusammenfassung (Modell) → Freigabe → Notiz anlegen
const WF: Workflow = {
  id: 'wf-frei', name: 'Mit Freigabe', version: 1, createdAt: 'x', updatedAt: 'y',
  nodes: [
    { id: 'n_due', actionId: 'tasks.dueSoon', position: { x: 0, y: 0 }, config: {} },
    { id: 'n_sum', actionId: 'ollama.summarize', position: { x: 1, y: 0 }, config: {} },
    { id: 'n_ok', actionId: 'human.approve', position: { x: 2, y: 0 }, config: {} },
    { id: 'n_note', actionId: 'notes.create', position: { x: 3, y: 0 }, config: { folder: 'Ziel', title: 'Ergebnis' } }
  ],
  edges: [
    { id: 'e1', fromNodeId: 'n_due', fromPortId: 'text', toNodeId: 'n_sum', toPortId: 'text' },
    { id: 'e2', fromNodeId: 'n_sum', fromPortId: 'text', toNodeId: 'n_ok', toPortId: 'text' },
    { id: 'e3', fromNodeId: 'n_ok', fromPortId: 'text', toNodeId: 'n_note', toPortId: 'text' }
  ]
}

async function pause(svc: RunnerServices, trigger: 'manual' | 'event-task' = 'manual') {
  let snapshot: Record<string, Record<string, unknown>> = {}
  let aiLastModel: string | null = null
  const run = await runWorkflow(WF, { mode: 'execute', trigger, seed: { text: 'Termin bestätigen' }, services: svc, runId: 'run-1795900000000-frei01', onPause: s => { snapshot = s.outputs; aiLastModel = s.aiLastModel }, approvalExpiresAt: '2026-12-13T10:00:00.000Z' })
  return { run, snapshot, aiLastModel }
}

describe('Freigabe im Runner', () => {
  it('hält an der Freigabe an: nichts danach läuft, der Text liegt vor', async () => {
    const svc = services()
    const { run, snapshot } = await pause(svc)
    expect(run.status).toBe('waiting')
    expect(run.finishedAt).toBeUndefined()
    expect(run.waiting).toEqual({ nodeId: 'n_ok', label: 'Freigabe (hält an)', port: 'text', value: 'Entwurf: Wir bestätigen den Termin am Montag.', expiresAt: '2026-12-13T10:00:00.000Z' })
    expect(run.steps.map(s => [s.nodeId, s.status])).toEqual([['n_due', 'success'], ['n_sum', 'success'], ['n_ok', 'success']])
    expect(svc.createNote).not.toHaveBeenCalled()
    expect(Object.keys(snapshot).sort()).toEqual(['n_due', 'n_sum'])
    // Von Hand gestartet: keine Aufgabe.
    expect(svc.createTask).not.toHaveBeenCalled()
  })

  it('aus einem Auslöser: der Runner legt KEINE Aufgabe an — das macht der Main nach dem Ablegen (F14)', async () => {
    const svc = services()
    const { run } = await pause(svc, 'event-task')
    expect(run.status).toBe('waiting')
    expect(svc.createTask).not.toHaveBeenCalled()
  })

  it('Fortsetzen: erledigte Schritte laufen NICHT erneut, der freigegebene Text geht weiter', async () => {
    const first = services()
    const { run, snapshot, aiLastModel } = await pause(first)
    expect(aiLastModel).toBe('qwen3.8:27b-mlx')
    const second = services()
    const done = await runWorkflow(WF, {
      mode: 'execute', trigger: 'manual', seed: { text: 'Termin bestätigen' }, services: second, runId: run.id,
      resume: { outputs: snapshot, steps: run.steps, startedAt: run.startedAt, aiLastModel, approval: { nodeId: 'n_ok', port: 'text', value: 'Geänderter Text', decision: 'edited' } }
    })
    expect(done.status).toBe('success')
    expect(done.id).toBe(run.id)
    expect(done.startedAt).toBe(run.startedAt)
    // Kein zweiter Modellaufruf, die Notiz bekommt den GEÄNDERTEN Text.
    expect(second.ollamaGenerate).not.toHaveBeenCalled()
    expect(second.createNote).toHaveBeenCalledTimes(1)
    expect((second.createNote as ReturnType<typeof vi.fn>).mock.calls[0][2]).toBe('Geänderter Text')
    // KI-Kennzeichnung bleibt: das Modell vor dem Anhalten stempelt die Notiz danach (F10).
    expect((second.createNote as ReturnType<typeof vi.fn>).mock.calls[0][3]).toBe('qwen3.8:27b-mlx')
    expect(done.approval).toMatchObject({ nodeId: 'n_ok', decision: 'edited' })
    expect(done.steps.map(s => s.nodeId)).toEqual(['n_due', 'n_sum', 'n_ok', 'n_note'])
    expect(done.steps.filter(s => s.nodeId === 'n_ok')).toHaveLength(1)
  })

  it('Sperren gelten beim Fortsetzen neu: ein inzwischen gesperrtes Modell stoppt die restlichen Schritte', async () => {
    const wf: Workflow = { ...WF, nodes: WF.nodes.map(n => (n.id === 'n_note' ? { ...n, actionId: 'ollama.summarize', config: {} } : n)) }
    const { run, snapshot } = await pause(services())
    const locked = services({ isHardLocked: () => true })
    const done = await runWorkflow(wf, {
      mode: 'execute', trigger: 'manual', seed: null, services: locked, runId: run.id,
      resume: { outputs: snapshot, steps: run.steps, startedAt: run.startedAt, approval: { nodeId: 'n_ok', port: 'text', value: 'x', decision: 'approved' } }
    })
    expect(done.status).toBe('failed')
    expect(done.error).toMatch(/gesperrt/)
    expect(done.approval?.decision).toBe('approved')
  })

  it('ohne Text am Eingang: der Lauf scheitert mit Erklärung statt leer anzuhalten', async () => {
    const svc = services({ ollamaGenerate: async () => '   ' })
    const { run } = await pause(svc)
    expect(run.status).toBe('failed')
    expect(run.error).toMatch(/kein Text vor/)
  })

  it('Entwurf → Freigabe → Notiz (Text): der freigegebene Entwurf kommt an, keine leere Notiz (F11)', async () => {
    const wf: Workflow = {
      ...WF,
      nodes: [WF.nodes[0], { id: 'n_rep', actionId: 'ollama.generateReply', position: { x: 1, y: 0 }, config: {} }, WF.nodes[2], WF.nodes[3]],
      edges: [
        { id: 'e1', fromNodeId: 'n_due', fromPortId: 'text', toNodeId: 'n_rep', toPortId: 'text' },
        { id: 'e2', fromNodeId: 'n_rep', fromPortId: 'draft', toNodeId: 'n_ok', toPortId: 'draft' },
        { id: 'e3', fromNodeId: 'n_ok', fromPortId: 'text', toNodeId: 'n_note', toPortId: 'text' }
      ]
    }
    // Die Kette über die Freigabe ist gültig (der Testauslöser selbst passt nicht zur Antwort-Vorlage).
    expect(validateWorkflow(wf).issues.filter(i => i.nodeId === 'n_ok' || i.nodeId === 'n_note' || i.edgeId === 'e2' || i.edgeId === 'e3')).toEqual([])
    let snapshot: Record<string, Record<string, unknown>> = {}
    const run = await runWorkflow(wf, { mode: 'execute', trigger: 'manual', seed: { text: 'x' }, services: services(), onPause: s => { snapshot = s.outputs } })
    expect(run.waiting?.port).toBe('draft')
    expect(run.waiting?.value).toMatch(/Montag/)
    const svc = services()
    await runWorkflow(wf, { mode: 'execute', trigger: 'manual', seed: null, services: svc, runId: run.id, resume: { outputs: snapshot, steps: run.steps, startedAt: run.startedAt, approval: { nodeId: 'n_ok', port: 'draft', value: run.waiting!.value, decision: 'approved' } } })
    expect((svc.createNote as ReturnType<typeof vi.fn>).mock.calls[0][2]).toMatch(/Montag/)
  })

  it('beide Eingänge verbunden, Text leer: der Entwurf wird genommen statt abzubrechen (F11)', async () => {
    const wf: Workflow = {
      ...WF,
      nodes: [WF.nodes[0], { id: 'n_rep', actionId: 'ollama.generateReply', position: { x: 1, y: 0 }, config: {} }, { id: 'n_empty', actionId: 'ollama.transformText', position: { x: 1, y: 1 }, config: {} }, WF.nodes[2], WF.nodes[3]],
      edges: [
        { id: 'e1', fromNodeId: 'n_due', fromPortId: 'text', toNodeId: 'n_rep', toPortId: 'text' },
        { id: 'e1b', fromNodeId: 'n_due', fromPortId: 'text', toNodeId: 'n_empty', toPortId: 'text' },
        { id: 'e2', fromNodeId: 'n_rep', fromPortId: 'draft', toNodeId: 'n_ok', toPortId: 'draft' },
        { id: 'e2b', fromNodeId: 'n_empty', fromPortId: 'text', toNodeId: 'n_ok', toPortId: 'text' },
        { id: 'e3', fromNodeId: 'n_ok', fromPortId: 'text', toNodeId: 'n_note', toPortId: 'text' }
      ]
    }
    let call = 0
    const svc = services({ ollamaGenerate: async () => (++call === 1 ? 'Entwurf A' : '   ') })
    const run = await runWorkflow(wf, { mode: 'execute', trigger: 'manual', seed: { text: 'x' }, services: svc })
    expect(run.status).toBe('waiting')
    expect(run.waiting?.port).toBe('draft')
  })

  it('zwei Freigaben: nach der ersten hält der Lauf an der zweiten erneut an und kennt die erste (F09)', async () => {
    const wf: Workflow = {
      ...WF,
      nodes: [...WF.nodes.slice(0, 3), { id: 'n_ok2', actionId: 'human.approve', position: { x: 3, y: 1 }, config: {} }, WF.nodes[3]],
      edges: [WF.edges[0], WF.edges[1],
        { id: 'e3', fromNodeId: 'n_ok', fromPortId: 'text', toNodeId: 'n_ok2', toPortId: 'text' },
        { id: 'e4', fromNodeId: 'n_ok2', fromPortId: 'text', toNodeId: 'n_note', toPortId: 'text' }]
    }
    let snap: Record<string, Record<string, unknown>> = {}
    const r1 = await runWorkflow(wf, { mode: 'execute', trigger: 'manual', seed: { text: 'x' }, services: services(), onPause: s => { snap = s.outputs } })
    expect(r1.waiting?.nodeId).toBe('n_ok')
    let snap2: Record<string, Record<string, unknown>> = {}
    const r2 = await runWorkflow(wf, { mode: 'execute', trigger: 'manual', seed: null, services: services(), runId: r1.id, onPause: s => { snap2 = s.outputs },
      resume: { outputs: snap, steps: r1.steps, startedAt: r1.startedAt, approval: { nodeId: 'n_ok', port: 'text', value: 'Erste Freigabe', decision: 'edited' } } })
    expect(r2.status).toBe('waiting')
    expect(r2.waiting).toMatchObject({ nodeId: 'n_ok2', value: 'Erste Freigabe' })
    expect(r2.approvals?.map(a => [a.nodeId, a.decision])).toEqual([['n_ok', 'edited']])
    expect(Object.keys(snap2)).toContain('n_ok')
    const svc = services()
    const r3 = await runWorkflow(wf, { mode: 'execute', trigger: 'manual', seed: null, services: svc, runId: r1.id,
      resume: { outputs: snap2, steps: r2.steps, startedAt: r2.startedAt, priorApprovals: r2.approvals, approval: { nodeId: 'n_ok2', port: 'text', value: 'Zweite Freigabe', decision: 'edited' } } })
    expect(r3.status).toBe('success')
    expect(r3.approvals?.map(a => a.nodeId)).toEqual(['n_ok', 'n_ok2'])
    expect((svc.createNote as ReturnType<typeof vi.fn>).mock.calls[0][2]).toBe('Zweite Freigabe')
    expect(r3.steps.map(s => s.nodeId)).toEqual(['n_due', 'n_sum', 'n_ok', 'n_ok2', 'n_note'])
  })

  it('Ablaufprüfung: Freigabe ohne Eingang ist ein Fehler; ein Schreib-Baustein neben der Freigabe eine Warnung (F11/F14)', () => {
    const noInput: Workflow = { ...WF, edges: WF.edges.filter(e => e.toNodeId !== 'n_ok') }
    expect(validateWorkflow(noInput).issues.some(i => i.level === 'error' && /Freigabe: Verbinde/.test(i.message))).toBe(true)
    const parallel: Workflow = { ...WF, nodes: [...WF.nodes, { id: 'n_side', actionId: 'notes.create', position: { x: 1, y: 2 }, config: { folder: 'X', title: 'Y' } }, { id: 'n_due2', actionId: 'tasks.dueSoon', position: { x: 0, y: 2 }, config: {} }],
      edges: [...WF.edges, { id: 'e9', fromNodeId: 'n_due2', fromPortId: 'text', toNodeId: 'n_side', toPortId: 'text' }] }
    const v = validateWorkflow(parallel)
    expect(v.issues.some(i => i.level === 'warning' && i.nodeId === 'n_side' && /hängt nicht an der Freigabe/.test(i.message))).toBe(true)
    // Der Schreib-Baustein NACH der Freigabe ist kein Fall für die Warnung.
    expect(validateWorkflow(WF).issues.filter(i => i.level === 'warning' && i.nodeId === 'n_note')).toEqual([])
  })

  it('Simulation hält nicht an und erklärt den Baustein', () => {
    const sim = simulateWorkflow(WF)
    expect(sim.status).toBe('success')
    expect(sim.steps.find(s => s.nodeId === 'n_ok')?.log[0]).toMatch(/Freigabe/)
  })
})

describe('Laufprotokoll mit Freigabe', () => {
  const sha = (t: string) => `s${t.length}`
  const hmac = (t: string) => `h${t.length}`
  it('wartend: Entscheidung „pending“ mit Frist, ohne den vorgelegten Text', async () => {
    const { run } = await pause(services())
    const rec = buildRunRecord({ workflow: WF, run, observations: [], sha256: sha, hmac })
    expect(rec.status).toBe('waiting')
    expect(rec.approval).toEqual({ nodeId: 'n_ok', label: 'Freigabe (hält an)', decision: 'pending', expiresAt: '2026-12-13T10:00:00.000Z' })
    expect(JSON.stringify(rec)).not.toContain('Montag')
  })
  it('nach der Entscheidung: die Entscheidung steht drin, der Text nicht', () => {
    const rec = buildRunRecord({
      workflow: WF, observations: [], sha256: sha, hmac, definitionHash: 'fest',
      run: { id: 'run-1-abc', workflowId: 'wf-frei', mode: 'execute', trigger: 'manual', status: 'cancelled', startedAt: 'a', finishedAt: 'b', steps: [], approval: { nodeId: 'n_ok', label: 'Freigabe', decision: 'rejected', decidedAt: 'c' } }
    })
    expect(rec.approval).toEqual({ nodeId: 'n_ok', label: 'Freigabe', decision: 'rejected', decidedAt: 'c' })
    expect(rec.definitionHash).toBe('fest')
  })
})

describe('Zwischenstand auf der Platte', () => {
  let vault: string
  beforeEach(async () => { vault = await fs.mkdtemp(path.join(tmpdir(), 'mg-wf-pending-')) })
  afterEach(async () => { await fs.rm(vault, { recursive: true, force: true }) })

  async function saved() {
    const { run, snapshot } = await pause(services())
    await savePendingRun(vault, validatePath, {
      runId: run.id, workflowId: WF.id, workflowName: WF.name, definitionHash: 'abc', trigger: 'manual', seed: { text: 'Termin bestätigen' },
      startedAt: run.startedAt, pausedAt: '2026-11-29T10:00:00.000Z', expiresAt: run.waiting!.expiresAt!, waiting: run.waiting!, outputs: snapshot, steps: run.steps
    })
    return run
  }

  it('ablegen, lesen, auflisten (ohne Text), löschen; nur für den Besitzer lesbar', async () => {
    const run = await saved()
    const file = path.join(vault, '.mindgraph', 'workflow-runs', 'wartend', `${run.id}.json`)
    expect((await fs.stat(file)).mode & 0o777).toBe(0o600)
    const p = await readPendingRun(vault, validatePath, run.id)
    expect(p?.waiting.value).toBe('Entwurf: Wir bestätigen den Termin am Montag.')
    const list = await listPendingRuns(vault, validatePath)
    expect(list).toEqual([{ runId: run.id, workflowId: 'wf-frei', workflowName: 'Mit Freigabe', trigger: 'manual', label: 'Freigabe (hält an)', pausedAt: '2026-11-29T10:00:00.000Z', expiresAt: '2026-12-13T10:00:00.000Z' }])
    expect(JSON.stringify(list)).not.toContain('Montag')
    await deletePendingRun(vault, validatePath, run.id)
    expect(await readPendingRun(vault, validatePath, run.id)).toBeNull()
    expect(await listPendingRuns(vault, validatePath)).toEqual([])
  })

  it('ungültige Kennungen und untergeschobene Dateien werden nicht gelesen', async () => {
    const dir = path.join(vault, '.mindgraph', 'workflow-runs', 'wartend')
    await fs.mkdir(dir, { recursive: true })
    await fs.writeFile(path.join(dir, 'run-1-fremd.json'), JSON.stringify({ runId: 'run-2-anders' }), 'utf-8')
    for (const bad of ['../../x', 'run-1-fremd', 'run-../../x']) expect(await readPendingRun(vault, validatePath, bad)).toBeNull()
    expect(await listPendingRuns(vault, validatePath)).toEqual([])
  })

  it('verknüpfter Ordner „wartend“: nichts wird außerhalb abgelegt oder gelesen', async () => {
    const outside = await fs.mkdtemp(path.join(tmpdir(), 'mg-wf-pending-out-'))
    try {
      await fs.mkdir(path.join(vault, '.mindgraph', 'workflow-runs'), { recursive: true })
      await fs.symlink(outside, path.join(vault, '.mindgraph', 'workflow-runs', 'wartend'))
      await expect(saved()).rejects.toThrow(/kein echter Ordner/)
      expect(await fs.readdir(outside)).toEqual([])
    } finally {
      await fs.rm(outside, { recursive: true, force: true })
    }
  })

  it('In Arbeit: nur EIN Aufruf nimmt den Lauf; nach Absturz wird er als verwaist zurückgegeben (F13)', async () => {
    const run = await saved()
    const [a, b] = await Promise.all([claimPendingRun(vault, validatePath, run.id), claimPendingRun(vault, validatePath, run.id)])
    expect([a, b].filter(Boolean)).toHaveLength(1)
    expect(await listPendingRuns(vault, validatePath)).toEqual([])
    // Läuft das Fortsetzen noch (aktive Kennung), ist es nicht verwaist.
    expect(await takeOrphanClaims(vault, validatePath, new Set([run.id]))).toEqual([])
    // Nach einem Absturz (keine aktive Kennung): verwaist, wird zurückgegeben und entfernt.
    const orphans = await takeOrphanClaims(vault, validatePath, new Set())
    expect(orphans.map(o => o.runId)).toEqual([run.id])
    expect(await takeOrphanClaims(vault, validatePath, new Set())).toEqual([])
  })

  it('Fehler vor dem ersten Schritt: Nehmen rückgängig, der Lauf wartet wieder (F17)', async () => {
    const run = await saved()
    await claimPendingRun(vault, validatePath, run.id)
    expect(await readPendingRun(vault, validatePath, run.id)).toBeNull()
    await unclaimPendingRun(vault, validatePath, run.id)
    expect((await readPendingRun(vault, validatePath, run.id))?.runId).toBe(run.id)
    expect(await takeOrphanClaims(vault, validatePath, new Set())).toEqual([])
  })

  it('nach dem Protokollieren wird der genommene Zwischenstand entfernt; alte Zwischendateien auch', async () => {
    const run = await saved()
    await claimPendingRun(vault, validatePath, run.id)
    await releaseClaim(vault, validatePath, run.id)
    const dir = path.join(vault, '.mindgraph', 'workflow-runs', 'wartend')
    expect(await fs.readdir(dir)).toEqual([])
    const tmp = path.join(dir, `${run.id}.json.abcdef12.tmp`)
    await fs.writeFile(tmp, 'x')
    const old = new Date(Date.now() - 2 * 3600_000)
    await fs.utimes(tmp, old, old)
    await takeOrphanClaims(vault, validatePath, new Set())
    expect(await fs.readdir(dir)).toEqual([])
  })

  it('Frist: 14 Tage', () => {
    expect(APPROVAL_DAYS).toBe(14)
    expect(approvalDeadline(Date.parse('2026-11-29T10:00:00.000Z'))).toBe('2026-12-13T10:00:00.000Z')
  })
})
