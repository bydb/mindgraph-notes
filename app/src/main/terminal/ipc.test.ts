// Terminal-Sperre (Security-Audit 03.12.2026): Vorher genügten terminalCreate + terminalWrite aus
// dem Renderer für eine Shell ohne Sandbox — ohne Absenderprüfung und ohne Rückfrage (real
// nachgestellt per DevTools-Protokoll). Diese Tests halten fest: fremde Absender werden ignoriert,
// ohne Freigabe startet keine Shell, die Freigabe gilt pro Sitzung, und schreiben darf nur der
// Absender, der die Shell angelegt hat.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const handlers = vi.hoisted(() => new Map<string, (...args: unknown[]) => unknown>())
vi.mock('electron', () => ({
  ipcMain: { on: (ch: string, fn: (...args: unknown[]) => unknown) => handlers.set(ch, fn) },
  dialog: { showMessageBox: vi.fn() },
  BrowserWindow: { fromWebContents: () => null }
}))

import { registerTerminalIpc, resetTerminalStateForTests } from './ipc'
import { TERMINAL_DECLINED } from '../../shared/terminal'

type FakeEvent = { sender: { id: number; isDestroyed: () => boolean; send: ReturnType<typeof vi.fn> }; trusted: boolean }

function ev(id: number, trusted = true): FakeEvent {
  return { sender: { id, isDestroyed: () => false, send: vi.fn() }, trusted }
}

function setup(answer: boolean | (() => Promise<boolean>)) {
  handlers.clear()
  resetTerminalStateForTests()
  const fakePty = { pid: 1, write: vi.fn(), resize: vi.fn(), kill: vi.fn(), onData: vi.fn(), onExit: vi.fn() }
  const spawn = vi.fn(() => fakePty)
  const confirm = vi.fn(typeof answer === 'function' ? answer : async () => answer)
  registerTerminalIpc({
    getMainWindow: () => null,
    isQuitting: () => false,
    getPty: async () => ({ spawn }) as unknown as typeof import('node-pty'),
    isTrustedSender: (e) => (e as unknown as FakeEvent).trusted,
    confirmTerminalStart: confirm
  })
  const call = async (ch: string, e: FakeEvent, ...args: unknown[]) => { await handlers.get(ch)!(e, ...args) }
  return { spawn, confirm, fakePty, call }
}

describe('Terminal-IPC-Sperre', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }) })

  it('ignoriert terminal-create von einem fremden Absender, ohne Dialog', async () => {
    const t = setup(true)
    await t.call('terminal-create', ev(1, false), '/tmp')
    expect(t.confirm).not.toHaveBeenCalled()
    expect(t.spawn).not.toHaveBeenCalled()
  })

  it('startet keine Shell, wenn der Nutzer ablehnt, und meldet das dem Renderer', async () => {
    const t = setup(false)
    const e = ev(1)
    await t.call('terminal-create', e, '/tmp')
    expect(t.confirm).toHaveBeenCalledOnce()
    expect(t.spawn).not.toHaveBeenCalled()
    expect(e.sender.send).toHaveBeenCalledWith('terminal-error', TERMINAL_DECLINED)
  })

  it('startet nach Freigabe und fragt in derselben Sitzung nicht erneut', async () => {
    const t = setup(true)
    await t.call('terminal-create', ev(1), '/tmp')
    vi.setSystemTime(Date.now() + 1000) // Debounce (500 ms) überspringen
    await t.call('terminal-create', ev(1), '/tmp')
    expect(t.confirm).toHaveBeenCalledOnce()
    expect(t.spawn).toHaveBeenCalledTimes(2)
  })

  it('fragt nach einer Ablehnung beim nächsten Versuch erneut', async () => {
    let n = 0
    const t = setup(async () => ++n === 2)
    await t.call('terminal-create', ev(1), '/tmp')
    vi.setSystemTime(Date.now() + 1000)
    await t.call('terminal-create', ev(1), '/tmp')
    expect(t.confirm).toHaveBeenCalledTimes(2)
    expect(t.spawn).toHaveBeenCalledOnce()
  })

  it('wertet einen fehlgeschlagenen Dialog als Ablehnung', async () => {
    const t = setup(async () => { throw new Error('kein Fenster') })
    await t.call('terminal-create', ev(1), '/tmp')
    expect(t.spawn).not.toHaveBeenCalled()
  })

  it('lässt nur den Absender schreiben, der die Shell angelegt hat', async () => {
    const t = setup(true)
    await t.call('terminal-create', ev(1), '/tmp')
    await t.call('terminal-write', ev(2), 'touch /tmp/x\n')
    await t.call('terminal-write', ev(1, false), 'touch /tmp/x\n')
    expect(t.fakePty.write).not.toHaveBeenCalled()
    await t.call('terminal-write', ev(1), 'ls\n')
    expect(t.fakePty.write).toHaveBeenCalledWith('ls\n')
  })

  it('ignoriert terminal-write, solange keine Shell freigegeben wurde', async () => {
    const t = setup(false)
    await t.call('terminal-create', ev(1), '/tmp')
    await t.call('terminal-write', ev(1), 'ls\n')
    expect(t.fakePty.write).not.toHaveBeenCalled()
  })

  it('lässt fremde Absender die Shell nicht beenden', async () => {
    const t = setup(true)
    await t.call('terminal-create', ev(1), '/tmp')
    await t.call('terminal-destroy', ev(2))
    expect(t.fakePty.kill).not.toHaveBeenCalled()
    await t.call('terminal-destroy', ev(1))
    expect(t.fakePty.kill).toHaveBeenCalledOnce()
  })
})
