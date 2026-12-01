import { describe, it, expect } from 'vitest'
import { updateModeFor } from './updateMode'

describe('updateModeFor', () => {
  it('macOS aktualisiert sich selbst', () => {
    expect(updateModeFor('darwin', {})).toBe('auto')
  })

  it('Windows-Setup aktualisiert sich selbst', () => {
    expect(updateModeFor('win32', {})).toBe('auto')
  })

  it('portable Windows-Fassung bleibt beim Hinweis auf die Release-Seite', () => {
    expect(updateModeFor('win32', { PORTABLE_EXECUTABLE_DIR: 'D:\\USB' })).toBe('manual')
  })

  it('leere Portable-Variable zählt nicht als portable', () => {
    expect(updateModeFor('win32', { PORTABLE_EXECUTABLE_DIR: '  ' })).toBe('auto')
  })

  it('Linux bleibt manuell', () => {
    expect(updateModeFor('linux', {})).toBe('manual')
  })
})
