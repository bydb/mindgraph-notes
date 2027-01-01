import { emptyTriage, moveTriage, parseTriage, type TriageState } from '../../shared/taskTriage'
import type { TriageSession } from '../components/OverduePanel/TriageView'

const storageKey = (vaultPath: string): string => `mindgraph:task-triage:${vaultPath}`
const MOVED = 'mindgraph:triage-moved'

export const loadTriage = (vaultPath: string | null): TriageState =>
  vaultPath ? parseTriage(localStorage.getItem(storageKey(vaultPath))) : emptyTriage()

/** Wirft bei vollem Speicher; der Aufrufer meldet es. */
export const storeTriage = (vaultPath: string, state: TriageState): void =>
  localStorage.setItem(storageKey(vaultPath), JSON.stringify(state))

/** Bleibt über das Schließen des Fensters hinaus bestehen, je Vault. Nur im Speicher. */
export const triageSessions = new Map<string, TriageSession>()

/** Nach Umbenennen oder Verschieben. Ein offenes Aufgabenfenster liest danach neu, sonst schriebe es den
 *  alten Stand beim nächsten Klick zurück. „Rückgängig“ kennt nur die alten Pfade und entfällt deshalb. */
export function moveTriageDecisions(vaultPath: string, path: (notePath: string) => string): void {
  const before = loadTriage(vaultPath)
  const after = moveTriage(before, path)
  if (after === before) return
  storeTriage(vaultPath, after)
  const session = triageSessions.get(vaultPath)
  if (session) Object.assign(session, { key: null, history: [] })
  globalThis.window?.dispatchEvent(new CustomEvent(MOVED))
}

export function onTriageMoved(listener: () => void): () => void {
  window.addEventListener(MOVED, listener)
  return () => window.removeEventListener(MOVED, listener)
}
