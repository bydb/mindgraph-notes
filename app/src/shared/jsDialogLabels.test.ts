import { describe, expect, it } from 'vitest'
import { jsDialogLabels, jsDialogMessage } from './jsDialogLabels'

describe('jsDialogLabels', () => {
  it('beschriftet den Abbruch auf Deutsch', () => {
    expect(jsDialogLabels('de')).toEqual({ ok: 'OK', cancel: 'Abbrechen' })
  })
  it('lässt Englisch englisch', () => {
    expect(jsDialogLabels('en')).toEqual({ ok: 'OK', cancel: 'Cancel' })
  })
})

describe('jsDialogMessage', () => {
  it('zeigt bei fehlendem Text nichts statt „undefined“', () => {
    expect(jsDialogMessage(undefined)).toBe('')
    expect(jsDialogMessage(null)).toBe('')
  })
  it('wandelt alles andere in Text', () => {
    expect(jsDialogMessage('Löschen?')).toBe('Löschen?')
    expect(jsDialogMessage(3)).toBe('3')
  })
})
