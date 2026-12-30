/**
 * Regelwerk-Ordner des Notiz-Agenten — Dateisystem-Teil (Logik: shared/agentRules.ts).
 *
 * Liest den vom Nutzer gewählten Ordner EINMAL beim Laufstart. Der Lauf arbeitet danach
 * nur mit diesem Schnappschuss; die Zitatprüfung liest nie erneut von der Platte.
 * Grenzen: Tiefe 4, höchstens 300 Dateien, 64 KB je Datei, keine Symlinks.
 */
import { promises as fs } from 'fs'
import * as path from 'path'
import { createHash } from 'crypto'
import { resolveInsideBase } from '../safePath'
import { readVaultSettings, updateVaultSettings } from '../vaultSettingsFile'
import { IGNORED_DIRECTORY_NAMES } from '../../shared/ignoredDirectories'
import {
  parseRuleNote, buildRulesSnapshot, formatRuleList, normalizeRulesFolder, isForbiddenRulesFolder,
  EMPTY_AGENT_RULES_STATUS,
  type AgentRuleEntry, type AgentRulesFolderStatus, type ParsedRuleNote, type ScannedRule, type RuleCheckReport, type AgentRulesRunStatus
} from '../../shared/agentRules'

const MAX_DEPTH = 4
const MAX_FILES = 300
const MAX_FILE_BYTES = 64 * 1024

/** Regelwerk eines Laufs. Fehlt am Lauf ganz, wenn kein Ordner gewählt ist. */
export interface AgentRulesRunState {
  folder: string
  entries: AgentRuleEntry[]
  nextId: number
  cut: number
  /** Bis wohin eine Regel in Stücken gelesen ist (Zeichen), je Kennung. */
  readUpTo: Map<string, number>
  /** Leseaufrufe von Regeln — ihr Wortlaut wird nicht verdichtet, sonst trüge kein Zitat mehr. */
  protectedCallIds: Set<string>
  /** Letzter Aufruf von report_rule_check. */
  report?: RuleCheckReport
  /** Der Lauf wurde schon einmal an den Abgleich erinnert. */
  nudged?: boolean
  /** Die Rückfrage „keine Abweichung — stimmt das?“ kam schon (höchstens einmal je Lauf). */
  askedNoDeviation?: boolean
}

export interface RulesScan {
  state: 'ok' | 'folder-missing' | 'no-rules'
  scanned: Array<ScannedRule & ParsedRuleNote>
  skipped: number
  /** Übergangene Archiv-Ordner. */
  archived?: number
}

/**
 * Regelordner auflösen: jedes Segment muss ein echter Ordner sein — kein Symlink, auch nicht
 * mittendrin (F21: `Ressourcen -> .mindgraph` hätte App-Interna zum Regelwerk gemacht).
 */
async function resolveRulesRoot(vaultPath: string, folder: string): Promise<string | null> {
  if (isForbiddenRulesFolder(folder)) return null
  let root: string
  try { root = resolveInsideBase(vaultPath, folder) } catch { return null }
  let current = path.resolve(vaultPath)
  for (const part of folder.split('/')) {
    current = path.join(current, part)
    const st = await fs.lstat(current).catch(() => null)
    if (!st || st.isSymbolicLink() || !st.isDirectory()) return null
  }
  return root
}

const isArchiveName = (name: string) => /archiv/i.test(name)

/** Gewählter Regelordner aus `vault-settings.json`. Leer: aus. Unlesbare Datei: aus. */
export async function readRulesFolder(vaultPath: string): Promise<string> {
  try {
    const data = await readVaultSettings(vaultPath)
    const raw = (data?.agentRules as { folder?: unknown } | undefined)?.folder
    const folder = normalizeRulesFolder(raw)
    return isForbiddenRulesFolder(folder) ? '' : folder
  } catch {
    return ''
  }
}

/** Ordner setzen oder (leer) entfernen. Lässt alle anderen Einstellungen stehen. */
export async function writeRulesFolder(vaultPath: string, value: unknown): Promise<string> {
  const folder = normalizeRulesFolder(value)
  if (folder && isForbiddenRulesFolder(folder)) throw new Error('Dieser Ordner kann kein Regelwerk sein')
  if (folder && !(await resolveRulesRoot(vaultPath, folder))) throw new Error('Der Ordner wurde im Vault nicht gefunden')
  await updateVaultSettings(vaultPath, (current) => {
    const next = { ...current }
    if (folder) next.agentRules = { folder }
    else delete next.agentRules
    return next
  })
  return folder
}

export async function scanRulesFolder(vaultPath: string, folder: string): Promise<RulesScan> {
  const root = await resolveRulesRoot(vaultPath, folder)
  if (!root) return { state: 'folder-missing', scanned: [], skipped: 0 }
  const scanned: RulesScan['scanned'] = []
  let skipped = 0
  let seen = 0
  let archived = 0
  const walk = async (abs: string, rel: string, depth: number): Promise<void> => {
    let entries: import('fs').Dirent[]
    try { entries = await fs.readdir(abs, { withFileTypes: true }) } catch { return }
    entries.sort((a, b) => a.name.localeCompare(b.name, 'de'))
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue
      const childRel = `${rel}/${entry.name}`
      const childAbs = path.join(abs, entry.name)
      if (entry.isDirectory()) {
        if (IGNORED_DIRECTORY_NAMES.has(entry.name)) continue
        // Archiv-Ordner unterhalb des Regelwerks: nicht lesen und nicht gegen die Dateigrenze zählen —
        // ein volles Archiv verdrängte sonst die gültigen Regeln dahinter (F21).
        if (isArchiveName(entry.name)) { archived++; continue }
        if (depth >= MAX_DEPTH) { skipped++; continue }
        await walk(childAbs, childRel, depth + 1)
        continue
      }
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.md')) continue
      if (seen >= MAX_FILES) { skipped++; continue }
      seen++
      try {
        const fh = await fs.open(childAbs, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0))
        try {
          const st = await fh.stat()
          if (!st.isFile() || st.size > MAX_FILE_BYTES) { skipped++; continue }
          const content = (await fh.readFile()).toString('utf-8')
          const hash = createHash('sha256').update(content).digest('hex')
          scanned.push({ path: childRel.normalize('NFC'), content, hash, ...parseRuleNote(childRel, content, folder) })
        } finally {
          await fh.close()
        }
      } catch {
        skipped++
      }
    }
  }
  await walk(root, folder, 1)
  return { state: scanned.some(s => s.valid) ? 'ok' : 'no-rules', scanned, skipped, archived }
}

/** Status für Auftragskarte und Vault-Einstellungen. */
export async function rulesFolderStatus(vaultPath: string): Promise<AgentRulesFolderStatus> {
  const folder = await readRulesFolder(vaultPath)
  if (!folder) return EMPTY_AGENT_RULES_STATUS
  const scan = await scanRulesFolder(vaultPath, folder)
  if (scan.state === 'folder-missing') return { ...EMPTY_AGENT_RULES_STATUS, folder, state: 'folder-missing' }
  const snapshot = buildRulesSnapshot(scan.scanned)
  const omitted = formatRuleList(snapshot.entries).omitted
  return {
    folder,
    state: scan.state,
    ruleCount: snapshot.entries.length - omitted,
    cut: snapshot.cut + omitted,
    inactive: scan.scanned.filter(s => !s.valid).length + (scan.archived ?? 0),
    skipped: scan.skipped
  }
}

export interface LoadedRules {
  rules?: AgentRulesRunState
  /** Ordner gewählt, aber nicht nutzbar — der Lauf läuft wie ohne Regelwerk, die Karte sagt es. */
  notice?: AgentRulesRunStatus
}

/**
 * Regelwerk für einen Lauf laden. Ohne gewählten Ordner: `{}` — der Lauf ist dann in nichts
 * anders als vor dieser Funktion. `prev`: Stand des Vorgängers bei einer Fortsetzung.
 */
export async function loadRunRules(vaultPath: string, prev?: AgentRulesRunState): Promise<LoadedRules> {
  const folder = await readRulesFolder(vaultPath)
  if (!folder) return {}
  const scan = await scanRulesFolder(vaultPath, folder)
  if (scan.state !== 'ok') return { notice: { kind: scan.state, folder } }
  const same = prev && prev.folder === folder ? prev : undefined
  const snapshot = buildRulesSnapshot(scan.scanned, same)
  // Was nicht in die Liste passt, kennt das Modell nicht — es gehört nicht in den Lauf.
  const omitted = formatRuleList(snapshot.entries).omitted
  const entries = omitted > 0 ? snapshot.entries.slice(0, snapshot.entries.length - omitted) : snapshot.entries
  const readUpTo = new Map<string, number>()
  for (const e of entries) {
    const before = same?.readUpTo.get(e.id)
    if (before !== undefined && e.read !== 'none') readUpTo.set(e.id, before)
  }
  return {
    // Leseaufrufe des Vorgängers stehen im übernommenen Verlauf — ihr Wortlaut bleibt geschützt (F19).
    rules: { folder, entries, nextId: snapshot.nextId, cut: snapshot.cut + omitted, readUpTo, protectedCallIds: new Set(same?.protectedCallIds ?? []) }
  }
}

const pathKey = (p: string) => p.replace(/\\/g, '/').replace(/^\/+/, '').normalize('NFC').toLowerCase()

export function findRuleByPath(rules: AgentRulesRunState | undefined, relPath: string): AgentRuleEntry | undefined {
  if (!rules) return undefined
  const key = pathKey(relPath)
  return rules.entries.find(e => pathKey(e.path) === key)
}

/** Ein Stück einer Regel wurde gelesen: Lesestand fortschreiben. `nextOffset` fehlt, wenn das Stück bis zum Ende reichte. */
export function recordRuleRead(rules: AgentRulesRunState, entry: AgentRuleEntry, offset: number, nextOffset: number | null): void {
  if (entry.read === 'full') return
  const upTo = rules.readUpTo.get(entry.id) ?? 0
  if (offset > upTo) { entry.read = 'partial'; return }
  if (nextOffset === null) { entry.read = 'full'; rules.readUpTo.delete(entry.id); return }
  rules.readUpTo.set(entry.id, Math.max(upTo, nextOffset))
  entry.read = 'partial'
}

/** Status für `note-agent-done`. `undefined`: kein Regelordner — die Oberfläche zeigt nichts. */
export function rulesRunStatus(rules: AgentRulesRunState | undefined, notice: AgentRulesRunStatus | undefined, hasResult: boolean): AgentRulesRunStatus | undefined {
  if (!hasResult) return undefined
  if (notice) return notice
  if (!rules) return undefined
  if (rules.report) return { kind: 'checked', folder: rules.folder, report: rules.report }
  return { kind: 'unchecked', folder: rules.folder, ruleCount: rules.entries.length }
}

/** Lesestand festhalten, um ihn zurückzunehmen, wenn das Leseergebnis das Modell nie erreicht (F18). */
export function snapshotRuleReads(rules: AgentRulesRunState): () => void {
  const reads = rules.entries.map(e => e.read)
  const upTo = new Map(rules.readUpTo)
  return () => {
    rules.entries.forEach((e, i) => { e.read = reads[i] ?? 'none' })
    rules.readUpTo = upTo
  }
}

/** Bisher gelesene Regeln als Quellenangaben — für Ergebnisse ohne Abgleich, die sonst keine Prüfzeile haben. */
export function readRuleSources(rules: AgentRulesRunState | null | undefined): string[] {
  return (rules?.entries ?? []).filter(e => e.read !== 'none').map(e => `[[${path.basename(e.path, '.md')}]]`)
}
