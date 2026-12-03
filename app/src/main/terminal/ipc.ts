import { ipcMain, dialog, BrowserWindow, type IpcMainEvent } from 'electron'
import * as path from 'path'
import { existsSync } from 'fs'
import { TERMINAL_DECLINED } from '../../shared/terminal'

// Integriertes Terminal (PTY). Aus main/index.ts ausgelagert (index.ts wird bereichsweise
// zerlegt, siehe CLAUDE.md). Handler werden NUR in registerTerminalIpc angemeldet, nie beim Import.
//
// Schutz (Security-Audit 03.12.2026): Das Terminal ist eine Shell OHNE Sandbox mit vollen
// Benutzerrechten. Vorher reichten zwei IPC-Aufrufe aus dem Renderer (terminalCreate +
// terminalWrite), um Befehle auszuführen — ohne Absenderprüfung, ohne Rückfrage. Damit war jeder
// andere Renderer-Schutz (approvedVaultRoots, Shell-Freigabedialog des Agenten, Sandbox)
// überbrückbar, sobald fremdes JavaScript im Hauptfenster läuft. Jetzt:
//  1. nur eigene App-Fenster, nur Haupt-Frame (isTrustedSender),
//  2. nativer Bestätigungsdialog vor der ersten Shell pro App-Sitzung — den kann ein
//     kompromittierter Renderer nicht selbst bestätigen (das ist der eigentliche Schutz),
//  3. write/resize/destroy nur vom webContents, das die Shell angelegt hat.

export interface TerminalIpcDeps {
  getMainWindow: () => BrowserWindow | null
  isQuitting: () => boolean
  getPty: () => Promise<typeof import('node-pty')>
  isTrustedSender: (event: IpcMainEvent) => boolean
  /** Nur für Tests ersetzbar; Standard ist der native Dialog. */
  confirmTerminalStart?: (owner: BrowserWindow | null, shell: string, workingDir: string) => Promise<boolean>
}

let ptyProcess: import('node-pty').IPty | null = null
/** webContents-ID, die die laufende Shell angelegt hat; nur sie darf schreiben. */
let ptyOwnerId: number | null = null
/** Freigabe gilt bis zum Beenden der App (bewusst nicht gespeichert). */
let approvedThisSession = false
let approvalPending = false

async function confirmWithDialog(owner: BrowserWindow | null, shell: string, workingDir: string): Promise<boolean> {
  const options: Electron.MessageBoxOptions = {
    type: 'warning',
    title: 'Integriertes Terminal',
    message: 'Terminal öffnen?',
    detail: `MindGraph möchte eine Shell (${shell}) in ${workingDir} starten. Befehle darin laufen mit deinen vollen Benutzerrechten und ohne Sandbox.\n\nWenn du das Terminal nicht gerade selbst geöffnet hast, wähle „Abbrechen“.\n\nDie Freigabe gilt, bis du MindGraph beendest.`,
    buttons: ['Abbrechen', 'Terminal öffnen'],
    defaultId: 0,
    cancelId: 0,
    noLink: true
  }
  const choice = owner && !owner.isDestroyed()
    ? await dialog.showMessageBox(owner, options)
    : await dialog.showMessageBox(options)
  return choice.response === 1
}

/** Nur für Tests: Modulzustand zurücksetzen. */
export function resetTerminalStateForTests(): void {
  ptyProcess = null
  ptyOwnerId = null
  approvedThisSession = false
  approvalPending = false
}

/** Beim Beenden der App: laufende Shell beenden. */
export function killTerminal(): void {
  if (ptyProcess) {
    try {
      ptyProcess.kill()
    } catch (e) {
      // Ignoriere Fehler beim Beenden
    }
    ptyProcess = null
  }
  ptyOwnerId = null
}

export function registerTerminalIpc(deps: TerminalIpcDeps): void {
  const { getMainWindow, isQuitting, getPty, isTrustedSender } = deps
  const confirmTerminalStart = deps.confirmTerminalStart ?? confirmWithDialog
  const isOwner = (event: IpcMainEvent): boolean =>
    ptyOwnerId !== null && event.sender.id === ptyOwnerId && isTrustedSender(event)

  let lastPtyCreateTime = 0

  // PowerShell 7 (pwsh) bevorzugen — deutlich besseres ConPTY-/UTF-8-Verhalten als Windows PowerShell 5.1
  let cachedWindowsShell: string | null = null
  async function resolveWindowsShell(): Promise<string> {
    if (cachedWindowsShell) return cachedWindowsShell
    try {
      const { execFile } = await import('child_process')
      const { promisify } = await import('util')
      await promisify(execFile)('where.exe', ['pwsh.exe'], { timeout: 3000 })
      cachedWindowsShell = 'pwsh.exe'
    } catch {
      cachedWindowsShell = 'powershell.exe'
    }
    console.log('[Terminal] Windows shell resolved:', cachedWindowsShell)
    return cachedWindowsShell
  }

  ipcMain.on('terminal-create', async (event, cwd: string) => {
    if (!isTrustedSender(event)) {
      console.warn('[Terminal] Abgelehnt: Aufruf nicht aus dem Haupt-Frame eines App-Fensters')
      return
    }
    if (approvalPending) {
      console.log('[Terminal] Freigabe-Dialog bereits offen - ignoriere weiteren Aufruf')
      return
    }
    const now = Date.now()

    // Debounce: Ignoriere Aufrufe die innerhalb von 500ms kommen
    if (now - lastPtyCreateTime < 500) {
      console.log('[Terminal] Debounced - ignoring duplicate create')
      return
    }
    lastPtyCreateTime = now

    console.log('[Terminal] Creating PTY with cwd:', cwd)

    const isWindows = process.platform === 'win32'
    const shell = isWindows ? await resolveWindowsShell() : (process.env.SHELL || '/bin/bash')
    console.log('[Terminal] Using shell:', shell)

    // Im angeforderten Verzeichnis (Vault) starten, Fallback aufs Home-Verzeichnis
    const homeDir = isWindows
      ? (process.env.USERPROFILE || 'C:\\Users\\' + process.env.USERNAME)
      : (process.env.HOME || '/')
    let workingDir = homeDir
    if (cwd && cwd !== '~') {
      const resolved = cwd.startsWith('~') ? path.join(homeDir, cwd.slice(1)) : cwd
      if (existsSync(resolved)) {
        workingDir = resolved
      }
    }
    console.log('[Terminal] Working directory:', workingDir, '(requested:', cwd, ')')

    if (!approvedThisSession) {
      approvalPending = true
      let ok = false
      try {
        ok = await confirmTerminalStart(BrowserWindow.fromWebContents(event.sender), shell, workingDir)
      } catch (error) {
        console.error('[Terminal] Freigabe-Dialog fehlgeschlagen:', error)
      } finally {
        approvalPending = false
      }
      if (!ok || event.sender.isDestroyed()) {
        console.log('[Terminal] Start nicht freigegeben')
        if (!event.sender.isDestroyed()) event.sender.send('terminal-error', TERMINAL_DECLINED)
        return
      }
      approvedThisSession = true
    }

    if (ptyProcess) {
      console.log('[Terminal] Killing existing PTY')
      ptyProcess.kill()
      ptyProcess = null
    }

    try {
      // Shell-Args: PowerShell braucht -NoLogo für sauberen Start, Unix braucht -i für interaktiv
      const shellArgs = isWindows ? ['-NoLogo', '-NoExit'] : ['-i']
      console.log('[Terminal] Shell args:', shellArgs)

      // Plattform-spezifisches PATH-Setup
      let extendedPath: string

      if (isWindows) {
        // Windows: PATH mit ; trennen, typische Pfade hinzufügen
        const homeDir = process.env.USERPROFILE || ''
        const additionalPaths = [
          `${homeDir}\\AppData\\Local\\Programs\\Python\\Python311`,
          `${homeDir}\\AppData\\Local\\Programs\\Python\\Python311\\Scripts`,
          `${homeDir}\\.cargo\\bin`,
          `${homeDir}\\.local\\bin`, // Claude Code native Installer
          `${homeDir}\\AppData\\Roaming\\npm`,
          `${homeDir}\\scoop\\shims`,
        ].filter(p => p) // Leere Pfade entfernen
        const currentPath = process.env.PATH || ''
        extendedPath = [...additionalPaths, ...currentPath.split(';')].join(';')
      } else {
        // macOS/Linux: PATH mit : trennen
        const homeDir = process.env.HOME || '/Users/' + process.env.USER
        const additionalPaths = [
          '/opt/homebrew/bin',
          '/opt/homebrew/sbin',
          '/usr/local/bin',
          '/usr/local/sbin',
          `${homeDir}/.local/bin`,
          `${homeDir}/.cargo/bin`,
          `${homeDir}/.opencode/bin`,
          `${homeDir}/.nvm/versions/node/v20.18.1/bin`, // Falls NVM verwendet wird
        ]
        const currentPath = process.env.PATH || '/usr/bin:/bin:/usr/sbin:/sbin'
        extendedPath = [...additionalPaths, ...currentPath.split(':')].join(':')
      }

      // Plattform-spezifische Environment-Variablen
      const termEnv = isWindows ? {} : {
        TERM: 'xterm-256color',
        COLORTERM: 'truecolor',
        LANG: 'en_US.UTF-8',
        LC_ALL: 'en_US.UTF-8',
      }

      const pty = await getPty()
      ptyProcess = pty.spawn(shell, shellArgs, {
        name: 'xterm-256color',
        cols: 80,
        rows: 24,
        cwd: workingDir,
        env: {
          ...process.env,
          PATH: extendedPath,
          ...termEnv,
        } as { [key: string]: string }
      })

      ptyOwnerId = event.sender.id
      console.log('[Terminal] PTY created successfully, PID:', ptyProcess.pid)

      ptyProcess.onData((data) => {
        const mainWindow = getMainWindow()
        // Prüfe ob App beendet wird oder Fenster zerstört ist
        if (isQuitting() || !mainWindow || mainWindow.isDestroyed()) {
          return
        }
        console.log('[Terminal] Sending data to renderer, length:', data.length)
        mainWindow.webContents.send('terminal-data', data)
      })

      ptyProcess.onExit(({ exitCode }) => {
        const mainWindow = getMainWindow()
        console.log('[Terminal] PTY exited with code:', exitCode)
        // Prüfe ob App beendet wird oder Fenster zerstört ist
        if (!isQuitting() && mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('terminal-exit')
        }
        ptyProcess = null
        ptyOwnerId = null
      })

      // Send initial success indicator
      console.log('[Terminal] PTY ready')

      // Test IPC-Kanal: Sende eine Test-Nachricht um zu prüfen ob IPC funktioniert
      setTimeout(() => {
        const mainWindow = getMainWindow()
        if (isQuitting() || !mainWindow || mainWindow.isDestroyed()) return

        console.log('[Terminal] Sending test message via IPC...')
        mainWindow.webContents.send('terminal-data', '\x1b[32m[__TERMINAL_CONNECTED__]\x1b[0m\r\n')

        // Sende einen Zeilenumbruch an die Shell um den Prompt auszulösen
        if (ptyProcess) {
          console.log('[Terminal] Sending newline to trigger prompt...')
          ptyProcess.write('\n')
        }
      }, 100)
    } catch (error) {
      console.error('[Terminal] Failed to create PTY:', error)
      getMainWindow()?.webContents.send('terminal-error', `${error}`)
    }
  })

  ipcMain.on('terminal-write', (event, data: string) => {
    if (!isOwner(event) || typeof data !== 'string') return
    ptyProcess?.write(data)
  })

  ipcMain.on('terminal-resize', (event, cols: number, rows: number) => {
    if (!isOwner(event)) return
    ptyProcess?.resize(cols, rows)
  })

  ipcMain.on('terminal-destroy', (event) => {
    if (!isOwner(event)) return
    if (ptyProcess) {
      ptyProcess.kill()
      ptyProcess = null
    }
    ptyOwnerId = null
  })
}
