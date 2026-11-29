// Workflow Canvas — Laufprotokoll (dauerhafter Nachweis je Lauf).
//
// Plan und Entscheidungen: docs/codex-collab/workflow-laufprotokoll-und-freigabe.md (Teil A).
// Reine Logik, prozessübergreifend, getestet. Geschrieben wird das Protokoll nur im Main
// (main/workflows/runLog.ts).
//
// Grundsatz: Das Protokoll enthält KEINE Arbeitsinhalte — keinen Mailtext, keinen Entwurf, keine
// Notiz. Je Wert stehen nur Länge und Prüfsumme; Quellen und Ergebnis als Verweis. Es behauptet
// nichts über Dinge außerhalb der App und sagt, was es nicht erfasst.

import type { Workflow, WorkflowApprovalKind, WorkflowRun, WorkflowRunStatus, WorkflowRunTrigger, WorkflowStepStatus } from './model'

export const RUN_RECORD_SCHEMA_VERSION = 2
/** Aufbewahrung (Entscheidung des Nutzers, 29.11.2026): 12 Monate, höchstens 2 000 Läufe je Vault. */
export const RUN_RECORD_MAX_AGE_DAYS = 365
export const RUN_RECORD_MAX_COUNT = 2_000
/** Ordner im Vault, relativ. Geräte-lokal, vom Sync ausgenommen (sync/fileTracker.ts). */
export const RUN_RECORD_DIR = '.mindgraph/workflow-runs'

/**
 * Länge und Prüfsumme eines Werts — der Wert selbst steht nie im Protokoll. Die Prüfsumme ist mit
 * einem Schlüssel DIESES Geräts gebildet (HMAC-SHA-256): eine offene Prüfsumme kurzer Werte („ja“,
 * „Kündigung“) ließe sich durch Ausprobieren zurückrechnen (Prüfung F02). Folge: Sie belegt nur auf
 * diesem Gerät, ob zwei Läufe denselben Wert hatten. Die genaue Länge steht erst ab
 * `RUN_RECORD_EXACT_CHARS` Zeichen da — darunter verriete schon die Länge eine Kategorie.
 */
export interface ValueDigest {
  /** Genaue Länge; fehlt bei kurzen Werten (dann `short: true`). */
  chars?: number
  short?: true
  hmac: string
}
export const RUN_RECORD_EXACT_CHARS = 100

export interface RunRecordStep {
  nodeId: string
  actionId: string
  label: string
  status: WorkflowStepStatus
  /** Dauer in Millisekunden; fehlt, wenn Beginn oder Ende nicht vorliegen (nicht: 0). */
  durationMs?: number
  /** Modell, das in diesem Schritt wirklich aufgerufen wurde und geantwortet hat. */
  model?: string
  /** Modell, das versucht, aber gesperrt oder ohne Antwort war. */
  modelTried?: string
  /** Aufruf nach außen (Webhook): Ziel, Origin, Statuscode — nie Adresse mit Pfad, nie Inhalt. */
  external?: WebhookCallRecord
  error?: string
  inputs: Record<string, ValueDigest>
  outputs: Record<string, ValueDigest>
}

export interface RunRecord {
  schemaVersion: number
  runId: string
  workflowId: string
  workflowName: string
  /** Prüfsumme der Ablauf-Definition zum Zeitpunkt des Laufs (Bausteine, Einstellungen, Verbindungen). */
  definitionHash: string
  trigger: WorkflowRunTrigger
  status: WorkflowRunStatus
  startedAt: string
  finishedAt?: string
  durationMs?: number
  error?: string
  steps: RunRecordStep[]
  /** Woraus der Lauf gearbeitet hat — nur Verweise. */
  sources: { emailId?: string; projectFolders: string[]; notes: string[] }
  /**
   * Notizen, die der Lauf geschrieben oder ergänzt hat, mit OFFENER Prüfsumme des Stands nach dem
   * Lauf (ihr Inhalt liegt ohnehin im Vault; so lässt sich später belegen, ob sie seither geändert
   * wurde). `sha256` fehlt, wenn die Notiz nicht lesbar war — nie geraten.
   */
  written: Array<{ noteRel: string; sha256?: string }>
  /**
   * Freigabe mitten im Ablauf: `pending`, solange der Lauf wartet; danach die Entscheidung. Der
   * vorgelegte und der freigegebene Text stehen NICHT hier (nur im lokalen Zwischenstand, bis zur
   * Entscheidung).
   */
  approval?: { nodeId: string; label: string; decision: 'pending' | WorkflowApprovalKind; decidedAt?: string; expiresAt?: string }
  /** Alle entschiedenen Freigaben dieses Laufs in Reihenfolge (mehrere Freigabe-Bausteine). */
  approvals?: Array<{ nodeId: string; label: string; decision: WorkflowApprovalKind; decidedAt: string }>
  /** Übergabe an den Menschen am Ende. */
  result?: { kind: 'compose' | 'task' | 'note'; noteRel?: string; noteSha256?: string; taskRel?: string }
  /** Was dieses Protokoll ausdrücklich NICHT erfasst. */
  notRecorded: string[]
}

/** Kurzform für die Verlaufsliste. */
export interface RunRecordSummary {
  runId: string
  workflowId: string
  workflowName: string
  trigger: WorkflowRunTrigger
  status: WorkflowRunStatus
  startedAt: string
  durationMs?: number
  stepCount: number
  failedStep?: string
  models: string[]
  resultKind?: 'compose' | 'task' | 'note'
  noteRel?: string
  writtenCount: number
  approval?: 'pending' | WorkflowApprovalKind
}

export const RUN_RECORD_NOT_RECORDED: readonly string[] = [
  'Arbeitsinhalte (Texte von Mails, Notizen und Entwürfen) — nur Länge und eine Prüfsumme, die nur auf diesem Gerät vergleichbar ist',
  'Fehlermeldungen nur gekürzt und ohne Ordnerpfade; sie können Wortlaut aus Meldungen anderer Dienste enthalten',
  'ob ein Entwurf gesendet oder eine Prüfnotiz später geändert wurde',
  'was außerhalb von MindGraph mit dem Ergebnis geschah'
]

/** Stabile Textform: Schlüssel sortiert, damit dieselbe Definition immer dieselbe Prüfsumme ergibt. */
export function canonicalize(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`
  const obj = value as Record<string, unknown>
  return `{${Object.keys(obj).sort().filter(k => obj[k] !== undefined).map(k => `${JSON.stringify(k)}:${canonicalize(obj[k])}`).join(',')}}`
}

/**
 * Was eine Ablauf-Definition ausmacht: Bausteine mit Einstellungen und die Verbindungen. Lage auf
 * der Leinwand, Name und Zeitstempel zählen nicht — Verschieben eines Bausteins ändert den Ablauf nicht.
 */
export function definitionMaterial(workflow: Pick<Workflow, 'nodes' | 'edges'>): string {
  const nodes = [...workflow.nodes].map(n => ({ id: n.id, actionId: n.actionId, config: n.config ?? {} })).sort((a, b) => a.id.localeCompare(b.id))
  const edges = [...workflow.edges].map(e => ({ from: e.fromNodeId, fromPort: e.fromPortId, to: e.toNodeId, toPort: e.toPortId }))
    .sort((a, b) => canonicalize(a).localeCompare(canonicalize(b)))
  return canonicalize({ nodes, edges })
}

/** Text, über den die Prüfsumme eines Werts gebildet wird. */
export function valueText(value: unknown): string {
  if (typeof value === 'string') return value
  if (value === undefined) return ''
  return canonicalize(value)
}

function digestAll(values: Record<string, unknown> | undefined, hmac: (text: string) => string): Record<string, ValueDigest> {
  const out: Record<string, ValueDigest> = {}
  for (const [port, value] of Object.entries(values ?? {})) {
    const text = valueText(value)
    out[port] = text.length >= RUN_RECORD_EXACT_CHARS ? { chars: text.length, hmac: hmac(text) } : { short: true, hmac: hmac(text) }
  }
  return out
}

const ERROR_MAX = 300

/**
 * Fehlertext fürs Protokoll: Ordnerpfade (mit Benutzernamen) werden auf den Dateinamen gekürzt,
 * Zeilenumbrüche entfernt, Länge begrenzt (Prüfung F02). Wortlaut fremder Dienste kann bleiben —
 * das steht in `notRecorded`.
 */
export function sanitizeRecordError(text: string): string {
  const base = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? ''
  const flat = String(text ?? '')
    // 1. Pfade in Anführungszeichen (so meldet Node ENOENT/EACCES): ganz bis zum schließenden
    //    Zeichen, auch mit Leerzeichen im Benutzernamen oder in Ordnern wie „100 - ✅ Projekte“ (F07).
    .replace(/(['"`„“‚‘])((?:[A-Za-z]:)?[\\/][^'"`„“”‚‘’\n]*?[\\/][^'"`„“”‚‘’\n]*?)(['"`“”‘’])/g, (_m, open: string, p: string, close: string) => `${open}…/${base(p)}${close}`)
    // 2. Pfade ohne Anführungszeichen und ohne Leerzeichen.
    .replace(/(?:[A-Za-z]:)?(?:[\\/][^\\/\s'"`„“”()<>]+){2,}/g, m => `…/${base(m)}`)
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return flat.length > ERROR_MAX ? `${flat.slice(0, ERROR_MAX)}…` : flat
}

function durationBetween(from?: string, to?: string): number | undefined {
  if (!from || !to) return undefined
  const ms = Date.parse(to) - Date.parse(from)
  return Number.isFinite(ms) && ms >= 0 ? ms : undefined
}

/** Was der Runner je Schritt zusätzlich meldet (Eingänge und Modell stehen nicht im WorkflowRun). */
export interface StepObservation {
  nodeId: string
  inputs?: Record<string, unknown>
  model?: string
  modelTried?: string
  external?: WebhookCallRecord
}

/** Bausteine, deren Port `note` eine GESCHRIEBENE Notiz meint (nicht gelesen). */
const NOTE_WRITERS = new Set(['notes.create', 'notes.append', 'tasks.writeToNote'])

/** Welche Notizen ein Lauf geschrieben hat — für das Nachlesen ihres Stands nach dem Lauf. */
export function writtenNoteRels(run: WorkflowRun): string[] {
  const rels = new Set<string>()
  for (const step of run.steps) {
    const note = step.outputs?.note
    if (step.status === 'success' && NOTE_WRITERS.has(step.actionId) && typeof note === 'string' && note.trim()) rels.add(note.trim())
  }
  const h = (run.handoff?.payload as { noteRel?: unknown } | undefined)?.noteRel
  if (typeof h === 'string' && h.trim()) rels.add(h.trim())
  return [...rels].sort()
}

/**
 * Baut das Protokoll eines Laufs. Die Prüffunktionen kommen herein (im Main: Node-crypto), damit
 * diese Datei in beiden Prozessen läuft: `hmac` (Geräteschlüssel) für Zwischenwerte, `sha256` offen
 * für die Definition und geschriebene Notizen. Aus den Ausgängen werden nur Verweise gelesen.
 * `noteContents`: Stand der geschriebenen Notizen nach dem Lauf (fehlt ein Eintrag: nicht lesbar).
 */
export function buildRunRecord(input: {
  workflow: Pick<Workflow, 'id' | 'name' | 'nodes' | 'edges'>
  run: WorkflowRun
  observations: StepObservation[]
  seedEmailId?: string
  noteContents?: Record<string, string>
  sha256: (text: string) => string
  hmac: (text: string) => string
  /** Prüfsumme der Definition, wenn sie feststeht (Ablehnen/Verfall: der Stand beim Anhalten). */
  definitionHash?: string
}): RunRecord {
  const { workflow, run, sha256, hmac } = input
  const contents = input.noteContents ?? {}
  const obs = new Map(input.observations.map(o => [o.nodeId, o]))
  const projectFolders = new Set<string>()
  const notes = new Set<string>()
  const steps: RunRecordStep[] = run.steps.map(step => {
    const o = obs.get(step.nodeId)
    for (const [port, value] of Object.entries(step.outputs ?? {})) {
      const folderRel = (value as { folderRel?: unknown } | null)?.folderRel
      if (value && typeof value === 'object' && typeof folderRel === 'string' && folderRel) projectFolders.add(folderRel)
      // Gelesene Notizen (Suche): Port `notes` als Liste von Pfaden.
      if (port === 'notes' && Array.isArray(value)) for (const v of value) if (typeof v === 'string' && v.trim()) notes.add(v.trim())
    }
    const durationMs = durationBetween(step.startedAt, step.finishedAt)
    return {
      nodeId: step.nodeId,
      actionId: step.actionId,
      label: step.label,
      status: step.status,
      ...(durationMs !== undefined ? { durationMs } : {}),
      ...(o?.model ? { model: o.model } : {}),
      ...(o?.modelTried && !o.model ? { modelTried: o.modelTried } : {}),
      ...(o?.external ? { external: { targetId: o.external.targetId, target: o.external.target, origin: o.external.origin, status: o.external.status } } : {}),
      ...(step.error ? { error: sanitizeRecordError(step.error) } : {}),
      inputs: digestAll(o?.inputs, hmac),
      outputs: digestAll(step.outputs, hmac)
    }
  })
  const written = writtenNoteRels(run).map(noteRel => ({ noteRel, ...(typeof contents[noteRel] === 'string' ? { sha256: sha256(contents[noteRel]) } : {}) }))

  let result: RunRecord['result']
  if (run.handoff) {
    const p = run.handoff.payload as { noteRel?: unknown; taskRel?: unknown }
    const noteRel = typeof p.noteRel === 'string' && p.noteRel ? p.noteRel : undefined
    const taskRel = typeof p.taskRel === 'string' && p.taskRel ? p.taskRel : undefined
    result = {
      kind: run.handoff.kind,
      ...(noteRel ? { noteRel } : {}),
      ...(noteRel && typeof contents[noteRel] === 'string' ? { noteSha256: sha256(contents[noteRel]) } : {}),
      ...(taskRel ? { taskRel } : {})
    }
  }

  const durationMs = durationBetween(run.startedAt, run.finishedAt)
  return {
    schemaVersion: RUN_RECORD_SCHEMA_VERSION,
    runId: run.id,
    workflowId: workflow.id,
    workflowName: workflow.name,
    definitionHash: input.definitionHash ?? sha256(definitionMaterial(workflow)),
    trigger: run.trigger,
    status: run.status,
    startedAt: run.startedAt,
    ...(run.finishedAt ? { finishedAt: run.finishedAt } : {}),
    ...(durationMs !== undefined ? { durationMs } : {}),
    ...(run.error ? { error: sanitizeRecordError(run.error) } : {}),
    steps,
    sources: {
      ...(input.seedEmailId ? { emailId: input.seedEmailId } : {}),
      projectFolders: [...projectFolders].sort(),
      notes: [...notes].sort()
    },
    written,
    ...(run.waiting
      ? { approval: { nodeId: run.waiting.nodeId, label: run.waiting.label, decision: 'pending' as const, ...(run.waiting.expiresAt ? { expiresAt: run.waiting.expiresAt } : {}) } }
      : run.approval ? { approval: { nodeId: run.approval.nodeId, label: run.approval.label, decision: run.approval.decision, decidedAt: run.approval.decidedAt } } : {}),
    ...(run.approvals?.length ? { approvals: run.approvals.map(a => ({ nodeId: a.nodeId, label: a.label, decision: a.decision, decidedAt: a.decidedAt })) } : {}),
    ...(result ? { result } : {}),
    notRecorded: [...RUN_RECORD_NOT_RECORDED]
  }
}

export function summarizeRunRecord(record: RunRecord): RunRecordSummary {
  const failed = record.steps.find(s => s.status === 'failed')
  return {
    runId: record.runId,
    workflowId: record.workflowId,
    workflowName: record.workflowName,
    trigger: record.trigger,
    status: record.status,
    startedAt: record.startedAt,
    ...(record.durationMs !== undefined ? { durationMs: record.durationMs } : {}),
    stepCount: record.steps.length,
    ...(failed ? { failedStep: failed.label } : {}),
    models: [...new Set(record.steps.map(s => s.model).filter((m): m is string => !!m))],
    ...(record.result ? { resultKind: record.result.kind } : {}),
    ...(record.result?.noteRel ? { noteRel: record.result.noteRel } : record.written?.[0] ? { noteRel: record.written[0].noteRel } : {}),
    writtenCount: record.written?.length ?? 0,
    ...(record.approval ? { approval: record.approval.decision } : {})
  }
}

/** Nur diese Kennungen werden als Dateiname angenommen — der Renderer nennt eine Lauf-Kennung. */
export function isValidRunId(runId: unknown): runId is string {
  return typeof runId === 'string' && /^run-[A-Za-z0-9-]{3,80}$/.test(runId)
}

/** Monatsordner `JJJJ-MM` eines Laufs (aus dem Beginn, in UTC — nur für die Ablage, nie angezeigt). */
export function runRecordMonth(startedAt: string): string {
  const d = new Date(startedAt)
  const t = Number.isFinite(d.getTime()) ? d : new Date(0)
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`
}

/** Dateiname eines Protokolls: `<laufId>.json` mit gültiger Kennung — sonst kein Protokoll. */
export function runIdFromFileName(name: string): string | null {
  if (!name.endsWith('.json')) return null
  const id = name.slice(0, -5)
  return isValidRunId(id) ? id : null
}

/**
 * Beginn eines Laufs aus seiner Kennung (`run-<Millisekunden>-…`), ohne die Datei zu öffnen
 * (Prüfung F03). Ohne Zeitanteil: Monatsbeginn des Ordners — nie „jetzt“.
 */
export function startedAtFromRunId(runId: string, month: string): string {
  const m = /^run-(\d{12,14})-/.exec(runId)
  const t = m ? Number(m[1]) : NaN
  if (Number.isFinite(t)) return new Date(t).toISOString()
  return `${month}-01T00:00:00.000Z`
}

/**
 * Welche Protokolldateien die Aufbewahrung entfernt: alles älter als die Frist, und von den
 * übrigen die ältesten über der Höchstzahl. `entries` braucht nur Datei und Beginn.
 */
export function runRecordsToPrune(
  entries: Array<{ file: string; startedAt: string }>,
  now: number,
  limits: { maxAgeDays?: number; maxCount?: number } = {}
): string[] {
  const maxAge = (limits.maxAgeDays ?? RUN_RECORD_MAX_AGE_DAYS) * 86_400_000
  const maxCount = limits.maxCount ?? RUN_RECORD_MAX_COUNT
  const remove: string[] = []
  const keep: Array<{ file: string; t: number }> = []
  for (const e of entries) {
    const t = Date.parse(e.startedAt)
    if (!Number.isFinite(t) || now - t > maxAge) remove.push(e.file)
    else keep.push({ file: e.file, t })
  }
  keep.sort((a, b) => b.t - a.t)
  for (const e of keep.slice(maxCount)) remove.push(e.file)
  return remove
}

/**
 * Aufruf nach außen (Webhook) im Protokoll: feste Kennung, Anzeigename, Origin und Statuscode
 * (0 = keine Antwort / Abbruch). Nie Adresse mit Pfad, nie Inhalt.
 */
export interface WebhookCallRecord { targetId: string; target: string; origin: string; status: number } 

