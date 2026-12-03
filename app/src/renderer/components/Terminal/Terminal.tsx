import React, { useEffect, useRef, useState } from 'react'
import { Terminal as XTerm } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import { useNotesStore } from '../../stores/notesStore'
import { useTranslation } from '../../utils/translations'
import { TERMINAL_DECLINED } from '../../../shared/terminal'

interface TerminalProps {
  visible: boolean
  onToggle: () => void
}

export const Terminal: React.FC<TerminalProps> = ({ visible, onToggle }) => {
  const { t } = useTranslation()
  const tRef = useRef(t)
  const terminalRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<XTerm | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const isConnectedRef = useRef(false)
  const [height, setHeight] = useState(300)
  const [availableTool, setAvailableTool] = useState<string | null>(null)
  const [toolChecked, setToolChecked] = useState(false)
  const resizingRef = useRef(false)
  const startYRef = useRef(0)
  const startHeightRef = useRef(0)
  const wasVisibleRef = useRef(false)
  const ptyStartedRef = useRef(false)
  const errorShownRef = useRef(false)
  // Sichtbarkeit für den einmaligen Init-Effekt: die Shell startet erst, wenn das Panel offen ist
  // (vorher legte schon der App-Start eine Shell an, auch ohne dass jemand das Terminal öffnete).
  const visibleRef = useRef(visible)
  visibleRef.current = visible

  // Keep tRef updated with latest t function
  useEffect(() => {
    tRef.current = t
  }, [t])

  const vaultPath = useNotesStore((s) => s.vaultPath)

  // Detect available AI tool (opencode preferred, claude as fallback)
  // On Windows, check inside WSL since AI tools are typically installed there
  useEffect(() => {
    const detectTool = async () => {
      try {
        const isWindows = navigator.platform === 'Win32' || navigator.userAgent.includes('Windows')

        if (isWindows) {
          // Native CLIs zuerst: Claude Code läuft inzwischen nativ unter Windows
          // und ist zuverlässiger als opencode oder der Umweg über WSL
          const claude = await window.electronAPI.checkCommandExists('claude')
          if (claude.exists) {
            setAvailableTool('claude')
            setToolChecked(true)
            return
          }
          const opencode = await window.electronAPI.checkCommandExists('opencode')
          if (opencode.exists) {
            setAvailableTool('opencode')
            setToolChecked(true)
            return
          }
          // Fallback: Tools innerhalb von WSL (Vault ist via /mnt/<drive> erreichbar)
          const wsl = await window.electronAPI.checkCommandExists('wsl')
          if (wsl.exists) {
            const wslOpencode = await window.electronAPI.checkCommandExists('wsl', ['which', 'opencode'])
            if (wslOpencode.exists) {
              setAvailableTool('wsl opencode')
              setToolChecked(true)
              return
            }
            const wslClaude = await window.electronAPI.checkCommandExists('wsl', ['which', 'claude'])
            if (wslClaude.exists) {
              setAvailableTool('wsl claude')
              setToolChecked(true)
              return
            }
          }
        } else {
          // macOS / Linux: direct check
          const opencode = await window.electronAPI.checkCommandExists('opencode')
          if (opencode.exists) {
            setAvailableTool('opencode')
            setToolChecked(true)
            return
          }
          const claude = await window.electronAPI.checkCommandExists('claude')
          if (claude.exists) {
            setAvailableTool('claude')
            setToolChecked(true)
            return
          }
        }
      } catch {
        // ignore errors
      }
      setAvailableTool(null)
      setToolChecked(true)
    }
    detectTool()
  }, [])

  // Sync ref with state
  useEffect(() => {
    isConnectedRef.current = isConnected
  }, [isConnected])

  // PTY starten
  const startPty = (force = false) => {
    if (ptyStartedRef.current && !force) {
      console.log('PTY already started, skipping')
      return
    }
    ptyStartedRef.current = true
    const cwd = vaultPath || '~'
    console.log('Starting PTY with cwd:', cwd)
    window.electronAPI.terminalCreate(cwd)
    // isConnected wird erst gesetzt, wenn Daten empfangen werden
  }

  // Terminal UI initialisieren - nur einmal
  useEffect(() => {
    // Initialisiere auch wenn nicht sichtbar - DOM existiert jetzt immer
    if (!terminalRef.current || xtermRef.current) return

    console.log('Initializing terminal UI...')

    const term = new XTerm({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: '"MesloLGS Nerd Font Mono", "MesloLGS NF", "Hack Nerd Font", "FiraCode Nerd Font", Menlo, Monaco, "Courier New", monospace',
      theme: {
        background: '#1e1e1e',
        foreground: '#d4d4d4',
        cursor: '#d4d4d4',
        cursorAccent: '#1e1e1e',
        selectionBackground: '#264f78',
        black: '#1e1e1e',
        red: '#f44747',
        green: '#6a9955',
        yellow: '#dcdcaa',
        blue: '#569cd6',
        magenta: '#c586c0',
        cyan: '#4ec9b0',
        white: '#d4d4d4',
        brightBlack: '#808080',
        brightRed: '#f44747',
        brightGreen: '#6a9955',
        brightYellow: '#dcdcaa',
        brightBlue: '#569cd6',
        brightMagenta: '#c586c0',
        brightCyan: '#4ec9b0',
        brightWhite: '#d4d4d4',
      },
      allowProposedApi: true,
    })

    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(terminalRef.current)
    setTimeout(() => fitAddon.fit(), 50)

    xtermRef.current = term
    fitAddonRef.current = fitAddon

    // WICHTIG: IPC-Listener ZUERST registrieren, BEVOR PTY gestartet wird
    // Daten vom Terminal empfangen
    console.log('[Terminal] Setting up IPC listeners...')

    window.electronAPI.onTerminalData((data: string) => {
      console.log('[Terminal] Received data from PTY, length:', data.length)
      console.log('[Terminal] Writing to xterm, instance valid:', !!xtermRef.current)
      if (!isConnectedRef.current) {
        console.log('[Terminal] First data received - marking as connected')
        setIsConnected(true)
        isConnectedRef.current = true
      }
      // Verwende xtermRef statt der closure-Variable
      if (xtermRef.current) {
        // Replace marker with translated text
        const translatedData = data.replace('__TERMINAL_CONNECTED__', tRef.current('terminal.connected'))
        xtermRef.current.write(translatedData)
      } else {
        console.error('[Terminal] xterm instance is null!')
      }
    })

    // Terminal Exit Handler
    window.electronAPI.onTerminalExit(() => {
      console.log('[Terminal] PTY exit event received')
      setIsConnected(false)
      isConnectedRef.current = false
      ptyStartedRef.current = false
      term.writeln(`\r\n\x1b[31m[${tRef.current('terminal.ended')}]\x1b[0m`)
    })

    // Terminal Error Handler - nur einmal anzeigen
    window.electronAPI.onTerminalError((error: string) => {
      console.error('[Terminal] Error event received:', error)
      setIsConnected(false)
      isConnectedRef.current = false
      ptyStartedRef.current = false

      // Nutzer hat den Start im Freigabedialog abgelehnt: jedes Mal anzeigen, ↻ fragt erneut
      if (error === TERMINAL_DECLINED) {
        term.writeln(`\r\n\x1b[33m[${tRef.current('terminal.declined')}]\x1b[0m`)
        return
      }

      // Fehler nur einmal anzeigen
      if (errorShownRef.current) return
      errorShownRef.current = true

      // Benutzerfreundliche Fehlermeldung
      if (error.includes('posix_spawnp')) {
        term.writeln('\r\n\x1b[33m┌─────────────────────────────────────────┐\x1b[0m')
        term.writeln(`\x1b[33m│\x1b[0m  ${tRef.current('terminal.couldNotStart').padEnd(38)} \x1b[33m│\x1b[0m`)
        term.writeln('\x1b[33m│\x1b[0m                                         \x1b[33m│\x1b[0m')
        term.writeln(`\x1b[33m│\x1b[0m  ${tRef.current('terminal.devLimited').substring(0, 38).padEnd(38)} \x1b[33m│\x1b[0m`)
        term.writeln('\x1b[33m│\x1b[0m                                         \x1b[33m│\x1b[0m')
        term.writeln(`\x1b[33m│\x1b[0m  ${tRef.current('terminal.useExternal').padEnd(38)} \x1b[33m│\x1b[0m`)
        term.writeln('\x1b[33m└─────────────────────────────────────────┘\x1b[0m')
      } else {
        term.writeln(`\r\n\x1b[31m[${tRef.current('terminal.error')}: ${error}]\x1b[0m`)
      }
    })

    // Daten zum Terminal senden
    term.onData((data) => {
      console.log('[Terminal] Sending user input to PTY, length:', data.length)
      window.electronAPI.terminalWrite(data)
    })

    // PTY erst starten, wenn das Panel sichtbar ist (Listener sind jetzt bereit). Ist es beim
    // Mount verborgen, startet der Wiedereröffnen-Effekt die Shell beim ersten Öffnen.
    if (visibleRef.current) {
      console.log('[Terminal] Listeners ready, starting PTY...')
      startPty()
    }

    // Focus setzen nach kurzer Verzögerung
    setTimeout(() => {
      term.focus()
    }, 200)

    // Terminal-Größe anpassen
    term.onResize(({ cols, rows }) => {
      window.electronAPI.terminalResize(cols, rows)
    })

    // Resize Observer
    const resizeObserver = new ResizeObserver(() => {
      fitAddon.fit()
    })
    resizeObserver.observe(terminalRef.current)

    return () => {
      resizeObserver.disconnect()
    }
  }, [])

  // Wiedereröffnen: PTY neu starten wenn nötig
  useEffect(() => {
    // Prüfen ob Terminal gerade geöffnet wurde (war vorher geschlossen)
    if (visible && !wasVisibleRef.current && xtermRef.current && !isConnected) {
      console.log('Terminal wiedereröffnet und nicht verbunden - starte PTY...')
      startPty()
    }
    wasVisibleRef.current = visible

    // Fit anpassen und Focus setzen wenn sichtbar wird
    if (visible && fitAddonRef.current) {
      setTimeout(() => {
        fitAddonRef.current?.fit()
        // Focus auf Terminal setzen damit Tastatureingaben funktionieren
        xtermRef.current?.focus()
      }, 50)
    }
  }, [visible, isConnected])

  // Fit bei Höhenänderung
  useEffect(() => {
    if (visible && fitAddonRef.current) {
      setTimeout(() => fitAddonRef.current?.fit(), 50)
    }
  }, [height])

  // Cleanup bei Unmount
  useEffect(() => {
    return () => {
      window.electronAPI.terminalDestroy()
      if (xtermRef.current) {
        xtermRef.current.dispose()
        xtermRef.current = null
      }
    }
  }, [])

  // Resize handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    resizingRef.current = true
    startYRef.current = e.clientY
    startHeightRef.current = height
    document.body.style.cursor = 'ns-resize'
    document.body.style.userSelect = 'none'
  }

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!resizingRef.current) return
      const delta = startYRef.current - e.clientY
      const newHeight = Math.max(150, Math.min(window.innerHeight * 0.8, startHeightRef.current + delta))
      setHeight(newHeight)
    }

    const handleMouseUp = () => {
      if (resizingRef.current) {
        resizingRef.current = false
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
        fitAddonRef.current?.fit()
      }
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [])

  // Manueller Neustart
  const handleRestart = () => {
    console.log('Manual restart requested')
    // Reset terminal state: disable mouse tracking modes and clear screen
    // This prevents garbled escape sequences after restarting from programs
    // like opencode/claude that enable mouse tracking
    xtermRef.current?.write('\x1b[?1000l\x1b[?1002l\x1b[?1003l\x1b[?1006l')
    xtermRef.current?.reset()
    ptyStartedRef.current = false
    startPty(true)
  }

  // Statt null zurückzugeben, verstecken wir das Terminal mit CSS
  // So bleibt xterm an das DOM angehängt und funktioniert weiter
  return (
    <div className="terminal-container" style={{ height, display: visible ? 'flex' : 'none' }}>
      <div className="terminal-resize-handle" onMouseDown={handleMouseDown} />
      <div className="terminal-header">
        <span className="terminal-title">
          Terminal {!isConnected && <span style={{ color: '#f44747' }}>({t('terminal.disconnected')})</span>}
        </span>
        <div className="terminal-actions">
          <button
            className="btn-icon"
            onClick={handleRestart}
            title={t('terminal.restart')}
          >
            ↻
          </button>
          <button
            className="btn-icon"
            onClick={() => {
              if (vaultPath) {
                // `;` statt `&&` — funktioniert in bash/zsh UND PowerShell (5.1 kennt kein `&&`)
                window.electronAPI.terminalWrite(`cd "${vaultPath}"; clear\n`)
              }
            }}
            title={t('terminal.goToVault')}
          >
            📁
          </button>
          <button
            className="btn-icon"
            onClick={() => {
              if (availableTool) {
                let command = availableTool
                if (availableTool.startsWith('wsl ') && vaultPath) {
                  // wsl.exe übersetzt den Windows-Pfad nach /mnt/<drive>/… —
                  // so startet das Tool direkt im Vault statt im WSL-Home
                  command = `wsl --cd "${vaultPath}" ${availableTool.slice(4)}`
                }
                window.electronAPI.terminalWrite(command + '\n')
              }
            }}
            disabled={!availableTool && toolChecked}
            title={availableTool
              ? `${t('terminal.startAiTool')} (${availableTool})`
              : t('terminal.noAiTool')}
          >
            🤖
          </button>
          <button className="btn-icon" onClick={onToggle} title={t('terminal.close')}>
            ✕
          </button>
        </div>
      </div>
      <div
        className="terminal-content"
        ref={terminalRef}
        onClick={() => xtermRef.current?.focus()}
      />
    </div>
  )
}
