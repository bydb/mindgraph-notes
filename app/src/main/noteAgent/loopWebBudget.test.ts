// Webrecherche bei kleinem Kontextfenster (30.12.2026): zwei echte Läufe scheiterten mit llama.cpp und
// 32 768 Token — einer las bis zum Anschlag, einer verlor den fertigen Artikel an der Qualitätsprüfung.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { promises as fs } from 'fs'

vi.mock('../llm/chatClient', async (orig) => ({
  ...(await (orig as () => Promise<Record<string, unknown>>)()),
  chatWithTools: vi.fn(),
  // Kein Test geht ins Netz.
  catalogContextLength: vi.fn(async () => null),
  catalogMaxOutputTokens: vi.fn(async () => null),
  catalogReasoningParam: vi.fn(async () => false),
  warmPricingCache: vi.fn()
}))
vi.mock('../webResearch/fetchExtract', async (orig) => ({
  ...(await (orig as () => Promise<Record<string, unknown>>)()),
  fetchAndExtract: vi.fn()
}))

vi.mock('../webResearch/providers', async (orig) => ({
  ...(await (orig as () => Promise<Record<string, unknown>>)()),
  webSearch: vi.fn()
}))

import { chatWithTools } from '../llm/chatClient'
import { fetchAndExtract } from '../webResearch/fetchExtract'
import { webSearch } from '../webResearch/providers'
import { runNoteAgentLoop } from './loop'
import { createNoteAgentRegistry, hasOpenableUrl } from './skills'
import { estimateTokens } from '../../shared/contextBudget'
import { interjectionsClosed, type AgentRun, type WebRunState } from './runRegistry'

const mockChat = chatWithTools as unknown as ReturnType<typeof vi.fn>
const mockFetch = fetchAndExtract as unknown as ReturnType<typeof vi.fn>
const mockSearch = webSearch as unknown as ReturnType<typeof vi.fn>
const page = (markdown: string, finalUrl = URL1, links: unknown[] = []) => ({ record: { requestedUrl: finalUrl, finalUrl, redirectChain: [], title: 'A', fetchedAt: '2026-12-30T00:00:00Z', status: 'ok' }, markdown, bodyTruncated: false, links })
const URL1 = 'https://example.com/a'

function makeRun(web: Partial<WebRunState> | null = {}, instruction = 'Recherchiere X'): AgentRun {
  return {
    runId: 'run-webbudget', senderId: 987_656, noteId: 'n', vaultPath: '/tmp/vault',
    targetFolderRel: 'Ziel', targetFolderAbs: '/tmp/vault/Ziel',
    attachmentIds: [], instruction, skills: [], status: 'running', abort: new AbortController(), seq: 0,
    results: new Map(), sources: new Set<string>(), datasets: new Map(),
    folderReads: new Map(), collectedFolders: new Set(), toolsUsed: new Set(),
    ...(web ? {
      web: {
        config: { provider: 'searxng', searxngUrl: 'http://127.0.0.1:1/' }, apiKey: null, phase: 'search',
        allowedUrls: new Set([URL1]), queries: [], fetches: [], searchCount: 0, fetchCount: 0, wrote: false, ...web
      }
    } : {})
  } as unknown as AgentRun
}
const call = (name: string, args: Record<string, unknown>, promptTokens?: number) => ({
  text: '', toolCalls: [{ id: `c-${name}`, name, arguments: args }],
  assistantMessage: { role: 'assistant', content: '' }, promptTokens
})
const say = (text: string, promptTokens?: number) => ({ text, toolCalls: [], assistantMessage: { role: 'assistant', content: text }, promptTokens })
const lmstudio = { backend: 'lmstudio', lmstudioUrl: 'http://127.0.0.1:1' }
const start = (run: AgentRun, chatOptions: Record<string, unknown> = lmstudio, onStep = vi.fn(), costLimitUsd?: number) =>
  runNoteAgentLoop({ run, noteContent: '', agentMemory: '', chatOptions: chatOptions as never, onStep, costLimitUsd })
// Der Verlauf ist EIN Array, das weiterwächst — deshalb die n-te Werkzeugantwort, nicht die letzte.
const toolReply = (n: number): string =>
  (mockChat.mock.calls[0][0] as Array<{ role: string; content: string }>).filter(m => m.role === 'tool')[n - 1].content
const savedText = async (run: AgentRun): Promise<string> => fs.readFile([...run.results.values()][0].stagingPath, 'utf8')

const runs: AgentRun[] = []
const track = (run: AgentRun): AgentRun => { runs.push(run); return run }
beforeEach(() => { mockChat.mockReset(); mockFetch.mockReset(); mockSearch.mockReset() })
afterEach(async () => {
  for (const run of runs.splice(0)) for (const r of run.results.values()) await fs.rm(r.stagingPath, { force: true })
})

describe('Platz für Webseiten', () => {
  it('sperrt den Seitenabruf, solange noch Platz zum Schreiben ist', async () => {
    const run = track(makeRun())
    mockChat
      .mockResolvedValueOnce(call('web_fetch', { url: URL1 }, 25_000))
      .mockResolvedValueOnce(call('write_note', { file_name: 'a.md', markdown: '# A\n\nText' }, 25_100))
      .mockResolvedValue(say('fertig', 25_200))
    await start(run)
    expect(mockFetch).not.toHaveBeenCalled()
    expect(run.web!.fetchCount).toBe(0)
    expect(toolReply(1)).toContain('Kontext fast voll')
    expect(run.results.size).toBe(1)
  })

  it('hält ab der zweiten Suche Platz für Seiten frei, ohne den Abruf zu sperren', async () => {
    mockFetch.mockResolvedValue(page('Seitentext'))
    const run = track(makeRun({ searchCount: 2 }))
    mockChat
      .mockResolvedValueOnce(call('web_search', { query: 'noch mehr' }, 18_000))
      .mockResolvedValueOnce(call('web_fetch', { url: URL1 }, 18_100))
      .mockResolvedValueOnce(call('write_note', { file_name: 'a.md', markdown: '# A\n\nText' }, 18_300))
      .mockResolvedValue(say('fertig', 18_400))
    await start(run)
    expect(toolReply(1)).toContain('für Webseiten reserviert')
    expect(run.web!.searchCount).toBe(2)
    expect(toolReply(2)).toContain('Seitentext')
  })

  it('kürzt eine zu große Seite sichtbar und behält die Adresse', async () => {
    const link = { text: 'Kontakt', url: 'https://example.com/kontakt' }
    mockFetch.mockResolvedValue(page('Ein Satz mit Inhalt.\n'.repeat(400), URL1, [link]))
    const run = makeRun()
    const res = await createNoteAgentRegistry().get('web_fetch')!.run({ url: URL1 }, { senderId: 1, run, maxResultTokens: () => 900 })
    expect(res.ok).toBe(true)
    expect(estimateTokens(res.content)).toBeLessThanOrEqual(900)
    expect(res.content).toContain('du siehst nur ihren Anfang')
    expect(res.content).toContain(`URL: ${URL1}`)
    expect(run.web!.fetches[0].partial).toBe(true)
    // Nicht angezeigte Links werden auch nicht freigegeben.
    expect(run.web!.allowedUrls.has(link.url)).toBe(false)
  })

  it('eine Seite, von der nichts zu sehen war, ist keine Quelle', async () => {
    const long = `https://example.com/${'pfad-'.repeat(400)}`
    mockFetch.mockResolvedValue(page('Ein Satz mit Inhalt.\n'.repeat(400), long))
    const run = makeRun()
    const res = await createNoteAgentRegistry().get('web_fetch')!.run({ url: URL1 }, { senderId: 1, run, maxResultTokens: () => 800 })
    expect(res.ok).toBe(false)
    expect(run.web!.fetches[0].status).toBe('failed')
    expect(run.sources.size).toBe(0)
    expect(run.web!.phase).toBe('search')
  })

  it('nach einer gescheiterten ersten Suche darf eine zweite folgen', async () => {
    mockSearch.mockResolvedValue([{ title: 'T', url: URL1, snippet: 's' }])
    const run = track(makeRun({ searchCount: 1, allowedUrls: new Set() }))
    mockChat
      .mockResolvedValueOnce(call('web_search', { query: 'neu' }, 18_000))
      .mockResolvedValueOnce(call('write_note', { file_name: 'a.md', markdown: '# A\n\nText' }, 18_100))
      .mockResolvedValue(say('fertig', 18_200))
    await start(run)
    expect(toolReply(1)).toContain(URL1)
    expect(run.web!.searchCount).toBe(2)
  })

  it('zeigt bei wenig Platz nur ganze Treffer und gibt nur diese frei', async () => {
    mockSearch.mockResolvedValue(Array.from({ length: 6 }, (_, i) => ({ title: `T${i}`, url: `https://example.com/t${i}`, snippet: 'Wort '.repeat(80) })))
    const run = makeRun({ allowedUrls: new Set() })
    const res = await createNoteAgentRegistry().get('web_search')!.run({ query: 'x' }, { senderId: 1, run, webSearchTokens: () => 250 })
    expect(estimateTokens(res.content)).toBeLessThanOrEqual(250)
    const shown = run.web!.allowedUrls.size
    expect(shown).toBeGreaterThan(0)
    expect(shown).toBeLessThan(6)
    expect(res.content).toContain(`${6 - shown} weitere Treffer`)
    expect(res.content).not.toContain(`https://example.com/t${shown}`)
  })

  it('sagt bei kleinem lokalem Fenster vorher Bescheid, bei 64k nicht', async () => {
    const note = async (options: Record<string, unknown>): Promise<string> => {
      mockChat.mockReset(); mockChat.mockResolvedValue(say('fertig'))
      const onStep = vi.fn()
      await start(makeRun({ wrote: true, phase: 'write' }), options, onStep)
      return onStep.mock.calls.map(c => c[2]).join('\n') + mockChat.mock.calls[0][0][0].content
    }
    expect(await note(lmstudio)).toMatch(/Fenstergröße des Modells unbekannt[\s\S]*höchstens drei Webseiten/)
    expect(await note({ backend: 'ollama' })).not.toContain('PLATZ KNAPP')
    // Cloud ohne Katalogwert: Hinweis auf die Annahme, aber keine Vorgabe ans Modell (agy F07).
    const cloud = await note({ backend: 'openrouter', openrouterModel: 'x/y', openrouterApiKey: 'k', maxTokens: 8_192 })
    expect(cloud).toContain('Fenstergröße des Modells unbekannt')
    expect(cloud).not.toContain('PLATZ KNAPP')
  })

  it('rät bei vollem Fenster nicht zum Unterordner', async () => {
    mockChat.mockResolvedValue(call('web_fetch', { url: 'https://example.com/x' }, 32_000))
    await expect(start(makeRun())).rejects.toThrow(/höchstens drei Suchen und drei Webseiten/)
  })
})

describe('Fertige Notiz geht nicht verloren', () => {
  const draft = '# Artikel\n\nFertiger Text.\n\nQuelle: TBD'

  it('offene Fettschrift bleibt wörtlich stehen statt abgewiesen zu werden (Lauf 2 vom 30.12.2026)', async () => {
    const run = track(makeRun())
    mockChat
      .mockResolvedValueOnce(call('write_note', { file_name: 'a.md', markdown: '# A\n\n**Prognose 1:** Text **offen' }, 20_000))
      .mockResolvedValue(say('fertig', 20_100))
    await start(run)
    expect(await savedText(run)).toContain('**Prognose 1:** Text **offen')
  })

  it('legt den beanstandeten Entwurf vor, wenn der Platz für die Überarbeitung fehlt', async () => {
    const run = track(makeRun())
    mockChat.mockResolvedValue(call('write_note', { file_name: 'a.md', markdown: draft }, 31_500))
    await expect(start(run)).rejects.toThrow(/überarbeitet werden konnte/)
    expect(await savedText(run)).toContain('Fertiger Text.')
    expect([...run.results.values()][0].summary).toContain('bitte prüfen: Stehengebliebener Platzhalter')
    expect(run.rescuedDraftNote).toContain('liegt trotzdem vor')
    // Gescheitert bleibt gescheitert: kein Verlauf mit offenem Werkzeugaufruf zum Fortsetzen.
    expect(run.transcript).toBeUndefined()
  })

  it('auch ohne Web und bei einem Verbindungsfehler', async () => {
    const run = track(makeRun(null))
    mockChat
      .mockResolvedValueOnce(call('write_note', { file_name: 'a.md', markdown: draft }, 5_000))
      .mockRejectedValue(new Error('Verbindung getrennt'))
    await expect(start(run)).rejects.toThrow('Verbindung getrennt')
    expect(run.results.size).toBe(1)
  })

  it('auch wenn schon ein Bild entstanden ist', async () => {
    const run = track(makeRun(null))
    run.results.set('b', { resultId: 'b', stagingPath: '/tmp/gibt-es-nicht.jpg', suggestedName: 'b.jpg', kind: 'jpg', summary: '', sources: [], consumed: false })
    mockChat.mockResolvedValue(call('write_note', { file_name: 'a.md', markdown: draft }, 31_500))
    await expect(start(run)).rejects.toThrow(/überarbeitet werden konnte/)
    expect([...run.results.values()].map(r => r.kind)).toEqual(['jpg', 'md'])
  })

  it('nicht, wenn das Modell danach bewusst nur antwortet', async () => {
    const run = track(makeRun(null))
    mockChat
      .mockResolvedValueOnce(call('write_note', { file_name: 'a.md', markdown: draft }, 5_000))
      .mockResolvedValue(say('Mir fehlt die Quelle, bitte nenne sie.', 5_100))
    await start(run)
    expect(run.results.size).toBe(0)
  })

  it('führt nur die Quellen, die beim Schreiben gelesen waren, und nennt den fehlenden Hinweis', async () => {
    const other = 'https://example.com/b'
    mockFetch.mockResolvedValueOnce(page('Text A')).mockResolvedValueOnce(page('Text B', other))
    const run = track(makeRun({ allowedUrls: new Set([URL1, other]) }))
    mockChat
      .mockResolvedValueOnce(call('web_fetch', { url: URL1 }, 5_000))
      .mockImplementationOnce(async () => { run.interjections = ['Bitte mit Preisen']; return call('write_note', { file_name: 'a.md', markdown: `${draft}\n\n\`\`\`\noffen` }, 5_100) })
      .mockResolvedValueOnce(call('web_fetch', { url: other }, 5_200))
      .mockRejectedValue(new Error('weg'))
    await expect(start(run)).rejects.toThrow('weg')
    const text = await savedText(run)
    expect(text).toContain(URL1)
    expect(text).not.toContain(other)
    expect(text).toMatch(/offen\n```\n\n## Quellen/)
    const card = [...run.results.values()][0]
    expect(card.sources).toEqual([URL1])
    expect(card.summary).toContain('Hinweis während des Laufs')
  })

  it('nimmt die überarbeitete Fassung, nicht den alten Entwurf', async () => {
    const run = track(makeRun())
    mockChat
      .mockResolvedValueOnce(call('write_note', { file_name: 'a.md', markdown: draft }, 10_000))
      .mockResolvedValueOnce(call('write_note', { file_name: 'a.md', markdown: '# Artikel\n\nSauber.' }, 11_000))
      .mockResolvedValue(say('fertig', 11_100))
    const res = await start(run)
    expect(run.results.size).toBe(1)
    expect(await savedText(run)).toContain('Sauber.')
    expect(res.text).not.toContain('trotzdem')
  })

  it('erlaubt im Web-Lauf eine korrigierte Fassung, aber keine zweite Datei anderer Art', async () => {
    mockFetch.mockResolvedValue(page('Seitentext'))
    const run = track(makeRun())
    mockChat
      .mockResolvedValueOnce(call('web_fetch', { url: URL1 }, 5_000))
      .mockResolvedValueOnce(call('write_note', { file_name: 'a.md', markdown: '# A\n\nprobability' }, 5_100))
      .mockResolvedValueOnce(call('write_note', { file_name: 'a.md', markdown: '# A\n\nWahrscheinlichkeit' }, 5_200))
      .mockResolvedValueOnce(call('write_xlsx', { file_name: 'a.xlsx', columns: ['a'], rows: [['1']] }, 5_300))
      .mockResolvedValue(say('fertig', 5_400))
    await start(run)
    expect(run.results.size).toBe(1)
    const text = await savedText(run)
    expect(text).toContain('Wahrscheinlichkeit')
    expect(text).toContain(URL1)
    expect(toolReply(4)).toContain('nur EIN Ergebnis')
  })

  it('rettet nichts nach einem Abbruch durch den Nutzer', async () => {
    const run = track(makeRun())
    mockChat
      .mockResolvedValueOnce(call('write_note', { file_name: 'a.md', markdown: draft }, 10_000))
      .mockImplementationOnce(async () => { run.abort.abort(); throw new Error('aborted') })
    await expect(start(run)).rejects.toThrow()
    expect(run.results.size).toBe(0)
  })

  it('nennt den Entwurf an der Kostengrenze — mit Web als Fehler, ohne Web fortsetzbar', async () => {
    const paid = { ...call('write_note', { file_name: 'a.md', markdown: draft }, 5_000), backend: 'openrouter', usage: { promptTokens: 1, completionTokens: 1, reportedCostUsd: 2 } }
    const cloud = { backend: 'openrouter', openrouterModel: 'x/y', openrouterApiKey: 'k', maxTokens: 8_192 }
    mockChat.mockResolvedValue(paid)
    const web = track(makeRun())
    await expect(start(web, cloud, vi.fn(), 1)).rejects.toThrow(/Geschrieben ist bisher: „a\.md“/)
    expect(web.rescuedDraftNote).toBeTruthy()
    const plain = track(makeRun(null))
    const res = await start(plain, cloud, vi.fn(), 1)
    expect(res.stoppedAtCostLimit).toBe(true)
    expect(res.text).toMatch(/Geschrieben ist bisher: „a\.md“[\s\S]*liegt trotzdem vor/)
  })

  it('nach dem Schreiben sagt die Websuche, dass Schluss ist, statt „schreibe JETZT“', async () => {
    const run = track(makeRun())
    mockChat
      .mockResolvedValueOnce(call('write_note', { file_name: 'a.md', markdown: '# A\n\nText' }, 24_900))
      .mockResolvedValueOnce(call('web_fetch', { url: URL1 }, 25_000))
      .mockResolvedValue(say('fertig', 25_100))
    await start(run)
    expect(toolReply(2)).toContain('bereits geschrieben')
    expect(toolReply(2)).not.toContain('JETZT')
  })

  it('Hinweise bleiben im Web-Lauf möglich, solange sich das Ergebnis ersetzen lässt', () => {
    const run = makeRun({ wrote: true })
    expect(interjectionsClosed(run)).toBe(true)
    run.results.set('r', { resultId: 'r', stagingPath: '/tmp/gibt-es-nicht.md', suggestedName: 'a.md', kind: 'md', summary: '', sources: [], consumed: false, replaceable: true })
    expect(interjectionsClosed(run)).toBe(false)
    run.replacedKinds = new Map([['md', 2]])
    expect(interjectionsClosed(run)).toBe(true)
  })

  it('ersetzt nie eine fertige Notiz durch einen beanstandeten Versuch', async () => {
    const run = track(makeRun(null))
    mockChat
      .mockResolvedValueOnce(call('write_note', { file_name: 'gut.md', markdown: '# Gut\n\nSauber' }, 5_000))
      .mockResolvedValueOnce(call('write_note', { file_name: 'schlecht.md', markdown: draft }, 5_100))
      .mockRejectedValue(new Error('weg'))
    await expect(start(run)).rejects.toThrow('weg')
    expect([...run.results.values()].map(r => r.suggestedName)).toEqual(['gut.md'])
    expect(await savedText(run)).toContain('Sauber')
  })

  it('fertige Tabelle nach beanstandeter Notiz: der Web-Lauf ist nicht gescheitert', async () => {
    const run = track(makeRun())
    mockChat
      .mockResolvedValueOnce(call('write_note', { file_name: 'a.md', markdown: draft }, 5_000))
      .mockResolvedValueOnce(call('write_xlsx', { file_name: 'a.xlsx', columns: ['a'], rows: [['1']] }, 31_500))
    const res = await start(run)
    expect(res.text).toContain('a.xlsx')
    expect(run.rescuedDraftNote).toBeUndefined()
  })

  it('am Schrittlimit ist ein bloßer Entwurf ein Fehler', async () => {
    const run = track(makeRun(null))
    let n = 0
    mockChat.mockImplementation(async () => ++n < 12
      ? call('list_target_folder', { n }, 5_000 + n)
      : call('write_note', { file_name: 'a.md', markdown: `${draft} ${n}` }, 5_000 + n))
    await expect(start(run)).rejects.toThrow(/Iterations-Limit erreicht, bevor das Ergebnis überarbeitet/)
    expect(run.rescuedDraftNote).toBeTruthy()
    expect(run.transcript).toBeUndefined()
  })

  it('Abbruch während des Ablegens an der Kostengrenze endet nicht als Erfolg', async () => {
    const run = track(makeRun(null))
    mockChat.mockResolvedValue({ ...call('write_note', { file_name: 'a.md', markdown: draft }, 5_000), backend: 'openrouter', usage: { promptTokens: 1, completionTokens: 1, reportedCostUsd: 2 } })
    const write = vi.spyOn(fs, 'writeFile').mockImplementationOnce(async () => { run.abort.abort() })
    try {
      await expect(start(run, { backend: 'openrouter', openrouterModel: 'x/y', openrouterApiKey: 'k', maxTokens: 8_192 }, vi.fn(), 1)).rejects.toThrow('Abgebrochen')
    } finally { write.mockRestore() }
    expect(run.results.size).toBe(0)
  })

  it('nach lauter gescheiterten Abrufen ist eine weitere Suche möglich', () => {
    const web = makeRun().web!
    expect(hasOpenableUrl(web)).toBe(true)
    web.fetches.push({ ...page('').record, status: 'failed' } as never)
    expect(hasOpenableUrl(web)).toBe(false)
  })

  it('kennzeichnet auch die Kürzung beim Auslesen, und zeigt nichts frei, was nicht passt', async () => {
    mockFetch.mockResolvedValue({ ...page('Langer Text'), truncated: true })
    const run = makeRun()
    const res = await createNoteAgentRegistry().get('web_fetch')!.run({ url: URL1 }, { senderId: 1, run })
    expect(run.web!.fetches[0].partial).toBe(true)
    expect(res.content.startsWith('Hinweis der App')).toBe(true)
    mockSearch.mockResolvedValue([{ title: 'T', url: `https://example.com/${'9'.repeat(600)}`, snippet: 's' }])
    const tight = makeRun({ allowedUrls: new Set() })
    const search = await createNoteAgentRegistry().get('web_search')!.run({ query: 'x' }, { senderId: 1, run: tight, webSearchTokens: () => 100 })
    expect(search.ok).toBe(false)
    expect(tight.web!.allowedUrls.size).toBe(0)
  })

  it('eine überlange erste Adresse verdrängt die kurzen Treffer nicht (Codex F24)', async () => {
    const short = ['https://a.de/1', 'https://b.de/2']
    mockSearch.mockResolvedValue([`https://example.com/?q=${'%C3%A4'.repeat(300)}`, ...short].map(url => ({ title: 'T', url, snippet: 's' })))
    const run = makeRun({ allowedUrls: new Set() })
    await createNoteAgentRegistry().get('web_search')!.run({ query: 'x' }, { senderId: 1, run, webSearchTokens: () => 300 })
    expect([...run.web!.allowedUrls]).toEqual(short)
  })

  it('verbietet im Auftrag nicht, was erlaubt ist: die korrigierte Fassung', async () => {
    const run = track(makeRun())
    mockChat.mockResolvedValueOnce(call('write_note', { file_name: 'a.md', markdown: '# A\n\nText' }, 5_000)).mockResolvedValue(say('fertig', 5_100))
    await start(run)
    expect(toolReply(1)).toContain('ersetzt deine neue Fassung diese')
    const system = mockChat.mock.calls[0][0][0].content as string
    expect(system).toContain('korrigierte Fassung ersetzen')
    expect(system).not.toContain('davon GENAU EINMAL')
    expect(system).not.toContain('keine Wiederholung bereits erzeugter Dateien')
  })
})
