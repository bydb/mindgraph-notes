import { describe, expect, it } from 'vitest'
import { MAX_SAME_FAILED_CALLS, RepeatedFailedCalls, sameCallKey, stuckMessage } from './repeatedFailedCalls'

describe('Bremse für wortgleich wiederholte, gescheiterte Aufrufe', () => {
  const stub = { file_name: 'a.excalidraw', diagram: 'schaubild', layout: 'gesamtbild', style: 'klar' }
  const E = 'Parameter "areas" fehlt'

  it('greift beim dritten wortgleichen Fehlschlag in Folge', () => {
    const r = new RepeatedFailedCalls()
    expect(MAX_SAME_FAILED_CALLS).toBe(3)
    expect(r.record('write_excalidraw', stub, E, 1)).toBe(1)
    expect(r.record('write_excalidraw', { ...stub }, E, 2)).toBe(2)
    expect(r.stuck).toBe(false)
    r.record('write_excalidraw', { style: 'klar', layout: 'gesamtbild', diagram: 'schaubild', file_name: 'a.excalidraw' }, E, 3)
    expect(r.stuck).toBe(true)
    expect(r.error).toBe(E)
  })

  it('ein geänderter Aufruf, ein anderes Werkzeug, ein anderer Fehler oder ein Erfolg setzt zurück', () => {
    for (const between of [
      (r: RepeatedFailedCalls) => r.record('write_excalidraw', { ...stub, areas: [] }, E, 3),
      (r: RepeatedFailedCalls) => r.record('note_read', { path: 'x.md' }, 'nicht gefunden', 3),
      (r: RepeatedFailedCalls) => r.record('write_excalidraw', stub, 'anderer Fehler', 3),
      (r: RepeatedFailedCalls) => r.record('note_read', { path: 'x.md' }, '', 3)
    ]) {
      const r = new RepeatedFailedCalls()
      r.record('write_excalidraw', stub, E, 1)
      r.record('write_excalidraw', stub, E, 2)
      between(r)
      expect(r.record('write_excalidraw', stub, E, 4)).toBe(1)
      expect(r.stuck).toBe(false)
    }
  })

  it('derselbe Fehlaufruf mehrfach in EINER Antwort zählt einmal', () => {
    const r = new RepeatedFailedCalls()
    for (let i = 0; i < 5; i++) expect(r.record('write_excalidraw', stub, E, 1)).toBe(1)
    expect(r.stuck).toBe(false)
  })

  it('ein anderer Aufruf in derselben Runde ändert nichts am Stand des hängenden', () => {
    const r = new RepeatedFailedCalls()
    for (const round of [1, 2, 3]) { r.record('write_excalidraw', stub, E, round); r.record('note_read', { path: 'x.md' }, '', round) }
    expect(r.stuck).toBe(true)
    expect(r.error).toBe(E)
  })

  it('wortgleiche ERFOLGE zählen nie', () => {
    const r = new RepeatedFailedCalls()
    for (let i = 0; i < 5; i++) expect(r.record('note_read', { path: 'x.md' }, '', i)).toBe(0)
  })

  it('der Schlüssel unterscheidet verschachtelte Inhalte', () => {
    expect(sameCallKey('t', { a: [{ x: 1, y: 2 }] })).toBe(sameCallKey('t', { a: [{ y: 2, x: 1 }] }))
    expect(sameCallKey('t', { a: [{ x: 1 }] })).not.toBe(sameCallKey('t', { a: [{ x: 2 }] }))
  })

  it('die Meldung nennt schon Geschriebenes', () => {
    expect(stuckMessage(E, false)).toMatch(/Starte den Auftrag erneut/)
    expect(stuckMessage(E, true)).toMatch(/bleibt erhalten/)
    expect(stuckMessage(E, true)).not.toMatch(/Starte den Auftrag erneut/)
  })
})
