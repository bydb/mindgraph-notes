// Run-Lebenszyklus des Notiz-Agenten (Phase 2, docs/note-agent-harness-plan.md §4).
// Verbindlich (F02/F10): genau EIN aktiver Lauf pro webContents, Sender-Bindung,
// opake Result-Handles (der Renderer sieht nie Staging-Pfade), Results höchstens
// einmal konsumierbar, verspätete Ergebnisse abgebrochener Läufe werden verworfen.

import type { NoteSet } from '../../shared/noteSet'
import type { DayOverviewData } from '../../shared/dayOverview'
import type { BrandRunContext } from '../brand/brandService'
import type { ChatMessage } from '../llm/chatClient'
import type { AgentRoute } from '../../shared/agentRoute'
import type { AgentRulesRunState } from './agentRules'
import type { AgentRulesRunStatus } from '../../shared/agentRules'
import type { VaultQueryResult } from '../rag/vaultRetrieve'
import { randomBytes } from 'crypto'
import { beginOllamaActivity } from '../rag/ollamaActivity'
import type { WebResearchConfig, WebResearchPhase, WebFetchRecord } from '../../shared/webResearch'
import type { CollectedTable } from '../../shared/tableCollect'
import type { ShellState } from './shellExecution'
import type { ComputerState } from './computerControl'

export type AgentRunStatus = 'running' | 'done' | 'cancelled' | 'error'

// Webrecherche-Zustand eines Laufs (nur gesetzt, wenn der Nutzer die Webrecherche für
// diesen Lauf aktiviert hat). Der Main führt die erlaubte URL-Liste (Suchtreffer +
// Auftrags-URLs), NIE das Modell. Zustandsmaschine search → fetch → write (einseitig).
export interface WebRunState {
  config: WebResearchConfig
  apiKey: string | null                 // Key des aktuellen Providers (tavily/linkup); null bei searxng
  phase: WebResearchPhase
  allowedUrls: Set<string>              // normalisierte URLs, die web_fetch abrufen darf
  queries: Array<{ query: string; status: 'ok' | 'failed' }>
  fetches: WebFetchRecord[]
  /** Websites (`webSiteKey`), die in diesem Lauf einen Abruf mit 401/403/429/451 abgewiesen haben (F02). */
  deniedHosts?: Map<string, number>
  searchCount: number
  fetchCount: number
  wrote: boolean                        // 0e: ein Ergebnis pro Web-Lauf; danach nur noch eine korrigierte Fassung derselben Datei
}

export interface AgentResultEntry {
  resultId: string
  stagingPath: string // absolut, ausschließlich Main-seitig
  suggestedName: string
  kind: 'md' | 'xlsx' | 'docx' | 'txt' | 'csv' | 'html' | 'json' | 'png' | 'jpg' | 'pdf' | 'pptx' | 'excalidraw'
  summary: string
  sources: string[]
  consumed: boolean
  /** Nur solche Ergebnisse ersetzt eine neuere Fassung desselben Formats (skills.ts, registerStagedResult).
   *  Nicht gesetzt bei Shell-Übergaben, Sammelnotizen, Bildern und Teilen eines aufgeteilten Textes. */
  replaceable?: boolean
  /** Geretteter Entwurf: Quellen stehen im Stand des Entwurfs, später Gelesenes kommt nicht dazu. */
  sourcesFixed?: boolean
}

// Renderer-sichtbare Form — bewusst ohne Pfade.
export interface PublicAgentResult {
  resultId: string
  suggestedName: string
  kind: AgentResultEntry['kind']
  summary: string
  sources: string[]
}

import type { AgentOcrState } from '../ocr/agentOcr'
import type { AgentImageViewState } from './describeImage'
import type { McpRunState } from '../mcp/agentTools'
import type { McpForeignData } from '../../shared/mcp'

export interface AgentRun {
  runId: string
  senderId: number
  noteId: string
  vaultPath: string
  targetFolderRel: string
  // Kanonischer (realpath) Zielordner, bei Run-Start festgeschrieben (R01): Accept
  // schreibt ausschließlich hierhin, nie über einen später untergeschobenen Symlink.
  targetFolderAbs: string
  attachmentIds: string[]
  instruction: string
  // Chatverlauf aus „Im Auftrag weitermachen“ (docs/codex-collab/chat-uebergabe-kontext.md, A):
  // nur Kontext, nie Auftrag. Der Main hat ihn bereinigt; loop.ts setzt ihn abgegrenzt hinter
  // den Auftrag. Formaterkennung und erlaubte Links lesen ausschließlich `instruction`.
  chatContext?: string
  // Modell dieses Laufs (lokaler Tag oder `<provider>/<modell>` bei Cloud-Routing).
  // Trägt die KI-Provenienz in die übernommenen Ergebnisse (shared/aiProvenance).
  model: string
  // Aktivierte Vault-Skills (Agent-Skills Stufe 1) — Discovery-Metadaten für den
  // System-Prompt; den Body holt use_skill bei Bedarf.
  skills: Array<{ name: string; description: string; folderName: string }>
  // Im Lauf erfolgreich per use_skill geladene Skills (opake Kennung + Anzeigename), in der
  // Reihenfolge des ersten Ladens. Die Kennung geht ins Tätigkeitsprotokoll, der Name nur
  // an die Ergebniskarte (Rückfrage nach der Referenzzeit) — nie ins Protokoll.
  skillsUsed: Array<{ id: string; label: string }>
  status: AgentRunStatus
  abort: AbortController
  seq: number
  results: Map<string, AgentResultEntry>
  // Zusammengeführte Tabellen dieses Laufs (collect_table). Sie leben NUR hier —
  // ihre Zeilen gehen nie an das Modell, sondern direkt in die Ergebnisdatei.
  datasets: Map<string, CollectedTable>
  // Notizmengen aus find_notes (shared/noteSet.ts): Die Liste der Treffer liegt hier, nicht im
  // Modellkontext; das Modell nennt Kennung und Nummern.
  noteSets?: Map<string, NoteSet>
  // Einzeln gelesene Dateien je Ordner. Zwei Zwecke: die Leitplanke, die nach ein
  // paar Dateien auf collect_table verweist, und eine ehrliche Fehlermeldung bei
  // Zeitüberschreitung (real: 31 Einzeldateien statt EINES Zusammenführens).
  folderReads: Map<string, number>
  // Welche Dateien je Ordner gelesen oder angesehen wurden — für die Lese-Abdeckung bei
  // angehobenem Kontextfenster (shared/folderCoverage.ts). `coverageAsked`: die eine Rückfrage kam schon.
  folderFilesRead: Map<string, Set<string>>
  coverageAsked?: boolean
  // Letzte Notiz, die nur an der Qualitätsprüfung scheiterte. Endet der Lauf ohne Ergebnis, legt
  // die App sie mit Hinweis vor, statt fertigen Text zu verlieren (skills.ts, rescueRejectedDraft).
  // Quellen im Stand der Ablehnung: später Gelesenes kann der Entwurf nicht belegen (Codex F05).
  rejectedDraft?: { fileName: string; markdown: string; issues: string[]; fetches: WebFetchRecord[]; sources: string[]; ruleSources: string[]; missedInterjection?: boolean }
  // Satz zum geretteten Entwurf; der Fehlerpfad in ipc.ts hängt ihn an die Fehlermeldung.
  rescuedDraftNote?: string
  // Dazwischenreden (shared/agentInterjection.ts): Hinweise des Nutzers, die auf den nächsten
  // Modellaufruf warten. Der Loop leert die Liste, wenn er sie zustellt.
  interjections?: string[]
  // Wie oft ein Format in diesem Lauf schon durch eine neuere Fassung ersetzt wurde (skills.ts).
  replacedKinds?: Map<string, number>
  // Die App hat dem Modell nach einer abgeschnittenen Antwort erlaubt, Fließtext auf mehrere Dateien
  // gleichen Formats zu verteilen (outputCut.ts) — dann ersetzt Teil 2 nicht Teil 1.
  splitAllowed?: boolean
  // Zugestellte Hinweise des Nutzers: das Verdichten soll sie wie den Auftrag berücksichtigen.
  deliveredInterjections?: string[]
  // „Erst abstimmen“ (shared/agentPlanFirst.ts): erster Durchgang ohne Schreibwerkzeuge, endet mit
  // Entwurf und Fragen. Nie im Folgelauf und nie im Recherche-Lauf gesetzt.
  planFirst?: boolean
  // Ergebnis nur als Notiz, Word oder Excel (shared/agentOfficeOnly.ts). Gilt auch im Folgelauf, nie im Recherche-Lauf.
  officeOnly?: boolean
  // Ordner, die folder_digest ganz ausgewertet hat — nur DIESE gelten für die Lese-Abdeckung als erledigt (Codex F12).
  digestedFolders?: Set<string>
  // Ordner, für die collect_table bereits gelaufen ist — danach sind gezielte
  // Einzelabfragen wieder legitim (nur nicht unbegrenzt).
  collectedFolders: Set<string>
  sources: Set<string> // gelesene Anhänge/Notizen — landen auf den Ergebnis-Karten
  // Beginn des Laufs. Grundlage der Gesamtdauer im Tätigkeitsprotokoll:
  // llmTelemetry.wallMs misst einzelne Modellaufrufe, nicht den Auftrag samt Tool-Runden.
  startedAt: number
  // Erfolgreich gelaufene Werkzeuge. Nur die NAMEN, nie Argumente — daraus leitet
  // shared/activityLog.ts die Tätigkeitsart ab (inhaltsfrei, siehe deriveActivityType).
  toolsUsed: Set<string>
  // Name eines geladenen Skills, der eine PowerPoint-Datei verlangt (write_pptx im Text).
  // Entsteht keine .pptx, hängt loop.ts einen sichtbaren Hinweis an die Abschlussnachricht.
  expectedPptxSkill?: string
  // Dasselbe für einen Skill, der write_excalidraw verlangt (Mindmap).
  expectedMindmapSkill?: string
  /** Feste Blöcke der in diesem Lauf gelesenen Skills (skillBlocks.ts) — write_html setzt sie für [[skill-block:name]] ein. */
  skillBlocks?: Map<string, string>
  // Aktive Zeit, die der Nutzer mit dem Formulieren des Auftrags verbracht hat
  // (Renderer-Messung, nur bei Fenster im Vordergrund). Undefiniert, wenn nicht gemessen.
  instructionMs?: number
  // Vergleichsfall, zu dem dieser Lauf gehört (Vergleichsmodus). Gesetzt nur, wenn der
  // Nutzer einen Fall aktiv geschaltet hat — die gemessenen Zeiten wandern dann
  // zusätzlich als Arbeitssitzungen in die Kampagne.
  comparisonCaseId?: string
  web?: WebRunState    // nur bei aktivierter Webrecherche
  // Main-seitig festgestellter Modellweg (lokal / Cloud / nicht geprüft) — beim Start aus
  // den echten chatOptions bestimmt, nie aus Renderer-Angaben (Codex F15/F26).
  route?: AgentRoute
  // Suche nach Bedeutung über den Vault-Index — nur gesetzt, wenn der Index für diesen Vault
  // abfragbar ist (Main-seitig beim Start geprüft). Die Einbettung der Anfrage bleibt lokal.
  vaultSearch?: (query: string, topK: number, signal: AbortSignal) => Promise<VaultQueryResult>
  // Dieselbe Quelle für find_notes: breite Abfrage zu einem Thema, auf Ordner begrenzt (findNotes.ts).
  vaultTopicSearch?: (query: string, folders: string[], signal: AbortSignal) => Promise<VaultQueryResult>
  // Tagesüberblick (day_overview): gemessene Tagesdaten dieses Rechners, beim Start Main-seitig
  // an Vault und Brain-Ordner gebunden. Das Werkzeug wählt nur das Datum.
  dayOverview?: (isoDate: string, range: { from: number; to: number }) => Promise<DayOverviewData>
  // Bild-Generierung (Opt-in-Modul image-generation): beim Run-Start Main-seitig
  // bestimmt (Modul aktiv + Imagen-Key hinterlegt) → schaltet das generate_image-Tool frei.
  imageGen?: boolean
  // Nur nach nativer Main-Freigabe gesetzt, nie aus Renderer-Parametern kopieren.
  shell?: ShellState
  // Rechner-Steuerung (Programme über die Skriptschnittstellen ansprechen). Ebenfalls nur
  // nach nativer Freigabe für diesen Lauf — und anders als die Shell ohne Sandbox, weil die
  // Wirkung außerhalb gerade der Zweck ist. Siehe computerControl.ts.
  computer?: ComputerState
  // Stil-Block(s) aus einer angehängten HTML-Seite, die dieser Lauf gelesen hat.
  // Beim Korrigieren einer Seite lässt das Modell den CSS-Block gern weg — er ist
  // lang und ändert sich nicht. Die Seite rendert dann komplett ohne Layout (real
  // aufgetreten, 01.09.2026). write_html setzt ihn deterministisch wieder ein.
  htmlSourceStyles?: string
  // Hausdesign beim Start geladen (docs/codex-collab/skill-builder-hausdesign.md): Farben, Logo-Bytes,
  // Vorlagen. Nur wenn aktiv; die Werkzeuge lesen nur diesen Stand, nie die Datei erneut.
  brand?: BrandRunContext
  // Texterkennung für Bilder in Anhängen (main/ocr/agentOcr.ts): Einstellungen beim Start,
  // Seitenbudget und Zwischenspeicher je Inhalt — gemeinsam für alle Lesewerkzeuge (F32).
  ocr?: AgentOcrState
  // Bilder ansehen (describe_image, noteAgent/describeImage.ts): Zustand, wenn das Lauf-Modell
  // lokal rechnet und Bilder versteht — sonst der Grund. Vom Loop beim Start gesetzt.
  imageView?: AgentImageViewState
  imageViewOff?: string
  // Regelwerk-Ordner (noteAgent/agentRules.ts): Schnappschuss beim Start. Fehlt ganz, wenn der
  // Nutzer keinen Ordner gewählt hat — dann ist der Lauf in nichts anders (Opt-in).
  rules?: AgentRulesRunState
  // Ordner gewählt, aber nicht nutzbar (fehlt, keine gültige Regel): nur für die Anzeige.
  rulesNotice?: AgentRulesRunStatus
  // Gesprächsverlauf am Ende eines erfolgreichen Laufs — Grundlage für „Antworten und
  // weitermachen“ (Folgelauf mit allem bisher Gelesenen). Nur Main-seitig, nie an den Renderer.
  transcript?: ChatMessage[]
  // Stand des Kontextbudgets zum Verlauf (gemessen + seither geschätzt). Der Folgelauf rechnet
  // damit weiter, statt den ganzen Verlauf neu zu schätzen — die Schätzung liegt bis zu 71 %
  // zu hoch und lehnte Folgeaufträge nach längeren Läufen als „Kontext voll“ ab (gemessen 12.11.2026).
  transcriptTokens?: number
  /** Anteil der Werkzeugbeschreibungen in `transcriptTokens` — der Folgelauf kann andere Werkzeuge haben. */
  transcriptToolTokens?: number
  // Externe Werkzeuge (MCP) dieses Laufs — Verbindungen und Werkzeugansicht, beim Start im Main
  // gebaut (docs/codex-collab/mcp-anbindung.md, E7′). Nie aus Renderer-Angaben.
  mcp?: McpRunState
  // Gewählte Server-Kennungen dieses Laufs (für die Teilmengen-Regel bei Folgeaufträgen, E17′).
  mcpServers?: string[]
  // Herkunft „enthält Daten aus externen Werkzeugen" — monoton über alle Folgeaufträge vererbt
  // (E19, Codex F15). Solange gesetzt: keine Shell, keine Webrecherche, keine Rechner-Steuerung,
  // keine Bilderzeugung.
  foreignData?: McpForeignData
}

// Beendete Läufe mit noch offenen Review-Karten pro Sender maximal halten —
// darüber hinaus die ältesten evakuieren (ihre Staging-Reste räumt der Alters-Cleanup).
const MAX_RETAINED_FINISHED_RUNS_PER_SENDER = 8

const activeBySender = new Map<number, AgentRun>()
const runsById = new Map<string, AgentRun>()
// C02: bei der Retention evakuierte Läufe mit NOCH OFFENEN Review-Karten. Der
// IPC-Layer holt sie ab (consumeEvictedRuns), löscht ihr Staging sofort und meldet
// dem Renderer, dass er die zugehörigen Karten fallenlassen soll — sonst würden
// Accept/Discord später mit „Unbekannter Lauf" scheitern.
const evictedWithOpenReviews: AgentRun[] = []

function isFullyConsumed(run: AgentRun): boolean {
  for (const r of run.results.values()) if (!r.consumed) return false
  return true
}

// Retention: pro Sender höchstens N beendete Läufe behalten (Map = Insertion-Order,
// älteste zuerst evakuieren). Aktive Läufe zählen nicht. Evakuierte Läufe mit offenen
// Karten wandern in den Meldepuffer (C02).
function enforceRetention(senderId: number): void {
  const finished = [...runsById.values()].filter(r => r.senderId === senderId && r.status !== 'running')
  for (let i = 0; i < finished.length - MAX_RETAINED_FINISHED_RUNS_PER_SENDER; i++) {
    const r = finished[i]
    runsById.delete(r.runId)
    if (!isFullyConsumed(r)) evictedWithOpenReviews.push(r)
  }
}

// Vom IPC-Layer nach startRun abgeholt: evakuierte Läufe mit offenen Karten (leert den Puffer).
export function consumeEvictedRuns(): AgentRun[] {
  return evictedWithOpenReviews.splice(0)
}

// Atomare Reservierung: existiert für den Sender bereits ein AKTIVER Lauf → null.
// Ein beendeter Vorgänger bleibt adressierbar, solange er offene Review-Karten hat
// (R02) — nur wenn alle seine Results konsumiert sind, wird er entfernt.
export function startRun(params: {
  senderId: number
  noteId: string
  vaultPath: string
  targetFolderRel: string
  targetFolderAbs: string
  attachmentIds: string[]
  instruction: string
  chatContext?: string
  model: string
  instructionMs?: number
  comparisonCaseId?: string
  skills?: Array<{ name: string; description: string; folderName: string }>
  web?: WebRunState
  imageGen?: boolean
  brand?: BrandRunContext
  route?: AgentRoute
  vaultSearch?: AgentRun['vaultSearch']
  vaultTopicSearch?: AgentRun['vaultTopicSearch']
  dayOverview?: AgentRun['dayOverview']
  mcp?: McpRunState
  mcpServers?: string[]
  foreignData?: McpForeignData
}): AgentRun | null {
  const existing = activeBySender.get(params.senderId)
  if (existing && existing.status === 'running') return null
  if (existing && isFullyConsumed(existing)) runsById.delete(existing.runId)

  const run: AgentRun = {
    runId: `run-${randomBytes(8).toString('hex')}`,
    senderId: params.senderId,
    noteId: params.noteId,
    vaultPath: params.vaultPath,
    targetFolderRel: params.targetFolderRel,
    targetFolderAbs: params.targetFolderAbs,
    attachmentIds: params.attachmentIds,
    instruction: params.instruction,
    ...(params.chatContext ? { chatContext: params.chatContext } : {}),
    model: params.model,
    skills: params.skills ?? [],
    status: 'running',
    abort: new AbortController(),
    seq: 0,
    results: new Map(),
    datasets: new Map(),
    folderReads: new Map(),
    folderFilesRead: new Map(),
    collectedFolders: new Set(),
    sources: new Set(),
    startedAt: Date.now(),
    toolsUsed: new Set(),
    ...(params.mcp ? { mcp: params.mcp } : {}),
    ...(params.mcpServers?.length ? { mcpServers: params.mcpServers } : {}),
    ...(params.foreignData ? { foreignData: params.foreignData } : {}),
    skillsUsed: [],
    instructionMs: params.instructionMs,
    comparisonCaseId: params.comparisonCaseId,
    web: params.web,
    imageGen: params.imageGen,
    ...(params.brand ? { brand: params.brand } : {}),
    route: params.route,
    vaultSearch: params.vaultSearch,
    vaultTopicSearch: params.vaultTopicSearch,
    dayOverview: params.dayOverview
  }
  activeBySender.set(params.senderId, run)
  runsById.set(run.runId, run)
  enforceRetention(params.senderId)
  // Der Lauf zählt als Ollama-Vordergrund, bis finishRun ihn abschließt (Vault-Indexer pausiert
  // solange) — aber nur, wenn er das lokale Ollama überhaupt belegt. Ein Cloud-Lauf rechnet
  // woanders; ihn mitzuzählen hielt den Indexer minutenlang grundlos an (Codex F08, vgl. F19
  // der Vault-Chat-Prüfung). Eine lokale Embedding-Abfrage im Cloud-Lauf meldet sich selbst an.
  if (params.route?.kind !== 'cloud') activityEnds.set(run.runId, beginOllamaActivity('note-agent'))
  return run
}

const activityEnds = new Map<string, () => void>()

// Sender-Bindung: liefert den Run nur, wenn er dem anfragenden Renderer gehört.
export function getRunForSender(senderId: number, runId: string): AgentRun | null {
  const run = runsById.get(runId)
  if (!run || run.senderId !== senderId) return null
  return run
}

/** Werkzeugnamen eines erfolgreichen Aufrufs merken — Grundlage der Tätigkeitsart. */
export function recordFolderFileRead(run: AgentRun, folder: string, file: string): void {
  // Testläufe bauen ihren Lauf teils von Hand, ohne dieses Feld.
  if (!run.folderFilesRead) run.folderFilesRead = new Map()
  const set = run.folderFilesRead.get(folder) ?? new Set<string>()
  set.add(file)
  run.folderFilesRead.set(folder, set)
}

/** Ein Leseergebnis kam beim Modell nicht an (zu groß, durch einen Hinweis ersetzt): die Datei gilt wieder als ungelesen. */
export function forgetFolderFileRead(run: AgentRun, file: string): void {
  const wanted = file.normalize('NFC').toLowerCase()
  for (const set of run.folderFilesRead?.values() ?? []) {
    for (const name of [...set]) {
      const n = name.normalize('NFC').toLowerCase()
      if (n === wanted || n.endsWith(`/${wanted}`) || wanted.endsWith(`/${n}`)) set.delete(name)
    }
  }
}

export function recordToolUse(run: AgentRun, toolName: string): void {
  run.toolsUsed.add(toolName)
}

/**
 * Stand der Skill-Merker vor einem use_skill. Rückgabe stellt ihn wieder her: Passt die Anleitung
 * nicht in den Kontext, hat das Modell sie nie gelesen — dann darf der Skill weder als benutzt
 * gelten noch Formate erwarten oder Blöcke einsetzen (Codex F02, 25.12.2026).
 */
export function snapshotSkillUse(run: AgentRun): () => void {
  const skillsUsed = [...run.skillsUsed]
  const sources = new Set(run.sources)
  const { expectedPptxSkill, expectedMindmapSkill } = run
  const skillBlocks = run.skillBlocks && new Map(run.skillBlocks)
  return () => {
    run.skillsUsed = skillsUsed
    for (const src of [...run.sources]) if (!sources.has(src)) run.sources.delete(src)
    run.expectedPptxSkill = expectedPptxSkill
    run.expectedMindmapSkill = expectedMindmapSkill
    run.skillBlocks = skillBlocks
  }
}

export function finishRun(run: AgentRun, status: Exclude<AgentRunStatus, 'running'>): void {
  if (run.status === 'running') run.status = status
  activityEnds.get(run.runId)?.()
  activityEnds.delete(run.runId)
  const hasKind = (kind: string): boolean => [...run.results.values()].some(r => r.kind === kind)
  // Fortsetzbar ist nur der zuletzt beendete Lauf eines Fensters — und nur ein erfolgreicher
  // ohne Webrecherche. Der Stand liegt NEBEN dem Lauf, weil ein Lauf, dessen Karten alle
  // entschieden sind, sofort aus der Registry fällt (pruneRunIfConsumed) — genau dann will
  // der Nutzer aber antworten (real im GUI-Test, 06.10.2026).
  if (run.status === 'done' && run.transcript && !run.web) {
    continuations.set(run.senderId, {
      runId: run.runId,
      vaultPath: run.vaultPath,
      instruction: run.instruction,
      transcript: run.transcript,
      transcriptTokens: run.transcriptTokens,
      transcriptToolTokens: run.transcriptToolTokens,
      datasets: new Map(run.datasets),
      ...(run.noteSets?.size ? { noteSets: new Map(run.noteSets) } : {}),
      folderReads: new Map(run.folderReads),
      folderFilesRead: new Map([...(run.folderFilesRead ?? [])].map(([k, v]) => [k, new Set(v)])),
      coverageAsked: run.coverageAsked,
      ...(run.digestedFolders?.size ? { digestedFolders: new Set(run.digestedFolders) } : {}),
      collectedFolders: new Set(run.collectedFolders),
      ...(run.skillBlocks?.size ? { skillBlocks: new Map(run.skillBlocks) } : {}),
      ...(run.foreignData ? { foreignData: run.foreignData } : {}),
      ...(run.mcpServers?.length ? { mcpServers: run.mcpServers } : {}),
      ...(run.rules ? { rules: run.rules } : {}),
      sources: [...run.sources],
      ...(run.htmlSourceStyles ? { htmlSourceStyles: run.htmlSourceStyles } : {}),
      skillsUsed: [...run.skillsUsed],
      // Nur solange die verlangte Datei noch fehlt: sonst meldete ein Folgelauf, der nur eine
      // Begleitnotiz schreibt, „keine Präsentation entstanden“ (agy F17).
      ...(run.expectedPptxSkill && !hasKind('pptx') ? { expectedPptxSkill: run.expectedPptxSkill } : {}),
      ...(run.expectedMindmapSkill && !hasKind('excalidraw') ? { expectedMindmapSkill: run.expectedMindmapSkill } : {})
    })
  } else {
    continuations.delete(run.senderId)
  }
  run.transcript = undefined
  run.transcriptTokens = undefined
  run.transcriptToolTokens = undefined
}

export interface RunContinuation {
  /** Gelesenes aus dem Vorgänger, das der Folgelauf nicht erneut liest, aber für Karte, Formathinweis
   *  und Zeitbilanz braucht — tragend nach „Erst abstimmen“, wo Runde 1 liest und Runde 2 baut (agy F03). */
  sources?: string[]
  htmlSourceStyles?: string
  skillsUsed?: Array<{ id: string; label: string }>
  expectedPptxSkill?: string
  expectedMindmapSkill?: string
  /** Regelwerk des Vorgängers: Kennungen und Lesestand gelten im Folgelauf weiter. */
  rules?: AgentRulesRunState
  runId: string
  vaultPath: string
  instruction: string
  transcript: ChatMessage[]
  transcriptTokens?: number
  transcriptToolTokens?: number
  datasets: Map<string, CollectedTable>
  noteSets?: Map<string, NoteSet>
  folderReads: Map<string, number>
  folderFilesRead?: Map<string, Set<string>>
  coverageAsked?: boolean
  digestedFolders?: Set<string>
  collectedFolders: Set<string>
  /** Feste Blöcke der im Vorgänger gelesenen Skills — der Folgelauf soll nichts erneut lesen,
   *  write_html braucht sie aber für [[skill-block:name]] (Gegenprüfung N02). */
  skillBlocks?: Map<string, string>
  /** Herkunft aus externen Werkzeugen, über die ganze Kette vererbt (E19). */
  foreignData?: McpForeignData
  /** Im Vorgänger gewählte externe Server (E17′: Folgeauftrag nur dieselben oder weniger). */
  mcpServers?: string[]
}

const continuations = new Map<number, RunContinuation>()

/** Übernimmt in einen Folgelauf, worauf sich der mitgegebene Verlauf bezieht: Datensätze
 *  (collect_table), Lese-Zähler und die festen Blöcke gelesener Skills. Der Verlauf nennt
 *  ihre IDs und Namen, und das Modell soll nichts davon erneut lesen. */
export function inheritContinuation(run: AgentRun, prev: RunContinuation): void {
  for (const [id, table] of prev.datasets) run.datasets.set(id, table)
  if (prev.noteSets?.size) run.noteSets = new Map(prev.noteSets)
  for (const [folder, n] of prev.folderReads) run.folderReads.set(folder, n)
  for (const [folder, names] of prev.folderFilesRead ?? []) for (const name of names) recordFolderFileRead(run, folder, name)
  if (prev.coverageAsked) run.coverageAsked = true
  if (prev.digestedFolders?.size) run.digestedFolders = new Set(prev.digestedFolders)
  for (const folder of prev.collectedFolders) run.collectedFolders.add(folder)
  if (prev.skillBlocks?.size) run.skillBlocks = new Map(prev.skillBlocks)
  for (const src of prev.sources ?? []) run.sources.add(src)
  if (prev.htmlSourceStyles && !run.htmlSourceStyles) run.htmlSourceStyles = prev.htmlSourceStyles
  for (const skill of prev.skillsUsed ?? []) if (!run.skillsUsed.some(s => s.id === skill.id)) run.skillsUsed.push(skill)
  if (prev.expectedPptxSkill && !run.expectedPptxSkill) run.expectedPptxSkill = prev.expectedPptxSkill
  if (prev.expectedMindmapSkill && !run.expectedMindmapSkill) run.expectedMindmapSkill = prev.expectedMindmapSkill
}

/** Wie oft eine neuere Fassung desselben Formats die vorige ersetzen darf (drei Fassungen je Lauf). */
export const MAX_REPLACEMENTS = 2

/** Kann ein Hinweis des Nutzers in diesem Lauf noch etwas bewirken? Nein, sobald ein Ergebnis
 *  steht, das sich nicht mehr ersetzen lässt (Web-Lauf: ein Ergebnis, das sich korrigieren lässt). Bilder zählen nicht —
 *  sie entstehen VOR dem eigentlichen Ergebnis (agy F07). Loop und Handler fragen dieselbe Funktion. */
export function interjectionsClosed(run: AgentRun): boolean {
  if (run.web) {
    if (!run.web.wrote) return false
    if (![...run.results.values()].some(r => r.replaceable && !r.consumed)) return true
  }
  // Nach erlaubtem Aufteilen schreibt der Agent noch weitere Teile (agy F18).
  if (run.splitAllowed) return false
  // Nur was der Agent selbst als Ergebnis geschrieben hat: über die Shell übergebene Dateien tragen
  // kein `replaceable` und sagen nichts darüber, ob noch etwas kommt.
  const fixed = [...run.results.values()].filter(r => r.kind !== 'png' && r.kind !== 'jpg' && r.replaceable !== undefined)
  if (fixed.length === 0) return false
  return fixed.every(r => !r.replaceable || (run.replacedKinds?.get(r.kind) ?? 0) >= MAX_REPLACEMENTS)
}

/** Stand zum Fortsetzen — nur für denselben Absender und genau diesen Lauf. Nur lesen:
 *  gelöscht wird er erst, wenn der Folgelauf wirklich gestartet ist (dropContinuation) —
 *  sonst ginge er bei einer späteren Ablehnung (Cloud-Freigabe, Zielordner) verloren. */
export function peekContinuation(senderId: number, runId: string): RunContinuation | null {
  const c = continuations.get(senderId)
  return c && c.runId === runId ? c : null
}

export function dropContinuation(senderId: number, runId: string): void {
  if (continuations.get(senderId)?.runId === runId) continuations.delete(senderId)
}

/** Summe aller einzeln gelesenen Ordner-Dateien — Grundlage der Fehlermeldung. */
export function totalFolderReads(run: AgentRun): number {
  let sum = 0
  for (const n of run.folderReads.values()) sum += n
  return sum
}

export function nextSeq(run: AgentRun): number {
  run.seq += 1
  return run.seq
}

// Ergebnis registrieren — nur solange der Lauf aktiv ist (abgebrochene Läufe
// erzeugen keine neuen Karten mehr, F05).
export function registerResult(
  run: AgentRun,
  entry: Omit<AgentResultEntry, 'resultId' | 'consumed'>
): AgentResultEntry | null {
  if (run.status !== 'running' || run.abort.signal.aborted) return null
  const result: AgentResultEntry = { ...entry, resultId: `res-${randomBytes(6).toString('hex')}`, consumed: false }
  run.results.set(result.resultId, result)
  return result
}

// Zusammengeführte Tabelle im Lauf ablegen; der Name ist sprechend, damit das Modell
// ihn in write_xlsx wiederverwenden kann (dataset="tabelle1").
export function registerDataset(run: AgentRun, table: CollectedTable): string {
  const id = `tabelle${run.datasets.size + 1}`
  run.datasets.set(id, table)
  return id
}

/** Notizmenge am Lauf ablegen; Kennung „m1“, „m2“ … — kurz, damit das Modell sie fehlerfrei wiederholt. */
export function registerNoteSet(run: AgentRun, build: (id: string) => NoteSet): NoteSet {
  const sets = (run.noteSets ??= new Map())
  const set = build(`m${sets.size + 1}`)
  sets.set(set.id, set)
  return set
}

export function getNoteSet(run: AgentRun, id: string): NoteSet | null {
  const key = id.trim().toLowerCase()
  return run.noteSets?.get(key) ?? null
}

export function getDataset(run: AgentRun, id: string): CollectedTable | null {
  return run.datasets.get(id) || run.datasets.get(id.trim().toLowerCase()) || null
}

// Atomare Einmal-Konsumierung für Übernehmen/Verwerfen.
export function takeResult(senderId: number, runId: string, resultId: string): AgentResultEntry | null {
  const run = getRunForSender(senderId, runId)
  if (!run) return null
  const entry = run.results.get(resultId)
  if (!entry || entry.consumed) return null
  entry.consumed = true
  return entry
}

// Read-only-Zugriff für die Vorschau vor der Übernahme — konsumiert NICHT.
export function peekResult(senderId: number, runId: string, resultId: string): AgentResultEntry | null {
  const run = getRunForSender(senderId, runId)
  if (!run) return null
  const entry = run.results.get(resultId)
  if (!entry || entry.consumed) return null
  return entry
}

// Nach erfolgreichem Accept/Discard: beendeten Lauf entfernen, wenn keine offenen
// Karten mehr da sind. Bei Rollback (consumed→false gesetzt) bleibt er adressierbar.
export function pruneRunIfConsumed(run: AgentRun): void {
  if (run.status !== 'running' && isFullyConsumed(run)) runsById.delete(run.runId)
}

export function publicResults(run: AgentRun): PublicAgentResult[] {
  return Array.from(run.results.values()).map(r => ({
    resultId: r.resultId,
    suggestedName: r.suggestedName,
    kind: r.kind,
    summary: r.summary,
    sources: r.sources
  }))
}

export function cancelRunsForSender(senderId: number): void {
  const run = activeBySender.get(senderId)
  if (run && run.status === 'running') {
    run.abort.abort()
    finishRun(run, 'cancelled')
  }
}
