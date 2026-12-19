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
/** Trifft die Strecke p→q das Rechteck? (Liang–Barsky, unabhängig vom Baustein nachgebaut) */
const segHits = (p: number[], q: number[], r: Rect): boolean => {
  let t0 = 0, t1 = 1
  const dx = q[0] - p[0], dy = q[1] - p[1]
  for (const [pp, qq] of [[-dx, p[0] - r.x], [dx, r.x + r.w - p[0]], [-dy, p[1] - r.y], [dy, r.y + r.h - p[1]]]) {
    if (pp === 0) { if (qq < 0) return false; continue }
    const t = qq / pp
    if (pp < 0) { if (t > t1) return false; if (t > t0) t0 = t } else { if (t < t0) return false; if (t < t1) t1 = t }
  }
  return true
}
const shrink = (r: Rect, d: number): Rect => ({ x: r.x + d, y: r.y + d, w: r.w - 2 * d, h: r.h - 2 * d })
/**
 * Rechnet an der fertigen Zeichnung nach: Kein Pfeil läuft durch einen Rahmen oder Knopf, keine
 * Pfeilbeschriftung liegt auf einem Rahmen, einem Knopf, einer anderen Beschriftung oder unter einem
 * fremden Pfeil. Gibt die Zahl der geprüften Beschriftungen zurück.
 */
const expectClean = (els: El[]): number => {
  const abs = (a: El): number[][] => (a.points as number[][]).map(p => [a.x + p[0], a.y + p[1]])
  const arrows = els.filter(e => e.type === 'arrow')
  const solid = els.filter(e => e.type === 'rectangle' && e.strokeColor !== 'transparent')
  const labels = els.filter(e => e.type === 'text' && e.fontSize === 26 && e.strokeColor === '#1e1e1e')
  for (const a of arrows) {
    const pts = abs(a)
    for (let k = 1; k < pts.length; k++) for (const r of solid) {
      expect(segHits(pts[k - 1], pts[k], shrink(rectOf(r), r.link ? 0 : 2)), `Pfeil ${JSON.stringify(pts)} läuft durch ein Rechteck bei ${r.x},${r.y}`).toBe(false)
    }
  }
  labels.forEach((l, i) => {
    const lr = rectOf(l)
    for (const r of solid) expect(hit(lr, rectOf(r)), `Beschriftung „${l.originalText}" liegt auf einem Rechteck`).toBe(false)
    labels.slice(i + 1).forEach(o => expect(hit(lr, rectOf(o)), `Beschriftungen „${l.originalText}" und „${o.originalText}" überdecken sich`).toBe(false))
    for (const a of arrows) {
      if (a.id === l.containerId) continue
      const pts = abs(a)
      for (let k = 1; k < pts.length; k++) expect(segHits(pts[k - 1], pts[k], lr), `Ein Pfeil läuft durch die Beschriftung „${l.originalText}"`).toBe(false)
    }
  })
  return labels.length
}
const area = (title: string, role = 'mensch', extra: Record<string, unknown> = {}): GesamtbildInput['areas'][number] => ({ title, role, boxes: [{ title: 'Kasten' }], ...extra })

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
      expect(p.x + p.width).toBeLessThanOrEqual(1500)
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

  it('kein Pfeil läuft durch einen Bereich oder Knopf, keine Beschriftung liegt unter einem Pfeil', () => {
    expect(expectClean(build(vorbild()).els)).toBe(3)
    const withLabel = vorbild()
    ;(withLabel.areas[3].attached as any).label = 'nur mit Zustimmung'
    expect(expectClean(build(withLabel).els)).toBe(4)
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

  it('ist auch im Stil „skizze" sauber', () => {
    expect(expectClean(build({ ...vorbild(), style: 'skizze' }).els)).toBe(3)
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

  it('zwei Bereiche ohne Pfeil dazwischen teilen sich eine Spalte; ein Pfeil dazwischen trennt sie', () => {
    const four = (links: GesamtbildInput['links']): GesamtbildInput => ({ title: 'T', areas: [area('A', 'quelle'), area('B', 'kern'), area('C'), area('D', 'ergebnis')], links })
    const same = build(four([{ from: 'A', to: 'B' }, { from: 'A', to: 'C' }, { from: 'B', to: 'D' }, { from: 'C', to: 'D' }]))
    expect(same.frameOf('B').x).toBe(same.frameOf('C').x)
    const split = build(four([{ from: 'A', to: 'B' }, { from: 'A', to: 'C' }, { from: 'B', to: 'C' }, { from: 'C', to: 'D' }]))
    expect(split.frameOf('B').x).toBeLessThan(split.frameOf('C').x)
    expectClean(split.els)
  })

  it('ein Kreislauf ordnet sich in jeder Reihenfolge der Bereiche gleich (agy F16)', () => {
    const names = ['Schule', 'Medienzentrum', 'Lehrkraft', 'Rückgabe']
    const links = [{ from: 'Schule', to: 'Medienzentrum' }, { from: 'Medienzentrum', to: 'Lehrkraft' }, { from: 'Lehrkraft', to: 'Rückgabe' }, { from: 'Rückgabe', to: 'Medienzentrum', label: 'wieder verfügbar' }]
    const perms = (xs: string[]): string[][] => (xs.length <= 1 ? [xs] : xs.flatMap((v, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map(r => [v, ...r])))
    for (const order of perms(names)) {
      const { frameOf, els } = build({ title: 'T', areas: order.map(t => area(t)), links })
      const xs = names.map(t => frameOf(t).x)
      expect(xs, order.join(' ')).toEqual([...xs].sort((a, b) => a - b))
      expect(new Set(xs).size).toBe(4)
      expect(els.filter(e => e.type === 'arrow' && !e.startBinding)).toHaveLength(1)
    }
  })

  it('eine Abkürzung, die in der Liste vor dem Hauptweg steht, dreht den Kreis nicht um (agy F21)', () => {
    const links = [{ from: 'S', to: 'C' }, { from: 'S', to: 'A' }, { from: 'A', to: 'B' }, { from: 'B', to: 'C' }, { from: 'C', to: 'A' }]
    const { frameOf, els } = build({ title: 'T', areas: ['S', 'A', 'B', 'C'].map(t => area(t)), links })
    const xs = ['S', 'A', 'B', 'C'].map(t => frameOf(t).x)
    expect(xs).toEqual([...xs].sort((a, b) => a - b))
    expect(new Set(xs).size).toBe(4)
    expectClean(els)
  })

  it('zwei Stränge, einer mündet in den anderen: nur der echte Rückweg zählt, kein unnötig langer Pfeil (agy F21)', () => {
    const L = (from: string, to: string): { from: string; to: string } => ({ from, to })
    const { frameOf, els } = build({
      title: 'T', areas: ['L1', 'M1', 'M2', 'R1', 'L2', 'M3', 'R2'].map(t => area(t)),
      links: [L('L1', 'M1'), L('M1', 'R1'), L('L1', 'M2'), L('M2', 'R1'), L('L1', 'R1'), L('R1', 'L1'), L('L2', 'M3'), L('M3', 'R2'), L('R2', 'M1')]
    })
    const x = (t: string): number => frameOf(t).x
    expect(x('L1')).toBeLessThan(x('M1'))
    expect(x('M1')).toBeLessThan(x('R1'))
    expect(x('L2')).toBeLessThan(x('M3'))
    expect(x('R2')).toBeLessThan(x('M1'))
    // frei: der Rückweg R1 → L1 und der eine lange Pfeil L1 → R1
    expect(els.filter(e => e.type === 'arrow' && !e.startBinding)).toHaveLength(2)
    expectClean(els)
  })

  it('drei Rückwege zum Anfang bleiben drei Rückwege — der Anfang rutscht nicht ans Ende', () => {
    const chain = ['A', 'B', 'C', 'D', 'E']
    const input: GesamtbildInput = { title: 'T', areas: chain.map(t => area(t)), links: [...chain.slice(1).map((t, i) => ({ from: chain[i], to: t })), { from: 'E', to: 'A' }, { from: 'D', to: 'A' }] }
    const { frameOf } = build(input)
    expect(frameOf('A').x).toBeLessThan(frameOf('B').x)
  })

  it('der Pfeil zum Anhängsel und seine Beschriftung gehören zur Gruppe des Bereichs (agy F22)', () => {
    const { els, frameOf } = build({
      title: 'T', areas: [area('A', 'quelle', { attached: { title: 'Neben', role: 'werkzeug', boxes: [{ title: 'x' }], label: 'liegt bei' } }), area('B', 'kern')],
      links: [{ from: 'A', to: 'B', label: 'weiter' }]
    })
    const group = (frameOf('A').groupIds as string[])[0]
    expect(group).toBeTruthy()
    expect(frameOf('Neben').groupIds).toEqual([group])
    const toAtt = els.find(e => e.type === 'arrow' && (e.points as number[][]).length === 3 && (e.endBinding as { elementId: string }).elementId === frameOf('A').id)!
    expect(toAtt.groupIds).toEqual([group])
    expect(els.find(e => e.type === 'text' && e.text === 'liegt bei')!.groupIds).toEqual([group])
    // Pfeile ZWISCHEN Bereichen bleiben außerhalb jeder Gruppe.
    expect(els.find(e => e.type === 'text' && e.text === 'weiter')!.groupIds).toEqual([])
  })

  it('Rücken nur mit Gewinn: volle Zielspalte und mehr lange Pfeile bleiben aus (agy F25)', () => {
    const L = (from: string, to: string): { from: string; to: string } => ({ from, to })
    const full = build({ title: 'T', areas: ['A1', 'A2', 'B1', 'B2', 'B3', 'C'].map(t => area(t)), links: [L('A1', 'B1'), L('A1', 'B2'), L('A1', 'B3'), L('B1', 'C'), L('B2', 'C'), L('B3', 'C'), L('A2', 'C')] })
    expect(full.frameOf('A2').x).toBe(full.frameOf('A1').x)
    const fan = build({ title: 'T', areas: ['A1', 'A2', 'A3', 'B1', 'B2', 'X', 'E'].map(t => area(t)), links: [L('A1', 'B1'), L('A2', 'B1'), L('A3', 'B1'), L('B1', 'B2'), L('B2', 'E'), L('A1', 'X'), L('A2', 'X'), L('A3', 'X'), L('X', 'E')] })
    expect(fan.frameOf('X').x).toBe(fan.frameOf('B1').x)
    expect(fan.els.filter(e => e.type === 'arrow' && !e.startBinding)).toHaveLength(1)
  })

  it('wenige Rückpfeile schlagen viele; die Struktur schlägt die Reihenfolge; gestrichelt allein dreht nichts um (agy F26)', () => {
    const L = (from: string, to: string, dashed = false): { from: string; to: string; dashed: boolean } => ({ from, to, dashed })
    // Raute mit einem Rückpfeil, Bereiche in umgekehrter Reihenfolge angegeben.
    const raute = build({ title: 'T', areas: ['D', 'B3', 'B2', 'B1', 'A'].map(t => area(t)), links: [L('A', 'B1'), L('A', 'B2'), L('A', 'B3'), L('B1', 'D'), L('B2', 'D'), L('B3', 'D'), L('D', 'A')] })
    expect(raute.frameOf('A').x).toBeLessThan(raute.frameOf('B1').x)
    expect(raute.frameOf('B1').x).toBeLessThan(raute.frameOf('D').x)
    expect(raute.els.filter(e => e.type === 'arrow' && !e.startBinding)).toHaveLength(1)
    // Kreislauf mit zweitem Rückweg, umgekehrte Reihenfolge: Der Einstieg von außen entscheidet.
    const zwei = build({ title: 'T', areas: ['Rückgabe', 'Lehrkraft', 'Medienzentrum', 'Schule'].map(t => area(t)), links: [L('Schule', 'Medienzentrum'), L('Medienzentrum', 'Lehrkraft'), L('Lehrkraft', 'Rückgabe'), L('Rückgabe', 'Medienzentrum'), L('Lehrkraft', 'Medienzentrum')] })
    const xs = ['Schule', 'Medienzentrum', 'Lehrkraft', 'Rückgabe'].map(t => zwei.frameOf(t).x)
    expect(xs).toEqual([...xs].sort((a, b) => a - b))
    // Optionaler, gestrichelter Vorwärtspfeil im Kreis.
    const opt = build({ title: 'T', areas: ['A', 'B', 'C'].map(t => area(t)), links: [L('A', 'B', true), L('B', 'C'), L('C', 'A')] })
    expect(opt.frameOf('A').x).toBeLessThan(opt.frameOf('B').x)
    expect(opt.frameOf('B').x).toBeLessThan(opt.frameOf('C').x)
  })

  it('400 Zufallsbilder: gezeichnet wird nur sauber, und jeder gebundene Pfeil läuft nach rechts', () => {
    let seed = 20261219
    const rnd = (k: number): number => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % k }
    let drawn = 0
    for (let run = 0; run < 400; run++) {
      const n = 2 + rnd(6)
      const names = Array.from({ length: n }, (_v, i) => `B${i}`)
      const links: Array<{ from: string; to: string; label?: string; dashed?: boolean }> = []
      // Jeder Bereich bekommt mindestens einen Pfeil, dazu ein paar zufällige (auch zurück).
      for (let i = 1; i < n; i++) links.push({ from: names[rnd(i)], to: names[i] })
      for (let k = rnd(4); k > 0 && links.length < 12; k--) {
        const a = rnd(n), b = rnd(n)
        if (a !== b) links.push({ from: names[a], to: names[b], ...(rnd(2) ? { label: 'Beschriftung' } : {}), ...(rnd(4) === 0 ? { dashed: true } : {}) })
      }
      let res: ReturnType<typeof build>
      try { res = build({ title: 'T', areas: names.map(t => area(t)), links }) } catch (e) {
        expect((e as Error).name, JSON.stringify(links)).toBe('MindmapInputError')
        continue
      }
      drawn++
      expectClean(res.els)
      for (const a of res.els.filter(e => e.type === 'arrow' && e.startBinding)) {
        const pts = a.points as number[][]
        if (Math.abs(pts[pts.length - 1][0]) > 100) expect(pts[pts.length - 1][0], JSON.stringify(links)).toBeGreaterThan(0)
      }
    }
    expect(drawn).toBeGreaterThan(200)
  })

  it('zwei lange Pfeile und zwei Rückpfeile mit Beschriftung bleiben sauber', () => {
    const chain = ['A', 'B', 'C', 'D', 'E']
    const { els } = build({
      title: 'T', areas: chain.map(t => area(t)),
      links: [
        { from: 'A', to: 'B', label: 'Beschriftung im Kanal eins' }, { from: 'B', to: 'C', label: 'Beschriftung im Kanal zwei' }, { from: 'C', to: 'D', label: 'drei' }, { from: 'D', to: 'E' },
        { from: 'A', to: 'D', label: 'langer Weg von A nach D' }, { from: 'B', to: 'E', label: 'langer Weg von B nach E' },
        { from: 'E', to: 'A', label: 'zurück an den Anfang' }, { from: 'D', to: 'B', label: 'zurück zu B' }
      ]
    })
    expect(els.filter(e => e.type === 'arrow' && !e.startBinding)).toHaveLength(4)
    expect(expectClean(els)).toBe(7)
  })

  it('drei Bereiche in einer Spalte mit Pfeilen von und zu jedem, kreuzende Nachbarpfeile', () => {
    const { els } = build({
      title: 'T', areas: [area('Oben links', 'quelle'), area('Unten links', 'quelle'), area('M1'), area('M2', 'kern'), area('M3'), area('Ziel', 'ergebnis')],
      links: [
        { from: 'Oben links', to: 'M3', label: 'quer nach unten' }, { from: 'Unten links', to: 'M1', label: 'quer nach oben' }, { from: 'Oben links', to: 'M2' },
        { from: 'M1', to: 'Ziel', label: 'eins' }, { from: 'M2', to: 'Ziel', label: 'zwei' }, { from: 'M3', to: 'Ziel', label: 'drei' }
      ]
    })
    expect(expectClean(els)).toBe(5)
  })

  it('acht Bereiche in einer Kette: Titel und Sprungleiste enden vor 1500, in beiden Stilen', () => {
    for (const style of ['klar', 'skizze']) {
      const names = Array.from({ length: 8 }, (_v, i) => `Bereich Nummer ${i + 1}`)
      const { els, jumps } = build({
        title: 'Ein langer Titel für ein Bild mit acht Bereichen', style,
        areas: names.map((t, i) => area(t, 'mensch', { short: `Kurzname ${i + 1}xxxx`.slice(0, 14) })),
        links: names.slice(1).map((t, i) => ({ from: names[i], to: t }))
      })
      const ids = new Set(jumps.map(j => j.id))
      const top = els.filter(e => e.type === 'rectangle' && e.link && ids.has(String(e.link).slice(9))).sort((a, b) => a.y - b.y)
      const bar = top.filter(e => e.y < top[0].y + 130)
      expect(bar.length).toBeGreaterThanOrEqual(9)
      for (const p of bar) expect(p.x + p.width, style).toBeLessThanOrEqual(1500)
      const head = els.find(e => e.type === 'text' && e.fontSize === 72)!
      expect(head.x + head.width).toBeLessThanOrEqual(1500)
      expectClean(els)
    }
  })

  it('schmales Bild mit vier Schlusskästen: die Schlussreihe bricht um statt abzulehnen', () => {
    const { frameOf, texts } = build({
      title: 'T', style: 'skizze', areas: [area('A', 'quelle'), area('B', 'kern')], links: [{ from: 'A', to: 'B' }],
      closing: { title: 'Fazit', boxes: [1, 2, 3, 4].map(k => ({ title: `Punkt ${k}`, text: 'Ein Erläuterungstext, der in einem normalen Kasten in drei Zeilen passt, nicht mehr.' })) }
    })
    const ys = new Set(texts.filter(t => /^Punkt \d$/.test(t.text)).map(t => t.y))
    expect(ys.size).toBe(2)
    expect(frameOf('Fazit').width).toBeLessThanOrEqual(1500)
  })

  it('der letzte Knopf führt an den Anfang — mit und ohne Schlussreihe zum ersten Bereich', () => {
    const base: GesamtbildInput = { title: 'T', areas: [area('A', 'quelle'), area('B', 'kern')], links: [{ from: 'A', to: 'B' }] }
    for (const input of [base, { ...base, closing: { title: 'Fazit', boxes: [{ title: 'eins' }, { title: 'zwei' }] } }]) {
      const { els, jumps } = build(input)
      const label = els.find(e => e.type === 'text' && e.text === 'Zum Anfang')!
      expect(els.find(e => e.id === label.containerId)!.link).toBe(`#element=${jumps[1].id}`)
    }
  })
})

describe('Gesamtbild: Kleinigkeiten', () => {
  const two = (title: string): GesamtbildInput => ({
    title: 'T', areas: [{ title, role: 'quelle', boxes: [{ title: 'eins' }] }, { title: 'B', role: 'kern', boxes: [{ title: 'zwei' }] }],
    links: [{ from: title, to: 'B' }], closing: { title: 'Der Preis', boxes: [{ title: 'pflegen' }, { title: 'prüfen' }] }
  })
  it('ein langer Titel ohne Kurznamen wird abgelehnt — die App kürzt nicht selbst', () => {
    const long = two('Anfrage der Schule')
    expect(() => buildExcalidrawGesamtbild(long, { now: NOW })).toThrow(/mehr als 14 Zeichen — zusätzlich „short" angeben/)
    ;(long.areas[0] as any).short = 'Anfrage'
    expect(build(long).texts.filter(t => t.fontSize === 22).map(t => t.text)).toContain('1 Anfrage')
    expect(build(two('Medienzentrum1')).texts.map(t => t.text)).toContain('1 Medienzentrum1')
  })
  it('steht in jeder Spalte nur ein Bereich, beginnen alle auf gleicher Höhe — auch mit Anhängsel', () => {
    const { frameOf } = build({
      title: 'T', areas: [area('A', 'quelle', { attached: { title: 'Neben', role: 'werkzeug', boxes: [{ title: 'x' }] } }), area('B', 'kern', { boxes: [{ title: '1' }, { title: '2' }, { title: '3' }] }), area('C', 'ergebnis')],
      links: [{ from: 'A', to: 'B' }, { from: 'B', to: 'C' }]
    })
    expect(new Set(['A', 'B', 'C'].map(t => frameOf(t).y)).size).toBe(1)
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
  it('drei Zeilen im Kasten werden gezeichnet und gemeldet, vier abgelehnt', () => {
    const three = base(); (three.areas[0].boxes as any[])[0].text = 'Ein Erläuterungstext, der in einem normalen Kasten gerade noch in drei Zeilen passt.'
    const res = buildExcalidrawGesamtbild(three, { now: NOW })
    expect(res.summary).toMatch(/Eng: „Ein Erläuterungstext, der in e" läuft über 3 Zeilen/)
    // Mit breiten Buchstaben reichen 89 Zeichen für vier Zeilen — dann greift die Zeilengrenze vor der Zeichengrenze.
    const four = base(); (four.areas[0].boxes as any[])[0].text = Array.from({ length: 10 }, () => 'MMMMMMMM').join(' ')
    expectIssue(four, 'Zeilen im Kasten — höchstens 3')
  })
  it('mehr als zwei lange Pfeile, mehr als zwei Rückpfeile', () => {
    const chain = ['A', 'B', 'C', 'D', 'E']
    const mk = (extra: GesamtbildInput['links']): GesamtbildInput => ({ title: 'T', areas: chain.map(t => area(t)), links: [...chain.slice(1).map((t, i) => ({ from: chain[i], to: t })), ...extra] })
    expectIssue(mk([{ from: 'A', to: 'C' }, { from: 'A', to: 'D' }, { from: 'B', to: 'E' }]), '3 Pfeile überspringen eine Spalte')
    // Drei getrennte Hin-und-zurück-Paare: Hier gibt es keine Lösung mit weniger als drei Rückpfeilen.
    const pairs: GesamtbildInput = { title: 'T', areas: ['A', 'B', 'C', 'D', 'E', 'F'].map(t => area(t)), links: [
      { from: 'A', to: 'B' }, { from: 'B', to: 'A' }, { from: 'B', to: 'C' }, { from: 'C', to: 'D' }, { from: 'D', to: 'C' },
      { from: 'D', to: 'E' }, { from: 'E', to: 'F' }, { from: 'F', to: 'E' }
    ] }
    expectIssue(pairs, '3 Pfeile führen zurück')
  })
  it('Anhängsel und Schlussreihe: falsche Angaben werden benannt', () => {
    const a = base(); a.areas[0].attached = { title: 'Neben', role: 'quelle', boxes: [{ title: 'x' }], arrow: 'hoch' }; expectIssue(a, 'erlaubt sind in (zum Bereich), out (vom Bereich) und none')
    const b = base(); b.areas[0].attached = { title: 'Neben', role: 'quelle', boxes: [] }; expectIssue(b, 'Anhängsel: 0 Kästen in „boxes" — mindestens 1')
    const c = base(); c.closing = { title: 'Fazit', boxes: [{ title: 'nur einer' }] }; expectIssue(c, 'Schlussreihe: 1 Kästen in „boxes" — mindestens 2')
    const d = base(); d.areas[0].attached = JSON.stringify({ title: 'Neben', role: 'werkzeug', boxes: [{ title: 'x' }] }); expect(issuesOf(d)).toEqual([])
    const e = base(); e.areas[0].attached = JSON.stringify({ title: 'Neben', role: 'werkzeug', boxes: [{ title: 'x' }], image: 'b.jpg' }); expectIssue(e, 'Im Gesamtbild gibt es keine Bilder')
  })
  it('zu viele Bereiche oder Pfeile lösen keine falschen Folgefehler aus', () => {
    const names = Array.from({ length: 9 }, (_v, i) => `B${i + 1}`)
    const nine = issuesOf({ title: 'T', areas: names.map(t => area(t)), links: names.slice(1).map((t, i) => ({ from: names[i], to: t })) })
    expect(nine).toHaveLength(1)
    expect(nine[0]).toContain('9 Bereiche in „areas" — höchstens 8')
    const many = base()
    many.areas.push(area('C'))
    many.links = [...Array.from({ length: 12 }, () => ({ from: 'A', to: 'B' })), { from: 'B', to: 'C' }]
    expect(issuesOf(many).join(' | ')).not.toContain('hat keinen Pfeil')
  })
  it('Zeichen, die die Schrift nicht hat', () => {
    const i = base(); (i.areas[0].boxes as any[])[0].title = 'Idee 💡'
    expectIssue(i, 'nicht verfügbar')
  })
})
