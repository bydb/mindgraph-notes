// Rückfrage vor einem einzelnen Aufruf (28.11.2026): Ein Werkzeug, das etwas auslöst oder so
// freigegeben wurde, geht erst nach Bestätigung hinaus — mit den Argumenten im Wortlaut. Ohne
// Rückfrage-Weg, bei Fehler oder Abbruch gilt: abgelehnt.
import { describe, it, expect, vi } from 'vitest'

const fakeSession = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('./client', () => ({ openMcpSession: async () => fakeSession.current }))
vi.mock('electron', () => ({ app: { getPath: () => '/tmp', getName: () => 'x', getVersion: () => '0', isPackaged: false }, net: { fetch: vi.fn() }, BrowserWindow: { getAllWindows: () => [] } }))

import { makeTool, makeCollectTool, prepareMcpForRun, closeMcpForRun, mcpPromptBlock, MCP_COLLECT_TOOL, type McpRunState, type McpCallConfirm } from './agentTools'
import { toolDefinitionHash, type McpStore } from './store'
import type { McpServerConfig } from '../../shared/mcp'
import type { NoteAgentContext } from '../noteAgent/skills'
import type { McpSession } from './client'

function setup(opts: { confirm?: McpCallConfirm | null; confirmEachCall?: boolean; call?: () => Promise<unknown> } = {}) {
  const session = {
    serverId: 'n8n', label: 'n8n', tools: [],
    call: vi.fn(opts.call ?? (async () => ({ content: [{ type: 'text', text: 'gestartet' }] }))),
    onInvalidated: () => {}, close: async () => {}
  }
  const cfg = { id: 'n8n', label: 'n8n', bindingHash: 'h' } as unknown as McpServerConfig
  const def = { name: 'execute_workflow', inputSchema: { type: 'object', properties: { workflowId: { type: 'string' } } } }
  const state = {
    servers: [], sessions: [], tools: new Map(), helperTools: new Map(), blocked: new Map(), skipped: [], calls: [], targets: new Map(), declines: new Map(),
    ...(opts.confirm === null ? {} : { confirmCall: opts.confirm ?? (async () => true) })
  } as unknown as McpRunState
  const steps: string[] = []
  const run = { runId: 'r1', datasets: new Map(), sources: new Set<string>(), abort: new AbortController(), foreignData: undefined as unknown }
  const ctx = { senderId: 1, run, onStep: (_s: string, m: string) => steps.push(m) } as unknown as NoteAgentContext
  const tool = makeTool(state, session as unknown as McpSession, cfg, 'mcp__n8n__execute_workflow', def, opts.confirmEachCall ?? true)
  return { tool, ctx, run, session, state, steps, cfg, def }
}

describe('Rückfrage je Aufruf', () => {
  it('bestätigt: ruft auf, zeigt die Argumente im Wortlaut und protokolliert beides', async () => {
    const confirm = vi.fn<McpCallConfirm>(async () => true)
    const { tool, ctx, session, steps } = setup({ confirm })
    const res = await tool.run({ workflowId: 'wf-42' }, ctx)
    expect(res.ok).toBe(true)
    expect(session.call).toHaveBeenCalledTimes(1)
    expect(confirm.mock.calls[0][0]).toMatchObject({ serverLabel: 'n8n', tool: 'execute_workflow' })
    expect(confirm.mock.calls[0][0].argsText).toBe('workflowId: "wf-42"')
    expect(steps[0]).toMatch(/Rückfrage vor dem Aufruf von execute_workflow mit/)
    expect(steps[0]).toContain('wf-42')
    expect(steps.some(s => /bestätigt/.test(s))).toBe(true)
  })

  it('abgelehnt: kein Aufruf, keine Herkunft gesetzt, das Modell erfährt es', async () => {
    const { tool, ctx, session, run, steps, state } = setup({ confirm: async () => false })
    const res = await tool.run({ workflowId: 'wf-42' }, ctx)
    expect(res.ok).toBe(false)
    expect(res.content).toMatch(/abgelehnt/)
    expect(res.content).toMatch(/nicht erneut/)
    expect(session.call).not.toHaveBeenCalled()
    expect(run.foreignData).toBeUndefined()
    expect(state.blocked.size).toBe(0)
    expect(steps.some(s => /abgelehnt/.test(s))).toBe(true)
  })

  it('zweimal abgelehnt: der Server ist für den Rest des Laufs gesperrt, ohne dritten Dialog', async () => {
    const confirm = vi.fn<McpCallConfirm>(async () => false)
    const { tool, ctx, session, state } = setup({ confirm })
    await tool.run({ workflowId: 'a' }, ctx)
    const second = await tool.run({ workflowId: 'b' }, ctx)
    expect(second.content).toMatch(/gesperrt/)
    expect(state.blocked.get('n8n')).toMatch(/abgelehnt/)
    const third = await tool.run({ workflowId: 'c' }, ctx)
    expect(third.ok).toBe(false)
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(session.call).not.toHaveBeenCalled()
  })

  it('ohne Rückfrage-Weg (kein Fenster): abgelehnt statt stillschweigend erlaubt', async () => {
    const { tool, ctx, session } = setup({ confirm: null })
    const res = await tool.run({ workflowId: 'wf-42' }, ctx)
    expect(res.ok).toBe(false)
    expect(session.call).not.toHaveBeenCalled()
  })

  it('Fehler im Dialog zählt als Ablehnung', async () => {
    const { tool, ctx, session } = setup({ confirm: async () => { throw new Error('Fenster weg') } })
    const res = await tool.run({}, ctx)
    expect(res.ok).toBe(false)
    expect(session.call).not.toHaveBeenCalled()
  })

  it('Lauf während der Rückfrage abgebrochen: kein Aufruf, auch wenn der Dialog „ja“ liefert', async () => {
    const s = setup({ confirm: async () => true })
    s.state.confirmCall = async () => { s.run.abort.abort(); return true }
    await expect(s.tool.run({}, s.ctx)).rejects.toThrow('Abgebrochen')
    expect(s.session.call).not.toHaveBeenCalled()
  })

  it('während der Rückfrage gesperrter Server: kein Aufruf trotz Bestätigung', async () => {
    const s = setup()
    s.state.confirmCall = async () => { s.state.blocked.set('n8n', 'Ein neuer Vault ist dazugekommen.'); return true }
    const res = await s.tool.run({}, s.ctx)
    expect(res.ok).toBe(false)
    expect(res.content).toMatch(/gesperrt/)
    expect(s.session.call).not.toHaveBeenCalled()
  })

  it('lange Argumente: Dialog zeigt jedes Feld, Protokoll den vollen Wortlaut', async () => {
    const confirm = vi.fn<McpCallConfirm>(async () => true)
    const { tool, ctx, steps } = setup({ confirm })
    const long = `${'x'.repeat(3000)}ENDE`
    await tool.run({ text: long, workflowId: 'wf-42' }, ctx)
    const shown = confirm.mock.calls[0][0].argsText
    expect(shown).toMatch(/^ACHTUNG: Ein Wert ist gekürzt\./)
    expect(shown).toContain('workflowId: "wf-42"')
    expect(shown).not.toContain('ENDE')
    expect(steps[0]).toContain('ENDE')
  })

  it('sehr lange Argumente: auch das Protokoll kürzt sichtbar, nie still', async () => {
    const { tool, ctx, steps } = setup()
    await tool.run({ text: 'y'.repeat(30_000) }, ctx)
    expect(steps[0]).toMatch(/im Protokoll gekürzt: [\d.]+ Zeichen insgesamt/)
  })

  it('der Dialog zeigt, was wirklich hinausgeht: die Seitengröße NACH dem Deckel', async () => {
    const confirm = vi.fn<McpCallConfirm>(async () => true)
    const s = setup({ confirm })
    const def = { name: 'run_report', inputSchema: { type: 'object', properties: { top: { type: 'number' } } } }
    const tool = makeTool(s.state, s.session as unknown as McpSession, s.cfg, 'mcp__n8n__run_report', def, true)
    await tool.run({ top: 5000 }, s.ctx)
    expect(confirm.mock.calls[0][0].argsText).toBe('top: 50')
    expect(s.session.call).toHaveBeenCalledWith('run_report', { top: 50 }, expect.anything())
  })

  it('Ablehnungen zählen je Server: ein anderes Werkzeug bringt keinen dritten Dialog (Prüfung F05)', async () => {
    const confirm = vi.fn<McpCallConfirm>(async () => false)
    const s = setup({ confirm })
    const other = makeTool(s.state, s.session as unknown as McpSession, s.cfg, 'mcp__n8n__trigger_x', { name: 'trigger_x' }, true)
    const third = makeTool(s.state, s.session as unknown as McpSession, s.cfg, 'mcp__n8n__start_y', { name: 'start_y' }, true)
    await s.tool.run({}, s.ctx)
    const second = await other.run({}, s.ctx)
    expect(second.content).toMatch(/gesperrt/)
    await third.run({}, s.ctx)
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(s.session.call).not.toHaveBeenCalled()
  })

  it('bestätigter Aufruf scheitert (Zeitgrenze): Ausgang unbekannt steht im Ergebnis', async () => {
    const { tool, ctx } = setup({ call: async () => { throw new Error('Zeitgrenze überschritten') } })
    const res = await tool.run({}, ctx)
    expect(res.ok).toBe(false)
    expect(res.content).toMatch(/unbekannt — nicht ungeprüft wiederholen/)
  })

  it('Werkzeug ohne Rückfrage: unverändert, kein Dialog', async () => {
    const confirm = vi.fn<McpCallConfirm>(async () => false)
    const { tool, ctx, session } = setup({ confirm, confirmEachCall: false })
    const res = await tool.run({}, ctx)
    expect(res.ok).toBe(true)
    expect(confirm).not.toHaveBeenCalled()
    expect(session.call).toHaveBeenCalledTimes(1)
  })

  it('mcp_collect bietet ein Werkzeug mit Rückfrage nicht an und lehnt es ab', async () => {
    const { state, session, cfg, def, ctx } = setup()
    state.targets.set('mcp__n8n__execute_workflow', { session: session as unknown as McpSession, cfg, def, confirmEachCall: true })
    state.targets.set('mcp__n8n__list_things', { session: session as unknown as McpSession, cfg, def: { name: 'list_things' } })
    const collect = makeCollectTool(state)
    expect((collect.parameters as { properties: { tool: { enum: string[] } } }).properties.tool.enum).toEqual(['mcp__n8n__list_things'])
    const res = await collect.run({ tool: 'mcp__n8n__execute_workflow' }, ctx)
    expect(res.ok).toBe(false)
    expect(res.content).toMatch(/fragt vor jedem Aufruf/)
    expect(session.call).not.toHaveBeenCalled()
  })
})

describe('Verdrahtung über prepareMcpForRun (Prüfung F08)', () => {
  const defs = [
    { name: 'execute_workflow', description: 'Startet einen Ablauf', inputSchema: { type: 'object', properties: { workflowId: { type: 'string' } } } },
    { name: 'search_workflows', description: 'Sucht Abläufe', inputSchema: { type: 'object', properties: { query: { type: 'string' } } } }
  ]
  function prepare(approved: Record<string, { confirmEachCall?: boolean }>, confirmCall?: McpCallConfirm) {
    const call = vi.fn(async () => ({ content: [{ type: 'text', text: 'ok' }] }))
    fakeSession.current = { serverId: 'n8n', label: 'n8n', tools: defs, call, onInvalidated: () => {}, close: async () => {} }
    const cfg = {
      id: 'n8n', label: 'n8n', transport: 'http', http: { url: 'https://n8n.example/mcp-server/http' }, bindingHash: 'b',
      approvedTools: Object.fromEntries(Object.entries(approved).map(([n, a]) => [n, { definitionHash: toolDefinitionHash(defs.find(d => d.name === n)!), ...a }]))
    } as unknown as McpServerConfig
    const store = { get: async () => cfg } as unknown as McpStore
    const run = { runId: 'r1', datasets: new Map(), sources: new Set<string>(), abort: new AbortController(), foreignData: undefined as unknown }
    const ctx = { senderId: 1, run, onStep: () => {} } as unknown as NoteAgentContext
    return { call, ctx, state: prepareMcpForRun({ serverIds: ['n8n'], store, vaultPath: '/tmp/v', confirmCall }) }
  }

  it('Freigabe von früher (ohne Stufe): das auslösende Werkzeug fragt, das Suchwerkzeug nicht', async () => {
    const confirm = vi.fn<McpCallConfirm>(async () => true)
    const p = prepare({ execute_workflow: {}, search_workflows: {} }, confirm)
    const state = await p.state
    try {
      await state.tools.get('mcp__n8n__search_workflows')!.run({ query: 'x' }, p.ctx)
      expect(confirm).not.toHaveBeenCalled()
      await state.tools.get('mcp__n8n__execute_workflow')!.run({ workflowId: 'wf-1' }, p.ctx)
      expect(confirm).toHaveBeenCalledTimes(1)
      expect(p.call).toHaveBeenCalledTimes(2)
      expect(state.helperTools.has(MCP_COLLECT_TOOL)).toBe(true)
    } finally { await closeMcpForRun(state) }
  })

  it('Lauf ohne Rückfrage-Weg: das auslösende Werkzeug geht nicht hinaus', async () => {
    const p = prepare({ execute_workflow: {} })
    const state = await p.state
    try {
      const res = await state.tools.get('mcp__n8n__execute_workflow')!.run({ workflowId: 'wf-1' }, p.ctx)
      expect(res.ok).toBe(false)
      expect(p.call).not.toHaveBeenCalled()
    } finally { await closeMcpForRun(state) }
  })

  it('nur Werkzeuge mit Rückfrage: kein mcp_collect (kein leeres enum), kein Hinweis darauf im Auftrag (Prüfung F02)', async () => {
    const p = prepare({ execute_workflow: {}, search_workflows: { confirmEachCall: true } }, async () => true)
    const state = await p.state
    try {
      expect(state.helperTools.has(MCP_COLLECT_TOOL)).toBe(false)
      expect(mcpPromptBlock(state)).not.toContain(MCP_COLLECT_TOOL)
      expect(mcpPromptBlock(state)).toContain('EXTERNE WERKZEUGE')
    } finally { await closeMcpForRun(state) }
  })

  it('Freigabe ohne Rückfrage, der Dienst meldet das Werkzeug aber als ändernd: der Lauf fragt', async () => {
    const confirm = vi.fn<McpCallConfirm>(async () => true)
    const call = vi.fn(async () => ({ content: [{ type: 'text', text: 'ok' }] }))
    const tools = [
      { name: 'publish_workflow', description: 'Veröffentlicht', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: false } },
      { name: 'search_workflows', description: 'Sucht', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } }
    ]
    fakeSession.current = { serverId: 'n8n', label: 'n8n', tools, call, onInvalidated: () => {}, close: async () => {} }
    const cfg = { id: 'n8n', label: 'n8n', transport: 'http', http: { url: 'https://n8n.example/mcp-server/http' }, bindingHash: 'b',
      approvedTools: Object.fromEntries(tools.map(t => [t.name, { definitionHash: toolDefinitionHash(t) }])) } as unknown as McpServerConfig
    const run = { runId: 'r1', datasets: new Map(), sources: new Set<string>(), abort: new AbortController(), foreignData: undefined as unknown }
    const ctx = { senderId: 1, run, onStep: () => {} } as unknown as NoteAgentContext
    const state = await prepareMcpForRun({ serverIds: ['n8n'], store: { get: async () => cfg } as unknown as McpStore, vaultPath: '/tmp/v', confirmCall: confirm })
    try {
      await state.tools.get('mcp__n8n__search_workflows')!.run({}, ctx)
      expect(confirm).not.toHaveBeenCalled()
      await state.tools.get('mcp__n8n__publish_workflow')!.run({}, ctx)
      expect(confirm).toHaveBeenCalledTimes(1)
    } finally { await closeMcpForRun(state) }
  })

  it('„zerstört“-Hinweis: fragt, ist vom Sammeln ausgeschlossen; gewählte Rückfrage bleibt trotz „liest nur“ (Prüfung F22)', async () => {
    const confirm = vi.fn<McpCallConfirm>(async () => true)
    const call = vi.fn(async () => ({ content: [{ type: 'text', text: 'ok' }] }))
    const tools = [
      { name: 'purge_cache', description: 'Leert', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true, destructiveHint: true } },
      { name: 'list_items', description: 'Listet', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } },
      { name: 'list_other', description: 'Listet', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } }
    ]
    fakeSession.current = { serverId: 'svc', label: 'Svc', tools, call, onInvalidated: () => {}, close: async () => {} }
    const cfg = { id: 'svc', label: 'Svc', transport: 'http', http: { url: 'https://svc.example/mcp' }, bindingHash: 'b',
      approvedTools: {
        purge_cache: { definitionHash: toolDefinitionHash(tools[0]) },
        list_items: { definitionHash: toolDefinitionHash(tools[1]), confirmEachCall: true },
        list_other: { definitionHash: toolDefinitionHash(tools[2]) }
      } } as unknown as McpServerConfig
    const run = { runId: 'r1', datasets: new Map(), sources: new Set<string>(), abort: new AbortController(), foreignData: undefined as unknown }
    const ctx = { senderId: 1, run, onStep: () => {} } as unknown as NoteAgentContext
    const state = await prepareMcpForRun({ serverIds: ['svc'], store: { get: async () => cfg } as unknown as McpStore, vaultPath: '/tmp/v', confirmCall: confirm })
    try {
      expect(state.targets.get('mcp__svc__purge_cache')?.confirmEachCall).toBe(true)
      expect(state.targets.get('mcp__svc__list_items')?.confirmEachCall).toBe(true)
      const collect = state.helperTools.get(MCP_COLLECT_TOOL)!
      expect((collect.parameters as { properties: { tool: { enum: string[] } } }).properties.tool.enum).toEqual(['mcp__svc__list_other'])
      await state.tools.get('mcp__svc__purge_cache')!.run({}, ctx)
      await state.tools.get('mcp__svc__list_items')!.run({}, ctx)
      expect(confirm).toHaveBeenCalledTimes(2)
      await state.tools.get('mcp__svc__list_other')!.run({}, ctx)
      expect(confirm).toHaveBeenCalledTimes(2)
    } finally { await closeMcpForRun(state) }
  })
})
