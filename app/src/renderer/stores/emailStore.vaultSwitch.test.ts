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

import { loadEmailStore, saveEmailStore } from '../../main/email/store'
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
  emailLoad: vi.fn(), emailSave: vi.fn(), emailSend: vi.fn(), emailMove: vi.fn(), emailCreateNote: vi.fn(), emailAnalyze: vi.fn(),
  emailDeleteLocal: vi.fn(), emailFetch: vi.fn(), onEmailFetchProgress: vi.fn(), onEmailAnalysisProgress: vi.fn(), readDirectory: vi.fn(async () => []),
  emailDiscardStagedAttachments: vi.fn(async () => ({ success: true }))
}
const load = async (v: string) => { const s = await loadEmailStore(v); return { ...s.data, revision: s.revision } }
const save = async (v: string, d: { emails: unknown[]; lastFetchedAt: Record<string, string> }, r?: string | null) => {
  const res = await saveEmailStore(v, structuredClone(d) as never, r ?? null)
  return res.ok ? { success: true, revision: res.revision, merged: res.merged } : { success: false, conflict: true }
}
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
  api.emailSave.mockImplementation(save)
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
  await S().saveEmails(B)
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
  api.emailSave.mockRejectedValue(new Error('voll'))
  g.open({ success: true, messageId: 'raus' })
  expect((await sending).success).toBe(true)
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
  await S().saveEmails(B)
  expect(api.emailCreateNote).toHaveBeenCalledTimes(1)
  expect(await ids(B)).toEqual(['b1'])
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
  await S().saveEmails(B)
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
    expect(await S().saveEmails(B)).toBe(true)
  }
  expect(api.emailCreateNote).not.toHaveBeenCalled()
})

it('Betreten leert den alten Bestand sofort; ein später Auftrag aus A schreibt nichts Leeres', async () => {
  await seed(A, mail('a1')); await S().loadEmails(A, true)
  S().enterVault(B)
  expect([S().emails, S().emailsVaultPath, S().storeRevision]).toEqual([[], null, null])
  expect(await S().saveEmails(A)).toBe(false)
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
  g.open({ success: true, removed: 1, revision: 'fremd' })
  await removing
  expect([S().emails.map(e => e.id), S().storeRevision]).toEqual([['x'], revision])
})
