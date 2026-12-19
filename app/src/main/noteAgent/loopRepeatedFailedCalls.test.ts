// Die Bremse in der Schleife selbst (agy F20/F24): Der Baustein für sich war getestet, die
// Einbindung nicht — vier Fehlerwege liefen daran vorbei, und mehrere Aufrufe in einer Antwort
// beendeten den Lauf, bevor das Modell eine Ablehnung gesehen hatte.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { promises as fs } from 'fs'
import * as os from 'os'
import * as path from 'path'

vi.mock('../llm/chatClient', async (orig) => ({
  ...(await (orig as () => Promise<Record<string, unknown>>)()),
  chatWithTools: vi.fn(),
  catalogContextLength: vi.fn(async () => null)
}))

import { chatWithTools } from '../llm/chatClient'
import { runNoteAgentLoop } from './loop'
import type { AgentRun } from './runRegistry'

const mockChat = chatWithTools as unknown as ReturnType<typeof vi.fn>
let vault: string

function makeRun(): AgentRun {
  return {
    runId: 'run-stuck', senderId: 987_701, noteId: 'n', vaultPath: vault,
    targetFolderRel: 'Ziel', targetFolderAbs: path.join(vault, 'Ziel'),
    attachmentIds: [], instruction: 'Zeichne ein Schaubild', skills: [],
    status: 'running', abort: new AbortController(), seq: 0,
    results: new Map(), sources: new Set<string>(), datasets: new Map(),
    folderReads: new Map(), collectedFolders: new Set(), toolsUsed: new Set()
  } as unknown as AgentRun
}

type Call = { name: string; args: Record<string, unknown> }
const answer = (...calls: Call[]) => ({
  text: '', assistantMessage: { role: 'assistant', content: '' },
  toolCalls: calls.map((c, i) => ({ id: `c-${c.name}-${i}-${Math.random()}`, name: c.name, arguments: c.args }))
})
const done = { text: 'Fertig.', toolCalls: [], assistantMessage: { role: 'assistant', content: 'Fertig.' } }
const stub: Call = { name: 'write_excalidraw', args: { file_name: 'bild.excalidraw', diagram: 'schaubild', layout: 'gesamtbild', style: 'klar' } }

type Msg = { role: string; content: string }
const lastMessages = (): Msg[] => mockChat.mock.calls[mockChat.mock.calls.length - 1][0] as Msg[]

beforeEach(async () => {
  mockChat.mockReset()
  vault = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mindgraph-loop-stuck-')))
  await fs.mkdir(path.join(vault, 'Ziel'))
  await fs.writeFile(path.join(vault, 'a.md'), 'Inhalt', 'utf8')
})
afterEach(async () => { await fs.rm(vault, { recursive: true, force: true }) })

const run = (r = makeRun()) => runNoteAgentLoop({ run: r, noteContent: '', agentMemory: '', chatOptions: { backend: 'ollama' } as never, onStep: vi.fn(), onContext: vi.fn() })

describe('wortgleich wiederholter Fehlaufruf in der Schleife', () => {
  it('beendet den Lauf nach der dritten Runde mit dem Grund', async () => {
    mockChat.mockResolvedValue(answer(stub))
    await expect(run()).rejects.toThrow(/denselben abgelehnten Aufruf 3-mal wortgleich wiederholt.*"areas" fehlt/s)
    expect(mockChat).toHaveBeenCalledTimes(3)
  })

  it('dreimal derselbe Fehlaufruf in EINER Antwort beendet nichts: das Modell sieht erst die Ablehnungen', async () => {
    mockChat.mockResolvedValueOnce(answer(stub, stub, stub)).mockResolvedValue(done)
    const res = await run()
    expect(res.text).toContain('Fertig.')
    // Jeder der drei Aufrufe hat seine Antwort bekommen.
    const tools = lastMessages().filter(m => m.role === 'tool')
    expect(tools).toHaveLength(3)
    expect(tools.every(m => /"areas" fehlt/.test(m.content))).toBe(true)
  })

  it('ein anderer Aufruf dazwischen setzt zurück', async () => {
    mockChat
      .mockResolvedValueOnce(answer(stub)).mockResolvedValueOnce(answer(stub))
      .mockResolvedValueOnce(answer({ name: 'note_read', args: { path: 'a.md' } }))
      .mockResolvedValueOnce(answer(stub)).mockResolvedValueOnce(answer(stub))
      .mockResolvedValue(done)
    const res = await run()
    expect(res.text).toContain('Fertig.')
    expect(mockChat).toHaveBeenCalledTimes(6)
  })

  it('auch ein unbekanntes Werkzeug zählt', async () => {
    mockChat.mockResolvedValue(answer({ name: 'gibt_es_nicht', args: { x: 1 } }))
    await expect(run()).rejects.toThrow(/3-mal wortgleich wiederholt.*gibt_es_nicht/s)
    expect(mockChat).toHaveBeenCalledTimes(3)
  })

  it('ein erfolgreicher Aufruf daneben rettet den hängenden nicht', async () => {
    mockChat.mockResolvedValue(answer(stub, { name: 'note_read', args: { path: 'a.md' } }))
    await expect(run()).rejects.toThrow(/3-mal wortgleich wiederholt/)
    expect(mockChat).toHaveBeenCalledTimes(3)
  })

  it('mit schon geschriebenem Ergebnis sagt die Meldung, dass es erhalten bleibt', async () => {
    mockChat.mockResolvedValue(answer(stub))
    const r = makeRun()
    r.results.set('Ziel/notiz.md', { kind: 'note' } as never)
    await expect(run(r)).rejects.toThrow(/3-mal wortgleich wiederholt.*bleibt erhalten/s)
  })

  it('der Abschlusshinweis zum fehlenden Format bleibt dran', async () => {
    mockChat.mockResolvedValue(answer(stub))
    const r = makeRun()
    ;(r as unknown as { expectedMindmapSkill: string }).expectedMindmapSkill = 'Schaubild'
    await expect(run(r)).rejects.toThrow(/3-mal wortgleich wiederholt.*verlangt eine Excalidraw-Zeichnung/s)
  })
})
