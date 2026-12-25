// „Erst abstimmen“ (18.12.2026): erster Durchgang ohne Schreibwerkzeuge, endet mit Entwurf und Fragen.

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
import { finishRun, peekContinuation, type AgentRun } from './runRegistry'

const mockChat = chatWithTools as unknown as ReturnType<typeof vi.fn>
let vault: string
let calls: Array<{ messages: ChatMessage[]; tools: string[] }> = []

function makeRun(extra: Partial<AgentRun> = {}): AgentRun {
  return {
    runId: 'run-plan', senderId: 987_658, noteId: 'n', vaultPath: vault,
    targetFolderRel: 'Ziel', targetFolderAbs: path.join(vault, 'Ziel'),
    attachmentIds: [], instruction: 'Präsentation zum Medienzentrum', skills: [],
    status: 'running', abort: new AbortController(), seq: 0,
    results: new Map(), sources: new Set<string>(), datasets: new Map(),
    folderReads: new Map(), collectedFolders: new Set(), toolsUsed: new Set(),
    ...extra
  } as unknown as AgentRun
}

type Reply = { text: string; toolCalls?: Array<{ id: string; name: string; arguments: Record<string, unknown> }> }
function replies(...items: Reply[]): void {
  for (const item of items) {
    mockChat.mockImplementationOnce(async (messages: ChatMessage[], tools: Array<{ name: string }>) => {
      calls.push({ messages: messages.map(m => ({ ...m })), tools: tools.map(t => t.name) })
      return { text: item.text, toolCalls: item.toolCalls ?? [], assistantMessage: { role: 'assistant', content: item.text } }
    })
  }
}

beforeEach(async () => {
  mockChat.mockReset()
  calls = []
  vault = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mindgraph-loop-plan-')))
})
afterEach(async () => { await fs.rm(vault, { recursive: true, force: true }) })

const loop = (run: AgentRun, continuation?: { priorMessages: ChatMessage[]; answer: string }) =>
  runNoteAgentLoop({ run, noteContent: '', agentMemory: '', chatOptions: { backend: 'ollama' } as never, onStep: vi.fn(), continuation })

/** Lauf erfolgreich beenden — legt den Stand zum Fortsetzen ab, wie in der App. */
function endRun(run: AgentRun): void {
  run.skillsUsed ??= []
  run.status = 'done'
  finishRun(run, 'done')
}

const QUESTION = 'ENTWURF: sechs Folien.\n\nFRAGEN: Soll ich mit einer Frage einsteigen?'

describe('Erst abstimmen', () => {
  it('bietet im ersten Durchgang kein Schreibwerkzeug an und sagt es im Systemprompt', async () => {
    replies({ text: QUESTION })
    await loop(makeRun({ planFirst: true }))
    expect(calls[0].tools.some(n => n.startsWith('write_'))).toBe(false)
    expect(calls[0].tools).toContain('note_read')
    expect(calls[0].messages[0].content).toContain('ERST ABSTIMMEN')
  })

  it('endet mit der Rückfrage, statt den Agenten zum Schreiben zurückzuschicken', async () => {
    replies({ text: QUESTION })
    const res = await loop(makeRun({ planFirst: true }))
    expect(mockChat).toHaveBeenCalledTimes(1)
    expect(res.text).toBe(QUESTION)
  })

  it('lehnt einen trotzdem versuchten Schreibaufruf ab', async () => {
    const run = makeRun({ planFirst: true })
    replies(
      { text: '', toolCalls: [{ id: 'c1', name: 'write_note', arguments: { file_name: 'x.md', markdown: 'y' } }] },
      { text: QUESTION }
    )
    await loop(run)
    expect(run.results.size).toBe(0)
    expect(calls[1].messages.at(-1)!.content).toContain('unbekanntes Tool')
  })

  it('ohne Schalter bleibt alles wie bisher', async () => {
    replies({ text: 'Fertig.' })
    await loop(makeRun())
    expect(calls[0].tools).toContain('write_note')
    expect(calls[0].messages[0].content).not.toContain('ERST ABSTIMMEN')
  })

  it('der Folgelauf nach der Antwort hat wieder Schreibwerkzeuge und den gewöhnlichen Prompt', async () => {
    replies({ text: 'Gebaut.' })
    await loop(makeRun({ planFirst: true }), { priorMessages: [{ role: 'user', content: 'Auftrag' }, { role: 'assistant', content: QUESTION }], answer: 'Passt so.' })
    expect(calls[0].tools).toContain('write_note')
    expect(calls[0].messages[0].content).not.toContain('ERST ABSTIMMEN')
  })

  it('externe Werkzeuge, die vor jedem Aufruf nachfragen, fehlen im ersten Durchgang (agy F01)', async () => {
    const tool = (name: string) => ({ name, description: name, parameters: { type: 'object', properties: {} }, isWrite: false, run: async () => ({ ok: true, content: 'ok' }) })
    const mcp = {
      tools: new Map([['mcp__erp__lesen', tool('mcp__erp__lesen')], ['mcp__erp__anlegen', tool('mcp__erp__anlegen')]]),
      helperTools: new Map(),
      targets: new Map([['mcp__erp__lesen', { confirmEachCall: false }], ['mcp__erp__anlegen', { confirmEachCall: true }]]),
      servers: []
    }
    replies({ text: QUESTION })
    await loop(makeRun({ planFirst: true, mcp } as never))
    expect(calls[0].tools).toContain('mcp__erp__lesen')
    expect(calls[0].tools).not.toContain('mcp__erp__anlegen')
  })

  // Codex F01 (25.12.2026): Beim Abstimmen fehlen die Schreibwerkzeuge im gemessenen Prompt. Der Folgelauf
  // übernahm die Messung, ohne die zurückkehrenden Beschreibungen mitzurechnen.
  it('rechnet im Folgelauf die zurückkehrenden Schreibwerkzeuge mit', async () => {
    const MEASURED = 26_000
    const planned = makeRun({ planFirst: true })
    mockChat.mockImplementationOnce(async () => ({ text: QUESTION, toolCalls: [], promptTokens: MEASURED, assistantMessage: { role: 'assistant', content: QUESTION } }))
    await loop(planned)
    endRun(planned)
    const prev = peekContinuation(planned.senderId, planned.runId)!

    replies({ text: 'Gebaut.' })
    const followUp = runNoteAgentLoop({
      run: makeRun(), noteContent: '', agentMemory: '', chatOptions: { backend: 'ollama' } as never, onStep: vi.fn(),
      continuation: { priorMessages: prev.transcript, answer: 'Passt so.', priorTokens: prev.transcriptTokens, priorToolTokens: prev.transcriptToolTokens }
    })
    // 26 000 gemessen + Schreibwerkzeuge passen nicht mehr in 32 768: laut stoppen statt überlaufen.
    await expect(followUp).rejects.toThrow(/Arbeitsspeicher des Modells/)
    expect(mockChat).toHaveBeenCalledTimes(1)
  })

  it('zählt im Folgelauf nichts doppelt, wenn die Werkzeuge gleich geblieben sind', async () => {
    const first = makeRun()
    mockChat.mockImplementationOnce(async () => ({ text: 'Fertig.', toolCalls: [], promptTokens: 26_000, assistantMessage: { role: 'assistant', content: 'Fertig.' } }))
    await loop(first)
    endRun(first)
    const prev = peekContinuation(first.senderId, first.runId)!
    replies({ text: 'Ergänzt.' })
    const res = await runNoteAgentLoop({
      run: makeRun(), noteContent: '', agentMemory: '', chatOptions: { backend: 'ollama' } as never, onStep: vi.fn(),
      continuation: { priorMessages: prev.transcript, answer: 'Mehr.', priorTokens: prev.transcriptTokens, priorToolTokens: prev.transcriptToolTokens }
    })
    expect(res.text).toContain('Ergänzt.')
    expect(mockChat).toHaveBeenCalledTimes(2)
  })
})
