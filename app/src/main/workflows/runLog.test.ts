// Laufprotokoll auf der Platte: echter Runner mit nachgestellten Diensten, echte Dateien in einem
// Wegwerf-Vault. Geprüft wird, dass jeder echte Lauf — auch der fehlgeschlagene — eine Datei ohne
// Arbeitsinhalte hinterlässt, dass Liste und Einzelabruf stimmen und dass aufgeräumt wird.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as path from 'path'
import * as fs from 'fs/promises'
import { tmpdir } from 'os'
import { runWorkflow, type RunnerServices } from './runner'
import { writeRunRecord, listRunRecords, readRunRecord, pruneRunRecords, sha256Hex, hmacHex, loadDeviceKey } from './runLog'
import type { Workflow } from '../../shared/workflow/model'
import type { StepObservation } from '../../shared/workflow/runRecord'

const validatePath = (base: string, rel: string): string => {
  const abs = path.resolve(base, rel)
  if (!abs.startsWith(path.resolve(base) + path.sep)) throw new Error('außerhalb des Vaults')
  return abs
}

const SECRET = 'Fällig heute: Rückruf bei Frau Beispiel wegen GEHEIM-0815'

function services(vault: string, overrides: Partial<RunnerServices> = {}): RunnerServices {
  return {
    resolveModel: () => 'qwen3.8:27b-mlx',
    isHardLocked: () => false,
    isCloudModel: () => false,
    isModuleActive: () => true,
    ollamaGenerate: async () => `Kurzfassung: ${SECRET}`,
    matchProject: async () => null,
    loadProjectContext: async () => '',
    ragRetrieve: async () => ({ contextText: '', chunkCount: 0 }),
    createNote: vi.fn(async (folder: string, _title: string, content: string) => {
      const rel = `${folder}/Zur Prüfung.md`
      await fs.mkdir(path.join(vault, folder), { recursive: true })
      await fs.writeFile(path.join(vault, rel), content, 'utf-8')
      return rel
    }),
    appendNote: async () => 'Ziel/Notiz.md',
    searchNotes: async () => [],
    createTask: async () => 'Inbox/Aufgaben.md',
    ...overrides
  }
}

const WF: Workflow = {
  id: 'wf-fokus', name: 'Tagesfokus', version: 1, createdAt: 'x', updatedAt: 'y',
  nodes: [
    { id: 'n_due', actionId: 'tasks.dueSoon', position: { x: 0, y: 0 }, config: {} },
    { id: 'n_sum', actionId: 'ollama.summarize', position: { x: 1, y: 0 }, config: {} },
    { id: 'n_review', actionId: 'human.reviewText', position: { x: 2, y: 0 }, config: {} }
  ],
  edges: [
    { id: 'e1', fromNodeId: 'n_due', fromPortId: 'text', toNodeId: 'n_sum', toPortId: 'text' },
    { id: 'e2', fromNodeId: 'n_sum', fromPortId: 'text', toNodeId: 'n_review', toPortId: 'text' }
  ]
}

const KEY = Buffer.alloc(32, 3)
const readNoteIn = (vault: string) => async (rel: string) => { try { return await fs.readFile(validatePath(vault, rel), 'utf-8') } catch { return null } }

async function runAndRecord(vault: string, runId: string, svc: RunnerServices, now?: number) {
  const observations: StepObservation[] = []
  const run = await runWorkflow(WF, { mode: 'execute', trigger: 'manual', seed: { text: SECRET }, services: svc, runId, observe: o => { observations.push(o) } })
  const record = await writeRunRecord({ vaultPath: vault, workflow: WF, run, observations, validatePath, deviceKey: KEY, readNote: readNoteIn(vault), now })
  return { run, record }
}
const rid = (ms: number, tag: string) => `run-${ms}-${tag}`

describe('Laufprotokoll auf der Platte', () => {
  let vault: string
  beforeEach(async () => { vault = await fs.mkdtemp(path.join(tmpdir(), 'mg-wf-runs-')) })
  afterEach(async () => { await fs.rm(vault, { recursive: true, force: true }) })

  it('ein echter Lauf hinterlässt eine Datei im Monatsordner — ohne Arbeitsinhalte', async () => {
    const { run, record } = await runAndRecord(vault, 'run-1000-aaaaaa', services(vault))
    expect(run.id).toBe('run-1000-aaaaaa')
    expect(run.status).toBe('success')
    const month = run.startedAt.slice(0, 7)
    const file = path.join(vault, '.mindgraph', 'workflow-runs', month, 'run-1000-aaaaaa.json')
    const raw = await fs.readFile(file, 'utf-8')
    expect(raw).not.toContain('GEHEIM-0815')
    expect(raw).not.toContain('Frau Beispiel')
    expect(JSON.parse(raw)).toEqual(record)
    // Modell nur am Schritt, der eines benutzt hat; Eingänge als Prüfsumme.
    expect(record.steps.map(s => s.model)).toEqual([undefined, 'qwen3.8:27b-mlx', undefined])
    expect(record.steps[1].inputs.text).toEqual({ short: true, hmac: hmacHex(KEY, SECRET) })
    // Ergebnisnotiz: Verweis und offene Prüfsumme des Stands im Vault.
    const note = await fs.readFile(path.join(vault, record.result!.noteRel!), 'utf-8')
    expect(record.result).toEqual({ kind: 'note', noteRel: record.result!.noteRel, noteSha256: sha256Hex(note) })
    expect(record.written).toEqual([{ noteRel: record.result!.noteRel, sha256: sha256Hex(note) }])
    // Keine liegengebliebene Zwischendatei.
    expect((await fs.readdir(path.dirname(file))).filter(n => n.endsWith('.tmp'))).toEqual([])
  })

  it('ein fehlgeschlagener Lauf wird genauso protokolliert', async () => {
    const svc = services(vault, { ollamaGenerate: async () => { throw new Error('Ollama Fehler: 500') } })
    const { run, record } = await runAndRecord(vault, 'run-2000-bbbbbb', svc)
    expect(run.status).toBe('failed')
    expect(record).toMatchObject({ status: 'failed', error: 'Ollama Fehler: 500' })
    expect(record.steps.map(s => s.status)).toEqual(['success', 'failed'])
    expect(record.result).toBeUndefined()
    expect((await readRunRecord(vault, validatePath, 'run-2000-bbbbbb'))?.status).toBe('failed')
  })

  it('Liste: neueste zuerst, nach Ablauf gefiltert, mit Hinweis auf mehr', async () => {
    const t = Date.now()
    await runAndRecord(vault, rid(t - 2000, 'cccccc'), services(vault))
    await runAndRecord(vault, rid(t - 1000, 'dddddd'), services(vault))
    const all = await listRunRecords(vault, validatePath, { workflowId: 'wf-fokus' })
    expect(all.runs.map(r => r.runId)).toEqual([rid(t - 1000, 'dddddd'), rid(t - 2000, 'cccccc')])
    expect(all.more).toBe(false)
    expect(all.oldest).toBe(new Date(t - 2000).toISOString())
    // NaN als Grenze fällt auf den Standard zurück, statt die Obergrenze auszuhebeln (F05).
    expect((await listRunRecords(vault, validatePath, { limit: Number.NaN })).runs).toHaveLength(2)
    expect((await listRunRecords(vault, validatePath, { workflowId: 'anderer' })).runs).toEqual([])
    const one = await listRunRecords(vault, validatePath, { limit: 1 })
    expect(one.runs).toHaveLength(1)
    expect(one.more).toBe(true)
  })

  it('ohne Protokollordner: leere Liste statt Fehler', async () => {
    expect(await listRunRecords(vault, validatePath)).toEqual({ runs: [], oldest: null, more: false })
    expect(await readRunRecord(vault, validatePath, 'run-9999-zzzzzz')).toBeNull()
  })

  it('Einzelabruf nimmt nur gültige Kennungen und liest nichts außerhalb des Ordners', async () => {
    await fs.writeFile(path.join(vault, 'geheim.json'), JSON.stringify({ runId: 'run-x', steps: [] }), 'utf-8')
    for (const bad of ['../../geheim', '..', 'run-../../geheim', '/etc/passwd']) expect(await readRunRecord(vault, validatePath, bad)).toBeNull()
  })

  it('eine untergeschobene Datei mit fremder Kennung oder falscher Form wird nicht als Protokoll gelesen', async () => {
    const dir = path.join(vault, '.mindgraph', 'workflow-runs', '2026-11')
    await fs.mkdir(dir, { recursive: true })
    await fs.writeFile(path.join(dir, 'run-4000-eeeeee.json'), JSON.stringify({ runId: 'run-anderer-lauf', steps: [] }), 'utf-8')
    await fs.writeFile(path.join(dir, 'run-4001-ffffff.json'), 'kein json', 'utf-8')
    expect(await readRunRecord(vault, validatePath, 'run-4000-eeeeee')).toBeNull()
    expect(await readRunRecord(vault, validatePath, 'run-4001-ffffff')).toBeNull()
  })

  it('räumt nach der Frist auf, entfernt leere Monatsordner und lässt Jüngeres stehen', async () => {
    const now = Date.now()
    const { record } = await runAndRecord(vault, rid(now, 'gggggg'), services(vault))
    const oldId = rid(Date.parse('2024-01-05T08:00:00.000Z'), 'hhhhhh')
    const oldDir = path.join(vault, '.mindgraph', 'workflow-runs', '2024-01')
    await fs.mkdir(oldDir, { recursive: true })
    await fs.writeFile(path.join(oldDir, `${oldId}.json`), JSON.stringify({ ...record, runId: oldId, startedAt: '2024-01-05T08:00:00.000Z' }), 'utf-8')
    expect(await pruneRunRecords(vault, validatePath, now)).toBe(1)
    expect(await readRunRecord(vault, validatePath, oldId)).toBeNull()
    await expect(fs.stat(oldDir)).rejects.toThrow()
    expect(await readRunRecord(vault, validatePath, rid(now, 'gggggg'))).not.toBeNull()
    expect((await listRunRecords(vault, validatePath)).oldest).toBe(new Date(now).toISOString())
  })

  it('fremde Dateien im Protokollordner werden weder gezählt noch gelöscht (Prüfung F01)', async () => {
    const dir = path.join(vault, '.mindgraph', 'workflow-runs', '2024-01')
    await fs.mkdir(dir, { recursive: true })
    await fs.writeFile(path.join(dir, 'notizen.json'), '{"wichtig":true}', 'utf-8')
    await fs.writeFile(path.join(dir, 'liesmich.txt'), 'x', 'utf-8')
    expect(await pruneRunRecords(vault, validatePath, Date.now())).toBe(0)
    expect(await fs.readFile(path.join(dir, 'notizen.json'), 'utf-8')).toBe('{"wichtig":true}')
    expect(await fs.readFile(path.join(dir, 'liesmich.txt'), 'utf-8')).toBe('x')
  })

  it('Verknüpfungen: weder Ablage noch Monatsordner noch Datei dürfen nach außen zeigen (Prüfung F01)', async () => {
    const outside = await fs.mkdtemp(path.join(tmpdir(), 'mg-wf-aussen-'))
    try {
      // 1. workflow-runs ist eine Verknüpfung nach außen → Schreiben scheitert, außen entsteht nichts.
      await fs.mkdir(path.join(vault, '.mindgraph'), { recursive: true })
      await fs.symlink(outside, path.join(vault, '.mindgraph', 'workflow-runs'))
      await expect(runAndRecord(vault, rid(Date.now(), 'iiiiii'), services(vault))).rejects.toThrow(/kein echter Ordner/)
      expect(await fs.readdir(outside)).toEqual([])
      // Lesen und Aufräumen fassen außen auch nichts an.
      const oldId = rid(Date.parse('2020-01-01T00:00:00.000Z'), 'jjjjjj')
      await fs.mkdir(path.join(outside, '2020-01'))
      await fs.writeFile(path.join(outside, '2020-01', `${oldId}.json`), JSON.stringify({ runId: oldId, steps: [] }), 'utf-8')
      await expect(listRunRecords(vault, validatePath)).rejects.toThrow(/kein echter Ordner/)
      await expect(pruneRunRecords(vault, validatePath, Date.now())).rejects.toThrow(/kein echter Ordner/)
      expect(await fs.readdir(path.join(outside, '2020-01'))).toEqual([`${oldId}.json`])
      await fs.rm(path.join(vault, '.mindgraph', 'workflow-runs'))

      // 2. Ein verknüpfter Monatsordner wird übergangen.
      const root = path.join(vault, '.mindgraph', 'workflow-runs')
      await fs.mkdir(root)
      await fs.symlink(path.join(outside, '2020-01'), path.join(root, '2020-01'))
      expect(await pruneRunRecords(vault, validatePath, Date.now())).toBe(0)
      expect(await fs.readdir(path.join(outside, '2020-01'))).toEqual([`${oldId}.json`])
      expect(await readRunRecord(vault, validatePath, oldId)).toBeNull()

      // 3. Eine verknüpfte Protokolldatei wird weder gelesen noch gelöscht.
      await fs.mkdir(path.join(root, '2020-02'))
      await fs.symlink(path.join(outside, '2020-01', `${oldId}.json`), path.join(root, '2020-02', `${oldId}.json`))
      expect(await readRunRecord(vault, validatePath, oldId)).toBeNull()
      expect(await pruneRunRecords(vault, validatePath, Date.now())).toBe(0)
      expect(await fs.readdir(path.join(outside, '2020-01'))).toEqual([`${oldId}.json`])
    } finally {
      await fs.rm(outside, { recursive: true, force: true })
    }
  })

  it('gleichzeitige Läufe: alle Protokolle kommen an, keine Zwischendatei bleibt liegen (Prüfung F03)', async () => {
    const t = Date.now()
    const ids = Array.from({ length: 6 }, (_, i) => rid(t - i, `kkkkk${i}`))
    await Promise.all(ids.map(id => runAndRecord(vault, id, services(vault))))
    const list = await listRunRecords(vault, validatePath, { limit: 100 })
    expect(list.runs.map(r => r.runId).sort()).toEqual([...ids].sort())
    const month = path.join(vault, '.mindgraph', 'workflow-runs', new Date(t).toISOString().slice(0, 7))
    expect((await fs.readdir(month)).filter(n => n.endsWith('.tmp'))).toEqual([])
  })

  it('Geräteschlüssel: gleichzeitig geladen, beschädigt, Verknüpfung (Prüfung F08)', async () => {
    const dir = await fs.mkdtemp(path.join(tmpdir(), 'mg-wf-key2-'))
    const outside = await fs.mkdtemp(path.join(tmpdir(), 'mg-wf-key3-'))
    try {
      // Gleichzeitig auf frischem Gerät: ein Schlüssel für alle.
      const keys = await Promise.all(Array.from({ length: 8 }, () => loadDeviceKey(dir)))
      expect(new Set(keys.map(k => k.toString('hex'))).size).toBe(1)
      expect((await fs.readdir(dir)).filter(n => n.endsWith('.tmp'))).toEqual([])
      // Beschädigte Datei (0 Byte nach Absturz) wird ersetzt statt dauerhaft zu scheitern.
      const dir2 = path.join(dir, 'b')
      await fs.mkdir(dir2)
      await fs.writeFile(path.join(dir2, 'workflow-run-key'), Buffer.alloc(0))
      const k2 = await loadDeviceKey(dir2)
      expect(k2).toHaveLength(32)
      expect((await fs.readFile(path.join(dir2, 'workflow-run-key'))).equals(k2)).toBe(true)
      // Verknüpfung an der Stelle des Schlüssels wird nicht gelesen.
      const dir3 = path.join(dir, 'c')
      await fs.mkdir(dir3)
      await fs.writeFile(path.join(outside, 'fremd'), Buffer.alloc(32, 9))
      await fs.symlink(path.join(outside, 'fremd'), path.join(dir3, 'workflow-run-key'))
      await expect(loadDeviceKey(dir3)).rejects.toThrow(/keine echte Datei/)
      // Nach einem Fehler wird nicht der Fehler zwischengespeichert.
      await fs.rm(path.join(dir3, 'workflow-run-key'))
      expect(await loadDeviceKey(dir3)).toHaveLength(32)
    } finally {
      await fs.rm(dir, { recursive: true, force: true })
      await fs.rm(outside, { recursive: true, force: true })
    }
  })

  it('Geräteschlüssel: einmal angelegt, danach derselbe, nur für den Besitzer lesbar', async () => {
    const dir = await fs.mkdtemp(path.join(tmpdir(), 'mg-wf-key-'))
    try {
      const a = await loadDeviceKey(dir)
      expect(a).toHaveLength(32)
      const st = await fs.stat(path.join(dir, 'workflow-run-key'))
      expect(st.mode & 0o777).toBe(0o600)
      expect((await fs.readFile(path.join(dir, 'workflow-run-key'))).equals(a)).toBe(true)
    } finally {
      await fs.rm(dir, { recursive: true, force: true })
    }
  })

  it('eine ungültige Lauf-Kennung wird nicht geschrieben', async () => {
    const observations: StepObservation[] = []
    const run = await runWorkflow(WF, { mode: 'execute', trigger: 'manual', seed: { text: 'x' }, services: services(vault), runId: 'run-../../raus', observe: o => { observations.push(o) } })
    await expect(writeRunRecord({ vaultPath: vault, workflow: WF, run, observations, validatePath, deviceKey: KEY, readNote: readNoteIn(vault) })).rejects.toThrow(/ungültige Lauf-Kennung/)
  })

  it('Modell nur am Schritt, der wirklich eines aufgerufen hat; ein gescheiterter Aufruf heißt „versucht“ (Prüfung F04)', async () => {
    const svc = services(vault, { ollamaGenerate: async () => { throw new Error('Ollama nicht erreichbar') } })
    const { record } = await runAndRecord(vault, rid(Date.now(), 'mmmmmm'), svc)
    expect(record.steps[1]).toMatchObject({ status: 'failed', modelTried: 'qwen3.8:27b-mlx' })
    expect(record.steps[1].model).toBeUndefined()
    // Ein Datei-Baustein mit leerem config.model bekommt kein Modell zugeschrieben.
    const wf2: Workflow = { ...WF, nodes: [WF.nodes[0], { id: 'n_write', actionId: 'notes.create', position: { x: 1, y: 0 }, config: { model: '', folder: 'Ziel', title: 'T' } }], edges: [{ id: 'e', fromNodeId: 'n_due', fromPortId: 'text', toNodeId: 'n_write', toPortId: 'text' }] }
    const obs: StepObservation[] = []
    const run2 = await runWorkflow(wf2, { mode: 'execute', trigger: 'manual', seed: { text: 'x' }, services: services(vault), runId: rid(Date.now(), 'nnnnnn'), observe: o => { obs.push(o) } })
    const rec2 = await writeRunRecord({ vaultPath: vault, workflow: wf2, run: run2, observations: obs, validatePath, deviceKey: KEY, readNote: readNoteIn(vault) })
    expect(rec2.steps.map(s => s.model)).toEqual([undefined, undefined])
    expect(rec2.written).toEqual([{ noteRel: 'Ziel/Zur Prüfung.md', sha256: expect.any(String) }])
  })

  it('ein Ablauf ohne Namen zieht keinen Arbeitstext in den Dateinamen der Prüfnotiz (Prüfung F02)', async () => {
    const svc = services(vault)
    await runWorkflow({ ...WF, name: '  ' }, { mode: 'execute', trigger: 'manual', seed: { text: SECRET }, services: svc })
    const title = (svc.createNote as ReturnType<typeof vi.fn>).mock.calls[0][1] as string
    expect(title).not.toContain('GEHEIM')
    expect(title).toBe('Zur Prüfung – Ablauf ohne Namen')
  })

  it('ein Fehler im Beobachter stört den Lauf nicht', async () => {
    const run = await runWorkflow(WF, { mode: 'execute', trigger: 'manual', seed: { text: 'x' }, services: services(vault), observe: () => { throw new Error('Protokoll kaputt') } })
    expect(run.status).toBe('success')
    expect(run.id).toMatch(/^run-/)
  })
})
