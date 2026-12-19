import { describe, it, expect } from 'vitest'
import { buildExcalidrawGesamtbild, type GesamtbildInput } from './excalidrawGesamtbild'
import { MindmapInputError } from './excalidrawMindmap'

const NOW = 1_700_000_000_000

type El = Record<string, any>
interface Rect { x: number; y: number; w: number; h: number }
const rectOf = (e: El): Rect => ({ x: e.x, y: e.y, w: e.width, h: e.height })
const hit = (a: Rect, b: Rect, pad = 0): boolean => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad
const inside = (inner: Rect, outer: Rect): boolean => inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h

/** Das vom Nutzer für gut befundene Vorbild (Plan Rev. 3, „Das Vorbild nach Rev. 3"). */
const vorbild = (): GesamtbildInput => ({
  title: 'Vom Bestand zum Ergebnis', subtitle: 'Ich weiß, dass ich es notiert habe, aber ich finde es nicht.',
  areas: [
    { title: 'Mein Bestand', short: 'Bestand', role: 'quelle', boxes: [{ title: 'Projekte' }, { title: 'Bereiche' }, { title: 'Ressourcen' }, { title: 'Archiv' }, { title: 'Skills', text: 'Baupläne für neue Produkte', highlight: true }], note: 'Gepflegt nach PARA. Was schlecht gepflegt ist, wird auch schlecht gefunden.' },
    { title: 'Durchsuchbarer Index', short: 'Index', role: 'werkzeug', boxes: [{ title: 'Findet nach Bedeutung', text: 'nicht nur nach Wörtern' }] },
    { title: 'Chat', role: 'mensch', boxes: [{ title: 'Meine Notizen fragen', text: 'Antwort mit Fundstelle' }, { title: 'Frei chatten', text: 'wie bei ChatGPT, ohne meine Daten' }] },
    { title: 'Agent', role: 'kern', boxes: [{ title: 'Macht aus meinen Daten neue Produkte' }], attached: { title: 'Web und Cloud', role: 'aussen', boxes: [{ title: 'Nur nach Freigabe' }], arrow: 'in', dashed: true } },
    { title: 'Entwurf: neue Produkte', short: 'Entwurf', role: 'ergebnis', boxes: [{ title: 'Schaubild' }, { title: 'Mindmap' }, { title: 'Präsentation' }, { title: 'Excel-Tabelle' }] },
    { title: 'Ich prüfe', short: 'Prüfen', role: 'mensch', boxes: [{ title: 'An der Quelle', text: 'Namen, Termine, Zahlen' }], attached: { title: 'Ich übernehme', role: 'mensch', boxes: [{ title: 'oder verwerfe' }], arrow: 'out' } }
  ],
  links: [
    { from: 'Mein Bestand', to: 'Durchsuchbarer Index' },
    { from: 'Durchsuchbarer Index', to: 'Chat', label: 'Fundstellen' },
    { from: 'Durchsuchbarer Index', to: 'Agent' },
    { from: 'Mein Bestand', to: 'Agent', label: 'Baupläne aus den Skills, Dateien direkt' },
    { from: 'Agent', to: 'Entwurf: neue Produkte' },
    { from: 'Entwurf: neue Produkte', to: 'Ich prüfe' },
    { from: 'Ich prüfe', to: 'Mein Bestand', label: 'Übernommene Notizen stehen im Index' }
  ],
  closing: { title: 'Was mir das erleichtert', boxes: [{ title: 'Finden statt suchen', text: 'Die Antwort nennt die Fundstelle.' }, { title: 'Zusammenhänge sehen' }, { title: 'Gleiches Format ohne Neubau' }, { title: 'Der Preis', text: 'Daten pflegen, Ergebnisse prüfen.', muted: true }] }
})

const build = (input: GesamtbildInput, options: Record<string, unknown> = {}) => {
  const res = buildExcalidrawGesamtbild(input, { now: NOW, ...options })
  const els = JSON.parse(res.json).elements as El[]
  const jumps = els.filter(e => e.type === 'rectangle' && e.strokeColor === 'transparent')
  const texts = els.filter(e => e.type === 'text')
  const titleOf = (name: string): El => texts.find(t => t.text === name && t.fontSize === 40)!
  /** Rahmen eines Bereichs: das sichtbare Rechteck, das den Bereichstitel umschließt und am kleinsten ist. */
  const frameOf = (name: string): El => {
    const t = rectOf(titleOf(name))
    return els.filter(e => e.type === 'rectangle' && e.strokeColor !== 'transparent' && !e.link && inside(t, rectOf(e))).sort((a, b) => a.width * a.height - b.width * b.height)[0]
  }
  return { res, els, jumps, texts, frameOf }
}
const issuesOf = (input: GesamtbildInput): string[] => {
  try { buildExcalidrawGesamtbild(input, { now: NOW }) } catch (e) { if (e instanceof MindmapInputError) return e.issues; throw e }
  return []
}
/** Alle Strecken eines Pfeils als schmale Rechtecke. */
const segments = (a: El): Rect[] => (a.points as number[][]).slice(1).map((p, i) => {
  const q = a.points[i]
  const x1 = a.x + q[0], y1 = a.y + q[1], x2 = a.x + p[0], y2 = a.y + p[1]
  return { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) }
})

describe('Gesamtbild: das Vorbild', () => {
  it('baut sechs Bereiche in fünf Spalten, Chat über Agent', () => {
    const { res, frameOf } = build(vorbild())
    expect(res.summary).toContain('Schaubild als Gesamtbild, 6 Bereiche, 16 Kästen, 7 Pfeile')
    const x = (n: string): number => frameOf(n).x
    expect(x('Mein Bestand')).toBeLessThan(x('Durchsuchbarer Index'))
    expect(x('Durchsuchbarer Index')).toBeLessThan(x('Chat'))
    expect(x('Chat')).toBe(x('Agent'))
    expect(frameOf('Chat').y).toBeLessThan(frameOf('Agent').y)
    expect(x('Agent')).toBeLessThan(x('Entwurf: neue Produkte'))
    expect(x('Entwurf: neue Produkte')).toBeLessThan(x('Ich prüfe'))
    // Anhängsel direkt unter ihrem Bereich, gleiche Spalte.
    expect(x('Web und Cloud')).toBe(x('Agent'))
    expect(frameOf('Web und Cloud').y).toBeGreaterThan(frameOf('Agent').y + frameOf('Agent').height)
    expect(frameOf('Web und Cloud').strokeStyle).toBe('dashed')
  })

  it('ist bei gleicher Eingabe Zeichen für Zeichen gleich', () => {
    expect(build(vorbild()).res.json).toBe(build(vorbild()).res.json)
  })

  it('Sprungrechtecke stehen zuerst, sind gesperrt und tragen die Kennung', () => {
    const { els, jumps } = build(vorbild())
    expect(jumps).toHaveLength(1 + 6 + 1) // ganzes Bild, sechs Bereiche, Schlussreihe
    expect(els.slice(0, jumps.length).every(e => e.strokeColor === 'transparent' && e.locked === true)).toBe(true)
    expect(jumps[0].customData).toEqual({ mindgraph: { generator: 'schaubild', layout: 'gesamtbild', version: 1 } })
    // Sonst ist nichts gesperrt (Bereiche bleiben verschiebbar).
    expect(els.filter(e => e.locked).length).toBe(jumps.length)
  })

  it('Titel und Sprungleiste liegen im ersten Bildschirm', () => {
    const { els, jumps } = build(vorbild())
    const nav = els.filter(e => e.type === 'rectangle' && e.link === `#element=${jumps[0].id}`)[0]
    const bar = els.filter(e => e.type === 'rectangle' && e.link && e.y === nav.y)
    expect(bar).toHaveLength(8)
    for (const p of bar) {
      expect(p.x).toBeGreaterThanOrEqual(0)
      expect(p.x + p.width).toBeLessThanOrEqual(1500 + 40)
      expect(p.y + p.height).toBeLessThanOrEqual(800)
    }
    // Jeder Knopf zeigt auf ein vorhandenes Sprungrechteck.
    const ids = new Set(jumps.map(j => j.id))
    for (const e of els.filter(x => x.link)) expect(ids.has(String(e.link).replace('#element=', ''))).toBe(true)
  })

  it('der Ausschnitt eines Bereichs enthält ihn, sein Anhängsel, seine Knöpfe und den Zulieferer nebenan', () => {
    const { els, jumps, frameOf } = build(vorbild())
    const agentCut = rectOf(jumps[4])
    for (const n of ['Agent', 'Web und Cloud', 'Durchsuchbarer Index']) expect(inside(rectOf(frameOf(n)), agentCut)).toBe(true)
    expect(inside(rectOf(frameOf('Ich prüfe')), agentCut)).toBe(false)
    // Die drei Knöpfe über „Agent" liegen im Ausschnitt.
    const a = frameOf('Agent')
    const pills = els.filter(e => e.type === 'rectangle' && e.link && e.x >= a.x && e.x < a.x + a.width && e.y < a.y && e.y > a.y - 90)
    expect(pills).toHaveLength(3)
    for (const p of pills) expect(inside(rectOf(p), agentCut)).toBe(true)
  })

  it('kein Pfeil läuft durch einen fremden Bereich, keine Beschriftung liegt auf einem Bereich oder einer anderen', () => {
    const { els, texts, frameOf } = build(vorbild())
    const names = ['Mein Bestand', 'Durchsuchbarer Index', 'Chat', 'Agent', 'Web und Cloud', 'Entwurf: neue Produkte', 'Ich prüfe', 'Ich übernehme']
    const frames = names.map(n => rectOf(frameOf(n)))
    const shrink = (r: Rect): Rect => ({ x: r.x + 6, y: r.y + 6, w: r.w - 12, h: r.h - 12 })
    for (const a of els.filter(e => e.type === 'arrow')) {
      for (const seg of segments(a)) for (const f of frames) {
        // Schräge Nachbarpfeile liegen als Hüllrechteck im Zwischenraum; Start und Ziel berühren nur den Rand.
        expect(hit(seg, shrink(f)), `Pfeil ${JSON.stringify(a.points)} trifft einen Bereich`).toBe(false)
      }
    }
    const labels = texts.filter(t => t.fontSize === 26 && ['Fundstellen', 'Baupläne aus den Skills, Dateien direkt', 'Übernommene Notizen stehen im Index'].includes(t.originalText))
    expect(labels).toHaveLength(3)
    labels.forEach((l, i) => {
      for (const f of frames) expect(hit(rectOf(l), f)).toBe(false)
      labels.slice(i + 1).forEach(o => expect(hit(rectOf(l), rectOf(o))).toBe(false))
    })
  })

  it('Nachbarpfeile sind gebunden, die Beschriftung sitzt auf dem mittleren Punkt; lange Pfeile sind frei', () => {
    const { els } = build(vorbild())
    const arrows = els.filter(e => e.type === 'arrow')
    const bound = arrows.filter(a => a.startBinding && a.endBinding)
    const free = arrows.filter(a => !a.startBinding && !a.endBinding)
    expect(free).toHaveLength(2)      // Bestand → Agent (lang), Ich prüfe → Bestand (zurück)
    expect(bound).toHaveLength(5 + 2) // fünf Nachbarpfeile, zwei Anhängsel
    for (const a of free) expect(a.points).toHaveLength(6)
    const labelled = bound.filter(a => a.boundElements.some((b: El) => b.type === 'text'))
    expect(labelled).toHaveLength(1)
    const a = labelled[0]
    expect(a.points).toHaveLength(3)
    const t = els.find(e => e.id === a.boundElements.find((b: El) => b.type === 'text').id)!
    expect(t.containerId).toBe(a.id)
    expect(t.x + t.width / 2).toBeCloseTo(a.x + a.points[1][0], 0)
    expect(t.y + t.height / 2).toBeCloseTo(a.y + a.points[1][1], 0)
  })

  it('Knöpfe sind grau, der Kern trägt die Hausfarbe samt eigener Schriftfarbe', () => {
    const { els, frameOf, texts } = build(vorbild(), { brand: { fill: '#e30a17', tint: '#fde8e9', text: '#b00812' } })
    for (const p of els.filter(e => e.type === 'rectangle' && e.link)) expect(p.strokeColor).toBe('#6b6b6b')
    expect(frameOf('Agent').strokeColor).toBe('#e30a17')
    expect(frameOf('Agent').strokeWidth).toBe(4)
    expect(texts.find(t => t.text === 'Agent' && t.fontSize === 40)!.strokeColor).toBe('#b00812')
    expect(frameOf('Mein Bestand').strokeColor).toBe('#1d4ed8') // die übrigen Rollen bleiben
  })

  it('baut auch im Stil „skizze"', () => {
    const input = vorbild()
    input.areas[4].title = 'Entwurf neuer Produkte' // Excalifont: ohne Zeichen, die fehlen könnten
    input.links[4].to = input.links[5].from = 'Entwurf neuer Produkte'
    expect(build({ ...input, style: 'skizze' }).res.summary).toContain('6 Bereiche')
  })
})

describe('Gesamtbild: Anordnung', () => {
  const simple = (extra: Partial<GesamtbildInput> = {}): GesamtbildInput => ({
    title: 'Ablauf', areas: [
      { title: 'A', role: 'quelle', boxes: [{ title: 'eins' }] },
      { title: 'B', role: 'kern', boxes: [{ title: 'zwei' }] },
      { title: 'C', role: 'ergebnis', boxes: [{ title: 'drei' }] }
    ], links: [{ from: 'A', to: 'B' }, { from: 'B', to: 'C' }], ...extra
  })

  it('die Reihenfolge in „areas" bestimmt die Spalten nicht — nur die Pfeile', () => {
    const input = simple()
    input.areas.reverse() // C, B, A: erst das Ziel erzählen, dann den Weg
    const { frameOf, els } = build(input)
    expect(frameOf('A').x).toBeLessThan(frameOf('B').x)
    expect(frameOf('B').x).toBeLessThan(frameOf('C').x)
    expect(els.filter(e => e.type === 'arrow').every(a => a.startBinding)).toBe(true) // kein Rückpfeil
  })

  it('ein Kreis ergibt genau einen Rückpfeil, auch aus der letzten Spalte', () => {
    const { els } = build(simple({ links: [{ from: 'A', to: 'B' }, { from: 'B', to: 'C' }, { from: 'C', to: 'A', label: 'von vorn' }] }))
    expect(els.filter(e => e.type === 'arrow' && !e.startBinding)).toHaveLength(1)
  })

  it('zwei Bereiche derselben Spalte direkt untereinander: senkrechter Pfeil', () => {
    const { els, frameOf } = build({
      title: 'T', areas: [
        { title: 'A', role: 'quelle', boxes: [{ title: 'eins' }] }, { title: 'B', role: 'kern', boxes: [{ title: 'zwei' }] },
        { title: 'C', role: 'mensch', boxes: [{ title: 'drei' }] }, { title: 'D', role: 'ergebnis', boxes: [{ title: 'vier' }] }
      ], links: [{ from: 'A', to: 'B' }, { from: 'A', to: 'C' }, { from: 'B', to: 'D' }, { from: 'C', to: 'D' }]
    })
    expect(frameOf('B').x).toBe(frameOf('C').x)
    expect(els.filter(e => e.type === 'arrow')).toHaveLength(4)
  })
})

describe('Gesamtbild: Kleinigkeiten', () => {
  const two = (title: string): GesamtbildInput => ({
    title: 'T', areas: [{ title, role: 'quelle', boxes: [{ title: 'eins' }] }, { title: 'B', role: 'kern', boxes: [{ title: 'zwei' }] }],
    links: [{ from: title, to: 'B' }], closing: { title: 'Der Preis', boxes: [{ title: 'pflegen' }, { title: 'prüfen' }] }
  })
  it('ohne Kurznamen kürzt die Sprungleiste an der Wortgrenze', () => {
    const nav = (title: string): string[] => build(two(title)).texts.filter(t => t.fontSize === 22).map(t => t.text)
    expect(nav('Fertiges Dokument')).toContain('1 Fertiges')
    expect(nav('Entwurf: neue Produkte')).toContain('1 Entwurf: neue')
    expect(nav('Durchsuchbarkeitsindex')).toContain('1 Durchsuchbark.')
  })
  it('eine Schlussreihe mit zwei Kästen wird nicht über die ganze Breite gezogen', () => {
    const { frameOf } = build(two('A'))
    expect(frameOf('Der Preis').width).toBeLessThanOrEqual(2 * 36 + 2 * 640 + 26)
  })
})

describe('Gesamtbild: Ablehnungen', () => {
  const base = (): GesamtbildInput => ({
    title: 'T', areas: [{ title: 'A', role: 'quelle', boxes: [{ title: 'eins' }] }, { title: 'B', role: 'kern', boxes: [{ title: 'zwei' }] }],
    links: [{ from: 'A', to: 'B' }]
  })
  const expectIssue = (input: GesamtbildInput, part: string): void => {
    const issues = issuesOf(input)
    expect(issues.join(' | ')).toContain(part)
  }

  it('unbekannte Rolle nennt die erlaubten', () => {
    const i = base(); i.areas[0].role = 'bestand'
    expectIssue(i, 'erlaubt sind quelle, werkzeug, mensch, kern, aussen, ergebnis')
  })
  it('unbekannter Titel in einem Pfeil nennt die vorhandenen', () => {
    const i = base(); i.links[0].to = 'Bee'
    expectIssue(i, 'kein Titel eines Bereichs. Vorhanden: „A", „B"')
  })
  it('Selbstpfeil, doppelter Pfeil, doppelter Titel, Bereich ohne Pfeil', () => {
    const a = base(); a.links.push({ from: 'A', to: 'A' }); expectIssue(a, 'zu sich selbst')
    const b = base(); b.links.push({ from: 'A', to: 'B' }); expectIssue(b, 'gibt es schon')
    const c = base(); c.areas.push({ title: 'a', role: 'mensch', boxes: [{ title: 'x' }] }); expectIssue(c, 'kommt zweimal vor')
    const d = base(); d.areas.push({ title: 'C', role: 'mensch', boxes: [{ title: 'x' }] }); expectIssue(d, 'Bereich „C" hat keinen Pfeil')
  })
  it('ohne Pfeile: Hinweis auf die Stationen-Form', () => {
    const i = base(); i.links = []
    expectIssue(i, 'Ohne Zusammenhang die Form mit „stations" nehmen')
  })
  it('mehr als drei untereinander (Anhängsel zählen mit)', () => {
    const i = base()
    i.areas.push({ title: 'C', role: 'mensch', boxes: [{ title: 'x' }] }, { title: 'D', role: 'mensch', boxes: [{ title: 'x' }] }, { title: 'E', role: 'mensch', boxes: [{ title: 'x' }] })
    i.links.push({ from: 'A', to: 'C' }, { from: 'A', to: 'D' }, { from: 'A', to: 'E' })
    expectIssue(i, 'Zu viele Bereiche untereinander (4')
  })
  it('zu viele Kästen, zu langer Kastentext', () => {
    const a = base(); a.areas[0].boxes = Array.from({ length: 7 }, (_v, k) => ({ title: `K${k}` })); expectIssue(a, 'höchstens 6')
    const b = base(); (b.areas[0].boxes as any[])[0].text = 'Ein viel zu langer Erläuterungstext, der sich über sehr viele Zeilen ziehen würde und nicht mehr in den Kasten passt, egal wie.'; expectIssue(b, 'höchstens 90')
  })
  it('Zeichen, die die Schrift nicht hat', () => {
    const i = base(); (i.areas[0].boxes as any[])[0].title = 'Idee 💡'
    expectIssue(i, 'nicht verfügbar')
  })
})
