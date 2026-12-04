import { BrowserWindow, dialog, ipcMain } from 'electron'
import { jsDialogLabels, jsDialogMessage, type DialogLanguage } from '../shared/jsDialogLabels'

// Rückfragen des Renderers (window.confirm / window.alert) mit Knöpfen in der App-Sprache.
// Hintergrund in shared/jsDialogLabels.ts. Synchron, weil confirm() synchron antworten muss.

export interface JsDialogDeps {
  getLanguage: () => DialogLanguage
}

export function registerJsDialogIpc(deps: JsDialogDeps): void {
  ipcMain.on('js-dialog-confirm', (event, message: unknown) => {
    const labels = jsDialogLabels(deps.getLanguage())
    const options = {
      type: 'question' as const,
      message: jsDialogMessage(message),
      buttons: [labels.ok, labels.cancel],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    }
    try {
      const win = BrowserWindow.fromWebContents(event.sender)
      const response = win && !win.isDestroyed() ? dialog.showMessageBoxSync(win, options) : dialog.showMessageBoxSync(options)
      event.returnValue = response === 0
    } catch {
      // Lieber „abgelehnt“ als eine hängende Rückfrage: jede confirm-Stelle behandelt false als Abbruch.
      event.returnValue = false
    }
  })

  ipcMain.on('js-dialog-alert', (event, message: unknown) => {
    const labels = jsDialogLabels(deps.getLanguage())
    const options = { type: 'none' as const, message: jsDialogMessage(message), buttons: [labels.ok], defaultId: 0, noLink: true }
    try {
      const win = BrowserWindow.fromWebContents(event.sender)
      if (win && !win.isDestroyed()) dialog.showMessageBoxSync(win, options)
      else dialog.showMessageBoxSync(options)
    } catch { /* Hinweis ging nicht auf — nichts zu retten */ }
    event.returnValue = true
  })
}
