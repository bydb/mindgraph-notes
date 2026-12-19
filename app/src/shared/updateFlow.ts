// Update auf Befehl (18.12.2026): der eine Zustand des Updaters und seine Übergänge.
//
// Der Zustand liegt im Main (main/update/state.ts) und wird als Ganzes an das Hauptfenster
// gespiegelt. Hier steht nur die pure Logik: welcher Vorgang aus welcher Phase wohin führt.
// Plan und Prüfbefunde: docs/codex-collab/updater-auf-befehl.md.
//
// Phasen:
//   idle → checking → upToDate | available | manual | error | disabledByAdmin
//   available → downloading → (macOS: verifying →) ready → restarting
//   installerFailed: der eingebaute Installer ist gescheitert, nur noch Download von Hand
//
// `verifying` gibt es nur unter macOS: electron-updater meldet „geladen“, BEVOR der Installer
// (Squirrel) entpackt und die Signatur geprüft hat. Erst dessen eigene Meldung macht `ready`.

export type UpdatePhase =
  | 'idle'
  | 'checking'
  | 'upToDate'
  | 'available'
  | 'downloading'
  | 'verifying'
  | 'ready'
  | 'restarting'
  | 'error'
  | 'manual'
  | 'installerFailed'
  | 'disabledByAdmin'

/** Feste Fehlergründe — nie roher Text der Bibliothek im Fenster (shared/updateErrors.ts). */
export type UpdateErrorReason = 'offline' | 'github' | 'no-artifact' | 'signature' | 'unknown'

/** Warum diese Fassung nicht selbst lädt: Linux/portable, gescheiterter Installer, Entwicklungsmodus. */
export type UpdateManualReason = 'platform' | 'installer-failed' | 'dev'

export interface UpdateNotes {
  format: 'html' | 'markdown'
  text: string
}

export interface UpdateState {
  phase: UpdatePhase
  /** Gefundene neue Version; null, solange keine bekannt ist. */
  version: string | null
  notes: UpdateNotes | null
  percent: number | null
  transferred: number | null
  total: number | null
  errorReason: UpdateErrorReason | null
  manualReason: UpdateManualReason | null
  /** Die Release-Notes der Zielversion tragen das Kennzeichen (shared/updateSecurityFlag.ts). */
  security: boolean
  /** Der Main hat ein Sicherheitsupdate von selbst geladen (nur Selbst-Updater). */
  autoDownloaded: boolean
  releaseUrl: string | null
}

export const INITIAL_UPDATE_STATE: UpdateState = {
  phase: 'idle',
  version: null,
  notes: null,
  percent: null,
  transferred: null,
  total: null,
  errorReason: null,
  manualReason: null,
  security: false,
  autoDownloaded: false,
  releaseUrl: null
}

export type UpdateEvent =
  | { type: 'check-started' }
  | { type: 'check-disabled' }
  | { type: 'check-up-to-date' }
  | { type: 'check-available'; version: string; notes: UpdateNotes | null; security: boolean; releaseUrl: string }
  | {
      type: 'check-manual'
      version: string
      notes: UpdateNotes | null
      security: boolean
      releaseUrl: string
      reason: UpdateManualReason
    }
  | { type: 'check-failed'; reason: UpdateErrorReason }
  | { type: 'download-started'; auto: boolean }
  | { type: 'download-progress'; percent: number; transferred: number; total: number }
  /** electron-updater meldet „geladen“. macOS: der Installer prüft noch (needsVerify). */
  | { type: 'download-finished'; needsVerify: boolean }
  /** macOS: der Installer hat entpackt und geprüft. */
  /** `version`/`releaseUrl` nur bei einer SPÄTEN Meldung des Installers (nach abgelaufener Frist). */
  | { type: 'installer-ready'; version?: string; releaseUrl?: string | null }
  | { type: 'download-failed'; reason: UpdateErrorReason }
  | { type: 'restart-requested' }
  | { type: 'installer-failed'; version: string; releaseUrl: string }
  /** Fehlerereignis der Bibliothek außerhalb von Prüfung und Download (Prüfen/Neustart). */
  | { type: 'error'; reason: UpdateErrorReason }

/** In diesen Phasen läuft schon etwas oder liegt etwas bereit — eine neue Prüfung würde es überschreiben. */
const BUSY_PHASES: ReadonlySet<UpdatePhase> = new Set(['checking', 'downloading', 'verifying', 'ready', 'restarting'])

export function canCheck(phase: UpdatePhase): boolean {
  return !BUSY_PHASES.has(phase)
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, Math.round(value)))
}

export function reduceUpdate(state: UpdateState, event: UpdateEvent): UpdateState {
  switch (event.type) {
    case 'check-started':
      if (!canCheck(state.phase)) return state
      return { ...INITIAL_UPDATE_STATE, phase: 'checking' }

    case 'check-disabled':
      if (!canCheck(state.phase)) return state
      return { ...INITIAL_UPDATE_STATE, phase: 'disabledByAdmin' }

    case 'check-up-to-date':
      if (state.phase !== 'checking') return state
      return { ...INITIAL_UPDATE_STATE, phase: 'upToDate' }

    case 'check-available':
      if (state.phase !== 'checking') return state
      return {
        ...INITIAL_UPDATE_STATE,
        phase: 'available',
        version: event.version,
        notes: event.notes,
        security: event.security,
        releaseUrl: event.releaseUrl
      }

    case 'check-manual':
      if (state.phase !== 'checking') return state
      return {
        ...INITIAL_UPDATE_STATE,
        phase: 'manual',
        version: event.version,
        notes: event.notes,
        security: event.security,
        releaseUrl: event.releaseUrl,
        manualReason: event.reason
      }

    case 'check-failed':
      if (state.phase !== 'checking') return state
      return { ...INITIAL_UPDATE_STATE, phase: 'error', errorReason: event.reason }

    case 'download-started':
      if (state.phase !== 'available') return state
      return { ...state, phase: 'downloading', percent: 0, transferred: null, total: null, autoDownloaded: event.auto }

    case 'download-progress':
      if (state.phase !== 'downloading') return state
      return {
        ...state,
        // Der Balken läuft nie rückwärts (die Bibliothek meldet bei Teil-Downloads gelegentlich kleinere Werte).
        percent: Math.max(state.percent ?? 0, clampPercent(event.percent)),
        transferred: event.transferred,
        total: event.total
      }

    case 'download-finished':
      // Auch ohne ein einziges Fortschrittsereignis gültig: die Datei lag schon im Zwischenspeicher.
      if (state.phase !== 'downloading') return state
      return { ...state, phase: event.needsVerify ? 'verifying' : 'ready', percent: 100 }

    case 'installer-ready':
      // Auch aus `installerFailed`: der Main erklärt die Übergabe nach einer Frist für gescheitert;
      // meldet der Installer danach doch noch Erfolg, liegt das Update wirklich bereit.
      if (state.phase === 'verifying' || state.phase === 'downloading' || state.phase === 'installerFailed') {
        return { ...state, phase: 'ready', percent: 100, manualReason: null }
      }
      // Späte Meldung: inzwischen wurde neu gesucht, der Zustand steht woanders (Handweg, Fehler,
      // „aktuell“ …). Der Installer hält das Update trotzdem bereit und spielt es beim Beenden
      // ein — das muss das Fenster zeigen. Eine laufende Prüfung bleibt unberührt; der Main
      // meldet danach erneut.
      if (!event.version) return state
      if (state.phase !== 'manual' && state.phase !== 'error' && state.phase !== 'upToDate' && state.phase !== 'available' && state.phase !== 'idle') return state
      return {
        ...INITIAL_UPDATE_STATE,
        phase: 'ready',
        version: event.version,
        notes: state.version === event.version ? state.notes : null,
        security: state.version === event.version ? state.security : false,
        releaseUrl: event.releaseUrl ?? null,
        percent: 100
      }

    case 'download-failed':
      if (state.phase !== 'downloading') return state
      return { ...state, phase: 'error', errorReason: event.reason, percent: null }

    case 'restart-requested':
      if (state.phase !== 'ready') return state
      return { ...state, phase: 'restarting' }

    case 'installer-failed':
      // Vorrang vor jedem allgemeinen Fehler desselben Vorfalls (siehe 'error').
      return {
        ...state,
        phase: 'installerFailed',
        version: event.version || state.version,
        releaseUrl: event.releaseUrl,
        manualReason: 'installer-failed',
        errorReason: null,
        percent: null
      }

    case 'error':
      // Der Installer-Fehler kommt unter macOS doppelt: einmal über den Übergabe-Wächter
      // ('installer-failed'), unmittelbar danach als allgemeiner Fehler der Bibliothek.
      // Der zweite darf den ersten nicht überschreiben.
      if (state.phase === 'installerFailed') return state
      if (state.phase !== 'verifying' && state.phase !== 'restarting') return state
      return { ...state, phase: 'error', errorReason: event.reason, percent: null }
  }
}

/**
 * Sicherheitsupdates lädt der Main von selbst — aber nur dort, wo die App sich selbst
 * aktualisieren kann, und nie gegen eine Abschaltung durch die IT.
 */
export function shouldAutoDownload(input: {
  security: boolean
  selfUpdating: boolean
  installerSkipped: boolean
  disabledByAdmin: boolean
}): boolean {
  return input.security && input.selfUpdating && !input.installerSkipped && !input.disabledByAdmin
}

/** Phasen, in denen die Hinweisleiste im Hauptfenster etwas zu sagen hat. */
export function bannerVisible(state: UpdateState): boolean {
  switch (state.phase) {
    case 'available':
    case 'downloading':
    case 'verifying':
    case 'ready':
    case 'installerFailed':
      return true
    case 'manual':
      return state.version !== null
    default:
      return false
  }
}

/**
 * Schlüssel für „Hinweis weggeklickt“: gilt für eine Version in einer Stufe. Wird aus
 * „verfügbar“ später „bereit“, erscheint der Hinweis wieder — das ist eine neue Nachricht.
 */
export function bannerKey(state: UpdateState): string {
  const stage = state.phase === 'downloading' || state.phase === 'verifying' ? 'loading' : state.phase
  return `${state.version ?? ''}:${stage}`
}

/** Startprüfung: nur einmal je Lauf des Main, und nie über einen laufenden Vorgang hinweg. */
export function shouldRunStartupCheck(phase: UpdatePhase, checkedBefore: boolean): boolean {
  return !checkedBefore && phase === 'idle'
}

/** Vergleich zweier Versionsnummern (Handweg Linux/portable): 1 wenn a neuer, -1 wenn älter, 0 gleich. */
export function compareVersions(a: string, b: string): number {
  const split = (v: string): { nums: number[]; pre: string } => {
    const clean = v.trim().replace(/^v/i, '')
    const dash = clean.indexOf('-')
    const core = dash === -1 ? clean : clean.slice(0, dash)
    return {
      nums: core.split('.').map(n => parseInt(n, 10) || 0),
      pre: dash === -1 ? '' : clean.slice(dash + 1)
    }
  }
  const va = split(a)
  const vb = split(b)
  for (let i = 0; i < Math.max(va.nums.length, vb.nums.length); i++) {
    const na = va.nums[i] || 0
    const nb = vb.nums[i] || 0
    if (na > nb) return 1
    if (na < nb) return -1
  }
  // Gleiche Zahlen: die Fassung OHNE Vorab-Kennung ist die neuere (1.4.41 > 1.4.41-beta.1).
  if (va.pre === vb.pre) return 0
  if (!va.pre) return 1
  if (!vb.pre) return -1
  return va.pre > vb.pre ? 1 : -1
}
