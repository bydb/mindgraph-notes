// Abgeschnittene Modellantworten (Ausgabegrenze), real am 27.10.2026: ein write_html-Aufruf
// lief zweimal in die 8192-Token-Grenze, wurde mit leeren Argumenten ausgeführt („Parameter
// fehlt") und das Modell schrieb dieselbe Seite erneut — Minuten ohne Fortschritt.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { promises as fs } from 'fs'
import * as os from 'os'
import * as path from 'path'

vi.mock('../llm/chatClient', async (orig) => {
  const o = await (orig as () => Promise<Record<string, (...a: never[]) => unknown>>)()
  return {
    ...o,
    chatWithTools: vi.fn(),
    // Kein Test geht ins Netz (agy F15): Katalog standardmäßig „keine Angabe“, einzelne Tests
    // geben Werte vor; das Vorwärmen des Preiskatalogs ist stillgelegt.
    catalogContextLength: vi.fn(async () => null),
    catalogMaxOutputTokens: vi.fn(async () => null),
    catalogReasoningParam: vi.fn(async () => false),
    warmPricingCache: vi.fn()
  }
})

import { chatWithTools, catalogContextLength, catalogMaxOutputTokens, catalogReasoningParam, type ChatMessage } from '../llm/chatClient'
import { runNoteAgentLoop } from './loop'
import type { AgentRun } from './runRegistry'
import { cutToolCallMessage } from './outputCut'

const mockChat = chatWithTools as unknown as ReturnType<typeof vi.fn>
let vault: string
let snapshots: ChatMessage[][] = []
// max_tokens je Aufruf — als Wert festgehalten, weil der Loop das Optionsobjekt später ändert.
let sentMaxTokens: Array<number | undefined> = []
const mockCatalogWindow = catalogContextLength as unknown as ReturnType<typeof vi.fn>
const mockCatalogMaxOut = catalogMaxOutputTokens as unknown as ReturnType<typeof vi.fn>
const mockCatalogReasoning = catalogReasoningParam as unknown as ReturnType<typeof vi.fn>
let sentReasoning: Array<number | undefined> = []

function makeRun(): AgentRun {
  return {
    runId: 'run-cut', senderId: 987_801, noteId: 'n', vaultPath: vault,
    targetFolderRel: 'Ziel', targetFolderAbs: path.join(vault, 'Ziel'),
    attachmentIds: [], instruction: 'Infografik', skills: [],
    status: 'running', abort: new AbortController(), seq: 0,
    results: new Map(), sources: new Set<string>(), datasets: new Map(),
    folderReads: new Map(), collectedFolders: new Set(), toolsUsed: new Set()
  } as unknown as AgentRun
}

type Reply = { text?: string; toolCalls?: Array<{ id: string; name: string; arguments: Record<string, unknown> }>; outputCut?: boolean; usage?: { promptTokens: number; completionTokens: number; reportedCostUsd: number } }
function replies(...list: Reply[]): void {
  for (const r of list) {
    mockChat.mockImplementationOnce(async (messages: ChatMessage[], _tools: unknown, opts?: { maxTokens?: number; reasoningMaxTokens?: number }) => {
      snapshots.push(messages.map(m => ({ ...m })))
      sentMaxTokens.push(opts?.maxTokens)
      sentReasoning.push(opts?.reasoningMaxTokens)
      const toolCalls = r.toolCalls ?? []
      return {
        text: r.text ?? '', toolCalls, backend: 'ollama', outputCut: r.outputCut, usage: r.usage,
        assistantMessage: { role: 'assistant', content: r.text ?? '', tool_calls: toolCalls.length ? toolCalls : undefined }
      }
    })
  }
}

const cutWrite = (id: string): Reply => ({ toolCalls: [{ id, name: 'write_note', arguments: {} }], outputCut: true })
const loop = (run: AgentRun) =>
  runNoteAgentLoop({ run, noteContent: '', agentMemory: '', chatOptions: { backend: 'ollama' } as never, onStep: vi.fn() })

beforeEach(async () => {
  mockChat.mockReset()
  // Auch unverbrauchte Einmal-Vorgaben eines abgebrochenen Tests verwerfen (agy F15).
  mockCatalogWindow.mockReset().mockResolvedValue(null)
  mockCatalogMaxOut.mockReset().mockResolvedValue(null)
  mockCatalogReasoning.mockReset().mockResolvedValue(false)
  sentReasoning = []
  snapshots = []
  sentMaxTokens = []
  vault = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mindgraph-loop-cut-')))
  await fs.mkdir(path.join(vault, 'Ziel'))
})

afterEach(async () => {
  await fs.rm(vault, { recursive: true, force: true })
})

describe('abgeschnittene Modellantwort', () => {
  it('führt den abgeschnittenen Aufruf nicht aus und nennt dem Modell den wahren Grund', async () => {
    const run = makeRun()
    replies(cutWrite('tc1'), { text: 'Ich habe es kürzer gefasst.' })
    const res = await loop(run)
    expect(mockChat).toHaveBeenCalledTimes(2)
    expect(run.results.size).toBe(0)
    const toolReply = snapshots[1].at(-1)!
    expect(toolReply.role).toBe('tool')
    expect(toolReply.tool_call_id).toBe('tc1')
    expect(toolReply.content).toContain('Ausgabegrenze')
    expect(toolReply.content).toContain('NICHT ausgeführt')
    expect(toolReply.content).not.toContain('Parameter')
    expect(res.text).toBe('Ich habe es kürzer gefasst.')
  })

  it('bricht beim zweiten Abschneiden laut ab, statt weiter Minuten zu verbrennen', async () => {
    replies(cutWrite('tc1'), cutWrite('tc2'), { text: 'nie erreicht' })
    await expect(loop(makeRun())).rejects.toThrow(/2-mal die Grenze seiner Ausgabelänge/)
    expect(mockChat).toHaveBeenCalledTimes(2)
  })

  it('schickt bei abgeschnittenem Text ohne Werkzeugaufruf eine Nutzer-Nachricht zurück', async () => {
    replies({ text: '<html><body><svg', outputCut: true }, { text: 'Kurze Antwort.' })
    await loop(makeRun())
    const last = snapshots[1].at(-1)!
    expect(last.role).toBe('user')
    expect(last.content).toContain('abgeschnitten')
    expect(last.content).toContain('mehrere Dateien im selben Format')
  })

  it('meldet auch nach fertigem Ergebnis jedes Abschneiden zurück — darin kann ein zweiter Schreibaufruf stecken (F01)', async () => {
    const run = makeRun()
    run.results.set('r1', { kind: 'md', fileName: 'a.md' } as never)
    replies({ text: '{"name": "write_html", "arguments": {"title": "Seite", "body_html": "<p>', outputCut: true }, { text: 'Fertig.' })
    const res = await loop(run)
    expect(mockChat).toHaveBeenCalledTimes(2)
    expect(snapshots[1].at(-1)!.content).toContain('abgeschnitten')
    expect(res.text).toBe('Fertig.')
  })

  it('endet nach fertigem Ergebnis beim zweiten Abschneiden mit Vermerk statt mit Fehler', async () => {
    const run = makeRun()
    run.results.set('r1', { kind: 'md', fileName: 'a.md' } as never)
    replies({ text: 'lang…', outputCut: true }, { text: 'wieder lang…', outputCut: true })
    const res = await loop(run)
    expect(mockChat).toHaveBeenCalledTimes(2)
    expect(res.text).toContain('Jede bisher erzeugte Datei wurde vollständig geschrieben')
    expect(res.text).toContain('2-mal')
    expect(res.text).not.toContain('wieder lang')
  })

  it('zählt nur Abbrüche in Folge — dazwischen eine vollständige Antwort setzt zurück (F02)', async () => {
    replies(
      cutWrite('tc1'),
      { toolCalls: [{ id: 'tc2', name: 'list_target_folder', arguments: {} }] },
      cutWrite('tc3'),
      { text: 'Fertig nach kürzerer Fassung.' }
    )
    const res = await loop(makeRun())
    expect(mockChat).toHaveBeenCalledTimes(4)
    expect(res.text).toBe('Fertig nach kürzerer Fassung.')
  })

  it('rät nicht zum Formatwechsel, sondern zur Kürzung im verlangten Format (F03)', async () => {
    replies({ toolCalls: [{ id: 'tc1', name: 'write_html', arguments: {} }], outputCut: true }, { text: 'ok' })
    await loop(makeRun())
    const toolReply = snapshots[1].at(-1)!.content ?? ''
    expect(toolReply).toContain('im verlangten Format')
    expect(toolReply).not.toMatch(/Notiz statt/)
  })

  it('zählt im Web-Lauf ein Bild allein nicht als fertiges Ergebnis', async () => {
    const run = makeRun()
    run.results.set('img', { kind: 'jpg', fileName: 'bild.jpg' } as never)
    ;(run as unknown as { web: unknown }).web = { wrote: false, fetches: [], searches: 0, phase: 'write' }
    replies({ text: 'Hier ist die Seite: <html>…', outputCut: true }, { text: 'abbrechen' })
    await loop(run).catch(() => undefined)
    // Kein vorzeitiger Erfolg: der Loop meldet das Abschneiden und läuft weiter (danach der Web-Schubs).
    expect(mockChat.mock.calls.length).toBeGreaterThanOrEqual(2)
    expect(snapshots[1].at(-1)!.content).toContain('abgeschnitten')
  })
})

// Real am 07.12.2026 (run-4e4109975cca0862): Lehrgang in einer Datei über ein Cloud-Modell,
// zweimal 8192 Token. Die Meldungen rieten zu einem anderen Modell, obwohl die App die
// Grenze setzt, und der Begriffsnetz-Hinweis gab dem Modell die Schuld.
describe('Meldungen nach Abbruch an der Ausgabegrenze', () => {
  const cloudLoop = (run: AgentRun) =>
    runNoteAgentLoop({ run, noteContent: '', agentMemory: '', chatOptions: { backend: 'openrouter', maxTokens: 8_192 } as never, onStep: vi.fn() })

  it('nennt im Cloud-Lauf die Grenze der App und rät nicht zu einem anderen Modell', async () => {
    replies(cutWrite('tc1'), cutWrite('tc2'))
    const err = await cloudLoop(makeRun()).catch(e => e as Error)
    expect(err).toBeInstanceOf(Error)
    const text = (err as Error).message
    expect(text).toContain('2-mal abgeschnitten')
    expect(text).toContain('höchstens 8.192 Token')
    expect(text).toContain('Anbieter kann früher abschneiden')
    expect(text).toContain('Teile den Auftrag auf')
    expect(text).not.toContain('Modell mit längerer Ausgabe')
    // agy F01: seit der modellabhängigen Grenze wäre diese Aussage falsch.
    expect(text).not.toContain('ändert daran nichts')
  })

  it('lässt lokal den Rat zu einem Modell mit längerer Ausgabe stehen', async () => {
    replies(cutWrite('tc1'), cutWrite('tc2'))
    await expect(loop(makeRun())).rejects.toThrow(/Modell mit längerer Ausgabe/)
  })

  it('begründet die fehlende Zeichnung mit der Ausgabegrenze, nicht mit dem Modell', async () => {
    const run = makeRun()
    ;(run as unknown as { expectedMindmapSkill: string }).expectedMindmapSkill = 'Begriffsnetz'
    replies(cutWrite('tc1'), cutWrite('tc2'))
    const text = ((await cloudLoop(run).catch(e => e)) as Error).message
    expect(text).toContain('Der Skill „Begriffsnetz“ verlangt eine Excalidraw-Zeichnung')
    expect(text).toContain('endete an der Ausgabegrenze')
    expect(text).not.toContain('anderes Modell')
    expect(text).not.toContain('nicht erfolgreich aufgerufen')
  })

  it('schlägt dem Modell nach dem ersten Abschneiden das Aufteilen auf mehrere Dateien vor', async () => {
    replies(cutWrite('tc1'), { text: 'ok' })
    await loop(makeRun())
    const toolReply = snapshots[1].at(-1)!.content ?? ''
    expect(toolReply).toContain('mehrere Dateien im selben Format')
    expect(toolReply).toContain('im verlangten Format')
    // agy F06: nur Fließtext, und die Zwei-Dateien-Regel darf weitere Ergebnisse nicht verdrängen.
    expect(toolReply).toContain('nie für Zeichnungen, Präsentationen, Tabellen')
    expect(toolReply).toContain('erstellst du danach trotzdem')
  })

  it('schlägt das Aufteilen nicht vor, wo nur ein Schreibaufruf erlaubt ist oder das Werkzeug keinen Fließtext schreibt', () => {
    expect(cutToolCallMessage('write_note', { allowSplit: false })).not.toContain('mehrere Dateien')
    expect(cutToolCallMessage('write_excalidraw', { allowSplit: true })).not.toContain('mehrere Dateien')
    expect(cutToolCallMessage('write_html', { allowSplit: true })).toContain('mehrere Dateien')
  })

  // agy F01: ein einzelner Abbruch in der letzten Runde ist nicht „wiederholt“.
  it('nennt nach fertigem Ergebnis keine Wiederholung, wenn nur einmal abgeschnitten wurde', async () => {
    const { cutAfterResultNote } = await import('./outputCut')
    expect(cutAfterResultNote(1)).not.toMatch(/-mal|wiederholt/)
    expect(cutAfterResultNote(1)).toContain('weiterer Teil')
  })

  // agy F07: Der abgeschnittene Aufruf steht im Verlauf; ohne Antwort darauf lehnt der Anbieter
  // „Antworten und weitermachen“ mit HTTP 400 ab.
  it('speichert nach Teilergebnis einen fortsetzbaren Verlauf — jeder abgeschnittene Aufruf hat eine Antwort', async () => {
    const run = makeRun()
    run.results.set('r1', { kind: 'html', fileName: 'teil-1.html' } as never)
    replies(cutWrite('tc1'), cutWrite('tc2'))
    await cloudLoop(run)
    const transcript = (run as unknown as { transcript: ChatMessage[] }).transcript
    const calls = transcript.flatMap(m => m.role === 'assistant' ? (m.tool_calls ?? []).map(c => c.id) : [])
    const answered = new Set(transcript.filter(m => m.role === 'tool').map(m => m.tool_call_id))
    expect(calls).toEqual(['tc1', 'tc2'])
    expect(calls.every(id => answered.has(id))).toBe(true)
    expect(transcript.at(-1)!.role).toBe('tool')
  })

  // agy F13: Text ohne erkannten Aufruf — das Bruchstück hat der Nutzer nie gesehen.
  it('lässt ein abgeschnittenes Textbruchstück nicht als letzte Nachricht im gespeicherten Verlauf', async () => {
    const run = makeRun()
    run.results.set('r1', { kind: 'html', fileName: 'teil-1.html' } as never)
    replies({ text: 'erstes Bruchst', outputCut: true }, { text: '{"name": "write_html", "argum', outputCut: true })
    await cloudLoop(run)
    const transcript = (run as unknown as { transcript: ChatMessage[] }).transcript
    expect(transcript.some(m => (m.content ?? '').includes('"argum'))).toBe(false)
    // agy F16: nicht auf user enden — die Antwort des Nutzers folgt als nächste user-Nachricht.
    expect(transcript.at(-1)).toEqual({ role: 'assistant', content: expect.stringContaining('abgebrochen und verworfen') })
    const roles = transcript.filter(m => m.role !== 'system' && m.role !== 'tool').map(m => m.role)
    expect(roles.some((r, i) => i > 0 && r === 'user' && roles[i - 1] === 'user')).toBe(false)
    // Das verworfene Bruchstück zählt im Folgelauf nicht mit.
    const longCut = { text: 'x'.repeat(40_000), outputCut: true }
    const run2 = makeRun()
    run2.results.set('r1', { kind: 'html', fileName: 'teil-1.html' } as never)
    replies({ text: 'kurz', outputCut: true }, longCut)
    await cloudLoop(run2)
    const shortStand = (run as unknown as { transcriptTokens: number }).transcriptTokens
    expect(Math.abs((run2 as unknown as { transcriptTokens: number }).transcriptTokens - shortStand)).toBeLessThan(200)

    // Fortsetzung über den echten Loop: der Verlauf wird angenommen, Rollen wechseln sauber.
    replies({ text: 'Teil 2 folgt.' })
    const cont = await runNoteAgentLoop({
      run: makeRun(), noteContent: '', agentMemory: '', chatOptions: { backend: 'openrouter', maxTokens: 8_192 } as never, onStep: vi.fn(),
      continuation: { priorMessages: transcript, answer: 'Bitte Teil 2.', priorTokens: 2_000 }
    })
    expect(cont.text).toContain('Teil 2 folgt.')
    const sent = snapshots.at(-1)!.filter(m => m.role !== 'system' && m.role !== 'tool').map(m => m.role)
    expect(sent.at(-1)).toBe('user')
    expect(sent.some((r, i) => i > 0 && r === 'user' && sent[i - 1] === 'user')).toBe(false)
  })

  // agy F14: gleiche Unterscheidung wie beim PowerPoint-Hinweis.
  it('zeigt bei fehlender Zeichnung und anderem Ergebnis nicht „bevor die Zeichnung entstanden ist“', async () => {
    const run = makeRun()
    ;(run as unknown as { expectedMindmapSkill: string }).expectedMindmapSkill = 'Begriffsnetz'
    run.results.set('r1', { kind: 'html', fileName: 'seite.html' } as never)
    replies({ text: 'lang…', outputCut: true }, { text: 'lang…', outputCut: true })
    const res = await cloudLoop(run)
    expect(res.text).toContain('nur ein anderes Format')
    expect(res.text).not.toContain('bevor die Zeichnung entstanden ist')
  })

  it('schreibt bei einem einzelnen Abbruch kein „1-mal“', async () => {
    const { repeatedCutMessage, cutAfterResultNote } = await import('./outputCut')
    for (const text of [repeatedCutMessage(1, { cloudCap: 8_192 }), repeatedCutMessage(1), cutAfterResultNote(1)]) {
      expect(text).not.toContain('1-mal')
      expect(text).not.toMatch(/ {2}/)
    }
    expect(repeatedCutMessage(2)).toContain('2-mal die Grenze')
  })

  it('zeigt bei fehlender Präsentation und anderem Ergebnis nicht „bevor die Präsentation geschrieben war“', async () => {
    const run = makeRun()
    ;(run as unknown as { expectedPptxSkill: string }).expectedPptxSkill = 'Folien'
    run.results.set('r1', { kind: 'md', fileName: 'a.md' } as never)
    replies({ text: 'lang…', outputCut: true }, { text: 'lang…', outputCut: true })
    const res = await cloudLoop(run)
    expect(res.text).toContain('nur ein anderes Format')
    expect(res.text).not.toContain('bevor die Präsentation geschrieben war')
  })
})

// agy F09: Die Verdrahtung im Loop war ungetestet — ohne Modell blieb das Fenster „angenommen“.
describe('Ausgabegrenze aus dem Katalog im Loop', () => {
  const cloudOptions = { backend: 'openrouter', maxTokens: 8_192, openrouterModel: 'anbieter/modell', openrouterApiKey: 'k' }
  const steps: string[] = []
  const cloudLoop = (run: AgentRun) => {
    steps.length = 0
    return runNoteAgentLoop({ run, noteContent: '', agentMemory: '', chatOptions: { ...cloudOptions } as never, onStep: (_seq, _kind, text) => { steps.push(String(text)) } })
  }

  it('fordert die Katalog-Grenze an, nennt sie im Laufprotokoll und in der Abbruchmeldung', async () => {
    mockCatalogWindow.mockResolvedValueOnce(1_048_576)
    mockCatalogMaxOut.mockResolvedValueOnce(943_718)
    replies(cutWrite('tc1'), cutWrite('tc2'))
    const err = await cloudLoop(makeRun()).catch(e => e as Error)
    expect(sentMaxTokens).toEqual([32_000, 32_000])
    expect(steps.some(s => s.includes('Antwort bis 32.000 Token'))).toBe(true)
    expect((err as Error).message).toContain('höchstens 32.000 Token')
  })

  it('bleibt beim kleineren Katalogwert des Modells', async () => {
    mockCatalogWindow.mockResolvedValueOnce(1_048_576)
    mockCatalogMaxOut.mockResolvedValueOnce(4_096)
    replies({ text: 'Fertig.' })
    await cloudLoop(makeRun())
    expect(sentMaxTokens).toEqual([4_096])
  })

  // agy F03: kam der Katalog nach dem Start, wuchs nur das Fenster — max_tokens blieb bei 8 192.
  it('zieht die Ausgabegrenze nach, wenn der Katalog erst während des Laufs kommt', async () => {
    mockCatalogWindow.mockResolvedValueOnce(null).mockResolvedValueOnce(1_048_576)
    mockCatalogMaxOut.mockResolvedValueOnce(943_718)
    replies({ toolCalls: [{ id: 'tc1', name: 'list_target_folder', arguments: {} }] }, { text: 'Fertig.' })
    await cloudLoop(makeRun())
    expect(sentMaxTokens).toEqual([8_192, 32_000])
    expect(steps.some(s => s.includes('nachgeliefert') && s.includes('Antwort bis 32.000 Token'))).toBe(true)
  })

  // agy F12: kleines Modell, Katalogfenster unter der Annahme — die kleinere Grenze gilt trotzdem.
  it('hält die kleinere Katalog-Grenze auch ohne Katalogfenster ein und nennt sie im Protokoll', async () => {
    mockCatalogWindow.mockResolvedValueOnce(16_384)
    mockCatalogMaxOut.mockResolvedValueOnce(4_096)
    replies({ text: 'Fertig.' })
    await cloudLoop(makeRun())
    expect(sentMaxTokens).toEqual([4_096])
    expect(steps.some(s => s.includes('unbekannt') && s.includes('Antwort bis 4.096 Token'))).toBe(true)
  })

  // agy F11/F12: später Katalog eines kleinen Modells — Fenster wächst nicht, Grenze sinkt trotzdem.
  it('senkt die Ausgabegrenze, wenn der späte Katalog ein Modell mit kleiner Ausgabe meldet', async () => {
    mockCatalogWindow.mockResolvedValueOnce(null).mockResolvedValueOnce(16_384)
    mockCatalogMaxOut.mockResolvedValueOnce(4_096)
    replies({ toolCalls: [{ id: 'tc1', name: 'list_target_folder', arguments: {} }] }, { text: 'Fertig.' })
    await cloudLoop(makeRun())
    expect(sentMaxTokens).toEqual([8_192, 4_096])
  })

  // agy F10: fast volles Fenster — die angeforderte Antwort schrumpft auf den freien Platz.
  it('fordert unter Lesedruck nur so viel Antwort an, wie im Fenster frei ist', async () => {
    mockCatalogWindow.mockResolvedValueOnce(1_048_576)
    mockCatalogMaxOut.mockResolvedValueOnce(943_718)
    mockChat.mockImplementationOnce(async (_m: ChatMessage[], _t: unknown, opts?: { maxTokens?: number }) => {
      sentMaxTokens.push(opts?.maxTokens)
      const toolCalls = [{ id: 'tc1', name: 'list_target_folder', arguments: {} }]
      return { text: '', toolCalls, backend: 'openrouter', promptTokens: 110_000, assistantMessage: { role: 'assistant', content: '', tool_calls: toolCalls } }
    })
    replies({ text: 'Fertig.' })
    await cloudLoop(makeRun())
    expect(sentMaxTokens[0]).toBe(32_000)
    expect(sentMaxTokens[1]).toBeLessThanOrEqual(128_000 - 110_000)
    expect(sentMaxTokens[1]).toBeGreaterThanOrEqual(8_192)
  })

  // F08: Denkbudget nur mit Katalogkennzeichen, ein Viertel der Antwortgrenze, im Protokoll sichtbar.
  it('schickt ein Denkbudget mit, wenn der Katalog die Steuerung ausweist', async () => {
    mockCatalogWindow.mockResolvedValueOnce(1_048_576)
    mockCatalogMaxOut.mockResolvedValueOnce(943_718)
    mockCatalogReasoning.mockResolvedValueOnce(true)
    replies({ text: 'Fertig.' })
    await cloudLoop(makeRun())
    expect(sentMaxTokens).toEqual([32_000])
    expect(sentReasoning).toEqual([8_000])
    expect(steps.some(s => s.includes('davon Denkschritte bis 8.000'))).toBe(true)
  })

  it('schickt kein Denkbudget ohne Katalogkennzeichen', async () => {
    mockCatalogWindow.mockResolvedValueOnce(1_048_576)
    mockCatalogMaxOut.mockResolvedValueOnce(943_718)
    replies({ text: 'Fertig.' })
    await cloudLoop(makeRun())
    expect(sentReasoning).toEqual([undefined])
    expect(steps.some(s => s.includes('Denkschritte'))).toBe(false)
  })

  it('zieht das Denkbudget mit dem späten Katalog nach', async () => {
    mockCatalogWindow.mockResolvedValueOnce(null).mockResolvedValueOnce(1_048_576)
    mockCatalogMaxOut.mockResolvedValueOnce(943_718)
    mockCatalogReasoning.mockResolvedValueOnce(true)
    replies({ toolCalls: [{ id: 'tc1', name: 'list_target_folder', arguments: {} }] }, { text: 'Fertig.' })
    await cloudLoop(makeRun())
    expect(sentReasoning).toEqual([undefined, 8_000])
  })
})

// F08 Teil 2: Kostengrenze je Lauf — anhalten statt weiter ausgeben, fortsetzbar.
describe('Kostengrenze je Cloud-Lauf', () => {
  const toolCall = (id: string) => ({ id, name: 'list_target_folder', arguments: {} })
  const paid = (usd: number, extra: Reply): Reply => ({ usage: { promptTokens: 10, completionTokens: 10, reportedCostUsd: usd }, ...extra })
  const steps: string[] = []
  const costLoop = (run: AgentRun, costLimitUsd: number | undefined) => {
    steps.length = 0
    return runNoteAgentLoop({ run, noteContent: '', agentMemory: '', chatOptions: { backend: 'openrouter', maxTokens: 8_192, openrouterModel: 'anbieter/modell', openrouterApiKey: 'k' } as never, costLimitUsd, onStep: (_s, _k, text) => { steps.push(String(text)) } })
  }

  it('hält vor dem nächsten Aufruf an, nennt Betrag und Grenze und bleibt fortsetzbar', async () => {
    const run = makeRun()
    replies(paid(0.8, { toolCalls: [toolCall('a')] }), paid(1.3, { toolCalls: [toolCall('b')] }), { text: 'nie erreicht' })
    const res = await costLoop(run, 2)
    expect(mockChat).toHaveBeenCalledTimes(2)
    expect(res.text).toContain('2,10 USD')
    expect(res.text).toContain('Kostengrenze von 2,00 USD')
    expect(res.text).toContain('Antworten und weitermachen')
    expect(res.hitMaxIterations).toBe(false)
    expect(steps.some(s => s.includes('Kostengrenze erreicht'))).toBe(true)
    const transcript = (run as unknown as { transcript: ChatMessage[] }).transcript
    expect(transcript.at(-1)!.role).toBe('tool')
  })

  it('läuft unter der Grenze und bei abgeschalteter Grenze durch', async () => {
    replies(paid(0.8, { toolCalls: [toolCall('a')] }), paid(0.9, { text: 'Fertig.' }))
    expect((await costLoop(makeRun(), 2)).text).toContain('Fertig.')
    mockChat.mockReset()
    replies(paid(5, { toolCalls: [toolCall('a')] }), paid(5, { text: 'Fertig.' }))
    expect((await costLoop(makeRun(), 0)).text).toContain('Fertig.')
  })

  it('zählt in der Fortsetzung neu', async () => {
    const run = makeRun()
    replies(paid(2.5, { toolCalls: [toolCall('a')] }))
    await costLoop(run, 2)
    const transcript = (run as unknown as { transcript: ChatMessage[] }).transcript
    mockChat.mockReset()
    replies(paid(0.3, { text: 'Weiter und fertig.' }))
    const cont = await runNoteAgentLoop({
      run: makeRun(), noteContent: '', agentMemory: '', chatOptions: { backend: 'openrouter', maxTokens: 8_192, openrouterModel: 'anbieter/modell', openrouterApiKey: 'k' } as never, costLimitUsd: 2, onStep: vi.fn(),
      continuation: { priorMessages: transcript, answer: 'mach weiter', priorTokens: 2_000 }
    })
    expect(cont.text).toContain('Weiter und fertig.')
  })

  it('meldet den Halt am Ergebnis, damit danach kein bezahlter Folgeaufruf mehr kommt (agy F23)', async () => {
    replies(paid(2.5, { toolCalls: [toolCall('a')] }))
    expect((await costLoop(makeRun(), 2)).stoppedAtCostLimit).toBe(true)
    mockChat.mockReset()
    replies(paid(0.1, { text: 'Fertig.' }))
    expect((await costLoop(makeRun(), 2)).stoppedAtCostLimit).toBeUndefined()
  })

  // agy F24: Halt direkt nach einem internen Schubs → gespeicherter Verlauf endet auf `user`.
  it('setzt nach einem Halt hinter einem internen Schubs ohne zwei Nutzer-Nachrichten in Folge fort', async () => {
    const run = makeRun()
    replies(paid(2.5, { text: '' }))
    const res = await costLoop(run, 2)
    expect(res.stoppedAtCostLimit).toBe(true)
    const transcript = (run as unknown as { transcript: ChatMessage[] }).transcript
    expect(transcript.at(-1)!.role).toBe('user')
    mockChat.mockReset()
    replies(paid(0.1, { text: 'Weiter und fertig.' }))
    await runNoteAgentLoop({
      run: makeRun(), noteContent: '', agentMemory: '', chatOptions: { backend: 'openrouter', maxTokens: 8_192, openrouterModel: 'anbieter/modell', openrouterApiKey: 'k' } as never, costLimitUsd: 2, onStep: vi.fn(),
      continuation: { priorMessages: transcript, answer: 'mach weiter', priorTokens: 2_000 }
    })
    const sent = mockChat.mock.calls[0][0] as ChatMessage[]
    const roles = sent.map(m => m.role)
    expect(roles.some((r, i) => r === 'user' && roles[i + 1] === 'user')).toBe(false)
    // Der Mock hält den Verlauf als Referenz — nach dem Aufruf hängt die Antwort schon daran.
    expect(sent.filter(m => m.role === 'user').at(-1)!.content).toContain('mach weiter')
  })

  // agy F28: Halt direkt nach einer abgeschnittenen Antwort — das Bruchstück darf nicht nackt im Verlauf bleiben.
  it('ersetzt beim Halt nach einer abgeschnittenen Antwort das Bruchstück im gespeicherten Verlauf', async () => {
    const run = makeRun()
    replies(paid(2.5, { text: 'halber Text ohne Ende', outputCut: true }))
    const res = await costLoop(run, 2)
    expect(res.stoppedAtCostLimit).toBe(true)
    const transcript = (run as unknown as { transcript: ChatMessage[] }).transcript
    expect(transcript.some(m => (m.content ?? '').includes('halber Text ohne Ende'))).toBe(false)
    expect(transcript.filter(m => m.role === 'assistant').at(-1)!.content).toContain('an der Ausgabegrenze abgebrochen')
  })

  it('warnt einmal, wenn der Anbieter keinen Verbrauch meldet (agy F21)', async () => {
    replies({ toolCalls: [toolCall('a')] }, { toolCalls: [toolCall('b')] }, { text: 'Fertig.' })
    await costLoop(makeRun(), 2)
    expect(steps.filter(s => s.includes('keinen Verbrauch gemeldet'))).toHaveLength(1)
    mockChat.mockReset()
    replies({ text: 'Fertig.' })
    await costLoop(makeRun(), 0)
    expect(steps.some(s => s.includes('keinen Verbrauch gemeldet'))).toBe(false)
  })
})
