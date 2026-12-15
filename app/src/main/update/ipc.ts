// Auto-Update: Prüfung auf neue Versionen, Download und Installation.
//
// Am 01.12.2026 unverändert aus main/index.ts herausgelöst. Die Handler werden erst
// in registerUpdateIpc() angemeldet, nicht beim Import (siehe main/email/ipc.ts).
// Das Hauptfenster kommt über UpdateIpcDeps herein — index.ts ist der Einstiegspunkt
// und lässt sich von hier aus nicht importieren.
import { app, autoUpdater as nativeUpdater, BrowserWindow, ipcMain } from 'electron'
import fs from 'fs'
import path from 'path'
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
}

let deps: UpdateIpcDeps | null = null
const mainWindowRef = (): BrowserWindow | null => deps?.getMainWindow() ?? null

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

function setupHandoverGuard(updater: import('electron-updater').AppUpdater): void {
  if (!handoverGuardActive) return
  // electron-updater meldet 'update-downloaded' unmittelbar VOR der Übergabe an Squirrel.
  updater.on('update-downloaded', (info) => {
    _handoverRunningFor = info.version
    writeHandover('started', info.version)
  })
  // Squirrel hat entpackt und geprüft: Übergabe gelungen.
  nativeUpdater.on('update-downloaded', () => {
    _handoverRunningFor = null
    clearHandover()
  })
  // Squirrel meldet selbst einen Fehler: festhalten und im Fenster den Download anbieten.
  nativeUpdater.on('error', (error) => {
    if (_handoverRunningFor === null) return
    const version = _handoverRunningFor
    _handoverRunningFor = null
    console.error('[AutoUpdate] Installer meldet Fehler:', error?.message)
    writeHandover('failed', version)
    mainWindowRef()?.webContents.send('auto-update-installer-failed', {
      version,
      releaseUrl: releasePageUrl(version)
    })
  })
  // Reguläres Beenden während der Übergabe ist kein Absturz.
  app.on('before-quit', () => {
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
    // Nach einer missglückten Übergabe (siehe oben) lädt und installiert die App nichts mehr selbst.
    autoUpdater.autoDownload = !installerSkipped()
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
      mainWindowRef()?.webContents.send('auto-update-available', {
        version: info.version,
        releaseNotes: info.releaseNotes
      })
    })
    autoUpdater.on('download-progress', (progress) => {
      mainWindowRef()?.webContents.send('auto-update-progress', {
        percent: Math.round(progress.percent),
        bytesPerSecond: progress.bytesPerSecond,
        transferred: progress.transferred,
        total: progress.total
      })
    })
    autoUpdater.on('update-downloaded', (info) => {
      console.log('[AutoUpdate] Update downloaded:', info.version)
      mainWindowRef()?.webContents.send('auto-update-downloaded', {
        version: info.version
      })
    })
    autoUpdater.on('error', (error) => {
      console.error('[AutoUpdate] Error:', error.message)
    })
  }
  return autoUpdater
}

// Semver-Vergleich: Gibt 1 zurück wenn a > b, -1 wenn a < b, 0 wenn gleich
function compareVersions(a: string, b: string): number {
  const partsA = a.split('.').map(n => parseInt(n, 10))
  const partsB = b.split('.').map(n => parseInt(n, 10))

  for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
    const numA = partsA[i] || 0
    const numB = partsB[i] || 0

    if (numA > numB) return 1
    if (numA < numB) return -1
  }

  return 0
}

export function registerUpdateIpc(d: UpdateIpcDeps): void {
  deps = d

  // Auto-Update: Listener/Config werden lazy in ensureAutoUpdater() aufgesetzt
  // (electron-updater nicht mehr eager beim Start importiert — Startup-Optimierung).

  // macOS und Windows-Setup: electron-updater. Portable Windows-Fassung und Linux:
  // GitHub Releases auf neue Version prüfen und die Release-Seite anbieten (shared/updateMode.ts).
  ipcMain.handle('check-for-updates', async () => {
    // Von der IT abgeschaltet: keine Verbindung zu GitHub (shared/updateCheckPolicy.ts).
    if (isUpdateCheckDisabledByEnv(process.env)) return { available: false }
    // macOS + Windows-Setup: electron-updater
    if (updateModeFor(process.platform, process.env) === 'auto' && process.env.NODE_ENV !== 'development') {
      try {
        const autoUpdater = await ensureAutoUpdater()
        const result = await autoUpdater.checkForUpdates()
        if (result?.updateInfo) {
          const latestVersion = result.updateInfo.version
          const currentVersion = app.getVersion()
          if (latestVersion !== currentVersion && compareVersions(latestVersion, currentVersion) > 0) {
            if (installerSkipped()) {
              return {
                available: true,
                version: latestVersion,
                releaseUrl: releasePageUrl(latestVersion),
                autoUpdate: false,
                manualReason: 'installer-failed' as const
              }
            }
            return {
              available: true,
              version: latestVersion,
              autoUpdate: true
            }
          }
        }
        return { available: false }
      } catch (error) {
        console.error('[AutoUpdate] Check failed:', error)
        return { available: false, error: true }
      }
    }

    // Portable Windows-Fassung / Linux: Manual check via GitHub API
    try {
      const response = await fetch(
        'https://api.github.com/repos/bydb/mindgraph-notes/releases/latest',
        {
          headers: {
            'Accept': 'application/vnd.github.v3+json',
            'User-Agent': 'MindGraph-Notes'
          }
        }
      )

      if (!response.ok) {
        console.error('[Update] GitHub API error:', response.status)
        return { available: false, error: true }
      }

      const release = await response.json()
      const latestVersion = release.tag_name.replace(/^v/, '')
      const currentVersion = app.getVersion()

      if (latestVersion !== currentVersion && compareVersions(latestVersion, currentVersion) > 0) {
        return {
          available: true,
          version: latestVersion,
          releaseUrl: release.html_url,
          body: release.body,
          autoUpdate: false
        }
      }

      return { available: false }
    } catch (error) {
      console.error('[Update] Check failed:', error)
      return { available: false, error: true }
    }
  })

  // Install downloaded update and restart (macOS + Windows-Setup)
  ipcMain.handle('install-update', async () => {
    if (installerSkipped()) return false
    if (updateModeFor(process.platform, process.env) === 'auto') {
      const autoUpdater = await ensureAutoUpdater()
      // isSilent=true: unter Windows ohne Installer-Assistent (nur die Rückfrage nach
      // Administratorrechten); macOS ignoriert den Wert.
      autoUpdater.quitAndInstall(true, true)
      return true
    }
    return false
  })

  ipcMain.handle('download-update', async () => {
    if (isUpdateCheckDisabledByEnv(process.env)) return false
    if (installerSkipped()) return false
    try {
      const autoUpdater = await ensureAutoUpdater()
      await autoUpdater.downloadUpdate()
      return true
    } catch (error) {
      console.error('[AutoUpdate] Download failed:', error)
      return false
    }
  })
}
