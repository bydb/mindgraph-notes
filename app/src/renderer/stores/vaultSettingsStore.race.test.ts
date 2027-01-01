// Schneller Vault-Wechsel: eine späte Antwort für A darf die Schalter von B nicht setzen (F19).
import { afterEach, expect, it, vi } from 'vitest'
import { useVaultSettingsStore } from './vaultSettingsStore'

afterEach(() => vi.unstubAllGlobals())

it.each(['Antwort', 'Fehler'])('A → B → späte %s für A', async (kind) => {
  let ok!: (v: unknown) => void, fail!: (e: Error) => void
  const late = new Promise((a, b) => { ok = a; fail = b })
  vi.stubGlobal('window', { electronAPI: { loadVaultSettings: (v: string) => v === '/A' ? late : Promise.resolve({ features: { dailyNote: true } }) } })
  const S = () => useVaultSettingsStore.getState()
  const a = S().loadForVault('/A')
  await S().loadForVault('/B')
  if (kind === 'Antwort') ok({ features: { email: true, readwise: true } })
  else fail(new Error('weg'))
  await a
  expect([S().currentVaultPath, S().isLoaded, S().features.email, S().features.readwise, S().features.dailyNote]).toEqual(['/B', true, false, false, true])
})
