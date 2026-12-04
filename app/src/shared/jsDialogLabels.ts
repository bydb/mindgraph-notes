// Beschriftung der Rückfrage-Knöpfe (window.confirm / window.alert).
//
// Electron beschriftet seine eingebauten Rückfragen fest mit „OK“ und „Cancel“, unabhängig von
// System- und App-Sprache. In der deutschen Oberfläche stand deshalb unter jeder Rückfrage
// („Notizen im Chat freigeben?“, „Vorlage löschen?“ …) ein englisches „Cancel“ (gesehen 04.12.2026).
// Der Renderer leitet confirm/alert deshalb an den Main um, der die Knöpfe hiermit beschriftet.

export type DialogLanguage = 'de' | 'en'

export interface JsDialogLabels {
  ok: string
  cancel: string
}

export function jsDialogLabels(language: DialogLanguage): JsDialogLabels {
  return language === 'en' ? { ok: 'OK', cancel: 'Cancel' } : { ok: 'OK', cancel: 'Abbrechen' }
}

/** window.confirm/alert nehmen alles an; angezeigt wird Text, nie „undefined“. */
export function jsDialogMessage(message: unknown): string {
  if (message === undefined || message === null) return ''
  return String(message)
}
