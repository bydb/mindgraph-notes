import { describe, expect, it } from 'vitest'
import { parseUpdateHandover, releasePageUrl, shouldSkipInstaller, type UpdateHandoverState } from './updateHandover'

const state = (over: Partial<UpdateHandoverState> = {}): UpdateHandoverState => ({
  status: 'started',
  version: '1.4.33',
  fromVersion: '1.4.32',
  osVersion: '27.2.1',
  at: '2026-12-15T14:24:00.000Z',
  ...over
})

describe('shouldSkipInstaller', () => {
  it('lässt den Installer ohne Vermerk laufen', () => {
    expect(shouldSkipInstaller(null, '1.4.32', '27.2.1')).toBe(false)
  })

  it('überspringt nach einer Übergabe, die nie zu Ende kam (Absturz)', () => {
    expect(shouldSkipInstaller(state(), '1.4.32', '27.2.1')).toBe(true)
  })

  it('überspringt nach einem gemeldeten Installer-Fehler', () => {
    expect(shouldSkipInstaller(state({ status: 'failed' }), '1.4.32', '27.2.1')).toBe(true)
  })

  it('überspringt auch für eine spätere Zielversion — der Installer ist derselbe', () => {
    expect(shouldSkipInstaller(state({ version: '1.4.33' }), '1.4.32', '27.2.1')).toBe(true)
  })

  it('versucht es nach einer Installation von Hand neu', () => {
    expect(shouldSkipInstaller(state(), '1.4.33', '27.2.1')).toBe(false)
  })

  it('versucht es nach einem Systemupdate neu', () => {
    expect(shouldSkipInstaller(state(), '1.4.32', '27.2.2')).toBe(false)
  })
})

describe('parseUpdateHandover', () => {
  it('liest einen gültigen Vermerk', () => {
    expect(parseUpdateHandover(JSON.stringify(state()))).toEqual(state())
  })

  it('verwirft Unlesbares, statt Updates dauerhaft zu sperren', () => {
    expect(parseUpdateHandover(null)).toBeNull()
    expect(parseUpdateHandover('')).toBeNull()
    expect(parseUpdateHandover('{kaputt')).toBeNull()
    expect(parseUpdateHandover('"text"')).toBeNull()
    expect(parseUpdateHandover(JSON.stringify({ ...state(), status: 'done' }))).toBeNull()
    expect(parseUpdateHandover(JSON.stringify({ status: 'started', osVersion: '27.2.1' }))).toBeNull()
    expect(parseUpdateHandover(JSON.stringify({ status: 'started', fromVersion: '1.4.32' }))).toBeNull()
  })
})

describe('releasePageUrl', () => {
  it('zeigt auf die Release-Seite der Version', () => {
    expect(releasePageUrl('1.4.33')).toBe('https://github.com/bydb/mindgraph-notes/releases/tag/v1.4.33')
  })
})
