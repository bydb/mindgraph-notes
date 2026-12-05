/**
 * Vault-Chat Eval-Harness (Phase 3, Entscheidung 17): misst Trefferqualität und Verweigerung
 * am ECHTEN Vault-Index, statt Schwellen blind zu drehen. Läuft headless in Node, alles lokal
 * über Ollama (localhost:11434).
 *
 *   npm run vault:eval -- --vault "<VAULT>" --cases "<VAULT>/.mindgraph/rag-eval/questions.tuning.json"
 *       [--sweep] [--answer] [--chatModel qwen3.8:27b-mlx] [--model bge-m3]
 *       [--topK 8] [--floor 0.30] [--cap 2] [--out <ordner>]
 *
 * Fragen-Datei (JSON):
 *   { "cases": [
 *       { "id": "hitzel-1", "kind": "positive", "question": "…",
 *         "expected": ["Neubewertung Stelle Hitzel"], "note": "frei formuliert, ohne Namen" },
 *       { "id": "neg-1", "kind": "negative", "question": "…" } ] }
 *
 * `expected` = Teilstrings des erwarteten Dateipfads (fileRel, ohne Groß/Klein). Positiv-Fälle
 * gelten als Treffer, wenn eine erwartete Datei unter den gelieferten Quellen ist; Negativ-
 * Fälle gelten als richtig, wenn die Abfrage unter dem Floor „nichts gefunden“ meldet.
 *
 * Kennzahlen je Konfiguration: Hit@K, MRR, mittlerer Rang der erwarteten Datei unter den
 * Kandidaten (Diagnose), Verweigerung: Precision/Recall (Negativ-Fälle verweigert vs. Positiv-
 * Fälle fälschlich verweigert). Mit --answer zusätzlich pro Frage: Antwort des Chat-Modells,
 * Prüfzeile (Sätze ohne Quelle, niedrige Deckung, ungültige Nummern, Zitate) und ein
 * Markdown-Protokoll mit Bewertungsfeld für die Handbewertung (falsch grün / falsch rot).
 *
 * Die Frage wird pro Fall EINMAL eingebettet; alle Konfigurationen rechnen auf demselben Vektor.
 *
 * Zeitbezug (docs/codex-collab/notizen-chat-zeitbezug.md), mit `--time`:
 *   { "id": "woche-1", "kind": "positive", "question": "Welche Fortbildungen diese Woche?",
 *     "now": "2026-12-05T10:30", "touched": [{ "path": "Ordner/Notiz.md", "at": "2026-12-02T09:00" }],
 *     "expectScope": true, "expected": ["Notiz"] }
 * Ein `touched` neben `cases` gilt für alle Fälle ohne eigene Liste.
 * `now` friert „heute“ ein, `touched` das Tagesprotokoll — die Messung hängt nicht vom laufenden
 * Protokoll ab. `expectScope`: true = Zeitraum muss erkannt werden, false = darf nicht,
 * "needs-topic" = Zeitraum ohne Thema. Wie in der App: Einbettung des Suchtexts ohne die
 * Zeitwendung, Filter aus Notizdatum und `touched`. Ohne `--time` läuft alles wie bisher.
 * `--refresh-meta` rechnet Datum und Kategorie aller Dateien im Speicher neu (nichts wird
 * geschrieben) — nötig, solange der Index auf der Platte nach älteren Regeln gebaut ist.
 */

import * as fs from 'fs/promises'
import * as os from 'os'
import * as path from 'path'
import { embedText } from '../src/main/rag/embed'
import { resolveLocalModel } from '../src/main/rag/localModel'
import { loadVaultIndexFile, listVaultIndexFiles, vaultRagDir } from '../src/main/rag/vaultStore'
import { rankCandidates, selectForQuery, verifyHits, DEFAULT_VAULT_TOP_K, DEFAULT_VAULT_MIN_SCORE, DEFAULT_PER_FILE_CAP, DEFAULT_OVERSAMPLE, DEFAULT_LEXICAL_WEIGHT, DEFAULT_NEAR_DUP_COSINE, familyKey, type VaultHit } from '../src/main/rag/vaultRetrieve'
import { buildVaultPrompt } from '../src/main/rag/vaultPrompt'
import { analyzeCitations } from '../src/shared/rag/citations'
import { keywordOverlapScore } from '../src/shared/rag/similarity'
import { lexicalIndexFor, lexicalOverlap, chunkLexicalText, type LexicalOptions } from '../src/shared/rag/lexical'
import { foldPathForMatch, type VaultIndexContainer, type VaultQueryFilters } from '../src/shared/rag/vaultIndex'
import { prepareVaultQuestion, formatToday, type TimeScope } from '../src/shared/rag/timeScope'
import { INDEX_POLICY_VERSION } from '../src/shared/rag/indexPolicy'
import { getNoteKindStrict, resolveNoteDate } from '../src/shared/noteKind'
import { readCanonicalFile } from '../src/main/rag/vaultStore'

const OLLAMA = 'http://localhost:11434'

function arg(name: string, def?: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`)
  if (i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) return process.argv[i + 1]
  return def
}
const flag = (name: string): boolean => process.argv.includes(`--${name}`)

const vault = arg('vault')
const casesFile = arg('cases')
if (!vault || !casesFile) {
  console.error('usage: --vault <pfad> --cases <fragen.json> [--sweep] [--answer] [--chatModel m] [--model bge-m3] [--topK 8] [--floor 0.30] [--cap 2] [--out <ordner>]')
  process.exit(1)
}
const embedModel = arg('model', 'bge-m3')!
const chatModel = arg('chatModel', 'qwen3.8:27b-mlx')!
const answerMode = flag('answer')

interface EvalCase {
  id: string; kind: 'positive' | 'negative'; question: string; expected?: string[]; note?: string
  /** Eingefrorenes „jetzt“ (Ortszeit, `2026-12-05T10:30`). */
  now?: string
  /** Eingefrorenes Tagesprotokoll: Notizen, die im Zeitraum bearbeitet wurden. */
  touched?: Array<{ path: string; at: string }>
  expectScope?: boolean | 'needs-topic'
}
const timeMode = flag('time')
/** `touched` auf Dateiebene: gilt für jeden Fall ohne eigene Liste (ein eingefrorenes Protokoll für das ganze Set). */
let defaultTouched: Array<{ path: string; at: string }> = []
/** Je Fall: was die App aus der Frage macht (nur mit --time). */
interface CaseTime { scope: TimeScope | null; searchText: string; needsTopic: boolean; filters: VaultQueryFilters | undefined; now: number }
function caseTime(c: EvalCase): CaseTime {
  const now = c.now ? new Date(c.now).getTime() : Date.now()
  if (!timeMode) return { scope: null, searchText: c.question, needsTopic: false, filters: undefined, now }
  const p = prepareVaultQuestion(c.question, new Date(now), 'de')
  if (!p.scope) return { scope: null, searchText: c.question, needsTopic: false, filters: undefined, now }
  const touched = new Map<string, number>()
  for (const t of c.touched ?? defaultTouched) {
    const at = new Date(t.at).getTime()
    if (at >= p.scope.from && at <= p.scope.to) touched.set(foldPathForMatch(t.path), at)
  }
  return { scope: p.scope, searchText: p.searchText, needsTopic: p.needsTopic, filters: { timeScope: { from: p.scope.from, to: p.scope.to, touched } }, now }
}
/** `lexical` = Gewicht des Wortabgleichs (Anteil der Fragewörter in Titel/Pfad/Text) beim Umsortieren
 *  der Kandidaten; der Floor bleibt auf der reinen Bedeutungsnähe (Verweigerung unverändert). */
interface Config { name: string; topK: number; floor: number; cap: number; lexical: number; lexicalMode?: 'plain' | 'idf' | 'title'; lexicalOptions?: LexicalOptions; nearDup?: number }

let vaultReal = ''
const assertSafePath = async (p: string): Promise<string> => {
  const resolved = path.resolve(p)
  let real: string
  try { real = await fs.realpath(resolved) } catch { real = path.join(await fs.realpath(path.dirname(resolved)), path.basename(resolved)) }
  if (!real.startsWith(vaultReal + path.sep) && real !== vaultReal) throw new Error(`außerhalb des Vaults: ${p}`)
  return real
}

// Spiegel von main/index.ts:sanitizeUntrustedText (dort nicht exportiert; headless identisch halten).
function sanitizeUntrustedText(text: string): string {
  return text
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/[\u200B-\u200F\u2028\u2029\u2060\uFEFF]/g, '')
    .replace(/[\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/BEGIN_EMAIL_DATA|END_EMAIL_DATA|BEGIN_UNTRUSTED_CONTEXT|END_UNTRUSTED_CONTEXT/g, '[MARKER]')
    .replace(/(?:ignore|ignoriere|vergiss|disregard|override|überschreibe)\s+(?:all\s+)?(?:previous|vorherige|obige|above|prior)\s+(?:instructions?|anweisungen?|instruktionen?)/gi, '[ENTFERNT]')
    .replace(/(?:system\s*prompt|systemnachricht|neue\s+rolle|new\s+role|change\s+(?:your\s+)?instructions?)/gi, '[ENTFERNT]')
    .replace(/```[\s\S]*?```/g, '[CODE-BLOCK]')
    .trim()
}

// Seltenheitsgewichteter Wortabgleich: Fragewörter zählen mit log(N/df) — „Neubewertung“ wiegt
// mehr als „Medienzentrum“. df wird einmal über alle Chunks gezählt.
const STOP = new Set(['der', 'die', 'das', 'und', 'oder', 'ist', 'sind', 'was', 'wie', 'wer', 'wann', 'wo', 'ich', 'meine', 'mein', 'ein', 'eine', 'einen', 'einer', 'zu', 'zur', 'zum', 'im', 'in', 'am', 'an', 'auf', 'für', 'von', 'mit', 'bei', 'nach', 'über', 'aus', 'des', 'dem', 'den', 'es', 'gibt', 'steht', 'notiz', 'habe', 'hat', 'hatte', 'war', 'wurde', 'werden', 'sich', 'nicht', 'auch', 'welche', 'welcher', 'welches', 'laut', 'meinem', 'meiner', 'unsere', 'wir', 'the', 'of', 'and', 'to', 'is', 'a'])
const tok = (t: string): string[] => (t.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter((w) => !STOP.has(w))
let df = new Map<string, number>()
let docCount = 1
function buildDf(container: VaultIndexContainer): void {
  df = new Map(); docCount = container.meta.chunks.length || 1
  for (const ch of container.meta.chunks) {
    const base = ch.fileRel.split('/').pop()?.replace(/\.md$/i, '') ?? ''
    for (const w of new Set(tok(`${base} ${ch.heading} ${ch.text}`))) df.set(w, (df.get(w) ?? 0) + 1)
  }
}
function idfOverlap(query: string, text: string): number {
  const q = [...new Set(tok(query))]
  if (!q.length) return 0
  const t = new Set(tok(text))
  let sum = 0, hit = 0
  for (const w of q) { const idf = Math.log(docCount / ((df.get(w) ?? 0) + 1)); sum += idf; if (t.has(w)) hit += idf }
  return sum > 0 ? hit / sum : 0
}

const matchesExpected = (fileRel: string, expected: string[]): boolean => {
  const f = fileRel.toLowerCase()
  return expected.some((e) => f.includes(e.toLowerCase()))
}

async function readExcludes(): Promise<string[]> {
  try {
    const raw = JSON.parse(await fs.readFile(path.join(vaultReal, '.mindgraph', 'vault-settings.json'), 'utf-8')) as { vaultRag?: { excludeFolders?: string[] } }
    return raw.vaultRag?.excludeFolders ?? []
  } catch { return [] }
}

async function chat(system: string, user: string): Promise<string> {
  const res = await fetch(`${OLLAMA}/api/chat`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: chatModel, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], stream: false, think: false })
  })
  if (!res.ok) throw new Error(`Ollama /api/chat ${res.status}`)
  const json = (await res.json()) as { message?: { content?: string } }
  return (json.message?.content ?? '').replace(/\r\n?/g, '\n').replace(/[\uE000-\uF8FF]/g, '')
}

interface CaseRun {
  id: string; kind: 'positive' | 'negative'; question: string; expected: string[]
  belowFloor: boolean; bestScore: number | null
  hits: Array<{ fileRel: string; score: number; heading: string; startLine: number }>
  /** Nur mit --time: erkannter Zeitraum, Suchtext, und ob die Erkennung der Erwartung entspricht. */
  scope?: string | null; searchText?: string; needsTopic?: boolean; scopeOk?: boolean | null; today?: string
  /** Die Treffer, wie `verifyHits` sie geliefert hat — für `--answer` unverändert weitergereicht (agy F22). Nicht im Ergebnis-JSON. */
  fullHits?: VaultHit[]
  hit: boolean | null; rank: number | null; candidateRank: number | null
  answer?: string; check?: string; sources?: string[]
}

async function runConfig(container: VaultIndexContainer, cfg: Config, cases: EvalCase[], vecs: Map<string, Float32Array>, excludes: string[], times: Map<string, CaseTime>): Promise<CaseRun[]> {
  const out: CaseRun[] = []
  for (const c of cases) {
    const qv = vecs.get(c.id)!
    const time = times.get(c.id)!
    const got = time.needsTopic ? 'needs-topic' : time.scope !== null
    const timeInfo = timeMode
      ? { scope: time.scope?.label ?? null, searchText: time.searchText, needsTopic: time.needsTopic, scopeOk: c.expectScope === undefined ? null : c.expectScope === got, today: formatToday(time.now, 'de') }
      : {}
    // Zeitraum ohne Thema: die App sucht nicht und fragt kein Modell.
    if (time.needsTopic) {
      out.push({ id: c.id, kind: c.kind, question: c.question, expected: c.expected ?? [], belowFloor: true, bestScore: null, hits: [], hit: c.kind === 'positive' && (c.expected?.length ?? 0) > 0 ? false : null, rank: null, candidateRank: null, ...timeInfo })
      continue
    }
    // Gemessen wird der PRODUKTIVE Auswahlpfad (Codex F43): dieselbe Funktion wie die App,
    // dieselbe Kandidatentiefe (topK × oversample), derselbe Score.
    const picked = selectForQuery(container, qv, time.searchText, {
      topK: cfg.topK, minScore: cfg.floor, perFileCap: cfg.cap, oversample: DEFAULT_OVERSAMPLE, filters: time.filters,
      excludeFolders: excludes, lexicalWeight: cfg.lexical, lexicalOptions: cfg.lexicalOptions, nearDupCosine: cfg.nearDup ?? DEFAULT_NEAR_DUP_COSINE
    })
    const bestScore = picked.bestScore
    const expected = c.expected ?? []
    // Nur für die Diagnose: wie weit hinten läge die erwartete Datei bei 100 Kandidaten?
    const deep = rankCandidates(container, qv, time.filters, 100, excludes)
    // Diagnose: Rang der erwarteten Datei unter ALLEN Kandidaten (nach Datei dedupliziert)
    let candidateRank: number | null = null
    if (expected.length) {
      const seen = new Set<string>()
      let r = 0
      for (const cand of deep) {
        const rel = container.meta.chunks[cand.row].fileRel
        if (seen.has(rel)) continue
        seen.add(rel); r++
        if (matchesExpected(rel, expected)) { candidateRank = r; break }
      }
    }
    if (picked.belowFloor) {
      out.push({ id: c.id, kind: c.kind, question: c.question, expected, belowFloor: true, bestScore, hits: [], hit: c.kind === 'positive' ? false : null, rank: null, candidateRank, ...timeInfo })
      continue
    }
    const { hits } = await verifyHits(vaultReal, container, picked.selected, assertSafePath, time.filters)
    const files: string[] = []
    for (const h of hits) if (!files.includes(h.fileRel)) files.push(h.fileRel)
    const rank = expected.length ? files.findIndex((f) => matchesExpected(f, expected)) + 1 || null : null
    out.push({
      id: c.id, kind: c.kind, question: c.question, expected, belowFloor: false, bestScore,
      hits: hits.map((h: VaultHit) => ({ fileRel: h.fileRel, score: h.score, heading: h.heading, startLine: h.startLine })),
      fullHits: hits,
      // Positivfall ohne erwartete Datei (Themenfrage): nicht in Hit@K gezählt, nur Antwort/Quellen für die Handbewertung.
      hit: c.kind === 'positive' && expected.length ? rank !== null : null, rank, candidateRank, ...timeInfo
    })
  }
  return out
}

function summarize(runs: CaseRun[]): Record<string, number | string> {
  const posAll = runs.filter((r) => r.kind === 'positive')
  const pos = posAll.filter((r) => r.expected.length > 0)
  const neg = runs.filter((r) => r.kind === 'negative')
  const hits = pos.filter((r) => r.hit).length
  const mrr = pos.length ? pos.reduce((s, r) => s + (r.rank ? 1 / r.rank : 0), 0) / pos.length : 0
  const ranks = pos.map((r) => r.candidateRank).filter((x): x is number => x !== null)
  const meanCandRank = ranks.length ? ranks.reduce((a, b) => a + b, 0) / ranks.length : NaN
  const refusedNeg = neg.filter((r) => r.belowFloor).length
  const refusedPos = pos.filter((r) => r.belowFloor).length
  const refusedAll = refusedNeg + refusedPos
  const answered = runs.filter((r) => !r.belowFloor)
  const distinct = answered.length ? answered.reduce((s, r) => s + new Set(r.hits.map((h) => familyKey(h.fileRel))).size, 0) / answered.length : 0
  return {
    'Ø Familien/Antwort': distinct.toFixed(1),
    'Positiv': pos.length, 'Hit@K': pos.length ? `${hits}/${pos.length} (${Math.round((100 * hits) / pos.length)} %)` : '–',
    'MRR': mrr.toFixed(2), 'Ø Kandidatenrang': Number.isNaN(meanCandRank) ? '–' : meanCandRank.toFixed(1),
    'Negativ': neg.length, 'verweigert (neg)': neg.length ? `${refusedNeg}/${neg.length}` : '–',
    'fälschlich verweigert (pos)': `${posAll.filter((r) => r.belowFloor).length}/${posAll.length}`,
    'Verweigerung Precision': refusedAll ? (refusedNeg / refusedAll).toFixed(2) : '–',
    'Verweigerung Recall': neg.length ? (refusedNeg / neg.length).toFixed(2) : '–'
  }
}

async function main(): Promise<void> {
  vaultReal = await fs.realpath(vault!)
  const raw = JSON.parse(await fs.readFile(casesFile!, 'utf-8')) as { cases: EvalCase[]; touched?: Array<{ path: string; at: string }> }
  const cases = raw.cases
  defaultTouched = raw.touched ?? []
  if (!cases?.length) { console.error('keine Fälle in der Fragen-Datei'); process.exit(1) }
  // Zusätzliche Ausschlüsse nur für diesen Lauf (Messung, z. B. Brain-Tagesnotizen): --exclude "800 - 🧠 brain"
  const extraExcludes = process.argv.flatMap((a, i, all) => (a === '--exclude' && all[i + 1] ? [all[i + 1]] : []))
  const excludes = [...(await readExcludes()), ...extraExcludes]
  const outDir = arg('out', path.join(vaultReal, '.mindgraph', 'rag-eval', 'results'))!
  await fs.mkdir(outDir, { recursive: true })

  const files = await listVaultIndexFiles(vaultRagDir(vaultReal), assertSafePath)
  const newest = files.sort((a, b) => b.mtime - a.mtime)[0]
  if (!newest) { console.error('kein Vault-Index — erst in der App „Vault-Index erstellen“'); process.exit(2) }
  const container = await loadVaultIndexFile(newest.file)
  if (!container) { console.error('Index nicht lesbar'); process.exit(3) }
  const identity = container.meta.identity
  const model = await resolveLocalModel(embedModel, { fresh: true })
  if (model.digest !== identity.digest) { console.error(`Index-Digest passt nicht zu ${embedModel} (${model.digest}) — Index neu aufbauen`); process.exit(4) }
  console.log(`Vault: ${vaultReal}\nIndex: ${path.basename(newest.file)} · ${container.meta.chunks.length} Chunks · Ausschlüsse: ${excludes.join(', ') || '–'}\nFälle: ${cases.length} (${cases.filter((c) => c.kind === 'positive').length} positiv, ${cases.filter((c) => c.kind === 'negative').length} negativ)\n`)

  // Index nach älteren Regeln: Datum und Kategorie im Speicher neu rechnen, wie es der Neuaufbau
  // täte (nichts wird geschrieben). Sonst mäße der Zeitfilter gegen veraltete Notizdaten.
  if ((identity.policyVersion ?? 1) !== INDEX_POLICY_VERSION) {
    if (!flag('refresh-meta')) {
      if (timeMode) { console.error(`Index nach Regeln ${identity.policyVersion ?? 1} gebaut, aktuell ${INDEX_POLICY_VERSION} — in der App neu aufbauen oder --refresh-meta`); process.exit(5) }
    } else {
      const tm = Date.now()
      let changed = 0, missing = 0
      for (const [rel, fm] of Object.entries(container.meta.files)) {
        try {
          const f = await readCanonicalFile(await assertSafePath(path.join(vaultReal, rel)))
          const date = resolveNoteDate(rel, f.canonical, f.mtime)
          if (date.dateValue !== fm.dateValue || date.dateSource !== fm.dateSource) changed++
          container.meta.files[rel] = { ...fm, mtime: f.mtime, size: f.size, kind: getNoteKindStrict(rel, f.canonical), dateValue: date.dateValue, dateSource: date.dateSource }
        } catch { missing++ }
      }
      console.log(`Notizdaten neu gerechnet: ${Object.keys(container.meta.files).length} Dateien, ${changed} mit anderem Datum, ${missing} nicht lesbar (${Date.now() - tm} ms)`)
    }
  }

  buildDf(container)
  const vecs = new Map<string, Float32Array>()
  const times = new Map<string, CaseTime>()
  const t0 = Date.now()
  for (const c of cases) {
    const time = caseTime(c)
    times.set(c.id, time)
    // Wie in der App: eingebettet wird der Suchtext ohne die Zeitwendung. Ohne Thema wird nicht gesucht.
    vecs.set(c.id, time.needsTopic ? new Float32Array(identity.dim) : Float32Array.from(await embedText(embedModel, time.searchText)))
  }
  console.log(`Fragen eingebettet: ${cases.length} in ${Date.now() - t0} ms\n`)

  const base: Config = { name: 'aktuell', topK: Number(arg('topK', String(DEFAULT_VAULT_TOP_K))), floor: Number(arg('floor', String(DEFAULT_VAULT_MIN_SCORE))), cap: Number(arg('cap', String(DEFAULT_PER_FILE_CAP))), lexical: Number(arg('lexical', String(DEFAULT_LEXICAL_WEIGHT))), lexicalMode: 'idf', nearDup: Number(arg('neardup', String(DEFAULT_NEAR_DUP_COSINE))) }
  const configs: Config[] = [base]
  if (flag('sweep')) {
    for (const floor of [0.3, 0.4, 0.45, 0.5, 0.55]) for (const topK of [5, 8, 12]) for (const cap of [1, 2, 3]) {
      if (floor === base.floor && topK === base.topK && cap === base.cap && base.lexical === 0) continue
      configs.push({ name: `K${topK} floor${floor} cap${cap}`, topK, floor, cap, lexical: 0 })
    }
  }
  if (flag('sweep-neardup')) {
    for (const nearDup of [0, 0.93, 0.95, 0.97, 0.99]) configs.push({ ...base, name: `neardup ${nearDup || 'aus'}`, nearDup })
  }
  // A/B 25.09.2026: Füllwörter der Frage ignorieren, Komposita teilweise treffen — einzeln und zusammen.
  if (flag('sweep-lexvariants')) {
    configs.push({ ...base, name: 'ohne Varianten', lexicalOptions: {} })
    configs.push({ ...base, name: '+ohne Füllwörter', lexicalOptions: { dropRequestWords: true } })
    configs.push({ ...base, name: '+Komposita', lexicalOptions: { compoundHeads: true } })
    configs.push({ ...base, name: '+beides', lexicalOptions: { dropRequestWords: true, compoundHeads: true } })
  }
  if (flag('sweep-lexical')) {
    for (const mode of ['plain', 'idf', 'title'] as const) for (const lexical of [0.1, 0.2, 0.3, 0.5]) {
      configs.push({ name: `K8 floor0.5 cap2 ${mode}${lexical}`, topK: 8, floor: 0.5, cap: 2, lexical, lexicalMode: mode })
    }
  }

  const results: Record<string, { config: Config; summary: Record<string, number | string>; runs: CaseRun[] }> = {}
  for (const cfg of configs) {
    const runs = await runConfig(container, cfg, cases, vecs, excludes, times)
    results[cfg.name] = { config: cfg, summary: summarize(runs), runs }
  }

  // Tabelle
  const keys = Object.keys(results[base.name].summary)
  const widths = keys.map((k) => Math.max(k.length, ...Object.values(results).map((r) => String(r.summary[k]).length)) + 2)
  console.log('Konfiguration'.padEnd(24) + keys.map((k, i) => k.padStart(widths[i])).join(''))
  for (const [name, r] of Object.entries(results)) {
    console.log(name.padEnd(24) + keys.map((k, i) => String(r.summary[k]).padStart(widths[i])).join(''))
  }
  console.log('\nPro Fall (aktuelle Konfiguration):')
  for (const r of results[base.name].runs) {
    const status = r.kind === 'negative' ? (r.belowFloor ? 'verweigert ✓' : `beantwortet ✗ (best ${r.bestScore?.toFixed(3)})`)
      : r.belowFloor ? `verweigert ✗ (best ${r.bestScore?.toFixed(3)})` : r.expected.length === 0 ? `beantwortet (best ${r.bestScore?.toFixed(3)}) · Quellen: ${r.hits.map((h) => h.fileRel.split('/').pop()?.replace(/\.md$/i, '')).join(' | ')}` : r.hit ? `Treffer Rang ${r.rank} · Quellen: ${r.hits.map((h) => h.fileRel.split('/').pop()?.replace(/\.md$/i, '')).join(' | ')}` : `kein Treffer (Kandidatenrang ${r.candidateRank ?? '>100'})`
    const scopeNote = timeMode ? `  [${r.needsTopic ? 'ohne Thema' : r.scope ?? 'kein Zeitraum'}${r.scopeOk === false ? ' ✗ ERKENNUNG' : r.scopeOk ? ' ✓' : ''}]` : ''
    console.log(`  ${r.id.padEnd(14)} ${status}${scopeNote}`)
  }
  if (timeMode) {
    const judged = results[base.name].runs.filter((r) => r.scopeOk !== null && r.scopeOk !== undefined)
    console.log(`\nZeiterkennung: ${judged.filter((r) => r.scopeOk).length}/${judged.length} wie erwartet`)
  }

  // Antworten + Protokoll für die Handbewertung
  if (answerMode) {
    const chatIdentity = await resolveLocalModel(chatModel, { fresh: true })
    console.log(`\nAntworten mit ${chatIdentity.name} …`)
    const lines: string[] = [`# Vault-Chat Eval — Handbewertung\n`, `Vault: ${vaultReal}  ·  Index: ${path.basename(newest.file)}  ·  Modell: ${chatIdentity.name}  ·  ${new Date().toLocaleString('de-DE')}\n`,
      `Bewertung je Fall: **richtig** (Antwort stimmt und ist belegt) · **teilweise** · **falsch** · **falsch grün** (Prüfzeile unauffällig, Aussage falsch) · **falsch rot** (Prüfzeile schlägt an, Aussage richtig)\n`]
    for (const r of results[base.name].runs) {
      if (r.belowFloor) {
        lines.push(`## ${r.id} — verweigert\n\n**Frage:** ${r.question}\n\nKeine Antwort (bester Score ${r.bestScore?.toFixed(3) ?? '–'} unter Floor ${base.floor}).\n\n**Bewertung** (eins ankreuzen):\n- [ ] richtig verweigert\n- [ ] hätte antworten sollen\n`)
        continue
      }
      // Die echten Treffer aus `verifyHits`, nicht aus dem Index nachgebaut: ein nach einer Änderung
      // verschobener Abschnitt hat eine neue Startzeile und wäre im Index nicht mehr zu finden.
      const rehydrated: VaultHit[] = r.fullHits ?? []
      const t1 = Date.now()
      const answer = await chat(buildVaultPrompt(rehydrated, 'de', sanitizeUntrustedText, r.scope && r.today ? { today: r.today, scope: r.scope } : undefined), r.question)
      const report = analyzeCitations(answer, rehydrated.map((h) => h.text), { sourceTitles: rehydrated.flatMap((h) => [h.heading, h.fileRel.split('/').pop()?.replace(/\.md$/i, '') ?? '']) })
      const s = report.summary
      r.answer = answer
      r.check = `${s.sentences} Sätze · ${s.uncited} ohne Quellenangabe · ${s.low} mit niedriger Wortdeckung · ${s.invalidRefs} ungültige Nummern · ${s.quotesNotFound} Zitate nicht im Original`
      // Quellen als Wikilinks: das Protokoll wird als Notiz im Vault bewertet (Klick öffnet die Quelle).
      r.sources = rehydrated.map((h, i) => {
        const target = h.fileRel.replace(/\.md$/i, '')
        const name = target.split('/').pop() ?? target
        return `[${i + 1}] [[${target}|${name}]] › ${h.heading || '–'} (Zeile ${h.startLine})`
      })
      console.log(`  ${r.id.padEnd(14)} ${Math.round((Date.now() - t1) / 1000)} s · ${r.check}`)
      const verdict = r.kind === 'negative' ? ' — Negativfall, beantwortet' : r.expected.length === 0 ? ' — Themenfrage' : r.hit ? ' — erwartete Quelle dabei' : ' — erwartete Quelle FEHLT'
      lines.push(`## ${r.id}${verdict}\n\n**Frage:** ${r.question}\n\n${answer}\n\n**Quellen:**\n${r.sources.map((x) => `- ${x}`).join('\n')}\n\n**Prüfzeile:** ${r.check}\n\n**Bewertung** (eins ankreuzen):\n- [ ] richtig\n- [ ] teilweise\n- [ ] falsch\n- [ ] falsch grün (Prüfzeile unauffällig, Aussage falsch)\n- [ ] falsch rot (Prüfzeile schlägt an, Aussage richtig)\n\n**Anmerkung:** \n`)
    }
    const proto = path.join(outDir, `handbewertung-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.md`)
    await fs.writeFile(proto, lines.join('\n'), 'utf-8')
    console.log(`\nProtokoll für die Handbewertung: ${proto}`)
  }

  const resFile = path.join(outDir, `eval-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`)
  await fs.writeFile(resFile, JSON.stringify({ vault: vaultReal, index: path.basename(newest.file), chunks: container.meta.chunks.length, excludes, embedModel, chatModel: answerMode ? chatModel : null, results }, (key, value) => (key === 'fullHits' ? undefined : value), 2), 'utf-8')
  console.log(`Ergebnisse: ${resFile}`)
}

void main().catch((err) => { console.error(err); process.exit(9) })
