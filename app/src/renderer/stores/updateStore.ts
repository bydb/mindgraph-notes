import { create } from 'zustand'
import { INITIAL_UPDATE_STATE, bannerKey, canCheck, type UpdateState } from '../../shared/updateFlow'

// Update auf Befehl: Spiegel des Zustands aus dem Main (main/update/state.ts).
// Hier liegt nur, was allein das Fenster angeht — ob der Dialog offen ist und welchen Hinweis
// der Nutzer weggeklickt hat. Geladen, geprüft und neu gestartet wird im Main.

interface UpdateStore {
  state: UpdateState
  dialogOpen: boolean
  /** bannerKey() des zuletzt weggeklickten Hinweises. */
  dismissedBanner: string | null
  /** Einmal in App.tsx aufrufen; gibt die Abmeldung zurück. */
  init: () => () => void
  /** Dialog öffnen; prüft dabei, sofern gerade nichts läuft oder bereitliegt. */
  openDialog: (options?: { check?: boolean }) => void
  closeDialog: () => void
  check: (source: 'startup' | 'manual') => Promise<void>
  download: () => Promise<void>
  install: () => Promise<void>
  dismissBanner: () => void
}

export const useUpdateStore = create<UpdateStore>((set, get) => ({
  state: INITIAL_UPDATE_STATE,
  dialogOpen: false,
  dismissedBanner: null,

  init: () => {
    const api = window.electronAPI
    if (!api?.onUpdateState) return () => {}
    const open = (): void => {
      set({ dialogOpen: true })
      // Ausdrücklich bestätigen: erst jetzt vergisst der Main den Wunsch aus dem Menü.
      void api.updateOpenAck()
    }
    const offState = api.onUpdateState(state => set({ state }))
    const offOpen = api.onUpdateOpen(open)
    // Zustand abholen: das Fenster kann mitten in einem Download neu geladen worden sein, und
    // ein Menüklick kann es überhaupt erst angelegt haben (dann wartet `pendingOpen`).
    api.updateGetState()
      .then(({ state, pendingOpen }) => {
        set({ state })
        if (pendingOpen) open()
      })
      .catch(error => console.error('[Update] Zustand nicht lesbar:', error))
    return () => {
      offState()
      offOpen()
    }
  },

  openDialog: (options) => {
    set({ dialogOpen: true })
    if (options?.check !== false && canCheck(get().state.phase)) void get().check('manual')
  },

  closeDialog: () => set({ dialogOpen: false }),

  check: async (source) => {
    try {
      const state = await window.electronAPI.updateCheck(source)
      set({ state })
    } catch (error) {
      console.error('[Update] Prüfung nicht möglich:', error)
    }
  },

  download: async () => {
    try {
      await window.electronAPI.updateDownload()
    } catch (error) {
      console.error('[Update] Laden nicht möglich:', error)
    }
  },

  install: async () => {
    try {
      await window.electronAPI.updateInstall()
    } catch (error) {
      console.error('[Update] Neustart nicht möglich:', error)
    }
  },

  dismissBanner: () => set({ dismissedBanner: bannerKey(get().state) })
}))
