import { describe, expect, it } from 'vitest'
import type { DayLogEvent } from '../dayLog'
import { collectOverviewNotes, groupOverview, isOverviewPath, overviewNoteName } from './timeOverview'

const at = (d: number, h = 10) => new Date(2026, 11, d, h).getTime()
const scope = { from: at(7, 0), to: new Date(2026, 11, 10, 23, 59, 59, 999).getTime() }
const saved = (note: string, when: number, created = false): DayLogEvent => ({ at: when, kind: 'note-saved', note, created, origin: 'renderer' })

describe('collectOverviewNotes', () => {
  it('führt jede Notiz einmal, unter ihrem jüngsten Zeitpunkt', () => {
    const notes = collectOverviewNotes([saved('A.md', at(7)), saved('A.md', at(9)), saved('B.md', at(8))], [], scope)
    expect(notes).toEqual([{ path: 'A.md', reason: 'edited', at: at(9) }, { path: 'B.md', reason: 'edited', at: at(8) }])
  })

  it('„angelegt“ bleibt stehen, auch wenn später bearbeitet wurde', () => {
    const notes = collectOverviewNotes([saved('A.md', at(7), true), saved('A.md', at(9))], [], scope)
    expect(notes).toEqual([{ path: 'A.md', reason: 'created', at: at(9) }])
  })

  it('ein abgehakter Punkt zählt als Bearbeitung', () => {
    const notes = collectOverviewNotes([{ at: at(8), kind: 'task-checked', note: 'T.md', key: 'k', origin: 'tasks' }], [], scope)
    expect(notes).toEqual([{ path: 'T.md', reason: 'edited', at: at(8) }])
  })

  it('nach dem Verschieben steht nur der neue Pfad da und erbt „angelegt“', () => {
    const notes = collectOverviewNotes([
      saved('inbox/A.md', at(7), true),
      { at: at(8), kind: 'note-moved', note: 'projekt/A.md', from: 'inbox/A.md', origin: 'renderer' }
    ], [], scope)
    expect(notes).toEqual([{ path: 'projekt/A.md', reason: 'created', at: at(8) }])
  })

  it('das Notizdatum zählt nur, wenn das Protokoll die Notiz nicht kennt', () => {
    const notes = collectOverviewNotes([saved('A.md', at(9))], [{ path: 'A.md', at: at(7) }, { path: 'Termin.md', at: at(8) }], scope)
    expect(notes).toEqual([{ path: 'A.md', reason: 'edited', at: at(9) }, { path: 'Termin.md', reason: 'note-date', at: at(8) }])
  })

  it('lässt alles außerhalb des Zeitraums weg', () => {
    const notes = collectOverviewNotes([saved('Alt.md', at(6)), saved('Neu.md', at(11))], [{ path: 'Mai.md', at: new Date(2026, 4, 3).getTime() }], scope)
    expect(notes).toEqual([])
  })

  it('unterscheidet Pfade nicht nach Unicode-Form', () => {
    const notes = collectOverviewNotes([saved('Büro.md', at(8))], [{ path: 'Büro.md', at: at(7) }], scope)
    expect(notes).toHaveLength(1)
  })
})

describe('groupOverview', () => {
  it('gruppiert nach Tagen, jüngster zuerst', () => {
    const o = groupOverview(collectOverviewNotes([saved('A.md', at(7)), saved('B.md', at(9, 8)), saved('C.md', at(9, 15))], [], scope))
    expect(o.days.map((d) => d.notes.map((n) => n.path))).toEqual([['C.md', 'B.md'], ['A.md']])
    expect(o.days[0].day).toBe(at(9, 0))
    expect(o).toMatchObject({ total: 3, cut: 0 })
  })

  it('deckelt auf die jüngsten und nennt den Rest', () => {
    const o = groupOverview(collectOverviewNotes([saved('A.md', at(7)), saved('B.md', at(8)), saved('C.md', at(9))], [], scope), 2)
    expect(o.days.flatMap((d) => d.notes.map((n) => n.path))).toEqual(['C.md', 'B.md'])
    expect(o).toMatchObject({ total: 3, cut: 1 })
  })

  it('leerer Zeitraum', () => {
    expect(groupOverview([])).toEqual({ days: [], total: 0, cut: 0 })
  })
})

describe('overviewNoteName', () => {
  it('Dateiname ohne Ordner und Endung', () => {
    expect(overviewNoteName('100 - Projekte/202612091200 - Sitzung.md')).toBe('202612091200 - Sitzung')
  })
})

describe('agy F37/F40 — nur Notizen, keine Doppelten', () => {
  it('versteckte Ordner und andere Dateiarten kommen nicht in die Übersicht', () => {
    expect(isOverviewPath('Projekte/A.md')).toBe(true)
    expect(isOverviewPath('Projekte/A.MD')).toBe(true)
    for (const p of ['.obsidian/daily.md', '.mindgraph/x.md', 'a/.git/b.md', 'bild.png', '.env', 'a//b.md', 'sub\\.mindgraph\\a.md', '']) expect(isOverviewPath(p)).toBe(false)
    const notes = collectOverviewNotes([saved('.obsidian/daily.md', at(8)), saved('bild.png', at(8)), saved('A.md', at(8))], [{ path: '.trash/B.md', at: at(8) }], scope)
    expect(notes.map((n) => n.path)).toEqual(['A.md'])
  })

  it('dieselbe Datei in anderer Schreibweise steht nur einmal da', () => {
    const notes = collectOverviewNotes([saved('plan.md', at(9))], [{ path: 'Plan.md', at: at(8) }], scope)
    expect(notes).toEqual([{ path: 'plan.md', reason: 'edited', at: at(9) }])
  })
})
