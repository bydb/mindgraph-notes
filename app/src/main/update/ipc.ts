// Update auf Befehl: Prüfung auf neue Versionen, Download und Installation.
//
// Seit 18.12.2026 lädt die App nichts mehr von selbst (`autoDownload = false`). Geprüft wird
// beim Start und über „Nach Updates suchen …“; geladen und neu gestartet nur auf Klick.
// Einzige Ausnahme: Releases mit dem Kennzeichen „Sicherheitsupdate“ lädt der Main selbst
// (shared/updateSecurityFlag.ts). Der Zustand liegt hier im Main (state.ts, Übergänge in
// shared/updateFlow.ts) und geht als Ganzes ans Hauptfenster. Plan und Prüfbefunde:
// docs/codex-collab/updater-auf-befehl.md.
//
// Am 01.12.2026 unverändert aus main/index.ts herausgelöst. Die Handler werden erst
// in registerUpdateIpc() angemeldet, nicht beim Import (siehe main/email/ipc.ts).
// Das Hauptfenster kommt über UpdateIpcDeps herein — index.ts ist der Einstiegspunkt
// und lässt sich von hier aus nicht importieren.
import { app, autoUpdater as nativeUpdater, BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import fs from 'fs'
import path from 'path'
import { isMainFrameSender } from '../plugins/transport-core'
import { onWindowTrouble, windowTrouble } from '../windowRecovery'
import { classifyUpdateError } from '../../shared/updateErrors'
import {
  INITIAL_UPDATE_STATE,
  canCheck,
  compareVersions,
  shouldAutoDownload,
  shouldRunStartupCheck,
  type UpdatePhase,
  type UpdateState
} from '../../shared/updateFlow'
import { nativeUpdateDialog } from '../../shared/updateNativeDialog'
import { prepareReleaseNotes } from '../../shared/updateNotes'
import { dispatchUpdate, forceUpdateState, getUpdateState, onUpdateStateChange } from './state'
import { isUpdateCheckDisabledByEnv } from '../../shared/updateCheckPolicy'
import { updateModeFor } from '../../shared/updateMode'
import {
  UPDATE_HANDOVER_FILE,
  parseUpdateHandover,
  releasePageUrl,
  shouldSkipInstaller,
  type UpdateHandoverState,
  type UpdateHandoverStatus
} from '../../shared/updateHandover'

export interface UpdateIpcDeps {
  getMainWindow: () => BrowserWindow | null
  /** Hauptfenster nach vorn holen oder neu anlegen (macOS: App läuft, Fenster zu). */
  showMainWindow: () => void
  getLanguage: () => 'de' | 'en'
}

let deps: UpdateIpcDeps | null = null

// Nur ein lebendes Fenster: nach dem Schließen (macOS) ist das Objekt zerstört, ein `send`
// darauf wirft „Object has been destroyed“ — mitten in einem laufenden Download.
function mainWindowRef(): BrowserWindow | null {
  const win = deps?.getMainWindow() ?? null
  if (!win || win.isDestroyed() || win.webContents.isDestroyed()) return null
  return win
}

function sendToMainWindow(channel: string, payload?: unknown): void {
  try {
    mainWindowRef()?.webContents.send(channel, payload)
  } catch (error) {
    console.warn('[AutoUpdate] Fenster nicht erreichbar:', error)
  }
}

// Die Update-Befehle nimmt der Main nur vom Hauptfenster an, und nur aus dessen Hauptrahmen.
// Das Schnellerfassungs-Fenster lädt denselben Preload und könnte sie sonst ebenfalls auslösen.
function fromMainWindow(event: IpcMainInvokeEvent): boolean {
  const win = mainWindowRef()
  if (!win || event.sender !== win.webContents) return false
  return isMainFrameSender(event.senderFrame, win.webContents.mainFrame)
}

// Entwicklungsfassung UND jeder ungepackte Start (`electron .`, Vorschau): electron-updater
// arbeitet nur in der gepackten App und gibt sonst still nichts zurück — das sähe aus wie „aktuell“.
const isDevRun = (): boolean => process.env.NODE_ENV === 'development' || !app.isPackaged

// ── Absicherung gegen einen abstürzenden Installer (macOS, shared/updateHandover.ts) ──
// electron-updater reicht ein geladenes Update unter macOS sofort an Squirrel weiter. Stürzt
// der dabei ab, passierte das bei jedem Start erneut. Der Vermerk im Profil bricht die Schleife.
const handoverGuardActive = process.platform === 'darwin'
const handoverFile = (): string => path.join(app.getPath('userData'), UPDATE_HANDOVER_FILE)

function readHandover(): UpdateHandoverState | null {
  try {
    return parseUpdateHandover(fs.readFileSync(handoverFile(), 'utf-8'))
  } catch {
    return null
  }
}

// Synchron: die Übergabe an Squirrel folgt unmittelbar auf das Ereignis, der Vermerk muss
// vorher auf der Platte liegen.
function writeHandover(status: UpdateHandoverStatus, version: string): void {
  const state: UpdateHandoverState = {
    status,
    version,
    fromVersion: app.getVersion(),
    osVersion: process.getSystemVersion(),
    at: new Date().toISOString()
  }
  try {
    fs.writeFileSync(handoverFile(), JSON.stringify(state, null, 2), 'utf-8')
  } catch (error) {
    console.error('[AutoUpdate] Übergabe-Vermerk nicht schreibbar:', error)
  }
}

function clearHandover(): void {
  try {
    fs.rmSync(handoverFile(), { force: true })
  } catch (error) {
    console.error('[AutoUpdate] Übergabe-Vermerk nicht löschbar:', error)
  }
}

// Einmal je Lauf entschieden: ein Vermerk, der in DIESEM Lauf entsteht, sperrt erst den nächsten.
let _installerSkipped: boolean | null = null
function installerSkipped(): boolean {
  if (!handoverGuardActive) return false
  if (_installerSkipped === null) {
    _installerSkipped = shouldSkipInstaller(readHandover(), app.getVersion(), process.getSystemVersion())
    if (_installerSkipped) {
      console.warn('[AutoUpdate] Letzte Übergabe an den Installer endete nicht sauber — Updates nur noch als Download von Hand')
    }
  }
  return _installerSkipped
}

// Läuft gerade eine Übergabe (Vermerk 'started' aus diesem Lauf)?
let _handoverRunningFor: string | null = null
// Der Installer hat in DIESEM Lauf einen Fehler gemeldet.
let _handoverFailedThisRun = false

/** Kein Laden, kein Installieren: die letzte Übergabe an den Installer endete nicht sauber. */
function installerUnusable(): boolean {
  return installerSkipped() || _handoverFailedThisRun
}

// So lange darf der Installer nach „geladen“ entpacken und prüfen (üblich: 10 bis 90 Sekunden).
// Meldet er sich in dieser Zeit weder mit Erfolg noch mit Fehler, stünde der Dialog sonst für
// immer auf „Update wird geprüft …“.
const HANDOVER_TIMEOUT_MS = 5 * 60 * 1000
let _handoverTimer: NodeJS.Timeout | null = null
// Die Übergabe wurde nur wegen der Frist für gescheitert erklärt (der Installer kann noch kommen).
let _handoverTimedOut = false
// Version, die der Installer zuletzt übernommen hat / die er fertig bereithält.
let _handoverVersion: string | null = null
let _squirrelReadyVersion: string | null = null

// Der Installer hält ein Update bereit, das Fenster zeigt es aber nicht (späte Meldung nach
// erneuter Suche): nachmelden. Der Zustand nimmt das nur an, wo es passt.
function announceSquirrelReady(): void {
  if (!_squirrelReadyVersion) return
  const phase = getUpdateState().phase
  if (phase === 'ready' || phase === 'restarting') return
  dispatchUpdate({ type: 'installer-ready', version: _squirrelReadyVersion, releaseUrl: releasePageUrl(_squirrelReadyVersion) })
}

function stopHandoverTimer(): void {
  if (_handoverTimer) clearTimeout(_handoverTimer)
  _handoverTimer = null
}

// Die Übergabe an den Installer ist gescheitert: festhalten und im Fenster den Download anbieten.
function failHandover(version: string, why: string): void {
  stopHandoverTimer()
  _handoverRunningFor = null
  console.error('[AutoUpdate] Übergabe an den Installer gescheitert:', why)
  writeHandover('failed', version)
  // In diesem Lauf nicht noch einmal versuchen (der Vermerk selbst sperrt erst den nächsten).
  _handoverFailedThisRun = true
  _installRequested = false
  // Vor dem allgemeinen Fehlerereignis der Bibliothek, das electron-updater für denselben
  // Fehler gleich nachschickt — der Zustand lässt sich davon nicht überschreiben.
  dispatchUpdate({ type: 'installer-failed', version, releaseUrl: releasePageUrl(version) })
}

function setupHandoverGuard(updater: import('electron-updater').AppUpdater): void {
  if (!handoverGuardActive) return
  // electron-updater meldet 'update-downloaded' unmittelbar VOR der Übergabe an Squirrel.
  updater.on('update-downloaded', (info) => {
    _handoverRunningFor = info.version
    _handoverVersion = info.version
    _squirrelReadyVersion = null
    _handoverTimedOut = false
    writeHandover('started', info.version)
    stopHandoverTimer()
    _handoverTimer = setTimeout(() => {
      _handoverTimer = null
      if (_handoverRunningFor === null) return
      _handoverTimedOut = true
      failHandover(_handoverRunningFor, `keine Meldung nach ${HANDOVER_TIMEOUT_MS / 60000} Minuten`)
    }, HANDOVER_TIMEOUT_MS)
    _handoverTimer.unref?.()
  })
  // Squirrel hat entpackt und geprüft: Übergabe gelungen. ERST JETZT ist das Update bereit —
  // die Meldung von electron-updater oben kommt 10 bis 90 Sekunden früher.
  nativeUpdater.on('update-downloaded', () => {
    stopHandoverTimer()
    _handoverRunningFor = null
    clearHandover()
    // Kam die Meldung erst nach der Frist, war der Installer nur langsam: Sperre zurücknehmen.
    const late = _handoverTimedOut
    if (late) {
      _handoverTimedOut = false
      _handoverFailedThisRun = false
    }
    _squirrelReadyVersion = _handoverVersion
    // Späte Meldung: inzwischen kann neu gesucht worden sein — mit Version melden, damit der
    // Zustand auch vom Handweg oder aus einem Fehler heraus auf „bereit“ geht.
    if (late) announceSquirrelReady()
    else dispatchUpdate({ type: 'installer-ready' })
  })
  // Squirrel findet im übergebenen Paket nichts zu installieren: die Übergabe ist gescheitert,
  // auch wenn er es nicht als Fehler meldet.
  nativeUpdater.on('update-not-available', () => {
    // Nach der Frist: es kommt nichts mehr, die Sperre bleibt.
    _handoverTimedOut = false
    if (_handoverRunningFor === null) return
    failHandover(_handoverRunningFor, 'Installer meldet „kein Update“')
  })
  // Squirrel meldet selbst einen Fehler — beim Entpacken (Übergabe läuft) oder erst beim
  // Neustart: dann ist die Übergabe längst als gelungen abgehakt, der Zustand steht auf `restarting`.
  nativeUpdater.on('error', (error) => {
    _handoverTimedOut = false
    const state = getUpdateState()
    const version = _handoverRunningFor ?? (state.phase === 'restarting' ? state.version : null)
    if (!version) return
    failHandover(version, error?.message ?? 'unbekannter Fehler')
  })
  // Reguläres Beenden während der Übergabe ist kein Absturz.
  app.on('before-quit', () => {
    stopHandoverTimer()
    if (_handoverRunningFor !== null) {
      _handoverRunningFor = null
      clearHandover()
    }
  })
}

// electron-updater: Modul lazy + Listener/Config nur einmal aufsetzen.
let _autoUpdaterConfigured = false
async function ensureAutoUpdater(): Promise<import('electron-updater').AppUpdater> {
  // electron-updater ist CommonJS und exportiert `autoUpdater` als Laufzeit-Getter
  // (Object.defineProperty). Beim lazy `await import(...)` erkennt die CJS→ESM-Interop
  // diesen Getter NICHT als Named Export — er liegt dann nur auf `.default`. Ohne dieses
  // Fallback ist `autoUpdater` undefined → "Cannot set properties of undefined" → jeder
  // Update-Check scheitert still (Regression seit Umstellung auf lazy Import).
  const updaterModule = await import('electron-updater')
  const autoUpdater = updaterModule.autoUpdater
    ?? (updaterModule as unknown as { default?: typeof updaterModule }).default?.autoUpdater
  if (!autoUpdater) {
    throw new Error('[AutoUpdate] electron-updater: autoUpdater export nicht auflösbar (CJS/ESM-Interop)')
  }
  if (!_autoUpdaterConfigured) {
    _autoUpdaterConfigured = true
    // Geladen wird nur auf Befehl (runDownload) — nie als Nebenwirkung einer Prüfung.
    autoUpdater.autoDownload = false
    // UNVERÄNDERT gegenüber vorher, und das ist Absicht: unter macOS reicht electron-updater
    // ein geladenes Update nur dann sofort an Squirrel weiter, wenn dieser Schalter an ist
    // (MacUpdater.updateDownloaded). Darauf baut der Übergabe-Wächter oben. Folge: ein geladenes
    // Update wird auf dem Mac beim nächsten Beenden eingespielt, auch nach „Später“.
    // Windows: nur auf Klick installieren, nicht still beim Beenden. Das Setup liegt unter
    // „Programme“ für alle Benutzer (nsis.perMachine) — jede Installation fragt nach
    // Administratorrechten. Diese Rückfrage soll direkt auf den Klick „Neu starten“ folgen,
    // nicht unerwartet nach jedem Schließen der App auftauchen.
    autoUpdater.autoInstallOnAppQuit = process.platform !== 'win32' && !installerSkipped()
    setupHandoverGuard(autoUpdater)
    // Channel hart auf `latest` zwingen: Ohne Override leitet electron-updater aus einem
    // evtl. "-beta"-Suffix der INSTALLIERTEN Version den Channel `beta` ab und fragt
    // `beta-mac.yml` ab → 404 → Update-Check scheitert still. Wir veröffentlichen nur noch
    // stabile Releases (prerelease=false) mit `latest-mac.yml`.
    autoUpdater.channel = 'latest'
    // WICHTIG: allowPrerelease MUSS false sein. In electron-updater 6.8.3 ist die Kombination
    // `channel='latest'` + `allowPrerelease=true` für stabile Releases kaputt: Die Prerelease-
    // Schleife in GitHubProvider.getLatestVersion setzt `tag` nur für Releases, deren Channel
    // 'alpha'/'beta' ist oder exakt dem currentChannel entspricht. Bei currentChannel='latest'
    // und stabilen Ziel-Releases (hrefChannel=null) greift keine Bedingung → tag bleibt null →
    // "No published versions on GitHub" (ERR_UPDATER_NO_PUBLISHED_VERSIONS). Mit false nimmt der
    // Provider den `/releases/latest`-Pfad (getLatestTagName) und findet die neueste stabile Version.
    autoUpdater.allowPrerelease = false
    autoUpdater.logger = {
      info: (msg: unknown) => console.log('[AutoUpdate]', msg),
      warn: (msg: unknown) => console.warn('[AutoUpdate]', msg),
      error: (msg: unknown) => console.error('[AutoUpdate]', msg),
      debug: (msg: unknown) => console.log('[AutoUpdate:debug]', msg)
    }
    autoUpdater.on('update-available', (info) => {
      console.log('[AutoUpdate] Update available:', info.version)
    })
    autoUpdater.on('download-progress', (progress) => {
      dispatchUpdate({
        type: 'download-progress',
        percent: progress.percent,
        transferred: progress.transferred,
        total: progress.total
      })
    })
    // macOS: jetzt beginnt erst die Übergabe an Squirrel (entpacken, Signatur prüfen) — die Phase
    // heißt `verifying`, „bereit“ meldet der Übergabe-Wächter. Windows: die Datei liegt bereit.
    autoUpdater.on('update-downloaded', (info) => {
      console.log('[AutoUpdate] Update downloaded:', info.version)
      dispatchUpdate({ type: 'download-finished', needsVerify: process.platform === 'darwin' })
    })
    // Fehler von Prüfung und Download kommen über das abgelehnte Promise (runCheck/runDownload),
    // nicht von hier — sonst stünde jeder Fehler doppelt da. Dieses Ereignis zählt nur, während
    // der Installer prüft oder der Neustart läuft; das entscheidet reduceUpdate an der Phase.
    autoUpdater.on('error', (error) => {
      console.error('[AutoUpdate] Error:', error?.message)
      // Ein gescheiterter Neustart darf nach neuem Laden wieder versucht werden.
      if (getUpdateState().phase === 'restarting') _installRequested = false
      dispatchUpdate({ type: 'error', reason: classifyUpdateError(error) })
    })
  }
  return autoUpdater
}

const VERSION_PATTERN = /^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/

// Einmal je Lauf des Main: ein neu geladenes Fenster löst die Startprüfung nicht erneut aus.
let _checkedOnce = false
let _downloadRunning = false
let _installRequested = false

type CheckSource = 'startup' | 'manual'

// Portable Windows-Fassung, Linux und die Entwicklungsfassung: GitHub fragen und auf die
// Release-Seite verweisen. Die Adresse baut der Main selbst aus der Versionsnummer.
async function checkViaGitHub(reason: 'platform' | 'dev'): Promise<void> {
  const response = await fetch('https://api.github.com/repos/bydb/mindgraph-notes/releases/latest', {
    headers: { 'Accept': 'application/vnd.github.v3+json', 'User-Agent': 'MindGraph-Notes' }
  })
  if (!response.ok) throw new Error(`HttpError: ${response.status}`)
  const release = (await response.json()) as { tag_name?: unknown; body?: unknown }
  const latestVersion = String(release.tag_name ?? '').replace(/^v/i, '')
  if (!VERSION_PATTERN.test(latestVersion)) throw new Error('ERR_UPDATER_INVALID_UPDATE_INFO: tag_name')
  if (compareVersions(latestVersion, app.getVersion()) <= 0) {
    dispatchUpdate({ type: 'check-up-to-date' })
    return
  }
  const body = typeof release.body === 'string' ? release.body : null
  const { notes, security } = prepareReleaseNotes(body, 'markdown', latestVersion)
  dispatchUpdate({
    type: 'check-manual',
    version: latestVersion,
    notes,
    security,
    releaseUrl: releasePageUrl(latestVersion),
    reason
  })
}

// Die gerade laufende Prüfung — wer ihr Ergebnis braucht (Systemdialog), wartet darauf.
let _checkPromise: Promise<UpdateState> | null = null

function runCheck(source: CheckSource): Promise<UpdateState> {
  // Läuft schon eine Prüfung, bekommt der zweite Aufruf deren Ergebnis — er darf sie nicht
  // aus `_checkPromise` verdrängen (die Startprüfung fällt real mitten in eine Menüprüfung).
  if (_checkPromise) return _checkPromise
  const promise: Promise<UpdateState> = performCheck(source).then(() => {
    // Hat sich der Installer WÄHREND der Prüfung doch noch gemeldet, jetzt nachziehen.
    announceSquirrelReady()
    return getUpdateState()
  })
  _checkPromise = promise
  void promise.finally(() => {
    if (_checkPromise === promise) _checkPromise = null
  })
  return promise
}

async function performCheck(source: CheckSource): Promise<UpdateState> {
  // Von der IT abgeschaltet: keine Verbindung zu GitHub (shared/updateCheckPolicy.ts).
  if (isUpdateCheckDisabledByEnv(process.env)) {
    if (source === 'manual') dispatchUpdate({ type: 'check-disabled' })
    return getUpdateState()
  }
  const before = getUpdateState().phase
  if (source === 'startup' && !shouldRunStartupCheck(before, _checkedOnce)) return getUpdateState()
  if (!canCheck(before)) return getUpdateState()
  _checkedOnce = true
  dispatchUpdate({ type: 'check-started' })

  const selfUpdating = updateModeFor(process.platform, process.env) === 'auto' && !isDevRun()
  try {
    if (!selfUpdating) {
      await checkViaGitHub(isDevRun() ? 'dev' : 'platform')
      return getUpdateState()
    }
    const autoUpdater = await ensureAutoUpdater()
    const result = await autoUpdater.checkForUpdates()
    // Die Bibliothek vergleicht selbst (semver, Vorabfassungen eingeschlossen).
    if (!result?.isUpdateAvailable || !result.updateInfo) {
      dispatchUpdate({ type: 'check-up-to-date' })
      return getUpdateState()
    }
    const version = result.updateInfo.version
    const { notes, security } = prepareReleaseNotes(result.updateInfo.releaseNotes, 'html', version)
    const releaseUrl = releasePageUrl(version)
    if (installerUnusable()) {
      dispatchUpdate({ type: 'check-manual', version, notes, security, releaseUrl, reason: 'installer-failed' })
      return getUpdateState()
    }
    dispatchUpdate({ type: 'check-available', version, notes, security, releaseUrl })
    // Genau diese Version hält der Installer schon bereit: nicht noch einmal laden.
    if (_squirrelReadyVersion === version) {
      announceSquirrelReady()
      return getUpdateState()
    }
    // Sicherheitsupdate: genau hier, einmal, am Ende der Prüfung — nie im Ereignis
    // 'update-available' der Bibliothek.
    if (shouldAutoDownload({ security, selfUpdating: true, installerSkipped: false, disabledByAdmin: false })) {
      console.log('[AutoUpdate] Sicherheitsupdate — wird von selbst geladen:', version)
      void runDownload(true)
    }
  } catch (error) {
    console.error('[AutoUpdate] Check failed:', error)
    dispatchUpdate({ type: 'check-failed', reason: classifyUpdateError(error) })
  }
  return getUpdateState()
}

async function runDownload(auto: boolean): Promise<boolean> {
  if (isUpdateCheckDisabledByEnv(process.env) || installerUnusable() || isDevRun()) return false
  if (updateModeFor(process.platform, process.env) !== 'auto') return false
  // Ein Download zugleich. Phase `available` heißt: in DIESEM Lauf des Main wurde geprüft —
  // der Zustand lebt hier, electron-updater kennt die Version also (kein „Please check update first“).
  if (_downloadRunning || getUpdateState().phase !== 'available') return false
  _downloadRunning = true
  dispatchUpdate({ type: 'download-started', auto })
  try {
    const autoUpdater = await ensureAutoUpdater()
    await autoUpdater.downloadUpdate()
    return true
  } catch (error) {
    console.error('[AutoUpdate] Download failed:', error)
    dispatchUpdate({ type: 'download-failed', reason: classifyUpdateError(error) })
    return false
  } finally {
    _downloadRunning = false
  }
}

async function runInstall(): Promise<boolean> {
  if (installerUnusable() || isDevRun()) return false
  if (updateModeFor(process.platform, process.env) !== 'auto') return false
  // Genau ein quitAndInstall: ein zweiter Aufruf stapelt in MacUpdater Listener und stößt
  // den Installer doppelt an.
  if (_installRequested || getUpdateState().phase !== 'ready') return false
  _installRequested = true
  dispatchUpdate({ type: 'restart-requested' })
  try {
    const autoUpdater = await ensureAutoUpdater()
    // isSilent=true: unter Windows ohne Installer-Assistent (nur die Rückfrage nach
    // Administratorrechten); macOS ignoriert den Wert.
    autoUpdater.quitAndInstall(true, true)
    return true
  } catch (error) {
    console.error('[AutoUpdate] Neustart fehlgeschlagen:', error)
    // Nach neuem Prüfen und Laden darf der Neustart wieder versucht werden.
    _installRequested = false
    dispatchUpdate({ type: 'error', reason: classifyUpdateError(error) })
    return false
  }
}

// ── „Nach Updates suchen …“ aus dem Menü ──
// Der Klick kann auf ein geschlossenes Fenster treffen (macOS) oder auf eines, das gerade erst
// lädt. Ein blindes `send` ginge dann verloren: der Wunsch steht als Flag im Main, das Fenster
// holt ihn beim Laden ab (`update-get-state`) und bestätigt ausdrücklich (`update-open-ack`).
let _pendingOpen = false
let _nativeDialogOpen = false

async function showNativeUpdateDialog(): Promise<void> {
  if (_nativeDialogOpen) return
  _nativeDialogOpen = true
  _pendingOpen = false
  try {
    // Läuft schon eine Prüfung (Startprüfung, oder der Menüklick hat sie eben angestoßen),
    // ihr Ergebnis abwarten — sonst stünde hier nur „Der Updater arbeitet gerade“.
    if (_checkPromise) await _checkPromise.catch(() => undefined)
    else if (canCheck(getUpdateState().phase)) await runCheck('manual')
    const state = getUpdateState()
    const spec = nativeUpdateDialog({
      state,
      language: deps?.getLanguage() ?? 'de',
      currentVersion: app.getVersion(),
      platform: process.platform
    })
    // Ohne Elternfenster: an einem hängenden Fenster bliebe das Blatt unsichtbar.
    const { response } = await dialog.showMessageBox({
      type: state.phase === 'error' ? 'warning' : 'info',
      message: spec.message,
      detail: spec.detail,
      buttons: spec.buttons,
      defaultId: 0,
      cancelId: spec.buttons.length - 1,
      noLink: true
    })
    if (response !== 0 || !spec.primary) return
    if (spec.primary === 'download') void runDownload(false)
    else if (spec.primary === 'install') void runInstall()
    else if (spec.primary === 'release-page' && state.releaseUrl) void shell.openExternal(state.releaseUrl)
  } catch (error) {
    console.error('[AutoUpdate] Systemdialog fehlgeschlagen:', error)
  } finally {
    _nativeDialogOpen = false
  }
}

/** Menüeintrag, Aufruf aus main/appMenu.ts. */
export function openUpdateFromMenu(): void {
  const existing = mainWindowRef()
  if (existing && windowTrouble(existing)) {
    void showNativeUpdateDialog()
    return
  }
  _pendingOpen = true
  deps?.showMainWindow()
  sendToMainWindow('update-open')
  // Läuft schon etwas oder liegt etwas bereit, öffnet der Klick nur den Dialog.
  if (canCheck(getUpdateState().phase)) void runCheck('manual')
}

const DEV_PHASES: readonly UpdatePhase[] = [
  'idle', 'checking', 'upToDate', 'available', 'downloading', 'verifying', 'ready', 'restarting',
  'error', 'manual', 'installerFailed', 'disabledByAdmin'
]

export function registerUpdateIpc(d: UpdateIpcDeps): void {
  deps = d

  // electron-updater wird erst bei der ersten Prüfung geladen (ensureAutoUpdater) —
  // nicht beim Start (Startup-Optimierung).

  onUpdateStateChange(state => sendToMainWindow('update-state', state))

  // Das Hauptfenster hängt, ist abgestürzt oder lädt nicht, während ein Menüklick auf es wartet:
  // dann zeigt der Main den Zustand selbst. Kein Rückfall nach Zeit — ein frisch angelegtes
  // Fenster braucht unter Last länger als jede feste Frist und ist trotzdem gesund.
  onWindowTrouble(win => {
    if (!_pendingOpen || win !== deps?.getMainWindow()) return
    void showNativeUpdateDialog()
  })

  ipcMain.handle('update-get-state', (event) => {
    if (!fromMainWindow(event)) return { state: INITIAL_UPDATE_STATE, pendingOpen: false }
    return { state: getUpdateState(), pendingOpen: _pendingOpen }
  })

  // Das Fenster hat den Dialog wirklich geöffnet. Erst dann fällt das Flag — nicht beim Lesen
  // (zwei Leser oder ein doppelt laufender Effekt hätten es sonst verschluckt).
  ipcMain.handle('update-open-ack', (event) => {
    if (!fromMainWindow(event)) return false
    _pendingOpen = false
    return true
  })

  ipcMain.handle('update-check', async (event, source: unknown) => {
    if (!fromMainWindow(event)) return INITIAL_UPDATE_STATE
    return runCheck(source === 'startup' ? 'startup' : 'manual')
  })

  ipcMain.handle('update-download', async (event) => {
    if (!fromMainWindow(event)) return false
    return runDownload(false)
  })

  ipcMain.handle('update-install', async (event) => {
    if (!fromMainWindow(event)) return false
    return runInstall()
  })

  // Testschalter NUR in der Entwicklungsfassung: schiebt den Zustand in eine Phase, damit sich
  // Dialog und Hinweisleiste ohne echtes Release ansehen lassen. Lädt und installiert nichts.
  if (process.env.NODE_ENV === 'development' && !app.isPackaged) {
    ipcMain.handle('update-dev-simulate', (event, phase: unknown, patch: unknown) => {
      if (!fromMainWindow(event)) return false
      if (typeof phase !== 'string' || !DEV_PHASES.includes(phase as UpdatePhase)) return false
      const extra = patch && typeof patch === 'object' ? (patch as Partial<UpdateState>) : {}
      forceUpdateState({
        ...INITIAL_UPDATE_STATE,
        version: phase === 'idle' || phase === 'checking' || phase === 'upToDate' ? null : '9.9.9',
        releaseUrl: releasePageUrl('9.9.9'),
        ...extra,
        phase: phase as UpdatePhase
      })
      return true
    })
    ipcMain.handle('update-dev-menu-click', (event) => {
      if (!fromMainWindow(event)) return false
      openUpdateFromMenu()
      return true
    })
  }
}
