// Auswahl „Ergebnis: Notiz, Word, Excel“ (26.12.2026): die übrigen Formate fehlen in Angebot UND Erlaubnis.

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
import { OFFICE_ONLY_BLOCKED, OFFICE_ONLY_HINT } from '../../shared/agentOfficeOnly'
import type { AgentRun } from './runRegistry'

const mockChat = chatWithTools as unknown as ReturnType<typeof vi.fn>
let vault: string
let calls: Array<{ messages: ChatMessage[]; tools: string[]; size: number }> = []

const makeRun = (extra: Partial<AgentRun> = {}): AgentRun => ({
  runId: 'run-office', senderId: 987_659, noteId: 'n', vaultPath: vault,
  targetFolderRel: 'Ziel', targetFolderAbs: path.join(vault, 'Ziel'),
  attachmentIds: [], instruction: 'Fasse zusammen', skills: [], skillsUsed: [],
  status: 'running', abort: new AbortController(), seq: 0,
  results: new Map(), sources: new Set<string>(), datasets: new Map(),
  folderReads: new Map(), collectedFolders: new Set(), toolsUsed: new Set(),
  ...extra
}) as unknown as AgentRun

function replies(...items: Array<{ text: string; call?: { name: string; arguments: Record<string, unknown> } }>): void {
  for (const item of items) {
    mockChat.mockImplementationOnce(async (messages: ChatMessage[], tools: Array<{ name: string }>) => {
      calls.push({ messages: messages.map(m => ({ ...m })), tools: tools.map(t => t.name), size: JSON.stringify(tools).length })
      return { text: item.text, toolCalls: item.call ? [{ id: 'c1', ...item.call }] : [], assistantMessage: { role: 'assistant', content: item.text } }
    })
  }
}
const loop = (run: AgentRun, continuation?: { priorMessages: ChatMessage[]; answer: string }) =>
  runNoteAgentLoop({ run, noteContent: '', agentMemory: '', chatOptions: { backend: 'ollama' } as never, onStep: vi.fn(), continuation })

beforeEach(async () => {
  mockChat.mockReset()
  calls = []
  vault = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mindgraph-loop-office-')))
})
afterEach(async () => { await fs.rm(vault, { recursive: true, force: true }) })

const SKILL = { name: 'Formular', description: 'Test', folderName: 'formular' }

describe('Ergebnis nur als Notiz, Word oder Excel', () => {
  it('lässt genau die übrigen Formate weg und halbiert die Beschreibungen annähernd', async () => {
    replies({ text: 'a' }, { text: 'b' })
    await loop(makeRun({ skills: [SKILL] }))
    await loop(makeRun({ skills: [SKILL], officeOnly: true }))
    const [all, office] = calls
    expect(all.tools.filter(n => !office.tools.includes(n)).sort()).toEqual([...OFFICE_ONLY_BLOCKED].sort())
    expect(office.tools).toEqual(expect.arrayContaining(['write_note', 'write_docx', 'write_xlsx', 'fill_docx_form', 'use_skill', 'note_read']))
    expect(office.size).toBeLessThan(all.size * 0.55)
    expect(office.messages[0].content).toContain('ERGEBNISFORMAT')
    expect(office.messages[0].content).not.toContain('write_html')
    expect(all.messages[0].content).not.toContain('ERGEBNISFORMAT')
  })

  it('führt ein weggelassenes Werkzeug auch dann nicht aus, wenn das Modell es nennt', async () => {
    replies({ text: '', call: { name: 'write_excalidraw', arguments: { file_name: 'a.excalidraw', title: 'M', branches: [{ text: 'A' }, { text: 'B' }] } } }, { text: 'fertig' })
    const run = makeRun({ officeOnly: true })
    await loop(run)
    expect(run.results.size).toBe(0)
    const answer = calls[1].messages.find(m => m.role === 'tool')?.content ?? ''
    expect(answer).toContain('unbekanntes Tool')
  })

  it('nennt am Ende den Grund, wenn der Auftrag eine Zeichnung verlangte', async () => {
    replies({ text: 'Hier der Inhalt.' })
    const res = await loop(makeRun({ officeOnly: true, instruction: 'Erstelle eine Mindmap zum Thema' }))
    expect(res.text).toContain(OFFICE_ONLY_HINT)
  })

  it('nennt den Grund auch, wenn ein Skill eine Präsentation erwartet', async () => {
    replies({ text: 'Hier der Inhalt.' })
    const res = await loop(makeRun({ officeOnly: true, expectedPptxSkill: 'Folien' }))
    expect(res.text).toContain(OFFICE_ONLY_HINT)
  })

  it('gilt im Folgelauf weiter', async () => {
    replies({ text: 'ok' })
    await loop(makeRun({ officeOnly: true }), { priorMessages: [{ role: 'system', content: 'alt' }, { role: 'user', content: 'Auftrag' }, { role: 'assistant', content: 'Frage?' }], answer: 'Kürzer bitte' })
    expect(calls[0].tools).not.toContain('write_pptx')
    expect(calls[0].tools).toContain('write_note')
  })

  it('ändert einen Recherche-Lauf nicht', async () => {
    const web = () => ({ enabled: true, wrote: true, searches: [], fetched: new Map(), allowedUrls: new Set() }) as unknown as AgentRun['web']
    replies({ text: 'a' }, { text: 'b' })
    await loop(makeRun({ web: web() })).catch(() => undefined)
    await loop(makeRun({ web: web(), officeOnly: true })).catch(() => undefined)
    expect(calls).toHaveLength(2)
    expect(calls[1].tools).toEqual(calls[0].tools)
    expect(calls[1].tools).toContain('write_html')
  })
})
