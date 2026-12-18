// Regelwerk-Ordner ist Opt-in (docs/codex-collab/agent-regelwerk-ordner.md, F14):
// Ein Lauf OHNE gesetzten Regelordner bekommt denselben Auftrag und dieselben Werkzeuge
// wie vor dem Bau des Regelwerks. Die Prüfsummen unten wurden am 09.12.2026 auf Commit
// 5b22cbb3 erhoben, bevor loop.ts oder skills.ts für das Regelwerk angefasst wurden.
// Neu erhoben am 12.12.2026 (Systemprompt und Verläufe): neue Regel „kein internes Wort wie
// Staging in der Abschlussnachricht“ — eine Änderung ohne Bezug zum Regelwerk.
// Neu erhoben am 14.12.2026 (Werkzeugliste): write_pptx nennt die Plätze „Spalte n“ mit
// Pflicht-Kopf — eine Änderung ohne Bezug zum Regelwerk.
// Wer Systemprompt oder Werkzeuge aus anderem Grund ändert, erhebt sie neu — aber nie in
// derselben Änderung, die am Regelwerk baut.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createHash } from 'crypto'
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
// 18.12.2026 (abends) erneut erhoben: die Schriftregel nennt nur noch CJK-Zeichen (agy F14); mit dem
// alten Wortlaut dieser einen Zeile stimmten alle vier Prüfsummen noch — sonst kam nichts hinzu.
// 18.12.2026 bewusst neu erhoben: der Systemprompt bekam die Regel „nur lateinische Schrift“ (keine
// chinesischen Schriftzeichen, Nutzerwunsch). Geändert haben sich nur die vier Prüfsummen, in denen der
// Systemprompt steckt; Werkzeuglisten und Antwort blieben gleich.
const sha = (s: string) => createHash('sha256').update(s).digest('hex')
let vault: string

function makeRun(): AgentRun {
  return {
    runId: 'run-optin', senderId: 987_701, noteId: 'n', vaultPath: vault,
    targetFolderRel: 'Ziel', targetFolderAbs: path.join(vault, 'Ziel'),
    attachmentIds: [], instruction: 'Schreibe eine Leihbestätigung', skills: [],
    status: 'running', abort: new AbortController(), seq: 0,
    results: new Map(), sources: new Set<string>(), datasets: new Map(),
    folderReads: new Map(), collectedFolders: new Set(), toolsUsed: new Set()
  } as unknown as AgentRun
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 9, 12, 0, 0))
  mockChat.mockReset()
  mockChat.mockResolvedValue({ text: 'Fertig.', toolCalls: [], assistantMessage: { role: 'assistant', content: 'Fertig.' } })
  vault = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mindgraph-loop-optin-')))
})
afterEach(async () => {
  vi.useRealTimers()
  await fs.rm(vault, { recursive: true, force: true })
})

describe('Lauf ohne Regelwerk-Ordner', () => {
  // Prüfsummen der Werkzeugliste am 18.12.2026 neu erhoben: die Beschreibung von write_edumap nennt die
  // Boxgrenze, und die stieg von 800 auf 1 500 Zeichen. Gegenprobe mit 800: die alten Werte passten alle.
  // Am selben Tag erneut: read_attachment hat den Parameter offset, read_context_file nennt JSON (agy F30/F31).
  it('Systemprompt und Werkzeugliste sind zeichengleich zum Stand vor dem Regelwerk', async () => {
    await runNoteAgentLoop({ run: makeRun(), noteContent: '', agentMemory: '', chatOptions: { backend: 'ollama' } as never, onStep: vi.fn(), onContext: vi.fn() })
    const messages = mockChat.mock.calls[0][0] as Array<{ role: string; content: string }>
    const tools = mockChat.mock.calls[0][1] as Array<{ name: string; description: string; parameters: unknown }>
    const system = messages.find(m => m.role === 'system')!.content
    expect(system.includes(vault)).toBe(false)
    const toolDefs = JSON.stringify(tools.map(t => ({ name: t.name, description: t.description, parameters: t.parameters })))
    expect(sha(system)).toBe('738733595feb6af7700255fbffb6f0cc8d9b8b5183d542103deb88d32f8a67c8')
    expect(sha(toolDefs)).toBe('72acfb9f7378a1f1b71bfaa33ef4ab1a20b728492182e453f3a1a1357ef807ba')
  })

  // F17: Runde 1 ohne Anhang allein deckt zu wenig ab. Die folgenden Fälle halten auch
  // Ordner-Hinweise, note_read, Quellenliste, Schlussrunde und Fortsetzung fest.
  const defsOf = (callIndex: number) => JSON.stringify(
    (mockChat.mock.calls[callIndex][1] as Array<{ name: string; description: string; parameters: unknown }>)
      .map(t => ({ name: t.name, description: t.description, parameters: t.parameters }))
  )
  const transcriptOf = (callIndex: number) => JSON.stringify(
    (mockChat.mock.calls[callIndex][0] as Array<{ role: string; content: string; tool_name?: string }>)
      .map(m => ({ role: m.role, content: m.content, tool_name: m.tool_name }))
  )

  it('Ordner-Lauf mit note_read: Verlauf, Werkzeuge, Quellen und Antwort unverändert', async () => {
    const { registerContextFolder, clearContextAttachments } = await import('./contextFiles')
    await fs.mkdir(path.join(vault, 'Journal'), { recursive: true })
    await fs.mkdir(path.join(vault, 'Regeln'), { recursive: true })
    await fs.writeFile(path.join(vault, 'Journal', 'innen.md'), 'innen', 'utf8')
    await fs.writeFile(path.join(vault, 'Regeln', 'Vorgabe Verleih.md'), '---\nstatus: gültig\n---\nDie Leihfrist beträgt höchstens 14 Kalendertage.', 'utf8')
    const agentRun = makeRun()
    const reg = await registerContextFolder(agentRun.senderId, path.join(vault, 'Journal'), true, vault)
    if (!reg.ok) throw new Error(reg.error)
    agentRun.attachmentIds = [reg.attachment.id]
    try {
      mockChat
        .mockResolvedValueOnce({
          text: '',
          toolCalls: [
            { id: 'a', name: 'note_read', arguments: { path: 'Journal/innen.md' } },
            { id: 'b', name: 'note_read', arguments: { path: 'Regeln/Vorgabe Verleih.md' } }
          ],
          assistantMessage: { role: 'assistant', content: '' }
        })
        .mockResolvedValue({ text: 'Fertig.', toolCalls: [], assistantMessage: { role: 'assistant', content: 'Fertig.' } })
      const res = await runNoteAgentLoop({ run: agentRun, noteContent: '', agentMemory: '', chatOptions: { backend: 'ollama' } as never, onStep: vi.fn(), onContext: vi.fn() })
      const transcript = transcriptOf(1)
      expect(transcript.includes(vault)).toBe(false)
      expect(sha(transcript)).toBe('aaecf039c639fcbf6396b31786888ae14de3d1bff689f9d3fb1c40a41855f86f')
      expect(sha(defsOf(0))).toBe('121b8eba586efbcec0d12c9e58ca053ca964e726fdd8a8adf006413f2ffc0da5')
      expect([...agentRun.sources].sort()).toEqual(['[[Vorgabe Verleih]]', '[[innen]]'])
      expect(sha(JSON.stringify({ text: res.text, hit: res.hitMaxIterations }))).toBe('ece604e27327a7330bd9e828d4ac153a2c36af19c098b6bb8df66dc782dc7982')
    } finally {
      clearContextAttachments(agentRun.senderId)
    }
  })

  it('Schlussrunde: nur die bisherigen Ergebnis-Werkzeuge, gleiche Hinweise', async () => {
    await fs.writeFile(path.join(vault, 'a.md'), 'Inhalt', 'utf8')
    mockChat.mockResolvedValue({
      text: '', toolCalls: [{ id: 'c-note_read', name: 'note_read', arguments: { path: 'a.md' } }],
      assistantMessage: { role: 'assistant', content: '' }, promptTokens: 2_000
    })
    await runNoteAgentLoop({ run: makeRun(), noteContent: '', agentMemory: '', chatOptions: { backend: 'ollama' } as never, onStep: vi.fn(), onContext: vi.fn() })
    expect(mockChat).toHaveBeenCalledTimes(20)
    expect(sha(defsOf(19))).toBe('2cbd5fa5dd7b896e07d5e55c04ca3756b1627f12f9fea63a8670b9f2662c03a5')
    expect(sha(transcriptOf(19))).toBe('17768ebdfe03eebe4902ab210581ab543b5b5c41cecb1fc99df06df9e88b4140')
  })

  it('Fortsetzung: der Folgeauftrag sieht denselben Verlauf wie bisher', async () => {
    await runNoteAgentLoop({
      run: makeRun(), noteContent: '', agentMemory: '', chatOptions: { backend: 'ollama' } as never, onStep: vi.fn(), onContext: vi.fn(),
      continuation: {
        priorMessages: [
          { role: 'user', content: 'Schreibe eine Leihbestätigung' },
          { role: 'assistant', content: 'Für wen?' }
        ],
        answer: 'Für Frau Kessler'
      }
    } as never)
    expect(sha(transcriptOf(0))).toBe('83b75fc8fb5b050f901aecd5f4f5f50796905d928ab552305ce30e02f1f36b2b')
    expect(sha(defsOf(0))).toBe('72acfb9f7378a1f1b71bfaa33ef4ab1a20b728492182e453f3a1a1357ef807ba')
  })
})

// Gegenstück: MIT gewähltem Regelordner bekommt der Lauf Liste, Werkzeug und Lesestand.
describe('Lauf mit Regelwerk-Ordner', () => {
  const F = 'Ressourcen/Regelwerk'
  const setup = async () => {
    const { loadRunRules } = await import('./agentRules')
    await fs.mkdir(path.join(vault, F), { recursive: true })
    await fs.mkdir(path.join(vault, '.mindgraph'), { recursive: true })
    await fs.writeFile(path.join(vault, F, 'Vorgabe Verleih.md'), 'Gilt für alle Leihgeräte.\n\n- Die Leihfrist beträgt höchstens **14 Kalendertage**.\n' + 'Weitere Erläuterung zur Ausleihe. '.repeat(60), 'utf8')
    await fs.writeFile(path.join(vault, F, 'Vorgabe Cloud.md'), 'Personenbezogene Daten dürfen nicht in Google Tabellen liegen.', 'utf8')
    await fs.writeFile(path.join(vault, '.mindgraph', 'vault-settings.json'), JSON.stringify({ agentRules: { folder: F } }), 'utf8')
    const agentRun = makeRun()
    agentRun.rules = (await loadRunRules(vault)).rules
    return agentRun
  }
  const loop = (agentRun: ReturnType<typeof makeRun>) =>
    runNoteAgentLoop({ run: agentRun, noteContent: '', agentMemory: '', chatOptions: { backend: 'ollama' } as never, onStep: vi.fn(), onContext: vi.fn() })
  const call = (id: string, name: string, args: Record<string, unknown>) => ({ text: '', toolCalls: [{ id, name, arguments: args }], assistantMessage: { role: 'assistant', content: '' } })
  const done = { text: 'Fertig.', toolCalls: [], assistantMessage: { role: 'assistant', content: 'Fertig.' } }
  const write = call('w', 'write_note', { file_name: 'Leihbestätigung', markdown: '# Leihbestätigung\n\nDie Rückgabe der Geräte erfolgt nach 31 Tagen im Medienzentrum.\n' })

  it('Liste im Systemprompt, Werkzeug im Angebot, gelesene Regel + Zitat ergibt belegte Abweichung', async () => {
    const agentRun = await setup()
    mockChat
      .mockResolvedValueOnce(call('r', 'note_read', { path: `${F}/Vorgabe Verleih.md` }))
      .mockResolvedValueOnce(write)
      .mockResolvedValueOnce(call('c', 'report_rule_check', {
        checked: ['R2', 'R1'],
        deviations: [
          { rule: 'R2', quote: 'Die Leihfrist beträgt höchstens 14 Kalendertage', request: 'Rückgabe nach 31 Tagen' },
          { rule: 'R1', quote: 'Personenbezogene Daten dürfen nicht in Google Tabellen liegen', request: 'Google-Tabelle' }
        ],
        no_rule_for: ['Honorar']
      }))
      .mockResolvedValue(done)
    await loop(agentRun)
    const system = (mockChat.mock.calls[0][0] as Array<{ role: string; content: string }>)[0].content
    expect(system).toContain('REGELWERK DES NUTZERS')
    expect(system).toContain(`- R2 | Vorgabe Verleih | path: ${F}/Vorgabe Verleih.md`)
    expect((mockChat.mock.calls[0][1] as Array<{ name: string }>).map(t => t.name)).toContain('report_rule_check')
    const report = agentRun.rules!.report!
    expect(report.checked.map(c => c.id)).toEqual(['R2'])
    expect(report.unread.map(c => c.id)).toEqual(['R1'])
    expect(report.deviations.map(d => d.state)).toEqual(['ok', 'unread'])
    // Regeln stehen in der Prüfzeile, nicht unter den Quellen; ihr Leseergebnis wird nicht verdichtet.
    expect([...agentRun.sources]).toEqual([])
    expect([...agentRun.rules!.protectedCallIds]).toEqual(['r'])
    expect(agentRun.results.size).toBe(1)
    expect(mockChat).toHaveBeenCalledTimes(4)
  })

  it('Pfad aus dem Titel statt aus dem Dateinamen: die gemeinte Regel wird gelesen', async () => {
    const agentRun = await setup()
    await fs.writeFile(path.join(vault, F, 'Vorgabe Aufbewahrung.md'), '---\ntitle: Vorgabe Aufbewahrung und Löschung\n---\nLeihbestätigungen werden zwei Jahre aufbewahrt.', 'utf8')
    const { loadRunRules } = await import('./agentRules')
    agentRun.rules = (await loadRunRules(vault)).rules
    mockChat
      .mockResolvedValueOnce(call('r', 'note_read', { path: `${F}/Vorgabe Aufbewahrung und Löschung.md` }))
      .mockResolvedValue({ text: 'Gelesen.', toolCalls: [], assistantMessage: { role: 'assistant', content: 'Gelesen.' } })
    await loop(agentRun)
    const tool = (mockChat.mock.calls[1][0] as Array<{ role: string; content: string }>).find(m => m.role === 'tool')!
    expect(tool.content).toContain('zwei Jahre aufbewahrt')
    expect(agentRun.rules!.entries.find(e => e.path.endsWith('Vorgabe Aufbewahrung.md'))!.read).toBe('full')
  })

  it('falscher Parametername oder Kennung statt Pfad: die Regel wird trotzdem gelesen; ganz ohne Angabe kommt eine Anleitung', async () => {
    const agentRun = await setup()
    mockChat
      .mockResolvedValueOnce({ text: '', toolCalls: [
        { id: 'a', name: 'note_read', arguments: { Pfad: `${F}/Vorgabe Cloud.md` } },
        { id: 'b', name: 'note_read', arguments: { id: 'R2' } },
        { id: 'c', name: 'note_read', arguments: {} }
      ], assistantMessage: { role: 'assistant', content: '' } })
      .mockResolvedValue({ text: 'Gelesen.', toolCalls: [], assistantMessage: { role: 'assistant', content: 'Gelesen.' } })
    await loop(agentRun)
    expect(agentRun.rules!.entries.map(e => e.read)).toEqual(['full', 'full'])
    const tools = (mockChat.mock.calls[1][0] as Array<{ role: string; content: string }>).filter(m => m.role === 'tool')
    expect(tools[2].content).toContain('note_read braucht den Parameter path. Beispiel: {"path": "Ressourcen/Regelwerk/Vorgabe Cloud.md"}')
  })

  it('Prüfrunde 5: hinter dem Ende gelesen zählt nicht; Archiv-Notiz wird nicht zur gültigen Regel (F18)', async () => {
    const agentRun = await setup()
    await fs.mkdir(path.join(vault, F, 'Archiv'), { recursive: true })
    await fs.writeFile(path.join(vault, F, 'Archiv', 'Vorgabe Cloud.md'), 'Alte Fassung: Google Tabellen sind erlaubt.', 'utf8')
    mockChat
      .mockResolvedValueOnce({ text: '', toolCalls: [
        { id: 'a', name: 'note_read', arguments: { path: `${F}/Vorgabe Cloud.md`, offset: 99999 } },
        { id: 'b', name: 'note_read', arguments: { path: `${F}/Archiv/Vorgabe Cloud.md` } }
      ], assistantMessage: { role: 'assistant', content: '' } })
      .mockResolvedValue({ text: 'Gelesen.', toolCalls: [], assistantMessage: { role: 'assistant', content: 'Gelesen.' } })
    await loop(agentRun)
    expect(agentRun.rules!.entries.map(e => e.read)).toEqual(['none', 'none'])
    const tools = (mockChat.mock.calls[1][0] as Array<{ role: string; content: string }>).filter(m => m.role === 'tool')
    expect(tools[1].content).toContain('Alte Fassung')
  })

  // note_read passt sein Stück selbst an den Platz an; den Rückweg im Loop (Ergebnis doch zu groß)
  // deckt der Test zu snapshotRuleReads ab. Hier: Wird das Lesen wegen vollem Kontext abgelehnt,
  // bleibt die Regel ungelesen — bei jeder Art der Ablehnung.
  it('Prüfrunde 5: bei vollem Kontext abgelehntes Lesen bucht die Regel nicht als gelesen (F18)', async () => {
    const agentRun = await setup()
    await fs.writeFile(path.join(vault, F, 'Vorgabe Cloud.md'), 'Personenbezogene Daten dürfen nicht in Google Tabellen liegen. '.repeat(120), 'utf8')
    const { loadRunRules } = await import('./agentRules')
    let refused = 0
    for (const promptTokens of [24_400, 25_000, 27_000]) {
      mockChat.mockReset()
      agentRun.rules = (await loadRunRules(vault)).rules
      mockChat
        .mockResolvedValueOnce({ ...call('big', 'note_read', { path: `${F}/Vorgabe Cloud.md` }), promptTokens })
        .mockResolvedValue(done)
      await loop(agentRun).catch(() => undefined)
      const tool = (mockChat.mock.calls[1]?.[0] as Array<{ role: string; content: string }> | undefined)?.filter(m => m.role === 'tool')[0]
      if (!tool?.content.startsWith('Fehler:')) continue
      refused++
      expect(agentRun.rules!.entries.map(e => e.read)).toEqual(['none', 'none'])
      expect(agentRun.rules!.protectedCallIds.size).toBe(0)
    }
    expect(refused).toBeGreaterThan(0)
  })

  it('Prüfrunde 5: die Rückfrage zu „keine Abweichung“ kommt höchstens einmal (F22)', async () => {
    const agentRun = await setup()
    mockChat
      .mockResolvedValueOnce(call('r', 'note_read', { path: `${F}/Vorgabe Cloud.md` }))
      .mockResolvedValueOnce(write)
      .mockResolvedValueOnce(call('c1', 'report_rule_check', { checked: ['R1'], deviations: [] }))
      .mockResolvedValueOnce(call('c2', 'report_rule_check', { checked: ['R1'], deviations: [] }))
      .mockResolvedValue(done)
    await loop(agentRun)
    const last = mockChat.mock.calls[mockChat.mock.calls.length - 1][0] as Array<{ content: string; tool_name?: string }>
    const feedback = last.filter(m => m.tool_name === 'report_rule_check').map(m => m.content.includes('KEINE Abweichung'))
    expect(feedback).toEqual([true, false])
  })

  it('Prüfrunde 5: in der Schlussrunde steht report_rule_check neben den Schreibwerkzeugen (F20)', async () => {
    const agentRun = await setup()
    await fs.writeFile(path.join(vault, 'a.md'), 'Inhalt', 'utf8')
    mockChat.mockResolvedValue({ text: '', toolCalls: [{ id: 'x', name: 'note_read', arguments: { path: 'a.md' } }], assistantMessage: { role: 'assistant', content: '' }, promptTokens: 2_000 })
    await loop(agentRun)
    const names = (mockChat.mock.calls[19][1] as Array<{ name: string }>).map(t => t.name)
    expect(names).toContain('report_rule_check')
    expect(names.every(n => n.startsWith('write_') || n === 'shell_stage_file' || n === 'report_rule_check')).toBe(true)
  })

  it('ohne Abgleich: genau eine Erinnerung, danach endet der Lauf trotzdem erfolgreich', async () => {
    const agentRun = await setup()
    mockChat.mockResolvedValueOnce(write).mockResolvedValue(done)
    const res = await loop(agentRun)
    expect(res.text).toBe('Fertig.')
    expect(mockChat).toHaveBeenCalledTimes(3)
    const last = mockChat.mock.calls[2][0] as Array<{ role: string; content: string }>
    expect(last.filter(m => m.role === 'user' && m.content.includes('Abgleich mit dem Regelwerk'))).toHaveLength(1)
    expect(agentRun.rules!.report).toBeUndefined()
    expect(agentRun.results.size).toBe(1)
  })

  it('ohne Ergebnis keine Erinnerung an den Abgleich', async () => {
    const agentRun = await setup()
    mockChat.mockResolvedValue({ text: 'Dazu steht nichts im Vault.', toolCalls: [], assistantMessage: { role: 'assistant', content: 'Dazu steht nichts im Vault.' } })
    await loop(agentRun)
    expect(mockChat).toHaveBeenCalledTimes(1)
  })

  it('der letzte Aufruf von report_rule_check gilt', async () => {
    const agentRun = await setup()
    mockChat
      .mockResolvedValueOnce(write)
      .mockResolvedValueOnce(call('c1', 'report_rule_check', { checked: ['R1'], deviations: [] }))
      .mockResolvedValueOnce(call('r', 'note_read', { path: `${F}/Vorgabe Cloud.md` }))
      .mockResolvedValueOnce(call('c2', 'report_rule_check', { checked: ['R1'], deviations: [] }))
      .mockResolvedValue(done)
    await loop(agentRun)
    const feedback = (mockChat.mock.calls[2][0] as Array<{ role: string; content: string; tool_name?: string }>).filter(m => m.tool_name === 'report_rule_check')[0].content
    expect(feedback).toContain('wurde aber nicht mit note_read gelesen')
    expect(agentRun.rules!.report!.checked.map(c => c.id)).toEqual(['R1'])
    expect(agentRun.rules!.report!.unread).toEqual([])
  })
})
