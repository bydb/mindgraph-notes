import { describe, expect, it } from 'vitest'
import { UPDATE_NOTES_MAX_CHARS, pickReleaseNotes, prepareReleaseNotes } from './updateNotes'

describe('pickReleaseNotes', () => {
  it('nimmt Text, wie er kommt, mit seinem Format', () => {
    expect(pickReleaseNotes('<p>Neu</p>', 'html', '1.4.42')).toEqual({ format: 'html', text: '<p>Neu</p>' })
    expect(pickReleaseNotes('**Neu**', 'markdown', '1.4.42')).toEqual({ format: 'markdown', text: '**Neu**' })
  })
  it('liefert bei leeren Notes nichts', () => {
    expect(pickReleaseNotes(null, 'html', '1.4.42')).toBeNull()
    expect(pickReleaseNotes(undefined, 'html', '1.4.42')).toBeNull()
    expect(pickReleaseNotes('   ', 'html', '1.4.42')).toBeNull()
    expect(pickReleaseNotes([], 'html', '1.4.42')).toBeNull()
  })
  it('nimmt aus der Listenform den Eintrag der Zielversion', () => {
    const list = [
      { version: '1.4.41', note: '<p>alt</p>' },
      { version: 'v1.4.42', note: '<p>neu</p>' }
    ]
    expect(pickReleaseNotes(list, 'html', '1.4.42')?.text).toBe('<p>neu</p>')
  })
  it('fällt in der Listenform auf den ersten Eintrag zurück und übergeht leere', () => {
    const list = [{ version: '9', note: null }, { version: '8', note: '<p>da</p>' }]
    expect(pickReleaseNotes(list, 'html', '1.4.42')?.text).toBe('<p>da</p>')
  })
  it('kürzt nicht selbst — das Kennzeichen am Ende muss lesbar bleiben', () => {
    expect(pickReleaseNotes('x'.repeat(UPDATE_NOTES_MAX_CHARS + 50), 'markdown', '1')?.text.length).toBe(UPDATE_NOTES_MAX_CHARS + 50)
  })
})

describe('prepareReleaseNotes', () => {
  it('erkennt das Kennzeichen und blendet die Zeile aus', () => {
    const p = prepareReleaseNotes('<p>Neu</p>\n<p>Sicherheitsupdate: ja</p>', 'html', '1.4.42')
    expect(p.security).toBe(true)
    expect(p.notes).toEqual({ format: 'html', text: '<p>Neu</p>' })
  })
  it('zählt das Kennzeichen einer übersprungenen Version nicht', () => {
    const list = [
      { version: '1.4.42', note: '<p>gewöhnlich</p>' },
      { version: '1.4.41', note: '<p>Lücke zu</p><p>Sicherheitsupdate: ja</p>' }
    ]
    expect(prepareReleaseNotes(list, 'html', '1.4.42').security).toBe(false)
  })
  it('erkennt das Kennzeichen auch hinter sehr langen Notes und kappt erst die Anzeige', () => {
    const long = `<p>${'x'.repeat(UPDATE_NOTES_MAX_CHARS + 500)}</p>\n<p>Sicherheitsupdate: ja</p>`
    const p = prepareReleaseNotes(long, 'html', '1.4.42')
    expect(p.security).toBe(true)
    expect(p.notes?.text.length).toBe(UPDATE_NOTES_MAX_CHARS)
    const md = prepareReleaseNotes(`${'y'.repeat(UPDATE_NOTES_MAX_CHARS + 500)}\n\nSicherheitsupdate: ja`, 'markdown', '1.4.42')
    expect(md.security).toBe(true)
    expect(md.notes?.text).not.toMatch(/Sicherheitsupdate/)
  })
  it('kommt ohne Notes aus', () => {
    expect(prepareReleaseNotes(null, 'markdown', '1.4.42')).toEqual({ notes: null, security: false })
  })
})
