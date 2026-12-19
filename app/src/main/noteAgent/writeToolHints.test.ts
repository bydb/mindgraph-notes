// Regression 30.07.2026 — die Fehler-Schleife im Notiz-Agenten.
//
// Ablauf des realen Fehlers (kimi-k3 über OpenRouter, Web-Lauf mit dem Skill
// „Wissenschaftliche Webseite"): write_html war im Web-Lauf gesperrt, der Skill verlangte
// es trotzdem. Das Modell rief write_note mit `seite.html` auf und bekam die Ablehnung
// „benutze write_html" — ein Werkzeug, das dieser Lauf gar nicht hatte. Es wiederholte
// exakt denselben Aufruf, bis ein Netzabbruch den Lauf beendete.
//
// Dauerhafte Regel: eine Ablehnung darf NUR auf Werkzeuge verweisen, die der Lauf besitzt.

import { describe, it, expect } from 'vitest'
import { createNoteAgentRegistry, type NoteAgentContext } from './skills'
import type { AgentRun } from './runRegistry'

const registry = createNoteAgentRegistry()
const writeNote = registry.get('write_note')!

function makeCtx(allowedTools?: string[]): NoteAgentContext {
  const run = {
    abort: new AbortController(),
    sources: new Set<string>(),
    status: 'running'
  } as unknown as AgentRun
  return { senderId: 1, run, allowedTools: allowedTools ? new Set(allowedTools) : undefined }
}

describe('write_note und Zeichnungen im Recherche-Lauf', () => {
  it('sagt, dass keine Zeichnung entsteht, und lässt „.excalidraw.md" nicht durch', async () => {
    const ctx = makeCtx(['write_note'])
    ;(ctx.run as unknown as { web: unknown }).web = {}
    for (const file_name of ['bild.excalidraw', 'bild.excalidraw.md']) {
      const res = await writeNote.run({ file_name, markdown: 'x' }, ctx)
      expect(res.ok).toBe(false)
      expect(res.content).toMatch(/mit Webrecherche entstehen keine Zeichnungen/)
      expect(res.content).toMatch(/Dateiname OHNE „\.excalidraw"/)
      expect(res.content).toMatch(/Abschlussnachricht/)
    }
  })
  it('ohne Recherche-Lauf nennt der Hinweis die Webrecherche nicht; mit Zeichenwerkzeug verweist er darauf', async () => {
    const none = await writeNote.run({ file_name: 'bild.excalidraw.md', markdown: 'x' }, makeCtx(['write_note']))
    expect(none.ok).toBe(false)
    expect(none.content).not.toMatch(/Webrecherche/)
    const withTool = await writeNote.run({ file_name: 'bild.excalidraw.md', markdown: 'x' }, makeCtx(['write_note', 'write_excalidraw']))
    expect(withTool.ok).toBe(false)
    expect(withTool.content).toMatch(/das Werkzeug write_excalidraw benutzen/)
  })
})

describe('write_note lehnt .html modus-bewusst ab', () => {
  it('mit verfügbarem write_html verweist die Meldung auf write_html', async () => {
    const res = await writeNote.run(
      { file_name: 'seite.html', markdown: '<p>x</p>' },
      makeCtx(['write_note', 'write_html'])
    )
    expect(res.ok).toBe(false)
    expect(res.content).toContain('write_html')
  })

  it('OHNE write_html verweist die Meldung auf .md — nie auf ein fehlendes Werkzeug', async () => {
    const res = await writeNote.run(
      { file_name: 'seite.html', markdown: '<p>x</p>' },
      makeCtx(['write_note'])
    )
    expect(res.ok).toBe(false)
    expect(res.content).not.toContain('write_html')
    expect(res.content).toContain('.md')
  })

  it('.htm zählt genauso', async () => {
    const res = await writeNote.run({ file_name: 'seite.htm', markdown: 'x' }, makeCtx(['write_note']))
    expect(res.ok).toBe(false)
    expect(res.content).not.toContain('write_html')
  })
})

describe('write_excalidraw: Diagrammart-Weiche (Mindmap, Matrix, Begriffsnetz, Schaubild)', () => {
  const tool = registry.get('write_excalidraw')!
  const ctx = (): NoteAgentContext => makeCtx(['write_excalidraw'])

  it('unbekannte Art wird mit den erlaubten Werten abgelehnt', async () => {
    const res = await tool.run({ file_name: 'x.excalidraw', diagram: 'venn' }, ctx())
    expect(res.ok).toBe(false)
    expect(res.content).toMatch(/"mindmap", "matrix", "begriffsnetz" und "schaubild"/)
  })

  it('ohne Angabe bleibt es die Mindmap (alte Aufrufe ohne diagram)', async () => {
    const res = await tool.run({ file_name: 'x.excalidraw', title: 'Thema' }, ctx())
    expect(res.ok).toBe(false)
    expect(res.content).toMatch(/"branches" fehlt/)
  })

  it('Matrix: fehlende Felder und falsche Feldzahl werden benannt', async () => {
    expect((await tool.run({ file_name: 'm.excalidraw', diagram: 'matrix' }, ctx())).content).toMatch(/"quadrants" fehlt/)
    const res = await tool.run({ file_name: 'm.excalidraw', diagram: 'matrix', quadrants: JSON.stringify([{ title: 'A' }, { title: 'B' }]) }, ctx())
    expect(res.ok).toBe(false)
    expect(res.content).toMatch(/Vier-Felder-Matrix wurde nicht erzeugt: 2 Felder — eine Vier-Felder-Matrix hat genau 4/)
    expect(res.content).toMatch(/diagram: "matrix"/)
  })

  it('Matrix: unlesbare oder falsch getypte Achse wird abgelehnt, nicht still weggelassen (F02)', async () => {
    const quadrants = [{ title: 'A' }, { title: 'B' }, { title: 'C' }, { title: 'D' }]
    const asText = await tool.run({ file_name: 'm.excalidraw', diagram: 'matrix', quadrants, x_axis: 'Dringlichkeit' }, ctx())
    expect(asText.ok).toBe(false)
    expect(asText.content).toMatch(/"x_axis" ist kein gültiges JSON/)
    const broken = await tool.run({ file_name: 'm.excalidraw', diagram: 'matrix', quadrants, y_axis: '{"label":"Wichtigkeit"' }, ctx())
    expect(broken.ok).toBe(false)
    expect(broken.content).toMatch(/"y_axis"/)
    const wrongType = await tool.run({ file_name: 'm.excalidraw', diagram: 'matrix', quadrants, x_axis: ['Dringlichkeit'] }, ctx())
    expect(wrongType.ok).toBe(false)
    expect(wrongType.content).toMatch(/"x_axis" muss ein Objekt mit label, low und high sein/)
  })

  it('Schaubild: Stationen als JSON-Text werden gelesen, Fehler nennen Art und Station', async () => {
    expect((await tool.run({ file_name: 's.excalidraw', diagram: 'schaubild', title: 'T' }, ctx())).content).toMatch(/"stations" fehlt/)
    const res = await tool.run({
      file_name: 's.excalidraw', diagram: 'schaubild', title: 'T',
      stations: JSON.stringify([{ title: 'Eins', blocks: [{ type: 'torte' }] }, { title: 'Zwei', blocks: [{ type: 'text', text: 'x' }] }])
    }, ctx())
    expect(res.ok).toBe(false)
    expect(res.content).toMatch(/Das Schaubild wurde nicht erzeugt: Station 1, Baustein 1: Baustein „torte" unbekannt/)
    expect(res.content).toMatch(/diagram: "schaubild"/)
  })

  it('Schaubild: kaputter JSON-Text (eine Klammer zu viel) nennt den Ausweg', async () => {
    const res = await tool.run({ file_name: 's.excalidraw', diagram: 'schaubild', title: 'T', stations: '[{"title":"Eins","blocks":[{"type":"text","text":"x"}]}]}]' }, ctx())
    expect(res.ok).toBe(false)
    expect(res.content).toMatch(/"stations" ist kein gültiges JSON\. Übergib "stations" direkt als Liste, nicht als Text/)
  })

  it('Begriffsnetz: Listen als JSON-Text werden gelesen, Fehler nennen die Art', async () => {
    const res = await tool.run({
      file_name: 'b.excalidraw', diagram: 'begriffsnetz',
      concepts: JSON.stringify([{ text: 'A' }, { text: 'B' }, { text: 'C' }]),
      relations: JSON.stringify([{ from: 'A', to: 'B', label: 'r' }, { from: 'B', to: 'A', label: 's' }])
    }, ctx())
    expect(res.ok).toBe(false)
    expect(res.content).toMatch(/Das Begriffsnetz wurde nicht erzeugt: Begriff „C" hat keine Beziehung/)
    expect((await tool.run({ file_name: 'b.excalidraw', diagram: 'begriffsnetz', concepts: [{ text: 'A' }] }, ctx())).content).toMatch(/"relations" fehlt/)
  })

  it('Schaubild: ein Bild, das es im Lauf nicht gibt, wird abgelehnt und der Weg genannt', async () => {
    const c = ctx()
    ;(c.run as unknown as { results: Map<string, unknown> }).results = new Map()
    const res = await tool.run({
      file_name: 's.excalidraw', diagram: 'schaubild', title: 'Thema',
      stations: [
        { title: 'Eins', image: 'waage.jpg', blocks: [{ type: 'text', text: 'Ein Satz.' }] },
        { title: 'Zwei', blocks: [{ type: 'text', text: 'Noch ein Satz.' }] }
      ]
    }, c)
    expect(res.ok).toBe(false)
    expect(res.content).toMatch(/Bild "waage\.jpg" gibt es in diesem Lauf nicht.*generate_image/)
  })

  it('Schaubild als Gesamtbild: Formfehler werden abgelehnt, nie still umgedeutet', async () => {
    const areas = [{ title: 'A', role: 'quelle', boxes: [{ title: 'eins' }] }, { title: 'B', role: 'kern', boxes: [{ title: 'zwei' }] }]
    const links = [{ from: 'A', to: 'B' }]
    const base = { file_name: 'g.excalidraw', diagram: 'schaubild', title: 'T' }
    const run = async (extra: Record<string, unknown>): Promise<string> => {
      const res = await tool.run({ ...base, ...extra }, ctx())
      expect(res.ok).toBe(false)
      return res.content
    }
    expect(await run({ layout: 'kreis', areas, links })).toMatch(/"layout" ist "kreis" — erlaubt sind "stationen" und "gesamtbild"/)
    expect(await run({ areas, links })).toMatch(/zusätzlich layout: "gesamtbild" setzen/)
    expect(await run({ layout: 'gesamtbild', areas, links, stations: [{ title: 'x', blocks: [] }] })).toMatch(/nicht beides/)
    expect(await run({ layout: 'gesamtbild', areas, links, image: 'bild.jpg' })).toMatch(/Im Gesamtbild gibt es keine Bilder/)
    expect(await run({ layout: 'gesamtbild', links })).toMatch(/"areas" fehlt/)
    expect(await run({ layout: 'gesamtbild', areas })).toMatch(/"links" fehlt/)
    expect(await run({ layout: 'gesamtbild', areas, links, closing: 'Fazit' })).toMatch(/"closing" ist kein gültiges JSON/)
    // Listen als JSON-Text werden gelesen; inhaltliche Fehler nennen Art und Ausweg.
    const bad = await run({ layout: 'gesamtbild', areas: JSON.stringify(areas), links: JSON.stringify([{ from: 'A', to: 'C' }]) })
    expect(bad).toMatch(/Das Schaubild wurde nicht erzeugt: Pfeil 1: „to" ist „C" — das ist kein Titel eines Bereichs/)
    expect(bad).toMatch(/diagram: "schaubild", layout: "gesamtbild"/)
    // Lücken aus der Code-Prüfung (agy F18).
    expect(await run({ layout: 7, areas, links })).toMatch(/"layout" muss "stationen" oder "gesamtbild" sein/)
    expect(await run({ stations: [{ title: 'x', blocks: [{ type: 'text', text: 'y' }] }, { title: 'z', blocks: [{ type: 'text', text: 'y' }] }], links })).toMatch(/"links" und "closing" gibt es nur im Gesamtbild/)
    expect(await run({ layout: 'gesamtbild', areas: [{ ...areas[0], attached: { title: 'N', role: 'werkzeug', boxes: [{ title: 'x' }], image: 'b.jpg' } }, areas[1]], links })).toMatch(/Im Gesamtbild gibt es keine Bilder/)
    expect(await run({ layout: 'Gesamtbild' })).toMatch(/Nötig sind in EINEM Aufruf: file_name, diagram, layout, title, areas, links/)
    const wrongType = await tool.run({ file_name: 'g.excalidraw', diagram: 7, title: 'T' }, ctx())
    expect(wrongType.content).toMatch(/"diagram" muss "mindmap", "matrix", "begriffsnetz" oder "schaubild" sein/)
    const onlyLinks = await tool.run({ file_name: 'g.excalidraw', title: 'T', links }, ctx())
    expect(onlyLinks.content).toMatch(/zusätzlich diagram: "schaubild" setzen/)
    const noDiagram = await tool.run({ file_name: 'g.excalidraw', title: 'T', layout: 'gesamtbild', areas, links }, ctx())
    expect(noDiagram.ok).toBe(false)
    expect(noDiagram.content).toMatch(/zusätzlich diagram: "schaubild" setzen/)
  })
})
