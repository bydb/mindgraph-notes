import { describe, expect, it } from 'vitest'
import { INITIAL_UPDATE_STATE, type UpdatePhase, type UpdateState } from './updateFlow'
import { nativeUpdateDialog } from './updateNativeDialog'

const dialog = (over: Partial<UpdateState>, platform = 'darwin', language: 'de' | 'en' = 'de') =>
  nativeUpdateDialog({ state: { ...INITIAL_UPDATE_STATE, version: '1.4.42', ...over }, language, currentVersion: '1.4.41', platform })

describe('nativeUpdateDialog', () => {
  it('bietet bei bereitliegendem Update den Neustart an', () => {
    const d = dialog({ phase: 'ready' })
    expect(d.primary).toBe('install')
    expect(d.buttons).toEqual(['Jetzt neu starten', 'Später'])
    expect(d.message).toContain('1.4.42')
  })
  it('sagt unter Windows die Rückfrage nach Administratorrechten an', () => {
    expect(dialog({ phase: 'ready' }, 'win32').detail).toMatch(/Administratorrechten/)
    expect(dialog({ phase: 'ready' }, 'darwin').detail).not.toMatch(/Administratorrechten/)
  })
  it('lädt nur auf Befehl', () => {
    expect(dialog({ phase: 'available' }).primary).toBe('download')
  })
  it('führt ohne Selbst-Update auf die Release-Seite', () => {
    expect(dialog({ phase: 'manual', manualReason: 'platform' }).primary).toBe('release-page')
    expect(dialog({ phase: 'installerFailed', manualReason: 'installer-failed' }).detail).toMatch(/Installer/)
  })
  it('nennt bei Fehlern den Grund', () => {
    expect(dialog({ phase: 'error', errorReason: 'offline' }).detail).toMatch(/Internet/)
    expect(dialog({ phase: 'error', errorReason: null }).detail).toMatch(/Protokoll/)
  })
  it('nennt die installierte Version, wenn alles aktuell ist', () => {
    expect(dialog({ phase: 'upToDate' }).detail).toContain('1.4.41')
  })
  it('hat für jede Phase einen Text ohne offene Platzhalter, in beiden Sprachen', () => {
    const phases: UpdatePhase[] = [
      'idle', 'checking', 'upToDate', 'available', 'downloading', 'verifying', 'ready', 'restarting',
      'error', 'manual', 'installerFailed', 'disabledByAdmin'
    ]
    for (const language of ['de', 'en'] as const) {
      for (const phase of phases) {
        const d = dialog({ phase }, 'darwin', language)
        expect(d.message).toBeTruthy()
        expect(d.buttons.length).toBeGreaterThan(0)
        expect(`${d.message}${d.detail}`).not.toMatch(/\{(version|current)\}/)
      }
    }
  })
})
