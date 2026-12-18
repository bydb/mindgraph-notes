import { describe, expect, it } from 'vitest'
import { composePlanReply, parsePlanQuestions, plainPlanText } from './agentPlanQuestions'

describe('parsePlanQuestions', () => {
  it('liest nummerierte Fragen mit Antworten darunter', () => {
    const res = parsePlanQuestions('1. **Phasen oder Regeln?**\n   - Phasen (mein Vorschlag)\n   - Regeln\n2. Wie lang?\n   - 6 Folien\n   - 10 Folien\n   - 15 Folien')
    expect(res?.questions).toEqual([
      { number: 1, text: '**Phasen oder Regeln?**', options: ['Phasen (mein Vorschlag)', 'Regeln'], note: '' },
      { number: 2, text: 'Wie lang?', options: ['6 Folien', '10 Folien', '15 Folien'], note: '' },
    ])
    expect(res?.before).toBe('')
    expect(res?.after).toBe('')
  })

  it('behält Text davor und danach', () => {
    const res = parsePlanQuestions('Zwei Dinge sind offen:\n\n1. Ton?\n- locker\n- sachlich\n\nSag Bescheid, dann baue ich.')
    expect(res?.before).toBe('Zwei Dinge sind offen:')
    expect(res?.questions[0].options).toEqual(['locker', 'sachlich'])
    expect(res?.after).toBe('Sag Bescheid, dann baue ich.')
  })

  it('eine Folgezeile direkt unter der Frage gehört zur Frage, nach den Antworten nicht mehr', () => {
    const res = parsePlanQuestions('1. Ton?\nMein Vorschlag: sachlich.\n- locker\n- sachlich\nDas ist nur eine Anmerkung.')
    expect(res?.questions[0].text).toBe('Ton?\nMein Vorschlag: sachlich.')
    expect(res?.after).toBe('Das ist nur eine Anmerkung.')
  })

  it('Frage ohne Antwortzeilen bleibt eine Frage ohne Knöpfe', () => {
    const res = parsePlanQuestions('1. Für wen ist das gedacht? Vorschlag: Kollegium.\n2. Ton?\n   a) locker\n   b) sachlich')
    expect(res?.questions.map(q => q.options)).toEqual([[], ['locker', 'sachlich']])
  })

  it('zählt die Nummern selbst durch und erkennt „Frage 1:“', () => {
    const res = parsePlanQuestions('Frage 3: Ton?\n- locker\n\n**Frage 7:** Umfang?\n- kurz')
    expect(res?.questions.map(q => [q.number, q.text])).toEqual([[1, 'Ton?'], [2, 'Umfang?']])
  })

  it('fett gesetzte Zeile samt Nummer bleibt sauber', () => {
    expect(parsePlanQuestions('**1. Ton?**\n- locker')?.questions[0].text).toBe('**Ton?**')
  })

  it('ohne Nummern: Spiegelstriche sind Fragen, eingerückte darunter Antworten', () => {
    const res = parsePlanQuestions('- Ton?\n  - locker\n  - sachlich\n- Umfang?\n  - kurz')
    expect(res?.questions).toEqual([
      { number: 1, text: 'Ton?', options: ['locker', 'sachlich'], note: '' },
      { number: 2, text: 'Umfang?', options: ['kurz'], note: '' },
    ])
  })

  it('keine Zerlegung ohne Frage', () => {
    expect(parsePlanQuestions('Keine offenen Fragen — sag Bescheid, wenn ich so bauen soll.')).toBeNull()
    expect(parsePlanQuestions('1. Keine offenen Punkte.')).toBeNull()
    expect(parsePlanQuestions('')).toBeNull()
  })

  it('eine überlange Zeile ist kein Antwortvorschlag, doppelte Antworten zählen einmal', () => {
    const long = 'x'.repeat(201)
    const res = parsePlanQuestions(`1. Ton?\n- locker\n- locker\n- ${long}`)
    expect(res?.questions[0].options).toEqual(['locker'])
    expect(res?.after).toBe(`- ${long}`)
  })

  it('nach freiem Text werden keine Antworten mehr einer Frage zugeschlagen', () => {
    const res = parsePlanQuestions('1. Ton?\n- locker\n\nHinweise:\n- Quelle A fehlt')
    expect(res?.questions[0].options).toEqual(['locker'])
    expect(res?.after).toBe('Hinweise:\n- Quelle A fehlt')
  })
})

describe('parsePlanQuestions: Befunde aus der Prüfung (agy F21–F23)', () => {
  it('freier Text unter den Antworten bleibt bei seiner Frage und nimmt späteren Fragen nichts', () => {
    const res = parsePlanQuestions('1. Ton?\n- locker\n- sachlich\nKurze Begründung.\n2. Umfang?\n- kurz\n- lang\n\nSag Bescheid.')
    expect(res?.questions).toEqual([
      { number: 1, text: 'Ton?', options: ['locker', 'sachlich'], note: 'Kurze Begründung.' },
      { number: 2, text: 'Umfang?', options: ['kurz', 'lang'], note: '' },
    ])
    expect(res?.after).toBe('Sag Bescheid.')
  })

  it('Erläuterung nach einer Leerzeile: keine Knöpfe für diese Frage, die nächste behält ihre', () => {
    const res = parsePlanQuestions('1. Ton?\n\nErläuterung dazu.\n- locker\n2. Umfang?\n- kurz')
    expect(res?.questions).toEqual([
      { number: 1, text: 'Ton?', options: [], note: 'Erläuterung dazu.\n- locker' },
      { number: 2, text: 'Umfang?', options: ['kurz'], note: '' },
    ])
  })

  it('mehr als sechs Fragen: keine Zerlegung', () => {
    const many = Array.from({ length: 7 }, (_, i) => `${i + 1}. Frage ${i + 1}?\n- ja`).join('\n')
    expect(parsePlanQuestions(many)).toBeNull()
    expect(parsePlanQuestions('1. a?\n- x\n2. b?\n- x\n3. c?\n- x\n4. d?\n- x\n5. e?\n- x\n6. f?\n7. g?\n- sieben')).toBeNull()
  })

  it('eine Liste ohne Frage wird nicht zu Knöpfen', () => {
    expect(parsePlanQuestions('Keine offenen Fragen — folgende Punkte habe ich festgelegt:\n- Umfang: 6 Folien\n  - 1 Titelfolie\n  - 4 Inhaltsfolien')).toBeNull()
    expect(parsePlanQuestions('1. Umfang: 6 Folien\n- 1 Titelfolie\n2. Ton?\n- locker')).toBeNull()
    expect(parsePlanQuestions('- Ton?\n  - locker\n- Hinweis ohne Frage')).toBeNull()
  })

  it('erkennt „**Frage 1**:“ mit der Marke vor dem Doppelpunkt', () => {
    const res = parsePlanQuestions('**Frage 1**: Ton?\n- locker?\n- sachlich\n**Frage 2**: Umfang?\n- kurz')
    expect(res?.questions.map(q => [q.text, q.options])).toEqual([['Ton?', ['locker?', 'sachlich']], ['Umfang?', ['kurz']]])
  })

  it('„z. B.“ ist keine Antwort, „18. Dezember“ keine Frage', () => {
    expect(parsePlanQuestions('1. Umfang?\n- kurz\nz. B. mit Beispielen aus 2026.')).toEqual({
      before: '', questions: [{ number: 1, text: 'Umfang?', options: ['kurz'], note: '' }], after: 'z. B. mit Beispielen aus 2026.',
    })
    const res = parsePlanQuestions('1. Ton?\n- locker\n\n18. Dezember 2026 als Stand habe ich übernommen.\n2. Dezember wäre auch möglich.')
    expect(res?.questions.length).toBe(1)
    expect(res?.after).toBe('18. Dezember 2026 als Stand habe ich übernommen.\n2. Dezember wäre auch möglich.')
  })

  it('eine Zahl außerhalb der Reihe ist keine Frage', () => {
    const res = parsePlanQuestions('1. Ton?\n- locker\n\n5. Klasse als Zielgruppe?')
    expect(res?.questions.length).toBe(1)
    expect(res?.after).toBe('5. Klasse als Zielgruppe?')
  })

  it('liest Windows-Zeilenenden und Tab-Einrückung', () => {
    expect(parsePlanQuestions('1. Ton?\r\n- locker\r\n- sachlich')?.questions[0].options).toEqual(['locker', 'sachlich'])
    expect(parsePlanQuestions('- Ton?\n\t- locker')?.questions[0].options).toEqual(['locker'])
  })

  it('unsichtbare Zeichen kommen weder in Frage noch in Knopf noch ins Zitat', () => {
    const res = parsePlanQuestions('1. To\u200Bn?\u202E\n- lo\u{E0041}cker\u2060')!
    expect(res.questions[0]).toEqual({ number: 1, text: 'Ton?', options: ['locker'], note: '' })
    expect(composePlanReply(res.questions, { 1: 'locker' }, '', { question: 'Frage' })).toBe('Frage 1 („Ton?“): locker')
  })

  it('zitiert nur die erste Zeile der Frage', () => {
    const res = parsePlanQuestions('1. Welcher Ton?\n[x]: / "versteckt"\n- locker')!
    expect(res.questions[0].text).toBe('Welcher Ton?\n[x]: / "versteckt"')
    expect(composePlanReply(res.questions, { 1: 'locker' }, '', { question: 'Frage' })).toBe('Frage 1 („Welcher Ton?“): locker')
  })
})

describe('plainPlanText', () => {
  it('entfernt Auszeichnung', () => {
    expect(plainPlanText('**Phasen** oder *Regeln*?  `x`')).toBe('Phasen oder Regeln? x')
  })
})

describe('composePlanReply', () => {
  const questions = parsePlanQuestions('1. **Ton?**\n- locker\n- sachlich\n2. Umfang?\n- kurz\n- lang')!.questions
  const labels = { question: 'Frage' }

  it('setzt angeklickte Antworten und Freitext zusammen', () => {
    expect(composePlanReply(questions, { 2: 'kurz', 1: 'sachlich' }, ' Und mit einer Frage einsteigen. ', labels))
      .toBe('Frage 1 („Ton?“): sachlich\n\nFrage 2 („Umfang?“): kurz\n\nUnd mit einer Frage einsteigen.')
  })

  it('übergeht Antworten, die es nicht gibt, und bleibt ohne alles leer', () => {
    expect(composePlanReply(questions, { 1: 'erfunden' }, '', labels)).toBe('')
    expect(composePlanReply(questions, {}, 'nur Text', labels)).toBe('nur Text')
  })

  it('kürzt eine lange Frage im Zitat', () => {
    const q = [{ number: 1, text: 'a'.repeat(300), options: ['ja'], note: '' }]
    expect(composePlanReply(q, { 1: 'ja' }, '', labels)).toBe(`Frage 1 („${'a'.repeat(159)}…“): ja`)
  })
})
