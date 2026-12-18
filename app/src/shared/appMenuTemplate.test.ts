import { describe, expect, it } from 'vitest'
import {
  CLOSE_WINDOW_ACCELERATOR,
  buildAppMenuTemplate,
  flattenMenu,
  isBlockedInCaptureWindow,
  type MenuEntry,
  type MenuPlatform
} from './appMenuTemplate'

const build = (platform: MenuPlatform, language: 'de' | 'en' = 'de'): MenuEntry[] =>
  buildAppMenuTemplate({ platform, language, appName: 'MindGraph Notes' })
const roles = (entries: MenuEntry[]): string[] => flattenMenu(entries).map(e => e.role).filter((r): r is NonNullable<MenuEntry['role']> => !!r)

const PLATFORMS: MenuPlatform[] = ['darwin', 'win32', 'linux']

describe('Anwendungsmenü: was nie fehlen darf', () => {
  it.each(PLATFORMS)('%s: Bearbeiten-Rollen (unter macOS hängen ⌘C/⌘V/⌘X/⌘Z/⌘A daran)', platform => {
    const r = roles(build(platform))
    for (const role of ['undo', 'redo', 'cut', 'copy', 'paste', 'pasteAndMatchStyle', 'delete', 'selectAll']) {
      expect(r).toContain(role)
    }
  })
  it.each(PLATFORMS)('%s: Zoom, Vollbild, Neu laden und Entwicklerwerkzeuge', platform => {
    const r = roles(build(platform))
    for (const role of ['resetZoom', 'zoomIn', 'zoomOut', 'togglefullscreen', 'reload', 'forceReload', 'toggleDevTools']) {
      expect(r).toContain(role)
    }
  })
  it.each(PLATFORMS)('%s: Beenden und „Nach Updates suchen …“ genau einmal', platform => {
    const flat = flattenMenu(build(platform))
    expect(flat.filter(e => e.role === 'quit')).toHaveLength(1)
    expect(flat.filter(e => e.action === 'check-updates')).toHaveLength(1)
  })
  it.each(PLATFORMS)('%s: ⌘W/Ctrl+W bleibt beim Tab — Fenster schließen liegt auf Umschalt', platform => {
    const close = flattenMenu(build(platform)).filter(e => e.role === 'close')
    expect(close).toHaveLength(1)
    expect(close[0].accelerator).toBe(CLOSE_WINDOW_ACCELERATOR)
    expect(CLOSE_WINDOW_ACCELERATOR).toMatch(/Shift/)
  })
  it.each(PLATFORMS)('%s: jeder Eintrag ist beschriftet, keine Sammelrolle', platform => {
    for (const entry of flattenMenu(build(platform))) {
      if (entry.type === 'separator') continue
      expect(entry.label, JSON.stringify(entry)).toBeTruthy()
      expect(entry.label).not.toMatch(/\{app\}/)
      expect(['editMenu', 'viewMenu', 'windowMenu', 'fileMenu', 'appMenu']).not.toContain(entry.role as string)
    }
  })
})

describe('Anwendungsmenü: macOS', () => {
  const menu = build('darwin')
  it('führt „Nach Updates suchen …“ im App-Menü direkt unter „Über“', () => {
    const app = menu[0].submenu ?? []
    expect(menu[0].label).toBe('MindGraph Notes')
    expect(app[0].role).toBe('about')
    expect(app[1].action).toBe('check-updates')
  })
  it('hat Dienste, Ausblenden, Andere ausblenden, Alle einblenden', () => {
    const r = roles(menu)
    for (const role of ['services', 'hide', 'hideOthers', 'unhide']) expect(r).toContain(role)
  })
  it('hat Rechtschreibung, Ersetzungen und Sprachausgabe (das Kontextmenü hat sie nicht)', () => {
    const r = roles(menu)
    for (const role of [
      'showSubstitutions', 'toggleSpellChecker', 'toggleSmartQuotes', 'toggleSmartDashes', 'toggleTextReplacement',
      'startSpeaking', 'stopSpeaking'
    ]) expect(r).toContain(role)
  })
  it('hat das Fenster-Menü mit Minimieren, Zoomen, Alle nach vorn', () => {
    const r = roles(menu)
    for (const role of ['minimize', 'zoom', 'front']) expect(r).toContain(role)
  })
})

describe('Anwendungsmenü: Windows und Linux', () => {
  it.each(['win32', 'linux'] as const)('%s: „Nach Updates suchen …“ steht unter Hilfe', platform => {
    const menu = build(platform)
    const help = menu.find(m => m.role === 'help')
    expect(help?.submenu?.some(e => e.action === 'check-updates')).toBe(true)
  })
  it.each(['win32', 'linux'] as const)('%s: keine Rollen, die es nur unter macOS gibt', platform => {
    const r = roles(build(platform))
    for (const role of ['services', 'hide', 'hideOthers', 'unhide', 'startSpeaking', 'front', 'zoom', 'showSubstitutions']) {
      expect(r).not.toContain(role)
    }
  })
})

describe('Anwendungsmenü: Sprache', () => {
  it('folgt der App-Sprache', () => {
    expect(flattenMenu(build('darwin', 'de')).find(e => e.action === 'check-updates')?.label).toBe('Nach Updates suchen …')
    expect(flattenMenu(build('darwin', 'en')).find(e => e.action === 'check-updates')?.label).toBe('Check for Updates …')
    expect(flattenMenu(build('win32', 'en')).find(e => e.role === 'copy')?.label).toBe('Copy')
  })
  it('hat in beiden Sprachen dieselbe Form', () => {
    const shape = (m: MenuEntry[]): string => JSON.stringify(flattenMenu(m).map(e => [e.type, e.role, e.action, e.accelerator]))
    for (const platform of PLATFORMS) expect(shape(build(platform, 'de'))).toBe(shape(build(platform, 'en')))
  })
})

describe('isBlockedInCaptureWindow', () => {
  const key = (k: string, mod: Partial<{ control: boolean; meta: boolean; alt: boolean; type: string }> = {}) =>
    isBlockedInCaptureWindow({ type: 'keyDown', key: k, control: false, meta: false, alt: false, ...mod })
  it('sperrt Zoom und Neuladen', () => {
    for (const k of ['r', 'R', '+', '=', '-', '0']) {
      expect(key(k, { meta: true })).toBe(true)
      expect(key(k, { control: true })).toBe(true)
    }
    expect(key('F5')).toBe(true)
  })
  it('lässt Tippen und die übrigen Kürzel durch', () => {
    expect(key('r')).toBe(false)
    expect(key('0')).toBe(false)
    expect(key('v', { meta: true })).toBe(false)
    expect(key('Enter', { meta: true })).toBe(false)
    expect(key('r', { meta: true, type: 'keyUp' })).toBe(false)
  })
})
