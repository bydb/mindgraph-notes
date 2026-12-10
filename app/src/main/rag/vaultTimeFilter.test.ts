import { describe, it, expect } from 'vitest'
import { resolveQuestionTime, scopeReasonFor, timeFilterFor, touchedFromEvents, type DayLogReadLike, type VaultTimeDeps } from './vaultTimeFilter'
import type { DayLogEvent } from '../../shared/dayLog'

// Zeitraum einer Frage → Filter aus Notizdatum und Tagesprotokoll
// (docs/codex-collab/notizen-chat-zeitbezug.md, Plan Rev. 3).

// Samstag, 05.12.2026, 10:30. Montag der Woche: 30.11.
const NOW = new Date(2026, 11, 5, 10, 30).getTime()
const MONDAY = new Date(2026, 10, 30).getTime()
const END_TODAY = new Date(2026, 11, 6).getTime() - 1
const at = (d: number, h = 12) => new Date(2026, 11, d, h).getTime()

const saved = (note: string, when: number, origin: DayLogEvent['origin'] = 'renderer'): DayLogEvent => ({ at: when, kind: 'note-saved', note, created: false, origin })

function deps(over: Partial<VaultTimeDeps> & { log?: DayLogReadLike } = {}): VaultTimeDeps & { reads: Array<{ vault: string; from: number; to: number }> } {
  const reads: Array<{ vault: string; from: number; to: number }> = []
  return {
    reads,
    realpath: async (p) => `/real${p}`,
    readDayLog: async (vault, range) => { reads.push({ vault, ...range }); return over.log ?? { state: 'ok', since: 0, events: [], gaps: [] } },
    policyOutdated: async () => false,
    now: () => NOW,
    ...over
  }
}

describe('resolveQuestionTime', () => {
  it('ohne Zeitwendung: kein Filter, kein Zugriff auf das Tagesprotokoll', async () => {
    const d = deps()
    const r = await resolveQuestionTime('/v', 'Wie funktioniert die Umbenennung?', 'de', {}, d)
    expect(r).toEqual({ info: null, filters: undefined, searchText: 'Wie funktioniert die Umbenennung?', needsTopic: false, now: NOW, policyOutdated: false })
    expect(d.reads).toEqual([])
  })

  it('„diese Woche“: Montag bis heute Abend; liest das Protokoll am aufgelösten Pfad und halboffen', async () => {
    const d = deps({ log: { state: 'ok', since: 0, events: [saved('Projekte/Telli.md', at(2))], gaps: [] } })
    const r = await resolveQuestionTime('/v', 'Mit welchen Fortbildungen habe ich mich in dieser Woche auseinandergesetzt?', 'de', {}, d)
    expect(r.info).toEqual({ from: MONDAY, to: END_TODAY, label: '30.11.–05.12.2026', dayLog: 'ok' })
    expect(r.searchText).toBe('Mit welchen Fortbildungen habe ich mich auseinandergesetzt?')
    expect(r.needsTopic).toBe(false)
    expect(d.reads).toEqual([{ vault: '/real/v', from: MONDAY, to: END_TODAY + 1 }])
    expect([...r.filters!.timeScope!.touched]).toEqual([['Projekte/Telli.md', at(2)]])
  })

  it('alle Ereignisarten und jede Herkunft zählen; je Notiz gilt das jüngste', () => {
    const events: DayLogEvent[] = [
      saved('a.md', at(1)), saved('a.md', at(3), 'app'),
      { at: at(2), kind: 'task-checked', note: 'b.md', key: 'k', origin: 'tasks' },
      { at: at(4), kind: 'note-moved', note: 'neu/c.md', from: 'alt/c.md', origin: 'agent' }
    ]
    expect([...touchedFromEvents(events)]).toEqual([['a.md', at(3)], ['b.md', at(2)], ['neu/c.md', at(4)]])
  })

  it('Protokoll fehlt oder ist unlesbar: eigener Zustand, es zählt nur das Notizdatum', async () => {
    for (const state of ['missing', 'broken'] as const) {
      const r = await resolveQuestionTime('/v', 'Fortbildungen heute?', 'de', {}, deps({ log: { state, since: null, events: [], gaps: [] } }))
      expect(r.info?.dayLog).toBe(state)
      expect(r.filters!.timeScope!.touched.size).toBe(0)
    }
    const thrown = await resolveQuestionTime('/v', 'Fortbildungen heute?', 'de', {}, deps({ readDayLog: async () => { throw new Error('kaputt') } }))
    expect(thrown.info?.dayLog).toBe('broken')
  })

  it('Grenzen des Protokolls: Beginn nach dem Zeitraumanfang und Lücken werden gemeldet', async () => {
    const r = await resolveQuestionTime('/v', 'Fortbildungen diese Woche?', 'de', {}, deps({ log: { state: 'ok', since: at(2), events: [], gaps: [{ from: at(3), to: at(3, 14) }] } }))
    expect(r.info).toMatchObject({ loggedSince: at(2), gaps: true })
    const early = await resolveQuestionTime('/v', 'Fortbildungen diese Woche?', 'de', {}, deps({ log: { state: 'ok', since: 5, events: [], gaps: [] } }))
    expect(early.info).not.toHaveProperty('loggedSince')
    expect(early.info).not.toHaveProperty('gaps')
  })

  it('veralteter Index: keine Zeit erkannt, nichts gekürzt, Protokoll nicht gelesen (Rev. 3 Punkt 6)', async () => {
    const d = deps({ policyOutdated: async () => true })
    const r = await resolveQuestionTime('/v', 'Fortbildungen diese Woche?', 'de', {}, d)
    expect(r).toEqual({ info: null, filters: undefined, searchText: 'Fortbildungen diese Woche?', needsTopic: false, now: NOW, policyOutdated: true })
    expect(d.reads).toEqual([])
  })

  it('„Ohne Zeitraum suchen“: die Wendung bleibt in der Frage, es gibt keinen Filter', async () => {
    const d = deps()
    const r = await resolveQuestionTime('/v', 'Fortbildungen diese Woche?', 'de', { ignoreTimeScope: true }, d)
    expect(r.info).toBeNull()
    expect(r.searchText).toBe('Fortbildungen diese Woche?')
    expect(d.reads).toEqual([])
  })

  it('Zeitraum ohne Thema', async () => {
    const r = await resolveQuestionTime('/v', 'Welche Notizen habe ich diese Woche geändert?', 'de', {}, deps())
    expect(r.needsTopic).toBe(true)
    expect(r.info?.label).toBe('30.11.–05.12.2026')
  })

  it('unter dem aufgelösten Pfad kein Protokoll: der gegebene Pfad wird versucht', async () => {
    const reads: string[] = []
    const d = deps({ readDayLog: async (vault) => { reads.push(vault); return vault === '/v' ? { state: 'ok', since: 0, events: [saved('a.md', at(2))], gaps: [] } : { state: 'missing', since: null, events: [], gaps: [] } } })
    const r = await resolveQuestionTime('/v', 'Fortbildungen diese Woche?', 'de', {}, d)
    expect(reads).toEqual(['/real/v', '/v'])
    expect(r.info?.dayLog).toBe('ok')
    expect(r.filters!.timeScope!.touched.size).toBe(1)
  })

  it('lässt sich der Vault-Pfad nicht auflösen, gilt der gegebene', async () => {
    const d = deps({ realpath: async () => { throw new Error('weg') } })
    await timeFilterFor('/v', { from: 1, to: 2, label: 'x' }, d)
    expect(d.reads[0].vault).toBe('/v')
  })
})

describe('scopeReasonFor', () => {
  const filters = { timeScope: { from: 1000, to: 2000, touched: new Map([['a.md', 1700]]) } }
  it('Bearbeitung vor Notizdatum; ohne Zeitraum nichts', () => {
    expect(scopeReasonFor({ fileRel: 'a.md', dateValue: 1200, dateSource: 'frontmatter' }, filters)).toEqual({ scopeReason: 'edited', scopeAt: 1700 })
    expect(scopeReasonFor({ fileRel: 'b.md', dateValue: 1200, dateSource: 'filename' }, filters)).toEqual({ scopeReason: 'note-date', scopeAt: 1200 })
    expect(scopeReasonFor({ fileRel: 'b.md', dateValue: 1200, dateSource: 'filename' }, undefined)).toBeNull()
  })
})

describe('resolveQuestionTime — Übersicht bei Fragen ohne Thema', () => {
  const log: DayLogReadLike = { state: 'ok', since: 0, events: [saved('emails/Mail.md', at(4)), saved('Projekte/Telli.md', at(2)), saved('Weg.md', at(3))], gaps: [] }
  const withOverview = (over: Partial<VaultTimeDeps> = {}) => deps({
    log,
    datedFiles: async () => [{ path: 'Termine/Sitzung.md', at: at(1) }, { path: 'Projekte/Telli.md', at: at(1) }],
    noteExists: async (_v, rel) => rel !== 'Weg.md',
    ...over
  })

  it('liefert die Notizen des Zeitraums nach Tagen, ohne gelöschte, auch aus nicht indexierten Ordnern', async () => {
    const r = await resolveQuestionTime('/v', 'Was ist diese Woche alles vorgefallen? Gib mir eine Zusammenfassung', 'de', {}, withOverview())
    expect(r.needsTopic).toBe(true)
    expect(r.overview?.total).toBe(3)
    expect(r.overview?.days.map((d) => d.notes.map((n) => `${n.path}:${n.reason}`))).toEqual([
      ['emails/Mail.md:edited'], ['Projekte/Telli.md:edited'], ['Termine/Sitzung.md:note-date']
    ])
  })

  it('mit Thema entsteht keine Übersicht und der Index wird dafür nicht gefragt', async () => {
    let asked = 0
    const r = await resolveQuestionTime('/v', 'Was habe ich diese Woche zu Telli notiert?', 'de', {}, withOverview({ datedFiles: async () => { asked++; return [] } }))
    expect(r.needsTopic).toBe(false)
    expect(r.overview).toBeUndefined()
    expect(asked).toBe(0)
  })

  it('ein Ausfall der Übersicht nimmt nur die Liste, nicht den Zeitraum', async () => {
    const r = await resolveQuestionTime('/v', 'Was war gestern los?', 'de', {}, withOverview({ datedFiles: async () => { throw new Error('Index unlesbar') } }))
    expect(r.needsTopic).toBe(true)
    expect(r.info).not.toBeNull()
    expect(r.overview).toBeUndefined()
  })

  it('ohne die Abfrage der Notizdaten gibt es keine Übersicht (wie vor dieser Funktion)', async () => {
    const r = await resolveQuestionTime('/v', 'Was war gestern los?', 'de', {}, deps({ log }))
    expect(r.needsTopic).toBe(true)
    expect(r.overview).toBeUndefined()
  })
})
