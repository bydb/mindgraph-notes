import { describe, expect, it } from 'vitest'
import { asksForOverview, formatScopeLabel, formatToday, prepareVaultQuestion, resolveTimeScope, stripTimePhrase, topicWordCount } from './timeScope'

// Samstag, 05.12.2026, 10:30 Ortszeit. Montag dieser Woche ist der 30.11.
const NOW = new Date(2026, 11, 5, 10, 30)
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d).getTime()
const endOf = (y: number, m: number, d: number) => new Date(y, m - 1, d + 1).getTime() - 1
const scope = (q: string, now = NOW, lang: 'de' | 'en' = 'de') => resolveTimeScope(q, now, lang)
const range = (q: string, now = NOW) => {
  const s = scope(q, now)
  return s ? [s.from, s.to] : null
}

describe('resolveTimeScope — erkannte Rückblick-Wendungen', () => {
  it('heute, gestern, vorgestern', () => {
    expect(range('Was habe ich heute zu Fortbildungen notiert?')).toEqual([day(2026, 12, 5), endOf(2026, 12, 5)])
    expect(range('Welche Fortbildung stand gestern an?')).toEqual([day(2026, 12, 4), endOf(2026, 12, 4)])
    expect(range('Fortbildungen vorgestern')).toEqual([day(2026, 12, 3), endOf(2026, 12, 3)])
  })
  it('diese Woche reicht von Montag bis heute Abend, nicht bis Sonntag', () => {
    expect(range('Mit welchen Fortbildungen habe ich mich in dieser WOche auseinandergesetzt')).toEqual([day(2026, 11, 30), endOf(2026, 12, 5)])
    expect(range('Fortbildungen diese Woche')).toEqual([day(2026, 11, 30), endOf(2026, 12, 5)])
    expect(scope('Fortbildungen diese Woche')!.label).toBe('30.11.–05.12.2026')
  })
  it('letzte Woche ist die ganze Vorwoche', () => {
    for (const q of ['Fortbildungen letzte Woche', 'Fortbildungen in der letzten Woche', 'Fortbildungen vorige Woche', 'Fortbildungen vergangene Woche']) {
      expect(range(q)).toEqual([day(2026, 11, 23), endOf(2026, 11, 29)])
    }
  })
  it('die letzten N Tage/Wochen zählen heute mit', () => {
    expect(range('Fortbildungen in den letzten 7 Tagen')).toEqual([day(2026, 11, 29), endOf(2026, 12, 5)])
    expect(range('Fortbildungen in den letzten drei Tagen')).toEqual([day(2026, 12, 3), endOf(2026, 12, 5)])
    expect(range('Fortbildungen der letzten 2 Wochen')).toEqual([day(2026, 11, 22), endOf(2026, 12, 5)])
    expect(range('Fortbildungen in den letzten 1 Tagen')).toEqual([day(2026, 12, 5), endOf(2026, 12, 5)])
  })
  it('seit <Wochentag>: der jüngste solche Tag, am selben Wochentag heute', () => {
    expect(range('Fortbildungen seit Montag')).toEqual([day(2026, 11, 30), endOf(2026, 12, 5)])
    expect(range('Fortbildungen seit Samstag')).toEqual([day(2026, 12, 5), endOf(2026, 12, 5)])
    expect(range('Fortbildungen seit Sonntag')).toEqual([day(2026, 11, 29), endOf(2026, 12, 5)])
  })
  it('englisch', () => {
    expect(range('Which trainings did I work on this week?')).toEqual([day(2026, 11, 30), endOf(2026, 12, 5)])
    expect(range('trainings yesterday')).toEqual([day(2026, 12, 4), endOf(2026, 12, 4)])
    expect(range('trainings the day before yesterday')).toEqual([day(2026, 12, 3), endOf(2026, 12, 3)])
    expect(range('trainings in the past 3 days')).toEqual([day(2026, 12, 3), endOf(2026, 12, 5)])
    expect(range('trainings since Monday')).toEqual([day(2026, 11, 30), endOf(2026, 12, 5)])
    expect(scope('trainings last week', NOW, 'en')!.label).toBe('23 Nov – 29 Nov 2026')
  })
  it('ein zitierter Abschnittstitel neben einer echten Zeitangabe zählt nicht als zweite (agy F28)', () => {
    expect(range('Was habe ich diese Woche im Abschnitt „Diese Woche“ zu Telli geändert?')).toEqual([day(2026, 11, 30), endOf(2026, 12, 5)])
    expect(range('Was stand gestern unter Heute im Fokus zu Telli?')).toEqual([day(2026, 12, 4), endOf(2026, 12, 4)])
    // Ein Apostroph öffnet kein Zitat.
    expect(range("What's in today's Telli notes about yesterday's meeting"))
      .toBeNull() // zwei Zeitangaben: today, yesterday
    expect(range("What did I note in Telli's file yesterday?")).toEqual([day(2026, 12, 4), endOf(2026, 12, 4)])
  })
  it('meldet Wendung und Position', () => {
    const s = scope('Was war in dieser Woche mit Telli?')!
    expect(s.matched).toBe('in dieser Woche')
    expect('Was war in dieser Woche mit Telli?'.slice(s.start, s.end)).toBe('in dieser Woche')
  })
})

describe('resolveTimeScope — Grenzen des Kalenders', () => {
  it('kurz nach Mitternacht ist „heute“ der neue Tag', () => {
    expect(range('Fortbildungen heute', new Date(2026, 11, 5, 0, 5))).toEqual([day(2026, 12, 5), endOf(2026, 12, 5)])
  })
  it('Montag: diese Woche ist nur heute, letzte Woche die sieben Tage davor', () => {
    const monday = new Date(2026, 10, 30, 9, 0)
    expect(range('Fortbildungen diese Woche', monday)).toEqual([day(2026, 11, 30), endOf(2026, 11, 30)])
    expect(range('Fortbildungen letzte Woche', monday)).toEqual([day(2026, 11, 23), endOf(2026, 11, 29)])
  })
  it('Sonntag gehört zur laufenden Woche', () => {
    expect(range('Fortbildungen diese Woche', new Date(2026, 11, 6, 23, 59))).toEqual([day(2026, 11, 30), endOf(2026, 12, 6)])
  })
  it('über den Jahreswechsel', () => {
    // Freitag, 01.01.2027: die Woche begann am Montag, 28.12.2026.
    expect(range('Fortbildungen diese Woche', new Date(2027, 0, 1, 12, 0))).toEqual([day(2026, 12, 28), endOf(2027, 1, 1)])
    expect(scope('Fortbildungen diese Woche', new Date(2027, 0, 1, 12, 0))!.label).toBe('28.12.2026–01.01.2027')
  })
  it('Tagesende über Kalender-Arithmetik auch an Tagen mit 23 oder 25 Stunden', () => {
    // 29.03.2026 und 25.10.2026 sind in Mitteleuropa Umstellungstage; in anderen Zeitzonen
    // gewöhnliche Tage. Die Aussage gilt überall: Ende = Beginn des Folgetags minus 1 ms.
    for (const d of [new Date(2026, 2, 29, 12, 0), new Date(2026, 9, 25, 12, 0)]) {
      const s = scope('Fortbildungen heute', d)!
      expect(s.from).toBe(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime())
      expect(s.to).toBe(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - 1)
    }
  })
  it('ein Tag ohne Strich im Etikett', () => {
    expect(formatScopeLabel(day(2026, 12, 5), endOf(2026, 12, 5), 'de')).toBe('05.12.2026')
    expect(formatScopeLabel(day(2026, 12, 5), endOf(2026, 12, 5), 'en')).toBe('5 Dec 2026')
    expect(formatToday(NOW.getTime(), 'de')).toBe('Samstag, 05.12.2026')
    expect(formatToday(NOW.getTime(), 'en')).toBe('Saturday, 5 Dec 2026')
  })
})

describe('resolveTimeScope — kein Filter', () => {
  it.each([
    // Monatsnamen, Jahre, Kalenderwochen, Daten: Thema, kein Zeitraum (agy F04)
    'Welche Fortbildungen gab es im Mai?',
    'Fortbildung im Mai 2026',
    'Jahresplanung 2026',
    'Was steht im Statusbericht KW 49?',
    'Bescheid vom 14.03.2024',
    'Was war letzten Monat mit Telli?',
    'Was ist dieses Jahr geplant?',
    // unscharfe Zeitwörter
    'Was habe ich neulich zu Telli notiert?',
    'Was ist aktuell der Stand bei Telli?',
    'Was habe ich zuletzt zu Telli geschrieben?',
    // Teil eines längeren Wortes
    'Wie sieht der Wochenplan aus?',
    'Was war bei der Digitalwoche?',
    'Was ist heutzutage üblich?',
    // „bis heute“, „ab heute“, „Stand heute“ (agy F18)
    'Welche Fortbildungen habe ich bis heute besucht?',
    'Was gilt ab heute für Telli?',
    'Wie ist der Stand heute bei Telli?',
    'What have I attended up to today?',
    'What is the status as of today?',
    'trainings until yesterday',
    // „seit/vor/nach“ meinen einen anderen Zeitraum als die Wendung allein (agy F27)
    'Welche Mails kamen seit gestern?',
    'Welche Fortbildungen gab es seit letzter Woche?',
    'Welche Fortbildungen hatte ich vor dieser Woche?',
    'Was passierte nach gestern mit Telli?',
    'What changed since yesterday in the Telli notes?',
    'Which trainings existed before this week?',
    'What happened after yesterday with Telli?',
    // mit Artikel dazwischen (agy F32)
    'Welche Fortbildungen gab es seit der letzten Woche?',
    'Welche Fortbildungen hatte ich vor der letzten Woche?',
    'Was passierte nach der letzten Woche mit Telli?',
    'Welche Fortbildungen habe ich bis zur letzten Woche besucht?',
    'Was gilt ab der letzten Woche für Telli?',
    // Zitat mit Apostroph im Wort (agy F33)
    "What does 'today's plan' mean in report W22?",
    'What does ‘the team’s plan today’ mean in report W22?',
    // einfache Anführungszeichen (agy F28)
    "Was bedeutet 'diese Woche' im Statusbericht W22?",
    'Was bedeutet ‚diese Woche’ im Statusbericht W22?',
    'What does ‘this week’ mean in report W22?',
    // Abschnittstitel
    'Was steht im Abschnitt Diese Woche des Statusberichts?',
    'Was steht unter der Überschrift Heute?',
    'Was steht in Heute im Fokus zu Telli?',
    // in Anführungszeichen
    'Was steht im Bericht unter „Diese Woche“ zu Telli?',
    'Worum geht es in "Was ist diese Woche in Amerika los"?',
    // zwei Zeitangaben
    'Was war gestern und heute mit Telli?',
    'Fortbildungen diese Woche und letzte Woche',
    // unbrauchbare Zahlen
    'Fortbildungen in den letzten 0 Tagen',
    'Fortbildungen in den letzten 400 Tagen',
    'Fortbildungen der letzten 60 Wochen',
    // keine Zahl
    'Fortbildungen der letzten Tage'
  ])('%s', (q) => {
    expect(scope(q)).toBeNull()
  })
})

describe('prepareVaultQuestion', () => {
  it('ohne Zeitbezug bleibt alles, wie es ist', () => {
    expect(prepareVaultQuestion('Wie funktioniert die Telli-Umbenennung?', NOW, 'de')).toEqual({ scope: null, searchText: 'Wie funktioniert die Telli-Umbenennung?', needsTopic: false })
  })
  it('nimmt die Zeitwendung aus dem Suchtext, nicht aus der Frage', () => {
    const p = prepareVaultQuestion('Mit welchen Fortbildungen habe ich mich in dieser Woche auseinandergesetzt?', NOW, 'de')
    expect(p.scope?.label).toBe('30.11.–05.12.2026')
    expect(p.searchText).toBe('Mit welchen Fortbildungen habe ich mich auseinandergesetzt?')
    expect(p.needsTopic).toBe(false)
  })
  it('ein einziges Themenwort genügt', () => {
    expect(prepareVaultQuestion('Fortbildungen diese Woche?', NOW, 'de').needsTopic).toBe(false)
  })
  it.each([
    'Was war diese Woche?',
    'Was habe ich heute gemacht?',
    'Welche Notizen habe ich diese Woche geändert?',
    'Was habe ich gestern neu bearbeitet?',
    'Was stand gestern an?',
    'Womit habe ich mich diese Woche beschäftigt?',
    'What did I do today?',
    'Which notes have I changed this week?',
    // Grundformen und Kurzverben (agy F29)
    'What did I change this week?',
    'What did I edit yesterday?',
    'What did I work on this week?',
    'What did I write yesterday?',
    'Was gab es diese Woche?',
    'Was lag gestern an?'
  ])('ohne Thema: %s', (q) => {
    const p = prepareVaultQuestion(q, NOW, 'de')
    expect(p.scope).not.toBeNull()
    expect(p.needsTopic).toBe(true)
  })
  it('Hilfsfunktionen', () => {
    expect(stripTimePhrase('Was war  gestern  mit Telli?', { start: 9, end: 16 })).toBe('Was war mit Telli?')
    expect(prepareVaultQuestion('Welche Fortbildungen gab es diese Woche?', NOW, 'de').searchText).toBe('Welche Fortbildungen gab es?')
    expect(topicWordCount('Welche Notizen habe ich geändert?')).toBe(0)
    expect(topicWordCount('Welche Fortbildungen habe ich geändert?')).toBe(1)
  })
})

describe('prepareVaultQuestion — Überblicksfragen tragen kein Thema', () => {
  // Real, 10.12.2026: diese Fragen liefen als Suche und endeten mit „nichts Passendes gefunden“.
  it.each([
    'was ist gestern alles vorgefallen durchsuche alle relavanten Dokument und gebe mir eine zusammenfassung',
    'was ist in dieser Woche alles vorgefallen durchsuche alle relevanten Dokumente und gebe mir eine Zusammenfassung',
    'Gib mir einen Überblick über gestern',
    'Was waren die wichtigsten Ereignisse diese Woche?',
    'What happened this week? Give me a summary of everything'
  ])('%s', (q) => {
    const p = prepareVaultQuestion(q, new Date(2026, 11, 10, 11), 'de')
    expect(p.scope).not.toBeNull()
    expect(p.needsTopic).toBe(true)
  })

  it.each([
    'Welche Dokumente zu Reisekosten gab es diese Woche?',
    'Fasse alle Notizen zu Telli von gestern zusammen'
  ])('mit Thema bleibt es eine Suche: %s', (q) => {
    const p = prepareVaultQuestion(q, new Date(2026, 11, 10, 11), 'de')
    expect(p.scope).not.toBeNull()
    expect(p.needsTopic).toBe(false)
  })
})

describe('resolveTimeScope — die ganze Frage in Anführungszeichen', () => {
  const now = new Date(2026, 11, 10, 11)
  it.each([
    '„Was ist gestern alles vorgefallen? Gib mir eine Zusammenfassung.“',
    '"Was habe ich gestern zu Telli notiert?"',
    '  „Was war diese Woche los?“  '
  ])('ist kein Zitat: %s', (q) => {
    expect(resolveTimeScope(q, now, 'de')).not.toBeNull()
  })

  it('ein Zitat innerhalb der Frage bleibt ein Zitat', () => {
    expect(resolveTimeScope('Wo steht der Satz „gestern war alles gut“?', now, 'de')).toBeNull()
    expect(resolveTimeScope('„Heute im Fokus“ und „gestern“', now, 'de')).toBeNull()
  })

  it('die Überblicksfrage in Anführungszeichen braucht kein Thema', () => {
    const p = prepareVaultQuestion('„Was ist gestern alles vorgefallen? Gib mir eine Zusammenfassung.“', now, 'de')
    expect(p.scope?.label).toBe('09.12.2026')
    expect(p.needsTopic).toBe(true)
  })
})

describe('agy F39 — Thema trotz kurzer oder mehrdeutiger Wörter, Zitate bleiben Zitate', () => {
  const now = new Date(2026, 11, 10, 11)
  it.each([
    'Welche wichtigen Dokumente zu KI gab es gestern?',
    'Alle wichtigen Dokumente zu EU von dieser Woche',
    'Which important HR documents changed this week?',
    'Welche Waren gab es gestern?'
  ])('hat ein Thema: %s', (q) => {
    const p = prepareVaultQuestion(q, now, 'de')
    expect(p.scope).not.toBeNull()
    expect(p.needsTopic).toBe(false)
  })

  it.each([
    'Was waren die wichtigsten Ereignisse diese Woche?',
    'Give me a summary of everything from yesterday',
    'Summarize everything that happened this week'
  ])('bleibt ohne Thema: %s', (q) => {
    expect(prepareVaultQuestion(q, now, 'de').needsTopic).toBe(true)
  })

  it.each(['„Diese Woche“', '"Yesterday"', '"Gestern war alles gut"'])('gesuchter Titel bleibt ein Zitat: %s', (q) => {
    expect(resolveTimeScope(q, now, 'de')).toBeNull()
  })

  it('Satzzeichen hinter dem schließenden Zeichen gehört nicht zur Frage', () => {
    expect(resolveTimeScope('"Was war gestern los"?', now, 'de')).not.toBeNull()
  })

  it('asksForOverview trennt Überblick von knapper Folgefrage', () => {
    expect(asksForOverview('Was ist gestern alles vorgefallen? Gib mir eine Zusammenfassung')).toBe(true)
    expect(asksForOverview('Und diese Woche?')).toBe(false)
    expect(asksForOverview('Und gestern?')).toBe(false)
  })
})

describe('agy F43/F44 — Nachprüfung', () => {
  const now = new Date(2026, 11, 10, 11)
  it.each([
    'Gib mir eine Zusammenfassung von gestern',
    'Was war gestern alles?',
    'Give me a summary of yesterday',
    'Fasse diese Woche zusammen'
  ])('ist eine Überblicksfrage: %s', (q) => {
    expect(prepareVaultQuestion(q, now, 'de').needsTopic).toBe(true)
    expect(asksForOverview(q)).toBe(true)
  })

  it.each(['OK, was ist gestern alles passiert?', 'HI, gib mir eine Zusammenfassung von gestern'])('Gesprächskürzel sind kein Thema: %s', (q) => {
    expect(prepareVaultQuestion(q, now, 'de').needsTopic).toBe(true)
  })

  it.each(['"Hast du gestern etwas notiert"?', '"Did anything happen yesterday"?'])('Fragezeichen hinter dem Zitat: %s', (q) => {
    expect(resolveTimeScope(q, now, 'de')).not.toBeNull()
  })
})
