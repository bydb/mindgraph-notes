// Vertragstest des Web-Lauf-Abschlusses (Phase 3, 0e): ein Web-Lauf darf NICHT erfolgreich
// enden, ohne dass write_note erfolgreich ausgeführt wurde. chatWithTools ist gemockt (kein
// echtes Modell) — das Modell „stoppt" hier ohne je zu schreiben.

import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../llm/chatClient', async (orig) => ({
  ...(await (orig as () => Promise<Record<string, unknown>>)()),
  chatWithTools: vi.fn()
}))

import { chatWithTools } from '../llm/chatClient'
import { runNoteAgentLoop } from './loop'
import type { AgentRun, WebRunState } from './runRegistry'

const mockChat = chatWithTools as unknown as ReturnType<typeof vi.fn>

function makeRun(web?: WebRunState): AgentRun {
  return {
    runId: 'run-test', senderId: 987654, noteId: 'n', vaultPath: '/tmp/vault',
    targetFolderRel: 'Ordner', targetFolderAbs: '/tmp/vault/Ordner',
    attachmentIds: [], instruction: 'Recherchiere X', skills: [],
    status: 'running', abort: new AbortController(), seq: 0,
    results: new Map(), sources: new Set<string>(), web
  } as unknown as AgentRun
}

function makeWeb(overrides: Partial<WebRunState> = {}): WebRunState {
  return {
    config: { provider: 'searxng', searxngUrl: 'https://searx.example/' },
    apiKey: null, phase: 'search', allowedUrls: new Set(), queries: [], fetches: [],
    searchCount: 0, fetchCount: 0, wrote: false, ...overrides
  }
}

const noToolCalls = { text: 'fertig', toolCalls: [], assistantMessage: { role: 'assistant', content: 'fertig' } }
const runWithChatOptions = (web: WebRunState | undefined, chatOptions: Record<string, unknown>) =>
  runNoteAgentLoop({ run: makeRun(web), noteContent: '', agentMemory: '', chatOptions: chatOptions as never, onStep: () => {} })
const run = (web?: WebRunState) => runWithChatOptions(web, {})

beforeEach(() => mockChat.mockReset())

describe('Shell-Allowlist des Harness', () => {
  it('enthält standardmäßig keine Shell-Werkzeuge', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    await run()
    const names = mockChat.mock.calls[0][1].map((t: { name: string }) => t.name)
    expect(names).not.toContain('shell_execute')
    expect(names).not.toContain('shell_stage_file')
  })

  it('bietet sie erst mit Main-seitiger Freigabe an und nennt die erzwungenen Schutzgrenzen', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    const agentRun = makeRun()
    agentRun.shell = { cwd: '/tmp/work', commands: 0, guardrails: { readScope: 'attachments', network: false }, profile: '(version 1)\n(allow default)\n', tmpDir: '/tmp/work/tmp' }
    await runNoteAgentLoop({ run: agentRun, noteContent: '', agentMemory: '', chatOptions: {} as never, onStep: () => {} })
    const names = mockChat.mock.calls[0][1].map((t: { name: string }) => t.name)
    expect(names).toContain('shell_execute')
    expect(names).toContain('shell_stage_file')
    const prompt = mockChat.mock.calls[0][0][0].content
    expect(prompt).toContain('SCHUTZGRENZEN')
    expect(prompt).toContain('Lesen: nur Anhänge · Schreiben: nur Arbeitsordner · Netz: gesperrt')
    expect(prompt).toContain('Kein Netz')
    expect(prompt).not.toContain('KEINE Sandbox')
    expect(prompt).not.toContain('Du kannst nichts direkt im Vault ändern')
  })
})

describe('Agent-Ausführungsprofil', () => {
  it('setzt von sich aus kein Profil — auch nicht für Thinking-Modelle', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    await runWithChatOptions(undefined, { backend: 'ollama', ollamaModel: 'qwen3.8:27b-mlx' })
    expect(mockChat.mock.calls[0][2].executionProfile).toBeUndefined()
  })

  it('reicht ein vom Aufrufer gesetztes Profil unverändert durch', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    const executionProfile = {
      id: 'explizit-preserve',
      ollama: { thinkingMode: 'preserve', temperature: 1, topP: 0.95 }
    }
    await runWithChatOptions(undefined, { backend: 'ollama', ollamaModel: 'qwen3.8:27b-mlx', executionProfile })
    expect(mockChat.mock.calls[0][2].executionProfile).toEqual(executionProfile)
  })
})

describe('Web-Lauf-Abschluss (0e: genau ein Write)', () => {
  it('Web-Lauf ohne erfolgreichen Write endet NICHT erfolgreich (Fehler statt ok)', async () => {
    mockChat.mockResolvedValue(noToolCalls) // Modell schreibt nie
    await expect(run(makeWeb())).rejects.toThrow(/ohne Ergebnis|keine Notiz/i)
    // Es wurde nachgefasst (nudge) → mindestens zwei Modell-Aufrufe.
    expect(mockChat.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('Web-Lauf MIT geschriebenem Ergebnis endet erfolgreich', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    const res = await run(makeWeb({ wrote: true, phase: 'write' }))
    expect(res.text).toBe('fertig')
    expect(res.hitMaxIterations).toBe(false)
  })

  it('Nicht-Web-Lauf endet ohne Write ganz normal erfolgreich', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    const res = await run(undefined)
    expect(res.text).toBe('fertig')
    expect(res.hitMaxIterations).toBe(false)
  })
})

// Regression 30.07.2026: write_html war im Web-Lauf aus der Allowlist geflogen, während der
// Skill „Wissenschaftliche Webseite" es verlangte. Das Modell rief write_note mit .html auf,
// bekam „benutze write_html" — ein Werkzeug, das der Lauf nicht hatte — und drehte eine
// Fehler-Schleife (real mit kimi-k3, bis ein Netzabbruch den Lauf killte).
describe('Werkzeug-Allowlist im Web-Lauf', () => {
  const toolNames = (callIndex = 0) =>
    (mockChat.mock.calls[callIndex][1] as Array<{ name: string }>).map(t => t.name)

  it('bietet write_note, write_html, write_pptx und write_xlsx an, aber keine Word-Formate', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    await run(makeWeb({ wrote: true, phase: 'write' }))
    const names = toolNames()
    expect(names).toContain('write_note')
    expect(names).toContain('write_html')
    // PowerPoint seit 01.10.2026 auch im Web-Lauf: die App hängt eine Quellenfolie an.
    expect(names).toContain('write_pptx')
    expect(names).toContain('web_search')
    // Excel seit 25.10.2026 auch im Web-Lauf: die App hängt ein Blatt „Quellen“ an (B2).
    expect(names).toContain('write_xlsx')
    expect(names).not.toContain('write_docx')
    expect(names).not.toContain('fill_docx_form')
  })

  it('Nicht-Web-Lauf bietet die Office-Formate weiterhin an', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    await run(undefined)
    const names = toolNames()
    expect(names).toContain('write_xlsx')
    expect(names).toContain('write_html')
    expect(names).not.toContain('web_search')
  })
})

// Punkt 1 (01.10.2026): Ein PowerPoint-Skill war geladen, am Ende lag nur eine .md vor —
// ohne Erklärung. Der Hinweis gehört deterministisch in die Abschlussnachricht.
describe('Hinweis, wenn ein PowerPoint-Skill keine .pptx ergibt', () => {
  it('nennt den Skill und den Grund, wenn ein anderes Format geschrieben wurde', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    const agentRun = makeRun()
    agentRun.expectedPptxSkill = 'PowerPoint nach Vorlage'
    agentRun.results.set('r1', { kind: 'md' } as never)
    const res = await runNoteAgentLoop({ run: agentRun, noteContent: '', agentMemory: '', chatOptions: {} as never, onStep: () => {} })
    expect(res.text).toContain('fertig')
    expect(res.text).toContain('„PowerPoint nach Vorlage“ verlangt eine PowerPoint-Datei')
    expect(res.text).toContain('anderes Format')
  })

  it('schweigt, wenn eine .pptx entstanden ist oder kein PowerPoint-Skill geladen war', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    const withPptx = makeRun()
    withPptx.expectedPptxSkill = 'PowerPoint nach Vorlage'
    withPptx.results.set('r1', { kind: 'pptx' } as never)
    expect((await runNoteAgentLoop({ run: withPptx, noteContent: '', agentMemory: '', chatOptions: {} as never, onStep: () => {} })).text).toBe('fertig')
    expect((await run()).text).toBe('fertig')
  })
})

// 21.10.2026: Mindmap-Auftrag mit eingeschaltetem Globus ergab eine Markdown-Notiz, den Grund
// nannte nur das Modell. Die App sagt ihn selbst — auch ohne geladenen Skill.
describe('Hinweis, wenn eine Mindmap verlangt war und keine entstanden ist', () => {
  const finish = (agentRun: AgentRun) =>
    runNoteAgentLoop({ run: agentRun, noteContent: '', agentMemory: '', chatOptions: {} as never, onStep: () => {} })

  it('nennt die Webrecherche als Grund, wenn der Web-Lauf eine Notiz schrieb', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    const agentRun = makeRun(makeWeb({ wrote: true }))
    agentRun.instruction = 'Erstelle eine Mindmap zu Hochtouren'
    agentRun.results.set('r1', { kind: 'md' } as never)
    const res = await finish(agentRun)
    expect(res.text).toContain('verlangt eine Zeichnung (Mindmap')
    expect(res.text).toContain('ohne Web')
  })

  it('nennt den Skill und das Modell als Grund außerhalb der Webrecherche', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    const agentRun = makeRun()
    agentRun.expectedMindmapSkill = 'Mindmap'
    agentRun.results.set('r1', { kind: 'md' } as never)
    const res = await finish(agentRun)
    expect(res.text).toContain('„Mindmap“ verlangt eine Excalidraw-Zeichnung')
    expect(res.text).toContain('anderes Modell')
  })

  it('prüft bei einer Fortsetzung nur den Nachtrag, nicht den alten Auftrag (Codex F01)', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    const agentRun = makeRun()
    agentRun.instruction = 'Erstelle eine Mindmap zu Hochtouren\n\nNachtrag: Ja, häng noch eine kurze Notiz an'
    agentRun.results.set('r1', { kind: 'md' } as never)
    const res = await runNoteAgentLoop({
      run: agentRun, noteContent: '', agentMemory: '', chatOptions: {} as never, onStep: () => {},
      continuation: { priorMessages: [], answer: 'Ja, häng noch eine kurze Notiz an' }
    })
    expect(res.text).toBe('fertig')
  })

  it('schweigt, wenn die Mindmap entstanden ist', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    const agentRun = makeRun()
    agentRun.instruction = 'Mindmap zu meinen Projekten'
    agentRun.expectedMindmapSkill = 'Mindmap'
    agentRun.results.set('r1', { kind: 'excalidraw' } as never)
    expect((await finish(agentRun)).text).toBe('fertig')
  })
})

describe('Hinweis auch bei Abbruch ohne Ergebnis (Codex F32)', () => {
  it('hängt den PowerPoint-Hinweis an die Fehlermeldung eines Web-Laufs ohne Write', async () => {
    mockChat.mockResolvedValue(noToolCalls)
    const agentRun = makeRun(makeWeb())
    agentRun.expectedPptxSkill = 'PowerPoint nach Vorlage'
    await expect(runNoteAgentLoop({ run: agentRun, noteContent: '', agentMemory: '', chatOptions: {} as never, onStep: () => {} }))
      .rejects.toThrow(/ohne Ergebnis beendet.*„PowerPoint nach Vorlage“ verlangt eine PowerPoint-Datei/)
  })
})
