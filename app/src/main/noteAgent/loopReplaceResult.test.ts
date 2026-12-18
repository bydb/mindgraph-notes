// Jedes Format nur einmal je Lauf (18.12.2026): eine neue Fassung ersetzt die vorige, höchstens zweimal.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { promises as fs } from 'fs'
import * as os from 'os'
import * as path from 'path'

vi.mock('../llm/chatClient', async (orig) => ({
  ...(await (orig as () => Promise<Record<string, unknown>>)()),
  chatWithTools: vi.fn()
}))

import { chatWithTools, type ChatMessage } from '../llm/chatClient'
import { runNoteAgentLoop } from './loop'
import { finishRun, inheritContinuation, peekContinuation, type AgentRun, type RunContinuation } from './runRegistry'

const mockChat = chatWithTools as unknown as ReturnType<typeof vi.fn>
let vault: string
let seen: ChatMessage[][] = []

function makeRun(): AgentRun {
  return {
    runId: `run-replace-${Math.random().toString(36).slice(2)}`, senderId: 987_659, noteId: 'n', vaultPath: vault,
    targetFolderRel: 'Ziel', targetFolderAbs: path.join(vault, 'Ziel'),
    attachmentIds: [], instruction: 'Schreibe eine Notiz', skills: [],
    status: 'running', abort: new AbortController(), seq: 0,
    results: new Map(), sources: new Set<string>(), datasets: new Map(),
    folderReads: new Map(), collectedFolders: new Set(), toolsUsed: new Set()
  } as unknown as AgentRun
}

const write = (id: string, name: string, content: string) =>
  ({ text: '', toolCalls: [{ id, name: 'write_note', arguments: { file_name: name, markdown: content } }] })

function replies(...items: Array<{ text: string; toolCalls?: unknown[] }>): void {
  for (const item of items) {
    mockChat.mockImplementationOnce(async (messages: ChatMessage[]) => {
      seen.push(messages.map(m => ({ ...m })))
      return { text: item.text, toolCalls: item.toolCalls ?? [], assistantMessage: { role: 'assistant', content: item.text } }
    })
  }
}

beforeEach(async () => {
  mockChat.mockReset()
  seen = []
  vault = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mindgraph-loop-replace-')))
})
afterEach(async () => { await fs.rm(vault, { recursive: true, force: true }) })

const loop = (run: AgentRun) =>
  runNoteAgentLoop({ run, noteContent: '', agentMemory: '', chatOptions: { backend: 'ollama' } as never, onStep: vi.fn() })

describe('Ein Ergebnis je Format', () => {
  it('eine zweite Fassung ersetzt die erste: es bleibt eine Karte, die alte Datei ist weg', async () => {
    const run = makeRun()
    replies(write('a', 'erste.md', '# Erste Fassung\n\nText eins.'), write('b', 'zweite.md', '# Zweite Fassung\n\nText zwei.'), { text: 'Fertig.' })
    await loop(run)
    const results = [...run.results.values()]
    expect(results).toHaveLength(1)
    expect(results[0].suggestedName).toBe('zweite.md')
    expect(await fs.readFile(results[0].stagingPath, 'utf8')).toContain('Zweite Fassung')
    const staged = await fs.readdir(path.dirname(results[0].stagingPath))
    // Genau eine Zwischendatei bleibt — die der neuen Fassung (eigener Name je Ergebnis, agy F19).
    expect(staged).toEqual([path.basename(results[0].stagingPath)])
    expect(String(seen[2].at(-1)!.content)).toContain('ERSETZT')
    await fs.rm(path.dirname(results[0].stagingPath), { recursive: true, force: true })
  })

  it('nach zwei Ersetzungen wird ein weiterer Schreibversuch abgelehnt, die dritte Fassung bleibt', async () => {
    const run = makeRun()
    replies(
      write('a', 'n.md', '# Fassung 1\n\nText.'), write('b', 'n.md', '# Fassung 2\n\nText.'),
      write('c', 'n.md', '# Fassung 3\n\nText.'), write('d', 'n.md', '# Fassung 4\n\nText.'),
      { text: 'Fertig.' }
    )
    await loop(run)
    const results = [...run.results.values()]
    expect(results).toHaveLength(1)
    expect(await fs.readFile(results[0].stagingPath, 'utf8')).toContain('Fassung 3')
    expect(String(seen[4].at(-1)!.content)).toContain('NICHT noch einmal')
    await fs.rm(path.dirname(results[0].stagingPath), { recursive: true, force: true })
  })

  it('eine über die Shell übergebene Datei gleichen Formats bleibt stehen (agy F10)', async () => {
    const run = makeRun()
    run.results.set('s1', { resultId: 's1', stagingPath: path.join(vault, 'shell.md'), suggestedName: 'shell.md', kind: 'md', summary: 'Mit Shell erzeugt', sources: [], consumed: false })
    replies(write('a', 'notiz.md', '# Notiz\n\nText.'), { text: 'Fertig.' })
    await loop(run)
    expect([...run.results.values()].map(r => r.suggestedName).sort()).toEqual(['notiz.md', 'shell.md'])
    const own = [...run.results.values()].find(r => r.suggestedName === 'notiz.md')!
    await fs.rm(path.dirname(own.stagingPath), { recursive: true, force: true })
  })

  it('nach erlaubtem Aufteilen ersetzt Teil 2 nicht Teil 1 (agy F10)', async () => {
    const run = makeRun()
    run.splitAllowed = true
    replies(write('a', 'Teil 1.md', '# Teil 1\n\nText.'), write('b', 'Teil 2.md', '# Teil 2\n\nText.'), { text: 'Fertig.' })
    await loop(run)
    const results = [...run.results.values()]
    expect(results.map(r => r.suggestedName).sort()).toEqual(['Teil 1.md', 'Teil 2.md'])
    await fs.rm(path.dirname(results[0].stagingPath), { recursive: true, force: true })
  })

  it('der Folgelauf erbt Quellen, genutzte Skills und das erwartete Format des Vorgängers (agy F03)', () => {
    const run = makeRun()
    ;(run as unknown as { skillsUsed: unknown[] }).skillsUsed = []
    const prev = {
      runId: 'alt', vaultPath: vault, instruction: 'x', transcript: [], datasets: new Map(), folderReads: new Map(), collectedFolders: new Set(),
      sources: ['Notiz A.md'], skillsUsed: [{ id: 'pptx', label: 'PowerPoint nach Vorlage' }], expectedPptxSkill: 'PowerPoint nach Vorlage', htmlSourceStyles: '<style>a{}</style>'
    } as unknown as RunContinuation
    inheritContinuation(run, prev)
    expect([...run.sources]).toEqual(['Notiz A.md'])
    expect(run.skillsUsed).toEqual([{ id: 'pptx', label: 'PowerPoint nach Vorlage' }])
    expect(run.expectedPptxSkill).toBe('PowerPoint nach Vorlage')
    expect(run.htmlSourceStyles).toBe('<style>a{}</style>')
  })

  it('zwei Karten mit gleichem Dateinamen teilen sich keine Zwischendatei (agy F19)', async () => {
    const run = makeRun()
    run.splitAllowed = true
    replies(write('a', 'Teil 1.md', '# Teil 1\n\nErste Fassung.'), write('b', 'Teil 1.md', '# Teil 1\n\nKorrigierte Fassung.'), { text: 'Fertig.' })
    await loop(run)
    const results = [...run.results.values()]
    expect(results).toHaveLength(2)
    expect(results[0].stagingPath).not.toBe(results[1].stagingPath)
    expect(await fs.readFile(results[0].stagingPath, 'utf8')).toContain('Erste Fassung')
    expect(await fs.readFile(results[1].stagingPath, 'utf8')).toContain('Korrigierte Fassung')
    await fs.rm(path.dirname(results[0].stagingPath), { recursive: true, force: true })
  })

  it('das erwartete Format wird nur vererbt, solange die Datei fehlt (agy F17)', () => {
    const run = makeRun()
    ;(run as unknown as { skillsUsed: unknown[] }).skillsUsed = []
    run.expectedPptxSkill = 'PowerPoint nach Vorlage'
    run.transcript = []
    // Gegenprobe: ohne Datei wandert die Erwartung mit.
    const open = { ...run, runId: 'offen', results: new Map(), status: 'running' } as AgentRun
    finishRun(open, 'done')
    expect(peekContinuation(open.senderId, 'offen')?.expectedPptxSkill).toBe('PowerPoint nach Vorlage')
    run.results.set('p1', { resultId: 'p1', stagingPath: '/x', suggestedName: 'a.pptx', kind: 'pptx', summary: '', sources: [], consumed: false, replaceable: true })
    finishRun(run, 'done')
    expect(peekContinuation(run.senderId, run.runId)).not.toBeNull()
    expect(peekContinuation(run.senderId, run.runId)?.expectedPptxSkill).toBeUndefined()
  })
})
