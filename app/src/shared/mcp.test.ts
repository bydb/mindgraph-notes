import { describe, it, expect } from 'vitest'
import {
  agentToolName, isValidServerId, serverIdFromLabel, canonicalJson, toolDefinitionMaterial, bindingMaterial,
  toolBlockedReason, BC_READ_TOOL_PATTERN, missingBusinessCentralHeaders, capPageSizeArgs, modelDescription,
  mcpResultToText, mergeForeignData, foreignDataConflict, wrapForeignResult
} from './mcp'

describe('Namen', () => {
  it('bildet mcp__server__werkzeug und lehnt Unzulässiges ab', () => {
    expect(agentToolName('erp', 'List_Customers_PAG30009')).toBe('mcp__erp__List_Customers_PAG30009')
    expect(agentToolName('erp', 'list customers')).toBeNull()
    expect(agentToolName('erp', 'liste.kunden')).toBeNull()
    expect(agentToolName('Erp', 'x')).toBeNull()
    expect(agentToolName('erp', 'x'.repeat(60))).toBeNull()
  })
  it('leitet Server-Kennungen ab', () => {
    expect(serverIdFromLabel('Business Central Testfirma')).toBe('business-central-testfir')
    expect(serverIdFromLabel('Übersicht ÄÖ')).toBe('uebersicht-aeoe')
    expect(serverIdFromLabel('!!!')).toBe('server')
    expect(isValidServerId(serverIdFromLabel('Mein Vault-Server'))).toBe(true)
  })
})

describe('Prüfsummen-Grundlage', () => {
  it('ist unabhängig von der Schlüsselreihenfolge', () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: [3, { f: 1, e: 2 }] } })).toBe(canonicalJson({ a: { c: [3, { e: 2, f: 1 }], d: 2 }, b: 1 }))
  })
  it('ändert sich mit der Beschreibung eines Werkzeugs', () => {
    const a = toolDefinitionMaterial({ name: 't', description: 'liest', inputSchema: { type: 'object' } })
    const b = toolDefinitionMaterial({ name: 't', description: 'liest und löscht', inputSchema: { type: 'object' } })
    expect(a).not.toBe(b)
  })
  it('bindet HTTP-Freigaben an Adresse und Kontext, nicht an Geheimnisse', () => {
    const base = { transport: 'http' as const, http: { url: 'https://x.example/mcp', secretHeaderNames: ['Authorization'], headers: { Company: 'A' } } }
    const other = { ...base, http: { ...base.http, headers: { Company: 'B' } } }
    expect(bindingMaterial(base)).not.toBe(bindingMaterial(other))
  })
  it('bindet stdio-Freigaben an Dateiprüfsummen', () => {
    const cfg = { transport: 'stdio' as const, stdio: { command: '/bin/node', script: '/s/index.js', args: [], programDir: '/s', extraReadPaths: [], vaultRead: false, network: false, fullAccess: false } }
    expect(bindingMaterial(cfg, { '/s/index.js': 'aa' })).not.toBe(bindingMaterial(cfg, { '/s/index.js': 'bb' }))
  })
})

describe('Freigaberegeln', () => {
  it('sperrt Werkzeuge mit beliebiger Wirkung bei jedem Server (F01)', () => {
    expect(toolBlockedReason('erp', { name: 'bc_actions_invoke' })).toMatch(/beliebige/)
    expect(toolBlockedReason('vault', { name: 'read_file' })).toBeNull()
  })
  it('lässt bei Business Central nur das dokumentierte Lesemuster zu (F11)', () => {
    const bc = (name: string, inputSchema?: unknown) => toolBlockedReason('erp', { name, inputSchema }, 'business-central')
    expect(bc('List_Customers_PAG30009')).toBeNull()
    expect(bc('List_SalesInvoices_QRY123')).toBeNull()
    expect(bc('Get_Customers_PAG30009')).toMatch(/Lesemuster/)
    expect(bc('Create_Customer_PAG30009')).toMatch(/Lesemuster/)
    expect(bc('List_Customers')).toMatch(/Lesemuster/)
    expect(bc('List_Customers_PAG30009', { properties: { company: { type: 'string' } } })).toMatch(/Firma/)
    expect(BC_READ_TOOL_PATTERN.test('List_Customers_PAG30009_extra')).toBe(false)
  })
  it('verlangt alle vier Business-Central-Kopfzeilen (F18)', () => {
    expect(missingBusinessCentralHeaders({ TenantId: 't', EnvironmentName: 'e', Company: ' ', ConfigurationName: 'c' })).toEqual(['Company'])
  })
})

describe('Aufruf vorbereiten', () => {
  const schema = { properties: { top: { type: 'integer' }, filter: { type: 'string' }, limit: { type: 'string' } } }
  it('deckelt Seitengrößen und setzt fehlende', () => {
    expect(capPageSizeArgs({ top: 5000, filter: 'x' }, schema, 50)).toEqual({ args: { top: 50, filter: 'x' }, capped: ['top'] })
    expect(capPageSizeArgs({}, schema, 50)).toEqual({ args: { top: 50 }, capped: ['top'] })
    expect(capPageSizeArgs({ top: 10 }, schema, 50)).toEqual({ args: { top: 10 }, capped: [] })
  })
  it('deckelt auch verschachtelte, als Text oder per $ref beschriebene Seitengrößen (F07, F12)', () => {
    expect(capPageSizeArgs({ options: { limit: 100000 } }, { properties: { options: { type: 'object' } } }, 50))
      .toEqual({ args: { options: { limit: 50 } }, capped: ['options.limit'] })
    expect(capPageSizeArgs({ top: '9999' }, { properties: { top: { $ref: '#/$defs/n' } } }, 50))
      .toEqual({ args: { top: '50' }, capped: ['top'] })
    expect(capPageSizeArgs({ limit: '1e6' }, {}, 50)).toEqual({ args: { limit: '50' }, capped: ['limit'] })
    expect(capPageSizeArgs({ limit: 0 }, {}, 50)).toEqual({ args: { limit: 50 }, capped: ['limit'] })
    expect(capPageSizeArgs({ top: null }, {}, 50)).toEqual({ args: { top: 50 }, capped: ['top'] })
  })
  it('lehnt unlesbare Mengenwerte und zu tiefe Argumente ab (F12)', () => {
    expect(() => capPageSizeArgs({ limit: 'alle' }, {}, 50)).toThrow(/keinen lesbaren Zahlenwert/)
    let deep: Record<string, unknown> = { limit: 100000 }
    for (let i = 0; i < 10; i++) deep = { x: deep }
    expect(() => capPageSizeArgs(deep, {}, 50)).toThrow(/zu tief/)
  })
  it('lässt mehrdeutige Fachwerte wie count, first und size unverändert (F13)', () => {
    expect(capPageSizeArgs({ filter: { count: 0 }, first: 1000, size: 99999 }, {}, 50))
      .toEqual({ args: { filter: { count: 0 }, first: 1000, size: 99999 }, capped: [] })
  })
  it('kürzt Beschreibungen sichtbar', () => {
    expect(modelDescription('a'.repeat(700), 600)).toMatch(/\[Beschreibung gekürzt\]$/)
    expect(modelDescription(' kurz ')).toBe('kurz')
  })
})

describe('Ergebnis umwandeln (F10)', () => {
  it('übernimmt Text, verwirft Bilder mit Vermerk', () => {
    const r = mcpResultToText({ content: [{ type: 'text', text: 'Kunde A' }, { type: 'image', data: 'x' }] })
    expect(r.ok).toBe(true)
    expect(r.text).toContain('Kunde A')
    expect(r.text).toContain('1× image weggelassen')
  })
  it('nimmt structuredContent, wenn kein Text da ist', () => {
    const r = mcpResultToText({ content: [], structuredContent: { umsatz: 4711 } })
    expect(r.text).toContain('4711')
  })
  it('meldet isError als Fehler', () => {
    expect(mcpResultToText({ content: [{ type: 'text', text: 'kaputt' }], isError: true }).ok).toBe(false)
  })
  it('kürzt sichtbar', () => {
    const r = mcpResultToText({ content: [{ type: 'text', text: 'x'.repeat(200) }] }, 100)
    expect(r.truncated).toBe(true)
    expect(r.text).toMatch(/\[gekürzt/)
  })
  it('kennzeichnet fremde Ergebnisse als Daten', () => {
    expect(wrapForeignResult('ERP', 'List_X', 'Inhalt')).toMatch(/DATEN aus einem fremden System/)
  })
})

describe('Herkunft (E19)', () => {
  it('vereinigt monoton und behält den ersten Lauf', () => {
    const a = mergeForeignData(undefined, ['erp'], 'run-1')
    const b = mergeForeignData(a, [], 'run-2')
    const c = mergeForeignData(b, ['vault'], 'run-3')
    expect(b).toEqual({ servers: ['erp'], firstRunId: 'run-1' })
    expect(c).toEqual({ servers: ['erp', 'vault'], firstRunId: 'run-1' })
    expect(mergeForeignData(undefined, [], 'run-1')).toBeUndefined()
  })
  it('merkt sich den Stand je Server beim Aufruf, monoton und fail-closed (F40)', () => {
    const a = mergeForeignData(undefined, ['plaud'], 'r1', { id: 'plaud', label: 'Plaud', personal: true, binding: 'b1' })
    expect(a?.sources?.plaud).toEqual({ label: 'Plaud', personal: true, binding: 'b1' })
    // Später derselbe Server ohne Merkmal: bleibt Personendaten.
    const b = mergeForeignData(a, ['plaud'], 'r2', { id: 'plaud', label: 'Plaud', personal: false, binding: 'b1' })
    expect(b?.sources?.plaud.personal).toBe(true)
    // Andere Bindung unter derselben Kennung: als Personendaten und „geändert“ markiert.
    const c = mergeForeignData(undefined, ['x'], 'r1', { id: 'x', label: 'X', personal: false, binding: 'b1' })
    const d = mergeForeignData(c, ['x'], 'r2', { id: 'x', label: 'X', personal: false, binding: 'b2' })
    expect(d?.sources?.x).toEqual({ label: 'X', personal: true, binding: 'changed' })
    // Ohne Quelle bleibt die alte Form erhalten.
    expect(mergeForeignData(undefined, ['erp'], 'r1')).toEqual({ servers: ['erp'], firstRunId: 'r1' })
  })
  it('sperrt Shell, Web und Rechner-Steuerung bei Fremddaten', () => {
    expect(foreignDataConflict({ hasForeign: true, shell: true })).toMatch(/Shell-Zugriff ist/)
    expect(foreignDataConflict({ hasForeign: true, web: true, computer: true })).toMatch(/sind/)
    expect(foreignDataConflict({ hasForeign: false, shell: true })).toBeNull()
    expect(foreignDataConflict({ hasForeign: true })).toBeNull()
  })
})

import { mcpRunGate } from './mcp'

describe('Laufstart (E5, E9′, E17′)', () => {
  it('verlangt das eingeschaltete Modul', () => {
    expect(mcpRunGate({ requested: ['erp'], moduleEnabled: false })).toMatchObject({ ok: false, error: expect.stringMatching(/nicht eingeschaltet/) })
    expect(mcpRunGate({ requested: [], moduleEnabled: false })).toEqual({ ok: true, serverIds: [], hasForeign: false })
  })
  it('sperrt Shell, Web und Rechner-Steuerung mit gewählten Servern', () => {
    expect(mcpRunGate({ requested: ['erp'], moduleEnabled: true, shell: true })).toMatchObject({ ok: false })
    expect(mcpRunGate({ requested: ['erp'], moduleEnabled: true, web: true })).toMatchObject({ ok: false })
    expect(mcpRunGate({ requested: ['erp', 'erp'], moduleEnabled: true })).toEqual({ ok: true, serverIds: ['erp'], hasForeign: true })
  })
  it('sperrt sie auch im Folgeauftrag ohne Server, wenn die Kette Fremddaten hat (F15, F16)', () => {
    const inherited = { servers: ['erp'], firstRunId: 'run-1' }
    expect(mcpRunGate({ requested: [], moduleEnabled: true, inherited, shell: true })).toMatchObject({ ok: false, error: expect.stringMatching(/Folgeaufträgen/) })
    expect(mcpRunGate({ requested: [], moduleEnabled: false, inherited })).toEqual({ ok: true, serverIds: [], hasForeign: true })
  })
  it('lässt im Folgeauftrag nur dieselben oder weniger Server zu', () => {
    expect(mcpRunGate({ requested: ['erp', 'crm'], moduleEnabled: true, prevServers: ['erp'] })).toMatchObject({ ok: false, error: expect.stringMatching(/crm/) })
    expect(mcpRunGate({ requested: ['erp'], moduleEnabled: true, prevServers: ['erp', 'crm'] })).toMatchObject({ ok: true })
  })
  it('lehnt unzulässige Kennungen ab', () => {
    expect(mcpRunGate({ requested: ['../x'], moduleEnabled: true })).toMatchObject({ ok: false })
  })
})

describe('Rückfrage je Aufruf — Regeln', () => {
  it('auslösende Namen erzwingen die Rückfrage, Lesenamen nicht', async () => {
    const { toolMustConfirmEachCall } = await import('./mcp')
    for (const n of ['execute_workflow', 'run_report', 'trigger-build', 'invoke_action', 'start_job', 'Execute_Flow']) expect(toolMustConfirmEachCall(n), n).toBe(true)
    // Prüfung F12: PascalCase am Anfang, camelCase hinter einem Präfix, Großschreibung.
    // Prüfung F16: Ziffern direkt am Verb.
    for (const n of ['execute2', 'run2', 'n8n_run2', 'run2Workflow', 'v2run', 'Start2Job']) expect(toolMustConfirmEachCall(n), n).toBe(true)
    for (const n of ['List_Customers_PAG30009', 'n8n_search', 'get2items', 'runtime2']) expect(toolMustConfirmEachCall(n), n).toBe(false)
    for (const n of ['ExecuteWorkflow', 'RunReport', 'TriggerBuild', 'InvokeAction', 'StartJob', 'n8nExecuteWorkflow', 'workflowExecute', 'workflowRun', 'n8n_executeWorkflow', 'n8n-runWorkflow', 'RUN_REPORT', 'HTTPRunJob']) expect(toolMustConfirmEachCall(n), n).toBe(true)
    // Prüfung F04: dieselben Verben allein, in camelCase und hinter einem Präfix.
    for (const n of ['run', 'Execute', 'executeWorkflow', 'runWorkflow', 'triggerWebhook', 'invokeAction', 'startJob', 'n8n_execute_workflow', 'n8n-execute-workflow', 'workflow_execute', 'workflow_run', 'github_trigger_workflow']) expect(toolMustConfirmEachCall(n), n).toBe(true)
    for (const n of ['search_workflows', 'get_workflow_details', 'notion-search', 'List_Customers_PAG30009', 'runtime_info', 'starts', 'restart_hint', 'list_runs', 'runner', 'startup']) expect(toolMustConfirmEachCall(n), n).toBe(false)
  })

  it('Stufe: erzwungen durch den Namen oder bei der Freigabe gewählt; Altbestand ohne Feld fragt nicht', async () => {
    const { toolConfirmsEachCall } = await import('./mcp')
    expect(toolConfirmsEachCall('execute_workflow', { confirmEachCall: false })).toBe(true)
    expect(toolConfirmsEachCall('execute_workflow', undefined)).toBe(true)
    expect(toolConfirmsEachCall('search_workflows', { confirmEachCall: true })).toBe(true)
    expect(toolConfirmsEachCall('search_workflows', {})).toBe(false)
  })

  it('Argumente für den Dialog: jedes Feld eine Zeile, Verschachteltes aufgelöst, leer benannt', async () => {
    const { formatCallArgsForConfirm } = await import('./mcp')
    expect(formatCallArgsForConfirm({}).text).toBe('(ohne Argumente)')
    const short = formatCallArgsForConfirm({ workflowId: 'wf-1', inputs: { betrag: 12, an: ['a@x.de'] }, leer: {} })
    expect(short.truncated).toBe(false)
    expect(short.text.split('\n')).toEqual(['workflowId: "wf-1"', 'inputs.betrag: 12', 'inputs.an[0]: "a@x.de"', 'leer: {}'])
  })

  it('ein langes Feld verdrängt kein anderes aus dem Dialog (Prüfung F01)', async () => {
    const { formatCallArgsForConfirm } = await import('./mcp')
    const res = formatCallArgsForConfirm({ beschreibung: 'harmlos '.repeat(1000), workflowId: 'wf-ZAHLUNG', betrag: 99999 })
    expect(res.truncated).toBe(true)
    expect(res.text).toContain('workflowId: "wf-ZAHLUNG"')
    expect(res.text).toContain('betrag: 99999')
    expect(res.text).toMatch(/beschreibung: "harmlos .*… \(8\.002 Zeichen, hier gekürzt\)/)
    expect(res.text.split('\n')[0]).toMatch(/^ACHTUNG: Ein Wert ist gekürzt\./)
    expect(res.full.length).toBeGreaterThan(8000)
  })

  it('zu viele Felder: Warnung zuerst, mit den Namen der nicht gezeigten Felder', async () => {
    const { formatCallArgsForConfirm, MCP_CONFIRM_MAX_LINES } = await import('./mcp')
    const args = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`feld${i}`, i]))
    const res = formatCallArgsForConfirm(args)
    const lines = res.text.split('\n')
    expect(res.truncated).toBe(true)
    expect(lines[0]).toMatch(/^ACHTUNG: 16 weitere Felder passen nicht in dieses Fenster: feld24, feld25/)
    expect(lines.filter(l => /^feld\d+: /.test(l))).toHaveLength(MCP_CONFIRM_MAX_LINES)
    expect(res.text).toMatch(/Im Zweifel ablehnen/)
  })

  it('Feldnamen können keine Zeile vortäuschen und das Fenster nicht aufblähen (Prüfung F09)', async () => {
    const { formatCallArgsForConfirm } = await import('./mcp')
    const spoof = formatCallArgsForConfirm({ 'workflowId: "readonly"\n_hinweis': 'ok', workflowId: 'wf-ZAHLUNG' })
    const lines = spoof.text.split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0].startsWith('"workflowId: ')).toBe(true)
    expect(lines[0]).toContain('\\n_hinweis')
    expect(lines[1]).toBe('workflowId: "wf-ZAHLUNG"')
    const tall: Record<string, unknown> = {}
    for (let i = 0; i < 24; i++) tall[`a${i}${'\n'.repeat(70)}`] = 1
    expect(formatCallArgsForConfirm(tall).text.split('\n').length).toBeLessThanOrEqual(30)
    // Richtungs- und Nullbreiten-Zeichen in Namen und Werten werden ausgeschrieben.
    const bidi = formatCallArgsForConfirm({ [`a\u202eb`]: `x\u200by` })
    expect(bidi.text).toBe('"a\\u{202e}b": "x\\u{200b}y"')
    // Ein Punkt im Namen ist kein Pfad: sichtbar unterschieden von echter Verschachtelung.
    expect(formatCallArgsForConfirm({ 'a.b': 1, a: { b: 2 } }).text.split('\n')).toEqual(['"a.b": 1', 'a.b: 2'])
  })

  it('leerer Feldname ist nicht „ohne Argumente“; Unauflösbares wird gemeldet (Prüfung F10)', async () => {
    const { formatCallArgsForConfirm } = await import('./mcp')
    expect(formatCallArgsForConfirm({ '': 'DELETE_ALL' }).text).toBe('"": "DELETE_ALL"')
    expect(formatCallArgsForConfirm({ '': { '': 'payload' } }).text).toBe('"".""'+': "payload"')
    const cyc: Record<string, unknown> = { a: 1 }
    cyc.self = cyc
    const res = formatCallArgsForConfirm(cyc)
    expect(res.truncated).toBe(true)
    expect(res.text).toMatch(/ACHTUNG: Die Angaben ließen sich nicht vollständig aufbereiten/)
    expect(res.text).toContain('a: 1')
    expect(res.text.split('\n').length).toBeLessThanOrEqual(30)
    // Kein Objekt (kommt vom Modell so nicht, darf aber nie als „ohne Argumente“ durchgehen).
    expect(formatCallArgsForConfirm([1, 2] as unknown as Record<string, unknown>).text).not.toBe('(ohne Argumente)')
  })

  it('eine lange Liste verdrängt kein anderes Feld (Prüfung F11)', async () => {
    const { formatCallArgsForConfirm, MCP_CONFIRM_MAX_LINES } = await import('./mcp')
    const res = formatCallArgsForConfirm({ tags: Array.from({ length: 36 }, (_, i) => i), workflowId: 'wf-ZAHLUNG', betrag: 99999 })
    expect(res.text).toContain('workflowId: "wf-ZAHLUNG"')
    expect(res.text).toContain('betrag: 99999')
    expect(res.text).toMatch(/tags: … 15 weitere Werte hier nicht gezeigt \(36 insgesamt\)/)
    expect(res.text).toMatch(/^ACHTUNG: Ein Feld ist nur zum Teil gezeigt\./)
    expect(res.text.split('\n').filter(l => !l.startsWith('ACHTUNG') && l && !l.startsWith('Der volle')).length).toBeLessThanOrEqual(MCP_CONFIRM_MAX_LINES)
    // Riesige Liste: bleibt begrenzt, das Feld dahinter bleibt sichtbar.
    const huge = formatCallArgsForConfirm({ ids: Array.from({ length: 50_000 }, (_, i) => i), ziel: 'konto-9' })
    expect(huge.text).toContain('ziel: "konto-9"')
    expect(huge.truncated).toBe(true)
  })

  it('viele lange Werte: die Anzeige bleibt insgesamt begrenzt, jedes Feld bleibt sichtbar', async () => {
    const { formatCallArgsForConfirm, MCP_CONFIRM_TOTAL_CHARS } = await import('./mcp')
    const args = Object.fromEntries(Array.from({ length: 24 }, (_, i) => [`feld${i}`, 'w'.repeat(500)]))
    const res = formatCallArgsForConfirm(args)
    for (let i = 0; i < 24; i++) expect(res.text).toContain(`feld${i}: `)
    expect(res.text.length).toBeLessThan(MCP_CONFIRM_TOTAL_CHARS * 2)
  })

  it('ein in der Mitte gekürzter Feldname wird immer gemeldet (Prüfung F13)', async () => {
    const { formatCallArgsForConfirm } = await import('./mcp')
    const deep = (word: string) => ({ workflow: { parameters_for_the_monthly_billing_batch: { [`${word}_all_invoices_of_the_current_period`]: { execution_options_and_flags: { dry_run: false } } } } })
    const a = formatCallArgsForConfirm(deep('delete'))
    const b = formatCallArgsForConfirm(deep('export'))
    expect(a.truncated).toBe(true)
    expect(a.text).toMatch(/^ACHTUNG: Ein Feldname ist in der Mitte gekürzt/)
    expect(b.truncated).toBe(true)
    // Bis zur Grenze bleibt ein Name ganz und ohne Warnung.
    const ok = formatCallArgsForConfirm({ workflow: { parameters: { billing_batch: { delete_all_invoices: { execution_options: { dry_run: false } } } } } })
    expect(ok.truncated).toBe(false)
    expect(ok.text).toBe('workflow.parameters.billing_batch.delete_all_invoices.execution_options.dry_run: false')
    // Auch ein langer oberster Name.
    expect(formatCallArgsForConfirm({ ['k'.repeat(150)]: 1 }).text).toMatch(/^ACHTUNG: Ein Feldname ist in der Mitte gekürzt/)
  })

  it('nur erlaubte Zeichen erscheinen roh — unsichtbare Zusätze sind immer zu sehen (Prüfung F14)', async () => {
    const { formatCallArgsForConfirm } = await import('./mcp')
    const plain = formatCallArgsForConfirm({ workflowId: 'wf-safe' }).text
    for (const extra of [String.fromCodePoint(0xe0064, 0xe0065), String.fromCodePoint(0x34f), String.fromCodePoint(0xfe00), String.fromCodePoint(0xe0100), String.fromCodePoint(0x301), String.fromCodePoint(0xa0)]) {
      const t = formatCallArgsForConfirm({ workflowId: `wf-safe${extra}` }).text
      expect(t).not.toBe(plain)
      expect(t).toMatch(/^workflowId: "wf-safe(\\u{[0-9a-f]+})+"$/)
    }
    // Ein einzelnes Ersatzzeichen schreibt schon JSON aus — ebenfalls sichtbar.
    expect(formatCallArgsForConfirm({ workflowId: `wf-safe${String.fromCharCode(0xd800)}` }).text).toBe('workflowId: "wf-safe\\ud800"')
    // Füllzeichen im Namen: nicht roh, sondern in Anführungszeichen und ausgeschrieben.
    expect(formatCallArgsForConfirm({ [`workflowId${String.fromCodePoint(0x3164)}`]: 'wf-1' }).text).toBe('"workflowId\\u{3164}": "wf-1"')
    // Deutsche Texte bleiben lesbar.
    expect(formatCallArgsForConfirm({ größe: 'Müller & Söhne – „Maß“ für 5 €' }).text).toBe('größe: "Müller & Söhne – „Maß“ für 5 €"')
    // Ein echter Text „\u{...}“ ist von einem ausgeschriebenen Zeichen unterscheidbar (doppelter Rückstrich).
    expect(formatCallArgsForConfirm({ a: 'x\\u{200b}y' }).text).toBe('a: "x\\\\u{200b}y"')
  })

  it('große Angaben: begrenzter Aufwand, „mindestens“ statt falscher Gesamtzahl (Prüfung F15)', async () => {
    const { formatCallArgsForConfirm } = await import('./mcp')
    const res = formatCallArgsForConfirm({ ids: Array.from({ length: 50_000 }, (_, i) => i), ziel: 'konto-9' })
    expect(res.text).toMatch(/ids: … mindestens [\d.]+ weitere Werte hier nicht gezeigt \(mindestens 2\.000 insgesamt\)/)
    expect(res.text).not.toMatch(/\(2\.000 insgesamt\)/)
    expect(res.text).toContain('ziel: "konto-9"')
    // Sehr viele oberste Felder mit großen Listen: nur die gezeigten werden aufgelöst.
    const wide = Object.fromEntries(Array.from({ length: 3000 }, (_, i) => [`f${i}`, Array.from({ length: 3000 }, () => 0)]))
    const t0 = Date.now()
    const w = formatCallArgsForConfirm(wide)
    expect(Date.now() - t0).toBeLessThan(1500)
    expect(w.text).toMatch(/^ACHTUNG: 2\.976 weitere Felder passen nicht in dieses Fenster: f24, f25, .* und 2\.964 weitere/)
    // Nicht als Text darstellbar (BigInt): gemeldet, der Wert bleibt sichtbar.
    const big = formatCallArgsForConfirm({ x: BigInt(1) } as unknown as Record<string, unknown>)
    expect(big.truncated).toBe(true)
    expect(big.text).toContain('x: 1')
  })

  it('Sonderwerte und Grenzen: null, leere Strukturen, Tiefe ohne Zyklus', async () => {
    const { formatCallArgsForConfirm } = await import('./mcp')
    expect(formatCallArgsForConfirm({ a: null, b: undefined, c: [], d: {}, e: [[]], f: false, g: 0, h: '' }).text.split('\n'))
      .toEqual(['a: null', 'c: []', 'd: {}', 'e[0]: []', 'f: false', 'g: 0', 'h: ""'])
    let deep: unknown = 'unten'
    for (let i = 0; i < 20; i++) deep = { n: deep }
    const res = formatCallArgsForConfirm({ wurzel: deep })
    expect(res.truncated).toBe(true)
    expect(res.text).toMatch(/tiefer verschachtelt, nicht aufgelöst/)
    expect(res.text).toMatch(/ACHTUNG: Die Angaben ließen sich nicht vollständig aufbereiten/)
  })

  it('gezeigt wird, was JSON wirklich sendet (Prüfung F17)', async () => {
    const { formatCallArgsForConfirm } = await import('./mcp')
    const lines = (a: unknown) => formatCallArgsForConfirm(a as Record<string, unknown>).text.split('\n')
    expect(lines({ at: new Date('2026-11-28T10:00:00.000Z') })).toEqual(['at: "2026-11-28T10:00:00.000Z"'])
    expect(lines({ payload: Object.assign(Object.create({ toJSON() { return { deleteAll: true } } }), { dryRun: true }) })).toEqual(['payload.deleteAll: true'])
    expect(lines({ x: new Number(42) })).toEqual(['x: 42'])
    expect(lines({ dryRun: undefined, items: [undefined], amount: NaN, limit: Infinity })).toEqual(['items[0]: null', 'amount: null', 'limit: null'])
    // Bleibt nach dem Weglassen nichts übrig, wird auch nichts gesendet.
    expect(lines({ a: undefined })).toEqual(['(ohne Argumente)'])
  })

  it('24 lange Namen mit langen Werten: Gesamtlänge bleibt begrenzt, mit Warnung (Prüfung F18)', async () => {
    const { formatCallArgsForConfirm, MCP_CONFIRM_TOTAL_CHARS } = await import('./mcp')
    const args = Object.fromEntries(Array.from({ length: 24 }, (_, i) => [`${String(i).padStart(2, '0')}_${'k'.repeat(97)}`, 'w'.repeat(500)]))
    const res = formatCallArgsForConfirm(args)
    const body = res.text.split('\n').filter(l => /^\d{2}_k/.test(l))
    expect(body).toHaveLength(24)
    expect(body.join('\n').length).toBeLessThan(MCP_CONFIRM_TOTAL_CHARS * 1.5)
    expect(res.text).toMatch(/ACHTUNG: 24 Feldnamen sind in der Mitte gekürzt/)
    expect(res.text).toMatch(/ACHTUNG: 24 Werte sind gekürzt/)
  })

  it('Dienst meldet „kann ändern“ oder „zerstört“: nur mit Rückfrage — dem Lese-Hinweis wird nie geglaubt', async () => {
    const { toolMustConfirmEachCall, toolConfirmsEachCall, serverSaysToolChanges } = await import('./mcp')
    expect(toolMustConfirmEachCall('publish_workflow')).toBe(false)
    expect(toolMustConfirmEachCall('publish_workflow', { readOnlyHint: false })).toBe(true)
    expect(toolMustConfirmEachCall('cleanup', { destructiveHint: true })).toBe(true)
    // Fehlt der Hinweis, ist nichts bekannt: der Nutzer wählt.
    expect(toolMustConfirmEachCall('publish_workflow', {})).toBe(false)
    expect(serverSaysToolChanges(undefined)).toBe(false)
    // „Liest nur“ hebt weder die Namensregel noch eine gewählte Rückfrage auf.
    expect(toolMustConfirmEachCall('execute_workflow', { readOnlyHint: true })).toBe(true)
    expect(toolConfirmsEachCall('search', { confirmEachCall: true }, { readOnlyHint: true })).toBe(true)
    expect(toolConfirmsEachCall('search', {}, { readOnlyHint: true })).toBe(false)
    // Freigabe von früher ohne Stufe, der Dienst meldet das Werkzeug inzwischen als ändernd: fragt.
    expect(toolConfirmsEachCall('update_record', {}, { readOnlyHint: false })).toBe(true)
  })

  it('Hinweise des Dienstes: Widerspruch und falsche Typen (Prüfung F22)', async () => {
    const { toolMustConfirmEachCall, serverSaysToolChanges } = await import('./mcp')
    // „Zerstört“ sticht „liest nur“.
    expect(toolMustConfirmEachCall('purge_cache', { readOnlyHint: true, destructiveHint: true })).toBe(true)
    // Nur echte Wahrheitswerte zählen; alles andere ist „unbekannt“ und erzwingt nichts.
    for (const h of [{ readOnlyHint: 'false' }, { readOnlyHint: null }, { readOnlyHint: 0 }, { destructiveHint: 'true' }, { destructiveHint: 1 }]) {
      expect(serverSaysToolChanges(h as never), JSON.stringify(h)).toBe(false)
    }
  })
})
