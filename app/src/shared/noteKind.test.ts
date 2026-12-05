import { describe, it, expect } from 'vitest'
import {
  getNoteKindFromMarker,
  getNoteKindFromTitleStrict,
  getNoteKindFromContent,
  getNoteKindStrict,
  noteDateFromFileName,
  noteDateFromFrontmatter,
  resolveNoteDate
} from './noteKind'

const local = (y: number, m: number, d: number, h = 0, mi = 0) => new Date(y, m - 1, d, h, mi).getTime()

describe('Kategorie', () => {
  it('Marker-Aliasse', () => {
    expect(getNoteKindFromMarker('red')?.id).toBe('problem')
    expect(getNoteKindFromMarker('"🟢"')?.id).toBe('solution')
    expect(getNoteKindFromMarker('Reader')?.id).toBe('info')
    expect(getNoteKindFromMarker('gelb')).toBeNull()
  })

  it('strikter Titel-Marker nur am Anfang oder nach " - "', () => {
    expect(getNoteKindFromTitleStrict('🔴 Digitalwoche')?.id).toBe('problem')
    expect(getNoteKindFromTitleStrict('202604221336 - 🔴 Digitalwoche')?.id).toBe('problem')
    expect(getNoteKindFromTitleStrict('Ampel 🔴 mitten im Text')).toBeNull()
  })

  it('Frontmatter gewinnt vor Dateiname, kein Pfad-Fallback', () => {
    expect(getNoteKindStrict('a/🔵 Ordner/x.md', '---\ncategory: red\n---\n')).toBe('problem')
    expect(getNoteKindStrict('a/🔵 Ordner/202601010000 - 🟢 Titel.md', 'kein frontmatter')).toBe('solution')
    expect(getNoteKindStrict('a/🔵 Ordner/Titel ohne Marker.md', 'Text mit 🔴 drin')).toBeNull()
    expect(getNoteKindFromContent('---\nkind: info\n---')?.id).toBe('info')
  })
})

describe('Datum aus Dateiname', () => {
  it('Zettel-ID mit Uhrzeit', () => {
    expect(noteDateFromFileName('300/202609181530 - 🟢 Titel.md')).toBe(local(2026, 9, 18, 15, 30))
  })
  it('8-stellig, Daily Note und Brain-Pfad', () => {
    expect(noteDateFromFileName('20260918 - Titel.md')).toBe(local(2026, 9, 18))
    expect(noteDateFromFileName('daily/2026-09-18.md')).toBe(local(2026, 9, 18))
    expect(noteDateFromFileName('800 - brain/2026/09/18.md')).toBe(local(2026, 9, 18))
    expect(noteDateFromFileName('800 - brain/2026/09/18 (2).md')).toBe(local(2026, 9, 18))
  })
  it('ungültige oder fremde Zahlen ergeben kein Datum', () => {
    expect(noteDateFromFileName('20261345 - Titel.md')).toBeNull()
    expect(noteDateFromFileName('2026023199 - Titel.md')).toBeNull()
    expect(noteDateFromFileName('1234567 - Titel.md')).toBeNull()
    expect(noteDateFromFileName('Rechnung 20260918123.md')).toBeNull()
    expect(noteDateFromFileName('Titel.md')).toBeNull()
  })
})

describe('Datum aus Dateiname: ISO-Woche (agy F05, F20)', () => {
  it('JJJJ-Www als abgegrenztes Namensstück ergibt den Montag der Woche', () => {
    expect(noteDateFromFileName('100/_STATUS-2026-W22.md')).toBe(local(2026, 5, 25))
    expect(noteDateFromFileName('100/_STATUS-2026-W21 (2).md')).toBe(local(2026, 5, 18))
    expect(noteDateFromFileName('2026-W49.md')).toBe(local(2026, 11, 30))
    expect(noteDateFromFileName('Protokoll 2026-W01 Team.md')).toBe(local(2025, 12, 29))
    // 2026 hat 53 Wochen, 2025 nicht.
    expect(noteDateFromFileName('Bericht_2026-W53.md')).toBe(local(2026, 12, 28))
    expect(noteDateFromFileName('Bericht_2025-W53.md')).toBeNull()
    expect(noteDateFromFileName('Bericht_2026-W00.md')).toBeNull()
    expect(noteDateFromFileName('Bericht_2026-W54.md')).toBeNull()
  })
  it('kein Treffer ohne Abgrenzung oder mit weiteren Ziffern', () => {
    expect(noteDateFromFileName('Modell X2026-W22.md')).toBeNull()
    expect(noteDateFromFileName('Teil-2026-W221.md')).toBeNull()
    expect(noteDateFromFileName('2026-w22.md')).toBeNull()
    // Kennungen mit Buchstaben dahinter sind keine Woche (agy F23).
    expect(noteDateFromFileName('2026-W22b.md')).toBeNull()
    expect(noteDateFromFileName('Teil-2026-W01A.md')).toBeNull()
    expect(noteDateFromFileName('Bericht 2026-W22ä.md')).toBeNull()
    expect(noteDateFromFileName('Bericht 2026-W22 final.md')).toBe(local(2026, 5, 25))
  })
  it('ein Tagesdatum am Anfang gewinnt vor der Woche', () => {
    expect(noteDateFromFileName('20260918 - Rückblick 2026-W38.md')).toBe(local(2026, 9, 18))
  })
})

describe('Datum aus Frontmatter und Auflösung', () => {
  it('date und created, mit und ohne Uhrzeit', () => {
    expect(noteDateFromFrontmatter('---\ndate: 2026-09-18\n---\n')).toBe(local(2026, 9, 18))
    expect(noteDateFromFrontmatter('---\ntitle: x\ncreated: "2026-09-18 07:05"\n---\n')).toBe(local(2026, 9, 18, 7, 5))
    expect(noteDateFromFrontmatter('---\ncreated: 2026-09-18T07:05:00\n---\n')).toBe(local(2026, 9, 18, 7, 5))
    expect(noteDateFromFrontmatter('kein frontmatter\ndate: 2026-09-18')).toBeNull()
    expect(noteDateFromFrontmatter('---\ndate: gestern\n---\n')).toBeNull()
  })
  it('Zeitstempel mit Zeitzone ist ein fester Zeitpunkt, keine Ortszeit (agy F05)', () => {
    // So schreibt die App selbst: created: <toISOString()>.
    expect(noteDateFromFrontmatter('---\ncreated: 2026-12-03T23:30:00.000Z\n---\n')).toBe(Date.UTC(2026, 11, 3, 23, 30))
    expect(noteDateFromFrontmatter('---\ncreated: "2026-12-03T23:30:00Z"\n---\n')).toBe(Date.UTC(2026, 11, 3, 23, 30))
    expect(noteDateFromFrontmatter('---\ndate: 2026-12-04T00:30:00+01:00\n---\n')).toBe(Date.UTC(2026, 11, 3, 23, 30))
    expect(noteDateFromFrontmatter('---\ndate: 2026-12-03T18:30:00-0500\n---\n')).toBe(Date.UTC(2026, 11, 3, 23, 30))
    expect(noteDateFromFrontmatter('---\ndate: 2026-12-03 23:30 +02:00\n---\n')).toBe(Date.UTC(2026, 11, 3, 21, 30))
    // Ohne Zeitzone bleibt es Ortszeit, auch mit Sekunden.
    expect(noteDateFromFrontmatter('---\ncreated: 2026-12-03T23:30:15\n---\n')).toBe(local(2026, 12, 3, 23, 30))
    // Kleines z, Kurzversatz ohne Minuten, Datum ohne Uhrzeit (agy F23).
    expect(noteDateFromFrontmatter('---\ncreated: 2026-12-03T23:30:00z\n---\n')).toBe(Date.UTC(2026, 11, 3, 23, 30))
    expect(noteDateFromFrontmatter('---\ndate: 2026-12-04T00:30:00+01\n---\n')).toBe(Date.UTC(2026, 11, 3, 23, 30))
    expect(noteDateFromFrontmatter('---\ndate: 2026-12-03Z\n---\n')).toBe(Date.UTC(2026, 11, 3))
    expect(noteDateFromFrontmatter('---\ndate: 2026-12-03T23:30:00+14:00\n---\n')).toBe(Date.UTC(2026, 11, 3, 9, 30))
    // Der Unterschied zu „als Ortszeit gelesen“ muss in JEDER Zeitzone des Testrechners sichtbar
    // sein: ein Versatz von +14 liegt außerhalb jeder Ortszeit bis auf eine.
    expect(noteDateFromFrontmatter('---\ndate: 2026-06-15T12:00:00-11:00\n---\n')).toBe(Date.UTC(2026, 5, 15, 23, 0))
    // Nicht erkanntes Anhängsel: kein Datum, nicht still Ortszeit.
    expect(noteDateFromFrontmatter('---\ndate: 2026-12-03T23:30:00+1\n---\n')).toBeNull()
    expect(noteDateFromFrontmatter('---\ndate: 2026-12-03T23:30:00abc\n---\n')).toBeNull()
    expect(noteDateFromFrontmatter('---\ndate: 2026-12-03T23:30:00+14:30\n---\n')).toBeNull()
    expect(noteDateFromFrontmatter('---\ndate: 2026-12-03T23:30:75Z\n---\n')).toBeNull()
    expect(noteDateFromFrontmatter('---\ndate: 2026-12-03T24:00:00Z\n---\n')).toBeNull()
    // Text hinter einem Leerzeichen stört nicht.
    expect(noteDateFromFrontmatter('---\ndate: 2026-12-03 (Donnerstag)\n---\n')).toBe(local(2026, 12, 3))
    // Unsinniger Versatz und ungültiges Datum ergeben kein Datum.
    expect(noteDateFromFrontmatter('---\ndate: 2026-12-03T23:30:00+99:00\n---\n')).toBeNull()
    expect(noteDateFromFrontmatter('---\ndate: 2026-02-31T10:00:00Z\n---\n')).toBeNull()
  })
  it('Herkunft: frontmatter → filename → mtime', () => {
    expect(resolveNoteDate('202609181530 - x.md', '---\ndate: 2025-01-02\n---\n', 5)).toEqual({ dateValue: local(2025, 1, 2), dateSource: 'frontmatter' })
    expect(resolveNoteDate('202609181530 - x.md', 'Body', 5)).toEqual({ dateValue: local(2026, 9, 18, 15, 30), dateSource: 'filename' })
    expect(resolveNoteDate('x.md', 'Body', 5)).toEqual({ dateValue: 5, dateSource: 'mtime' })
  })
})
