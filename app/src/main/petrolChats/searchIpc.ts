// Volltextsuche in früheren Petrol-Gesprächen: `petrol-conv-search`. Nur für die Anzeige beim
// Nutzer — kein Modell sieht die Treffer. Zugriffsprüfung und Ablage kommen aus index.ts.

import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { CHAT_SEARCH_MAX_CHARS, type PetrolConvSearchResult } from '../../shared/petrolChatSearch'
import type { PetrolChatStorage } from './storage'

export interface PetrolSearchDeps {
  isTrustedSender: (event: IpcMainInvokeEvent) => boolean
  /** Genehmigter, kanonischer Vault-Pfad; null = kein Vault; wirft bei nicht genehmigtem Pfad. */
  resolveVault: (vaultPath: unknown) => Promise<string | null>
  storage: () => Pick<PetrolChatStorage, 'search'>
}

export function registerPetrolSearchIpc(deps: PetrolSearchDeps): void {
  ipcMain.handle('petrol-conv-search', async (event, vaultPath: unknown, query: unknown): Promise<PetrolConvSearchResult> => {
    if (!deps.isTrustedSender(event)) return { ok: false, error: 'Nicht autorisierter Aufrufer' }
    let vault: string | null
    try { vault = await deps.resolveVault(vaultPath) } catch { return { ok: false, error: 'Vault nicht autorisiert.' } }
    if (!vault || typeof query !== 'string') return { ok: true, hits: [] }
    return { ok: true, hits: await deps.storage().search(vault, query.slice(0, CHAT_SEARCH_MAX_CHARS)) }
  })
}
