import { ipcMain, type BrowserWindow } from 'electron'
import * as path from 'path'
import { existsSync } from 'fs'

// Integriertes Terminal (PTY). Aus main/index.ts ausgelagert (index.ts wird bereichsweise
// zerlegt, siehe CLAUDE.md). Handler werden NUR in registerTerminalIpc angemeldet, nie beim Import.

export interface TerminalIpcDeps {
  getMainWindow: () => BrowserWindow | null
  isQuitting: () => boolean
  getPty: () => Promise<typeof import('node-pty')>
}

let ptyProcess: import('node-pty').IPty | null = null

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
}

export function registerTerminalIpc(deps: TerminalIpcDeps): void {
  const { getMainWindow, isQuitting, getPty } = deps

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

  ipcMain.on('terminal-create', async (_event, cwd: string) => {
    const now = Date.now()

    // Debounce: Ignoriere Aufrufe die innerhalb von 500ms kommen
    if (now - lastPtyCreateTime < 500) {
      console.log('[Terminal] Debounced - ignoring duplicate create')
      return
    }
    lastPtyCreateTime = now

    console.log('[Terminal] Creating PTY with cwd:', cwd)

    if (ptyProcess) {
      console.log('[Terminal] Killing existing PTY')
      ptyProcess.kill()
      ptyProcess = null
    }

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

  ipcMain.on('terminal-write', (_event, data: string) => {
    ptyProcess?.write(data)
  })

  ipcMain.on('terminal-resize', (_event, cols: number, rows: number) => {
    ptyProcess?.resize(cols, rows)
  })

  ipcMain.on('terminal-destroy', () => {
    if (ptyProcess) {
      ptyProcess.kill()
      ptyProcess = null
    }
  })
}
