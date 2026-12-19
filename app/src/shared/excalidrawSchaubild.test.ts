import { describe, expect, it } from 'vitest'
import { buildExcalidrawSchaubild, SCHAUBILD_LIMITS, type SchaubildImage, type SchaubildInput } from './excalidrawSchaubild'
import { buildExcalidrawGesamtbild } from './excalidrawGesamtbild'
import { MindmapInputError } from './excalidrawMindmap'
import { NOTE_KINDS } from './noteKind'

const NOW = 1_760_000_000_000
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type El = any

function issuesOf(fn: () => unknown): string[] {
  try { fn() } catch (e) { if (e instanceof MindmapInputError) return e.issues; throw e }
  return []
}

const INDEX: SchaubildInput = {
  title: 'Der Vault-Index von MindGraph Notes',
  subtitle: 'Wie MindGraph Ihre Notizen durchsuchbar macht',
  stations: [
    {
      title: 'MindGraph Notes in einem Satz',
      blocks: [
        { type: 'ablauf', steps: [
          { title: 'Ihr Vault', text: 'ein Ordner mit Markdown-Dateien auf Ihrem Rechner' },
          { title: 'MindGraph Notes', text: 'Editor, Wissensgraph, Aufgaben und Notiz-Agent arbeiten auf diesen Dateien' },
          { title: 'Lokale KI', text: 'rechnet auf Ihrem Rechner', highlight: true }
        ] },
        { type: 'hinweis', text: 'Problem: Rund 3000 Notizen passen in kein Sprachmodell auf einmal.' }
      ]
    },
    {
      title: 'Wie eine Frage beantwortet wird (Schritt für Schritt)', short: 'Frage und Antwort',
      blocks: [
        { type: 'ablauf', steps: [
          { title: 'Frage' }, { title: 'In Zahlen umrechnen' }, { title: 'Vergleichen' },
          { title: 'Streng filtern' }, { title: 'Frische prüfen' }, { title: 'Antwort mit Belegen', highlight: true }
        ] },
        { type: 'hinweis', items: ['Findet Bedeutung, nicht nur Wörter.', 'Wer nutzt ihn? Der Vault-Chat und der Notiz-Agent.'] }
      ]
    },
    {
      title: 'Index oder nachtrainiertes Modell?',
      blocks: [{
        type: 'vergleich',
        columns: [{ title: 'Vault-Index', sub: 'Nachschlagen' }, { title: 'Nachtrainiertes Modell', sub: 'Auswendiglernen', kind: 'problem' }],
        rows: [
          { label: 'Neue Notiz', cells: ['Ist nach Sekunden auffindbar.', 'Kommt erst mit dem nächsten Training ins Modell.'] },
          { label: 'Datenschutz', cells: ['Notizen bleiben auf Ihrem Rechner.', 'Lokal nur mit starker Hardware.'] }
        ]
      }]
    },
    {
      title: 'Die Faustregel',
      blocks: [
        { type: 'kernaussage', text: 'Wissen gehört in den Index. Verhalten höchstens ins Modell.' },
        { type: 'text', text: 'Nachtrainieren lohnt sich erst, wenn Messungen an echten Fragen zeigen, dass die Suche die richtige Stelle nicht findet.' },
        { type: 'karten', cards: [{ title: 'Zweite Wortsuche' }, { title: 'Fast-Doppel erkennen', text: 'gleiche Stücke nur einmal' }, { title: 'Belegprüfung', link: '[[Notizen/Belege]]' }] }
      ]
    }
  ]
}

const build = (input: SchaubildInput = INDEX): { elements: El[]; summary: string; json: string } => {
  const res = buildExcalidrawSchaubild(input, { now: NOW, resolveLink: t => ({ path: t }) })
  return { elements: JSON.parse(res.json).elements, summary: res.summary, json: res.json }
}

describe('Schaubild: Aufbau', () => {
  const { elements, summary } = build()
  const byId = new Map<string, El>(elements.map((e: El) => [e.id, e]))
  const frames = elements.filter((e: El) => e.type === 'frame')

  it('eine Startfolie und je Station ein Rahmen im Format 16:9, benannt nach dem Kurztitel', () => {
    expect(frames).toHaveLength(5)
    expect(frames.map((f: El) => f.name)).toEqual(['Start', '1 · MindGraph Notes in einem Satz', '2 · Frage und Antwort', '3 · Index oder nachtrainiertes Modell?', '4 · Die Faustregel'])
    for (const f of frames) expect(f.width / f.height).toBeCloseTo(16 / 9)
    expect(summary).toBe('Schaubild, 4 Stationen, 8 Bausteine, 1 Links')
  })

  it('Schlangenlinie: obere Reihe nach rechts, untere zurück', () => {
    const [start, s1, s2, s3, s4] = frames
    expect(s1.x).toBeGreaterThan(start.x)
    expect(s2.x).toBeGreaterThan(s1.x)
    expect(s3.y).toBeGreaterThan(s2.y)
    expect(s3.x).toBe(s2.x)
    expect(s4.x).toBe(s1.x)
  })

  it('IDs eindeutig, Verweise stimmen in beide Richtungen', () => {
    expect(byId.size).toBe(elements.length)
    for (const el of elements) {
      if (el.type === 'text' && el.containerId) {
        expect(byId.get(el.containerId).boundElements.some((b: El) => b.type === 'text' && b.id === el.id)).toBe(true)
      }
      if (el.type === 'arrow') {
        for (const b of [el.startBinding, el.endBinding].filter(Boolean)) {
          expect(byId.get(b.elementId).boundElements.some((x: El) => x.type === 'arrow' && x.id === el.id)).toBe(true)
        }
        expect(el.points[0]).toEqual([0, 0])
      }
      for (const b of el.boundElements ?? []) expect(byId.has(b.id)).toBe(true)
      if (el.frameId) expect(byId.get(el.frameId)?.type).toBe('frame')
    }
  })

  it('Kinder liegen ganz im eigenen Rahmen und stehen in der Liste vor ihm', () => {
    const index = new Map(elements.map((e: El, i: number) => [e.id, i]))
    for (const el of elements) {
      if (!el.frameId) continue
      const f = byId.get(el.frameId)
      expect(index.get(el.id)!).toBeLessThan(index.get(f.id)!)
      const xs = el.type === 'arrow' ? el.points.map((p: number[]) => el.x + p[0]) : [el.x, el.x + el.width]
      const ys = el.type === 'arrow' ? el.points.map((p: number[]) => el.y + p[1]) : [el.y, el.y + el.height]
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(f.x)
      expect(Math.max(...xs)).toBeLessThanOrEqual(f.x + f.width)
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(f.y)
      expect(Math.max(...ys)).toBeLessThanOrEqual(f.y + f.height)
    }
  })

  it('gebundener Text passt in seinen Kasten', () => {
    for (const el of elements) {
      if (el.type !== 'text' || !el.containerId) continue
      const c = byId.get(el.containerId)
      expect(el.width, el.text).toBeLessThanOrEqual(c.width - 10)
      expect(el.height, el.text).toBeLessThanOrEqual(c.height - 10)
    }
  })

  it('Sprungknöpfe und Startkarten zeigen auf vorhandene Elemente, Notiz-Links bleiben Wikilinks', () => {
    const links = elements.filter((e: El) => e.link).map((e: El) => e.link as string)
    const jumps = links.filter(l => l.startsWith('#element='))
    for (const l of jumps) expect(byId.has(l.slice('#element='.length)), l).toBe(true)
    // Startfolie: 4 Karten + Übersicht + Start; je Station: zurück, Übersicht, weiter/zum Anfang.
    expect(jumps).toHaveLength(4 + 2 + 4 * 3)
    expect(links.filter(l => !l.startsWith('#element='))).toEqual(['[[Notizen/Belege]]'])
    // Jede Station ist von der Startfolie aus erreichbar.
    for (const f of frames.slice(1)) expect(jumps).toContain(`#element=${f.id}`)
  })

  it('Übersicht springt auf eine unsichtbare, gesperrte Fläche um alle Rahmen', () => {
    const o = elements.find((e: El) => e.customData?.mindgraph?.generator === 'schaubild')
    expect(o.locked).toBe(true)
    expect(o.strokeColor).toBe('transparent')
    for (const f of frames) {
      expect(f.x).toBeGreaterThan(o.x)
      expect(f.y).toBeGreaterThan(o.y)
      expect(f.x + f.width).toBeLessThan(o.x + o.width)
      expect(f.y + f.height).toBeLessThan(o.y + o.height)
    }
    expect(Math.min(...elements.map((e: El) => e.x))).toBeGreaterThanOrEqual(0)
  })

  it('Wegpfeile: einer zwischen je zwei Stationen, außerhalb der Rahmen', () => {
    const path = elements.filter((e: El) => e.type === 'arrow' && !e.frameId)
    expect(path).toHaveLength(4)
    for (const a of path) expect(a.strokeWidth).toBe(4)
  })

  it('Ablauf: Pfeile zwischen den Schritten sind an die Kästen gebunden; ab 5 Schritten zwei Reihen', () => {
    const inFrame = (i: number): El[] => elements.filter((e: El) => e.frameId === frames[i].id)
    expect(inFrame(1).filter((e: El) => e.type === 'arrow')).toHaveLength(2)
    const six = inFrame(2).filter((e: El) => e.type === 'arrow')
    expect(six).toHaveLength(5)
    for (const a of six) { expect(a.startBinding).toBeTruthy(); expect(a.endBinding).toBeTruthy() }
    expect(six.filter((a: El) => a.points.length === 4)).toHaveLength(1)
  })

  it('Vergleich: Spalte mit kind trägt die Kategoriefarbe', () => {
    const red = elements.filter((e: El) => e.type === 'rectangle' && e.strokeColor === NOTE_KINDS.problem.dotColor)
    expect(red).toHaveLength(3) // Kopf + 2 Zeilen
    expect(red.filter((e: El) => e.backgroundColor === NOTE_KINDS.problem.canvasColor)).toHaveLength(2)
  })

  it('gleiche Eingabe ergibt dieselbe Datei', () => {
    expect(build().json).toBe(build().json)
  })

  it('Stil „skizze" nutzt Excalifont und verzichtet auf Zeichen, die die Schrift nicht hat', () => {
    const sk = build({ ...INDEX, style: 'skizze' }).elements
    for (const t of sk.filter((e: El) => e.type === 'text')) expect(t.fontFamily).toBe(5)
    expect(sk.filter((e: El) => e.type === 'frame')).toHaveLength(5)
  })

  it('Hausdesign färbt Akzent und Flächen', () => {
    const res = buildExcalidrawSchaubild(INDEX, { now: NOW, resolveLink: t => ({ path: t }), brand: { fill: '#123456', tint: '#eeeeff' } })
    const els: El[] = JSON.parse(res.json).elements
    expect(els.some(e => e.backgroundColor === '#123456')).toBe(true)
    expect(els.some(e => e.strokeColor === '#10696b')).toBe(false)
  })

  it('acht Stationen (Höchstzahl) ergeben neun Rahmen in zwei Reihen', () => {
    const many = build({ title: 'Viele', stations: Array.from({ length: 8 }, (_v, i) => ({ title: `Station ${i + 1}`, blocks: [{ type: 'text', text: 'Inhalt' }] })) }).elements
    const f = many.filter((e: El) => e.type === 'frame')
    expect(f).toHaveLength(9)
    expect(new Set(f.map((x: El) => x.y)).size).toBe(2)
  })
})

describe('Schaubild: Ablehnungen', () => {
  const station = (blocks: SchaubildInput['stations'][number]['blocks'], title = 'S'): SchaubildInput['stations'][number] => ({ title, blocks })
  const two = (first: SchaubildInput['stations'][number]): SchaubildInput => ({ title: 'T', stations: [first, station([{ type: 'text', text: 'x' }], 'Zwei')] })

  it('zu wenige und zu viele Stationen', () => {
    expect(issuesOf(() => build({ title: 'T', stations: [station([{ type: 'text', text: 'x' }])] })).join()).toMatch(/1 Stationen — mindestens 2/)
    const nine = Array.from({ length: 9 }, () => station([{ type: 'text', text: 'x' }]))
    expect(issuesOf(() => build({ title: 'T', stations: nine })).join()).toMatch(new RegExp(`höchstens ${SCHAUBILD_LIMITS.maxStations}`))
  })

  it('fehlender Titel, Station ohne Bausteine, unbekannter Baustein', () => {
    expect(issuesOf(() => build({ title: '', stations: INDEX.stations })).join()).toMatch(/Titel: Text fehlt/)
    expect(issuesOf(() => build(two(station([])))).join()).toMatch(/keine Bausteine/)
    expect(issuesOf(() => build(two(station([{ type: 'tortendiagramm' }])))).join()).toMatch(/Baustein „tortendiagramm" unbekannt — erlaubt sind ablauf, karten, vergleich, hinweis, kernaussage, text/)
  })

  it('Vergleich: Zellenzahl muss zur Spaltenzahl passen', () => {
    const bad = two(station([{ type: 'vergleich', columns: [{ title: 'A' }, { title: 'B' }], rows: [{ label: 'Zeile', cells: ['nur eine'] }] }]))
    expect(issuesOf(() => build(bad)).join()).toMatch(/Zeile 1: 1 Zellen — es müssen 2 sein/)
  })

  it('zu volle Station wird benannt, statt Text abzuschneiden', () => {
    const long = 'Ein ziemlich langer Satz, der in der schmalen Zelle über mehrere Zeilen läuft und so die Zeile hoch macht, bis nichts mehr passt.'
    const full = two(station([
      { type: 'vergleich', columns: [{ title: 'A' }, { title: 'B' }, { title: 'C' }], rows: Array.from({ length: 8 }, (_v, i) => ({ label: `Zeile ${i + 1}`, cells: [long, long, long] })) }
    ], 'Volle Station'))
    expect(issuesOf(() => build(full)).join()).toMatch(/Station 1 \(„Volle Station"\) ist zu voll/)
  })

  it('Stationstitel, der nicht in eine Zeile passt', () => {
    const wide = 'W'.repeat(SCHAUBILD_LIMITS.maxStationTitleChars)
    expect(issuesOf(() => build(two(station([{ type: 'text', text: 'x' }], wide)))).join()).toMatch(/der Titel passt nicht in eine Zeile/)
  })

  it('Zeichen außerhalb der Schrift, zu lange Texte, unbekannte Kategorie', () => {
    expect(issuesOf(() => build(two(station([{ type: 'kernaussage', text: 'Los 🚀' }])))).join()).toMatch(/ist in der Schrift nicht verfügbar/)
    expect(issuesOf(() => build(two(station([{ type: 'kernaussage', text: 'a'.repeat(SCHAUBILD_LIMITS.maxStatementChars + 1) }])))).join()).toMatch(/höchstens 180/)
    const kind = two(station([{ type: 'vergleich', columns: [{ title: 'A', kind: 'rot' }, { title: 'B' }], rows: [{ label: 'Z', cells: ['a', 'b'] }] }]))
    expect(issuesOf(() => build(kind)).join()).toMatch(/Kategorie „rot" unbekannt/)
  })

  it('Links: nur Wikilinks auf auffindbare Notizen', () => {
    const cards = (link: string): SchaubildInput => two(station([{ type: 'karten', cards: [{ title: 'A', link }, { title: 'B' }] }]))
    expect(issuesOf(() => build(cards('https://example.org'))).join()).toMatch(/nur \[\[Notizname\]\]/)
    const missing = (): unknown => buildExcalidrawSchaubild(cards('[[Fehlt]]'), { now: NOW, resolveLink: () => ({ error: 'Notiz „Fehlt" gibt es nicht' }) })
    expect(issuesOf(missing).join()).toMatch(/Notiz „Fehlt" gibt es nicht/)
  })
})

describe('Schaubild: Skill-Beispiel', () => {
  it('jedes Beispiel aus der SKILL.md wird so angenommen, wie es dort steht', async () => {
    const fs = await import('fs')
    const path = await import('path')
    const md = fs.readFileSync(path.resolve(__dirname, '../../resources/starter-skills/schaubild/SKILL.md'), 'utf8')
    const examples = [...md.matchAll(/```json\n([\s\S]*?)\n```/g)].map(m => JSON.parse(m[1]))
    expect(examples).toHaveLength(2)
    for (const example of examples) expect(example.diagram).toBe('schaubild')
    const stationen = examples.find(e => !e.layout)!
    expect(buildExcalidrawSchaubild(stationen, { now: NOW }).summary).toBe('Schaubild, 2 Stationen, 4 Bausteine')
    const gesamt = examples.find(e => e.layout === 'gesamtbild')!
    expect(buildExcalidrawGesamtbild(gesamt, { now: NOW }).summary).toBe('Schaubild als Gesamtbild, 4 Bereiche, 8 Kästen, 4 Pfeile')
  })
})

describe('Schaubild mit Bildern', () => {
  const img = (id: string, width: number, height: number): SchaubildImage => ({ id, mimeType: 'image/jpeg', dataURL: `data:image/jpeg;base64,${id}`, width, height })
  const base: SchaubildInput = {
    title: 'Mülltrennung',
    stations: [
      { title: 'Was gehört wohin', image: 'tonnen.jpg', blocks: [{ type: 'karten', cards: [{ title: 'Papier', text: 'blaue Tonne' }, { title: 'Glas', text: 'Container' }] }] },
      { title: 'Warum trennen', blocks: [{ type: 'kernaussage', text: 'Sortenrein lässt sich verwerten.' }] }
    ]
  }
  const build = (input: SchaubildInput, images: Record<string, SchaubildImage>) => JSON.parse(buildExcalidrawSchaubild(input, { now: NOW, images }).json)
  const frameOf = (scene: El, name: string): El => scene.elements.find((e: El) => e.type === 'frame' && String(e.name).startsWith(name))

  it('setzt das Bild rechts in die Station, im Seitenverhältnis, und legt die Bytes einmal ab', () => {
    const scene = build(base, { 'tonnen.jpg': img('aaa', 1200, 900) })
    const images = scene.elements.filter((e: El) => e.type === 'image')
    expect(images).toHaveLength(1)
    const im = images[0]
    const frame = frameOf(scene, '1')
    expect(im.frameId).toBe(frame.id)
    expect(im.width / im.height).toBeCloseTo(1200 / 900, 2)
    expect(im.width).toBeLessThanOrEqual(500)
    expect(im.x + im.width).toBeCloseTo(frame.x + 1600 - 70, 1)
    expect(im.y).toBeGreaterThan(frame.y + 150 - 1)
    expect(im.y + im.height).toBeLessThanOrEqual(frame.y + 900 - 96 + 0.01)
    expect(im).toMatchObject({ fileId: 'aaa', status: 'saved', scale: [1, 1], crop: null })
    expect(scene.files.aaa).toMatchObject({ id: 'aaa', mimeType: 'image/jpeg', dataURL: 'data:image/jpeg;base64,aaa' })
    // Der Inhalt weicht dem Bild aus.
    const cards = scene.elements.filter((e: El) => e.type === 'rectangle' && e.frameId === frame.id && e.width > 200)
    for (const c of cards) expect(c.x + c.width).toBeLessThanOrEqual(im.x - 56 + 0.01)
    // Kinder stehen vor ihrem Rahmen.
    expect(scene.elements.indexOf(im)).toBeLessThan(scene.elements.indexOf(frame))
  })

  it('verkleinert ein Hochformat, bis es in die Höhe passt', () => {
    const scene = build(base, { 'tonnen.jpg': img('hoch', 900, 1600) })
    const im = scene.elements.find((e: El) => e.type === 'image')
    expect(im.height).toBeLessThanOrEqual(900 - 96 - 150 + 0.01)
    expect(im.width / im.height).toBeCloseTo(900 / 1600, 2)
  })

  it('setzt ein Titelbild neben den Titel der Startfolie, über den Sprungkarten', () => {
    const scene = build({ ...base, image: 'titel.jpg' }, { 'tonnen.jpg': img('aaa', 1200, 900), 'titel.jpg': img('bbb', 1600, 900) })
    const start = frameOf(scene, 'Start')
    const im = scene.elements.find((e: El) => e.type === 'image' && e.frameId === start.id)
    expect(im.fileId).toBe('bbb')
    expect(im.width).toBeLessThanOrEqual(540)
    const jump = scene.elements.filter((e: El) => e.frameId === start.id && typeof e.link === 'string' && e.link.startsWith('#element=') && e.height > 60)
    expect(jump.length).toBe(2)
    for (const j of jump) expect(j.y).toBeGreaterThanOrEqual(im.y + im.height)
    expect(Object.keys(scene.files).sort()).toEqual(['aaa', 'bbb'])
  })

  it('dasselbe Bild in zwei Stationen steht nur einmal in der Datei', () => {
    const two = { ...base, stations: base.stations.map(st => ({ ...st, image: 'tonnen.jpg' })) }
    const scene = build(two, { 'tonnen.jpg': img('aaa', 1200, 900) })
    expect(scene.elements.filter((e: El) => e.type === 'image')).toHaveLength(2)
    expect(Object.keys(scene.files)).toEqual(['aaa'])
  })

  it('lehnt ein unbekanntes Bild ab und nennt den Ausweg', () => {
    const issues = issuesOf(() => buildExcalidrawSchaubild(base, { now: NOW, images: {} }))
    expect(issues.join(' ')).toMatch(/Station 1: Bild „tonnen\.jpg" gibt es in diesem Lauf nicht — zuerst mit generate_image/)
    expect(issuesOf(() => buildExcalidrawSchaubild({ ...base, image: 7 }, { now: NOW, images: { 'tonnen.jpg': img('aaa', 4, 3) } })).join(' ')).toMatch(/Startfolie: „image" muss der Dateiname/)
  })

  it('ohne Bilder bleibt die Datei wie bisher (keine Bildelemente, leere files)', () => {
    const plain = { ...base, stations: base.stations.map(({ image: _i, ...st }) => st) }
    const scene = build(plain, {})
    expect(scene.elements.some((e: El) => e.type === 'image')).toBe(false)
    expect(scene.files).toEqual({})
  })

  it('nennt die Zahl der Bilder in der Zusammenfassung', () => {
    expect(buildExcalidrawSchaubild(base, { now: NOW, images: { 'tonnen.jpg': img('aaa', 1200, 900) } }).summary).toBe('Schaubild, 2 Stationen, 2 Bausteine, 1 Bild')
  })
})
