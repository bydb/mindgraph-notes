// Schaubild als Excalidraw-Datei für den Notiz-Agenten (Werkzeug `write_excalidraw` mit
// `diagram: "schaubild"`, Skill „Schaubild"). Gleicher Grundsatz wie Mindmap, Matrix und
// Begriffsnetz: Das Modell liefert nur Inhalt und Struktur, Koordinaten, Umbruch, Schrift und
// Farben setzt diese Datei.
//
// Ein Schaubild erklärt ein Thema in Stationen auf EINER großen Fläche und taugt zugleich als
// Präsentation: Jede Station ist ein Excalidraw-Rahmen im Format 16:9, davor steht eine
// Startfolie mit Sprungkarten. Die Stationen liegen in Schlangenlinie (obere Reihe nach rechts,
// untere zurück), Wegpfeile zeigen die Reihenfolge. Knöpfe unten in jeder Station springen per
// Element-Link (`#element=<id>`, Plugin ab 0.5.0: scrollToContent mit fitToContent) zur
// Nachbarstation oder auf die ganze Fläche.
//
// Eine Station hat eine feste Größe. Passt der Inhalt nicht hinein, wird die Zeichnung
// abgelehnt und die Station genannt — abgeschnittener Text in einem Rahmen wäre schlimmer.
//
// Elementreihenfolge: Die Kinder eines Rahmens stehen VOR dem Rahmen (Excalidraw-Konvention),
// die Wegpfeile zwischen den Rahmen zuletzt.

import { NOTE_KINDS, type NoteKindId } from './noteKind'
import {
  ID_ALPHABET, KIND_IDS, MindmapInputError, PETROL, PETROL_TINT, SCENE_MARGIN_X, SCENE_MARGIN_Y, STYLES, TEXT_DARK, WHITE,
  describeChar, estimateLineWidth, hashString, isAllowedChar, mulberry32, normalizeText, parseWikilinkTarget, r2, str, wrapLines,
  type MindmapStyle, type StyleDef
} from './excalidrawMindmap'
import type { DiagramBuildOptions, DiagramBuildResult } from './excalidrawDiagrams'

export const SCHAUBILD_LIMITS = {
  minStations: 2, maxStations: 8, maxBlocksPerStation: 4,
  minSteps: 2, maxSteps: 8, minCards: 2, maxCards: 8, minColumns: 2, maxColumns: 3, maxRows: 8, maxNotes: 3,
  maxTitleChars: 80, maxSubtitleChars: 160, maxStationTitleChars: 70, maxShortChars: 40,
  /** Überschrift eines Schritts, einer Karte, einer Spalte; Zeilenbeschriftung. */
  maxHeadChars: 50,
  /** Erläuterung unter einem Schritt oder einer Karte; Tabellenzelle. */
  maxBodyChars: 160,
  maxNoteChars: 280, maxStatementChars: 180, maxTextChars: 420
} as const

export const SCHAUBILD_BLOCK_TYPES = ['ablauf', 'karten', 'vergleich', 'hinweis', 'kernaussage', 'text'] as const
type BlockType = (typeof SCHAUBILD_BLOCK_TYPES)[number]

export interface SchaubildBlockInput {
  type: string
  /** ablauf */
  steps?: Array<{ title?: unknown; text?: unknown; highlight?: unknown }>
  /** karten */
  cards?: Array<{ title?: unknown; text?: unknown; link?: unknown }>
  /** vergleich */
  columns?: Array<{ title?: unknown; sub?: unknown; kind?: unknown }>
  rows?: Array<{ label?: unknown; cells?: unknown }>
  /** hinweis (mehrere nebeneinander) */
  items?: unknown[]
  /** hinweis (einer), kernaussage, text */
  text?: unknown
}
export interface SchaubildStationInput { title: string; short?: string; image?: unknown; blocks: SchaubildBlockInput[] }
export interface SchaubildInput { title: string; subtitle?: string; image?: unknown; stations: SchaubildStationInput[]; style?: string }

/**
 * Ein Bild, das der Aufrufer schon gelesen, verkleinert und vermessen hat. Die Bytes liegen als
 * dataURL IN der Zeichnung (so speichert auch Excalidraw selbst eingefügte Bilder) — die Datei
 * bleibt damit ohne Begleitdatei vollständig.
 */
export interface SchaubildImage { id: string; mimeType: string; dataURL: string; width: number; height: number }
export interface SchaubildBuildOptions extends DiagramBuildOptions {
  /** Schlüssel: der Bildname genau so, wie er in `image` steht. */
  images?: Record<string, SchaubildImage>
}

// ── Maße (px auf der Zeichenfläche) ─────────────────────────────────────────────────────────

const FRAME_W = 1600
const FRAME_H = 900
const MARGIN = 70
const CONTENT_W = FRAME_W - 2 * MARGIN
const FRAME_GAP = 240
const CONTENT_TOP = 150
const CONTENT_BOTTOM = FRAME_H - 96
const BLOCK_GAP = 34
const FRAME_STROKE = '#bbbbbb'
/** Bild rechts neben dem Inhalt einer Station bzw. neben dem Titel der Startfolie. */
const IMAGE_W = 500
const COVER_IMAGE_W = 540
const IMAGE_GAP = 56
/** Kleiner wird ein Bild nicht gezeichnet — dann ist die Fläche zu voll dafür. */
const IMAGE_MIN_H = 160
export const GREY = '#6b6b6b'

export type El = Record<string, unknown> & { id: string; x: number; y: number; width: number; height: number }

export interface Measured { text: string; lines: string[]; w: number; h: number; fontSize: number }

/** Geprüfter Baustein: nur noch saubere Texte. */
type Block =
  | { type: 'ablauf'; steps: Array<{ title: string; text: string; highlight: boolean }> }
  | { type: 'karten'; cards: Array<{ title: string; text: string; link: string | null }> }
  | { type: 'vergleich'; columns: Array<{ title: string; sub: string; kind: NoteKindId | null }>; rows: Array<{ label: string; cells: string[] }> }
  | { type: 'hinweis'; items: string[] }
  | { type: 'kernaussage'; text: string }
  | { type: 'text'; text: string }

interface Station { title: string; short: string; image: SchaubildImage | null; blocks: Block[] }

// ── Eingabe prüfen ───────────────────────────────────────────────────────────────────────────

export function parseStyle(raw: unknown, issues: string[]): MindmapStyle {
  const s = str(raw).trim().toLowerCase()
  if (s === 'skizze' || s === 'klar') return s
  if (s) issues.push(`Stil „${str(raw)}" unbekannt — erlaubt sind „klar" und „skizze"`)
  return 'klar'
}

function prepare(input: SchaubildInput, options: SchaubildBuildOptions, issues: string[]): { style: MindmapStyle; title: string; subtitle: string; image: SchaubildImage | null; stations: Station[]; linkCount: number; imageCount: number } {
  const L = SCHAUBILD_LIMITS
  const style = parseStyle(input.style, issues)
  let linkCount = 0

  const text = (raw: unknown, where: string, maxChars: number, required = true): string => {
    const t = normalizeText(raw)
    if (!t) {
      if (required) issues.push(`${where}: Text fehlt`)
      return ''
    }
    if ([...t].length > maxChars) issues.push(`${where} („${t.slice(0, 40)}…"): ${[...t].length} Zeichen — höchstens ${maxChars}. Kürzer fassen`)
    const bad = [...new Set([...t].filter(ch => !isAllowedChar(ch, style)))]
    if (bad.length > 0) issues.push(`${where} („${t.slice(0, 40)}"): ${bad.slice(0, 5).map(describeChar).join(', ')} ist in der Schrift nicht verfügbar — nur lateinische Schrift, keine Emojis oder Sonderzeichen`)
    return t
  }
  const list = (raw: unknown, where: string, name: string, min: number, max: number): unknown[] => {
    if (!Array.isArray(raw)) { issues.push(`${where}: „${name}" fehlt oder ist keine Liste`); return [] }
    if (raw.length < min) issues.push(`${where}: ${raw.length} Einträge in „${name}" — mindestens ${min}`)
    if (raw.length > max) issues.push(`${where}: ${raw.length} Einträge in „${name}" — höchstens ${max}. Zusammenfassen oder auf zwei Stationen teilen`)
    return raw.slice(0, max)
  }
  const obj = (raw: unknown): Record<string, unknown> => (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {})

  const block = (raw: SchaubildBlockInput, where: string): Block | null => {
    const type = str(raw?.type).trim().toLowerCase() as BlockType
    if (!SCHAUBILD_BLOCK_TYPES.includes(type)) {
      issues.push(`${where}: Baustein „${str(raw?.type)}" unbekannt — erlaubt sind ${SCHAUBILD_BLOCK_TYPES.join(', ')}`)
      return null
    }
    switch (type) {
      case 'ablauf':
        return {
          type, steps: list(raw.steps, where, 'steps', L.minSteps, L.maxSteps).map((s, i) => {
            const o = obj(s)
            return { title: text(o.title, `${where}, Schritt ${i + 1}`, L.maxHeadChars), text: text(o.text, `${where}, Schritt ${i + 1}, Erläuterung`, L.maxBodyChars, false), highlight: o.highlight === true || o.highlight === 'true' }
          })
        }
      case 'karten':
        return {
          type, cards: list(raw.cards, where, 'cards', L.minCards, L.maxCards).map((c, i) => {
            const o = obj(c)
            const w = `${where}, Karte ${i + 1}`
            let link: string | null = null
            const l = str(o.link).trim()
            if (l) {
              const target = parseWikilinkTarget(l)
              if (!target) issues.push(`${w}: Link „${l}" — nur [[Notizname]] oder [[Ordner/Notiz]], keine Abschnitte, keine URLs`)
              else if (!options.resolveLink) issues.push(`${w}: Links sind hier nicht möglich`)
              else {
                const res = options.resolveLink(target)
                if ('error' in res) issues.push(`${w}: ${res.error}`)
                else { link = `[[${res.path}]]`; linkCount++ }
              }
            }
            return { title: text(o.title, w, L.maxHeadChars), text: text(o.text, `${w}, Erläuterung`, L.maxBodyChars, false), link }
          })
        }
      case 'vergleich': {
        const columns = list(raw.columns, where, 'columns', L.minColumns, L.maxColumns).map((c, i) => {
          const o = obj(c)
          const w = `${where}, Spalte ${i + 1}`
          const k = str(o.kind).trim()
          let kind: NoteKindId | null = null
          if (k) {
            if ((KIND_IDS as string[]).includes(k)) kind = k as NoteKindId
            else issues.push(`${w}: Kategorie „${k}" unbekannt — erlaubt sind ${KIND_IDS.join(', ')}`)
          }
          return { title: text(o.title, w, L.maxHeadChars), sub: text(o.sub, `${w}, Unterzeile`, L.maxBodyChars, false), kind }
        })
        const rows = list(raw.rows, where, 'rows', 1, L.maxRows).map((r, i) => {
          const o = obj(r)
          const w = `${where}, Zeile ${i + 1}`
          const cellsIn = Array.isArray(o.cells) ? o.cells : []
          if (cellsIn.length !== columns.length) issues.push(`${w}: ${cellsIn.length} Zellen — es müssen ${columns.length} sein, eine je Spalte`)
          return { label: text(o.label, w, L.maxHeadChars), cells: columns.map((_c, j) => text(cellsIn[j], `${w}, Zelle ${j + 1}`, L.maxBodyChars, cellsIn.length === columns.length)) }
        })
        return { type, columns, rows }
      }
      case 'hinweis': {
        const itemsIn = Array.isArray(raw.items) ? raw.items : [raw.text]
        if (itemsIn.length > L.maxNotes) issues.push(`${where}: ${itemsIn.length} Hinweise nebeneinander — höchstens ${L.maxNotes}`)
        return { type, items: itemsIn.slice(0, L.maxNotes).map((t, i) => text(typeof t === 'string' ? t : obj(t).text, `${where}, Hinweis ${i + 1}`, L.maxNoteChars)) }
      }
      case 'kernaussage':
        return { type, text: text(raw.text, where, L.maxStatementChars) }
      default:
        return { type: 'text', text: text(raw.text, where, L.maxTextChars) }
    }
  }

  let imageCount = 0
  const image = (raw: unknown, where: string): SchaubildImage | null => {
    if (raw === undefined || raw === null || raw === '') return null
    const name = typeof raw === 'string' ? raw.trim() : ''
    if (!name) { issues.push(`${where}: „image" muss der Dateiname eines Bildes sein (z. B. "waage.jpg") — oder weglassen`); return null }
    const img = options.images?.[name]
    if (!img) { issues.push(`${where}: Bild „${name}" gibt es in diesem Lauf nicht — zuerst mit generate_image erzeugen, dann denselben Dateinamen angeben, oder „image" weglassen`); return null }
    if (!(img.width > 0) || !(img.height > 0)) { issues.push(`${where}: Bild „${name}" hat keine lesbare Größe`); return null }
    imageCount++
    return img
  }

  const title = text(input.title, 'Titel', L.maxTitleChars)
  const coverImage = image(input.image, 'Startfolie')
  const subtitle = text(input.subtitle, 'Untertitel', L.maxSubtitleChars, false)
  const stationsIn = Array.isArray(input.stations) ? input.stations : []
  if (stationsIn.length < L.minStations) issues.push(`${stationsIn.length} Stationen — mindestens ${L.minStations}`)
  if (stationsIn.length > L.maxStations) issues.push(`${stationsIn.length} Stationen — höchstens ${L.maxStations}. Zusammenfassen`)
  const stations = stationsIn.slice(0, L.maxStations).map((s, i) => {
    const where = `Station ${i + 1}`
    const t = text(s?.title, `${where}, Titel`, L.maxStationTitleChars)
    const short = text(s?.short, `${where}, Kurztitel`, L.maxShortChars, false) || t
    const blocksIn = Array.isArray(s?.blocks) ? s.blocks : []
    if (blocksIn.length === 0) issues.push(`${where} („${t}"): keine Bausteine — mindestens einer`)
    if (blocksIn.length > L.maxBlocksPerStation) issues.push(`${where} („${t}"): ${blocksIn.length} Bausteine — höchstens ${L.maxBlocksPerStation}. Auf zwei Stationen teilen`)
    const blocks = blocksIn.slice(0, L.maxBlocksPerStation).map((b, j) => block(b, `${where}, Baustein ${j + 1}`)).filter((b): b is Block => b !== null)
    return { title: t, short, image: image(s?.image, where), blocks }
  })
  return { style, title, subtitle, image: coverImage, stations, linkCount, imageCount }
}

// ── Szene ────────────────────────────────────────────────────────────────────────────────────

export class Scene {
  private readonly rand: () => number
  private readonly used = new Set<string>()
  readonly elements: El[] = []
  /** Bilddaten der Zeichnung, nach Datei-ID. */
  readonly files: Record<string, unknown> = {}
  frameId: string | null = null
  private groupId: string | null = null

  constructor(seedSource: string, private readonly now: number, readonly def: StyleDef, readonly style: MindmapStyle) {
    this.rand = mulberry32(hashString(seedSource))
  }

  id(): string {
    for (;;) {
      let id = ''
      for (let i = 0; i < 20; i++) id += ID_ALPHABET[Math.floor(this.rand() * ID_ALPHABET.length)]
      if (!this.used.has(id)) { this.used.add(id); return id }
    }
  }

  private seed(): number { return 1 + Math.floor(this.rand() * 2_147_483_646) }

  measure(text: string, fontSize: number, maxWidth: number): Measured {
    const lines = wrapLines(text, this.style, { fontSize, wrapWidth: maxWidth, maxWordWidth: maxWidth, padX: 0, padY: 0, minWidth: 0 })
    return this.measured(text, lines, fontSize)
  }

  measured(text: string, lines: string[], fontSize: number): Measured {
    const w = lines.length ? Math.ceil(Math.max(...lines.map(l => estimateLineWidth(l, this.style, fontSize)))) : 0
    return { text, lines, w, h: lines.length * fontSize * this.def.lineHeight, fontSize }
  }

  private push(type: string, id: string, rest: Record<string, unknown>): El {
    const el = {
      id, type, angle: 0, strokeStyle: 'solid', roughness: this.def.roughness, opacity: 100, groupIds: this.groupId ? [this.groupId] : [],
      frameId: this.frameId, index: null, seed: this.seed(), version: 1, versionNonce: this.seed(), isDeleted: false, updated: this.now, locked: false,
      ...rest
    } as unknown as El
    this.elements.push(el)
    return el
  }

  /** Alles, was `fn` zeichnet, gehört zu einer Gruppe (lässt sich gemeinsam verschieben). */
  group<T>(fn: () => T): T {
    const prev = this.groupId
    this.groupId = this.id()
    try { return fn() } finally { this.groupId = prev }
  }

  shape(type: 'rectangle' | 'ellipse', x: number, y: number, width: number, height: number, o: { stroke: string; fill: string; strokeWidth?: number; link?: string | null; locked?: boolean; id?: string; customData?: unknown }): El {
    return this.push(type, o.id ?? this.id(), {
      x: r2(x), y: r2(y), width: r2(width), height: r2(height), strokeColor: o.stroke, backgroundColor: o.fill, fillStyle: 'solid',
      strokeWidth: o.strokeWidth ?? 2, roundness: type === 'rectangle' ? { type: 3 } : { type: 2 }, boundElements: [], link: o.link ?? null,
      ...(o.locked ? { locked: true } : {}), ...(o.customData ? { customData: o.customData } : {})
    })
  }

  freeText(m: Measured, x: number, y: number, color: string): El {
    return this.push('text', this.id(), {
      x: r2(x), y: r2(y), width: m.w, height: r2(m.h), strokeColor: color, backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 1,
      roundness: null, boundElements: null, link: null, text: m.lines.join('\n'), fontSize: m.fontSize, fontFamily: this.def.fontFamily,
      textAlign: 'left', verticalAlign: 'top', containerId: null, originalText: m.text, autoResize: true, lineHeight: this.def.lineHeight
    })
  }

  /** Text im Kasten, mittig — dieselbe Rechnung wie Excalidraws computeBoundTextPosition. */
  boundText(container: El, m: Measured, color: string): El {
    const el = this.push('text', this.id(), {
      x: r2(container.x + (container.width - m.w) / 2), y: r2(container.y + (container.height - m.h) / 2), width: m.w, height: r2(m.h),
      strokeColor: color, backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 1, roundness: null, boundElements: null, link: null,
      text: m.lines.join('\n'), fontSize: m.fontSize, fontFamily: this.def.fontFamily, textAlign: 'center', verticalAlign: 'middle',
      containerId: container.id, originalText: m.text, autoResize: true, lineHeight: this.def.lineHeight
    });
    (container.boundElements as unknown[]).push({ type: 'text', id: el.id })
    return el
  }

  arrow(points: Array<[number, number]>, o: { stroke: string; strokeWidth: number; from?: El; to?: El }): El {
    const [x0, y0] = points[0]
    const rel = points.map(([x, y]) => [r2(x - x0), r2(y - y0)])
    const xs = rel.map(p => p[0])
    const ys = rel.map(p => p[1])
    const el = this.push('arrow', this.id(), {
      x: r2(x0), y: r2(y0), width: r2(Math.max(...xs) - Math.min(...xs)), height: r2(Math.max(...ys) - Math.min(...ys)),
      strokeColor: o.stroke, backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: o.strokeWidth, roundness: null, boundElements: [],
      link: null, points: rel, lastCommittedPoint: null,
      startBinding: o.from ? { elementId: o.from.id, focus: 0, gap: 8 } : null, endBinding: o.to ? { elementId: o.to.id, focus: 0, gap: 8 } : null,
      startArrowhead: null, endArrowhead: 'arrow', elbowed: false
    })
    if (o.from) (o.from.boundElements as unknown[]).push({ type: 'arrow', id: el.id })
    if (o.to) (o.to.boundElements as unknown[]).push({ type: 'arrow', id: el.id })
    return el
  }

  /** Bildelement; die Bytes wandern einmal je Bild in `files`. */
  image(img: SchaubildImage, x: number, y: number, width: number, height: number): El {
    this.files[img.id] = { mimeType: img.mimeType, id: img.id, dataURL: img.dataURL, created: this.now, lastRetrieved: this.now }
    return this.push('image', this.id(), {
      x: r2(x), y: r2(y), width: r2(width), height: r2(height), strokeColor: 'transparent', backgroundColor: 'transparent', fillStyle: 'solid',
      strokeWidth: 1, roundness: null, boundElements: [], link: null, fileId: img.id, status: 'saved', scale: [1, 1], crop: null
    })
  }

  frame(id: string, x: number, y: number, name: string): El {
    const prev = this.frameId
    this.frameId = null
    const el = this.push('frame', id, {
      x, y, width: FRAME_W, height: FRAME_H, strokeColor: FRAME_STROKE, backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 2,
      roundness: null, boundElements: [], link: null, name
    })
    this.frameId = prev
    return el
  }
}

// ── Bausteine: erst messen, dann zeichnen ───────────────────────────────────────────────────

interface Colors { accent: string; tint: string }
interface Planned { h: number; draw(x: number, y: number): void }

/** Gleichmäßige Aufteilung: bis `single` in einer Reihe, darüber in zwei. */
const perRowOf = (n: number, single: number): number => (n <= single ? n : Math.ceil(n / 2))

function planBlock(s: Scene, b: Block, width: number, c: Colors): Planned {
  switch (b.type) {
    case 'ablauf': {
      const n = b.steps.length
      const perRow = perRowOf(n, 4)
      const gap = 56
      const pad = 22
      const bw = (width - (perRow - 1) * gap) / perRow
      const parts = b.steps.map(st => ({ st, t: s.measure(st.title, 26, bw - 2 * pad), d: st.text ? s.measure(st.text, 20, bw - 2 * pad) : null }))
      const bh = Math.ceil(Math.max(...parts.map(p => pad + p.t.h + (p.d ? 8 + p.d.h : 0) + pad)))
      const rows = Math.ceil(n / perRow)
      return {
        h: rows * bh + (rows - 1) * gap,
        draw(x, y) {
          const boxes = parts.map((p, i) => s.group(() => {
            const bx = x + (i % perRow) * (bw + gap)
            const by = y + Math.floor(i / perRow) * (bh + gap)
            const box = s.shape('rectangle', bx, by, bw, bh, { stroke: c.accent, fill: p.st.highlight ? c.accent : c.tint })
            const ty = by + (bh - (p.t.h + (p.d ? 8 + p.d.h : 0))) / 2
            s.freeText(p.t, bx + pad, ty, p.st.highlight ? WHITE : c.accent)
            if (p.d) s.freeText(p.d, bx + pad, ty + p.t.h + 8, p.st.highlight ? WHITE : TEXT_DARK)
            return box
          }))
          for (let i = 1; i < n; i++) {
            const a = boxes[i - 1]
            const z = boxes[i]
            const o = { stroke: c.accent, strokeWidth: 2, from: a, to: z }
            if (a.y === z.y) s.arrow([[a.x + a.width + 8, a.y + bh / 2], [z.x - 8, z.y + bh / 2]], o)
            else {
              // Zeilenwechsel: unten aus dem letzten Kasten heraus, quer zurück, oben in den nächsten.
              const ax = a.x + a.width / 2
              const zx = z.x + z.width / 2
              const my = a.y + bh + gap / 2
              s.arrow([[ax, a.y + bh + 8], [ax, my], [zx, my], [zx, z.y - 8]], o)
            }
          }
        }
      }
    }
    case 'karten':
      return planCards(s, b.cards, width, c)
    case 'vergleich': {
      const labelW = 300
      const gap = 14
      const rowGap = 10
      const k = b.columns.length
      const cw = (width - labelW - k * gap) / k
      const colors = b.columns.map(col => (col.kind ? { main: NOTE_KINDS[col.kind].dotColor, tint: NOTE_KINDS[col.kind].canvasColor } : { main: c.accent, tint: c.tint }))
      const heads = b.columns.map(col => {
        const t = s.measure(col.title, 22, cw - 32)
        const sub = col.sub ? s.measure(col.sub, 22, cw - 32) : null
        return s.measured(sub ? `${col.title}\n${col.sub}` : col.title, [...t.lines, ...(sub ? sub.lines : [])], 22)
      })
      const headH = Math.ceil(Math.max(...heads.map(m => m.h)) + 28)
      const rows = b.rows.map(r => {
        const label = s.measure(r.label, 20, labelW - 32)
        const cells = r.cells.map(t => s.measure(t, 20, cw - 32))
        return { label, cells, h: Math.ceil(Math.max(label.h, ...cells.map(m => m.h)) + 26) }
      })
      return {
        h: headH + rows.reduce((sum, r) => sum + rowGap + r.h, 0),
        draw(x, y) {
          heads.forEach((m, i) => s.boundText(s.shape('rectangle', x + labelW + gap + i * (cw + gap), y, cw, headH, { stroke: colors[i].main, fill: colors[i].main }), m, WHITE))
          let cy = y + headH + rowGap
          for (const r of rows) {
            s.boundText(s.shape('rectangle', x, cy, labelW, r.h, { stroke: GREY, fill: WHITE }), r.label, TEXT_DARK)
            r.cells.forEach((m, i) => s.boundText(s.shape('rectangle', x + labelW + gap + i * (cw + gap), cy, cw, r.h, { stroke: colors[i].main, fill: colors[i].tint }), m, TEXT_DARK))
            cy += r.h + rowGap
          }
        }
      }
    }
    case 'hinweis': {
      const gap = 32
      const bw = (width - (b.items.length - 1) * gap) / b.items.length
      const ms = b.items.map(t => s.measure(t, 20, bw - 48))
      const bh = Math.ceil(Math.max(...ms.map(m => m.h)) + 36)
      return { h: bh, draw(x, y) { ms.forEach((m, i) => s.boundText(s.shape('rectangle', x + i * (bw + gap), y, bw, bh, { stroke: c.accent, fill: WHITE }), m, TEXT_DARK)) } }
    }
    case 'kernaussage': {
      const m = s.measure(b.text, 30, width - 120)
      const bh = Math.ceil(m.h + 60)
      return { h: bh, draw(x, y) { s.boundText(s.shape('rectangle', x, y, width, bh, { stroke: c.accent, fill: c.accent }), m, WHITE) } }
    }
    default: {
      const m = s.measure(b.text, 22, width)
      return { h: m.h, draw(x, y) { s.freeText(m, x, y, GREY) } }
    }
  }
}

function planCards(s: Scene, cards: Array<{ title: string; text: string; link: string | null }>, width: number, c: Colors): Planned {
  const perRow = perRowOf(cards.length, 5)
  const gap = 24
  const pad = 20
  const bw = (width - (perRow - 1) * gap) / perRow
  const parts = cards.map(card => ({ card, t: s.measure(card.title, 24, bw - 2 * pad), d: card.text ? s.measure(card.text, 18, bw - 2 * pad) : null }))
  const bh = Math.ceil(Math.max(...parts.map(p => pad + p.t.h + (p.d ? 6 + p.d.h : 0) + pad)))
  const rows = Math.ceil(cards.length / perRow)
  return {
    h: rows * bh + (rows - 1) * gap,
    draw(x, y) {
      parts.forEach((p, i) => s.group(() => {
        const bx = x + (i % perRow) * (bw + gap)
        const by = y + Math.floor(i / perRow) * (bh + gap)
        s.shape('rectangle', bx, by, bw, bh, { stroke: c.accent, fill: c.tint, link: p.card.link })
        s.freeText(p.t, bx + pad, by + pad, c.accent)
        if (p.d) s.freeText(p.d, bx + pad, by + pad + p.t.h + 6, TEXT_DARK)
      }))
    }
  }
}

// ── Aufbau ───────────────────────────────────────────────────────────────────────────────────

export function buildExcalidrawSchaubild(input: SchaubildInput, options: SchaubildBuildOptions): DiagramBuildResult {
  const issues: string[] = []
  const { style, title, subtitle, image: coverImage, stations, linkCount, imageCount } = prepare(input, options, issues)
  if (issues.length > 0) throw new MindmapInputError(issues)

  const def = STYLES[style]
  const brandOk = options.brand && /^#[0-9a-fA-F]{6}$/.test(options.brand.fill) && /^#[0-9a-fA-F]{6}$/.test(options.brand.tint)
  const c: Colors = brandOk ? { accent: options.brand!.fill, tint: options.brand!.tint } : { accent: PETROL, tint: PETROL_TINT }
  const s = new Scene(JSON.stringify({ d: 'schaubild', style, title, subtitle, image: coverImage?.id ?? null, stations: stations.map(st => ({ ...st, image: st.image?.id ?? null })) }), options.now, def, style)
  // Zierzeichen der Knöpfe nur, wenn die Schrift sie hat (Excalifont kennt « » nicht sicher).
  const ornate = [...'«»·'].every(ch => isAllowedChar(ch, style))

  const count = stations.length + 1 // mit Startfolie
  const cols = count <= 4 ? count : Math.ceil(count / 2)
  const rowCount = Math.ceil(count / cols)
  const pos = Array.from({ length: count }, (_v, i) => {
    const row = Math.floor(i / cols)
    const k = i % cols
    return { x: (row % 2 === 0 ? k : cols - 1 - k) * (FRAME_W + FRAME_GAP), y: row * (FRAME_H + FRAME_GAP) }
  })
  const frameIds = pos.map(() => s.id())

  // Unsichtbare, gesperrte Fläche um alles: Sprungziel für „Übersicht".
  const overview = s.shape('rectangle', -100, -140, cols * FRAME_W + (cols - 1) * FRAME_GAP + 200, rowCount * FRAME_H + (rowCount - 1) * FRAME_GAP + 240, {
    stroke: 'transparent', fill: 'transparent', strokeWidth: 1, locked: true, customData: { mindgraph: { generator: 'schaubild', version: 1 } }
  })
  overview.roundness = null

  const pill = (x: number, y: number, label: string, target: string, align: 'left' | 'center' | 'right'): void => {
    const m = s.measure(label, 20, 600)
    const w = m.w + 44
    const px = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x
    s.boundText(s.shape('rectangle', px, y, w, 44, { stroke: c.accent, fill: WHITE, strokeWidth: 1, link: `#element=${target}` }), m, c.accent)
  }
  /** Größe eines Bildes in einem Feld: Seitenverhältnis bleibt, es passt in Breite UND Höhe. */
  const fit = (img: SchaubildImage, maxW: number, maxH: number): { w: number; h: number } => {
    const k = Math.min(maxW / img.width, maxH / img.height)
    return { w: img.width * k, h: img.height * k }
  }
  const fill = (blocks: Block[], fx: number, fy: number, top: number, where: string, centered: boolean, image: SchaubildImage | null): void => {
    const room = CONTENT_BOTTOM - top
    // Mit Bild: der Inhalt wird schmaler, das Bild steht rechts daneben, in der Höhe mittig.
    const size = image ? fit(image, IMAGE_W, room) : null
    const width = size ? CONTENT_W - size.w - IMAGE_GAP : CONTENT_W
    const planned = blocks.map(b => planBlock(s, b, width, c))
    const total = planned.reduce((sum, p) => sum + p.h, 0) + BLOCK_GAP * Math.max(0, planned.length - 1)
    if (total > room) {
      issues.push(`${where} ist zu voll: der Inhalt braucht ${Math.round(total)} px Höhe, Platz ist für ${Math.round(room)}. Texte kürzen, einen Baustein weglassen${image ? ', das Bild weglassen (neben einem Bild ist der Inhalt schmaler)' : ''} oder die Station teilen`)
      return
    }
    let y = fy + top + (centered ? (room - total) / 2 : 0)
    for (const p of planned) { p.draw(fx + MARGIN, y); y += p.h + BLOCK_GAP }
    if (image && size) s.image(image, fx + FRAME_W - MARGIN - size.w, fy + top + (room - size.h) / 2, size.w, size.h)
  }

  // Startfolie
  {
    const { x: fx, y: fy } = pos[0]
    s.frameId = frameIds[0]
    const agenda = planCards(s, stations.map((st, i) => ({ title: String(i + 1), text: st.short, link: `#element=${frameIds[i + 1]}` })), CONTENT_W, c)
    const room = CONTENT_BOTTOM - 90
    // Mit Bild: Titel und Untertitel links, das Bild rechts daneben; die Sprungkarten bleiben
    // in voller Breite darunter. Das Bild bekommt die Höhe, die über den Karten frei ist.
    const imageRoom = room - 44 - agenda.h
    const size = coverImage && imageRoom >= IMAGE_MIN_H ? fit(coverImage, COVER_IMAGE_W, imageRoom) : null
    if (coverImage && !size) issues.push('Die Startfolie ist zu voll für ein Bild: „image" am Schaubild weglassen oder Kurztitel der Stationen kürzen')
    const textW = size ? CONTENT_W - size.w - IMAGE_GAP : CONTENT_W
    const t = s.measure(title, 64, textW)
    if (t.lines.length > (size ? 3 : 2)) issues.push(`Titel („${title.slice(0, 40)}…") ergibt ${t.lines.length} Zeilen — höchstens ${size ? 3 : 2}. Kürzer fassen`)
    const sub = subtitle ? s.measure(subtitle, 28, size ? textW : CONTENT_W - 200) : null
    const textH = t.h + (sub ? 18 + sub.h : 0)
    const headH = Math.max(textH, size ? size.h : 0)
    const total = headH + 44 + agenda.h
    if (total > room) issues.push('Die Startfolie ist zu voll: Titel, Untertitel oder Kurztitel der Stationen kürzen')
    else {
      const top = fy + 90 + (room - total) / 2
      let y = top + (headH - textH) / 2
      s.freeText(t, fx + MARGIN, y, c.accent)
      y += t.h
      if (sub) s.freeText(sub, fx + MARGIN, y + 18, GREY)
      if (coverImage && size) s.image(coverImage, fx + FRAME_W - MARGIN - size.w, top + (headH - size.h) / 2, size.w, size.h)
      agenda.draw(fx + MARGIN, top + headH + 44)
    }
    pill(fx + FRAME_W / 2, fy + FRAME_H - 70, 'Übersicht', overview.id, 'center')
    pill(fx + FRAME_W - MARGIN, fy + FRAME_H - 70, ornate ? 'Start »' : 'Start', frameIds[1], 'right')
    s.frame(frameIds[0], fx, fy, 'Start')
  }

  stations.forEach((st, k) => {
    const i = k + 1
    const { x: fx, y: fy } = pos[i]
    const where = `Station ${i} („${st.title}")`
    s.frameId = frameIds[i]
    const badge = s.shape('ellipse', fx + MARGIN, fy + 48, 60, 60, { stroke: c.accent, fill: c.accent })
    s.boundText(badge, s.measure(String(i), 28, 50), WHITE)
    const t = s.measure(st.title, 40, CONTENT_W - 84)
    if (t.lines.length > 1) issues.push(`${where}: der Titel passt nicht in eine Zeile. Kürzer fassen`)
    s.freeText(t, fx + MARGIN + 80, fy + 48 + (60 - t.h) / 2, c.accent)
    fill(st.blocks, fx, fy, CONTENT_TOP, where, true, st.image)

    const ny = fy + FRAME_H - 70
    pill(fx + MARGIN, ny, ornate ? '« Zurück' : 'Zurück', frameIds[i - 1], 'left')
    pill(fx + FRAME_W / 2, ny, ornate ? `Übersicht · ${i} / ${stations.length}` : `Übersicht ${i} / ${stations.length}`, overview.id, 'center')
    if (i < count - 1) pill(fx + FRAME_W - MARGIN, ny, ornate ? 'Weiter »' : 'Weiter', frameIds[i + 1], 'right')
    else pill(fx + FRAME_W - MARGIN, ny, 'Zum Anfang', frameIds[0], 'right')
    s.frame(frameIds[i], fx, fy, `${i} ${ornate ? '· ' : ''}${st.short}`)
  })

  if (issues.length > 0) throw new MindmapInputError(issues)

  // Wegpfeile zwischen den Stationen (außerhalb der Rahmen).
  s.frameId = null
  for (let i = 1; i < count; i++) {
    const a = pos[i - 1]
    const z = pos[i]
    const o = { stroke: c.accent, strokeWidth: 4 }
    if (a.y !== z.y) s.arrow([[a.x + FRAME_W / 2, a.y + FRAME_H + 36], [z.x + FRAME_W / 2, z.y - 36]], o)
    else if (z.x > a.x) s.arrow([[a.x + FRAME_W + 36, a.y + FRAME_H / 2], [z.x - 36, z.y + FRAME_H / 2]], o)
    else s.arrow([[a.x - 36, a.y + FRAME_H / 2], [z.x + FRAME_W + 36, z.y + FRAME_H / 2]], o)
  }

  // Excalidraw öffnet bei (0,0): die Fläche dorthin schieben.
  const dx = SCENE_MARGIN_X - overview.x
  const dy = SCENE_MARGIN_Y - overview.y
  for (const el of s.elements) { el.x = r2(el.x + dx); el.y = r2(el.y + dy) }

  const blockCount = stations.reduce((sum, st) => sum + st.blocks.length, 0)
  return {
    json: JSON.stringify({
      type: 'excalidraw', version: 2, source: 'https://mindgraph-notes.de', elements: s.elements,
      appState: { viewBackgroundColor: WHITE, gridSize: 20, currentItemFontFamily: def.fontFamily, currentItemStrokeColor: c.accent, currentItemRoughness: def.roughness },
      files: s.files
    }, null, 2),
    summary: `Schaubild, ${stations.length} Stationen, ${blockCount} Bausteine${imageCount > 0 ? `, ${imageCount} ${imageCount === 1 ? 'Bild' : 'Bilder'}` : ''}${linkCount > 0 ? `, ${linkCount} Links` : ''}`,
    linkCount
  }
}
