// Vault-Wechsel, während im Mailbereich noch etwas läuft. Geprüft wird der Inhalt der DATEIEN beider
// Vaults über die echte Ablage: Eine gemerkte Liste ersetzte früher die Mails des anderen Vaults (01.01.2027).
import * as fs from 'fs/promises'
import * as os from 'os'
import * as path from 'path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const ui = vi.hoisted(() => ({
  email: {
    enabled: true, autoAnalyze: false, relevanceThreshold: 30, inboxFolderName: 'Mails', activeFolders: {}, maxEmailsPerFetch: 5, analysisModel: 'qwen3.5:4b',
    accounts: [{ id: 'acc', name: 'A', host: 'imap', port: 993, user: 'u@x.example', tls: true, smtpHost: 'smtp', smtpPort: 587, smtpTls: true }]
  },
  ollama: { backend: 'ollama', selectedModel: 'qwen3.5:4b', moduleModelOverrides: {} }
}))
const setFileTree = vi.hoisted(() => vi.fn())
vi.mock('./uiStore', () => ({ useUIStore: Object.assign(() => ui, { getState: () => ui }) }))
vi.mock('./notesStore', () => { const s = { notes: [], vaultPath: null, setFileTree }; return { useNotesStore: Object.assign(() => s, { getState: () => s }) } })
vi.mock('../utils/activeTimeTracker', () => ({ createActiveMeasurement: () => ({ begin() {}, end: () => 0, cancel() {} }) }))

import { applyOpsToStore, deleteFromStore, emailStorePath, loadEmailStore, mergeIncomingEmailStore, saveEmailStore, serializeEmailStore } from '../../main/email/store'
import { dedupeEmailsById, mergeEmailRecord } from '../../shared/emailMerge'
import type { EmailStoreOp } from '../../shared/emailStoreOps'
import { loadDrafts } from '../utils/emailDrafts'
import type { ComposeEmail, EmailMessage } from '../../shared/types'
import { useEmailStore } from './emailStore'

const S = () => useEmailStore.getState()
const mail = (id: string, over: Record<string, unknown> = {}): EmailMessage => ({
  id, uid: 5, accountId: 'acc', folder: 'INBOX', from: { name: id, address: `${id}@x.example` }, to: [], subject: id,
  date: '2026-12-30T10:00:00.000Z', snippet: '', bodyText: '', flags: [], fetchedAt: '2026-12-30T10:00:00.000Z', ...over
} as unknown as EmailMessage)
const relevant = { analysis: { relevanceScore: 90, needsReply: true } }
const gate = <T>() => { let open!: (v: T) => void; const wait = new Promise<T>(r => { open = r }); return { wait, open } }

let A = '', B = ''
const api = {
  emailLoad: vi.fn(), emailApply: vi.fn(), emailSetFlags: vi.fn(), emailSend: vi.fn(), emailMove: vi.fn(), emailCreateNote: vi.fn(), emailAnalyze: vi.fn(),
  emailDeleteLocal: vi.fn(), emailFetch: vi.fn(), onEmailFetchProgress: vi.fn(), onEmailAnalysisProgress: vi.fn(), readDirectory: vi.fn(async () => []),
  emailDiscardStagedAttachments: vi.fn(async () => ({ success: true }))
}
const load = async (v: string) => { const s = await loadEmailStore(v); return { ...s.data, emails: dedupeEmailsById(s.data.emails as Array<{ id: string }>), revision: s.revision, ...(s.readable ? {} : { damaged: s.reason }) } }
const save = async (v: string, d: { emails: unknown[]; lastFetchedAt: Record<string, string> }, r?: string | null) => {
  const res = await saveEmailStore(v, structuredClone(d) as never, r ?? null)
  return res.ok ? { success: true, revision: res.revision, merged: res.merged } : { success: false, conflict: true }
}
const apply = (v: string, ops: EmailStoreOp[]) => applyOpsToStore(v, structuredClone(ops))
const seed = (v: string, ...emails: EmailMessage[]) => save(v, { emails, lastFetchedAt: { acc: v } })
const onDisk = async (v: string) => (await load(v)).emails as unknown as EmailMessage[]
const ids = async (v: string) => (await onDisk(v)).map(e => e.id).sort()
const draft = (id: string): ComposeEmail => ({ to: [{ name: '', address: 'k@x.example' }], subject: id, body: 'Text', accountId: 'acc', draftId: id } as unknown as ComposeEmail)

beforeEach(async () => {
  A = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-a-'))
  B = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-b-'))
  const map = new Map<string, string>()
  vi.stubGlobal('window', { electronAPI: api, localStorage: { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v) }, removeItem: (k: string) => { map.delete(k) } } })
  vi.resetAllMocks()
  api.emailLoad.mockImplementation(load)
  api.emailApply.mockImplementation(apply)
  api.emailDeleteLocal.mockImplementation(deleteFromStore)
  api.readDirectory.mockResolvedValue([])
})
afterEach(async () => {
  vi.unstubAllGlobals()
  await Promise.all([A, B].map(v => fs.rm(v, { recursive: true, force: true })))
})

it('Versand über den Wechsel hinweg: Kopie in A, Mails und neuer Entwurf in B bleiben', async () => {
  await seed(A, mail('a1')); await seed(B, mail('b1'), mail('b2'))
  await S().loadEmails(A, true)
  S().setComposeState(draft('dA'))
  const g = gate<unknown>(); api.emailSend.mockReturnValue(g.wait)
  const sending = S().sendEmail(A)
  await S().loadEmails(B, true)
  S().setComposeState(draft('dB'))
  g.open({ success: true, messageId: 'raus' })
  expect((await sending).success).toBe(true)
  expect(S().composeState?.draftId).toBe('dB')
  expect([await ids(A), await ids(B)]).toEqual([['a1', 'raus'], ['b1', 'b2']])
  expect(loadDrafts(window.localStorage, A)).toEqual([])
  await vi.waitFor(() => expect(loadDrafts(window.localStorage, B).map(d => d.id)).toEqual(['dB']))
})

it('Versand im selben Vault: inzwischen abgerufene Mail bleibt, Versandkopie steht einmal da', async () => {
  await seed(A, mail('a1'))
  await S().loadEmails(A, true)
  S().setComposeState(draft('dA'))
  const g = gate<unknown>(); api.emailSend.mockReturnValue(g.wait)
  const sending = S().sendEmail(A)
  await save(A, { emails: [mail('neu'), mail('<raus>', { folder: 'Gesendet' })], lastFetchedAt: {} })
  await S().loadEmails(A, true)
  g.open({ success: true, messageId: 'raus' })
  await sending
  expect(await ids(A)).toEqual(['<raus>', 'a1', 'neu'])
  expect(S().composeState).toBeNull()
})

it('gesendet, aber die Kopie ließ sich nicht ablegen: gilt trotzdem als gesendet', async () => {
  await seed(A, mail('a1')); await seed(B, mail('b1'))
  await S().loadEmails(A, true)
  S().setComposeState(draft('dA'))
  const g = gate<unknown>(); api.emailSend.mockReturnValue(g.wait)
  const sending = S().sendEmail(A)
  await S().loadEmails(B, true)
  api.emailApply.mockRejectedValue(new Error('voll'))
  g.open({ success: true, messageId: 'raus' })
  expect((await sending).success).toBe(true)
  expect(S().lastSendResult?.localCopyPending).toBe('raus')
  api.emailApply.mockImplementation(apply)
  await S().loadEmails(A, true)
  await vi.waitFor(async () => expect(await ids(A)).toEqual(['a1', 'raus']))
})

it('der verzögerte Notizauftrag aus A fasst Mails aus B nicht an', async () => {
  await seed(A, mail('a1', relevant)); await seed(B, mail('b1', relevant))
  await S().loadEmails(A, true); await S().loadEmails(B, true)
  expect(await S().createNotesForRelevantEmails(A)).toBe(0)
  expect(api.emailCreateNote).not.toHaveBeenCalled()
})

it('Wechsel zwischen zwei Notizen: Schluss nach der ersten, B unverändert', async () => {
  await seed(A, mail('a1', relevant), mail('a2', relevant)); await seed(B, mail('b1'))
  await S().loadEmails(A, true)
  const g = gate<unknown>(); api.emailCreateNote.mockReturnValue(g.wait)
  const notes = S().createNotesForRelevantEmails(A)
  await S().loadEmails(B, true)
  g.open({ success: true, path: 'Mails/a1.md' })
  await notes
  expect(api.emailCreateNote).toHaveBeenCalledTimes(1)
  expect(await ids(B)).toEqual(['b1'])
  expect((await onDisk(A)).map(e => !!e.noteCreated)).toEqual([true, false])
  expect(setFileTree).not.toHaveBeenCalled()
})

it('Notizen im selben Vault verdrängen keine nachgeladene Mail', async () => {
  await seed(A, mail('a1', relevant))
  await S().loadEmails(A, true)
  const g = gate<unknown>(); api.emailCreateNote.mockReturnValue(g.wait)
  const notes = S().createNotesForRelevantEmails(A)
  await save(A, { emails: [mail('neu')], lastFetchedAt: {} })
  await S().loadEmails(A, true)
  g.open({ success: true, path: 'Mails/a1.md' })
  await notes
  expect(await ids(A)).toEqual(['a1', 'neu'])
  expect((await onDisk(A)).find(e => e.id === 'a1')?.noteCreated).toBe(true)
})

it('Verschieben und Workflow-Marke landen nach dem Wechsel im Ursprungsvault', async () => {
  await seed(A, mail('a1', relevant)); await seed(B, mail('a1', relevant), mail('b1'))
  await S().loadEmails(A, true)
  const g = gate<unknown>(); api.emailMove.mockReturnValue(g.wait)
  const moving = S().moveEmail(A, 'a1', 'Archiv')
  await S().loadEmails(B, true)
  g.open({ success: true, newUid: 9 })
  await moving
  await S().markWorkflowRun(A, 'a1', 'wf', 'lauf')
  const [inA, inB] = [(await onDisk(A))[0], (await onDisk(B)).find(e => e.id === 'a1')]
  expect([inA.folder, inA.uid, inA.analysis?.workflowRuns]).toEqual(['Archiv', 9, { wf: 'lauf' }])
  expect([inB?.folder, inB?.analysis?.workflowRuns]).toEqual(['INBOX', undefined])
  expect(await ids(B)).toEqual(['a1', 'b1'])
})

it('ein spätes Ladeergebnis verdrängt den neueren Vault nicht, auch nicht bei A → B → A', async () => {
  await seed(A, mail('alt')); await seed(B, mail('b1'))
  const old = await load(A)
  const g = gate<unknown>(); api.emailLoad.mockReturnValueOnce(g.wait)
  const late = S().loadEmails(A, true)
  await S().loadEmails(B, true)
  await seed(A, mail('neu'))
  await S().loadEmails(A, true)
  g.open(old)
  await late
  expect(S().emails.map(e => e.id).sort()).toEqual(['alt', 'neu'])
  await S().loadEmails(B, true)
  expect([S().emailsVaultPath, S().emails.map(e => e.id)]).toEqual([B, ['b1']])
})

it('Analyse und Abruf aus A holen A nach dem Wechsel nicht zurück', async () => {
  await seed(A, mail('a1', relevant)); await seed(B, mail('b1'))
  for (const [call, run] of [[api.emailAnalyze, () => S().analyzeEmails(A)], [api.emailFetch, () => S().fetchEmails(A)]] as const) {
    await S().loadEmails(A, true)
    const g = gate<unknown>(); call.mockReturnValue(g.wait)
    const running = run()
    await vi.waitFor(() => expect(call).toHaveBeenCalled())
    await S().loadEmails(B, true)
    g.open({ success: true, newCount: 1, analyzed: 1, failed: 0 })
    await running
    expect(S().emailsVaultPath).toBe(B)
    expect(await ids(B)).toEqual(['b1'])
  }
  expect(api.emailCreateNote).not.toHaveBeenCalled()
})

it('Betreten leert den alten Bestand sofort; die Datei von A bleibt', async () => {
  await seed(A, mail('a1')); await S().loadEmails(A, true)
  S().enterVault(B)
  expect([S().emails, S().emailsVaultPath, S().storeRevision]).toEqual([[], null, null])
  expect(await ids(A)).toEqual(['a1'])
})

it('ein beim Wechsel noch wartender Speichervorgang geht nicht verloren', async () => {
  await seed(A, mail('a1', relevant), mail('a2', relevant)); await S().loadEmails(A, true)
  const first = S().markReplyHandled(A, 'a1', true)
  const second = S().markReplyHandled(A, 'a2', true)
  S().enterVault(B)
  await Promise.all([first, second])
  await vi.waitFor(async () => expect((await onDisk(A)).map(e => e.analysis?.replyHandled)).toEqual([true, true]))
})

it('lokales Entfernen in A ändert Liste und Revision von B nicht', async () => {
  await seed(A, mail('x')); await seed(B, mail('x')); await S().loadEmails(A, true)
  const g = gate<unknown>(); api.emailDeleteLocal.mockReturnValue(g.wait)
  const removing = S().removeLocalEmails(A, ['x'])
  await S().loadEmails(B, true)
  const revision = S().storeRevision
  g.open({ success: true, removed: 1 })
  await removing
  expect([S().emails.map(e => e.id), S().storeRevision]).toEqual([['x'], revision])
})

// Ab hier: Befunde F11–F18 der zweiten Prüfrunde, jeweils am Dateiinhalt geprüft.
const foreign = (v: string, ...emails: EmailMessage[]) => save(v, { emails, lastFetchedAt: {} })

it('F11: Wechsel während des Nachladens wirft keine gerade dazugekommene Mail hinaus', async () => {
  await seed(A, mail('x', relevant), mail('y')); await seed(B, mail('b1'))
  await S().loadEmails(A, true)
  await foreign(A, mail('neu'))
  const g = gate<void>(); api.emailLoad.mockImplementationOnce(async v => { await g.wait; return load(v) })
  const first = S().markReplyHandled(A, 'x', true)
  await vi.waitFor(() => expect(api.emailLoad).toHaveBeenCalledTimes(2))
  S().setComposeState(draft('dA'))
  api.emailSend.mockResolvedValue({ success: true, messageId: 'raus' })
  const sending = S().sendEmail(A)
  await S().loadEmails(B, true)
  g.open(); await Promise.all([first, sending])
  expect([await ids(A), await ids(B)]).toEqual([['neu', 'raus', 'x', 'y'], ['b1']])
  expect(S().emails.map(e => e.id)).toEqual(['b1'])
})

it('F12: Versand während eines laufenden Ablegens — Kopie in Datei und Liste', async () => {
  await seed(A, mail('x', relevant)); await S().loadEmails(A, true)
  await foreign(A, mail('neu'))
  const g = gate<void>(); api.emailApply.mockImplementationOnce(async (v, ops) => { await g.wait; return apply(v, ops) })
  const first = S().markReplyHandled(A, 'x', true)
  S().setComposeState(draft('dA'))
  api.emailSend.mockResolvedValue({ success: true, messageId: 'raus' })
  const sending = S().sendEmail(A)
  await vi.waitFor(() => expect(S().emails.map(e => e.id)).toContain('raus'))
  g.open(); await Promise.all([first, sending])
  expect(await ids(A)).toEqual(['neu', 'raus', 'x'])
  expect(S().emails.map(e => e.id).sort()).toEqual(['neu', 'raus', 'x'])
})

it('F13: lokales Entfernen verliert keine ungesehene Mail, auch bei null Treffern', async () => {
  await seed(A, mail('x'), mail('y', relevant)); await S().loadEmails(A, true)
  await foreign(A, mail('neu'))
  await S().removeLocalEmails(A, ['x'])
  await S().markReplyHandled(A, 'y', true)
  expect(await ids(A)).toEqual(['neu', 'y'])
  await foreign(A, mail('neu2'))
  await S().removeLocalEmails(A, ['gibt-es-nicht'])
  await S().markReplyHandled(A, 'y', false)
  expect(await ids(A)).toEqual(['neu', 'neu2', 'y'])
  expect(S().emails.map(e => e.id).sort()).toEqual(['neu', 'neu2', 'y'])
})

it('F14: eine Einzeländerung lässt die Abruf-Merker aller Geräte stehen', async () => {
  const cursors = { ich: { acc: '2027-01-01T00:00:00.000Z' }, fremd: { acc: '2027-02-01T00:00:00.000Z' } }
  await saveEmailStore(A, { emails: [mail('x', relevant)] as never, lastFetchedAt: {}, lastFetchedAtByDevice: cursors }, null)
  await S().loadEmails(A, true)
  await S().markReplyHandled(A, 'x', true)
  expect((await loadEmailStore(A)).data.lastFetchedAtByDevice).toEqual(cursors)
})

it('F15: eine alte Ladeantwort füllt das erneut betretene A nicht und plant nichts', async () => {
  await seed(A, mail('a1', relevant))
  const old = await load(A)
  const g = gate<unknown>(); api.emailLoad.mockReturnValueOnce(g.wait)
  const late = S().loadEmails(A)
  S().enterVault(B); S().enterVault(A)
  g.open(old); await late
  expect([S().emails, S().emailsVaultPath]).toEqual([[], null])
  await new Promise(r => setTimeout(r, 600))
  expect(api.emailCreateNote).not.toHaveBeenCalled()
})

it('F16: Verschieben bei A → B → A, Erfolg vor dem Nachladen von A', async () => {
  await seed(A, mail('x')); await S().loadEmails(A, true)
  const g = gate<unknown>(); api.emailMove.mockReturnValue(g.wait)
  const moving = S().moveEmail(A, 'x', 'Archiv')
  S().enterVault(B); S().enterVault(A)
  g.open({ success: true, newUid: 42 }); await moving
  const [x] = await onDisk(A)
  expect([x.folder, x.uid]).toEqual(['Archiv', 42])
})

it('F16: „Gelesen“ bei A → B → A, Erfolg nach dem Nachladen; Fehlschlag nimmt nur dieses Zeichen zurück', async () => {
  await seed(A, mail('x', { flags: ['\\Flagged'] })); await S().loadEmails(A, true)
  const g = gate<unknown>(); api.emailSetFlags.mockReturnValueOnce(g.wait)
  const marking = S().setSeen(A, 'x', true)
  await S().loadEmails(B, true); await S().loadEmails(A, true)
  expect(S().emails[0].flags).toEqual(['\\Flagged', '\\Seen'])
  g.open({ success: true }); await marking
  expect((await onDisk(A))[0].flags).toEqual(['\\Flagged', '\\Seen'])

  const h = gate<unknown>(); api.emailSetFlags.mockReturnValueOnce(h.wait)
  const failing = S().setSeen(A, 'x', false)
  useEmailStore.setState({ emails: S().emails.map(e => ({ ...e, flags: [...e.flags, '\\Answered'] })) })
  h.open({ success: false, error: 'weg' })
  expect((await failing).success).toBe(false)
  expect([...S().emails[0].flags].sort()).toEqual(['\\Answered', '\\Flagged', '\\Seen'])
  expect((await onDisk(A))[0].flags).toContain('\\Seen')
})

it('F17: der Abruf bekommt keinen Merker vom Fenster', async () => {
  await seed(A, mail('a1')); await seed(B, mail('b1'))
  S().enterVault(A)
  api.emailFetch.mockResolvedValue({ success: true, newCount: 0, totalCount: 1 })
  await S().fetchEmails(A)
  expect(api.emailFetch.mock.calls[0].slice(2)).toEqual([5, 'incremental'])
})

it('F18: beschädigte Datei — Versandkopie übersteht den Wechsel und wird nach der Rettung abgelegt', async () => {
  await seed(A, mail('a1')); await seed(B, mail('b1'))
  await S().loadEmails(A, true)
  const file = path.join(A, '.mindgraph', 'email-store.json')
  const good = await fs.readFile(file, 'utf8')
  await fs.writeFile(file, '{')
  S().setComposeState(draft('dA'))
  api.emailSend.mockResolvedValue({ success: true, messageId: 'raus' })
  expect((await S().sendEmail(A)).success).toBe(true)
  expect(S().lastSendResult?.localCopyPending).toBe('raus')
  await S().loadEmails(B, true)
  expect(S().storeConflict).toBeNull()
  await S().loadEmails(A, true)
  expect(S().storeConflict).not.toBeNull()
  expect(await fs.readFile(file, 'utf8')).toBe('{')
  await fs.writeFile(file, good)
  await S().reloadAfterStoreConflict(A)
  await vi.waitFor(async () => expect(await ids(A)).toEqual(['a1', 'raus']))
  expect(api.emailSend).toHaveBeenCalledTimes(1)
  await vi.waitFor(() => expect(S().lastSendResult?.localCopyPending).toBeUndefined())
})

// Befunde F22–F30 der dritten Prüfrunde.
const pause = (ms: number) => new Promise(r => setTimeout(r, ms))
const fromSync = (v: string, d: Record<string, unknown>) => mergeIncomingEmailStore(v, serializeEmailStore({ storeVersion: 2, emails: [], lastFetchedAt: {}, ...d } as never))
const failOnce = () => api.emailApply.mockResolvedValueOnce({ success: false, error: 'voll' })
const send = (v: string, id: string) => {
  S().setComposeState(draft(`d-${id}`))
  api.emailSend.mockResolvedValueOnce({ success: true, messageId: id })
  return S().sendEmail(v)
}
const places = () => api.emailSetFlags.mock.calls.map(c => `${c[0].folder}/${c[0].uid}`)

it.each([['remote'], [undefined]])('F22: Nachholen lässt die jüngere Projektwahl des anderen Geräts stehen (%s)', async remote => {
  await seed(A, mail('x')); await S().loadEmails(A, true)
  failOnce(); await S().setEmailProject(A, 'x', 'alt'); await pause(5)
  await fromSync(A, { emails: [mail('x', { userProject: remote, userProjectChangedAt: new Date().toISOString() })] })
  await S().loadEmails(A, true); await pause(50)
  expect([(await onDisk(A))[0].userProject, S().emails[0].userProject]).toEqual([remote, remote])
})

it('F22: ein neuer Klick gewinnt auch gegen eine Marke mit vorgehender Uhr', async () => {
  const ahead = new Date(Date.now() + 60_000).toISOString()
  await seed(A, mail('x', { userProject: 'remote', userProjectChangedAt: ahead })); await S().loadEmails(A, true)
  await S().setEmailProject(A, 'x', 'hier')
  expect((await onDisk(A))[0].userProject).toBe('hier')
})

it('F23: eine inzwischen gelöschte Versandkopie kehrt beim Nachholen nicht zurück', async () => {
  await seed(A, mail('x')); await S().loadEmails(A, true)
  failOnce(); await send(A, 'raus'); await pause(5)
  await fromSync(A, { deleted: { raus: new Date().toISOString() } })
  await S().loadEmails(A, true); await pause(50)
  expect([await ids(A), S().emails.map(e => e.id)]).toEqual([['x'], ['x']])
})

it.each(['Bestätigung zuerst', 'Ladeantwort zuerst'])('F24: entfernte Mail bleibt auch in der Anzeige weg (%s)', async order => {
  await seed(A, mail('x')); await S().loadEmails(A, true)
  const ack = gate<void>(), l = gate<void>()
  api.emailApply.mockImplementationOnce(async (v, ops) => { const r = await apply(v, ops); await ack.wait; return r })
  const sending = send(A, 'raus')
  await vi.waitFor(async () => expect(await ids(A)).toContain('raus'))
  api.emailLoad.mockImplementationOnce(async v => { const d = await load(v); await l.wait; return d })
  const removing = S().removeLocalEmails(A, ['raus'])
  await pause(20)
  for (const g of order === 'Bestätigung zuerst' ? [ack, l] : [l, ack]) { g.open(); await pause(20) }
  await Promise.all([sending, removing])
  expect([await ids(A), S().emails.map(e => e.id)]).toEqual([['x'], ['x']])
})

it('F25: eine alte Dublette in der Datei schluckt den Haken nicht', async () => {
  await fs.mkdir(path.join(A, '.mindgraph'), { recursive: true })
  await fs.writeFile(emailStorePath(A), JSON.stringify({ storeVersion: 2, lastFetchedAt: {}, emails: [mail('x', { uid: 1, fetchedAt: '2026-01-01T00:00:00.000Z' }), mail('x', { uid: 88, ...relevant })] }))
  await S().loadEmails(A, true)
  expect(await S().markReplyHandled(A, 'x', true)).toBe(true)
  const raw = (await loadEmailStore(A)).data.emails as unknown as EmailMessage[]
  expect(raw.map(e => [e.uid, e.analysis?.replyHandled])).toEqual([[88, true]])
})

it('F26: ein Abruf aus A startet weder Analyse noch Laden in einem anderen Besuch', async () => {
  await seed(A, mail('x')); await seed(B, mail('b1')); await S().loadEmails(A, true)
  ui.email.autoAnalyze = true
  try {
    const l = gate<void>()
    api.emailFetch.mockImplementationOnce(async () => { api.emailLoad.mockImplementationOnce(async v => { await l.wait; return load(v) }); return { success: true, newCount: 1 } })
    const first = S().fetchEmails(A)
    await pause(10); S().enterVault(B); l.open(); await first
    S().enterVault(A)
    const f = gate<unknown>(); api.emailFetch.mockReturnValueOnce(f.wait)
    const second = S().fetchEmails(A)
    S().enterVault(B); S().enterVault(A)
    f.open({ success: true, newCount: 1 }); await second
    await pause(600)
    expect(api.emailAnalyze).not.toHaveBeenCalled()
    expect(S().emails).toEqual([])
  } finally { ui.email.autoAnalyze = false }
})

it('F27: ein wartender Klick geht an den neuen Ort der Mail', async () => {
  await seed(A, mail('x', { uid: 1 })); await S().loadEmails(A, true)
  const g = gate<unknown>(); api.emailSetFlags.mockReturnValueOnce(g.wait).mockResolvedValue({ success: true })
  api.emailMove.mockResolvedValue({ success: true, newUid: 42 })
  const all = [S().setSeen(A, 'x', true), S().moveEmail(A, 'x', 'Archiv'), S().setSeen(A, 'x', false)]
  g.open({ success: true }); await Promise.all(all)
  expect(places()).toEqual(['INBOX/1', 'Archiv/42'])
  const [x] = await onDisk(A)
  expect([x.folder, x.uid, x.flags]).toEqual(['Archiv', 42, []])
})

it.each([[true, true, []], [true, false, ['\\Seen']], [false, true, []], [false, false, []]])('F27: gelesen (%s), dann ungelesen (%s)', async (first, second, flags) => {
  await seed(A, mail('x')); await S().loadEmails(A, true)
  api.emailSetFlags.mockResolvedValueOnce({ success: first }).mockResolvedValueOnce({ success: second })
  await Promise.all([S().setSeen(A, 'x', true), S().setSeen(A, 'x', false)])
  expect([(await onDisk(A))[0].flags, S().emails[0].flags]).toEqual([flags, flags])
})

it('F28: Nachholen in A löscht den Hinweis für B nicht', async () => {
  await seed(A, mail('a1')); await seed(B, mail('b1'))
  await S().loadEmails(A, true); failOnce(); await send(A, 'ka')
  await S().loadEmails(B, true); failOnce(); await send(B, 'kb')
  await S().loadEmails(A, true)
  await vi.waitFor(async () => expect(await ids(A)).toContain('ka'))
  expect(S().lastSendResult?.localCopyPending).toBe('kb')
  await S().loadEmails(B, true)
  await vi.waitFor(() => expect(S().lastSendResult?.localCopyPending).toBeUndefined())
  expect(await ids(B)).toEqual(['b1', 'kb'])
})

it('F30: ohne neue Nummer wird nie die alte im Zielordner verwendet', async () => {
  await seed(A, mail('x', { uid: 1 })); await S().loadEmails(A, true)
  api.emailMove.mockResolvedValue({ success: true })
  await S().moveEmail(A, 'x', 'Archiv')
  expect((await S().setSeen(A, 'x', true)).success).toBe(false)
  expect(api.emailMove.mock.calls[0][0].messageId).toBe('x')
  expect(api.emailSetFlags).not.toHaveBeenCalled()
  expect((await onDisk(A))[0]).toMatchObject({ folder: 'Archiv', uid: 0, uidPending: true, flags: [] })
  expect(S().emails[0].flags).toEqual([])
})

// Befunde der vierten Prüfrunde.
it.each([['A', 'Z'], ['Z', 'A'], [null, 'A']])('F34: gleicher Zeitstempel entscheidet wie der Sync (%s gegen %s)', async (here, remote) => {
  const t = '2030-01-01T00:00:00.000Z', same = '2030-01-01T00:00:00.001Z'
  await seed(A, mail('x', { userProject: '0', userProjectChangedAt: t })); await S().loadEmails(A, true)
  failOnce(); await S().setEmailProject(A, 'x', here)
  const other = mail('x', { userProject: remote, userProjectChangedAt: same })
  const expected = mergeEmailRecord(mail('x', { userProject: here, userProjectChangedAt: same }) as never, other as never).userProject
  await fromSync(A, { emails: [other] })
  await S().loadEmails(A, true); await pause(50)
  expect([(await onDisk(A))[0].userProject, S().emails[0].userProject]).toEqual([expected, expected])
})

it('F34: gleich datiertes Zurücknehmen verliert gegen „erledigt“', async () => {
  const at = '2030-01-01T00:00:00.000Z'
  await seed(A, mail('x', { analysis: { relevanceScore: 90, needsReply: true, replyHandled: true, replyHandledChangedAt: at } }))
  await apply(A, [{ type: 'replyHandled', id: 'x', handled: false, changedAt: at }])
  expect((await onDisk(A))[0].analysis?.replyHandled).toBe(true)
})

it('F35: während des Versands gelöschte Kopie bleibt in Datei und Anzeige weg', async () => {
  await seed(A, mail('x')); await S().loadEmails(A, true)
  S().setComposeState(draft('dA'))
  const g = gate<unknown>(); api.emailSend.mockReturnValueOnce(g.wait)
  const sending = S().sendEmail(A)
  await pause(5)
  await fromSync(A, { emails: [mail('raus')] }); await S().loadEmails(A, true)
  await S().removeLocalEmails(A, ['raus'])
  g.open({ success: true, messageId: 'raus' })
  expect((await sending).success).toBe(true)
  expect([await ids(A), S().emails.map(e => e.id)]).toEqual([['x'], ['x']])
})

it('F40: späte Löschantwort füllt das nur betretene A nicht', async () => {
  await seed(A, mail('x'), mail('y')); await S().loadEmails(A, true)
  const g = gate<void>()
  api.emailDeleteLocal.mockImplementationOnce(async (v, list) => { const r = await deleteFromStore(v, list); await g.wait; return r })
  const removing = S().removeLocalEmails(A, ['x'])
  S().enterVault(B); S().enterVault(A)
  g.open(); await removing
  expect([await ids(A), S().emails]).toEqual([['y'], []])
})

it('F40: Analyse startet nach sofortigem Wechsel nicht mehr', async () => {
  await seed(A, mail('x')); await S().loadEmails(A, true)
  const running = S().analyzeEmails(A)
  S().enterVault(B); await running
  expect(api.emailAnalyze).not.toHaveBeenCalled()
  expect(S().isAnalyzing).toBe(false)
})
