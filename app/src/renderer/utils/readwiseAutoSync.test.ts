// Vault-Wechsel während des Readwise-Abgleichs: nichts aus dem alten Vault anzeigen (F20).
import { beforeEach, expect, it, vi } from 'vitest'

const calls = vi.hoisted(() => [] as string[])
vi.mock('../stores/uiStore', () => { const s = { readwise: { enabled: true, autoSync: true, apiKey: 'k', syncFolder: 'R', syncCategories: {} }, setReadwise: () => calls.push('zeit') }; return { useUIStore: { getState: () => s } } })
vi.mock('../stores/notesStore', () => ({
  useNotesStore: { getState: () => ({ setFileTree: () => calls.push('baum'), addNote: () => calls.push('notiz') }) },
  createNoteFromFile: async () => { calls.push('aufbereitet'); return {} }
}))
import { runReadwiseAutoSync } from './readwiseAutoSync'

beforeEach(() => {
  calls.length = 0
  vi.stubGlobal('window', { electronAPI: {
    readwiseSync: async () => { calls.push('sync'); return { success: true, stats: { new: 1, updated: 0 }, syncedFiles: ['R/a.md'] } },
    readDirectory: async () => { calls.push('lesen'); return [] },
    readFilesBatch: async () => ({ 'R/a.md': 'x' })
  } })
})

it('ohne Wechsel läuft alles durch', async () => {
  await runReadwiseAutoSync('/A', () => true)
  expect(calls).toEqual(['sync', 'zeit', 'lesen', 'baum', 'aufbereitet', 'notiz'])
})
it.each([
  ['start', []], ['sync', ['sync']], ['lesen', ['sync', 'zeit', 'lesen']], ['aufbereitet', ['sync', 'zeit', 'lesen', 'baum', 'aufbereitet']]
])('Wechsel bei „%s“: danach keine Änderung mehr', async (at, expected) => {
  await runReadwiseAutoSync('/A', () => at !== 'start' && !calls.includes(at))
  expect(calls).toEqual(expected)
})
