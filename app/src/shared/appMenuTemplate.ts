// Das Anwendungsmenü als Daten (18.12.2026).
//
// Bis dahin setzte die App kein eigenes Menü; es galt Electrons Standardmenü — englisch,
// ohne Eintrag für Updates. Ein eigenes Menü ERSETZT das Standardmenü vollständig, und mit
// ihm jedes Tastenkürzel, das nur dort hing. Unter macOS arbeiten ⌘C/⌘V/⌘X/⌘Z/⌘A in
// Electron überhaupt nur über Menürollen. Deshalb steht hier verbindlich, was drin sein muss;
// der Test hält es fest.
//
// Bewusst so:
// - Einzelrollen mit eigener Beschriftung statt der Sammelrollen (editMenu, viewMenu …):
//   deren Einträge folgen der Systemsprache bzw. sind fest englisch, nicht der App-Sprache.
// - ⌘W / Ctrl+W gehört dem Tab (Renderer, App.tsx). „Fenster schließen“ liegt auf ⇧⌘W.
// - „Neu laden“ und die Entwicklerwerkzeuge bleiben auch in der fertigen App: sie sind der
//   Weg, auf dem der Support an die Konsole kommt — wie bisher im Standardmenü.
// - „Nach Updates suchen …“: macOS im App-Menü unter „Über“, sonst unter Hilfe.
//
// Hier stehen nur Daten. main/appMenu.ts hängt die Klicks an (`action`).

export type MenuLanguage = 'de' | 'en'
export type MenuPlatform = 'darwin' | 'win32' | 'linux'

export type MenuAction = 'check-updates' | 'open-website'

export type MenuRole =
  | 'about' | 'services' | 'hide' | 'hideOthers' | 'unhide' | 'quit'
  | 'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'pasteAndMatchStyle' | 'delete' | 'selectAll'
  | 'showSubstitutions' | 'toggleSpellChecker' | 'toggleSmartQuotes' | 'toggleSmartDashes' | 'toggleTextReplacement'
  | 'startSpeaking' | 'stopSpeaking'
  | 'reload' | 'forceReload' | 'toggleDevTools' | 'resetZoom' | 'zoomIn' | 'zoomOut' | 'togglefullscreen'
  | 'minimize' | 'zoom' | 'close' | 'front'
  | 'window' | 'help'

export interface MenuEntry {
  type?: 'separator'
  label?: string
  role?: MenuRole
  action?: MenuAction
  accelerator?: string
  submenu?: MenuEntry[]
}

type LabelKey =
  | 'about' | 'checkUpdates' | 'services' | 'hide' | 'hideOthers' | 'unhide' | 'quit'
  | 'file' | 'edit' | 'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'pasteAndMatchStyle' | 'delete' | 'selectAll'
  | 'substitutions' | 'showSubstitutions' | 'toggleSpellChecker' | 'toggleSmartQuotes' | 'toggleSmartDashes'
  | 'toggleTextReplacement' | 'speech' | 'startSpeaking' | 'stopSpeaking'
  | 'view' | 'reload' | 'forceReload' | 'toggleDevTools' | 'resetZoom' | 'zoomIn' | 'zoomOut' | 'fullscreen'
  | 'window' | 'minimize' | 'zoom' | 'closeWindow' | 'front'
  | 'help' | 'website'

const LABELS: Record<MenuLanguage, Record<LabelKey, string>> = {
  de: {
    about: 'Über {app}',
    checkUpdates: 'Nach Updates suchen …',
    services: 'Dienste',
    hide: '{app} ausblenden',
    hideOthers: 'Andere ausblenden',
    unhide: 'Alle einblenden',
    quit: '{app} beenden',
    file: 'Datei',
    edit: 'Bearbeiten',
    undo: 'Widerrufen',
    redo: 'Wiederholen',
    cut: 'Ausschneiden',
    copy: 'Kopieren',
    paste: 'Einfügen',
    pasteAndMatchStyle: 'Einfügen und Stil anpassen',
    delete: 'Löschen',
    selectAll: 'Alles auswählen',
    substitutions: 'Rechtschreibung und Ersetzungen',
    showSubstitutions: 'Ersetzungen einblenden',
    toggleSpellChecker: 'Rechtschreibung während der Eingabe prüfen',
    toggleSmartQuotes: 'Intelligente Anführungszeichen',
    toggleSmartDashes: 'Intelligente Bindestriche',
    toggleTextReplacement: 'Text ersetzen',
    speech: 'Sprachausgabe',
    startSpeaking: 'Sprachausgabe starten',
    stopSpeaking: 'Sprachausgabe stoppen',
    view: 'Darstellung',
    reload: 'Neu laden',
    forceReload: 'Neu laden ohne Zwischenspeicher',
    toggleDevTools: 'Entwicklerwerkzeuge',
    resetZoom: 'Originalgröße',
    zoomIn: 'Vergrößern',
    zoomOut: 'Verkleinern',
    fullscreen: 'Vollbild ein/aus',
    window: 'Fenster',
    minimize: 'Im Dock ablegen',
    zoom: 'Zoomen',
    closeWindow: 'Fenster schließen',
    front: 'Alle nach vorne bringen',
    help: 'Hilfe',
    website: 'Website von {app}'
  },
  en: {
    about: 'About {app}',
    checkUpdates: 'Check for Updates …',
    services: 'Services',
    hide: 'Hide {app}',
    hideOthers: 'Hide Others',
    unhide: 'Show All',
    quit: 'Quit {app}',
    file: 'File',
    edit: 'Edit',
    undo: 'Undo',
    redo: 'Redo',
    cut: 'Cut',
    copy: 'Copy',
    paste: 'Paste',
    pasteAndMatchStyle: 'Paste and Match Style',
    delete: 'Delete',
    selectAll: 'Select All',
    substitutions: 'Spelling and Substitutions',
    showSubstitutions: 'Show Substitutions',
    toggleSpellChecker: 'Check Spelling While Typing',
    toggleSmartQuotes: 'Smart Quotes',
    toggleSmartDashes: 'Smart Dashes',
    toggleTextReplacement: 'Text Replacement',
    speech: 'Speech',
    startSpeaking: 'Start Speaking',
    stopSpeaking: 'Stop Speaking',
    view: 'View',
    reload: 'Reload',
    forceReload: 'Force Reload',
    toggleDevTools: 'Developer Tools',
    resetZoom: 'Actual Size',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    fullscreen: 'Toggle Full Screen',
    window: 'Window',
    minimize: 'Minimize',
    zoom: 'Zoom',
    closeWindow: 'Close Window',
    front: 'Bring All to Front',
    help: 'Help',
    website: '{app} Website'
  }
}

/** ⇧⌘W / Ctrl+Shift+W: ⌘W / Ctrl+W bleibt beim Tab. */
export const CLOSE_WINDOW_ACCELERATOR = 'Shift+CommandOrControl+W'

const SEPARATOR: MenuEntry = { type: 'separator' }

export function buildAppMenuTemplate(input: {
  platform: MenuPlatform | string
  language: MenuLanguage
  appName: string
}): MenuEntry[] {
  const { platform, appName } = input
  const labels = LABELS[input.language] ?? LABELS.de
  const l = (key: LabelKey): string => labels[key].replace('{app}', appName)
  const role = (r: MenuRole, key: LabelKey): MenuEntry => ({ role: r, label: l(key) })
  const isMac = platform === 'darwin'

  const checkUpdates: MenuEntry = { label: l('checkUpdates'), action: 'check-updates' }
  const website: MenuEntry = { label: l('website'), action: 'open-website' }
  const closeWindow: MenuEntry = { role: 'close', label: l('closeWindow'), accelerator: CLOSE_WINDOW_ACCELERATOR }

  const editBase: MenuEntry[] = [
    role('undo', 'undo'),
    role('redo', 'redo'),
    SEPARATOR,
    role('cut', 'cut'),
    role('copy', 'copy'),
    role('paste', 'paste'),
    role('pasteAndMatchStyle', 'pasteAndMatchStyle'),
    role('delete', 'delete'),
    role('selectAll', 'selectAll')
  ]

  const view: MenuEntry = {
    label: l('view'),
    submenu: [
      role('reload', 'reload'),
      role('forceReload', 'forceReload'),
      role('toggleDevTools', 'toggleDevTools'),
      SEPARATOR,
      role('resetZoom', 'resetZoom'),
      role('zoomIn', 'zoomIn'),
      role('zoomOut', 'zoomOut'),
      SEPARATOR,
      role('togglefullscreen', 'fullscreen')
    ]
  }

  if (isMac) {
    return [
      {
        label: appName,
        submenu: [
          role('about', 'about'),
          checkUpdates,
          SEPARATOR,
          role('services', 'services'),
          SEPARATOR,
          role('hide', 'hide'),
          role('hideOthers', 'hideOthers'),
          role('unhide', 'unhide'),
          SEPARATOR,
          role('quit', 'quit')
        ]
      },
      {
        label: l('edit'),
        submenu: [
          ...editBase,
          SEPARATOR,
          {
            label: l('substitutions'),
            submenu: [
              role('showSubstitutions', 'showSubstitutions'),
              SEPARATOR,
              role('toggleSpellChecker', 'toggleSpellChecker'),
              role('toggleSmartQuotes', 'toggleSmartQuotes'),
              role('toggleSmartDashes', 'toggleSmartDashes'),
              role('toggleTextReplacement', 'toggleTextReplacement')
            ]
          },
          {
            label: l('speech'),
            submenu: [role('startSpeaking', 'startSpeaking'), role('stopSpeaking', 'stopSpeaking')]
          }
        ]
      },
      view,
      {
        role: 'window',
        label: l('window'),
        submenu: [role('minimize', 'minimize'), role('zoom', 'zoom'), closeWindow, SEPARATOR, role('front', 'front')]
      },
      { role: 'help', label: l('help'), submenu: [website] }
    ]
  }

  return [
    { label: l('file'), submenu: [closeWindow, SEPARATOR, role('quit', 'quit')] },
    { label: l('edit'), submenu: editBase },
    view,
    { label: l('window'), submenu: [{ role: 'minimize', label: input.language === 'en' ? 'Minimize' : 'Minimieren' }] },
    { role: 'help', label: l('help'), submenu: [checkUpdates, website, SEPARATOR, role('about', 'about')] }
  ]
}

/** Alle Einträge flach, für Tests und für die Suche nach einer Rolle. */
export function flattenMenu(entries: MenuEntry[]): MenuEntry[] {
  const out: MenuEntry[] = []
  for (const entry of entries) {
    out.push(entry)
    if (entry.submenu) out.push(...flattenMenu(entry.submenu))
  }
  return out
}

/**
 * Schnellerfassungs-Fenster: das Anwendungsmenü gilt für den ganzen Prozess, seine Kürzel
 * träfen auch das kleine Erfassungsfenster. Zoom und Neuladen werden dort abgefangen.
 */
export function isBlockedInCaptureWindow(input: {
  type: string
  key: string
  control: boolean
  meta: boolean
  alt: boolean
}): boolean {
  if (input.type !== 'keyDown') return false
  const key = input.key.toLowerCase()
  if (key === 'f5') return true
  if (!(input.control || input.meta) || input.alt) return false
  return key === 'r' || key === '+' || key === '=' || key === '-' || key === '_' || key === '0'
}
