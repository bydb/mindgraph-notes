// Absicherung gegen einen abstürzenden Update-Installer (15.12.2026).
//
// Unter macOS übergibt electron-updater ein geladenes Update sofort an den eingebauten
// Installer (Squirrel). Der konnte sein Entpack-Programm nicht starten, sobald der Main-Prozess
// mehr als rund 10 240 Dateien offen hielt (Dateiüberwachung eines großen Vaults), und riss die
// App etwa anderthalb Minuten nach JEDEM Start mit — das geladene Update blieb liegen, der
// nächste Start versuchte es erneut. Hintergrund: .claude/rules/release-signing.md.
//
// Deshalb merkt sich die App die Übergabe in einer kleinen Datei im Profil:
//   - 'started'  steht ab dem Moment der Übergabe. Meldet der Installer Erfolg, wird die Datei
//                gelöscht; beendet der Nutzer die App vorher regulär, ebenfalls.
//   - 'failed'   der Installer hat selbst einen Fehler gemeldet.
// Liegt beim nächsten Start noch ein Vermerk, endete die Übergabe nicht sauber (Absturz oder
// Fehler). Dann wird der Installer nicht wieder angestoßen, die App bietet den Download an.
//
// Der Vermerk gilt nur für dieselbe App-Version UND dieselbe Betriebssystem-Version: nach einer
// Installation von Hand oder einem Systemupdate darf der Installer es einmal neu versuchen.

export const UPDATE_HANDOVER_FILE = 'update-handover.json'

export type UpdateHandoverStatus = 'started' | 'failed'

export interface UpdateHandoverState {
  status: UpdateHandoverStatus
  /** Version, die installiert werden sollte. */
  version: string
  /** Version der App, deren Installer die Übergabe bekam. */
  fromVersion: string
  osVersion: string
  at: string
}

export function parseUpdateHandover(raw: string | null | undefined): UpdateHandoverState | null {
  if (!raw) return null
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!data || typeof data !== 'object') return null
  const d = data as Record<string, unknown>
  if (d.status !== 'started' && d.status !== 'failed') return null
  if (typeof d.fromVersion !== 'string' || !d.fromVersion) return null
  if (typeof d.osVersion !== 'string' || !d.osVersion) return null
  return {
    status: d.status,
    version: typeof d.version === 'string' ? d.version : '',
    fromVersion: d.fromVersion,
    osVersion: d.osVersion,
    at: typeof d.at === 'string' ? d.at : ''
  }
}

/** true: Die letzte Übergabe endete nicht sauber — den Installer nicht wieder anstoßen. */
export function shouldSkipInstaller(
  state: UpdateHandoverState | null,
  currentVersion: string,
  osVersion: string
): boolean {
  if (!state) return false
  return state.fromVersion === currentVersion && state.osVersion === osVersion
}

export function releasePageUrl(version: string): string {
  return `https://github.com/bydb/mindgraph-notes/releases/tag/v${version}`
}
