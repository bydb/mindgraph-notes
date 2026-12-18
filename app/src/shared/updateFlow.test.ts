import { describe, expect, it } from 'vitest'
import {
  INITIAL_UPDATE_STATE,
  bannerKey,
  bannerVisible,
  canCheck,
  compareVersions,
  reduceUpdate,
  shouldAutoDownload,
  shouldRunStartupCheck,
  type UpdateEvent,
  type UpdateState
} from './updateFlow'

const run = (events: UpdateEvent[], from: UpdateState = INITIAL_UPDATE_STATE): UpdateState =>
  events.reduce(reduceUpdate, from)

const found: UpdateEvent = {
  type: 'check-available',
  version: '1.4.42',
  notes: { format: 'html', text: '<p>Neu</p>' },
  security: false,
  releaseUrl: 'https://example.invalid/v1.4.42'
}

describe('reduceUpdate: Prüfung', () => {
  it('meldet eine neue Version, ohne zu laden', () => {
    const s = run([{ type: 'check-started' }, found])
    expect(s.phase).toBe('available')
    expect(s.version).toBe('1.4.42')
    expect(s.percent).toBeNull()
  })
  it('meldet „aktuell“', () => {
    expect(run([{ type: 'check-started' }, { type: 'check-up-to-date' }]).phase).toBe('upToDate')
  })
  it('nennt bei einem Fehler den Grund statt „kein Update“', () => {
    const s = run([{ type: 'check-started' }, { type: 'check-failed', reason: 'offline' }])
    expect(s.phase).toBe('error')
    expect(s.errorReason).toBe('offline')
  })
  it('führt Linux und die portable Fassung auf die Release-Seite', () => {
    const s = run([
      { type: 'check-started' },
      { type: 'check-manual', version: '1.4.42', notes: null, security: true, releaseUrl: 'u', reason: 'platform' }
    ])
    expect(s.phase).toBe('manual')
    expect(s.manualReason).toBe('platform')
    expect(s.security).toBe(true)
  })
  it('zeigt die Abschaltung durch die IT als eigenen Zustand', () => {
    expect(run([{ type: 'check-disabled' }]).phase).toBe('disabledByAdmin')
  })
  it('nimmt ein Prüfergebnis nur an, wenn gerade geprüft wird', () => {
    expect(run([found]).phase).toBe('idle')
  })
})

describe('reduceUpdate: laufende Vorgänge werden nicht überschrieben', () => {
  const downloading = run([{ type: 'check-started' }, found, { type: 'download-started', auto: false }])
  it.each(['downloading', 'verifying', 'ready', 'restarting', 'checking'] as const)('keine neue Prüfung in %s', phase => {
    expect(canCheck(phase)).toBe(false)
    const s: UpdateState = { ...downloading, phase }
    expect(reduceUpdate(s, { type: 'check-started' })).toBe(s)
    expect(reduceUpdate(s, { type: 'check-disabled' })).toBe(s)
  })
  it.each(['idle', 'upToDate', 'available', 'error', 'manual', 'installerFailed', 'disabledByAdmin'] as const)(
    'neue Prüfung erlaubt in %s',
    phase => expect(canCheck(phase)).toBe(true)
  )
})

describe('reduceUpdate: Laden', () => {
  const start: UpdateEvent[] = [{ type: 'check-started' }, found, { type: 'download-started', auto: false }]

  it('lädt nur aus „verfügbar“', () => {
    expect(run([{ type: 'download-started', auto: false }]).phase).toBe('idle')
    expect(run(start).phase).toBe('downloading')
  })
  it('zeigt Fortschritt und läuft nie rückwärts', () => {
    const s = run([
      ...start,
      { type: 'download-progress', percent: 41.6, transferred: 10, total: 100 },
      { type: 'download-progress', percent: 12, transferred: 12, total: 100 }
    ])
    expect(s.percent).toBe(42)
    expect(s.transferred).toBe(12)
  })
  it('Windows: geladen heißt bereit', () => {
    expect(run([...start, { type: 'download-finished', needsVerify: false }]).phase).toBe('ready')
  })
  it('macOS: geladen heißt erst „wird geprüft“, bereit erst nach der Meldung des Installers', () => {
    const verifying = run([...start, { type: 'download-finished', needsVerify: true }])
    expect(verifying.phase).toBe('verifying')
    expect(reduceUpdate(verifying, { type: 'restart-requested' }).phase).toBe('verifying')
    expect(reduceUpdate(verifying, { type: 'installer-ready' }).phase).toBe('ready')
  })
  it('springt ohne Fortschrittsereignis von „lädt“ auf „bereit“ (Datei lag schon da)', () => {
    const s = run([...start, { type: 'download-finished', needsVerify: false }])
    expect(s.phase).toBe('ready')
    expect(s.percent).toBe(100)
  })
  it('nennt den Grund, wenn das Laden scheitert', () => {
    const s = run([...start, { type: 'download-failed', reason: 'no-artifact' }])
    expect(s.phase).toBe('error')
    expect(s.errorReason).toBe('no-artifact')
    expect(s.version).toBe('1.4.42')
  })
  it('merkt sich, dass der Main von selbst geladen hat', () => {
    const s = run([{ type: 'check-started' }, { ...found, security: true }, { type: 'download-started', auto: true }])
    expect(s.autoDownloaded).toBe(true)
    expect(s.security).toBe(true)
  })
})

describe('reduceUpdate: Neustart und Installer-Fehler', () => {
  const ready = run([
    { type: 'check-started' },
    found,
    { type: 'download-started', auto: false },
    { type: 'download-finished', needsVerify: true },
    { type: 'installer-ready' }
  ])

  it('startet nur aus „bereit“ neu, und nur einmal', () => {
    const restarting = reduceUpdate(ready, { type: 'restart-requested' })
    expect(restarting.phase).toBe('restarting')
    expect(reduceUpdate(restarting, { type: 'restart-requested' })).toBe(restarting)
  })
  it('kennt den Weg von „startet neu“ zum gescheiterten Installer', () => {
    const s = run([{ type: 'restart-requested' }, { type: 'installer-failed', version: '1.4.42', releaseUrl: 'r' }], ready)
    expect(s.phase).toBe('installerFailed')
    expect(s.releaseUrl).toBe('r')
  })
  it('lässt den Installer-Fehler nicht vom allgemeinen Fehler desselben Vorfalls überschreiben', () => {
    const verifying: UpdateState = { ...ready, phase: 'verifying' }
    const s = run(
      [
        { type: 'installer-failed', version: '1.4.42', releaseUrl: 'r' },
        { type: 'error', reason: 'unknown' }
      ],
      verifying
    )
    expect(s.phase).toBe('installerFailed')
    expect(s.manualReason).toBe('installer-failed')
  })
  it('nimmt eine späte Erfolgsmeldung des Installers nach abgelaufener Frist noch an', () => {
    const failed = reduceUpdate({ ...ready, phase: 'verifying' }, { type: 'installer-failed', version: '1.4.42', releaseUrl: 'r' })
    const late = reduceUpdate(failed, { type: 'installer-ready' })
    expect(late.phase).toBe('ready')
    expect(late.manualReason).toBeNull()
  })
  it('zeigt ein spät gemeldetes Update auch nach erneuter Suche als bereit', () => {
    const late = { type: 'installer-ready', version: '1.4.42', releaseUrl: 'r' } as const
    const manual = { ...INITIAL_UPDATE_STATE, phase: 'manual', version: '1.4.42', manualReason: 'installer-failed', security: true } as const
    const fromManual = reduceUpdate(manual, late)
    expect(fromManual).toMatchObject({ phase: 'ready', version: '1.4.42', manualReason: null, security: true, releaseUrl: 'r' })
    const fromError = reduceUpdate({ ...INITIAL_UPDATE_STATE, phase: 'error', errorReason: 'offline' }, late)
    expect(fromError).toMatchObject({ phase: 'ready', version: '1.4.42', errorReason: null })
    // Eine laufende Prüfung und ein laufender Neustart bleiben unberührt.
    expect(reduceUpdate({ ...INITIAL_UPDATE_STATE, phase: 'checking' }, late).phase).toBe('checking')
    expect(reduceUpdate({ ...INITIAL_UPDATE_STATE, phase: 'restarting' }, late).phase).toBe('restarting')
    // Ohne Version (normale Meldung) gilt weiter nur der direkte Weg.
    expect(reduceUpdate(manual, { type: 'installer-ready' }).phase).toBe('manual')
  })
  it('nimmt einen allgemeinen Fehler nur beim Prüfen durch den Installer und beim Neustart an', () => {
    expect(reduceUpdate({ ...ready, phase: 'restarting' }, { type: 'error', reason: 'signature' }).phase).toBe('error')
    expect(reduceUpdate({ ...ready, phase: 'verifying' }, { type: 'error', reason: 'signature' }).phase).toBe('error')
    expect(reduceUpdate(ready, { type: 'error', reason: 'unknown' })).toBe(ready)
    const available: UpdateState = { ...ready, phase: 'available' }
    expect(reduceUpdate(available, { type: 'error', reason: 'unknown' })).toBe(available)
  })
})

describe('shouldAutoDownload', () => {
  const yes = { security: true, selfUpdating: true, installerSkipped: false, disabledByAdmin: false }
  it('lädt ein Sicherheitsupdate beim Selbst-Updater von selbst', () => expect(shouldAutoDownload(yes)).toBe(true))
  it('lädt ein gewöhnliches Update nie von selbst', () => expect(shouldAutoDownload({ ...yes, security: false })).toBe(false))
  it('nicht unter Linux und in der portablen Fassung', () => expect(shouldAutoDownload({ ...yes, selfUpdating: false })).toBe(false))
  it('nicht nach einem gescheiterten Installer', () => expect(shouldAutoDownload({ ...yes, installerSkipped: true })).toBe(false))
  it('nicht gegen die Abschaltung durch die IT', () => expect(shouldAutoDownload({ ...yes, disabledByAdmin: true })).toBe(false))
})

describe('Hinweisleiste', () => {
  const base: UpdateState = { ...INITIAL_UPDATE_STATE, version: '1.4.42' }
  it('zeigt sich nicht bei „aktuell“, beim Prüfen oder bei Fehlern der stillen Startprüfung', () => {
    for (const phase of ['idle', 'checking', 'upToDate', 'error', 'disabledByAdmin', 'restarting'] as const) {
      expect(bannerVisible({ ...base, phase })).toBe(false)
    }
  })
  it('zeigt sich bei verfügbar, laden, prüfen, bereit und gescheitertem Installer', () => {
    for (const phase of ['available', 'downloading', 'verifying', 'ready', 'installerFailed', 'manual'] as const) {
      expect(bannerVisible({ ...base, phase })).toBe(true)
    }
  })
  it('kommt wieder, wenn aus „verfügbar“ „bereit“ wird', () => {
    expect(bannerKey({ ...base, phase: 'available' })).not.toBe(bannerKey({ ...base, phase: 'ready' }))
    expect(bannerKey({ ...base, phase: 'downloading' })).toBe(bannerKey({ ...base, phase: 'verifying' }))
  })
})

describe('shouldRunStartupCheck', () => {
  it('läuft einmal je Lauf', () => {
    expect(shouldRunStartupCheck('idle', false)).toBe(true)
    expect(shouldRunStartupCheck('idle', true)).toBe(false)
  })
  it('läuft nicht über einen Vorgang hinweg (Fenster neu geladen)', () => {
    expect(shouldRunStartupCheck('downloading', false)).toBe(false)
    expect(shouldRunStartupCheck('available', false)).toBe(false)
  })
})

describe('compareVersions', () => {
  it('vergleicht Zahlen stellenweise', () => {
    expect(compareVersions('1.4.42', '1.4.41')).toBe(1)
    expect(compareVersions('1.4.9', '1.4.10')).toBe(-1)
    expect(compareVersions('v1.5.0', '1.5.0')).toBe(0)
  })
  it('hält die fertige Fassung für neuer als ihre Vorabfassung', () => {
    expect(compareVersions('1.4.41', '1.4.41-beta.1')).toBe(1)
    expect(compareVersions('1.4.41-beta.1', '1.4.41')).toBe(-1)
  })
})
