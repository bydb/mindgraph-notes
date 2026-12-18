import { describe, expect, it } from 'vitest'
import {
  hasSecurityFlag,
  htmlToLines,
  stripSecurityFlagHtml,
  stripSecurityFlagMarkdown
} from './updateSecurityFlag'

const md = (text: string) => ({ format: 'markdown' as const, text })
const html = (text: string) => ({ format: 'html' as const, text })

// So rendert GitHub einen CHANGELOG-Eintrag im Atom-Feed der Releases.
const FEED = [
  '<p><strong>Der Agent liest jetzt JSON-Dateien.</strong> Das spart das Umwandeln von Hand.</p>',
  '<h3>Hintergrund</h3>',
  '<ul>',
  '<li>Eine L&uuml;cke in der Vorschau ist geschlossen.</li>',
  '<li>Zweiter Punkt</li>',
  '</ul>',
  '<p>Sicherheitsupdate: ja</p>'
].join('\n')

describe('hasSecurityFlag: Markdown (Linux, portable Fassung)', () => {
  it('erkennt die Zeile am Ende des Eintrags', () => {
    expect(hasSecurityFlag(md('**Neu.** Text.\n\n### Hintergrund\n- Punkt\n\nSicherheitsupdate: ja\n'))).toBe(true)
  })
  it('verlangt die ganze Zeile', () => {
    expect(hasSecurityFlag(md('Text\n\nDies ist ein Sicherheitsupdate: ja wirklich'))).toBe(false)
    expect(hasSecurityFlag(md('Text\n\nSicherheitsupdate: nein'))).toBe(false)
  })
  it('zählt nur die LETZTE Zeile — ein Zitat im Fließtext löst nichts aus', () => {
    expect(hasSecurityFlag(md('So kennzeichnet man es:\n\nSicherheitsupdate: ja\n\nDas war die Erklärung.'))).toBe(false)
  })
  it('bleibt bei leeren Notes ruhig', () => {
    expect(hasSecurityFlag(null)).toBe(false)
    expect(hasSecurityFlag(md(''))).toBe(false)
  })
})

describe('hasSecurityFlag: HTML aus dem Feed (macOS, Windows-Setup)', () => {
  it('erkennt den eigenen Absatz am Ende', () => {
    expect(hasSecurityFlag(html(FEED))).toBe(true)
  })
  it('klebt zwei Absätze nicht auf eine Zeile', () => {
    expect(htmlToLines('<p>Erster</p><p>Sicherheitsupdate: ja</p>').filter(Boolean)).toEqual(['Erster', 'Sicherheitsupdate: ja'])
    expect(hasSecurityFlag(html('<p>Erster</p><p>Sicherheitsupdate: ja</p>'))).toBe(true)
  })
  it('erkennt die Zeile nach einem Umbruch im letzten Absatz', () => {
    expect(hasSecurityFlag(html('<p>Letzter Satz.<br>\nSicherheitsupdate: ja</p>'))).toBe(true)
  })
  it('erkennt sie als letzten Listenpunkt nicht als Fließtext-Zitat davor', () => {
    expect(hasSecurityFlag(html('<p>Sicherheitsupdate: ja</p><p>Danach kommt noch Text.</p>'))).toBe(false)
  })
  it('dekodiert geschützte Leerzeichen und Zeichenverweise', () => {
    expect(hasSecurityFlag(html('<p>Text</p><p>Sicherheitsupdate:&nbsp;ja</p>'))).toBe(true)
    expect(hasSecurityFlag(html('<p>Text</p><p>Sicherheitsupdate:&#160;ja</p>'))).toBe(true)
    expect(hasSecurityFlag(html('<p>Text</p><p>Sicherheitsupdate&#58; ja</p>'))).toBe(true)
  })
  it('lässt sich von Auszeichnung im Absatz nicht täuschen', () => {
    expect(hasSecurityFlag(html('<p>Text</p><p><strong>Sicherheitsupdate: ja</strong></p>'))).toBe(true)
    expect(hasSecurityFlag(html('<p>Text</p><p>Kein Sicherheitsupdate: ja</p>'))).toBe(false)
  })
})

describe('Kennzeichen-Zeile ausblenden', () => {
  it('Markdown: entfernt nur die Zeile am Ende', () => {
    expect(stripSecurityFlagMarkdown('**Neu.**\n\n- Punkt\n\nSicherheitsupdate: ja\n')).toBe('**Neu.**\n\n- Punkt')
    expect(stripSecurityFlagMarkdown('Sicherheitsupdate: ja\n\nText')).toBe('Sicherheitsupdate: ja\n\nText')
    expect(stripSecurityFlagMarkdown('Nur Text')).toBe('Nur Text')
  })
  it('HTML: entfernt den eigenen Absatz', () => {
    const out = stripSecurityFlagHtml(FEED)
    expect(out).not.toMatch(/Sicherheitsupdate/)
    expect(out.endsWith('</ul>')).toBe(true)
  })
  it('HTML: entfernt die Zeile nach einem Umbruch und lässt den Absatz ganz', () => {
    expect(stripSecurityFlagHtml('<p>Letzter Satz.<br>\nSicherheitsupdate: ja</p>')).toBe('<p>Letzter Satz.</p>')
  })
  it('HTML: blendet jede Form aus, die als Kennzeichen erkannt wird', () => {
    const cases: Array<[string, string]> = [
      ['<p>Text</p><p><strong>Sicherheitsupdate: ja</strong></p>', '<p>Text</p>'],
      ['<p>Text</p><p>Sicherheitsupdate:&#160;ja</p>', '<p>Text</p>'],
      ['<p>Text</p><p>Sicherheitsupdate:&#xA0;ja</p>', '<p>Text</p>'],
      ['<p>Text</p><p>Sicherheitsupdate&#58; ja</p>', '<p>Text</p>'],
      ['<p>Text</p><p>Sicherheitsupdate:&nbsp;ja</p>', '<p>Text</p>'],
      ['<ul><li>Punkt</li><li>Sicherheitsupdate: ja</li></ul>', '<ul><li>Punkt</li></ul>'],
      ['<div><p>Text</p><p>Sicherheitsupdate: ja</p></div>', '<div><p>Text</p></div>'],
      ['<div class="markdown-body">\n<p>Text</p>\n<p dir="auto"><em>Sicherheitsupdate: ja</em></p>\n</div>', '<div class="markdown-body">\n<p>Text</p></div>'],
      ['<p>Satz.<br />Sicherheitsupdate: ja</p>', '<p>Satz.</p>'],
      // Auszeichnung nur paarweise abtragen: sie umschließt hier mehr als die Zeile.
      ['<p><strong>Wichtiger Hinweis.<br>Sicherheitsupdate: ja</strong></p>', '<p><strong>Wichtiger Hinweis.</strong></p>'],
      ['<pre><code>Zeile 1\nSicherheitsupdate: ja</code></pre>', '<pre><code>Zeile 1</code></pre>'],
      // Auszeichnung mitten in der Zeile.
      ['<p>Text</p><p><strong>Sicherheitsupdate:</strong> ja</p>', '<p>Text</p>'],
      ['<p>Text</p><p>Sicherheitsupdate: <em>ja</em></p>', '<p>Text</p>'],
      ['<p>Satz.<br><strong>Sicherheitsupdate:</strong> ja</p>', '<p>Satz.</p>']
    ]
    for (const [input, expected] of cases) {
      expect(hasSecurityFlag(html(input)), input).toBe(true)
      const out = stripSecurityFlagHtml(input)
      expect(out, input).toBe(expected)
      expect(hasSecurityFlag(html(out)), input).toBe(false)
    }
  })
  it('HTML: fasst nichts an, wenn das Kennzeichen nicht gilt', () => {
    const quoted = '<p>Sicherheitsupdate: ja</p><p>Danach Text.</p>'
    expect(stripSecurityFlagHtml(quoted)).toBe(quoted)
  })
})
