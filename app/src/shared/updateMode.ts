// Welche Fassung kann sich selbst aktualisieren?
//
// - macOS (DMG/ZIP) und das Windows-Setup (NSIS) laden Updates über electron-updater
//   im Hintergrund und installieren sie beim Neustart.
// - Die portable Windows-.exe installiert nichts; electron-updater kann sie nicht
//   ersetzen. Sie erkennt man an PORTABLE_EXECUTABLE_DIR, das ihr Starter setzt.
// - Linux (AppImage/deb/snap) bleibt beim Hinweis auf die Release-Seite.
//
// Bei 'manual' öffnet die App die Release-Seite wie bisher.

export type UpdateMode = 'auto' | 'manual'

export function updateModeFor(
  platform: string,
  env: Record<string, string | undefined>
): UpdateMode {
  if (platform === 'darwin') return 'auto'
  if (platform === 'win32') {
    return (env.PORTABLE_EXECUTABLE_DIR ?? '').trim() ? 'manual' : 'auto'
  }
  return 'manual'
}
