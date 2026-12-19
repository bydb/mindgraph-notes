// Rückfall, wenn das Hauptfenster hängt (18.12.2026).
//
// Der Update-Dialog lebt im Hauptfenster. Reagiert es nicht, ist der Menüeintrag
// „Nach Updates suchen …“ sonst tot. Dann zeigt der Main denselben Zustand in einem
// Systemdialog — genug, um zu prüfen, zu laden und neu zu starten.
// Hier nur Text und die eine Aktion des ersten Knopfs; gezeigt wird in main/update/ipc.ts.

import type { UpdateErrorReason, UpdateState } from './updateFlow'

export type NativeUpdateAction = 'download' | 'install' | 'release-page' | null

export interface NativeUpdateDialog {
  message: string
  detail: string
  /** Erster Knopf löst `primary` aus, der letzte schließt nur. */
  buttons: string[]
  primary: NativeUpdateAction
}

type Lang = 'de' | 'en'

const T = {
  de: {
    ok: 'OK',
    later: 'Später',
    windowHint: 'Das Hauptfenster reagiert gerade nicht, deshalb erscheint dieser Hinweis hier.',
    upToDate: 'MindGraph Notes ist aktuell.',
    installed: 'Installiert ist Version {current}.',
    available: 'Version {version} ist verfügbar.',
    availableDetail: 'Geladen wird erst auf deinen Befehl.',
    download: 'Jetzt laden',
    loading: 'Version {version} wird geladen.',
    loadingDetail: 'Sobald sie bereitliegt, kannst du über diesen Menüeintrag neu starten.',
    ready: 'Version {version} ist bereit.',
    readyDetailMac: 'Beim Neustart wird sie eingespielt, die App öffnet sich danach von selbst wieder.',
    readyDetailWin:
      'Beim Neustart fragt Windows nach Administratorrechten. Bei „Nein“ bleibt die App geschlossen und die alte Version erhalten.',
    restart: 'Jetzt neu starten',
    manualDetail: 'Diese Fassung aktualisiert sich nicht selbst. Die neue Version liegt auf der Release-Seite.',
    installerFailedDetail:
      'Der eingebaute Installer ist zuletzt gescheitert. Bitte lade die neue Version von der Release-Seite.',
    releasePage: 'Release-Seite öffnen',
    error: 'Die Suche nach Updates ist fehlgeschlagen.',
    disabled: 'Die Suche nach Updates ist abgeschaltet.',
    disabledDetail: 'Das hat die Verwaltung dieses Rechners so eingestellt (MINDGRAPH_DISABLE_UPDATE_CHECK).',
    busy: 'Der Updater arbeitet gerade.',
    reasons: {
      offline: 'Keine Verbindung zum Internet.',
      github: 'GitHub ist nicht erreichbar oder hat die Anfrage abgelehnt.',
      'no-artifact': 'Für diesen Rechner liegt im Release kein passendes Paket.',
      signature: 'Die Prüfung der Signatur ist fehlgeschlagen. Es wurde nichts installiert.',
      unknown: 'Der Grund ist nicht bekannt. Einzelheiten stehen im Protokoll.'
    } as Record<UpdateErrorReason, string>
  },
  en: {
    ok: 'OK',
    later: 'Later',
    windowHint: 'The main window is not responding right now, so this notice appears here.',
    upToDate: 'MindGraph Notes is up to date.',
    installed: 'Version {current} is installed.',
    available: 'Version {version} is available.',
    availableDetail: 'It is only downloaded when you say so.',
    download: 'Download now',
    loading: 'Version {version} is downloading.',
    loadingDetail: 'Once it is ready, you can restart from this menu item.',
    ready: 'Version {version} is ready.',
    readyDetailMac: 'It is installed on restart; the app reopens by itself afterwards.',
    readyDetailWin:
      'On restart Windows asks for administrator rights. If you answer “No”, the app stays closed and the old version remains.',
    restart: 'Restart now',
    manualDetail: 'This edition does not update itself. The new version is on the release page.',
    installerFailedDetail: 'The built-in installer failed last time. Please download the new version from the release page.',
    releasePage: 'Open release page',
    error: 'Checking for updates failed.',
    disabled: 'Checking for updates is switched off.',
    disabledDetail: 'The administration of this computer has set it that way (MINDGRAPH_DISABLE_UPDATE_CHECK).',
    busy: 'The updater is busy.',
    reasons: {
      offline: 'No connection to the internet.',
      github: 'GitHub cannot be reached or rejected the request.',
      'no-artifact': 'The release contains no matching package for this computer.',
      signature: 'Verifying the signature failed. Nothing was installed.',
      unknown: 'The reason is not known. Details are in the log.'
    } as Record<UpdateErrorReason, string>
  }
}

export function nativeUpdateDialog(input: {
  state: UpdateState
  language: Lang
  currentVersion: string
  platform: string
}): NativeUpdateDialog {
  const t = T[input.language] ?? T.de
  const { state } = input
  const fill = (text: string): string =>
    text.replace('{version}', state.version ?? '').replace('{current}', input.currentVersion)
  const withHint = (detail: string): string => `${fill(detail)}\n\n${t.windowHint}`

  switch (state.phase) {
    case 'upToDate':
      return { message: t.upToDate, detail: withHint(t.installed), buttons: [t.ok], primary: null }
    case 'available':
      return { message: fill(t.available), detail: withHint(t.availableDetail), buttons: [t.download, t.later], primary: 'download' }
    case 'downloading':
    case 'verifying':
      return { message: fill(t.loading), detail: withHint(t.loadingDetail), buttons: [t.ok], primary: null }
    case 'ready':
      return {
        message: fill(t.ready),
        detail: withHint(input.platform === 'win32' ? t.readyDetailWin : t.readyDetailMac),
        buttons: [t.restart, t.later],
        primary: 'install'
      }
    case 'manual':
    case 'installerFailed':
      return {
        message: fill(t.available),
        detail: withHint(state.manualReason === 'installer-failed' ? t.installerFailedDetail : t.manualDetail),
        buttons: [t.releasePage, t.later],
        primary: 'release-page'
      }
    case 'error':
      return { message: t.error, detail: withHint(t.reasons[state.errorReason ?? 'unknown']), buttons: [t.ok], primary: null }
    case 'disabledByAdmin':
      return { message: t.disabled, detail: t.disabledDetail, buttons: [t.ok], primary: null }
    default:
      return { message: t.busy, detail: t.windowHint, buttons: [t.ok], primary: null }
  }
}
