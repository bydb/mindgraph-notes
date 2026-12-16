// Wächter für das Beenden (16.12.2026).
//
// Auslöser: Nach „Jetzt neu starten“ für ein Update blieb der Hauptprozess unter macOS im letzten
// Schritt des Beendens stehen — Fenster zu, alles gespeichert, aber der Prozess wartete in
// `exit()` auf interne Hilfs-Threads (uv__threadpool_cleanup) und endete auch nach vier Minuten
// nicht. Der Rechner stand dabei unter hoher Speicherlast. Folgen: der Update-Installer wartet
// auf das Prozessende und spielt nichts ein, und weil der Prozess die Instanzsperre des Profils
// hält, beendet sich jeder neue Start sofort wieder — die App „startet nicht“, ohne Meldung.
//
// Der Hänger sitzt hinter dem JavaScript-Teil; ein Timer im Prozess selbst läuft dort nicht mehr.
// Deshalb ein eigener kleiner Prozess: er merkt sich die Startzeit des Hauptprozesses, wartet und
// beendet ihn hart, wenn dann noch DERSELBE Prozess lebt. Beendet sich die App normal, findet er
// nichts vor und tut nichts.
//
// Grenzen: nur macOS (dort beobachtet; unter Linux und Windows nicht gemessen). Scharf erst beim
// Ereignis `quit` — davor kann ein Beenden noch abgebrochen werden, und ein Hänger VOR `quit`
// ist damit nicht abgedeckt.

import { spawn } from 'child_process'

/** So lange darf der Prozess nach `quit` noch leben. Ein normales Beenden braucht weit unter einer Sekunde. */
export const QUIT_WATCHDOG_SECONDS = 10

/**
 * Shell-Programm des Wächters. PID und Wartezeit kommen als Argumente ($1, $2), nie als Text im
 * Programm. Der Vergleich der Startzeit schützt davor, einen fremden Prozess zu treffen, der die
 * Nummer inzwischen bekommen hat; lässt sich die Startzeit nicht lesen, wird nichts beendet.
 */
export const QUIT_WATCHDOG_SCRIPT =
  'S=$(/bin/ps -o lstart= -p "$1" 2>/dev/null); [ -n "$S" ] || exit 0; ' +
  '/bin/sleep "$2"; ' +
  '[ "$(/bin/ps -o lstart= -p "$1" 2>/dev/null)" = "$S" ] && /bin/kill -9 "$1"; exit 0'

export interface QuitWatchdogDeps {
  platform?: NodeJS.Platform
  pid?: number
  seconds?: number
  spawnDetached?: (command: string, args: string[]) => void
}

/** Startet den Wächter. Gibt zurück, ob er gestartet wurde; wirft nie (Beenden darf daran nicht scheitern). */
export function armQuitWatchdog(deps: QuitWatchdogDeps = {}): boolean {
  if ((deps.platform ?? process.platform) !== 'darwin') return false
  const pid = deps.pid ?? process.pid
  const seconds = deps.seconds ?? QUIT_WATCHDOG_SECONDS
  if (!Number.isInteger(pid) || pid <= 1 || !Number.isFinite(seconds) || seconds <= 0) return false
  const run = deps.spawnDetached ?? ((command: string, args: string[]) => {
    // detached + ignore + unref: der Wächter überlebt den Hauptprozess und hält ihn nicht offen.
    spawn(command, args, { detached: true, stdio: 'ignore' }).unref()
  })
  try {
    run('/bin/sh', ['-c', QUIT_WATCHDOG_SCRIPT, 'mindgraph-quit-watchdog', String(pid), String(seconds)])
    return true
  } catch {
    return false
  }
}

/** Meldet den Wächter am Ereignis `quit` an. Nur aus `index.ts` aufrufen, nie beim Import. */
export function registerQuitWatchdog(app: { on(event: 'quit', listener: () => void): unknown }): void {
  app.on('quit', () => { armQuitWatchdog() })
}
