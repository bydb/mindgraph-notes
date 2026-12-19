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
//  - Nachbarspalten und im selben Stapel: an die Bereiche GEBUNDEN, zwei Punkte (mit Beschriftung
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
const HEADER_W = 1500
const CLOSING_BOX_MAX = 640
const CUT_PAD = 56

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
      const at = obj(o.attached)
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
    return {
      title: t, short: text(o.short, `${w}, Kurzname`, L.maxShortChars, false), role: role(o.role, w),
      boxes: boxes(o.boxes, w, 1, L.maxBoxes), note: text(o.note, `${w}, Merksatz`, L.maxNoteChars, false), attached
    }
  })
  const key = (t: string): string => t.trim().toLowerCase()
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
      if (hit === undefined) issues.push(`${where}: „${name}" ist „${t}" — das ist kein Titel eines Bereichs. Vorhanden: ${areas.map(a => `„${a.title}"`).join(', ')}. Ein Anhängsel („attached") bekommt keinen eigenen Pfeil`)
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
    if (a.title && linksIn.length > 0 && !links.some(l => l.from === i || l.to === i)) issues.push(`Bereich „${a.title}" hat keinen Pfeil — verbinden, als „attached" an einen anderen Bereich hängen oder weglassen`)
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

  // 1) Spalten: Kreise per Tiefensuche brechen (wie im Begriffsnetz), dann längster Weg.
  const n = areas.length
  const out: number[][] = Array.from({ length: n }, () => [])
  links.forEach((l, li) => out[l.from].push(li))
  const back = new Set<number>()
  const state = new Array<number>(n).fill(0)
  const visit = (v: number): void => {
    state[v] = 1
    for (const li of out[v]) {
      const t = links[li].to
      if (state[t] === 1) back.add(li)
      else if (state[t] === 0) visit(t)
    }
    state[v] = 2
  }
  for (let v = 0; v < n; v++) if (state[v] === 0) visit(v)
  const col = new Array<number>(n).fill(0)
  for (let round = 0; round < n; round++) {
    let changed = false
    links.forEach((l, li) => { if (!back.has(li) && col[l.to] < col[l.from] + 1) { col[l.to] = col[l.from] + 1; changed = true } })
    if (!changed) break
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
  const colW = stacks.map(st => Math.max(...st.map(i => Math.max(naturalW(areas[i].boxes.length), areas[i].attached ? naturalW(areas[i].attached!.boxes.length) : 0))))
  const plans = areas.map((a, i) => plan(a, colW[col[i]], `Bereich „${a.title}"`))
  const attPlans = areas.map((a, i) => (a.attached ? plan({ title: a.attached.title, boxes: a.attached.boxes, note: '' }, colW[col[i]], `Anhängsel „${a.attached.title}"`) : null))
  if (issues.length > 0) throw new MindmapInputError(issues)

  // 3) Pfeile einordnen.
  type Kind = 'adjacent' | 'stack' | 'long' | 'back'
  const posInStack = areas.map((_a, i) => stacks[col[i]].indexOf(i))
  const kinds: Kind[] = links.map((l, li) => {
    const d = col[l.to] - col[l.from]
    if (d === 0) {
      const upper = posInStack[l.from] < posInStack[l.to] ? l.from : l.to
      if (Math.abs(posInStack[l.from] - posInStack[l.to]) !== 1) issues.push(`Der Pfeil von „${areas[l.from].title}" zu „${areas[l.to].title}" müsste über einen Bereich derselben Spalte hinweg — die Reihenfolge in „areas" so ändern, dass beide direkt untereinander stehen`)
      else if (areas[upper].attached) issues.push(`Der Pfeil von „${areas[l.from].title}" zu „${areas[l.to].title}" kreuzt das Anhängsel „${areas[upper].attached!.title}" — Anhängsel weglassen oder an den unteren Bereich hängen`)
      return 'stack'
    }
    if (back.has(li) || d < 0) return 'back'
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
    return Math.max(CHAN_MIN, widest + 300)
  })
  const needLeft = backs.some(li => col[links[li].to] === 0)
  const needRight = backs.some(li => col[links[li].from] === colCount - 1)

  // Kopf: Titel, Untertitel, Sprungleiste — oben links, damit beim Öffnen alles Bedienbare sichtbar ist.
  const tM = s.measure(title, F_TITLE, HEADER_W)
  if (tM.lines.length > 2) issues.push(`Titel („${title.slice(0, 40)}…") ergibt ${tM.lines.length} Zeilen — höchstens 2. Kürzer fassen`)
  const subM = subtitle ? s.measure(subtitle, F_SUB, HEADER_W) : null
  // Ohne Kurznamen: der Titel, an einer Wortgrenze gekürzt; nur ein einzelnes zu langes Wort wird abgeschnitten.
  const shorten = (t: string): string => {
    if ([...t].length <= L.maxShortChars) return t
    let out = ''
    for (const w of t.split(' ')) {
      if ([...(out ? `${out} ${w}` : w)].length > L.maxShortChars) break
      out = out ? `${out} ${w}` : w
    }
    out = out.replace(/[:,;–-]+$/, '').trim()
    return out || [...t].slice(0, L.maxShortChars - 1).join('') + '.'
  }
  const navLabels = areas.map((a, i) => `${i + 1} ${a.short || shorten(a.title)}`)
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
    let y = gridTop + (gridH - stackH[c]) / 2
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
  const totalW = Math.max(gridRight + (needRight ? MARGIN_CHAN : 0), HEADER_W, 1200)
  let closingPlan: PanelPlan | null = null
  let closingRect: Rect | null = null
  if (closing) {
    // Nicht breiter als nötig: wenige Kästen über die ganze Bildbreite gezogen wirken verloren.
    const k = closing.boxes.length
    const closingW = Math.min(totalW, 2 * PAD + k * CLOSING_BOX_MAX + (k - 1) * BOX_GAP)
    closingPlan = plan({ title: closing.title, boxes: closing.boxes, note: '' }, closingW, 'Schlussreihe', k)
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
  const arrowLabel = (arrow: El, m: Measured, cx: number, cy: number): Rect => {
    const before = s.elements.length
    const el = s.freeText(m, cx - m.w / 2, cy - m.h / 2, TEXT_DARK)
    Object.assign(el, { textAlign: 'center', verticalAlign: 'middle', containerId: arrow.id });
    (arrow.boundElements as unknown[]).push({ type: 'text', id: el.id })
    void before
    return { x: cx - m.w / 2, y: cy - m.h / 2, w: m.w, h: m.h }
  }
  const line = (points: Array<[number, number]>, stroke: string, dashed: boolean, from?: El, to?: El): El => {
    const el = s.arrow(points, { stroke, strokeWidth: 3, from, to })
    if (dashed) el.strokeStyle = 'dashed'
    return el
  }

  const frames: El[] = []
  areas.forEach((a, i) => {
    // Knopfzeile über dem Bereich (nicht in der Gruppe: Knöpfe bleiben einzeln anklickbar).
    let px = cell[i].x
    px += pill(px, cell[i].y, ornate ? '« Zurück' : 'Zurück', i === 0 ? whole : cuts[i - 1]) + PILL_GAP
    px += pill(px, cell[i].y, 'Ganzes Bild', whole) + PILL_GAP
    pill(px, cell[i].y, i < n - 1 ? (ornate ? 'Weiter »' : 'Weiter') : closingCut ? 'Schluss' : 'Zum Anfang', i < n - 1 ? cuts[i + 1] : closingCut ?? whole)
    s.group(() => {
      const t = tone(a.role)
      frames[i] = panel(rect[i], plans[i], a.boxes, t, a.role === 'aussen', a.role === 'kern')
      if (a.attached && attRect[i]) {
        const at = tone(a.attached.role)
        const f = panel(attRect[i]!, attPlans[i]!, a.attached.boxes, at, a.attached.role === 'aussen' || a.attached.dashed, a.attached.role === 'kern')
        if (a.attached.arrow !== 'none') {
          const cx = rect[i].x + rect[i].w / 2
          const top: [number, number] = [cx, rect[i].y + rect[i].h + 8], bot: [number, number] = [cx, attRect[i]!.y - 8]
          const lm = a.attached.label ? s.measure(a.attached.label, F_LABEL, rect[i].w - 80) : null
          const mid: [number, number] = [cx, (top[1] + bot[1]) / 2]
          const inward = a.attached.arrow === 'in'
          const pts = lm ? (inward ? [bot, mid, top] : [top, mid, bot]) : (inward ? [bot, top] : [top, bot])
          const ar = line(pts, at.stroke, a.attached.dashed, inward ? f : frames[i], inward ? frames[i] : f)
          if (lm) arrowLabel(ar, lm, mid[0], mid[1])
        }
      }
    })
  })

  // Anschlusspunkte je Seite verteilen (nach der Höhe des Gegenübers sortiert → weniger Kreuzungen).
  const ports = new Map<string, number>()
  const side = (i: number, which: 'L' | 'R'): void => {
    const ends = links.map((l, li) => ({ li, other: l.from === i ? l.to : l.from, start: l.from === i }))
      .filter(e => (links[e.li].from === i || links[e.li].to === i) && kinds[e.li] !== 'stack')
      .filter(e => (which === 'R' ? e.start : !e.start))
      .sort((a, b) => (kinds[a.li] === 'adjacent' ? rect[a.other].y : 1e9 + a.li) - (kinds[b.li] === 'adjacent' ? rect[b.other].y : 1e9 + b.li))
    ends.forEach((e, k) => ports.set(`${e.li}${which}`, rect[i].y + rect[i].h * (k + 1) / (ends.length + 1)))
  }
  areas.forEach((_a, i) => { side(i, 'L'); side(i, 'R') })

  const labelRects: Rect[] = []
  const placeLabel = (r: Rect, what: string): void => {
    if (labelRects.some(o => overlaps(o, r, 6)) || rect.some(o => overlaps(o, r, 4)) || attRect.some(o => o && overlaps(o, r, 4))) {
      issues.push(`Die Beschriftung ${what} hat keinen freien Platz — kürzen oder weglassen`)
    }
    labelRects.push(r)
  }
  const perChan = new Map<number, number>()
  links.forEach((l, li) => {
    const a = l.from, b = l.to
    const stroke = tone(areas[a].role).stroke
    const m = labelM[li]
    const what = `„${l.label}" (${areas[a].title} → ${areas[b].title})`
    if (kinds[li] === 'adjacent') {
      const p0: [number, number] = [rect[a].x + rect[a].w + 8, ports.get(`${li}R`)!]
      const p1: [number, number] = [rect[b].x - 8, ports.get(`${li}L`)!]
      if (!m) { line([p0, p1], stroke, l.dashed, frames[a], frames[b]); return }
      const k = perChan.get(col[a]) ?? 0
      perChan.set(col[a], k + 1)
      const tries = k % 2 === 0 ? [0.5, 0.34, 0.66] : [0.66, 0.34, 0.5]
      const at = (t: number): Rect => ({ x: p0[0] + (p1[0] - p0[0]) * t - m.w / 2, y: p0[1] + (p1[1] - p0[1]) * t - m.h / 2, w: m.w, h: m.h })
      const t = tries.find(v => !labelRects.some(o => overlaps(o, at(v), 6))) ?? tries[0]
      const mid: [number, number] = [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t]
      placeLabel(arrowLabel(line([p0, mid, p1], stroke, l.dashed, frames[a], frames[b]), m, mid[0], mid[1]), what)
    } else if (kinds[li] === 'stack') {
      const down = posInStack[a] < posInStack[b]
      const ax = rect[a].x + rect[a].w - 90
      const p0: [number, number] = [ax, down ? rect[a].y + rect[a].h + 8 : rect[a].y - 8]
      const p1: [number, number] = [ax, down ? rect[b].y - 8 : rect[b].y + rect[b].h + 8]
      if (!m) { line([p0, p1], stroke, l.dashed, frames[a], frames[b]); return }
      // Beschriftung in den freien Streifen zwischen den beiden Zellen (über der Knopfzeile der unteren).
      const upper = down ? a : b
      const mid: [number, number] = [ax, rect[upper].y + rect[upper].h + V_GAP / 2]
      const mm = s.measure(l.label, F_LABEL, 200)
      placeLabel(arrowLabel(line([p0, mid, p1], stroke, l.dashed, frames[a], frames[b]), mm, mid[0], mid[1]), what)
    } else {
      const isBack = kinds[li] === 'back'
      const track = isBack ? longs.length + backs.indexOf(li) : longs.indexOf(li)
      const off = (isBack ? 110 : 50) + 30 * (isBack ? backs.indexOf(li) : longs.indexOf(li))
      const y = laneY(track)
      const xa = rect[a].x + rect[a].w + off
      const xb = rect[b].x - off
      const ya = ports.get(`${li}R`)!, yb = ports.get(`${li}L`)!
      line([[rect[a].x + rect[a].w, ya], [xa, ya], [xa, y], [xb, y], [xb, yb], [rect[b].x - 4, yb]], stroke, l.dashed)
      if (m) {
        const wide = s.measure(l.label, F_LABEL, Math.max(260, Math.abs(xa - xb) - 80))
        const r = { x: (xa + xb) / 2 - wide.w / 2, y: y - 12 - wide.h, w: wide.w, h: wide.h }
        s.freeText(wide, r.x, r.y, TEXT_DARK)
        placeLabel(r, what)
      }
    }
  })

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
