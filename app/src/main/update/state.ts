// Der eine Zustand des Updaters (18.12.2026). Er liegt im Main, weil electron-updater hier
// läuft und weiterläuft, wenn das Fenster zugeht oder neu lädt. Das Fenster bekommt ihn als
// Ganzes (IPC `update-get-state`, Ereignis `update-state`). Übergänge: shared/updateFlow.ts.
import { INITIAL_UPDATE_STATE, reduceUpdate, type UpdateEvent, type UpdateState } from '../../shared/updateFlow'

let state: UpdateState = INITIAL_UPDATE_STATE
let listener: ((state: UpdateState) => void) | null = null

export function getUpdateState(): UpdateState {
  return state
}

export function onUpdateStateChange(fn: (state: UpdateState) => void): void {
  listener = fn
}

export function dispatchUpdate(event: UpdateEvent): UpdateState {
  const next = reduceUpdate(state, event)
  if (next !== state) {
    state = next
    listener?.(state)
  }
  return state
}

/** Nur für den Testschalter der Entwicklungsfassung (main/update/ipc.ts). */
export function forceUpdateState(next: UpdateState): void {
  state = next
  listener?.(state)
}
