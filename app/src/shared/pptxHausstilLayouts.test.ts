import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { buildPptxFromTemplate, describePptxTemplate, inspectPptxTemplate } from './pptxTemplate'

// Die mitgelieferte Vorlage selbst: Layouts, die der Skill „PowerPoint nach Vorlage" beim Namen nennt,
// müssen in der Datei stehen und sich über write_pptx füllen lassen.
const TEMPLATE = new Uint8Array(readFileSync(join(__dirname, '../../resources/starter-skills/praesentation-nach-vorlage/MindGraph-Hausstil.pptx')))
const SKILL = readFileSync(join(__dirname, '../../resources/starter-skills/praesentation-nach-vorlage/SKILL.md'), 'utf-8')

const col = (label: string | undefined, title: string) => ({ label, title, text: 'Text' })

describe('Hausstil-Vorlage: Layouts des Skills', () => {
  it('jedes im Skill genannte Layout gibt es in der Vorlage', async () => {
    const names = new Set((await inspectPptxTemplate(TEMPLATE)).layouts.map(l => l.name))
    const table = SKILL.slice(SKILL.indexOf('| Inhalt | Layout | Felder |'), SKILL.indexOf('Regeln dazu:'))
    const wanted = table.split('\n').slice(2).flatMap(row => [...(row.split('|')[2] ?? '').matchAll(/„([^"“”]+)["“”]/g)].map(m => m[1]))
    expect(wanted.length).toBeGreaterThan(25)
    expect(wanted.filter(n => !names.has(n))).toEqual([])
  })

  it('Spalten mit Kopfband: Inspektion nennt die Plätze, die Anzahl muss genau passen', async () => {
    const text = describePptxTemplate(await inspectPptxTemplate(TEMPLATE))
    expect(text).toMatch(/"Ampel" — cards — Dachzeile, Titel, Spalte 1, Spalte 2, Spalte 3, Kernaussage/)
    await expect(buildPptxFromTemplate(TEMPLATE, { slides: [{ layout: 'Drei Spalten', title: 'T', items: [col('A', 'a'), col('B', 'b')] }] })).rejects.toThrow(/zeigt fest 3/)
  })

  it('Spalte ohne label wird abgelehnt — der Titel stünde sonst dunkel im farbigen Band', async () => {
    await expect(buildPptxFromTemplate(TEMPLATE, { slides: [{ layout: 'Drei Spalten', title: 'T', items: [col('A', 'a'), col(undefined, 'b'), col('C', 'c')] }] })).rejects.toThrow(/Spalte 2.*label/)
  })

  it('die Automatik wählt kein Spalten-Layout, wenn schlichte Karten passen', async () => {
    const res = await buildPptxFromTemplate(TEMPLATE, { slides: [{ title: 'T', items: [col(undefined, 'a'), col(undefined, 'b'), col(undefined, 'c')] }] })
    expect(res.slideCount).toBe(1)
  })

  it('leere Grafikfelder gelten als nicht angegeben — außer das gewählte Layout zeigt genau diese Grafik', async () => {
    const empty = { chart: { bars: [] }, timeline: {}, flow: { steps: [] } } as never as object
    const res = await buildPptxFromTemplate(TEMPLATE, { slides: [{ layout: 'Titel und Inhalt', title: 'T', body: 'Text', ...empty }, { title: 'T', items: [col(undefined, 'a'), col(undefined, 'b'), col(undefined, 'c')], ...empty }] })
    expect(res.slideCount).toBe(2)
    await expect(buildPptxFromTemplate(TEMPLATE, { slides: [{ layout: 'Balkendiagramm', title: 'T', chart: { bars: [] } as never }] })).rejects.toThrow(/zeigt ein Balkendiagramm.*leer/)
    // Ein Balken ist ein Versuch, kein leeres Feld: weiter abgelehnt.
    await expect(buildPptxFromTemplate(TEMPLATE, { slides: [{ layout: 'Titel und Inhalt', title: 'T', body: 'Text', chart: { bars: [{ label: 'A', value: 1 }] } }] })).rejects.toThrow(/2 bis 8/)
  })

  it('alle neuen Formen lassen sich füllen', async () => {
    const two = [col('A', 'a'), col('B', 'b')]
    const three = [...two, col('C', 'c')]
    const four = [...three, col('D', 'd')]
    const res = await buildPptxFromTemplate(TEMPLATE, {
      slides: [
        { layout: 'Zwei Karten', title: 'T', items: two },
        { layout: 'Zwei Karten mit Kernaussage', title: 'T', items: two, takeaway: 'Satz' },
        { layout: 'Vier Felder', title: 'T', items: four },
        { layout: 'Drei Spalten', title: 'T', items: three },
        { layout: 'Vier Spalten', title: 'T', items: four },
        { layout: 'Ampel', title: 'T', items: three, takeaway: 'Satz' },
        { layout: 'Zwei Punkte', title: 'T', items: two },
        { layout: 'Fünf Punkte mit Kernaussage', title: 'T', items: [...four, col('E', 'e')], takeaway: 'Satz' },
        { layout: 'Zitat mit Punkten', title: 'T', body: 'Ein Fall.', items: three, takeaway: 'Satz' },
        { layout: 'Zwei Dokumente', title: 'T', body: 'links', body2: 'rechts' }
      ]
    })
    expect(res.slideCount).toBe(10)
  })
})
