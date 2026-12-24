// Nachdenken im Agentenlauf (23.12.2026): Es geht innerhalb eines Laufs an Ollama zurück, damit der
// Zwischenspeicher weiter passt — und darf dabei weder den Überlauf-Wächter auslösen noch in den
// Folgelauf geraten.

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
import type { AgentRun } from './runRegistry'

const mockChat = chatWithTools as unknown as ReturnType<typeof vi.fn>
let vault: string
let run: AgentRun
let snapshots: ChatMessage[][] = []

function answer(item: { text?: string; thinking?: string; call?: boolean; tool?: { name: string; arguments: Record<string, unknown> }; promptTokens: number; during?: () => void }): void {
  mockChat.mockImplementationOnce(async (messages: ChatMessage[]) => {
    snapshots.push(messages.map(m => ({ ...m })))
    item.during?.()
    const toolCalls = item.call || item.tool ? [{ id: `c${snapshots.length}`, ...(item.tool ?? { name: 'gibt_es_nicht', arguments: {} }) }] : []
    return {
      text: item.text ?? '', toolCalls, promptTokens: item.promptTokens,
      assistantMessage: { role: 'assistant', content: item.text ?? '', thinking: item.thinking, tool_calls: toolCalls.length ? toolCalls : undefined }
    }
  })
}

beforeEach(async () => {
  mockChat.mockReset()
  snapshots = []
  vault = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mindgraph-loop-thinking-')))
  run = {
    runId: 'run-thinking', senderId: 987_658, noteId: 'n', vaultPath: vault,
    targetFolderRel: 'Ziel', targetFolderAbs: path.join(vault, 'Ziel'),
    attachmentIds: [], instruction: 'Bericht', skills: [],
    status: 'running', abort: new AbortController(), seq: 0,
    results: new Map(), sources: new Set<string>(), datasets: new Map(),
    folderReads: new Map(), collectedFolders: new Set(), toolsUsed: new Set()
  } as unknown as AgentRun
})
afterEach(async () => { await fs.rm(vault, { recursive: true, force: true }) })

const loop = (extra: Record<string, unknown> = {}) =>
  runNoteAgentLoop({ run, noteContent: '', agentMemory: '', chatOptions: { backend: 'ollama' } as never, onStep: vi.fn(), ...extra })

describe('Nachdenken im Agentenlauf', () => {
  it('schickt das Nachdenken in der nächsten Runde mit', async () => {
    answer({ thinking: 'Erst suchen.', call: true, promptTokens: 20_000 })
    answer({ text: 'Fertig.', promptTokens: 20_100 })
    await loop()
    expect(mockChat.mock.calls[0][2]).toMatchObject({ keepThinking: true })
    expect(snapshots[1].find(m => m.role === 'assistant')?.thinking).toBe('Erst suchen.')
  })

  it('kleinerer Prompt nach einer Nutzernachricht ist mit Nachdenken keine Kürzung', async () => {
    answer({ thinking: 'Langes Nachdenken', call: true, promptTokens: 20_000, during: () => { run.interjections = ['Kürzer bitte'] } })
    answer({ text: 'Fertig.', promptTokens: 15_000 })
    await expect(loop()).resolves.toMatchObject({ text: 'Fertig.' })
  })

  it('ohne Nutzernachricht bleibt der Überlauf-Wächter scharf', async () => {
    answer({ thinking: 'Langes Nachdenken', call: true, promptTokens: 20_000 })
    answer({ text: 'Fertig.', promptTokens: 15_000 })
    await expect(loop()).rejects.toThrow()
  })

  it('nimmt das Nachdenken nicht in den Folgelauf mit', async () => {
    answer({ text: 'Fertig.', promptTokens: 20_000 })
    await loop({ continuation: { answer: 'Weiter', priorMessages: [
      { role: 'user', content: 'Bericht' },
      { role: 'assistant', content: 'Welcher?', thinking: 'Unklar.' }
    ] } })
    expect(snapshots[0].some(m => m.thinking)).toBe(false)
    expect(snapshots[0].some(m => m.content === 'Welcher?')).toBe(true)
  })
})

// Beide Fälle real am 23.12.2026: qwen3.8:27b-mlx, 20 Rückmeldungen, Fenster 32 768.
describe('Voller Kontext', () => {
  const read = { name: 'note_read', arguments: { path: 'a.md' } }
  const write = { name: 'write_note', arguments: { file_name: 'Auswertung.md', markdown: '# Auswertung\n\nText.' } }
  const long = (words: number): string => 'Überlegung '.repeat(words)
  beforeEach(async () => { await fs.writeFile(path.join(vault, 'a.md'), 'Inhalt', 'utf8') })

  it('weniger Werkzeuge im Schreibschritt sind keine Kürzung: die Notiz bleibt', async () => {
    answer({ tool: read, promptTokens: 25_000 })
    answer({ tool: read, promptTokens: 25_050 })
    answer({ tool: write, promptTokens: 20_400 })
    answer({ text: 'Fertig.', promptTokens: 25_500 })
    await expect(loop()).resolves.toMatchObject({ text: expect.stringContaining('Fertig.') })
    expect((mockChat.mock.calls[2][1] as Array<{ name: string }>).every(t => t.name.startsWith('write_'))).toBe(true)
    expect(run.results.size).toBe(1)
  })

  it('langes Nachdenken vor dem Schreiben sprengt die nächste Runde nicht', async () => {
    answer({ tool: write, thinking: long(3_000), promptTokens: 19_000 })
    answer({ text: 'Fertig.', promptTokens: 20_000 })
    await loop()
    expect(snapshots[1].some(m => m.thinking)).toBe(false)
    expect(run.results.size).toBe(1)
  })

  it('Nachdenken weicht, bevor ein Leseaufruf abgelehnt wird', async () => {
    answer({ tool: read, thinking: long(1_500), promptTokens: 21_000 })
    answer({ text: 'Fertig.', promptTokens: 21_200 })
    await loop()
    expect(snapshots[1].find(m => m.role === 'tool')?.content).toContain('Inhalt')
    expect(snapshots[1].some(m => m.thinking)).toBe(false)
  })

  it('bei knappem, aber ausreichendem Platz bleibt das Nachdenken stehen', async () => {
    answer({ tool: read, thinking: long(100), promptTokens: 20_000 })
    answer({ text: 'Fertig.', promptTokens: 20_500 })
    await loop()
    expect(snapshots[1].some(m => m.thinking)).toBe(true)
  })
})
