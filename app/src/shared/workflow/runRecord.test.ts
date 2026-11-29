// Laufprotokoll: Es darf keine Arbeitsinhalte enthalten, muss Fehlschläge festhalten, „nicht
// gemessen“ von null unterscheiden und nach den Aufbewahrungsgrenzen aufräumen.
import { describe, it, expect } from 'vitest'
import { createHash, createHmac } from 'crypto'
import {
  buildRunRecord, summarizeRunRecord, definitionMaterial, canonicalize, isValidRunId, runRecordMonth,
  runRecordsToPrune, RUN_RECORD_NOT_RECORDED, sanitizeRecordError, runIdFromFileName, startedAtFromRunId, writtenNoteRels
} from './runRecord'
import type { Workflow, WorkflowRun } from './model'

const sha = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex')
const KEY = Buffer.alloc(32, 7)
const hmac = (t: string) => createHmac('sha256', KEY).update(t, 'utf8').digest('hex')

const WF: Workflow = {
  id: 'wf-1', name: 'Mail beantworten', version: 1, createdAt: 'x', updatedAt: 'y',
  nodes: [
    { id: 'n_mail', actionId: 'email.selectedEmail', position: { x: 0, y: 0 }, config: {} },
    { id: 'n_reply', actionId: 'ollama.generateReply', position: { x: 300, y: 0 }, config: { model: '' } },
    { id: 'n_review', actionId: 'human.reviewText', position: { x: 600, y: 0 }, config: {} }
  ],
  edges: [
    { id: 'e1', fromNodeId: 'n_mail', fromPortId: 'email', toNodeId: 'n_reply', toPortId: 'email' },
    { id: 'e2', fromNodeId: 'n_reply', fromPortId: 'draft', toNodeId: 'n_review', toPortId: 'text' }
  ]
}

const SECRET_MAIL = 'Sehr geehrte Frau Beispiel, meine Kontonummer lautet GEHEIM-4711.'
const SECRET_DRAFT = 'Guten Tag, wir haben GEHEIM-4711 notiert und melden uns.'

function run(overrides: Partial<WorkflowRun> = {}): WorkflowRun {
  return {
    id: 'run-1795900000000-abc123', workflowId: 'wf-1', mode: 'execute', trigger: 'manual', status: 'success',
    startedAt: '2026-11-29T10:00:00.000Z', finishedAt: '2026-11-29T10:00:42.500Z',
    steps: [
      { nodeId: 'n_mail', actionId: 'email.selectedEmail', label: 'Ausgewählte Mail', status: 'success', startedAt: '2026-11-29T10:00:00.000Z', finishedAt: '2026-11-29T10:00:00.010Z', log: ['Mail geladen'], outputs: { email: { id: 'm-9', subject: 'Frage', bodyText: SECRET_MAIL } } },
      { nodeId: 'n_reply', actionId: 'ollama.generateReply', label: 'Antwort entwerfen', status: 'success', startedAt: '2026-11-29T10:00:00.010Z', finishedAt: '2026-11-29T10:00:40.000Z', log: [`Entwurf: ${SECRET_DRAFT}`], outputs: { draft: SECRET_DRAFT } },
      { nodeId: 'n_review', actionId: 'human.reviewText', label: 'Mensch prüft', status: 'success', log: ['Prüfnotiz angelegt'], outputs: { approval: 'pending' } }
    ],
    handoff: { kind: 'note', payload: { text: SECRET_DRAFT, noteRel: 'Inbox/202611291000 - Zur Prüfung.md' } },
    ...overrides
  }
}

const observations = [
  { nodeId: 'n_mail', inputs: {} },
  { nodeId: 'n_reply', inputs: { email: { id: 'm-9', bodyText: SECRET_MAIL } }, model: 'qwen3.8:27b-mlx' },
  { nodeId: 'n_review', inputs: { text: SECRET_DRAFT } }
]

describe('Laufprotokoll — Inhalt', () => {
  it('enthält KEINE Arbeitsinhalte: weder Mailtext noch Entwurf noch Logzeilen', () => {
    const rec = buildRunRecord({ workflow: WF, run: run(), observations, seedEmailId: 'm-9', noteContents: { 'Inbox/202611291000 - Zur Prüfung.md': `---\n---\n${SECRET_DRAFT}` }, sha256: sha, hmac })
    const json = JSON.stringify(rec)
    expect(json).not.toContain('GEHEIM-4711')
    expect(json).not.toContain('Sehr geehrte')
    expect(json).not.toContain('Guten Tag')
    expect(json).not.toContain('Mail geladen')
    // Stattdessen eine Prüfsumme mit Geräteschlüssel; kurze Werte ohne genaue Länge.
    expect(rec.steps[1].outputs.draft).toEqual({ short: true, hmac: hmac(SECRET_DRAFT) })
    expect(rec.steps[2].inputs.text).toEqual({ short: true, hmac: hmac(SECRET_DRAFT) })
    // Lange Werte mit genauer Länge.
    const long = 'x'.repeat(150)
    const r2 = buildRunRecord({ workflow: WF, run: run({ steps: [{ ...run().steps[1], outputs: { draft: long } }] }), observations: [], sha256: sha, hmac })
    expect(r2.steps[0].outputs.draft).toEqual({ chars: 150, hmac: hmac(long) })
  })

  it('kurze Werte lassen sich ohne den Geräteschlüssel nicht zurückrechnen (Prüfung F02)', () => {
    const r = run({ steps: [{ nodeId: 'c', actionId: 'ollama.classify', label: 'Einordnen', status: 'success', log: [], outputs: { result: { raw: 'Kündigung' } } }] })
    const rec = buildRunRecord({ workflow: WF, run: r, observations: [], sha256: sha, hmac })
    const stored = rec.steps[0].outputs.result
    expect(stored.chars).toBeUndefined()
    // Wer nur die offene Prüfsumme der Kandidaten rechnet, findet keinen Treffer.
    for (const guess of ['Kündigung', '{"raw":"Kündigung"}', 'ja', 'nein']) expect(stored.hmac).not.toBe(sha(guess))
    expect(stored.hmac).toBe(hmac('{"raw":"Kündigung"}'))
  })

  it('Fehlertexte ohne Ordnerpfade, einzeilig, begrenzt', () => {
    expect(sanitizeRecordError("ENOENT: no such file or directory, open '/Users/beispiel/Vault/Inbox/Kunde Müller.md'")).toBe("ENOENT: no such file or directory, open '…/Kunde Müller.md'")
    expect(sanitizeRecordError('EACCES C:\\Users\\beispiel\\Vault\\x.md')).toBe('EACCES …/x.md')
    expect(sanitizeRecordError('Zeile 1\nZeile 2')).toBe('Zeile 1 Zeile 2')
    expect(sanitizeRecordError('y'.repeat(900)).length).toBe(301)
    expect(sanitizeRecordError('Ollama Fehler: 500')).toBe('Ollama Fehler: 500')
    // Leerzeichen in Benutzernamen und Ordnern (die Standardordner der App haben welche) — Prüfung F07.
    expect(sanitizeRecordError("ENOENT: no such file or directory, open '/Users/anna/Vault/100 - ✅ Projekte/Kunde Müller GmbH/Notiz.md'"))
      .toBe("ENOENT: no such file or directory, open '…/Notiz.md'")
    expect(sanitizeRecordError("EACCES: permission denied, open '/Users/Max Mustermann/Vault/000 - 📥 inbox/010 - 📥 Notes/Kunde Müller.md'"))
      .toBe("EACCES: permission denied, open '…/Kunde Müller.md'")
    expect(sanitizeRecordError('EPERM: operation not permitted, mkdir "C:\\Users\\Max Mustermann\\Vault\\Ordner A"'))
      .toBe('EPERM: operation not permitted, mkdir "…/Ordner A"')
    // Text in Anführungszeichen ohne Pfad bleibt unverändert.
    expect(sanitizeRecordError("Modell „qwen3.8:27b-mlx“ ist gesperrt")).toBe("Modell „qwen3.8:27b-mlx“ ist gesperrt")
  })

  it('hält Ablauf, Auslöser, Zeiten, Modell, Quellen und Ergebnis als Verweis fest', () => {
    const rel = 'Inbox/202611291000 - Zur Prüfung.md'
    const rec = buildRunRecord({ workflow: WF, run: run(), observations, seedEmailId: 'm-9', noteContents: { [rel]: 'Inhalt der Notiz' }, sha256: sha, hmac })
    expect(rec).toMatchObject({
      schemaVersion: 2, runId: 'run-1795900000000-abc123', workflowId: 'wf-1', workflowName: 'Mail beantworten',
      trigger: 'manual', status: 'success', durationMs: 42_500,
      sources: { emailId: 'm-9', projectFolders: [], notes: [] },
      written: [{ noteRel: rel, sha256: sha('Inhalt der Notiz') }],
      result: { kind: 'note', noteRel: rel, noteSha256: sha('Inhalt der Notiz') }
    })
    expect(rec.definitionHash).toBe(sha(definitionMaterial(WF)))
    expect(rec.steps.map(s => s.model)).toEqual([undefined, 'qwen3.8:27b-mlx', undefined])
    expect(rec.steps[1].durationMs).toBe(39_990)
    expect(rec.notRecorded).toEqual([...RUN_RECORD_NOT_RECORDED])
  })

  it('nicht gemessen ist nicht null: ein Schritt ohne Zeiten hat keine Dauer', () => {
    const rec = buildRunRecord({ workflow: WF, run: run(), observations, sha256: sha, hmac })
    expect('durationMs' in rec.steps[2]).toBe(false)
    const open = buildRunRecord({ workflow: WF, run: run({ finishedAt: undefined }), observations, sha256: sha, hmac })
    expect('durationMs' in open).toBe(false)
  })

  it('ein fehlgeschlagener Lauf wird mit Schritt und Fehler festgehalten', () => {
    const failed = run({
      status: 'failed', error: 'Modell „x“ ist gesperrt', handoff: undefined,
      steps: [run().steps[0], { nodeId: 'n_reply', actionId: 'ollama.generateReply', label: 'Antwort entwerfen', status: 'failed', log: [], error: 'Modell „x“ ist gesperrt' }]
    })
    const rec = buildRunRecord({ workflow: WF, run: failed, observations: observations.slice(0, 1), sha256: sha, hmac })
    expect(rec.status).toBe('failed')
    expect(rec.error).toBe('Modell „x“ ist gesperrt')
    expect(rec.result).toBeUndefined()
    expect(summarizeRunRecord(rec)).toMatchObject({ status: 'failed', failedStep: 'Antwort entwerfen', stepCount: 2, models: [] })
  })

  it('gelesene Quellen und GESCHRIEBENE Notizen werden getrennt geführt (Prüfung F04)', () => {
    const r = run({
      handoff: undefined,
      steps: [
        { nodeId: 'a', actionId: 'project.match', label: 'Projekt', status: 'success', log: [], outputs: { project: { folderName: 'Digitalwoche', folderRel: '100 - Projekte/Digitalwoche' } } },
        { nodeId: 's', actionId: 'notes.search', label: 'Suche', status: 'success', log: [], outputs: { notes: ['Wissen/A.md', 'Wissen/B.md'] } },
        { nodeId: 'b', actionId: 'notes.create', label: 'Notiz', status: 'success', log: [], outputs: { note: 'Ziel/Notiz.md' } },
        { nodeId: 'c', actionId: 'notes.append', label: 'Anhängen', status: 'failed', log: [], outputs: { note: 'Ziel/Fehlt.md' } }
      ]
    })
    const rec = buildRunRecord({ workflow: WF, run: r, observations: [], noteContents: {}, sha256: sha, hmac })
    expect(rec.sources).toEqual({ projectFolders: ['100 - Projekte/Digitalwoche'], notes: ['Wissen/A.md', 'Wissen/B.md'] })
    // Nicht lesbar → keine Prüfsumme, nie geraten. Ein gescheiterter Schritt hat nichts geschrieben.
    expect(rec.written).toEqual([{ noteRel: 'Ziel/Notiz.md' }])
    expect(rec.result).toBeUndefined()
    expect(writtenNoteRels(r)).toEqual(['Ziel/Notiz.md'])
    expect(summarizeRunRecord(rec)).toMatchObject({ writtenCount: 1, noteRel: 'Ziel/Notiz.md' })
  })

  it('Modell: nur das wirklich arbeitende; ein gescheiterter Versuch heißt „versucht“', () => {
    const rec = buildRunRecord({ workflow: WF, run: run(), observations: [{ nodeId: 'n_reply', inputs: {}, modelTried: 'qwen' }], sha256: sha, hmac })
    expect(rec.steps[1]).toMatchObject({ modelTried: 'qwen' })
    expect(rec.steps[1].model).toBeUndefined()
  })

  it('Kurzform für die Liste', () => {
    const rec = buildRunRecord({ workflow: WF, run: run(), observations, sha256: sha, hmac })
    expect(summarizeRunRecord(rec)).toEqual({
      runId: 'run-1795900000000-abc123', workflowId: 'wf-1', workflowName: 'Mail beantworten', trigger: 'manual', status: 'success',
      startedAt: '2026-11-29T10:00:00.000Z', durationMs: 42_500, stepCount: 3, models: ['qwen3.8:27b-mlx'], resultKind: 'note',
      noteRel: 'Inbox/202611291000 - Zur Prüfung.md', writtenCount: 1
    })
  })
})

describe('Prüfsumme der Definition', () => {
  it('ändert sich nicht durch Verschieben, Umbenennen oder Reihenfolge — wohl aber durch Einstellungen und Verbindungen', () => {
    const base = sha(definitionMaterial(WF))
    const moved = { ...WF, name: 'Anders', nodes: [...WF.nodes].reverse().map(n => ({ ...n, position: { x: 9, y: 9 } })), edges: [...WF.edges].reverse() }
    expect(sha(definitionMaterial(moved))).toBe(base)
    const cfg = { ...WF, nodes: WF.nodes.map(n => (n.id === 'n_reply' ? { ...n, config: { model: 'anderes' } } : n)) }
    expect(sha(definitionMaterial(cfg))).not.toBe(base)
    const edge = { ...WF, edges: WF.edges.slice(0, 1) }
    expect(sha(definitionMaterial(edge))).not.toBe(base)
  })
  it('canonicalize sortiert Schlüssel und lässt undefined weg', () => {
    expect(canonicalize({ b: 1, a: [2, { d: undefined, c: 3 }] })).toBe('{"a":[2,{"c":3}],"b":1}')
  })
})

describe('Kennung und Ablage', () => {
  it('nur Lauf-Kennungen in der erwarteten Form', () => {
    for (const ok of ['run-1795900000000-abc123', 'run-abc']) expect(isValidRunId(ok), ok).toBe(true)
    for (const bad of ['', 'run-', 'run-../../x', 'run-a/b', 'lauf-123', 'run-a b', 'run-' + 'a'.repeat(90), null, 5]) expect(isValidRunId(bad), String(bad)).toBe(false)
  })
  it('Dateiname → Kennung nur für gültige Protokolle; Beginn aus der Kennung ohne die Datei zu öffnen', () => {
    expect(runIdFromFileName('run-1795900000000-abc123.json')).toBe('run-1795900000000-abc123')
    for (const n of ['notizen.json', 'run-1.json.tmp', 'run-abc.txt', 'run-../x.json', '.json']) expect(runIdFromFileName(n), n).toBeNull()
    expect(startedAtFromRunId('run-1795900000000-abc123', '2026-11')).toBe(new Date(1795900000000).toISOString())
    expect(startedAtFromRunId('run-ohne-zeit', '2026-11')).toBe('2026-11-01T00:00:00.000Z')
  })

  it('Monatsordner aus dem Beginn', () => {
    expect(runRecordMonth('2026-11-29T10:00:00.000Z')).toBe('2026-11')
    expect(runRecordMonth('kaputt')).toBe('1970-01')
  })
})

describe('Aufbewahrung', () => {
  const now = Date.parse('2026-11-29T12:00:00.000Z')
  const day = 86_400_000
  it('entfernt, was älter als die Frist ist, und von den übrigen die ältesten über der Höchstzahl', () => {
    const entries = [
      { file: 'heute', startedAt: new Date(now - 1000).toISOString() },
      { file: 'vorgestern', startedAt: new Date(now - 2 * day).toISOString() },
      { file: 'alt', startedAt: new Date(now - 400 * day).toISOString() },
      { file: 'kaputt', startedAt: 'kein datum' }
    ]
    expect(runRecordsToPrune(entries, now).sort()).toEqual(['alt', 'kaputt'])
    expect(runRecordsToPrune(entries, now, { maxCount: 1 }).sort()).toEqual(['alt', 'kaputt', 'vorgestern'])
  })
  it('innerhalb der Grenzen bleibt alles', () => {
    const entries = Array.from({ length: 5 }, (_, i) => ({ file: `f${i}`, startedAt: new Date(now - i * day).toISOString() }))
    expect(runRecordsToPrune(entries, now)).toEqual([])
  })
})
