// Anwendungsmenü (18.12.2026): übersetzt, auf allen drei Plattformen, mit „Nach Updates suchen …“.
//
// Was hineingehört und warum, steht als Daten in shared/appMenuTemplate.ts (getestet). Hier
// werden nur die Klicks angehängt und das Menü gesetzt — nach app.whenReady() und erneut bei
// jedem Sprachwechsel.
import { app, Menu, shell, type MenuItemConstructorOptions } from 'electron'
import { buildAppMenuTemplate, type MenuAction, type MenuEntry, type MenuLanguage } from '../shared/appMenuTemplate'

export interface AppMenuDeps {
  getLanguage: () => MenuLanguage
  onCheckUpdates: () => void
}

const WEBSITE_URL = 'https://mindgraph-notes.de'

let deps: AppMenuDeps | null = null

function runAction(action: MenuAction): void {
  if (action === 'check-updates') deps?.onCheckUpdates()
  else if (action === 'open-website') void shell.openExternal(WEBSITE_URL)
}

function toElectron(entry: MenuEntry): MenuItemConstructorOptions {
  if (entry.type === 'separator') return { type: 'separator' }
  const item: MenuItemConstructorOptions = { label: entry.label }
  if (entry.role) item.role = entry.role
  if (entry.accelerator) item.accelerator = entry.accelerator
  if (entry.submenu) item.submenu = entry.submenu.map(toElectron)
  const action = entry.action
  if (action) item.click = () => runAction(action)
  return item
}

/** Baut das Menü in der aktuellen App-Sprache und setzt es. */
export function rebuildAppMenu(): void {
  if (!deps) return
  const template = buildAppMenuTemplate({
    platform: process.platform,
    language: deps.getLanguage(),
    appName: app.name
  })
  Menu.setApplicationMenu(Menu.buildFromTemplate(template.map(toElectron)))
}

/** Einmal nach app.whenReady() aufrufen. */
export function installAppMenu(d: AppMenuDeps): void {
  deps = d
  rebuildAppMenu()
}
