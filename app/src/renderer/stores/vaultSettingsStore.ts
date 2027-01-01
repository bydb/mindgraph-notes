import { create } from 'zustand'
import type { VaultFeatures, VaultSettings } from '../../shared/types'

const DEFAULT_FEATURES: VaultFeatures = {
  readwise: false,
  email: false,
  dailyNote: false,
  edoobox: false,
  remarkable: false
}

interface VaultSettingsState {
  currentVaultPath: string
  features: VaultFeatures
  isLoaded: boolean
  /** Alles, was Main-seitige Teile in der Datei halten (z.B. `vaultRag`) — wird beim Speichern erhalten. */
  extra: Record<string, unknown>

  loadForVault: (vaultPath: string) => Promise<void>
  setFeatureActive: (key: keyof VaultFeatures, active: boolean) => Promise<void>
  isFeatureActive: (key: keyof VaultFeatures) => boolean
}


// Laufende Nummer je Schalter: ordnet einen späten Fehlschlag dem richtigen Klick zu.
const saveSeq = new Map<string, number>()
// Nummer des letzten Ladeauftrags: Eine späte Antwort für A setzte sonst die Schalter von A unter B (01.01.2027).
let loadSeq = 0

export const useVaultSettingsStore = create<VaultSettingsState>()((set, get) => ({
  currentVaultPath: '',
  features: { ...DEFAULT_FEATURES },
  isLoaded: false,
  extra: {},

  loadForVault: async (vaultPath: string) => {
    const seq = ++loadSeq
    // Reset bei Vault-Wechsel
    set({ currentVaultPath: vaultPath, features: { ...DEFAULT_FEATURES }, isLoaded: false, extra: {} })

    try {
      const saved = await window.electronAPI.loadVaultSettings(vaultPath) as (VaultSettings & Record<string, unknown>) | null
      if (seq !== loadSeq) return
      if (saved && saved.features) {
        // Deep merge mit Defaults (Forward-Kompatibilität für neue Features)
        const merged = { ...DEFAULT_FEATURES, ...saved.features }
        const { schemaVersion: _sv, features: _f, ...extra } = saved
        void _sv; void _f
        set({ features: merged, isLoaded: true, extra })
        console.log('[VaultSettings] Loaded for vault:', vaultPath, merged)
      } else {
        // Keine vault-settings.json → Defaults verwenden (alle Features deaktiviert)
        set({ isLoaded: true })
        console.log('[VaultSettings] No vault settings found, using defaults (all disabled)')
      }
    } catch (error) {
      if (seq !== loadSeq) return
      console.error('[VaultSettings] Failed to load:', error)
      set({ isLoaded: true })
    }
  },

  setFeatureActive: async (key: keyof VaultFeatures, active: boolean) => {
    const { currentVaultPath, features } = get()
    if (!currentVaultPath) return

    const updated = { ...features, [key]: active }
    set({ features: updated })
    const seq = (saveSeq.get(key) ?? 0) + 1
    saveSeq.set(key, seq)

    // Nur der umgelegte Schalter geht an den Main; der führt ihn mit dem Stand auf der Platte
    // zusammen und lässt alles andere stehen (übrige Schalter, vaultRag, skillsDisabled, …).
    // Vorher ging die ganze Datei aus dem beim Vault-Wechsel gelesenen Stand mit — ein Schalter
    // löschte damit jüngere Änderungen des Mains, eines zweiten Fensters oder des Syncs.
    const settings = { schemaVersion: 1, features: { [key]: active } }
    const saved = await window.electronAPI.saveVaultSettings(currentVaultPath, settings)
    if (!saved) {
      // Nicht gespeichert (Datei unlesbar, Pfad abgelehnt): Schalter zurück, sonst zeigt die
      // Oberfläche einen Stand, den es auf der Platte nicht gibt. Nur wenn seither niemand
      // denselben Schalter erneut umgelegt hat — ein später Fehlschlag überschreibt keinen
      // neueren Klick.
      if (get().currentVaultPath === currentVaultPath && saveSeq.get(key) === seq) {
        set((state) => ({ features: { ...state.features, [key]: features[key] } }))
      }
      console.error(`[VaultSettings] ${key} konnte nicht gespeichert werden:`, currentVaultPath)
      return
    }
    console.log(`[VaultSettings] ${key} = ${active} for vault:`, currentVaultPath)
  },

  isFeatureActive: (key: keyof VaultFeatures) => {
    return get().features[key]
  }
}))
