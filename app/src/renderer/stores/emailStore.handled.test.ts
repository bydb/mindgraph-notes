// „Erledigt“ an einer Mail: Vaultwechsel währenddessen und fehlgeschlagenes Speichern.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

vi.mock('./uiStore', () => { const s = { email: { accounts: [], relevanceThreshold: 30 } }; return { useUIStore: Object.assign(() => s, { getState: () => s }) } })
vi.mock('./notesStore', () => { const s = { notes: [], vaultPath: '/A' }; return { useNotesStore: Object.assign(() => s, { getState: () => s }) } })
vi.mock('../utils/activeTimeTracker', () => ({ createActiveMeasurement: () => ({ stop: () => 0, activeMs: () => 0 }) }))

import { useEmailStore } from './emailStore'
import type { EmailMessage } from '../../shared/types'

const mails = (): EmailMessage[] => [{ id: 'm1', from: { name: '', address: 'x@y.example' }, to: [], subject: 'S', date: '2026-12-20T09:00:00.000Z', flags: [], analysis: { relevanceScore: 70, needsReply: true } } as unknown as EmailMessage]
const handled = () => useEmailStore.getState().emails[0].analysis?.replyHandled
const emailApply = vi.fn()

beforeEach(() => {
  emailApply.mockReset()
  vi.stubGlobal('window', { electronAPI: { emailApply } })
  useEmailStore.setState({ emails: mails(), emailsVaultPath: '/A', storeRevision: 'A1' as never, storeConflict: null })
})
afterEach(() => vi.unstubAllGlobals())

it('eine Aktion aus dem alten Vault lässt die gleiche Mail im neuen in Ruhe', async () => {
  useEmailStore.setState({ emailsVaultPath: '/B' })
  expect(await useEmailStore.getState().markReplyHandled('/A', 'm1', true)).toBe(false)
  expect(handled()).toBeUndefined()
  expect(emailApply).not.toHaveBeenCalled()
})
it('ein spätes Speicherergebnis ändert den neuen Vault nicht', async () => {
  emailApply.mockImplementation(async () => {
    useEmailStore.setState({ emails: mails(), emailsVaultPath: '/B', storeRevision: 'B1' as never })
    return { success: true, baseRevision: 'fremd', revision: 'A2' }
  })
  expect(await useEmailStore.getState().markReplyHandled('/A', 'm1', true)).toBe(true)
  expect([useEmailStore.getState().storeRevision, handled()]).toEqual(['B1', undefined])
})
it('nicht gespeichert: der Haken geht zurück, gespeichert bleibt er', async () => {
  emailApply.mockResolvedValueOnce({ success: false, error: 'voll' }).mockResolvedValueOnce({ success: true, baseRevision: 'A1', revision: 'A2' })
  expect(await useEmailStore.getState().markReplyHandled('/A', 'm1', true)).toBe(false)
  expect(handled()).toBeUndefined()
  expect(await useEmailStore.getState().markReplyHandled('/A', 'm1', true)).toBe(true)
  expect(handled()).toBe(true)
})
