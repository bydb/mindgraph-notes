// Notiz-Agent: ein Zustand für ALLE Orte, an denen der Agent erreichbar ist
// (Macher-Leiste unter der Notiz und Agent-Tab).
//
// Warum ein Store und nicht State pro Komponente: preload registriert die vier
// `note-agent-*`-Events mit `removeAllListeners` — der zuletzt registrierte Hörer
// gewinnt. Mit lokalem State im Editor UND im Agent-Tab hätte einer der beiden
// stumm keine Fortschritts- und Ergebnis-Events mehr bekommen. Hier lauscht genau
// eine Stelle und verteilt über runId → Bereich.
//
// „Bereich" (scopeId) ist die Notiz-ID (Editor) oder die Tab-ID (Agent-Tab).

import { INTERJECTION_STEP } from '../../shared/agentInterjection'
import type { AgentRoute } from '../../shared/agentRoute'
import type { ContextSnapshot } from '../../shared/contextBudget'
import { dropComposeMeasurement } from '../utils/activeTimeTracker'
import { create } from 'zustand'
import { useNotesStore } from './notesStore'
import { useUIStore } from './uiStore'
import { createActiveMeasurement, type ActiveMeasurement } from '../utils/activeTimeTracker'
import type { NoteAgentAttachment, McpRunProvenance } from '../../shared/types'
import type { CloudProviderId } from '../../shared/llmBackend'

/** Wohin „Übernehmen und öffnen" führt: `true` = Standardprogramm des Systems, sonst der
 *  Plugin-Editor, der die Endung beansprucht (Excalidraw-Mindmap, Codex F05). */
export type AcceptOpenTarget = boolean | { pluginId: string; editorId: string }

export interface AgentUiStep {
  seq: number
  skill: string
  summary: string
}

export interface AgentUiResult {
  resultId: string
  suggestedName: string
  kind: string
  summary: string
  sources: string[]
  state: 'pending' | 'accepted' | 'discarded'
  finalName?: string
  /** Vault-relativer Pfad nach dem Übernehmen — für die Einbettungszeile von Plugin-Formaten
   *  (der Name kann sich beim Übernehmen ändern, Codex F14). */
  finalRelPath?: string
  error?: string
  /** Karte aus einem früheren Durchgang, die beim Antworten offen war — sie gehört zu DIESEM Lauf im Main. */
  fromRunId?: string
}

export interface AgentUiWeb {
  queries: Array<{ query: string; status: string }>
  fetches: Array<{ url: string; title: string; status: string; partial?: boolean; browserOnly?: boolean }>
  searchCount: number
  fetchCount: number
}

/**
 * Ausgang eines Laufs — bewusst als Zustand, nicht als fertiger Satz: Der Store
 * kennt die Übersetzungen nicht, die Anzeige setzt den Text mit t() zusammen.
 */
export type AgentRunOutcome = 'ok' | 'cancelled' | 'error' | 'evicted'

export interface AgentRunUiState {
  runId: string | null
  phase: 'idle' | 'running' | 'review'
  steps: AgentUiStep[]
  results: AgentUiResult[]
  outcome: AgentRunOutcome | null
  /** Abschlusstext des Modells. */
  text: string
  errorText: string
  hitMaxIterations: boolean
  /** Halt an der Kostengrenze: `text` ist dann die Meldung der App, kein Entwurf. */
  stoppedAtCostLimit: boolean
  /** Abgleich mit dem Regelwerk-Ordner — nur wenn der Vault einen hat. */
  rules?: import('../../shared/agentRules').AgentRulesRunStatus
  /** Startzeitpunkt (Renderer-Uhr) — für die laufende Zeitanzeige im Panel. */
  startedAt: number | null
  /** Letzter gemeldeter Stand des Kontextbudgets — Grundlage des Balkens im Panel. */
  context?: ContextSnapshot
  /** Verbrauchte und erlaubte Modellaufrufe — der zweite Grund, aus dem ein Lauf enden kann. */
  turns?: { used: number; max: number }
  web?: AgentUiWeb
  // Provenienz des Laufs: Modell + Datenweg (lokal vs. Cloud-Provider-Label) —
  // beim Start festgehalten, damit die Review-Karten sie anzeigen können.
  model: string
  cloudLabel: string | null
  shellAccess?: boolean
  computerAccess?: boolean
  webResearch?: boolean
  /** Für diesen Lauf gewählte externe Server (Anzeige; maßgeblich ist der Main). */
  mcpServers?: string[]
  /** Was die externen Werkzeuge im Lauf wirklich getan haben (aus dem done-Event). */
  mcp?: McpRunProvenance
  /** Main-seitig beim Start festgestellter Modellweg — die Karte zeigt während des Laufs nur ihn. */
  route?: AgentRoute
  /** Befund des Laufs zum Bilder-Ansehen (describe_image). `null`: für diesen Lauf nicht geprüft (kein Bild im Spiel). */
  imageView?: { ok: true; model: string; budget: number } | { ok: false; reason: string } | null
  // Mitlernen (Stufe 3): Merksatz-Vorschlag des Modells, trifft asynchron nach dem
  // Done-Event ein und befüllt das Merken-Feld vor (solange der Nutzer nichts tippt).
  rememberSuggestion?: string
  /** Im Lauf geladene Skills (opake Kennung + Name) — Grundlage der Rückfrage nach der Referenzzeit. */
  skills?: Array<{ id: string; label: string }>
  vaultKey?: string
  /** Folgelauf: die Antwort des Nutzers, mit der dieser Lauf fortgesetzt wurde. */
  followUp?: string
  /** Dazwischenreden: in diesem Lauf mitgegebene Hinweise; `delivered`, sobald der Main den Protokollschritt meldet. */
  interjections?: Array<{ id?: string; text: string; delivered: boolean }>
  /** Offene Karten früherer Durchgänge: Antworten sperrt nicht mehr, die alte Fassung bleibt übernehmbar. */
  earlier?: AgentUiResult[]
  /** Durchgang „Erst abstimmen“: endet mit Entwurf und Fragen statt mit einer Datei. */
  planFirst?: boolean
}

/**
 * Übergabe aus dem Petrol-Chat. `draft`: Chat-Antwort als ungeprüfter Entwurf
 * (chat-daraus-erstellen.md). `research`: Webantwort → der Agent recherchiert NEU; alte
 * Antwort und Quellen werden nicht übernommen (chat-recherche-zum-agenten.md, kleinster Schritt).
 */
export interface ChatHandover {
  at: number
  clipped: boolean
  kind?: 'draft' | 'research'
  /** Bei der Übergabe gewählt: mit Faktenprüfung im Web (chat-uebergabe-kontext.md, B2). */
  web?: boolean
  /** So viele Webantworten gingen ohne Inhalt mit (F01). */
  webTurns?: number
}

export interface AgentScopeState {
  attachments: NoteAgentAttachment[]
  /**
   * Anhang-ID → Vault-relativer Pfad, für Anhänge aus dem Vault. Nötig, weil ein
   * Anhang nur seinen Basisnamen trägt: „Projekt A/Rückmeldungen" und
   * „Projekt B/Rückmeldungen" heißen beide „Rückmeldungen". Über den Namen zu
   * entscheiden, ob schon angehängt ist, hätte den zweiten Ordner still verschluckt.
   */
  vaultRelPaths: Record<string, string>
  targetFolder: string
  attachError: string | null
  run: AgentRunUiState
  /**
   * Noch nicht gestarteter Auftrag im Agent-Tab und das Beispiel, aus dem er stammt.
   * Liegt hier statt im Komponenten-State, damit ein Tab-Wechsel (AgentView wird dabei
   * ausgehängt) ihn nicht löscht — Anhänge und Zielordner überleben das ja auch.
   */
  draft?: string
  pickedExample?: { text: string; need: AgentExampleNeed } | null
  /** Modellwahl und Web-Schalter des Agent-Tabs — aus demselben Grund wie `draft` hier. */
  prefs?: AgentScopePrefs
  /**
   * Entwurf kam per „Notiz mit Petrol ausarbeiten“ aus dem Chat (docs/codex-collab/
   * chat-daraus-erstellen.md, F02/F04/F05): die Karte zeigt dann einen Übergabe-Hinweis mit
   * den nächsten Schritten und den übernommenen Einstellungen. `at` wechselt je Übergabe.
   */
  chatHandover?: ChatHandover | null
  /**
   * Chatverlauf als Kontext für den nächsten Start (chat-uebergabe-kontext.md, A): getrennt vom
   * Auftragstext, damit Formaterkennung und erlaubte Links nur den Wunsch lesen (F04/F07).
   */
  chatContext?: string | null
  /** Start vom Main abgelehnt, weil Cloud-Freigabe oder Zustimmung fehlt — die Karte zeigt
   *  dafür eine eigene Zeile statt einer Fehlermeldung unter den Anhängen. */
  startGate?: { code: 'optin' | 'consent'; message: string } | null
  /** Startparameter des letzten Laufs — Grundlage für „Antworten und weitermachen“. */
  lastStart?: AgentStartParams
}

export interface AgentScopePrefs {
  localModel?: string
  cloudProvider?: 'openrouter' | 'llmbase' | null
  webArmed?: boolean
  /** Externe Server (MCP), die für den nächsten Lauf gewählt sind — nur Kennungen. */
  mcpServers?: string[]
}

/** Voraussetzung eines Beispielauftrags, solange sein Text unverändert ist. */
export type AgentExampleNeed = 'none' | 'folder' | 'files2' | 'web'

export const EMPTY_AGENT_RUN: AgentRunUiState = {
  runId: null,
  phase: 'idle',
  steps: [],
  results: [],
  outcome: null,
  text: '',
  errorText: '',
  hitMaxIterations: false,
  stoppedAtCostLimit: false,
  startedAt: null,
  model: '',
  cloudLabel: null
}

export const EMPTY_AGENT_SCOPE: AgentScopeState = {
  attachments: [],
  vaultRelPaths: {},
  targetFolder: '',
  attachError: null,
  run: EMPTY_AGENT_RUN
}

export interface AgentStartParams {
  vaultPath: string
  noteId: string
  noteContent: string
  instruction: string
  /** Chatverlauf als Kontext (nur aus „Im Auftrag weitermachen“). */
  chatContext?: string
  model: string
  localBackend: 'ollama' | 'lmstudio'
  lmStudioPort?: number
  cloud: { model: string; provider: CloudProviderId } | null
  cloudLabel: string | null
  webResearch: boolean
  shellAccess?: boolean
  computerAccess?: boolean
  /** Gemessene aktive Zeit beim Formulieren des Auftrags (Wirkungsbilanz). */
  instructionMs?: number
  /** Vergleichsfall, zu dem dieser Lauf gehört (Vergleichsmodus, optional). */
  comparisonCaseId?: string
  /** Folgelauf: `instruction` ist die Antwort auf die letzte Nachricht dieses Laufs. */
  continueFromRunId?: string
  /** „Erst abstimmen“: erst Entwurf und Fragen, gebaut wird nach der Antwort. */
  planFirst?: boolean
  /** Ergebnis nur als Notiz, Word oder Excel; gilt auch für Antworten auf diesen Lauf. */
  officeOnly?: boolean
  /** Externe Server (MCP). Fehlt die Angabe, gilt die Auswahl des Bereichs (prefs.mcpServers). */
  mcpServers?: string[]
}

interface NoteAgentStoreState {
  scopes: Record<string, AgentScopeState>
  /** runId → scopeId, damit Events dem richtigen Bereich zugeordnet werden (F10). */
  runScope: Record<string, string>

  getScope: (scopeId: string) => AgentScopeState
  setAttachError: (scopeId: string, error: string | null) => void
  addAttachments: (scopeId: string, added: NoteAgentAttachment[]) => void
  attachFromDialog: (scopeId: string) => Promise<void>
  attachFolderFromDialog: (scopeId: string) => Promise<void>
  /** Hängt eine Vault-Datei oder einen Vault-Ordner an. Bereits angehängte Pfade
   *  werden übersprungen (Vergleich über den vollen Pfad, nicht den Namen). */
  attachVaultPath: (scopeId: string, vaultPath: string, relPath: string) => Promise<void>
  detach: (scopeId: string, id: string) => Promise<void>
  setTargetFolder: (scopeId: string, rel: string | null) => void
  setDraft: (scopeId: string, text: string) => void
  setPickedExample: (scopeId: string, example: { text: string; need: AgentExampleNeed } | null) => void
  setPrefs: (scopeId: string, patch: AgentScopePrefs) => void
  setChatHandover: (scopeId: string, handover: ChatHandover | null) => void
  setChatContext: (scopeId: string, context: string | null) => void

  /** true, wenn der Lauf gestartet ist. */
  startRun: (scopeId: string, params: AgentStartParams) => Promise<boolean>
  /** Antwort auf die letzte Nachricht des Laufs — startet einen Folgelauf mit dessen Verlauf. */
  continueRun: (scopeId: string, answer: string) => Promise<boolean>
  /** Hinweis an den laufenden Lauf. Liefert den Ablehnungsgrund, wenn er nicht angenommen wurde. */
  interjectRun: (scopeId: string, text: string) => Promise<{ ok: true } | { ok: false; code: string }>
  cancelRun: (scopeId: string) => void
  /** `openAfter`: nach dem Übernehmen die Datei öffnen — `true` im Standardprogramm (DOCX,
   *  XLSX … Formate, die die App selbst nicht anzeigt), ein Plugin-Ziel im Plugin-Tab der App
   *  (z. B. Excalidraw). Geöffnet wird die ECHTE Datei im Vault, nicht die Wegwerf-Kopie, die
   *  `computer_open` während des Laufs benutzt. */
  acceptResult: (scopeId: string, resultId: string, openAfter?: AcceptOpenTarget) => Promise<void>
  discardResult: (scopeId: string, resultId: string) => Promise<void>
  previewResult: (scopeId: string, resultId: string) => Promise<{ success: boolean; kind?: string; binary?: boolean; text?: string; truncated?: boolean; error?: string }>
  dismissRun: (scopeId: string) => void
  /** Bereich vollständig vergessen (Tab geschlossen). Läuft noch etwas, wird abgebrochen. */
  disposeScope: (scopeId: string) => void
}

function withScope(
  state: NoteAgentStoreState,
  scopeId: string,
  update: (scope: AgentScopeState) => AgentScopeState
): Pick<NoteAgentStoreState, 'scopes'> {
  const current = state.scopes[scopeId] ?? EMPTY_AGENT_SCOPE
  return { scopes: { ...state.scopes, [scopeId]: update(current) } }
}

function patchRun(
  state: NoteAgentStoreState,
  runId: string,
  update: (run: AgentRunUiState) => AgentRunUiState
): Pick<NoteAgentStoreState, 'scopes'> | null {
  const scopeId = state.runScope[runId]
  if (!scopeId) return null
  const scope = state.scopes[scopeId]
  // Events verworfener oder fremder Läufe ignorieren (F10).
  if (!scope || scope.run.runId !== runId) return null
  return { scopes: { ...state.scopes, [scopeId]: { ...scope, run: update(scope.run) } } }
}

/**
 * Prüfzeit je Lauf: läuft, sobald die Ergebniskarten da sind, und endet mit der
 * Entscheidung. Bewusst außerhalb des Stores — eine laufende Messung ist kein
 * Anzeigezustand und soll kein Rendern auslösen.
 *
 * Gemessen wird nur bei Fenster im Vordergrund (siehe activeTimeTracker): Zwischen
 * „Karte erscheint" und „Klick" liegt sonst auch eine Mittagspause.
 */
const reviewTimers = new Map<string, ActiveMeasurement>()
/**
 * Wartezeit AM BILDSCHIRM während der Agent rechnet. Läuft nur, solange das Fenster
 * vorn ist — wer wegklickt, zahlt nichts. Erst dadurch schlägt sich die Modellwahl in
 * der Bilanz nieder: Vierzehn Minuten auf ein lokales Modell zu warten ist verlorene
 * Zeit, dieselbe Aufgabe in zwanzig Sekunden nicht.
 */
const waitTimers = new Map<string, ActiveMeasurement>()

function startWaitTimer(runId: string): void {
  const measurement = createActiveMeasurement()
  measurement.begin()
  waitTimers.set(runId, measurement)
}

/** Einmalig je Lauf: Die Wartezeit gehört dem Lauf, nicht dem einzelnen Ergebnis. */
function takeWaitMs(runId: string): number | undefined {
  const measurement = waitTimers.get(runId)
  if (!measurement) return undefined
  waitTimers.delete(runId)
  return measurement.end()
}

/** Beendet die Wartemessung, ohne sie zu verbrauchen — beim Eintreffen der Ergebnisse. */
function stopWaiting(runId: string): void {
  const measurement = waitTimers.get(runId)
  if (!measurement) return
  const ms = measurement.end()
  // Wert festhalten, damit ihn die erste Entscheidung mitschicken kann.
  waitTimers.set(runId, { begin: () => {}, end: () => ms, peek: () => ms, cancel: () => {} })
}

function startReviewTimer(runId: string): void {
  if (reviewTimers.has(runId)) return
  const measurement = createActiveMeasurement()
  measurement.begin()
  reviewTimers.set(runId, measurement)
}

/** Liefert die bisher aktiv verbrachte Prüfzeit und beendet die Messung des Laufs. */
function takeReviewMs(runId: string): number | undefined {
  const measurement = reviewTimers.get(runId)
  if (!measurement) return undefined
  reviewTimers.delete(runId)
  return measurement.end()
}

/** Prüfzeit eines Laufs anhalten: Seine Karten sind während eines Folgelaufs nicht zu sehen (agy F09). */
const pausedReviews = new Set<string>()
function pauseReviewTimer(runId: string): void {
  const measurement = reviewTimers.get(runId)
  if (!measurement || pausedReviews.has(runId)) return
  pausedReviews.add(runId)
  keepMeasured(reviewTimers, runId, measurement.end())
}

/** …und weiterzählen, sobald die Karten wieder dastehen. */
function resumeReviewTimer(runId: string): void {
  const frozen = reviewTimers.get(runId)
  if (!frozen || !pausedReviews.delete(runId)) return
  const base = frozen.end()
  const live = createActiveMeasurement()
  live.begin()
  reviewTimers.set(runId, { begin: () => {}, end: () => base + live.end(), peek: () => base + live.peek(), cancel: () => live.cancel() })
}

/** Vom Main weggeräumte Läufe: ihre Karten dürfen in keinem Folgelauf wieder auftauchen (agy F08). */
const evictedRunIds = new Set<string>()

/** Feste Zahl als Messung ablegen — zum Zurücklegen nach einem gescheiterten Aufruf. */
function keepMeasured(store: Map<string, ActiveMeasurement>, runId: string, ms: number): void {
  store.set(runId, { begin: () => {}, end: () => ms, peek: () => ms, cancel: () => {} })
}

/**
 * Nach einer Entscheidung: Die Messwerte gehen NICHT verloren.
 *
 * Zwei Fälle, die vorher Zeit verschluckten:
 *  - Der Aufruf scheitert (Datei gesperrt, Pfad weg) → die Werte müssen zurück, sonst
 *    steht der zweite Versuch ohne Prüfzeit da.
 *  - Es liegen noch weitere Karten → für sie beginnt eine NEUE Prüfphase. Ohne das
 *    wurde nur die erste Entscheidung gemessen und der Lauf sah zu günstig aus.
 */
function settleTimings(
  runId: string,
  timings: { reviewMs?: number; waitingMs?: number },
  erfolgreich: boolean,
  weitereKartenOffen: boolean
): void {
  if (!erfolgreich) {
    if (typeof timings.reviewMs === 'number') keepMeasured(reviewTimers, runId, timings.reviewMs)
    if (typeof timings.waitingMs === 'number') keepMeasured(waitTimers, runId, timings.waitingMs)
    return
  }
  if (weitereKartenOffen) startReviewTimer(runId)
}

/** Zu welchem Lauf im Main gehört die Karte — dem angezeigten oder einem früheren Durchgang? */
function ownerOf(run: AgentRunUiState, resultId: string): { runId: string; siblings: AgentUiResult[] } | null {
  if (run.runId && run.results.some(r => r.resultId === resultId)) return { runId: run.runId, siblings: run.results }
  const old = run.earlier?.find(r => r.resultId === resultId)
  if (!old?.fromRunId) return null
  return { runId: old.fromRunId, siblings: run.earlier!.filter(r => r.fromRunId === old.fromRunId) }
}

function patchResult(run: AgentRunUiState, resultId: string, patch: Partial<AgentUiResult>): AgentRunUiState {
  const apply = (list: AgentUiResult[]): AgentUiResult[] => list.map(r => (r.resultId === resultId ? { ...r, ...patch } : r))
  return { ...run, results: apply(run.results), ...(run.earlier ? { earlier: apply(run.earlier) } : {}) }
}

/** Sind neben `entschieden` noch Ergebnisse offen? */
function hatOffeneKarten(results: Array<{ resultId: string; state: string }>, entschieden: string): boolean {
  return results.some(r => r.resultId !== entschieden && r.state === 'pending')
}

export const useNoteAgentStore = create<NoteAgentStoreState>((set, get) => ({
  scopes: {},
  runScope: {},

  getScope: (scopeId) => get().scopes[scopeId] ?? EMPTY_AGENT_SCOPE,

  setAttachError: (scopeId, error) => set(s => withScope(s, scopeId, sc => ({ ...sc, attachError: error }))),

  addAttachments: (scopeId, added) =>
    set(s => withScope(s, scopeId, sc => ({ ...sc, attachments: [...sc.attachments, ...added] }))),

  attachFromDialog: async (scopeId) => {
    get().setAttachError(scopeId, null)
    const res = await window.electronAPI.noteAgentAttachDialog()
    if (res.attachments.length > 0) get().addAttachments(scopeId, res.attachments)
    if (res.errors.length > 0) get().setAttachError(scopeId, res.errors.join(' · '))
  },

  attachFolderFromDialog: async (scopeId) => {
    get().setAttachError(scopeId, null)
    const res = await window.electronAPI.noteAgentAttachFolderDialog()
    if (res.attachments.length > 0) get().addAttachments(scopeId, res.attachments)
    if (res.errors.length > 0) get().setAttachError(scopeId, res.errors.join(' · '))
  },

  // Der Main-Handler nimmt Dateien UND Ordner aus dem Vault (registerContextFolder).
  attachVaultPath: async (scopeId, vaultPath, relPath) => {
    const scope = get().getScope(scopeId)
    // Idempotent über den VOLLEN Pfad: derselbe Ordner nicht doppelt, ein
    // gleichnamiger aus einem anderen Projekt aber sehr wohl.
    if (Object.values(scope.vaultRelPaths).includes(relPath)) return
    get().setAttachError(scopeId, null)
    const res = await window.electronAPI.noteAgentAttachVaultFile(vaultPath, relPath)
    if (res.attachments.length > 0) {
      set(s => withScope(s, scopeId, sc => ({
        ...sc,
        attachments: [...sc.attachments, ...res.attachments],
        vaultRelPaths: { ...sc.vaultRelPaths, ...Object.fromEntries(res.attachments.map(a => [a.id, relPath])) }
      })))
    }
    if (res.errors.length > 0) get().setAttachError(scopeId, res.errors.join(' · '))
  },

  detach: async (scopeId, id) => {
    await window.electronAPI.noteAgentDetach(id)
    set(s => withScope(s, scopeId, sc => {
      const vaultRelPaths = { ...sc.vaultRelPaths }
      delete vaultRelPaths[id]
      return { ...sc, attachError: null, attachments: sc.attachments.filter(a => a.id !== id), vaultRelPaths }
    }))
  },

  setTargetFolder: (scopeId, rel) =>
    set(s => withScope(s, scopeId, sc => ({ ...sc, targetFolder: rel || '' }))),

  setDraft: (scopeId, text) =>
    set(s => withScope(s, scopeId, sc => ({ ...sc, draft: text }))),

  setPickedExample: (scopeId, example) =>
    set(s => withScope(s, scopeId, sc => ({ ...sc, pickedExample: example }))),

  setPrefs: (scopeId, patch) =>
    set(s => withScope(s, scopeId, sc => ({ ...sc, prefs: { ...sc.prefs, ...patch } }))),

  setChatHandover: (scopeId, handover) =>
    set(s => withScope(s, scopeId, sc => ({ ...sc, chatHandover: handover }))),
  setChatContext: (scopeId, context) =>
    set(s => withScope(s, scopeId, sc => ({ ...sc, chatContext: context }))),

  startRun: async (scopeId, params) => {
    get().setAttachError(scopeId, null)
    const attachmentIds = get().getScope(scopeId).attachments.map(a => a.id)
    const targetFolderRel = get().getScope(scopeId).targetFolder
    // Externe Server: ausdrücklich übergeben (Folgeauftrag) oder die Auswahl des Bereichs —
    // aber nur mit eingeschaltetem Modul, sonst würde der Main den Lauf ablehnen.
    const mcpServers = useUIStore.getState().agentMcpEnabled
      ? (params.mcpServers ?? get().getScope(scopeId).prefs?.mcpServers ?? [])
      : []
    const res = await window.electronAPI.noteAgentRun({
      vaultPath: params.vaultPath,
      noteId: params.noteId,
      noteContent: params.noteContent,
      instruction: params.instruction,
      ...(params.chatContext ? { chatContext: params.chatContext } : {}),
      model: params.model,
      attachmentIds,
      targetFolderRel,
      localBackend: params.localBackend,
      lmStudioPort: params.lmStudioPort,
      cloud: params.cloud,
      webResearch: params.webResearch ? { enabled: true } : null,
      shellAccess: params.shellAccess === true,
      computerAccess: params.computerAccess === true,
      instructionMs: params.instructionMs,
      comparisonCaseId: params.comparisonCaseId,
      continueFromRunId: params.continueFromRunId,
      ...(params.planFirst && !params.continueFromRunId && !params.webResearch ? { planFirst: true } : {}),
      ...(params.officeOnly && !params.webResearch ? { officeOnly: true } : {}),
      ...(mcpServers.length ? { mcpServers } : {})
    })
    if (!res.success || !res.runId) {
      if (res.code === 'optin' || res.code === 'consent') {
        set(s => withScope(s, scopeId, sc => ({ ...sc, startGate: { code: res.code as 'optin' | 'consent', message: res.error || '' } })))
      }
      get().setAttachError(scopeId, res.error || 'Start fehlgeschlagen')
      return false
    }
    set(s => withScope(s, scopeId, sc => ({
      ...sc,
      startGate: null,
      lastStart: { ...params, continueFromRunId: undefined, instructionMs: undefined, mcpServers }
    })))
    const runId = res.runId
    const planOnly = params.planFirst === true && !params.continueFromRunId && !params.webResearch
    startWaitTimer(runId)
    set(s => ({
      runScope: { ...s.runScope, [runId]: scopeId },
      ...withScope(s, scopeId, sc => {
        const carried = params.continueFromRunId && sc.run.runId === params.continueFromRunId
          ? [...(sc.run.earlier ?? []), ...sc.run.results.map(r => ({ ...r, fromRunId: params.continueFromRunId }))]
              .filter(r => r.state === 'pending' && !!r.fromRunId && !evictedRunIds.has(r.fromRunId))
          : []
        return ({
        ...sc,
        run: {
          ...EMPTY_AGENT_RUN,
          runId,
          phase: 'running',
          startedAt: Date.now(),
          model: params.cloud ? params.cloud.model : params.model,
          cloudLabel: params.cloudLabel,
          // Beim Abstimmen fragt der Main weder Shell noch Rechner-Steuerung an (agy F02).
          shellAccess: params.shellAccess === true && !planOnly,
          computerAccess: params.computerAccess === true && !planOnly,
          webResearch: params.webResearch === true,
          ...(mcpServers.length ? { mcpServers } : {}),
          route: res.route,
          followUp: params.continueFromRunId ? params.instruction : undefined,
          planFirst: planOnly,
          // Offene Karten des Vorgängers wandern mit — aus dem Zustand von JETZT, nicht aus einer Kopie
          // von vor dem Start: was der Nutzer inzwischen entschieden oder der Main weggeräumt hat,
          // käme sonst wieder zum Vorschein (agy F08).
          ...(carried.length > 0 ? { earlier: carried } : {})
        }
      })})
    }))
    return true
  },

  continueRun: async (scopeId, answer) => {
    const sc = get().getScope(scopeId)
    if (!sc.lastStart || !sc.run.runId || sc.run.phase !== 'review' || !answer.trim()) return false
    // Offene Karten mitnehmen statt das Antworten zu sperren: Wer „mach Folie 3 anders“ sagt, soll
    // die bisherige Fassung nicht erst verwerfen müssen. Der Main hält beendete Läufe mit offenen
    // Karten weiter adressierbar (runRegistry, R02); jede Karte merkt sich ihren Lauf.
    const prevRunId = sc.run.runId
    // Die Karten sind während des Folgelaufs nicht zu sehen — ihre Prüfzeit ruht so lange (agy F09).
    const carriedRunIds = [...new Set([prevRunId, ...(sc.run.earlier ?? []).map(r => r.fromRunId)].filter((id): id is string => !!id))]
    for (const id of carriedRunIds) pauseReviewTimer(id)
    const started = await get().startRun(scopeId, { ...sc.lastStart, planFirst: false, instruction: answer.trim(), continueFromRunId: prevRunId })
    if (!started) for (const id of carriedRunIds) resumeReviewTimer(id)
    return started
  },

  interjectRun: async (scopeId, text) => {
    const run = get().getScope(scopeId).run
    const clean = text.trim()
    if (!run.runId || run.phase !== 'running') return { ok: false, code: 'not-running' }
    if (!clean) return { ok: false, code: 'empty' }
    const runId = run.runId
    // Erst eintragen, dann senden: Der Main kann den Hinweis zustellen, bevor die Antwort auf diesen
    // Aufruf hier ankommt — der Schritt „angekommen“ fände sonst nichts zum Abhaken, und der längst
    // zugestellte Hinweis stünde danach für immer als wartend da (agy F06).
    const id = `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    set(s => patchRun(s, runId, r => ({ ...r, interjections: [...(r.interjections ?? []), { id, text: clean, delivered: false }] })) ?? {})
    const res = await window.electronAPI.noteAgentInterject(runId, clean).catch(() => ({ success: false, code: 'error' }))
    if (!res.success) {
      set(s => patchRun(s, runId, r => ({ ...r, interjections: (r.interjections ?? []).filter(i => i.id !== id) })) ?? {})
      return { ok: false, code: res.code || 'error' }
    }
    return { ok: true }
  },

  cancelRun: (scopeId) => {
    const run = get().getScope(scopeId).run
    if (run.runId && run.phase === 'running') void window.electronAPI.noteAgentCancel(run.runId)
  },

  acceptResult: async (scopeId, resultId, openAfter) => {
    const run = get().getScope(scopeId).run
    const own = ownerOf(run, resultId)
    if (!own) return
    const timings = { reviewMs: takeReviewMs(own.runId), waitingMs: takeWaitMs(own.runId) }
    const weitereOffen = hatOffeneKarten(own.siblings, resultId)
    const res = await window.electronAPI.noteAgentAcceptResult(own.runId, resultId, timings)
    settleTimings(own.runId, timings, !!res.success, weitereOffen)
    const markResult = (patch: Partial<AgentUiResult>): void => {
      set(s => withScope(s, scopeId, sc => ({ ...sc, run: patchResult(sc.run, resultId, patch) })))
    }
    if (!res.success) {
      markResult({ error: res.error })
      return
    }
    // Erst verbuchen, dann öffnen (Codex F16): Die Datei liegt im Vault und das Main-Ergebnis ist
    // verbraucht — scheitert danach das Öffnen, darf die Karte nicht offen bleiben, sonst meldet ein
    // zweiter Klick nur „nicht (mehr) verfügbar".
    markResult({ state: 'accepted', finalName: res.fileName, finalRelPath: res.relPath, error: undefined })
    if (!openAfter) return
    let openError: string | undefined
    if (!res.absPath && !res.relPath) {
      // Kommt vor, wenn der Main-Prozess älter ist als der Renderer (Dev-Neustart fehlt).
      // Still nichts tun sähe aus wie ein kaputter Knopf — die Übernahme selbst hat geklappt.
      openError = 'Übernommen, aber nicht geöffnet: Die App hat den Dateipfad nicht zurückgegeben. Nach einem Neustart der App geht es wieder.'
    } else if (typeof openAfter === 'object') {
      // Plugin-Format: im Tab der App öffnen, nicht im Systemprogramm. Der vault-relative Pfad
      // kommt vom Main (Codex F15) — ein kanonischer absoluter Pfad scheiterte bei einem Vault
      // hinter einem Symlink an der Pfadprüfung des Plugin-Hosts.
      try {
        if (!res.relPath) throw new Error('kein Vault-Pfad')
        const { vaultPath, setFileTree } = useNotesStore.getState()
        if (vaultPath) {
          try {
            setFileTree(await window.electronAPI.readDirectory(vaultPath))
          } catch {
            /* Dateibaum aktualisiert der Watcher ohnehin — Öffnen geht trotzdem */
          }
        }
        // Dynamisch: tabStore importiert diesen Store — ein statischer Import wäre ein Zyklus.
        const { useTabStore } = await import('./tabStore')
        useTabStore.getState().openPluginEditorTab(openAfter.pluginId, res.relPath, openAfter.editorId, res.fileName ?? res.relPath.split('/').pop() ?? '')
      } catch (e) {
        openError = `Übernommen, aber nicht geöffnet: ${e instanceof Error ? e.message : String(e)}`
      }
    } else if (res.absPath) {
      const opened = await window.electronAPI.openPath(res.absPath)
      if (!opened.success) openError = opened.error || 'Übernommen, aber das Öffnen im Standardprogramm ist fehlgeschlagen.'
    }
    // Ein gescheitertes Öffnen darf die geglückte Übernahme nicht als Fehler erscheinen
    // lassen — die Datei liegt dann trotzdem im Vault. Deshalb eigener Fehlertext.
    if (openError) markResult({ error: openError })
  },

  discardResult: async (scopeId, resultId) => {
    const run = get().getScope(scopeId).run
    const own = ownerOf(run, resultId)
    if (!own) return
    const timings = { reviewMs: takeReviewMs(own.runId), waitingMs: takeWaitMs(own.runId) }
    const weitereOffen = hatOffeneKarten(own.siblings, resultId)
    const res = await window.electronAPI.noteAgentDiscardResult(own.runId, resultId, timings)
    settleTimings(own.runId, timings, !!res.success, weitereOffen)
    set(s => withScope(s, scopeId, sc => ({
      ...sc,
      run: patchResult(sc.run, resultId, res.success ? { state: 'discarded', error: undefined } : { error: res.error })
    })))
  },

  previewResult: async (scopeId, resultId) => {
    const run = get().getScope(scopeId).run
    const own = ownerOf(run, resultId)
    if (!own) return { success: false, error: 'Kein aktiver Lauf' }
    return window.electronAPI.noteAgentPreviewResult(own.runId, resultId)
  },

  dismissRun: (scopeId) =>
    set(s => withScope(s, scopeId, sc => ({ ...sc, run: EMPTY_AGENT_RUN }))),

  disposeScope: (scopeId) => {
    dropComposeMeasurement(scopeId)
    const scope = get().scopes[scopeId]
    if (scope?.run.phase === 'running' && scope.run.runId) {
      void window.electronAPI.noteAgentCancel(scope.run.runId)
    }
    set(s => {
      const scopes = { ...s.scopes }
      delete scopes[scopeId]
      const runScope = { ...s.runScope }
      for (const [runId, id] of Object.entries(runScope)) if (id === scopeId) delete runScope[runId]
      return { scopes, runScope }
    })
  }
}))

// Genau EINMAL pro Renderer registrieren (App-Start). Ein zweiter Aufruf würde die
// Hörer über removeAllListeners neu setzen — harmlos, aber unnötig.
let eventsInitialized = false

export function initNoteAgentEvents(): void {
  if (eventsInitialized) return
  eventsInitialized = true
  const store = useNoteAgentStore

  window.electronAPI.onNoteAgentProgress(p => {
    store.setState(s => patchRun(s, p.runId, run => {
      // Je zugestelltem Hinweis meldet der Main einen Schritt, in der Reihenfolge des Eingangs.
      const at = p.skill === INTERJECTION_STEP ? (run.interjections ?? []).findIndex(i => !i.delivered) : -1
      return {
        ...run,
        steps: [...run.steps, { seq: p.seq, skill: p.skill, summary: p.summary }],
        ...(at >= 0 ? { interjections: run.interjections!.map((i, n) => (n === at ? { ...i, delivered: true } : i)) } : {})
      }
    }) ?? {})
  })

  window.electronAPI.onNoteAgentContext(p => {
    store.setState(s => patchRun(s, p.runId, run => ({ ...run, context: p.context, turns: p.turns ?? run.turns, imageView: p.imageView !== undefined ? p.imageView : run.imageView })) ?? {})
  })

  window.electronAPI.onNoteAgentDone(p => {
    // Ab hier zählt die Prüfzeit: Die Karten stehen, der Nutzer entscheidet.
    // Ohne Ergebnisse gibt es nichts zu prüfen — dann läuft auch keine Messung.
    stopWaiting(p.runId)
    if (p.results && p.results.length > 0) startReviewTimer(p.runId)
    const doneScope = store.getState().runScope[p.runId]
    const doneRun = doneScope ? store.getState().scopes[doneScope]?.run : undefined
    // Nur für den Lauf, der in diesem Bereich gerade gilt — ein verspätetes Ereignis eines alten Laufs setzt keine fremden Uhren fort (agy F20).
    if (doneRun?.runId === p.runId) for (const id of new Set((doneRun.earlier ?? []).map(r => r.fromRunId))) if (id) resumeReviewTimer(id)
    store.setState(s => patchRun(s, p.runId, run => ({
      ...run,
      phase: 'review',
      results: p.results.map(r => ({ ...r, state: 'pending' as const })),
      web: p.web,
      ...(p.mcp ? { mcp: p.mcp } : {}),
      skills: p.skills ?? [],
      vaultKey: p.vaultKey,
      outcome: p.ok ? 'ok' : p.cancelled ? 'cancelled' : 'error',
      text: p.text || '',
      errorText: p.error || '',
      hitMaxIterations: !!p.hitMaxIterations,
      stoppedAtCostLimit: !!p.stoppedAtCostLimit,
      rules: p.rules
    })) ?? {})
  })

  window.electronAPI.onNoteAgentMemorySuggestion(p => {
    store.setState(s => patchRun(s, p.runId, run => ({ ...run, rememberSuggestion: p.text })) ?? {})
  })

  // C02: Main hat einen alten Lauf aus der Retention evakuiert — dessen Karten sind
  // nicht mehr übernehmbar; als abgelaufen markieren statt „Unbekannter Lauf".
  window.electronAPI.onNoteAgentRunEvicted(p => {
    evictedRunIds.add(p.runId)
    reviewTimers.get(p.runId)?.cancel()
    reviewTimers.delete(p.runId)
    pausedReviews.delete(p.runId)
    store.setState(s => {
      const patched = patchRun(s, p.runId, run => ({
        ...run,
        phase: 'review',
        results: [],
        outcome: 'evicted' as const
      }))
      if (!patched) {
        // Der evakuierte Lauf ist ein früherer Durchgang: nur dessen mitgenommene Karten fallen weg.
        const scopeId = s.runScope[p.runId]
        const scope = scopeId ? s.scopes[scopeId] : undefined
        const rest = { ...s.runScope }
        delete rest[p.runId]
        if (!scope?.run.earlier?.some(r => r.fromRunId === p.runId)) return scopeId ? { runScope: rest } : {}
        return { runScope: rest, scopes: { ...s.scopes, [scopeId]: { ...scope, run: { ...scope.run, earlier: scope.run.earlier.filter(r => r.fromRunId !== p.runId) } } } }
      }
      const runScope = { ...s.runScope }
      delete runScope[p.runId]
      return { ...patched, runScope }
    })
  })
}
