import { describe, expect, it } from 'vitest'
import { MAX_SAME_FAILED_CALLS, RepeatedFailedCalls, sameCallKey } from './repeatedFailedCalls'

describe('Bremse für wortgleich wiederholte, abgelehnte Aufrufe', () => {
  const stub = { file_name: 'a.excalidraw', diagram: 'schaubild', layout: 'gesamtbild', style: 'klar' }

  it('greift beim dritten wortgleichen Fehlschlag in Folge', () => {
    const r = new RepeatedFailedCalls()
    expect(MAX_SAME_FAILED_CALLS).toBe(3)
    expect(r.record('write_excalidraw', stub, false)).toBe(1)
    expect(r.record('write_excalidraw', { ...stub }, false)).toBe(2)
    expect(r.stuck).toBe(false)
    r.record('write_excalidraw', { style: 'klar', layout: 'gesamtbild', diagram: 'schaubild', file_name: 'a.excalidraw' }, false)
    expect(r.stuck).toBe(true)
  })

  it('ein geänderter Aufruf, ein anderes Werkzeug oder ein Erfolg setzt zurück', () => {
    for (const between of [
      (r: RepeatedFailedCalls) => r.record('write_excalidraw', { ...stub, areas: [] }, false),
      (r: RepeatedFailedCalls) => r.record('note_read', { path: 'x.md' }, false),
      (r: RepeatedFailedCalls) => r.record('note_read', { path: 'x.md' }, true)
    ]) {
      const r = new RepeatedFailedCalls()
      r.record('write_excalidraw', stub, false)
      r.record('write_excalidraw', stub, false)
      between(r)
      expect(r.record('write_excalidraw', stub, false)).toBe(1)
      expect(r.stuck).toBe(false)
    }
  })

  it('wortgleiche ERFOLGE zählen nie', () => {
    const r = new RepeatedFailedCalls()
    for (let i = 0; i < 5; i++) expect(r.record('note_read', { path: 'x.md' }, true)).toBe(0)
  })

  it('der Schlüssel unterscheidet verschachtelte Inhalte', () => {
    expect(sameCallKey('t', { a: [{ x: 1, y: 2 }] })).toBe(sameCallKey('t', { a: [{ y: 2, x: 1 }] }))
    expect(sameCallKey('t', { a: [{ x: 1 }] })).not.toBe(sameCallKey('t', { a: [{ x: 2 }] }))
  })
})
