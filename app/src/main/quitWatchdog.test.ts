import { spawn, spawnSync } from 'child_process'
import { describe, expect, it, vi } from 'vitest'
import { armQuitWatchdog, registerQuitWatchdog, QUIT_WATCHDOG_SCRIPT, QUIT_WATCHDOG_SECONDS } from './quitWatchdog'

const alive = (pid: number): boolean => {
  try { process.kill(pid, 0); return true } catch { return false }
}
const wait = (ms: number): Promise<void> => new Promise(r => setTimeout(r, ms))
const posix = process.platform === 'darwin' || process.platform === 'linux'

describe('armQuitWatchdog', () => {
  it('startet unter macOS einen losgelösten Wächter mit PID und Frist als Argumenten', () => {
    const spawnDetached = vi.fn()
    expect(armQuitWatchdog({ platform: 'darwin', pid: 4242, spawnDetached })).toBe(true)
    expect(spawnDetached).toHaveBeenCalledWith('/bin/sh', ['-c', QUIT_WATCHDOG_SCRIPT, 'mindgraph-quit-watchdog', '4242', String(QUIT_WATCHDOG_SECONDS)])
    expect(QUIT_WATCHDOG_SCRIPT).not.toContain('4242')
  })

  it('tut unter Windows und Linux nichts', () => {
    const spawnDetached = vi.fn()
    expect(armQuitWatchdog({ platform: 'win32', pid: 4242, spawnDetached })).toBe(false)
    expect(armQuitWatchdog({ platform: 'linux', pid: 4242, spawnDetached })).toBe(false)
    expect(spawnDetached).not.toHaveBeenCalled()
  })

  it('weist unbrauchbare PIDs und Fristen ab und wirft nie', () => {
    const spawnDetached = vi.fn()
    expect(armQuitWatchdog({ platform: 'darwin', pid: 1, spawnDetached })).toBe(false)
    expect(armQuitWatchdog({ platform: 'darwin', pid: 4242, seconds: 0, spawnDetached })).toBe(false)
    expect(spawnDetached).not.toHaveBeenCalled()
    expect(armQuitWatchdog({ platform: 'darwin', pid: 4242, spawnDetached: () => { throw new Error('kein sh') } })).toBe(false)
  })

  it('wird erst beim Ereignis quit scharf', () => {
    const on = vi.fn()
    registerQuitWatchdog({ on })
    expect(on).toHaveBeenCalledTimes(1)
    expect(on.mock.calls[0][0]).toBe('quit')
  })
})

describe.runIf(posix)('Wächter-Programm an echten Prozessen', () => {
  it('beendet einen Prozess, der nach der Frist noch lebt', async () => {
    const victim = spawn('/bin/sleep', ['30'], { stdio: 'ignore' })
    try {
      const r = spawnSync('/bin/sh', ['-c', QUIT_WATCHDOG_SCRIPT, 'test', String(victim.pid), '1'])
      expect(r.status).toBe(0)
      await wait(200)
      expect(alive(victim.pid!)).toBe(false)
    } finally {
      victim.kill('SIGKILL')
    }
  })

  it('lässt einen Prozess in Ruhe, der sich rechtzeitig selbst beendet hat', () => {
    const gone = spawnSync('/bin/sh', ['-c', 'exit 0'])
    expect(gone.status).toBe(0)
    // Die PID gibt es nicht mehr: der Wächter endet sofort, ohne zu warten und ohne etwas zu beenden.
    const started = Date.now()
    const r = spawnSync('/bin/sh', ['-c', QUIT_WATCHDOG_SCRIPT, 'test', String(gone.pid), '5'])
    expect(r.status).toBe(0)
    expect(Date.now() - started).toBeLessThan(3000)
  })

  it('beendet keinen anderen Prozess, der die Nummer inzwischen trägt', async () => {
    // Nachgestellt über eine abweichende Startzeit: das Programm vergleicht gegen einen festen Wert.
    const other = spawn('/bin/sleep', ['30'], { stdio: 'ignore' })
    try {
      const script = QUIT_WATCHDOG_SCRIPT.replace('S=$(/bin/ps -o lstart= -p "$1" 2>/dev/null)', 'S="Thu Jan  1 00:00:00 1970"')
      expect(script).not.toBe(QUIT_WATCHDOG_SCRIPT)
      spawnSync('/bin/sh', ['-c', script, 'test', String(other.pid), '1'])
      await wait(200)
      expect(alive(other.pid!)).toBe(true)
    } finally {
      other.kill('SIGKILL')
    }
  })
})
