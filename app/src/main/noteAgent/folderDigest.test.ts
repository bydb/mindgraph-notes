// folder_digest mit Ersatzmodell (Baustein C): Pakete, Fundstellenprüfung, Abdeckung,
// Erkennen-Schicht (Halbieren bei Kürzungsverdacht), Aufrufgrenze, Modellweg-Prüfung.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { promises as fs } from 'fs'
import * as os from 'os'
import * as path from 'path'

vi.mock('../llm/chatClient', async (orig) => ({
  ...(await (orig as () => Promise<Record<string, unknown>>)()),
  chatWithTools: vi.fn()
}))

import { chatWithTools } from '../llm/chatClient'
import { registerContextFolder, clearContextAttachments } from './contextFiles'
import { assertSameRoute, parseDigestArgs, runFolderDigest, type FolderDigestArgs } from './folderDigest'
import { estimateTokens } from '../../shared/contextBudget'
import type { AgentRun } from './runRegistry'
import { createNoteAgentRegistry } from './skills'

const mockChat = chatWithTools as unknown as ReturnType<typeof vi.fn>
const SENDER = 951_001
let root: string

/** Ersatzmodell: nennt je Datei im Paket einen Befund mit ihrer Fundstelle. */
function answerWithRefs(extra = ''): (messages: Array<{ content: string }>) => Promise<unknown> {
  return async messages => {
    const user = messages[1].content
    const refs = Array.from(user.matchAll(/Fundstelle: ([^>]+)>>>/g), m => m[1])
    const text = refs.map(r => `- Befund aus ${r} [${r}]`).join('\n') + extra
    return { text, toolCalls: [], assistantMessage: { role: 'assistant', content: text }, promptTokens: Math.ceil((messages[0].content.length + user.length) / 3) }
  }
}

async function journal(months: string[], perMonth: number, body = 'Eintrag'): Promise<string> {
  const folder = path.join(root, 'Journal')
  for (const m of months) {
    const dir = path.join(folder, '2026', m)
    await fs.mkdir(dir, { recursive: true })
    for (let d = 1; d <= perMonth; d++) {
      const day = String(d).padStart(2, '0')
      await fs.writeFile(path.join(dir, `2026-${m}-${day}.md`), `---\ndate: 2026-${m}-${day}\n---\n\n${body} ${m}-${day}`, 'utf8')
    }
  }
  return folder
}

async function setup(folder: string): Promise<AgentRun> {
  const reg = await registerContextFolder(SENDER, folder, false)
  if (!reg.ok) throw new Error(reg.error)
  return {
    runId: 'r-digest', senderId: SENDER, attachmentIds: [reg.attachment.id], abort: new AbortController(),
    sources: new Set<string>(), route: { kind: 'local', provider: 'ollama', providerLabel: 'Ollama', model: 'qwen-test' }
  } as unknown as AgentRun
}

const args = (over: Partial<FolderDigestArgs> = {}): FolderDigestArgs =>
  ({ folder: 'Journal', question: 'Was war wichtig?', groupBy: 'month', ...over })

function deps(run: AgentRun, over: Record<string, unknown> = {}) {
  return {
    senderId: SENDER, run,
    chatOptions: { backend: 'ollama', ollamaModel: 'qwen-test', numCtx: 32_768 } as never,
    maxResultTokens: () => 8_000,
    recordUsage: vi.fn(),
    ...over
  }
}

beforeEach(async () => {
  mockChat.mockReset()
  root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mindgraph-digest-')))
})

afterEach(async () => {
  clearContextAttachments(SENDER)
  await fs.rm(root, { recursive: true, force: true })
})

describe('folder_digest', () => {
  // agy F04/F15: Hilfsaufrufe eines Cloud-Laufs erben weder 20 Minuten noch die Grenze des Hauptaufrufs.
  it('begrenzt Cloud-Pakete auf 10 Minuten und nie über die Ausgabegrenze des Laufs', async () => {
    const run = await setup(await journal(['01'], 3))
    ;(run as unknown as { route: unknown }).route = undefined
    mockChat.mockImplementation(answerWithRefs())
    await runFolderDigest(args(), deps(run, { contextWindowTokens: 32_768, chatOptions: { backend: 'openrouter', maxTokens: 32_000, timeoutMs: 1_200_000 } }))
    expect(mockChat.mock.calls[0][2]).toMatchObject({ maxTokens: 2048, timeoutMs: 600_000 })
    mockChat.mockClear()
    await runFolderDigest(args(), deps(run, { contextWindowTokens: 32_768, chatOptions: { backend: 'openrouter', maxTokens: 1_024, timeoutMs: 1_200_000 } }))
    expect(mockChat.mock.calls[0][2]).toMatchObject({ maxTokens: 1_024, timeoutMs: 600_000 })
    expect(mockChat.mock.calls[0][2].reasoningMaxTokens).toBeUndefined()
    // F08: hat der Lauf ein Denkbudget, bekommen Pakete ein kleines.
    mockChat.mockClear()
    await runFolderDigest(args(), deps(run, { contextWindowTokens: 32_768, chatOptions: { backend: 'openrouter', maxTokens: 32_000, reasoningMaxTokens: 8_000 } }))
    expect(mockChat.mock.calls[0][2]).toMatchObject({ maxTokens: 2048, reasoningMaxTokens: 1_024 })
  })

  it('lässt lokale Pakete bei der Zeitgrenze des Laufs', async () => {
    const run = await setup(await journal(['01'], 3))
    mockChat.mockImplementation(answerWithRefs())
    await runFolderDigest(args(), deps(run, { chatOptions: { backend: 'ollama', ollamaModel: 'qwen-test', numCtx: 32_768, timeoutMs: 1_200_000 } }))
    expect(mockChat.mock.calls[0][2]).toMatchObject({ timeoutMs: 1_200_000 })
  })

  it('wertet jede Datei aus, gruppiert nach Monat und meldet vollständige Abdeckung', async () => {
    const run = await setup(await journal(['01', '02', '03'], 3))
    mockChat.mockImplementation(answerWithRefs())
    const d = deps(run)
    const res = await runFolderDigest(args(), d)
    expect(res.ok).toBe(true)
    expect(mockChat).toHaveBeenCalledTimes(3) // ein Paket je Monat
    expect(mockChat.mock.calls[0][1]).toEqual([]) // werkzeuglos
    expect(mockChat.mock.calls[0][2]).toMatchObject({ ollamaNumPredict: 4096, ollamaThink: false, maxTokens: 4096, telemetryModule: 'note-agent', telemetryRunId: 'r-digest' })
    expect(res.content).toContain('## 2026-01')
    expect(res.content).toContain('## 2026-03')
    expect(res.content).toContain('[2026/02/2026-02-03.md]')
    expect(res.content).toContain('9 Dateien gefunden — 9 vollständig ausgewertet')
    expect(res.coverageLine).toBe('Ordner-Auswertung: 9 Dateien, 9 vollständig ausgewertet')
    expect(d.recordUsage).toHaveBeenCalledTimes(3)
  })

  // agy F23: bis zu 50 bezahlte Aufrufe, bevor der Agent wieder an seiner Kostenprüfung vorbeikommt.
  it('hört an der Kostengrenze des Laufs auf und meldet die ausgelassenen Pakete', async () => {
    const run = await setup(await journal(['01', '02', '03'], 3))
    mockChat.mockImplementation(answerWithRefs())
    let asked = 0
    const d = deps(run, { overCostLimit: vi.fn(async () => ++asked >= 2) })
    const res = await runFolderDigest(args(), d)
    expect(mockChat).toHaveBeenCalledTimes(1)
    expect(res.content).toContain('Kostengrenze des Laufs erreicht — 2 Pakete nicht ausgewertet')
    expect(res.content).toContain('## 2026-01')
  })

  // agy F26: Ist die Grenze schon vor der Auswertung erreicht, läuft auch das erste Paket nicht.
  it('macht keinen einzigen Aufruf, wenn die Kostengrenze schon erreicht ist', async () => {
    const run = await setup(await journal(['01', '02', '03'], 3))
    mockChat.mockImplementation(answerWithRefs())
    const res = await runFolderDigest(args(), deps(run, { overCostLimit: async () => true }))
    expect(mockChat).not.toHaveBeenCalled()
    expect(res.content).toContain('Kostengrenze des Laufs erreicht — 3 Pakete nicht ausgewertet')
  })

  it('verwirft Befunde mit fremder Fundstelle und zählt sie', async () => {
    const run = await setup(await journal(['01'], 2))
    mockChat.mockImplementation(answerWithRefs('\n- erfunden [anderer/ordner.md]\n- ohne Fundstelle'))
    const res = await runFolderDigest(args(), deps(run))
    expect(res.content).not.toContain('erfunden')
    expect(res.content).toContain('2 Befunde ohne gültige Fundstelle wurden verworfen.')
  })

  it('Zeitraum-Filter lässt Dateien sichtbar aus statt still', async () => {
    const run = await setup(await journal(['01', '02'], 2))
    mockChat.mockImplementation(answerWithRefs())
    const res = await runFolderDigest(args({ from: '2026-02-01', to: '2026-02-28' }), deps(run))
    expect(mockChat).toHaveBeenCalledTimes(1)
    expect(res.content).toContain('4 Dateien gefunden — 2 vollständig ausgewertet')
    expect(res.content).toContain('2 × Filter: Zeitraum')
  })

  it('lokal: Platz für die Antwort und Dateien je Paket richten sich nach dem Fenster', async () => {
    // 900 geschätzte Token je Datei: ohne Stückziel entstehen bei 32k zwei Pakete mit 13 + 7.
    const run = await setup(await journal(['01'], 20, 'Wort '.repeat(520)))
    mockChat.mockImplementation(answerWithRefs())
    const sizes = () => mockChat.mock.calls.map(c => (c[0][1].content.match(/Fundstelle: /g) ?? []).length)
    for (const [numCtx, output, first] of [[32_768, 4_096, 8], [16_384, 3_276, 8], [8_192, 2_048, 5]]) {
      mockChat.mockClear()
      const res = await runFolderDigest(args(), deps(run, { chatOptions: { backend: 'ollama', ollamaModel: 'qwen-test', numCtx } }))
      expect(mockChat.mock.calls[0][2]).toMatchObject({ maxTokens: output, ollamaNumPredict: output })
      expect(sizes()[0]).toBeLessThanOrEqual(first)
      expect(sizes().reduce((a, b) => a + b, 0)).toBe(20)
      expect(res.content).toContain('20 Dateien gefunden — 20 vollständig ausgewertet')
      if (numCtx === 32_768) expect(sizes()).toEqual([8, 8, 4])
    }
  })

  it('halbiert ein Paket bei Kürzungsverdacht und wertet die Hälften aus', async () => {
    const run = await setup(await journal(['01'], 4))
    let first = true
    mockChat.mockImplementation(async (messages: Array<{ content: string }>) => {
      if (first) {
        first = false
        // Server meldet viel weniger Prompt-Token als gesendet → stille Kürzung
        return { text: '- egal [x]', toolCalls: [], assistantMessage: { role: 'assistant', content: '' }, promptTokens: 5 }
      }
      return answerWithRefs()(messages)
    })
    const res = await runFolderDigest(args(), deps(run))
    expect(mockChat).toHaveBeenCalledTimes(3)
    expect(res.content).toContain('4 Dateien gefunden — 4 vollständig ausgewertet')
  })

  it('verweigert vorab, wenn mehr als 40 Aufrufe nötig wären — mit Weg zum Eingrenzen', async () => {
    const run = await setup(await journal(['01', '02', '03'], 14, 'Langer Text über den Tag. '.repeat(190)))
    const res = await runFolderDigest(args(), deps(run, { chatOptions: { backend: 'ollama', ollamaModel: 'qwen-test', numCtx: 6_000 } }))
    expect(res.ok).toBe(false)
    expect(res.content).toMatch(/bräuchte \d+ Modellaufrufe/)
    expect(res.content).toContain('subfolder')
    expect(mockChat).not.toHaveBeenCalled()
  })

  it('hört bei sehr großen Ordnern schon beim Lesen auf, statt alles in den Speicher zu laden (F47)', async () => {
    const run = await setup(await journal(['01', '02', '03'], 20, 'Langer Text über den Tag. '.repeat(400)))
    const res = await runFolderDigest(args(), deps(run, { chatOptions: { backend: 'ollama', ollamaModel: 'qwen-test', numCtx: 6_000 } }))
    expect(res.ok).toBe(false)
    expect(res.content).toMatch(/schon nach \d+ von 60 Dateien/)
    expect(res.content).toContain('subfolder')
    expect(mockChat).not.toHaveBeenCalled()
  })

  it('zählt per kinds/subfolder Ausgefiltertes und nicht lesbare Formate in der Abdeckung (F39)', async () => {
    const folder = await journal(['01', '02'], 2)
    await fs.writeFile(path.join(folder, '2026', '01', 'liste.csv'), 'a;b\n1;2\n', 'utf8')
    await fs.writeFile(path.join(folder, '2026', '01', 'bild.xyz'), 'x', 'utf8')
    const run = await setup(folder)
    mockChat.mockImplementation(answerWithRefs())
    const res = await runFolderDigest(args({ subfolder: '2026/01', kinds: ['md'] }), deps(run))
    expect(res.content).toContain('5 Dateien gefunden — 2 vollständig ausgewertet')
    expect(res.content).toContain('2 × Filter: anderer Unterordner, 1 × Filter: Format')
    expect(res.content).toContain('1 in nicht lesbaren Formaten')
    expect(res.coverageLine).toBe('Ordner-Auswertung: 5 Dateien, 2 vollständig ausgewertet')
  })

  it('halbiert ein Paket, wenn die Antwort an der Ausgabegrenze abgeschnitten wurde (F40)', async () => {
    const run = await setup(await journal(['01'], 4))
    let first = true
    mockChat.mockImplementation(async (messages: Array<{ content: string }>) => {
      const r = (await answerWithRefs()(messages)) as Record<string, unknown>
      if (first) { first = false; return { ...r, outputCut: true } }
      return r
    })
    const res = await runFolderDigest(args(), deps(run))
    expect(mockChat).toHaveBeenCalledTimes(3)
    expect(res.content).toContain('4 Dateien gefunden — 4 vollständig ausgewertet')
  })

  it('nicht mehr teilbare abgeschnittene Antwort: Befunde bleiben, Datei gilt als nur teilweise (F40)', async () => {
    const run = await setup(await journal(['01'], 1))
    mockChat.mockImplementation(async (messages: Array<{ content: string }>) => ({ ...(await answerWithRefs()(messages)) as object, outputCut: true }))
    const res = await runFolderDigest(args(), deps(run))
    expect(res.content).toContain('[2026/01/2026-01-01.md]')
    expect(res.content).toContain('1 Dateien gefunden — 0 vollständig ausgewertet, 0 in Abschnitten vollständig ausgewertet, 1 nur teilweise lesbar')
    expect(res.content).toContain('Antwortgrenze des Modells abgeschnitten')
  })

  it('die ganze Rückgabe passt ins Budget, auch bei vielen Befunden (F43)', async () => {
    const run = await setup(await journal(['01', '02', '03'], 10))
    mockChat.mockImplementation(answerWithRefs())
    for (const budget of [900, 250, 60]) {
      const res = await runFolderDigest(args(), deps(run, { maxResultTokens: () => budget }))
      expect(res.ok).toBe(true)
      if (budget >= 250) expect(estimateTokens(res.content)).toBeLessThanOrEqual(budget)
      expect(res.content).toMatch(/weitere Befunde nicht gezeigt|Kontext reicht nicht mehr/)
      expect(res.content).toContain('30 Dateien gefunden')
    }
  })

  it('ein fehlschlagendes Zusammenführen verwirft die Auswertung nicht (F48)', async () => {
    const run = await setup(await journal(['01'], 10))
    mockChat.mockImplementation(async (messages: Array<{ content: string }>) => {
      if (!messages[1].content.includes('Fundstelle:')) throw new Error('Netz weg')
      return answerWithRefs()(messages)
    })
    const res = await runFolderDigest(args(), deps(run, { maxResultTokens: () => 700 }))
    expect(res.ok).toBe(true)
    expect(res.content).toContain('[2026/01/2026-01-01.md]')
    expect(res.content).toContain('10 Dateien gefunden — 10 vollständig ausgewertet')
  })

  // Codex F01 (ordner-pakete-agy-codex.md): eine einzige gültige Zeile ersetzte das ganze Bündel.
  it('eine zu knappe Zusammenfassung verdrängt keinen Befund einer anderen Datei', async () => {
    const run = await setup(await journal(['01'], 10))
    mockChat.mockImplementation(async (messages: Array<{ content: string }>) => messages[1].content.includes('Fundstelle:')
      ? answerWithRefs()(messages)
      : { text: '- Nur einer [2026/01/2026-01-01.md]', toolCalls: [], promptTokens: 5_000 })
    const res = await runFolderDigest(args(), deps(run, { maxResultTokens: () => 700 }))
    for (let d = 2; d <= 10; d++) {
      const file = `2026/01/2026-01-${String(d).padStart(2, '0')}.md`
      // Entweder steht der Befund da, oder die Datei gilt nicht als abgedeckt und die Lücke ist genannt.
      if (!res.content.includes(`[${file}]`)) {
        expect(res.coveredFiles).not.toContain(file)
        expect(res.content).toContain('weitere Befunde nicht gezeigt')
      }
    }
    expect(res.content).toContain('[2026/01/2026-01-02.md]')
  })

  it('sagt, wenn Befunde derselben Datei zusammengefasst wurden', async () => {
    const run = await setup(await journal(['01'], 5))
    mockChat.mockImplementation(async (messages: Array<{ content: string }>) => {
      const r = (await answerWithRefs()(messages)) as { text: string }
      if (messages[1].content.includes('Fundstelle:')) return { ...r, text: Array.from({ length: 4 }, (_, i) => r.text.replace(/Befund aus/g, `Befund ${i} mit einer längeren Beschreibung aus`)).join('\n') }
      return { text: Array.from({ length: 5 }, (_, i) => `- Kurz [2026/01/2026-01-0${i + 1}.md]`).join('\n'), toolCalls: [], promptTokens: 5_000 }
    })
    const res = await runFolderDigest(args(), deps(run, { maxResultTokens: () => 700 }))
    expect(res.content).toContain('ZUSAMMENGEFASST: 20 Befunde wurden auf 5 Zeilen gekürzt')
    expect(res.coverageLine).toContain('Befunde zusammengefasst')
  })

  it('passt alles nach Datei gruppiert, wird nicht zusammengeführt', async () => {
    const run = await setup(await journal(['01'], 4))
    const texts = Array.from({ length: 24 }, (_, i) => `- Befund ${i} mit einer längeren Beschreibung [2026/01/2026-01-0${i % 4 + 1}.md]`)
    mockChat.mockImplementation(async () => ({ text: texts.join('\n'), toolCalls: [], promptTokens: 5_000 }))
    const res = await runFolderDigest(args(), deps(run, { maxResultTokens: () => 900 }))
    // Mit dem Namen hinter jeder Zeile hätte es nicht gereicht.
    expect(estimateTokens(texts.join('\n'))).toBeGreaterThan(900 - 250)
    expect(mockChat).toHaveBeenCalledTimes(1)
    for (let i = 0; i < 24; i++) expect(res.content).toContain(`- Befund ${i} mit`)
    expect(res.content.match(/### \[2026\/01\/2026-01-01\.md\]/g)).toHaveLength(1)
    expect(res).toMatchObject({ complete: true })
    expect(res.content).not.toContain('ZUSAMMENGEFASST')
  })

  it('kürzt nur so viele Bündel, wie Platz fehlt', async () => {
    const run = await setup(await journal(['01'], 8))
    const texts = Array.from({ length: 200 }, (_, i) => `- Befund ${i} mit einer längeren Beschreibung des Sachverhalts aus dieser Datei [2026/01/2026-01-0${i % 8 + 1}.md]`)
    mockChat.mockImplementation(async (messages: Array<{ content: string }>) => {
      const user = messages[1].content
      if (user.includes('Fundstelle:')) return { text: texts.join('\n'), toolCalls: [], promptTokens: 5_000 }
      const part = user.split('\n').filter(l => l.startsWith('- '))
      return { text: part.slice(0, Math.ceil(part.length / 2)).join('\n'), toolCalls: [], promptTokens: 5_000 }
    })
    const full = await runFolderDigest(args(), deps(run, { maxResultTokens: () => 100_000 }))
    mockChat.mockClear()
    const res = await runFolderDigest(args(), deps(run, { maxResultTokens: () => estimateTokens(full.content) - 100 }))
    expect(mockChat).toHaveBeenCalledTimes(2)
    expect(res.content).toContain('- Befund 199 mit')
    const kept = Number(res.content.match(/ZUSAMMENGEFASST: 200 Befunde wurden auf (\d+) Zeilen/)![1])
    expect(kept).toBeGreaterThan(100)
    expect(kept).toBeLessThan(200)
  })

  it('fällt am Platzende auch nur ein Befund einer Datei weg, gilt sie nicht als abgedeckt', async () => {
    const run = await setup(await journal(['01'], 1))
    const lines = Array.from({ length: 40 }, (_, i) => `- Befund ${i} mit einer längeren Beschreibung [2026/01/2026-01-01.md]`).join('\n')
    mockChat.mockImplementation(async (messages: Array<{ content: string }>) => {
      if (!messages[1].content.includes('Fundstelle:')) throw new Error('Netz weg')
      return { text: lines, toolCalls: [], promptTokens: 5_000 }
    })
    const res = await runFolderDigest(args(), deps(run, { maxResultTokens: () => 600 }))
    expect(res.content).toContain('Befund 0 ')
    expect(res.content).toContain('weitere Befunde nicht gezeigt')
    expect(res).toMatchObject({ coveredFiles: [], complete: false })
  })

  // Codex F02: leere und widersprüchliche Antworten galten als „vollständig ausgewertet“.
  it('leere Antwort: einmal wiederholt, dann als nicht verwertbar gemeldet', async () => {
    const run = await setup(await journal(['01'], 4))
    mockChat.mockImplementation(async () => ({ text: '', toolCalls: [], promptTokens: 5_000 }))
    const res = await runFolderDigest(args(), deps(run))
    expect(mockChat).toHaveBeenCalledTimes(2)
    expect(res.content).toContain('4 Dateien gefunden — 0 vollständig ausgewertet')
    expect(res.content).toContain('4 × Antwort des Modells nicht verwertbar')
    expect(res).toMatchObject({ coveredFiles: [], complete: false })
  })

  it('Treffer nach „KEINE BEFUNDE“ gehen nicht verloren, die reine Leermeldung bleibt gültig', async () => {
    const run = await setup(await journal(['01'], 2))
    mockChat.mockImplementation(async () => ({ text: 'KEINE BEFUNDE\n- Doch einer [2026/01/2026-01-01.md]', toolCalls: [], promptTokens: 5_000 }))
    expect((await runFolderDigest(args(), deps(run))).content).toContain('- Doch einer [2026/01/2026-01-01.md]')
    mockChat.mockReset()
    mockChat.mockImplementation(async () => ({ text: '- **Keine Befunde.**', toolCalls: [], promptTokens: 5_000 }))
    const res = await runFolderDigest(args(), deps(run))
    expect(mockChat).toHaveBeenCalledTimes(1)
    expect(res).toMatchObject({ complete: true })
    expect(res.content).toContain('2 Dateien gefunden — 2 vollständig ausgewertet')
  })

  it('Wiederholungen nehmen wartenden Paketen keinen Aufruf weg', async () => {
    const run = await setup(await journal(['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'], 3))
    mockChat.mockImplementation(async () => ({ text: '', toolCalls: [], promptTokens: 5_000 }))
    const res = await runFolderDigest(args({ groupBy: 'week' }), deps(run))
    expect(mockChat.mock.calls.length).toBeLessThanOrEqual(50)
    expect(res.content).not.toContain('Aufrufgrenze')
  })

  it('das Werkzeug merkt einen Ordner nur als erledigt, wenn er abgedeckt ist', async () => {
    const run = await setup(await journal(['01'], 3))
    const tool = createNoteAgentRegistry().get('folder_digest')!
    const call = (over: Record<string, unknown>) => tool.run({ folder: 'Journal', question: 'Was war wichtig?', group_by: 'month' }, deps(run, over) as never)
    mockChat.mockImplementation(answerWithRefs())
    await call({ overCostLimit: async () => true })
    expect(run.digestedFolders?.has('Journal') ?? false).toBe(false)
    await call({})
    expect(run.digestedFolders?.has('Journal')).toBe(true)
  })

  it('lehnt ein zu kleines Kontextfenster mit Hinweis ab', async () => {
    const run = await setup(await journal(['01'], 1))
    const res = await runFolderDigest(args(), deps(run, { chatOptions: { backend: 'ollama', ollamaModel: 'qwen-test', numCtx: 4_096 } }))
    expect(res.ok).toBe(false)
    expect(res.content).toContain('zu klein für eine Ordner-Auswertung')
    expect(mockChat).not.toHaveBeenCalled()
  })

  it('bricht ab, wenn das Modell nicht zur Einstufung des Laufs passt', async () => {
    const run = await setup(await journal(['01'], 1))
    await expect(runFolderDigest(args(), deps(run, { chatOptions: { backend: 'ollama', ollamaModel: 'anderes-modell' } })))
      .rejects.toThrow(/passt nicht zur Einstufung/)
    expect(mockChat).not.toHaveBeenCalled()
  })
})

describe('assertSameRoute', () => {
  it('ordnet Ollama-Cloud dem Backend ollama zu, alles andere 1:1', () => {
    expect(() => assertSameRoute({ kind: 'cloud', provider: 'ollama-cloud', providerLabel: 'ollama.com', model: 'm:cloud' }, { backend: 'ollama', ollamaModel: 'm:cloud' })).not.toThrow()
    expect(() => assertSameRoute({ kind: 'cloud', provider: 'openrouter', providerLabel: 'OpenRouter', model: 'a/b' }, { backend: 'openrouter', openrouterModel: 'a/b' })).not.toThrow()
    expect(() => assertSameRoute({ kind: 'cloud', provider: 'llmbase', providerLabel: 'LLMBase', model: 'a/b' }, { backend: 'openrouter', openrouterModel: 'a/b' })).toThrow()
    expect(() => assertSameRoute({ kind: 'unverified', provider: 'lmstudio', providerLabel: 'LM Studio', model: 'x' }, { backend: 'lmstudio', lmstudioModel: 'y' })).toThrow()
  })
})

describe('parseDigestArgs', () => {
  it('verlangt eine Frage und prüft Gruppierung, Daten und Formate', () => {
    expect(parseDigestArgs({ folder: 'J' })).toMatch(/question/)
    expect(parseDigestArgs({ folder: 'J', question: 'q', group_by: 'jahr' })).toMatch(/group_by/)
    expect(parseDigestArgs({ folder: 'J', question: 'q', from: '1.1.2026' })).toMatch(/JJJJ-MM-TT/)
    expect(parseDigestArgs({ folder: 'J', question: 'q', kinds: ['exe'] })).toMatch(/Unbekanntes Format/)
    expect(parseDigestArgs({ folder: 'J', question: 'q', kinds: ['md', '.pdf'] })).toMatchObject({ groupBy: 'subfolder', kinds: ['md', 'pdf'] })
  })
})
