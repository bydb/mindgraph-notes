import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { EmailStoreApplyResult, EmailStoreLoadResult } from '../../shared/types'
import type { EmailStoreOp } from '../../shared/emailStoreOps'

// Der Fehler, gegen den diese Tests stehen: Wer die ganze Mailliste zurückschreibt, löscht, was er nicht
// kennt (docs/email-store-multi-device-plan.md). Das Fenster meldet deshalb nur Einzeländerungen und
// behält sie, bis sie auf der Platte stehen.

const emailLoad = vi.fn<(vaultPath: string) => Promise<EmailStoreLoadResult | null>>()
const emailApply = vi.fn<(vaultPath: string, ops: EmailStoreOp[]) => Promise<EmailStoreApplyResult>>()
vi.stubGlobal('window', { electronAPI: { emailLoad, emailApply } })

const { useEmailStore } = await import('./emailStore')
const S = () => useEmailStore.getState()

let VAULT = '/vault'
let n = 0
const mail = (id: string) => ({ id, accountId: 'a1', from: { name: '', address: 'x@y.z' }, subject: id, date: '2026-08-30T10:00:00.000Z', bodyText: '', flags: [], analysis: { relevanceScore: 80, needsReply: true } })
const stand = (ids: string[], revision: string): EmailStoreLoadResult => ({ emails: ids.map(mail) as never, lastFetchedAt: {}, revision, retainDays: 30 })
const abgehakt = () => S().emails.filter(e => e.analysis?.replyHandled).map(e => e.id)
const projekte = () => S().emails.map(e => e.userProject ?? null)

beforeEach(() => {
  // Eigener Vault je Test: nicht abgelegte Änderungen überleben absichtlich.
  VAULT = `/vault-${++n}`
  emailLoad.mockReset()
  emailApply.mockReset()
})

describe('Einzeländerungen statt ganzer Liste', () => {
  it('schickt nur die Änderung und lädt bei unverändertem Stand nicht nach', async () => {
    emailLoad.mockResolvedValue(stand(['a', 'b'], 'rev-1'))
    await S().loadEmails(VAULT, true)
    emailApply.mockResolvedValue({ success: true, baseRevision: 'rev-1', revision: 'rev-2' })
    await S().setEmailProject(VAULT, 'a', 'P')
    expect(emailApply).toHaveBeenCalledWith(VAULT, [expect.objectContaining({ type: 'project', id: 'a', folderRel: 'P' })])
    expect(emailLoad).toHaveBeenCalledTimes(1)
    expect(S().storeRevision).toBe('rev-2')
  })

  it('lädt nach, wenn auf der Platte schon ein neuerer Stand lag', async () => {
    emailLoad.mockResolvedValueOnce(stand(['a'], 'rev-1')).mockResolvedValue(stand(['a', 'vom-anderen-geraet'], 'rev-3'))
    await S().loadEmails(VAULT, true)
    emailApply.mockResolvedValue({ success: true, baseRevision: 'rev-2', revision: 'rev-3' })
    await S().setEmailProject(VAULT, 'a', 'P')
    expect(S().emails.map(e => e.id)).toEqual(['a', 'vom-anderen-geraet'])
    expect(S().storeRevision).toBe('rev-3')
  })

  it('eine Ladeantwort von vor dem Ablegen nimmt die Änderung nicht zurück', async () => {
    emailLoad.mockResolvedValueOnce(stand(['a'], 'rev-1'))
    await S().loadEmails(VAULT, true)
    let antworten: (r: EmailStoreLoadResult) => void = () => {}
    emailLoad.mockReturnValueOnce(new Promise(r => { antworten = r }))
    const laden = S().loadEmails(VAULT, true)
    emailApply.mockResolvedValue({ success: true, baseRevision: 'rev-1', revision: 'rev-2' })
    await S().setEmailProject(VAULT, 'a', 'P')
    const danach = stand(['a'], 'rev-2')
    danach.emails[0].userProject = 'P'
    emailLoad.mockResolvedValueOnce(danach)
    antworten(stand(['a'], 'rev-1'))
    await laden
    expect(projekte()).toEqual(['P'])
    expect(emailLoad).toHaveBeenCalledTimes(3)
  })
})

describe('beschädigte Datei', () => {
  beforeEach(async () => {
    emailLoad.mockResolvedValue(stand(['a'], 'rev-1'))
    await S().loadEmails(VAULT, true)
    emailApply.mockResolvedValue({ success: false, damaged: 'kaputt', error: 'kaputt' })
  })

  it('meldet es, zählt weitere Versuche und behält die Änderung', async () => {
    await S().setEmailProject(VAULT, 'a', 'P')
    await S().setEmailProject(VAULT, 'a', 'Q')
    expect(S().storeConflict).toMatchObject({ rejectedWrites: 2, message: 'kaputt' })
    expect(projekte()).toEqual(['Q'])
  })

  it('übersteht Nachladen und Vault-Wechsel und wird nachgeholt, sobald die Datei lesbar ist', async () => {
    await S().setEmailProject(VAULT, 'a', 'P')
    emailLoad.mockResolvedValue({ ...stand([], ''), damaged: 'kaputt' })
    await S().reloadAfterStoreConflict(VAULT)
    expect(S().storeConflict).not.toBeNull()
    S().enterVault('/anderer')
    expect(S().storeConflict).toBeNull()
    await S().loadEmails(VAULT, true)
    expect(S().storeConflict).not.toBeNull()

    emailApply.mockClear()
    emailApply.mockResolvedValue({ success: true, baseRevision: 'rev-7', revision: 'rev-8' })
    emailLoad.mockResolvedValue(stand(['a', 'fremd'], 'rev-7'))
    await S().reloadAfterStoreConflict(VAULT)
    expect(projekte()).toEqual(['P', null])
    expect(S().storeConflict).toBeNull()
    await vi.waitFor(() => expect(S().storeRevision).toBe('rev-8'))
    expect(emailApply).toHaveBeenCalledWith(VAULT, [expect.objectContaining({ type: 'project', folderRel: 'P' })])
  })
})

describe('schnelles Abhaken bündelt das Speichern', () => {
  // Real 25.09.2026: rund 20 schnelle Klicks im „Zu beantworten“-Widget — „heap out of memory“.
  it('lässt höchstens einen Vorgang laufen und schreibt die restlichen Klicks in EINEM Folgevorgang', async () => {
    const ids = ['a', 'b', 'c', 'd', 'e']
    emailLoad.mockResolvedValue(stand(ids, 'rev-0'))
    await S().loadEmails(VAULT, true)
    let freigeben: () => void = () => {}
    let lauf = 0
    emailApply.mockImplementation(async () => {
      const nr = lauf++
      if (nr === 0) await new Promise<void>(r => { freigeben = r })
      return { success: true, baseRevision: `rev-${nr}`, revision: `rev-${nr + 1}` }
    })
    const klicks = ids.map(id => S().markReplyHandled(VAULT, id, true))
    await Promise.resolve()
    expect(emailApply).toHaveBeenCalledTimes(1)
    freigeben()
    expect(await Promise.all(klicks)).toEqual([true, true, true, true, true])
    expect(emailApply.mock.calls.map(c => c[1].length)).toEqual([1, 4])
    expect(emailLoad).toHaveBeenCalledTimes(1)
    expect(abgehakt()).toEqual(ids)
  })

  it('ein zurückgenommener Haken wird nicht mit dem nächsten Vorgang doch noch geschrieben', async () => {
    emailLoad.mockResolvedValue(stand(['a', 'b'], 'rev-1'))
    await S().loadEmails(VAULT, true)
    emailApply.mockRejectedValueOnce(new Error('IPC weg')).mockResolvedValue({ success: true, baseRevision: 'rev-1', revision: 'rev-2' })
    const [eins, zwei] = await Promise.all([S().markReplyHandled(VAULT, 'a', true), S().markReplyHandled(VAULT, 'b', true)])
    expect([eins, zwei, abgehakt()]).toEqual([false, true, ['b']])
    expect(emailApply.mock.calls[1][1].map(op => (op as { id: string }).id)).toEqual(['b'])
  })
})
