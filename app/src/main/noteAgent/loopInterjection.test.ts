// Dazwischenreden (18.12.2026): Ein Hinweis des Nutzers während des Laufs kommt vor dem nächsten
// Modellaufruf im Verlauf an — und nicht mehr, sobald ein Ergebnis geschrieben ist.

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
import { interjectionsClosed, MAX_REPLACEMENTS, type AgentRun } from './runRegistry'

const mockChat = chatWithTools as unknown as ReturnType<typeof vi.fn>
let vault: string
let run: AgentRun
let snapshots: ChatMessage[][] = []

function makeRun(): AgentRun {
  return {
    runId: 'run-interject', senderId: 987_657, noteId: 'n', vaultPath: vault,
    targetFolderRel: 'Ziel', targetFolderAbs: path.join(vault, 'Ziel'),
    attachmentIds: [], instruction: 'Präsentation bauen', skills: [],
    status: 'running', abort: new AbortController(), seq: 0,
    results: new Map(), sources: new Set<string>(), datasets: new Map(),
    folderReads: new Map(), collectedFolders: new Set(), toolsUsed: new Set()
  } as unknown as AgentRun
}

/** Antwort ohne Werkzeug; `during` läuft, während das Modell „arbeitet“ (so kommt ein Hinweis mitten im Aufruf an). */
function answers(...items: Array<{ text: string; during?: () => void }>): void {
  for (const item of items) {
    mockChat.mockImplementationOnce(async (messages: ChatMessage[]) => {
      snapshots.push(messages.map(m => ({ ...m })))
      item.during?.()
      return { text: item.text, toolCalls: [], assistantMessage: { role: 'assistant', content: item.text } }
    })
  }
}

beforeEach(async () => {
  mockChat.mockReset()
  snapshots = []
  vault = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mindgraph-loop-interject-')))
  run = makeRun()
})
afterEach(async () => { await fs.rm(vault, { recursive: true, force: true }) })

const loop = (onStep = vi.fn()) =>
  runNoteAgentLoop({ run, noteContent: '', agentMemory: '', chatOptions: { backend: 'ollama' } as never, onStep })

describe('Dazwischenreden', () => {
  it('ohne Hinweis ändert sich am Verlauf nichts', async () => {
    answers({ text: 'Fertig.' })
    await loop()
    expect(mockChat).toHaveBeenCalledTimes(1)
    expect(snapshots[0].filter(m => m.role === 'user')).toHaveLength(1)
  })

  it('ein wartender Hinweis steht vor dem nächsten Modellaufruf als Nutzernachricht im Verlauf', async () => {
    run.interjections = ['Höchstens sechs Folien']
    const onStep = vi.fn()
    answers({ text: 'Fertig.' })
    await loop(onStep)
    const last = snapshots[0].at(-1)!
    expect(last.role).toBe('user')
    expect(last.content).toContain('Höchstens sechs Folien')
    expect(run.interjections).toEqual([])
    expect(onStep.mock.calls.filter(c => c[1] === 'nutzer')).toHaveLength(1)
  })

  it('kommt der Hinweis während der Schlussantwort, endet der Lauf nicht, sondern arbeitet damit weiter', async () => {
    answers(
      { text: 'Die Gliederung steht.', during: () => { run.interjections = ['Mit einer Frage einsteigen'] } },
      { text: 'Einstieg geändert.' }
    )
    const res = await loop()
    expect(mockChat).toHaveBeenCalledTimes(2)
    expect(snapshots[1].at(-1)!.content).toContain('Mit einer Frage einsteigen')
    expect(res.text).toBe('Einstieg geändert.')
  })

  it('hängt den Hinweis an eine schon letzte Nutzernachricht an, statt eine zweite in Folge zu senden (agy F04)', async () => {
    run.interjections = ['Höchstens sechs Folien']
    answers({ text: 'Fertig.' })
    await loop()
    const users = snapshots[0].filter(m => m.role === 'user')
    expect(users).toHaveLength(1)
    expect(users[0].content).toContain('Präsentation bauen')
    expect(users[0].content).toContain('Höchstens sechs Folien')
  })

  it('steht ein ersetzbares Ergebnis, kommt der Hinweis an und nennt das Neuschreiben', async () => {
    run.results.set('r1', { resultId: 'r1', stagingPath: '/x', suggestedName: 'a.md', kind: 'md', summary: '', sources: [], consumed: false, replaceable: true })
    run.interjections = ['Weniger Text']
    answers({ text: 'Fertig.' })
    await loop()
    expect(String(snapshots[0].at(-1)!.content)).toContain('EINMAL vollständig neu')
    expect(run.interjections).toEqual([])
  })

  it('ein Bild zählt nicht als fertiges Ergebnis (agy F07)', async () => {
    run.results.set('b1', { resultId: 'b1', stagingPath: '/x', suggestedName: 'titel.jpg', kind: 'jpg', summary: '', sources: [], consumed: false })
    expect(interjectionsClosed(run)).toBe(false)
  })

  it('sind die Ersetzungen aufgebraucht, ist der Lauf für Hinweise zu', async () => {
    run.results.set('r1', { resultId: 'r1', stagingPath: '/x', suggestedName: 'a.md', kind: 'md', summary: '', sources: [], consumed: false, replaceable: true })
    expect(interjectionsClosed(run)).toBe(false)
    run.replacedKinds = new Map([['md', MAX_REPLACEMENTS]])
    expect(interjectionsClosed(run)).toBe(true)
  })

  it('passt der Hinweis nicht in den Platz, bleibt er liegen und der Lauf endet nach EINEM Aufruf (agy F15)', async () => {
    const onStep = vi.fn()
    // Der Server meldet ein fast volles Fenster; der Hinweis kommt währenddessen an.
    mockChat.mockImplementationOnce(async (messages: ChatMessage[]) => {
      snapshots.push(messages.map(m => ({ ...m })))
      run.interjections = ['Bitte kürzer']
      return { text: 'Fertig.', toolCalls: [], assistantMessage: { role: 'assistant', content: 'Fertig.' }, promptTokens: 30000 }
    })
    mockChat.mockImplementation(async () => { throw new Error('zweiter Aufruf darf nicht passieren') })
    await loop(onStep)
    expect(mockChat).toHaveBeenCalledTimes(1)
    expect(run.interjections).toEqual(['Bitte kürzer'])
    expect(onStep.mock.calls.filter(c => c[1] === 'nutzer')).toHaveLength(0)
  })

  it('steht nur ein Bild, nennt die Nachricht kein Neuschreiben (agy F18)', async () => {
    run.results.set('b1', { resultId: 'b1', stagingPath: '/x', suggestedName: 'titel.jpg', kind: 'jpg', summary: '', sources: [], consumed: false, replaceable: false })
    run.interjections = ['Weniger Text']
    answers({ text: 'Fertig.' })
    await loop()
    expect(String(snapshots[0].at(-1)!.content)).toContain('Weniger Text')
    expect(String(snapshots[0].at(-1)!.content)).not.toContain('EINMAL vollständig neu')
  })

  it('nach erlaubtem Aufteilen und nach einer Shell-Datei bleibt der Lauf für Hinweise offen (agy F18)', () => {
    run.results.set('s1', { resultId: 's1', stagingPath: '/x', suggestedName: 'shell.md', kind: 'md', summary: '', sources: [], consumed: false })
    expect(interjectionsClosed(run)).toBe(false)
    run.results.set('t1', { resultId: 't1', stagingPath: '/y', suggestedName: 'Teil 1.md', kind: 'md', summary: '', sources: [], consumed: false, replaceable: false })
    expect(interjectionsClosed(run)).toBe(true)
    run.splitAllowed = true
    expect(interjectionsClosed(run)).toBe(false)
  })

  it('nach einem Ergebnis, das sich nicht ersetzen lässt, wird nichts mehr zugestellt — der Hinweis bleibt für das Antwortfeld liegen', async () => {
    run.results.set('r1', { resultId: 'r1', stagingPath: '/x', suggestedName: 'a.md', kind: 'md', summary: '', sources: [], consumed: false, replaceable: false })
    run.interjections = ['Weniger Text']
    answers({ text: 'Fertig.' })
    await loop()
    expect(mockChat).toHaveBeenCalledTimes(1)
    expect(snapshots[0].some(m => (m.content ?? '').includes('Weniger Text'))).toBe(false)
    expect(run.interjections).toEqual(['Weniger Text'])
  })
})
