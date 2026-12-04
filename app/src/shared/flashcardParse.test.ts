import { describe, expect, it } from 'vitest'
import { parseFlashcardReply } from './flashcardParse'

const card = { front: 'Wer trug die Steuerlast?', back: 'Der Dritte Stand', topic: 'Stände' }

describe('parseFlashcardReply', () => {
  it('Objekt mit cards (JSON-Modus der Cloud-Anbieter)', () => {
    expect(parseFlashcardReply(JSON.stringify({ cards: [card, card] }), 12)).toHaveLength(2)
  })
  it('nacktes Array, auch in Fences und mit Prosa', () => {
    expect(parseFlashcardReply('Hier:\n```json\n' + JSON.stringify([card]) + '\n```', 12)).toEqual([card])
    expect(parseFlashcardReply('Karten: ' + JSON.stringify([card]) + ' fertig', 12)).toEqual([card])
  })
  it('eine einzelne Karte als Objekt (real: LLMBase/deepseek im JSON-Modus)', () => {
    expect(parseFlashcardReply('{"front":"Wie viel Prozent?","back":"Über 95 %","topic":"Stände" }', 12)).toEqual([{ front: 'Wie viel Prozent?', back: 'Über 95 %', topic: 'Stände' }])
  })
  it('kappt, verwirft leere Karten, liefert bei Unsinn eine leere Liste', () => {
    expect(parseFlashcardReply(JSON.stringify({ cards: [card, card, card] }), 2)).toHaveLength(2)
    expect(parseFlashcardReply(JSON.stringify({ cards: [{ front: '', back: 'x' }, card] }), 12)).toEqual([card])
    expect(parseFlashcardReply('keine Karten heute', 12)).toEqual([])
  })
  it('fehlendes Anführungszeichen vor einem bekannten Schlüssel wird repariert (real: qwen3.5:4b)', () => {
    const raw = '{"cards":[{"front":"Wann ist der Umzug des Serverraums geplant?",back":"14. März 2027","topic":"Serverraum-Umzug"},{"front":"Wie hoch ist das Budget?",back":"48.500 Euro",topic":"Budget"}]}'
    expect(parseFlashcardReply(raw, 12)).toEqual([
      { front: 'Wann ist der Umzug des Serverraums geplant?', back: '14. März 2027', topic: 'Serverraum-Umzug' },
      { front: 'Wie hoch ist das Budget?', back: '48.500 Euro', topic: 'Budget' }
    ])
  })

  it('die Reparatur fasst Text in Werten nicht an', () => {
    const raw = '{"cards":[{"front":"Was bedeutet: {a, back\\": b}?","back":"Ein Beispiel, back\\": so","topic":"t"}]}'
    expect(parseFlashcardReply(raw, 12)[0].back).toBe('Ein Beispiel, back": so')
  })
  it('gültige Karten mit „,]“ oder „,}“ im Text bleiben unverändert (Codex F20)', () => {
    const raw = JSON.stringify({ cards: [{ front: 'Wie lautet das Token ,] in JSON?', back: 'Zeichenfolge ,}', topic: 'JSON' }] })
    expect(parseFlashcardReply(raw, 12)).toEqual([{ front: 'Wie lautet das Token ,] in JSON?', back: 'Zeichenfolge ,}', topic: 'JSON' }])
  })
})
