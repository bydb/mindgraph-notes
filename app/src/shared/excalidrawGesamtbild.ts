// Schaubild als GESAMTBILD (Werkzeug `write_excalidraw`, `diagram: "schaubild"`, `layout: "gesamtbild"`).
//
// Die Stationen-Form (excalidrawSchaubild.ts) legt gleich große Folien nebeneinander. Das Gesamtbild
// ist EIN zusammenhängendes Bild: Bereiche stehen in Spalten von links nach rechts, Pfeile zeigen,
// was wohin fließt, und unsichtbare Sprungrechtecke zoomen im Vortrag einen Bereich nach dem anderen
// heran. Plan und Prüfbefunde: docs/codex-collab/schaubild-gesamtbild.md (Rev. 3).
//
// Grundsatz wie überall: Das Modell liefert Inhalt und Struktur (Bereiche, Rollen, Kästen, Pfeile
// zwischen Bereichen), Koordinaten, Schrift, Farben und Pfeilführung setzt diese Datei.
//
// Pfeile:
//  - Nachbarspalten: an die Bereiche GEBUNDEN, zwei Punkte (mit Beschriftung
//    drei, die Beschriftung sitzt auf dem mittleren — Excalidraw 0.18.1 legt sie dorthin). Gebunden
//    wird mit `focus: 0`: versetzte Anschlusspunkte schnappen beim ersten Verschieben auf die Mitte.
//  - Über Spalten hinweg und Rückpfeile: rechtwinklig durch Gassen unter den Bereichen, UNGEBUNDEN,
//    Beschriftung als freier Text. Wer einen Bereich verschiebt, zieht diese Pfeile von Hand nach.
//
// Elementreihenfolge: zuerst die unsichtbaren Sprungrechtecke (liegen ganz hinten), dann der Rest.

import {
  MindmapInputError, PETROL, PETROL_TINT, SCENE_MARGIN_X, SCENE_MARGIN_Y, STYLES, TEXT_DARK, WHITE,
  describeChar, isAllowedChar, normalizeText, r2, str
} from './excalidrawMindmap'
import type { DiagramBuildOptions, DiagramBuildResult } from './excalidrawDiagrams'
import { GREY, Scene, parseStyle, type El, type Measured } from './excalidrawSchaubild'

export const GESAMTBILD_ROLES = ['quelle', 'werkzeug', 'mensch', 'kern', 'aussen', 'ergebnis'] as const
export type GesamtbildRole = (typeof GESAMTBILD_ROLES)[number]

export const GESAMTBILD_LIMITS = {
  minAreas: 2, maxAreas: 8, maxBoxes: 6, maxAttachedBoxes: 3, maxPerColumn: 3, minLinks: 1, maxLinks: 12,
  maxLongArrows: 2, maxBackArrows: 2, minClosing: 2, maxClosing: 4,
  maxTitleChars: 80, maxSubtitleChars: 160, maxAreaTitleChars: 40, maxShortChars: 14,
  maxBoxTitleChars: 48, maxBoxTextChars: 90, maxNoteChars: 90, maxLabelChars: 40,
  /** Ab so vielen Zeilen in einem Kasten wird abgelehnt; eine Zeile weniger wird gezeichnet und gemeldet. */
  rejectLines: 4
} as const

export interface GesamtbildBoxInput { title?: unknown; text?: unknown; highlight?: unknown; muted?: unknown }
export interface GesamtbildAttachedInput { title?: unknown; role?: unknown; boxes?: unknown; arrow?: unknown; dashed?: unknown; label?: unknown }
export interface GesamtbildAreaInput { title?: unknown; short?: unknown; role?: unknown; boxes?: unknown; note?: unknown; attached?: unknown }
export interface GesamtbildLinkInput { from?: unknown; to?: unknown; label?: unknown; dashed?: unknown }
export interface GesamtbildInput {
  title: string; subtitle?: string; style?: string
  areas: GesamtbildAreaInput[]; links: GesamtbildLinkInput[]
  closing?: { title?: unknown; boxes?: unknown } | null
}

// ── Maße (px) ────────────────────────────────────────────────────────────────────────────────

const F_TITLE = 72
const F_SUB = 30
const F_AREA = 40
const F_BOX = 34
const F_BOXTEXT = 24
const F_NOTE = 26
const F_LABEL = 26
const F_PILL = 22
const CUT_PAD = 56
const BOX_W = 440
const BOX_GAP = 26
const PAD = 36
const PILL_H = 48
const PILL_GAP = 14
const BTN_ROW = PILL_H + 18
const V_GAP = 130
const ATT_GAP = 130
const CHAN_MIN = 320
const MARGIN_CHAN = 190
const TRACK = 104
/** Titel und Sprungleiste: nach dem Verschieben an den Ursprung endet alles vor x = 1500. */
const HEADER_W = 1500 - SCENE_MARGIN_X - CUT_PAD
const CLOSING_BOX_MAX = 640

const ROLE_COLORS: Record<GesamtbildRole, { stroke: string; tint: string }> = {
  quelle: { stroke: '#1d4ed8', tint: '#dbeafe' },
  werkzeug: { stroke: '#6d28d9', tint: '#ede9fe' },
  mensch: { stroke: '#374151', tint: '#f3f4f6' },
  kern: { stroke: PETROL, tint: PETROL_TINT },
  aussen: { stroke: '#b45309', tint: '#fef3c7' },
  ergebnis: { stroke: '#15803d', tint: '#dcfce7' }
}

interface Tone { stroke: string; tint: string; text: string }
interface Box { title: string; text: string; strong: boolean; muted: boolean }
interface Attached { title: string; role: GesamtbildRole; boxes: Box[]; arrow: 'in' | 'out' | 'none'; dashed: boolean; label: string }
interface Area { title: string; short: string; role: GesamtbildRole; boxes: Box[]; note: string; attached: Attached | null }
interface Link { from: number; to: number; label: string; dashed: boolean }
interface Rect { x: number; y: number; w: number; h: number }

const overlaps = (a: Rect, b: Rect, pad = 0): boolean =>
  a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad
const union = (rs: Rect[]): Rect => {
  const x = Math.min(...rs.map(r => r.x)), y = Math.min(...rs.map(r => r.y))
  return { x, y, w: Math.max(...rs.map(r => r.x + r.w)) - x, h: Math.max(...rs.map(r => r.y + r.h)) - y }
}

// ── Eingabe prüfen ───────────────────────────────────────────────────────────────────────────

function prepare(input: GesamtbildInput, issues: string[]) {
  const L = GESAMTBILD_LIMITS
  const style = parseStyle(input.style, issues)
  const obj = (raw: unknown): Record<string, unknown> => (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {})
  const flag = (raw: unknown): boolean => raw === true || raw === 'true'
  const text = (raw: unknown, where: string, maxChars: number, required = true): string => {
    const t = normalizeText(raw)
    if (!t) { if (required) issues.push(`${where}: Text fehlt`); return '' }
    if ([...t].length > maxChars) issues.push(`${where} („${t.slice(0, 40)}…"): ${[...t].length} Zeichen — höchstens ${maxChars}. Kürzer fassen`)
    const bad = [...new Set([...t].filter(ch => !isAllowedChar(ch, style)))]
    if (bad.length > 0) issues.push(`${where} („${t.slice(0, 40)}"): ${bad.slice(0, 5).map(describeChar).join(', ')} ist in der Schrift nicht verfügbar — nur lateinische Schrift, keine Emojis oder Sonderzeichen`)
    return t
  }
  const role = (raw: unknown, where: string): GesamtbildRole => {
    const r = str(raw).trim().toLowerCase()
    if ((GESAMTBILD_ROLES as readonly string[]).includes(r)) return r as GesamtbildRole
    issues.push(`${where}: Rolle „${str(raw)}" unbekannt — erlaubt sind ${GESAMTBILD_ROLES.join(', ')}`)
    return 'mensch'
  }
  const boxes = (raw: unknown, where: string, min: number, max: number): Box[] => {
    const list = Array.isArray(raw) ? raw : []
    if (list.length < min) issues.push(`${where}: ${list.length} Kästen in „boxes" — mindestens ${min}`)
    if (list.length > max) issues.push(`${where}: ${list.length} Kästen in „boxes" — höchstens ${max}. Zusammenfassen`)
    return list.slice(0, max).map((b, i) => {
      const o = typeof b === 'string' ? { title: b } : obj(b)
      return {
        title: text(o.title, `${where}, Kasten ${i + 1}`, L.maxBoxTitleChars), text: text(o.text, `${where}, Kasten ${i + 1}, Erläuterung`, L.maxBoxTextChars, false),
        strong: flag(o.highlight), muted: flag(o.muted)
      }
    })
  }

  const title = text(input.title, 'Titel', L.maxTitleChars)
  const subtitle = text(input.subtitle, 'Untertitel', L.maxSubtitleChars, false)
  const areasIn = Array.isArray(input.areas) ? input.areas : []
  if (areasIn.length < L.minAreas) issues.push(`${areasIn.length} Bereiche in „areas" — mindestens ${L.minAreas}`)
  if (areasIn.length > L.maxAreas) issues.push(`${areasIn.length} Bereiche in „areas" — höchstens ${L.maxAreas}. Zusammenfassen oder einen Bereich als „attached" an einen anderen hängen`)
  const areas: Area[] = areasIn.slice(0, L.maxAreas).map((a, i) => {
    const o = obj(a)
    const where = `Bereich ${i + 1}`
    const t = text(o.title, `${where}, Titel`, L.maxAreaTitleChars)
    const w = t ? `${where} („${t}")` : where
    let attached: Attached | null = null
    if (o.attached !== undefined && o.attached !== null && o.attached !== '') {
      let rawAt: unknown = o.attached
      if (typeof rawAt === 'string') { try { rawAt = JSON.parse(rawAt) } catch { rawAt = null } }
      const at = obj(rawAt)
      if (at.image) issues.push(`${w}, Anhängsel: Im Gesamtbild gibt es keine Bilder — „image" weglassen`)
      if (Object.keys(at).length === 0) issues.push(`${w}: „attached" muss ein Objekt mit title, role und boxes sein — oder weglassen`)
      else {
        const dir = str(at.arrow).trim().toLowerCase() || 'in'
        if (!['in', 'out', 'none'].includes(dir)) issues.push(`${w}, Anhängsel: „arrow" ist „${str(at.arrow)}" — erlaubt sind in (zum Bereich), out (vom Bereich) und none`)
        attached = {
          title: text(at.title, `${w}, Anhängsel, Titel`, L.maxAreaTitleChars), role: role(at.role, `${w}, Anhängsel`),
          boxes: boxes(at.boxes, `${w}, Anhängsel`, 1, L.maxAttachedBoxes), arrow: (['in', 'out', 'none'].includes(dir) ? dir : 'in') as Attached['arrow'],
          dashed: flag(at.dashed), label: text(at.label, `${w}, Anhängsel, Beschriftung`, L.maxLabelChars, false)
        }
      }
    }
    const short = text(o.short, `${w}, Kurzname`, L.maxShortChars, false)
    // Die App kürzt nicht selbst: an der Wortgrenze abgeschnitten entstand „Anfrage der", „Schule im" (Qwen-4-Lauf 19.12.2026).
    if (t && !short && [...t].length > L.maxShortChars) issues.push(`${w}: der Titel hat mehr als ${L.maxShortChars} Zeichen — zusätzlich „short" angeben, einen Kurznamen für die Sprungleiste (höchstens ${L.maxShortChars} Zeichen, ein vollständiger Begriff)`)
    return {
      title: t, short, role: role(o.role, w),
      boxes: boxes(o.boxes, w, 1, L.maxBoxes), note: text(o.note, `${w}, Merksatz`, L.maxNoteChars, false), attached
    }
  })
  const key = (t: string): string => t.trim().toLowerCase()
  // Titel und Pfeile der GANZEN Eingabe: Was wegen einer Obergrenze abgeschnitten wurde, soll keine
  // falschen Folgefehler auslösen („kein Titel eines Bereichs", „hat keinen Pfeil").
  const allTitles = new Set(areasIn.map(a => key(normalizeText(obj(a).title))))
  const byTitle = new Map<string, number>()
  areas.forEach((a, i) => {
    if (!a.title) return
    if (byTitle.has(key(a.title))) issues.push(`Bereich ${i + 1}: der Titel „${a.title}" kommt zweimal vor — Titel müssen eindeutig sein, „from"/„to" beziehen sich darauf`)
    else byTitle.set(key(a.title), i)
  })

  const linksIn = Array.isArray(input.links) ? input.links : []
  if (linksIn.length < L.minLinks) issues.push('„links" fehlt oder ist leer — ein Gesamtbild braucht Pfeile zwischen den Bereichen (from/to = Titel eines Bereichs). Ohne Zusammenhang die Form mit „stations" nehmen')
  if (linksIn.length > L.maxLinks) issues.push(`${linksIn.length} Pfeile in „links" — höchstens ${L.maxLinks}`)
  const links: Link[] = []
  const seen = new Set<string>()
  linksIn.slice(0, L.maxLinks).forEach((l, i) => {
    const o = obj(l)
    const where = `Pfeil ${i + 1}`
    const find = (raw: unknown, name: string): number => {
      const t = normalizeText(raw)
      const hit = byTitle.get(key(t))
      if (hit === undefined && !allTitles.has(key(t))) issues.push(`${where}: „${name}" ist „${t}" — das ist kein Titel eines Bereichs. Vorhanden: ${areas.map(a => `„${a.title}"`).join(', ')}. Ein Anhängsel („attached") bekommt keinen eigenen Pfeil`)
      return hit ?? -1
    }
    const from = find(o.from, 'from')
    const to = find(o.to, 'to')
    const label = text(o.label, `${where}, Beschriftung`, L.maxLabelChars, false)
    if (from < 0 || to < 0) return
    if (from === to) { issues.push(`${where}: führt von „${areas[from].title}" zu sich selbst`); return }
    if (seen.has(`${from}>${to}`)) { issues.push(`${where}: den Pfeil von „${areas[from].title}" zu „${areas[to].title}" gibt es schon`); return }
    seen.add(`${from}>${to}`)
    links.push({ from, to, label, dashed: flag(o.dashed) })
  })
  areas.forEach((a, i) => {
    const linked = links.some(l => l.from === i || l.to === i) || linksIn.slice(L.maxLinks).some(l => [obj(l).from, obj(l).to].some(t => key(normalizeText(t)) === key(a.title)))
    if (a.title && linksIn.length > 0 && !linked) issues.push(`Bereich „${a.title}" hat keinen Pfeil — verbinden, als „attached" an einen anderen Bereich hängen oder weglassen`)
  })

  let closing: { title: string; boxes: Box[] } | null = null
  const c = obj(input.closing)
  if (Object.keys(c).length > 0) closing = { title: text(c.title, 'Schlussreihe, Titel', L.maxAreaTitleChars), boxes: boxes(c.boxes, 'Schlussreihe', L.minClosing, L.maxClosing) }
  return { style, title, subtitle, areas, links, closing }
}

// ── Bauen ────────────────────────────────────────────────────────────────────────────────────

interface BoxPlan { title: Measured; text: Measured | null; h: number }
interface PanelPlan { title: Measured; cols: number; boxW: number; boxes: BoxPlan[]; rowH: number[]; note: Measured | null; h: number }

export function buildExcalidrawGesamtbild(input: GesamtbildInput, options: DiagramBuildOptions): DiagramBuildResult {
  const issues: string[] = []
  const notices: string[] = []
  const { style, title, subtitle, areas, links, closing } = prepare(input, issues)
  if (issues.length > 0) throw new MindmapInputError(issues)
  const L = GESAMTBILD_LIMITS
  const def = STYLES[style]
  const hex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)
  const brand = options.brand && hex(options.brand.fill) && hex(options.brand.tint) ? options.brand : null
  const kern: Tone = brand ? { stroke: brand.fill, tint: brand.tint, text: hex(brand.text) ? brand.text : brand.fill } : { stroke: PETROL, tint: PETROL_TINT, text: PETROL }
  const tone = (r: GesamtbildRole): Tone => (r === 'kern' ? kern : { ...ROLE_COLORS[r], text: ROLE_COLORS[r].stroke })
  const s = new Scene(JSON.stringify({ d: 'gesamtbild', style, title, subtitle, areas, links, closing }), options.now, def, style)
  const ornate = [...'«»'].every(ch => isAllowedChar(ch, style))

  // 1) Spalten: Kreise brechen, dann längster Weg.
  //    Gesucht ist die KLEINSTE Menge an Pfeilen, ohne die kein Kreis bleibt — bei höchstens zwölf
  //    Pfeilen vollständig durchprobiert. Eine Tiefensuche brach je nach Reihenfolge von Bereichen und
  //    Pfeilen die falsche Kante: Der Ablauf lief rückwärts, oder eine gültige Eingabe galt als „drei
  //    Rückpfeile" (agy F16, F21). Bei Gleichstand gilt als Rückpfeil am ehesten, wer an einem Bereich
  //    endet, in den auch von außerhalb des Kreises ein Pfeil führt (dort steigt man ein), dann der
  //    gestrichelte, dann der, der in der Reihenfolge der Bereiche zurückzeigt, zuletzt der spätere.
  //    „Kleinste Menge" gilt unter den glaubhaften Rückpfeilen (siehe score).
  const n = areas.length
  const reach: boolean[][] = Array.from({ length: n }, (_v, i) => Array.from({ length: n }, (_w, j) => links.some(l => l.from === i && l.to === j)))
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (reach[i][k] && reach[k][j]) reach[i][j] = true
  const sameCycle = (a: number, b: number): boolean => a === b || (reach[a][b] && reach[b][a])
  const inCycle = links.map((_l, li) => li).filter(li => reach[links[li].to][links[li].from])
  const acyclicWithout = (mask: number): boolean => {
    const indeg = new Array<number>(n).fill(0)
    const kept = links.filter((_l, li) => { const k = inCycle.indexOf(li); return k < 0 || !(mask & (1 << k)) })
    kept.forEach(l => indeg[l.to]++)
    const queue = indeg.map((d, i) => (d === 0 ? i : -1)).filter(i => i >= 0)
    let seen = 0
    while (queue.length) {
      const v = queue.pop()!
      seen++
      for (const l of kept) if (l.from === v && --indeg[l.to] === 0) queue.push(l.to)
    }
    return seen === n
  }
  const entersFromOutside = (li: number): boolean => links.some(o => o.to === links[li].to && !sameCycle(o.from, links[li].to))
  const pointsBack = (li: number): boolean => links[li].from > links[li].to
  // Rangfolge (agy F21, F26):
  //  1. Eine Lösung, die gezeichnet werden kann, schlägt jede, die an der Obergrenze scheitert.
  //  2. Möglichst kein Pfeil ohne Rückweg-Merkmal (weder Einstieg von außen noch Rückwärts-Reihenfolge) —
  //     sonst gewönne bei zwei Rückwegen zum Anfang der eine Vorwärtspfeil dahinter.
  //  3. Der Einstieg von außen wiegt mehr als die Reihenfolge der Bereiche: Die Struktur irrt nicht,
  //     die Reihenfolge der Eingabe schon.
  //  4. Möglichst wenige. Dann Reihenfolge, dann gestrichelt (gestrichelt heißt auch „optional"), dann der spätere.
  const score = (mask: number): number[] => {
    const picked = inCycle.filter((_li, k) => mask & (1 << k))
    const count = (test: (li: number) => boolean): number => picked.filter(test).length
    return [
      picked.length > L.maxBackArrows ? 1 : 0,
      count(li => !entersFromOutside(li) && !pointsBack(li)),
      count(li => !entersFromOutside(li)),
      picked.length,
      -count(pointsBack),
      -count(li => links[li].dashed),
      -picked.reduce((sum, li) => sum + li, 0)
    ]
  }
  const less = (x: number[], y: number[]): boolean => { for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return x[k] < y[k]; return false }
  let bestMask = 0, best: number[] | null = null
  for (let mask = 0; mask < 1 << inCycle.length; mask++) {
    const sc = score(mask)
    if (best && !less(sc, best)) continue
    if (!acyclicWithout(mask)) continue
    best = sc; bestMask = mask
  }
  const back = new Set<number>(inCycle.filter((_li, k) => bestMask & (1 << k)))
  const col = new Array<number>(n).fill(0)
  for (let round = 0; round < n; round++) {
    let changed = false
    links.forEach((l, li) => { if (!back.has(li) && col[l.to] < col[l.from] + 1) { col[l.to] = col[l.from] + 1; changed = true } })
    if (!changed) break
  }
  // Danach einen Bereich nach rechts rücken, wenn es lange Pfeile spart: Ein Einstieg, der erst spät in
  // den Fluss mündet, stünde sonst ganz links (agy F21). Nur mit echtem Gewinn und nur, wenn die
  // Zielspalte Platz hat — bedingungslos gerückt wurden gültige Bilder abgelehnt (agy F25).
  const unitsOf = (i: number): number => 1 + (areas[i].attached ? 1 : 0)
  const longCount = (c: number[]): number => links.filter((l, li) => !back.has(li) && c[l.to] - c[l.from] > 1).length
  // (a) Alle zugleich so weit rechts wie möglich — nötig, wenn erst mehrere Bereiche gemeinsam gewinnen.
  const late = col.slice()
  for (let round = 0; round < n; round++) {
    let changed = false
    for (let v = 0; v < n; v++) {
      const next = links.filter((l, li) => !back.has(li) && l.from === v).map(l => late[l.to] - 1)
      if (next.length && Math.min(...next) > late[v]) { late[v] = Math.min(...next); changed = true }
    }
    if (!changed) break
  }
  const columnsOk = (c: number[]): boolean => [...new Set(c)].every(ci => areas.reduce((sum, _a, k) => sum + (c[k] === ci ? unitsOf(k) : 0), 0) <= L.maxPerColumn)
  if (columnsOk(late) && longCount(late) < longCount(col)) late.forEach((c, i) => { col[i] = c })
  // (b) Danach einzelne Bereiche, solange jeder Schritt einen langen Pfeil spart.
  for (let round = 0; round < n * n; round++) {
    let moved = false
    for (let v = 0; v < n && !moved; v++) {
      const next = links.filter((l, li) => !back.has(li) && l.from === v).map(l => col[l.to] - 1)
      if (!next.length) continue
      for (let target = Math.min(...next); target > col[v] && !moved; target--) {
        const trial = col.slice(); trial[v] = target
        const units = areas.reduce((sum, _a, i) => sum + (trial[i] === target ? unitsOf(i) : 0), 0)
        if (units <= L.maxPerColumn && longCount(trial) < longCount(col)) { col[v] = target; moved = true }
      }
    }
    if (!moved) break
  }
  const colCount = Math.max(...col) + 1
  const stacks: number[][] = Array.from({ length: colCount }, () => [])
  areas.forEach((_a, i) => stacks[col[i]].push(i))
  stacks.forEach(st => {
    const units = st.reduce((sum, i) => sum + 1 + (areas[i].attached ? 1 : 0), 0)
    if (units > L.maxPerColumn) issues.push(`Zu viele Bereiche untereinander (${units}, Anhängsel mitgezählt): ${st.map(i => `„${areas[i].title}"`).join(', ')} — höchstens ${L.maxPerColumn}. Einen Pfeil ergänzen, der die Reihenfolge festlegt, oder Bereiche zusammenfassen`)
  })

  // 2) Messen: erst natürliche Breite, dann je Spalte die breiteste.
  const lines = (m: Measured, where: string): Measured => {
    if (m.lines.length >= L.rejectLines) issues.push(`${where} („${m.text.slice(0, 40)}"): ${m.lines.length} Zeilen im Kasten — höchstens ${L.rejectLines - 1}. Kürzer fassen`)
    else if (m.lines.length === L.rejectLines - 1) notices.push(`„${m.text.slice(0, 30)}" läuft über ${m.lines.length} Zeilen`)
    return m
  }
  const naturalW = (boxCount: number): number => (boxCount <= 3 ? BOX_W : 2 * BOX_W + BOX_GAP) + 2 * PAD
  const plan = (p: { title: string; boxes: Box[]; note: string }, width: number, where: string, forceCols?: number): PanelPlan => {
    const cols = forceCols ?? (p.boxes.length <= 3 ? 1 : 2)
    const boxW = (width - 2 * PAD - (cols - 1) * BOX_GAP) / cols
    const t = s.measure(p.title, F_AREA, width - 2 * PAD)
    if (t.lines.length > 2) issues.push(`${where}: der Titel braucht ${t.lines.length} Zeilen — höchstens 2. Kürzer fassen`)
    const bp = p.boxes.map(b => {
      const bt = lines(s.measure(b.title, F_BOX, boxW - 36), where)
      const bx = b.text ? lines(s.measure(b.text, F_BOXTEXT, boxW - 36), where) : null
      return { title: bt, text: bx, h: 20 + bt.h + (bx ? 8 + bx.h : 0) + 20 }
    })
    const rowH: number[] = []
    bp.forEach((b, i) => { const r = Math.floor(i / cols); rowH[r] = Math.max(rowH[r] ?? 0, b.h) })
    const note = p.note ? s.measure(p.note, F_NOTE, width - 2 * PAD) : null
    const h = 28 + t.h + 22 + rowH.reduce((a, b) => a + b, 0) + BOX_GAP * (rowH.length - 1) + (note ? 22 + note.h : 0) + 30
    return { title: t, cols, boxW, boxes: bp, rowH, note, h }
  }
  const btnLabels = (i: number): string[] => [ornate ? '« Zurück' : 'Zurück', 'Ganzes Bild', i < n - 1 ? (ornate ? 'Weiter »' : 'Weiter') : closing ? 'Schluss' : 'Zum Anfang']
  const btnRowW = (labels: string[]): number => labels.reduce((sum, l) => sum + s.measure(l, F_PILL, 900).w + 40, 0) + PILL_GAP * (labels.length - 1)
  const colW = stacks.map(st => Math.max(...st.map(i => Math.max(naturalW(areas[i].boxes.length), areas[i].attached ? naturalW(areas[i].attached!.boxes.length) : 0, btnRowW(btnLabels(i)) + 12))))
  const plans = areas.map((a, i) => plan(a, colW[col[i]], `Bereich „${a.title}"`))
  const attPlans = areas.map((a, i) => (a.attached ? plan({ title: a.attached.title, boxes: a.attached.boxes, note: '' }, colW[col[i]], `Anhängsel „${a.attached.title}"`) : null))
  if (issues.length > 0) throw new MindmapInputError(issues)

  // 3) Pfeile einordnen. Zwei Bereiche derselben Spalte verbindet nie ein Pfeil: Der längste Weg setzt
  //    das Ziel eines Vorwärtspfeils mindestens eine Spalte weiter, ein Rückpfeil zeigt nach links.
  type Kind = 'adjacent' | 'long' | 'back'
  const kinds: Kind[] = links.map((l, li) => {
    const d = col[l.to] - col[l.from]
    if (back.has(li) || d <= 0) return 'back'
    return d === 1 ? 'adjacent' : 'long'
  })
  const longs = links.map((_l, li) => li).filter(li => kinds[li] === 'long')
  const backs = links.map((_l, li) => li).filter(li => kinds[li] === 'back')
  const names = (ls: number[]): string => ls.map(li => `„${areas[links[li].from].title}" → „${areas[links[li].to].title}"`).join(', ')
  if (longs.length > L.maxLongArrows) issues.push(`${longs.length} Pfeile überspringen eine Spalte (${names(longs)}) — höchstens ${L.maxLongArrows}. Einen weglassen oder über den Bereich dazwischen führen`)
  if (backs.length > L.maxBackArrows) issues.push(`${backs.length} Pfeile führen zurück (${names(backs)}) — höchstens ${L.maxBackArrows}`)
  if (issues.length > 0) throw new MindmapInputError(issues)

  // 4) Geometrie.
  const labelM = links.map(l => (l.label ? s.measure(l.label, F_LABEL, 300) : null))
  const chanW = Array.from({ length: Math.max(0, colCount - 1) }, (_v, c) => {
    const widest = Math.max(0, ...links.map((l, li) => (kinds[li] === 'adjacent' && col[l.from] === c && labelM[li] ? labelM[li]!.w : 0)))
    // Senkrechte Strecken langer Pfeile und Rückpfeile laufen an den Rändern des Kanals.
    const runs = links.some((l, li) => kinds[li] !== 'adjacent' && (col[l.from] === c || col[l.to] === c + 1))
    return Math.max(CHAN_MIN, widest + 300 + (widest && runs ? 200 : 0))
  })
  const needLeft = backs.some(li => col[links[li].to] === 0)
  const needRight = backs.some(li => col[links[li].from] === colCount - 1)

  // Kopf: Titel, Untertitel, Sprungleiste — oben links, damit beim Öffnen alles Bedienbare sichtbar ist.
  const tM = s.measure(title, F_TITLE, HEADER_W)
  if (tM.lines.length > 2) issues.push(`Titel („${title.slice(0, 40)}…") ergibt ${tM.lines.length} Zeilen — höchstens 2. Kürzer fassen`)
  const subM = subtitle ? s.measure(subtitle, F_SUB, HEADER_W) : null
  const navLabels = areas.map((a, i) => `${i + 1} ${a.short || a.title}`)
  const pillW = (label: string): number => s.measure(label, F_PILL, 900).w + 40
  const navAll = ['Ganzes Bild', ...navLabels, ...(closing ? ['Schluss'] : [])]
  const navPos: Array<{ x: number; y: number }> = []
  let nx = 0, navRow = 0
  for (const label of navAll) {
    const w = pillW(label)
    if (nx > 0 && nx + w > HEADER_W) { nx = 0; navRow++ }
    navPos.push({ x: nx, y: navRow })
    nx += w + PILL_GAP
  }
  const navTop = tM.h + (subM ? 14 + subM.h : 0) + 30
  const headerH = navTop + (navRow + 1) * (PILL_H + 12)

  const colX: number[] = []
  let x = needLeft ? MARGIN_CHAN : 0
  for (let c = 0; c < colCount; c++) { colX.push(x); x += colW[c] + (c < colCount - 1 ? chanW[c] : 0) }
  const gridRight = x
  const cellH = areas.map((_a, i) => BTN_ROW + plans[i].h + (attPlans[i] ? ATT_GAP + attPlans[i]!.h : 0))
  const stackH = stacks.map(st => st.reduce((sum, i) => sum + cellH[i], 0) + V_GAP * (st.length - 1))
  const gridH = Math.max(...stackH)
  const gridTop = headerH + 90
  const rect: Rect[] = []     // Rahmen des Bereichs
  const cell: Rect[] = []     // Knopfzeile + Bereich + Anhängsel
  const attRect: Array<Rect | null> = []
  stacks.forEach((st, c) => {
    // Steht in jeder Spalte nur ein Bereich, beginnen alle auf gleicher Höhe — eine Kette wirkt sonst verwackelt.
    let y = stacks.every(x => x.length === 1) ? gridTop : gridTop + (gridH - stackH[c]) / 2
    for (const i of st) {
      cell[i] = { x: colX[c], y, w: colW[c], h: cellH[i] }
      rect[i] = { x: colX[c], y: y + BTN_ROW, w: colW[c], h: plans[i].h }
      attRect[i] = attPlans[i] ? { x: colX[c], y: y + BTN_ROW + plans[i].h + ATT_GAP, w: colW[c], h: attPlans[i]!.h } : null
      y += cellH[i] + V_GAP
    }
  })
  const laneTop = gridTop + gridH + 80
  const laneY = (track: number): number => laneTop + track * TRACK + TRACK - 24
  const lanesH = (longs.length + backs.length) * TRACK
  const totalW = Math.max(gridRight + (needRight ? MARGIN_CHAN : 0), HEADER_W)
  let closingPlan: PanelPlan | null = null
  let closingRect: Rect | null = null
  if (closing) {
    // Nicht breiter als nötig: wenige Kästen über die ganze Bildbreite gezogen wirken verloren.
    // Passen die Kästen nicht in Normalbreite nebeneinander, bricht die Reihe auf zwei Zeilen um.
    const k = closing.boxes.length
    const fit = Math.max(1, Math.floor((totalW - 2 * PAD + BOX_GAP) / (BOX_W + BOX_GAP)))
    const ccols = k <= fit ? k : Math.min(fit, Math.ceil(k / 2))
    const closingW = Math.min(totalW, 2 * PAD + ccols * CLOSING_BOX_MAX + (ccols - 1) * BOX_GAP)
    closingPlan = plan({ title: closing.title, boxes: closing.boxes, note: '' }, closingW, 'Schlussreihe', ccols)
    closingRect = { x: 0, y: laneTop + lanesH + (lanesH ? 60 : 20) + BTN_ROW, w: closingW, h: closingPlan.h }
  }
  if (issues.length > 0) throw new MindmapInputError(issues)

  // 5) Sprungrechtecke (unsichtbar, gesperrt) — zuerst angelegt, liegen damit ganz hinten.
  const jump = (r: Rect, customData?: unknown): El => {
    const el = s.shape('rectangle', r.x - CUT_PAD, r.y - CUT_PAD, r.w + 2 * CUT_PAD, r.h + 2 * CUT_PAD, { stroke: 'transparent', fill: 'transparent', strokeWidth: 1, locked: true, customData })
    el.roundness = null
    return el
  }
  const bottom = closingRect ? closingRect.y + closingRect.h : laneTop + lanesH
  const whole = jump({ x: 0, y: 0, w: totalW, h: bottom }, { mindgraph: { generator: 'schaubild', layout: 'gesamtbild', version: 1 } })
  const cuts = areas.map((_a, i) => {
    const feeders = links.filter((l, li) => kinds[li] === 'adjacent' && l.to === i).map(l => cell[l.from])
    return jump(union([cell[i], ...feeders]))
  })
  const closingCut = closingRect ? jump({ x: closingRect.x, y: closingRect.y - BTN_ROW, w: closingRect.w, h: closingRect.h + BTN_ROW }) : null

  // 6) Zeichnen.
  const pill = (px: number, py: number, label: string, target: El): number => {
    const m = s.measure(label, F_PILL, 900)
    s.boundText(s.shape('rectangle', px, py, m.w + 40, PILL_H, { stroke: GREY, fill: WHITE, strokeWidth: 1, link: `#element=${target.id}` }), m, GREY)
    return m.w + 40
  }
  s.freeText(tM, 0, 0, kern.text)
  if (subM) s.freeText(subM, 0, tM.h + 14, GREY)
  navAll.forEach((label, k) => {
    const target = k === 0 ? whole : k <= n ? cuts[k - 1] : closingCut!
    pill(navPos[k].x, navTop + navPos[k].y * (PILL_H + 12), label, target)
  })

  const panel = (r: Rect, p: PanelPlan, boxes: Box[], t: Tone, dashed: boolean, heavy: boolean): El => {
    const frame = s.shape('rectangle', r.x, r.y, r.w, r.h, { stroke: t.stroke, fill: WHITE, strokeWidth: heavy ? 4 : 2 })
    if (dashed) frame.strokeStyle = 'dashed'
    s.freeText(p.title, r.x + PAD, r.y + 28, t.text)
    let y = r.y + 28 + p.title.h + 22
    boxes.forEach((b, i) => {
      const c = i % p.cols, row = Math.floor(i / p.cols)
      if (c === 0 && row > 0) y += p.rowH[row - 1] + BOX_GAP
      const bx = r.x + PAD + c * (p.boxW + BOX_GAP)
      const bt = b.muted ? { stroke: ROLE_COLORS.mensch.stroke, tint: ROLE_COLORS.mensch.tint, text: ROLE_COLORS.mensch.stroke } : t
      s.shape('rectangle', bx, y, p.boxW, p.rowH[row], { stroke: bt.stroke, fill: b.strong ? bt.stroke : bt.tint, strokeWidth: 2 })
      const bp = p.boxes[i]
      const top = y + (p.rowH[row] - bp.h) / 2 + 20
      s.freeText(bp.title, bx + 18, top, b.strong ? WHITE : bt.text)
      if (bp.text) s.freeText(bp.text, bx + 18, top + bp.title.h + 8, b.strong ? WHITE : TEXT_DARK)
    })
    if (p.note) s.freeText(p.note, r.x + PAD, r.y + r.h - 30 - p.note.h, GREY)
    return frame
  }
  const arrowLabel = (arrow: El, m: Measured, cx: number, cy: number): void => {
    const el = s.freeText(m, cx - m.w / 2, cy - m.h / 2, TEXT_DARK)
    Object.assign(el, { textAlign: 'center', verticalAlign: 'middle', containerId: arrow.id, groupIds: [...(arrow.groupIds as string[])] });
    (arrow.boundElements as unknown[]).push({ type: 'text', id: el.id })
  }
  const line = (points: Array<[number, number]>, stroke: string, dashed: boolean, from?: El, to?: El): El => {
    const el = s.arrow(points, { stroke, strokeWidth: 3, from, to })
    if (dashed) el.strokeStyle = 'dashed'
    return el
  }

  // 6a) Pfeile planen — erst alle Strecken, dann die Beschriftungen dorthin, wo nichts im Weg ist.
  type P = [number, number]
  interface Route { pts: P[]; stroke: string; dashed: boolean; from?: number; to?: number; att?: number; label: Measured | null; at: P | null; bound: boolean; what: string }
  const ports = new Map<string, number>()
  const side = (i: number, which: 'L' | 'R'): void => {
    // Nach der Höhe des Gegenübers sortiert → weniger Kreuzungen; Gassenpfeile zuunterst.
    const ends = links.map((l, li) => ({ li, other: l.from === i ? l.to : l.from, start: l.from === i }))
      .filter(e => links[e.li].from === i || links[e.li].to === i)
      .filter(e => (which === 'R' ? e.start : !e.start))
      .sort((a, b) => (kinds[a.li] === 'adjacent' ? rect[a.other].y : 1e9 + a.li) - (kinds[b.li] === 'adjacent' ? rect[b.other].y : 1e9 + b.li))
    ends.forEach((e, k) => ports.set(`${e.li}${which}`, rect[i].y + rect[i].h * (k + 1) / (ends.length + 1)))
  }
  areas.forEach((_a, i) => { side(i, 'L'); side(i, 'R') })

  const routes: Route[] = links.map((l, li) => {
    const a = l.from, b = l.to
    const base = { stroke: tone(areas[a].role).stroke, dashed: l.dashed, at: null, what: `„${l.label}" (${areas[a].title} → ${areas[b].title})` }
    const ya = ports.get(`${li}R`)!, yb = ports.get(`${li}L`)!
    if (kinds[li] === 'adjacent') return { ...base, pts: [[rect[a].x + rect[a].w + 8, ya], [rect[b].x - 8, yb]], from: a, to: b, label: labelM[li], bound: true }
    const isBack = kinds[li] === 'back'
    const k = isBack ? backs.indexOf(li) : longs.indexOf(li)
    const off = (isBack ? 110 : 50) + 30 * k
    const y = laneY(isBack ? longs.length + k : k)
    const xa = rect[a].x + rect[a].w + off, xb = rect[b].x - off
    const label = l.label ? s.measure(l.label, F_LABEL, Math.min(620, Math.max(260, Math.abs(xa - xb) - 120))) : null
    return { ...base, pts: [[rect[a].x + rect[a].w, ya], [xa, ya], [xa, y], [xb, y], [xb, yb], [rect[b].x - 4, yb]], label, bound: false }
  })
  areas.forEach((a, i) => {
    if (!a.attached || !attRect[i] || a.attached.arrow === 'none') return
    const cx = rect[i].x + rect[i].w / 2
    const top: P = [cx, rect[i].y + rect[i].h + 8], bot: P = [cx, attRect[i]!.y - 8]
    routes.push({
      pts: a.attached.arrow === 'in' ? [bot, top] : [top, bot], stroke: tone(a.attached.role).stroke, dashed: a.attached.dashed, att: i,
      label: a.attached.label ? s.measure(a.attached.label, F_LABEL, rect[i].w - 80) : null, at: null, bound: true,
      what: `„${a.attached.label}" (${a.attached.title})`
    })
  })

  // Knopfzeilen als Flächen (für die Platzprüfung).
  const pillRects: Rect[] = areas.map((_a, i) => ({ x: cell[i].x, y: cell[i].y, w: btnRowW(btnLabels(i)), h: PILL_H }))
  if (closingRect) pillRects.push({ x: closingRect.x, y: closingRect.y - BTN_ROW, w: btnRowW([ornate ? '« Zurück' : 'Zurück', 'Ganzes Bild', 'Zum Anfang']), h: PILL_H })
  pillRects.push({ x: 0, y: 0, w: HEADER_W, h: headerH })
  /** Trifft die Strecke p→q das Rechteck? (Liang–Barsky) */
  const segHits = (p: P, q: P, r: Rect): boolean => {
    let t0 = 0, t1 = 1
    const dx = q[0] - p[0], dy = q[1] - p[1]
    for (const [pp, qq] of [[-dx, p[0] - r.x], [dx, r.x + r.w - p[0]], [-dy, p[1] - r.y], [dy, r.y + r.h - p[1]]]) {
      if (pp === 0) { if (qq < 0) return false; continue }
      const t = qq / pp
      if (pp < 0) { if (t > t1) return false; if (t > t0) t0 = t } else { if (t < t0) return false; if (t < t1) t1 = t }
    }
    return true
  }
  const grow = (r: Rect, d: number): Rect => ({ x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d })
  const labelRects: Rect[] = []
  const free = (r: Rect, own: Route): boolean =>
    !labelRects.some(o => overlaps(o, r, 6)) && !rect.some(o => overlaps(o, r, 4)) && !attRect.some(o => o && overlaps(o, r, 4)) &&
    !pillRects.some(o => overlaps(o, r, 4)) && !(closingRect && overlaps(closingRect, r, 4)) &&
    !routes.some(o => o !== own && o.pts.slice(1).some((q, k) => segHits(o.pts[k], q, grow(r, 5))))
  const around = (c: P, m: Measured): Rect => ({ x: c[0] - m.w / 2, y: c[1] - m.h / 2, w: m.w, h: m.h })
  for (const r of routes) {
    if (!r.label) continue
    const m = r.label
    let spots: P[]
    if (r.bound) {
      const [p0, p1] = [r.pts[0], r.pts[1]]
      spots = [0.5, 0.4, 0.6, 0.32, 0.68, 0.25, 0.75].map(t => [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t] as P)
    } else {
      // Über der waagerechten Strecke in der Gasse; von der Mitte nach außen suchen.
      const [x1, x2, y] = [Math.min(r.pts[2][0], r.pts[3][0]), Math.max(r.pts[2][0], r.pts[3][0]), r.pts[2][1]]
      const lo = x1 + m.w / 2 + 24, hi = x2 - m.w / 2 - 24
      spots = lo > hi ? [] : [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9, 0, 1].map(t => [lo + (hi - lo) * t, y - 14 - m.h / 2] as P)
    }
    const spot = spots.find(c => free(around(c, m), r))
    if (!spot) { issues.push(`Die Beschriftung ${r.what} hat keinen freien Platz — kürzen oder weglassen`); continue }
    r.at = spot
    labelRects.push(around(spot, m))
  }
  if (issues.length > 0) throw new MindmapInputError(issues)

  // 6b) Bereiche zeichnen.
  const frames: El[] = []
  const attFrames: Array<El | null> = []
  areas.forEach((a, i) => {
    // Knopfzeile über dem Bereich (nicht in der Gruppe: Knöpfe bleiben einzeln anklickbar).
    const labels = btnLabels(i)
    const targets = [i === 0 ? whole : cuts[i - 1], whole, i < n - 1 ? cuts[i + 1] : closingCut ?? cuts[0]]
    let px = cell[i].x
    labels.forEach((label, k) => { px += pill(px, cell[i].y, label, targets[k]) + PILL_GAP })
    s.group(() => {
      frames[i] = panel(rect[i], plans[i], a.boxes, tone(a.role), a.role === 'aussen', a.role === 'kern')
      attFrames[i] = a.attached && attRect[i]
        ? panel(attRect[i]!, attPlans[i]!, a.attached.boxes, tone(a.attached.role), a.attached.role === 'aussen' || a.attached.dashed, a.attached.role === 'kern')
        : null
    })
  })

  // 6c) Erst alle Pfeile, danach alle Beschriftungen — so liegt kein Pfeil über einem Text.
  const drawn: Array<{ r: Route; el: El }> = []
  for (const r of routes) {
    let from: El | undefined, to: El | undefined
    if (r.bound && r.att !== undefined) {
      const inward = areas[r.att].attached!.arrow === 'in'
      from = inward ? attFrames[r.att]! : frames[r.att]
      to = inward ? frames[r.att] : attFrames[r.att]!
    } else if (r.bound) { from = frames[r.from!]; to = frames[r.to!] }
    // Gebundene Beschriftung: drei Punkte, sie sitzt auf dem mittleren (Excalidraw 0.18.1).
    const pts = r.bound && r.at ? [r.pts[0], r.at, r.pts[1]] : r.pts
    const el = line(pts, r.stroke, r.dashed, from, to)
    // Der Pfeil zum Anhängsel gehört in die Gruppe seines Bereichs: Mit Beschriftung hat er drei Punkte,
    // und Excalidraw 0.18.1 zieht beim Verschieben eines nur gebundenen Pfeils den mittleren nicht mit (agy F22).
    if (r.att !== undefined) el.groupIds = [...(frames[r.att].groupIds as string[])]
    drawn.push({ r, el })
  }
  for (const { r, el } of drawn) {
    if (!r.label || !r.at) continue
    if (r.bound) arrowLabel(el, r.label, r.at[0], r.at[1])
    else s.freeText(r.label, r.at[0] - r.label.w / 2, r.at[1] - r.label.h / 2, TEXT_DARK)
  }

  if (closing && closingRect && closingPlan && closingCut) {
    let px = closingRect.x
    px += pill(px, closingRect.y - BTN_ROW, ornate ? '« Zurück' : 'Zurück', cuts[n - 1]) + PILL_GAP
    px += pill(px, closingRect.y - BTN_ROW, 'Ganzes Bild', whole) + PILL_GAP
    pill(px, closingRect.y - BTN_ROW, 'Zum Anfang', cuts[0])
    s.group(() => panel(closingRect!, closingPlan!, closing.boxes, kern, false, false))
  }
  if (issues.length > 0) throw new MindmapInputError(issues)

  // Excalidraw öffnet bei (0,0): Titel und Sprungleiste dorthin schieben.
  const dx = SCENE_MARGIN_X - whole.x, dy = SCENE_MARGIN_Y - whole.y
  for (const el of s.elements) { el.x = r2(el.x + dx); el.y = r2(el.y + dy) }

  const boxCount = areas.reduce((sum, a) => sum + a.boxes.length + (a.attached?.boxes.length ?? 0), 0)
  const uniq = [...new Set(notices)]
  return {
    json: JSON.stringify({
      type: 'excalidraw', version: 2, source: 'https://mindgraph-notes.de', elements: s.elements,
      appState: { viewBackgroundColor: WHITE, gridSize: 20, currentItemFontFamily: def.fontFamily, currentItemStrokeColor: kern.stroke, currentItemRoughness: def.roughness },
      files: {}
    }, null, 2),
    summary: `Schaubild als Gesamtbild, ${n} Bereiche, ${boxCount} Kästen, ${links.length} Pfeile${uniq.length ? `. Eng: ${uniq.slice(0, 3).join('; ')} — kürzer wäre besser lesbar` : ''}`,
    linkCount: 0
  }
}
