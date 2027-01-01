import type { RelevanceConfig } from './emailRelevance'
import type { RagIndexStatus, RagQueryResult, RetrievedChunk } from './rag/types'
import type { DisplayHealth } from './displayHealth'
import type { LlmRunMetrics } from './llmTelemetry'
import type { CalendarEventDraft } from './calendarEvent'
import type { ActivityEvent, ActivitySummary } from './activityLog'
import type { Campaign, ComparisonCase, Quality, WorkSession } from './comparison/types'
import type { CampaignReport } from './comparison/metrics'
import type { ExportLabels } from './comparison/export'
import type { UpdateState } from './updateFlow'
import type { EmailStoreOp } from './emailStoreOps'

export interface ComparisonData {
  campaigns: Campaign[]
  cases: ComparisonCase[]
}

/** Absichten, die der Renderer schicken darf — ausgeführt und geprüft wird im Main. */
export type ComparisonActionInput =
  | { type: 'start' }
  | { type: 'result-ready' }
  | { type: 'add-session'; session: WorkSession }
  | { type: 'correct-session'; index: number; from: number; to: number; reason: string }
  | { type: 'set-accepted'; accepted: boolean }
  | { type: 'close'; quality: Quality }
  | { type: 'abort'; reason: string }
  | { type: 'not-measurable'; reason: string }

// Per-Vault Feature Toggles
export interface VaultFeatures {
  readwise: boolean
  email: boolean
  dailyNote: boolean
  edoobox: boolean
  remarkable: boolean
}

/** Opt-in für den Vault-Index (Vault-Chat-Plan Rev. 3, Entscheidung 1) — Vault-Eigenschaft. */
export interface VaultRagSettings {
  enabled: boolean
  excludeFolders: string[]
}

export interface VaultSettings {
  schemaVersion: number
  features: VaultFeatures
  vaultRag?: VaultRagSettings
}

/** Fortschritt eines Vault-Index-Laufs (Spiegel von main/rag/vaultIndexer VaultBuildProgress). */
export interface VaultBuildProgressDto {
  jobId: string
  /** Vault des Laufs — die Einstellungs-Karte übernimmt nur Ereignisse ihres Vaults (F38). */
  vaultPath: string
  mode: 'full' | 'incremental'
  phase: 'preparing' | 'scanning' | 'embedding' | 'writing' | 'done' | 'cancelled' | 'error'
  filesTotal: number
  filesDone: number
  chunksPlanned: number
  chunksEmbedded: number
  chunksReused: number
  paused: null | 'user' | 'foreground'
  startedAt: number
  etaMs: number | null
  message?: string
  error?: string
}

export interface VaultRagStatusDto {
  vaultPath: string
  config: VaultRagSettings
  embedModel: string
  index: {
    exists: boolean
    file: string | null
    chunkCount: number
    fileCount: number
    generation: number
    createdAt: number | null
    model: string | null
    digest: string | null
    bytes: number
    excludeMismatch: boolean
    /** Der Index wurde nach älteren Indexregeln gebaut (z. B. vor dem Ausschluss von Brain-Notizen). */
    policyOutdated: boolean
  }
  build: VaultBuildProgressDto | null
  pendingChanges: number
  /** Letzter abgeschlossener Abgleich nach Öffnen/Sync (erst nach Ende gesetzt). */
  lastReconcile?: {
    reason: 'open' | 'sync'
    at: number
    status: 'unchanged' | 'started' | 'needs-rebuild' | 'no-index' | 'skipped' | 'error'
    changed?: number
    filesScanned?: number
    durationMs?: number
    error?: string
  } | null
}

export interface VaultQueryFiltersDto {
  folders?: string[]
  kinds?: Array<'problem' | 'solution' | 'info'>
  dateFrom?: number | null
  dateTo?: number | null
}

export interface VaultRagHitDto {
  fileRel: string
  chunkIndex: number
  heading: string
  text: string
  score: number
  sourceStart: number
  sourceEnd: number
  startLine: number
  sourceHash: string
  chunkHash: string
  fresh: 'fresh' | 'relocated'
  kind: 'problem' | 'solution' | 'info' | null
  dateValue: number | null
  /** Nur bei einer Frage mit Zeitraum: warum die Notiz im Zeitraum liegt, und wann. */
  scopeReason?: import('./rag/timeScope').VaultScopeReason
  scopeAt?: number
}

/** Zeitbezug einer Vault-Antwort („diese Woche“) — an Antwort und Meldungen gleich. */
export interface VaultRagTimeFields {
  timeScope?: import('./rag/timeScope').VaultTimeScopeInfo
  /** Index nach älteren Regeln gebaut: ein Zeitraum in der Frage wurde nicht ausgewertet. */
  policyOutdated?: boolean
}

export interface VaultRagQueryResponse {
  success: boolean
  requestId: string
  error?: string
  hits?: VaultRagHitDto[]
  belowFloor?: boolean
  noFreshSource?: boolean
  bestScore?: number | null
  candidatesConsidered?: number
  staleFiles?: string[]
  identity?: { model: string; digest: string }
  /** Ausschlussliste weicht vom Index ab: Ausschlüsse greifen sofort, Freigaben erst nach Neuaufbau. */
  excludeMismatch?: boolean
}

export type VaultLocateSourceResult =
  | { status: 'fresh' | 'relocated'; fileRel: string; sourceHash: string; sourceStart: number; sourceEnd: number; startLine: number; heading: string }
  | { status: 'changed'; fileRel: string; sourceHash: string }
  | { status: 'missing'; fileRel: string }

/** Abschluss-Ereignis einer Vault-Antwort (jedes Ereignis trägt die requestId). */
export type VaultRagAnswerDone =
  | { requestId: string; kind: 'answer'; answer: string; hits: VaultRagHitDto[]; report: import('./rag/citations').CitationReport; excludeMismatch: boolean; model: string; changeNote?: boolean } & VaultRagTimeFields
  | { requestId: string; kind: 'not-found'; bestScore: number | null; excludeMismatch: boolean; model: string; reason?: 'needs-topic'; overview?: import('./rag/timeOverview').VaultTimeOverview } & VaultRagTimeFields
  | { requestId: string; kind: 'no-fresh-source'; staleFiles: string[]; excludeMismatch: boolean; model: string } & VaultRagTimeFields
  | { requestId: string; kind: 'cancelled' }
  | { requestId: string; kind: 'error'; error: string }

// FileTree Icon Customization
export type IconSet = 'default' | 'minimal' | 'colorful' | 'emoji'

// Sync Types
export interface SyncProgress {
  status: 'idle' | 'connecting' | 'scanning' | 'uploading' | 'downloading' | 'done' | 'error'
  current: number
  total: number
  fileName?: string
  error?: string
  /**
   * Abschlussdaten eines gescheiterten Laufs — nur bei `status: 'error'` gesetzt.
   *
   * Sie reisen über DIESEN Kanal und nicht nur im Rückgabewert von `syncNow`, weil die
   * meisten Läufe niemand aufruft: Auto-Sync und der entprellte Sync nach Dateiänderungen
   * starten in der Engine selbst, ihr `SyncResult` verfällt. Ohne das hier erschien die
   * vollständige Fehlerliste nur nach einem Klick auf „Jetzt synchronisieren" — und eine
   * alte Liste blieb stehen, wenn danach ein automatischer Lauf glückte.
   */
  failures?: SyncFailure[]
  logFile?: string
  previousLogFile?: string
  /** Zu welchem Vault der Lauf gehört — der Store verwirft Abschlussdaten eines fremden. */
  vaultPath?: string
}

/** Eine einzelne Datei, die ein Lauf nicht übertragen konnte — mit Grund. */
export interface SyncFailure {
  /** `would-delete-*`: Löschplan, den die Löschbremse angehalten hat, noch nichts passiert. */
  kind: 'upload' | 'download' | 'conflict' | 'delete-remote' | 'kept-local' | 'would-delete-local' | 'would-delete-remote'
  path: string
  reason: string
}

export interface SyncResult {
  success: boolean
  uploaded: number
  downloaded: number
  conflicts: number
  error?: string
  /**
   * ALLE gescheiterten Dateien, nicht nur die erste. `error` muss kurz bleiben (eine
   * Zeile in den Einstellungen) und nannte deshalb nur `failures[0]` — von 200
   * Fehlschlägen blieb genau einer sichtbar, der Rest war nirgends abrufbar
   * (real beim Erstabgleich eines Zweitgeräts, 09/2026).
   */
  failures?: SyncFailure[]
  /** Pfad des Protokolls auf der Platte, in dem jeder Fehlschlag einzeln steht. */
  logFile?: string
  /**
   * Pfad des vorherigen Protokollstands. Das Protokoll rotiert bei 2 MB; wer nur die
   * aktuelle Datei nennt, verschweigt bei einem langen Lauf die erste Hälfte.
   */
  previousLogFile?: string
}

/** Warum `electron.safeStorage` die Passphrase nicht ablegen konnte. */
export type SecretStorageProblem = 'no-encryption' | 'write-failed'

export interface SecretStorageResult {
  saved: boolean
  problem?: SecretStorageProblem
  /**
   * Nur unter Linux gesetzt: der von Chromium gewählte Passwortspeicher
   * ('basic_text', 'gnome_libsecret', 'kwallet6', …). Chromium wählt anhand von
   * `XDG_CURRENT_DESKTOP`; bei einem unbekannten Desktop (Hyprland, Sway …) landet es
   * auf 'basic_text', und dafür meldet Electron „keine Verschlüsselung verfügbar" —
   * obwohl ein Schlüsselbund läuft. Die Oberfläche braucht den Namen, um den richtigen
   * Startschalter nennen zu können (`--password-store=gnome-libsecret`).
   */
  backend?: string
}

export interface SyncRestoreResult {
  restored: boolean
  problem?: SecretStorageProblem | 'no-credentials' | 'join-failed'
  backend?: string
}

export interface SyncConfig {
  enabled: boolean
  vaultId: string
  relayUrl: string
  autoSync: boolean
  syncInterval: number
  excludeFolders: string[]
  excludeExtensions: string[]
}

export interface SyncLogEntry {
  timestamp: number
  type: 'sync' | 'upload' | 'download' | 'conflict' | 'delete' | 'error' | 'connect' | 'disconnect'
  message: string
  fileName?: string
}

export interface DeletedFileInfo {
  path: string
  originalPath: string
  size: number
  deletedAt: number
}

export interface OllamaModelInfo {
  name: string
  size: number
  capabilities?: string[]
  /** Aus `/api/tags` — Identität der Gewichte (Vault-Index, F20). */
  digest?: string
  /** Ollama-Cloud-Modelle tragen diese Felder; ein Name ohne Cloud-Suffix reicht nicht (F21). */
  remoteModel?: string
  remoteHost?: string
}

// Quiz / Spaced Repetition Types
export type QuizDifficulty = 'easy' | 'medium' | 'hard'

export interface QuizQuestion {
  id: string
  question: string
  expectedAnswer: string
  topic: string
  difficulty: QuizDifficulty
  sourceFile: string
}

export interface QuizResult {
  questionId: string
  userAnswer: string
  score: number          // 0-100
  feedback: string
  correct: boolean
}

export interface QuizSession {
  id: string
  sourceType: 'file' | 'folder'
  sourcePath: string
  createdAt: Date
  questions: QuizQuestion[]
  results: QuizResult[]
  weakTopics: string[]
  completed: boolean
}

export interface TopicProgress {
  correctCount: number
  totalCount: number
  lastAsked: Date
  nextReview: Date
}

export interface LearningProgress {
  filePath: string
  topics: Record<string, TopicProgress>
}

export interface QuizAnalysis {
  weakTopics: string[]
  recommendations: string[]
  suggestedFiles: string[]
  overallScore: number
}

// Study Statistics Types
export interface DailyReview {
  date: string         // YYYY-MM-DD
  cardsReviewed: number
  cardsCorrect: number // quality >= 2
}

export interface StudyStatsData {
  studyDays: string[]
  dailyReviews: DailyReview[]
}

// Flashcard / Spaced Repetition Types
export type FlashcardStatus = 'pending' | 'active' | 'suspended'

export interface Flashcard {
  id: string
  sourceNote: string           // Pfad zur Quell-Notiz
  front: string                // Frage
  back: string                 // Antwort
  topic: string                // Themenbereich
  status: FlashcardStatus
  created: string              // ISO date string
  modified: string             // ISO date string
  // SM-2 Felder
  easeFactor: number           // 1.3-2.5
  interval: number             // Tage bis nächste Review
  repetitions: number          // Anzahl erfolgreicher Reviews
  nextReview: string | null    // ISO date string, null = noch nie gelernt
  lastReview: string | null    // ISO date string
}

export interface FlashcardSession {
  cards: Flashcard[]
  currentIndex: number
  startedAt: string
  completedCount: number
}

export interface FileCustomization {
  color?: string           // Ordner/Datei Farbe (aus Palette)
  icon?: string            // Icon-Override (z.B. '📚', '🎯', 'star')
  hidden?: boolean         // Ordner im FileTree ausblenden
  pinned?: boolean         // Ordner als Favorit oben im FileTree anpinnen
}

// Task-Statistiken pro Notiz (für Cache)
export interface CachedTaskStats {
  total: number
  completed: number
  critical: number
  overdue: number
}

// Dataview Query Types
export interface NoteFrontmatter {
  [key: string]: unknown
}

// Inline-Felder: Key:: Value und [key:: value]
export interface InlineField {
  key: string
  value: string
  line: number
}

// Implizite Felder (automatisch aus Note abgeleitet)
export interface FileMetadata {
  name: string        // Dateiname ohne Extension
  path: string        // Relativer Pfad
  folder: string      // Übergeordneter Ordner
  ext: string         // Extension (.md)
  ctime: Date         // Erstellt
  mtime: Date         // Geändert
  tags: string[]      // Alle Tags
  outlinks: string[]  // Ausgehende Links
  inlinks: string[]   // Eingehende Links
}

// Kombinierte Query-Metadaten
export interface NoteQueryMetadata {
  file: FileMetadata
  frontmatter: NoteFrontmatter
  fields: Record<string, unknown>
}

// Dataview Query Types
export type DataviewQueryType = 'LIST' | 'TABLE' | 'TASK'

export interface DataviewFromClause {
  tags?: string[]                // #tag
  folders?: string[]             // "Folder/Path"
  links?: { to?: string[]; from?: string[] }
}

export interface DataviewSort {
  field: string
  direction: 'ASC' | 'DESC'
}

export type DataviewOperator = '=' | '!=' | '>' | '<' | '>=' | '<=' | 'contains'
export type DataviewLogicalOp = 'AND' | 'OR'

export interface DataviewComparison {
  type: 'comparison'
  field: string
  operator: DataviewOperator
  value: unknown
}

export interface DataviewLogical {
  type: 'logical'
  operator: DataviewLogicalOp
  left: DataviewExpression
  right: DataviewExpression
}

export interface DataviewNot {
  type: 'not'
  expression: DataviewExpression
}

export interface DataviewFunctionCall {
  type: 'function'
  name: string
  args: (string | number | DataviewExpression)[]
}

export type DataviewExpression = DataviewComparison | DataviewLogical | DataviewNot | DataviewFunctionCall | { type: 'field'; name: string } | { type: 'literal'; value: unknown }

export interface DataviewQuery {
  type: DataviewQueryType
  fields?: string[]              // TABLE Spalten
  from?: DataviewFromClause
  where?: DataviewExpression
  sort?: DataviewSort[]
  groupBy?: string               // v2 - später
  limit?: number
}

export interface DataviewResultRow {
  note: Note
  metadata: NoteQueryMetadata
  values?: Record<string, unknown>  // TABLE column values
}

export interface DataviewResult {
  type: DataviewQueryType
  rows: DataviewResultRow[]
  columns?: string[]
  error?: string
  executionTime?: number
}

// Notes Cache für schnelles Laden
export interface CachedNoteMetadata {
  id: string
  path: string
  title: string
  outgoingLinks: string[]
  tags: string[]
  headings?: NoteHeading[]
  blocks?: NoteBlock[]
  sourcePdf?: string
  taskStats?: CachedTaskStats  // Task-Statistiken für schnelle Berechnung
  frontmatter?: NoteFrontmatter  // Parsed YAML frontmatter for Dataview
  mtime: number            // Datei-Änderungszeit in ms
  createdAt: number        // Als Timestamp für JSON-Serialisierung
  modifiedAt: number
}

export interface NotesCache {
  version: number
  vaultPath: string
  notes: Record<string, CachedNoteMetadata>  // Key = relativePath
}

export interface FileWithMtime {
  path: string             // Relativer Pfad
  mtime: number            // Änderungszeit in ms
  isDirectory: boolean
}

// Überschriften-Daten für Autocomplete
export interface NoteHeading {
  level: number;       // 1-6 für h1-h6
  text: string;        // Überschrift-Text ohne #
  line: number;        // Zeilennummer
}

// Block-Referenz-Daten für Autocomplete
export interface NoteBlock {
  id: string;          // Block-ID ohne ^
  line: number;        // Zeilennummer
  content: string;     // Block-Inhalt (erste 100 Zeichen)
}

// Kernentität: Notiz
export interface Note {
  id: string;                    // Eindeutige ID (Hash des Pfads)
  path: string;                  // Relativer Pfad zur Vault-Root
  title: string;                 // Aus Dateiname oder erstem H1
  content: string;               // Roher Markdown-Inhalt

  // Extrahierte Daten
  outgoingLinks: string[];       // IDs der verlinkten Notizen
  incomingLinks: string[];       // IDs der Notizen, die hierher linken
  tags: string[];                // #tags aus dem Inhalt
  headings?: NoteHeading[];      // Überschriften für Autocomplete
  blocks?: NoteBlock[];          // Block-Referenzen für Autocomplete

  // PDF Companion Support
  sourcePdf?: string;            // Relativer Pfad zum Quell-PDF (nur für Companion-Notizen)

  // Task-Statistiken (für schnelle Vault-weite Berechnung)
  taskStats?: CachedTaskStats;

  // Metadaten
  createdAt: Date;
  modifiedAt: Date;
}

// Graph-Daten (persistiert separat)
export interface NodePosition {
  x: number;
  y: number;
  pinned: boolean;
  color?: string;
  size?: 'small' | 'medium' | 'large';
  width?: number;
  height?: number;
}

export interface ManualEdge {
  id: string;
  source: string;              // Note ID
  target: string;              // Note ID
  label?: string;              // Optionale Beschriftung
  style?: 'solid' | 'dashed';
}

export interface GraphData {
  version: string;
  lastModified: Date;
  nodes: Record<string, NodePosition>;
  manualEdges: ManualEdge[];
  viewport: {
    x: number;
    y: number;
    zoom: number;
  };
}

// Notiz-Agent Phase 1: Kontext-Datei der Macher-Leiste. Der Renderer kennt nur die
// Attachment-ID — der absolute Pfad bleibt Main-seitig (docs/note-agent-harness-plan.md §2).
export interface NoteAgentAttachment {
  id: string;
  name: string;
  // Wie ContextFileKind im Main (noteAgent/contextFiles.ts) — 'html' und 'image' fehlten hier.
  kind: 'xlsx' | 'docx' | 'pptx' | 'pdf' | 'md' | 'txt' | 'csv' | 'html' | 'json' | 'image' | 'folder';
  insideVault: boolean;
  sizeBytes: number;
}

export interface NoteAgentAttachResult {
  attachments: NoteAgentAttachment[];
  errors: string[];
}

// Notiz-Agent Phase 2 (Modus B): Renderer-sichtbare Run-Artefakte — bewusst ohne Pfade,
// nur opake Handles (docs/note-agent-harness-plan.md, F02).
export interface NoteAgentResultCard {
  resultId: string;
  suggestedName: string;
  kind: string;
  summary: string;
  sources: string[];
}

// Agent-Skills Stufe 1: Vault-Skill (Skills/<ordner>/SKILL.md, agentskills.io-Format).
export interface NoteAgentSkill {
  name: string;
  description: string;
  folderName: string;
  relPath: string;
  enabled: boolean;
  /** Länge des Anleitungstexts ohne Frontmatter. */
  bodyChars: number;
  /** true = der Agent bekommt nur den Anfang zu lesen (Lese-Grenze je Skill). */
  truncated: boolean;
  /** Opake, vault-gebundene Kennung für die Zeitbilanz (Skill-Referenzen, Tätigkeitsprotokoll). */
  activityId: string;
}

// Agent-Skills Stufe 2: Eintrag des kuratierten Katalogs (docs/skills/index.json).
export interface NoteAgentCatalogSkill {
  id: string;
  name: string;
  description: string;
  language: string;
  license: string;
  source: string;
  content: string; // vollständige SKILL.md — Pflicht-Vorschau vor Installation
}

export interface NoteAgentProgressEvent {
  runId: string;
  seq: number;
  skill: string;
  summary: string;
}

export interface NoteAgentDoneEvent {
  runId: string;
  ok: boolean;
  cancelled?: boolean;
  error?: string;
  text?: string;
  hitMaxIterations?: boolean;
  /** Der Lauf hielt an der Kostengrenze, der Text ist die Meldung der App dazu. */
  stoppedAtCostLimit?: boolean;
  /** Abgleich mit dem Regelwerk-Ordner. Fehlt, wenn der Vault keinen Regelordner hat. */
  rules?: import('./agentRules').AgentRulesRunStatus;
  results: NoteAgentResultCard[];
  // Webrecherche-Provenienz (nur bei aktivierter Webrecherche) — Suchen + Seitenabrufe.
  web?: {
    queries: Array<{ query: string; status: string }>;
    fetches: Array<{ url: string; title: string; status: string; partial?: boolean; browserOnly?: boolean }>;
    searchCount: number;
    fetchCount: number;
  };
  /** Im Lauf geladene Skills — für die Rückfrage nach der Referenzzeit auf der Ergebniskarte. */
  skills?: Array<{ id: string; label: string }>;
  /** Opake Vault-Kennung, an die eine dort erfragte Skill-Referenz gebunden wird. */
  vaultKey?: string;
  /** Externe Werkzeuge (MCP): was wirklich lief, inkl. Fehlversuchen (lokal, nie gesendet). */
  mcp?: McpRunProvenance;
}

/** Herkunft externer Werkzeuge eines Agent-Laufs (main/mcp/agentTools.ts, mcpProvenance). */
export interface McpRunProvenance {
  servers: Array<{ id: string; label: string; transport: 'stdio' | 'http'; sandboxed: boolean; network: boolean }>;
  calls: Array<{ server: string; tool: string; ok: boolean; ms: number; chars: number; truncated: boolean; capped?: string[]; error?: string }>;
  skipped: string[];
  blocked: Array<{ server: string; reason: string }>;
}

/** Server-Eintrag für die Oberfläche — ohne Geheimnisse und Prüfsummen (main/mcp/ipc.ts). */
export interface McpServerSummary {
  id: string;
  label: string;
  transport: 'stdio' | 'http';
  profile: 'business-central' | null;
  readOnlyConfirmed: boolean;
  catalogId: string | null;
  personalData: boolean;
  approvedTools: string[];
  /** Davon mit Rückfrage vor jedem Aufruf. */
  confirmEachCallTools: string[];
  /** Geschätzte Token aller Freigaben; null = für ältere Freigaben unbekannt. */
  approvedTokens: number | null;
  stdio?: { command: string; script: string | null; args: string[]; programDir: string; extraReadPaths: string[]; vaultRead: boolean; network: boolean; fullAccess: boolean };
  http?: { url: string; headers: Record<string, string>; secretHeaderNames: string[]; privateApproved: boolean; microsoft?: { clientId: string; tenant: string; username: string | null }; oauth?: { issuer: string; signedIn: boolean } };
}

// IPC Kommunikation
export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  children?: FileEntry[];
  fileType?: 'markdown' | 'pdf' | 'image' | 'excel' | 'word' | 'powerpoint' | 'code' | 'epub' | 'plugin';
  /** Bei fileType 'plugin' (ADR plugin-renderer-host §7): welches Renderer-Plugin/Editor die Endung
   *  beansprucht. Der FileTree öffnet damit einen plugin-editor-Tab. */
  pluginEditor?: { pluginId: string; editorId: string };
}

// PDF-Dokument
export interface PDFDocument {
  id: string;                    // Eindeutige ID (Hash des Pfads)
  path: string;                  // Relativer Pfad zur Vault-Root
  title: string;                 // Aus Dateiname
  type: 'pdf';
  createdAt: Date;
  modifiedAt: Date;
}

export interface ReMarkableDocumentSummary {
  id: string;
  name: string;
  type: 'DocumentType' | 'CollectionType';
  parent: string;
  modifiedClient: string;
}

export interface ReMarkableUsbCheckResult {
  connected: boolean;
  mode: 'usb';
  error?: string;
}

export interface ReMarkableDownloadResult {
  success: boolean;
  relativePdfPath?: string;
  alreadyExists?: boolean;
  /** false = Gerät lieferte exakt dieselben Bytes, nichts geschrieben */
  changed?: boolean;
  pageCount?: number;
  /** Seitenzahl der ersetzten Fassung (nur wenn ersetzt und lesbar) */
  previousPageCount?: number;
  error?: string;
}

export interface ReMarkableUploadResult {
  success: boolean;
  error?: string;
}

export interface ReMarkableOptimizeResult {
  success: boolean;
  relativePdfPath?: string;
  method?: 'ghostscript' | 'qpdf' | 'unchanged';
  originalSize?: number;
  optimizedSize?: number;
  error?: string;
}

export interface ReMarkableBookifyResult {
  success: boolean;
  relativePdfPath?: string;
  sourcePages?: number;
  charCount?: number;
  error?: string;
}

export interface ReMarkableUsbDebugInfoResult {
  success: boolean;
  connected: boolean;
  vendorName?: string;
  productName?: string;
  vendorId?: number;
  productId?: number;
  vendorIdHex?: string;
  productIdHex?: string;
  error?: string;
}

export type FileStatsResult =
  | { exists: true; createdAt: Date; modifiedAt: Date }
  | { exists: false }

// API Typen für IPC
export interface ElectronAPI {
  // Settings / Vault Persistenz
  getLastVault: () => Promise<string | null>;
  setLastVault: (vaultPath: string) => Promise<boolean>;

  // UI-Settings Persistenz
  loadUISettings: () => Promise<Record<string, unknown>>;
  saveUISettings: (settings: Record<string, unknown>) => Promise<boolean>;
  /** Zustand der Readwise-/LanguageTool-Schlüssel in ui-settings.json (main/uiSettingsSecrets.ts). */
  uiSecretsStatus: () => Promise<Record<'readwise' | 'languageTool', 'encrypted' | 'unreadable' | 'plaintext' | 'none'> | null>;
  /** Schlüssel ausdrücklich löschen — ein leeres Feld beim gewöhnlichen Speichern löscht nie. */
  clearUiSecret: (group: 'readwise' | 'languageTool') => Promise<boolean>;
  pruneUISettingsKeys: (keys: string[]) => Promise<boolean>;
  setMainLanguage: (lang: string) => Promise<boolean>;
  /** window.confirm über den Main, damit „Abbrechen“ in der App-Sprache steht. */
  confirmSync: (message: string) => boolean;
  alertSync: (message: string) => void;
  clipboardWriteText: (text: string) => Promise<boolean>;
  clipboardReadText: () => Promise<string>;

  // Display-/GPU-Diagnose (Beamer, AirPlay, Software-Rendering)
  getDisplayHealth: () => Promise<DisplayHealth>;
  /** Liefert eine Abmelde-Funktion zurück. */
  onDisplayHealthChanged: (callback: (health: DisplayHealth) => void) => () => void;

  // Leistungsdaten der Modell-Läufe (Token/s, Kaltstart, Zeit bis erstes Token).
  getLlmTelemetry: () => Promise<LlmRunMetrics[]>;
  /** Aufrufe aus dem Logbuch auf Platte (userData/telemetry), aufsteigend nach Zeit. */
  getLlmTelemetryRange: (range: { from: number; to: number }) => Promise<LlmRunMetrics[]>;
  /** Zeitpunkt des ältesten Aufrufs im Logbuch, null ohne Einträge. */
  getLlmTelemetryOldestAt: () => Promise<number | null>;
  onLlmTelemetryRun: (callback: (run: LlmRunMetrics) => void) => () => void;

  openVault: () => Promise<string | null>;
  selectFolderInVault: (vaultPath: string) => Promise<string | null>;
  selectVaultDirectory: () => Promise<string | null>;
  checkDirectoryEmpty: (dirPath: string) => Promise<boolean>;
  createStarterVault: (targetPath: string, language: string) => Promise<boolean>;
  createEmptyVault: (targetPath: string) => Promise<boolean>;
  readDirectory: (dirPath: string) => Promise<FileEntry[]>;
  readFile: (filePath: string) => Promise<string>;
  // Wie readFile, aber fehlende Datei → null (Sidecar-Probing ohne Error-Log)
  readFileOptional: (filePath: string) => Promise<string | null>;
  readFilesBatch: (basePath: string, relativePaths: string[]) => Promise<Record<string, string | null>>;
  readFileBinary: (filePath: string) => Promise<string>;  // Returns Base64
  writeFile: (filePath: string, content: string) => Promise<void>;
  /** Neue Datei anlegen, nie überschreiben; `exists` = Name inzwischen vergeben. */
  writeFileNew: (filePath: string, content: string) => Promise<{ success: boolean; exists?: boolean; error?: string }>;
  appendAnnotation: (vaultPath: string, relPath: string, block: string, headerIfNew: string) => Promise<{ success: boolean; relPath: string }>;
  deleteAnnotation: (vaultPath: string, relPath: string, annoId: string) => Promise<{ success: boolean; removed: boolean }>;
  deleteFile: (filePath: string) => Promise<boolean>;
  deleteFiles: (filePaths: string[]) => Promise<{ deleted: number; total: number }>;
  deleteDirectory: (dirPath: string) => Promise<boolean>;
  renameFile: (oldPath: string, newPath: string) => Promise<{ success: boolean; newPath?: string; error?: string; targetTrashed?: boolean }>;
  moveFile: (sourcePath: string, targetDir: string) => Promise<{ success: boolean; newPath?: string; error?: string; targetTrashed?: boolean }>;
  duplicateFile: (filePath: string) => Promise<{ success: boolean; newPath?: string; error?: string }>;
  showInFolder: (filePath: string) => Promise<boolean>;
  promptNewNote: () => Promise<string | null>;
  createNote: (filePath: string) => Promise<{ path: string; fileName: string; content: string }>;
  createDirectory: (dirPath: string) => Promise<boolean>;
  promptNewFolder: (basePath: string) => Promise<string | null>;
  watchDirectory: (dirPath: string, callback: (event: string, filePath: string) => void) => void;
  unwatchDirectory: () => void;
  getFileStats: (filePath: string) => Promise<FileStatsResult>;

  // Directory operations
  ensureDir: (dirPath: string) => Promise<boolean>;

  // Image Handling
  copyImageToAttachments: (vaultPath: string, sourcePath: string, imagesFolder?: string) => Promise<{
    success: boolean;
    fileName?: string;
    relativePath?: string;
    error?: string;
  }>;
  writeImageFromBase64: (vaultPath: string, base64Data: string, suggestedName: string, imagesFolder?: string) => Promise<{
    success: boolean;
    fileName?: string;
    relativePath?: string;
    error?: string;
  }>;
  /** Quelle muss in einem freigegebenen Vault liegen. Dateien von außen: copyDroppedFileToVault. */
  copyFileToVault: (vaultPath: string, sourcePath: string, targetRelDir: string) => Promise<{
    success: boolean;
    fileName?: string;
    relativePath?: string;
    error?: string;
  }>;
  /** Datei aus einem OS-Drop (echtes File-Objekt aus dataTransfer.files) in den Vault kopieren. */
  copyDroppedFileToVault: (vaultPath: string, file: File, targetRelDir: string) => Promise<{
    success: boolean;
    fileName?: string;
    relativePath?: string;
    error?: string;
  }>;
  /** Bild aus einem OS-Drop (echtes File-Objekt) in den Bilderordner kopieren. */
  copyDroppedImageToAttachments: (vaultPath: string, file: File, imagesFolder?: string) => Promise<{
    success: boolean;
    fileName?: string;
    relativePath?: string;
    error?: string;
  }>;
  readImageAsDataUrl: (imagePath: string) => Promise<{
    success: boolean;
    dataUrl?: string;
    error?: string;
  }>;
  findImageInVault: (vaultPath: string, imageName: string) => Promise<{
    success: boolean;
    path?: string | null;
    /** Mehr als eine Datei trägt diesen Namen — es wurde keine gewählt. */
    ambiguous?: number;
    error?: string;
  }>;

  // PDF Companion Support
  ensurePdfCompanion: (pdfPath: string, vaultPath: string) => Promise<{
    exists: boolean;
    path: string;
    content: string;
  }>;
  syncPdfCompanion: (oldCompanionPath: string, newPdfPath: string, vaultPath: string) => Promise<{
    success: boolean;
    oldPath?: string;
    newPath?: string;
    content?: string;
    error?: string;
  }>;

  // Graph-Daten Persistenz
  saveGraphData: (vaultPath: string, data: object) => Promise<boolean>;
  loadGraphData: (vaultPath: string) => Promise<object | null>;

  // Notes Cache für schnelles Laden
  saveNotesCache: (vaultPath: string, cache: object) => Promise<boolean>;
  loadNotesCache: (vaultPath: string) => Promise<object | null>;
  getFilesWithMtime: (vaultPath: string) => Promise<Array<{ path: string; mtime: number }>>;

  // PDF Export
  // `aiModel`: KI-Provenienz aus dem Frontmatter der Notiz. Das PDF trägt kein
  // YAML — ohne diesen Durchreicher verlöre der Export die Kennzeichnung.
  exportPDF: (defaultFileName: string, htmlContent: string, title: string, vaultPath?: string, notePath?: string, pdfStyle?: 'standard' | 'remarkable-book', aiModel?: string) => Promise<{
    success: boolean;
    path?: string;
    error?: string;
  }>;

  // Terminal
  terminalCreate: (cwd: string) => void;
  terminalWrite: (data: string) => void;
  terminalResize: (cols: number, rows: number) => void;
  terminalDestroy: () => void;
  onTerminalData: (callback: (data: string) => void) => void;
  onTerminalExit: (callback: () => void) => void;
  onTerminalError: (callback: (error: string) => void) => void;

  // Command existence check
  checkCommandExists: (command: string, args?: string[]) => Promise<{ exists: boolean }>;

  // Notifications für Reminder-System
  showNotification: (title: string, body: string, noteId?: string) => Promise<boolean>;
  onNotificationClicked: (callback: (noteId: string) => void) => void;

  // Zotero / Better BibTeX API
  zoteroCheck: () => Promise<boolean>;
  zoteroSearch: (query: string) => Promise<Array<{ item: object; citekey: string }>>;
  zoteroListCitationStyles: () => Promise<Array<{ id: string; label: string; description: string; format?: string }>>;
  zoteroFormatBibliography: (citekey: string, styleId: string, locale?: string) => Promise<string>;
  zoteroGetNotes: (citekey: string) => Promise<unknown>;

  // Semantic Scholar API
  semanticScholarSearch: (query: string, filters?: object) => Promise<{ total: number; papers: Array<object>; error?: string; retryAfterMs?: number }>;
  semanticScholarGetPaper: (paperId: string) => Promise<object | null>;
  openAlexSearch: (query: string, filters?: object) => Promise<{ total: number; papers: Array<object>; error?: string; retryAfterMs?: number; warning?: string }>;
  openAlexSaveKey: (apiKey: string) => Promise<{ success: boolean; error?: string }>;
  openAlexLoadKey: () => Promise<string | null>;
  openAlexDeleteKey: () => Promise<{ success: boolean; error?: string }>;
  openAlexSaveMailto: (mailto: string) => Promise<{ success: boolean; error?: string }>;
  openAlexLoadMailto: () => Promise<string | null>;
  openAlexDeleteMailto: () => Promise<{ success: boolean; error?: string }>;
  openAlexCheck: () => Promise<{ available: boolean; authenticated: boolean; remaining?: string; error?: string }>;

  // Bild-Generierung (image-generation-Modul, Google Nano Banana)
  imageGenSaveKey: (apiKey: string) => Promise<{ success: boolean; error?: string }>;
  imageGenLoadKey: () => Promise<string | null>;
  imageGenDeleteKey: () => Promise<{ success: boolean }>;
  imageGenerate: (params: { prompt: string; aspectRatio?: '16:9' | '4:3' | '1:1' | '3:4' | '9:16' }) => Promise<{ success: boolean; imageBase64?: string; mimeType?: string; fileExtension?: string; error?: string }>;

  // Notiz-Agent Phase 1: Kontext-Dateien für die Macher-Leiste
  noteAgentAttachDialog: () => Promise<NoteAgentAttachResult>;
  noteAgentAttachFolderDialog: () => Promise<NoteAgentAttachResult>;
  noteAgentAttachVaultFile: (vaultPath: string, relPath: string) => Promise<NoteAgentAttachResult>;
  noteAgentDetach: (id: string) => Promise<{ success: boolean }>;
  // Notiz-Agent Phase 2: Agent-Loop (Modus B)
  noteAgentRun: (params: {
    vaultPath: string;
    noteId: string;
    noteContent: string;
    instruction: string;
    model: string;
    attachmentIds: string[];
    targetFolderRel: string;
    localBackend?: 'ollama' | 'lmstudio';
    lmStudioPort?: number;
    cloud?: { model: string; provider?: 'openrouter' | 'llmbase' } | null;
    webResearch?: { enabled: boolean } | null;
    shellAccess?: boolean;
    computerAccess?: boolean;
    instructionMs?: number;
    comparisonCaseId?: string;
    /** Folgelauf: `instruction` ist die Antwort auf die letzte Nachricht dieses Laufs. */
    continueFromRunId?: string;
    planFirst?: boolean;
    /** Ergebnis nur als Notiz, Word oder Excel (shared/agentOfficeOnly.ts). */
    officeOnly?: boolean;
    /** Externe Werkzeuge (MCP): nur Server-Kennungen, alles andere liest der Main selbst. */
    mcpServers?: string[];
  }) => Promise<{ success: boolean; runId?: string; error?: string; code?: 'optin' | 'consent'; route?: import('./agentRoute').AgentRoute }>;
  noteAgentRoutePreflight: (params: { model: string; localBackend?: 'ollama' | 'lmstudio'; lmStudioPort?: number; cloud?: { model: string; provider?: 'openrouter' | 'llmbase' } | null }) => Promise<{
    success: boolean;
    route?: import('./agentRoute').AgentRoute;
    gate?: { ok: true } | { ok: false; code: 'optin' | 'consent'; error: string };
    /** Kann das Modell dieses Wegs angehängte Bilder ansehen (describe_image)? */
    imageView?: { ok: true; model: string; budget: number } | { ok: false; reason: string };
    error?: string;
  }>;
  /** Kontextfenster-Einstellung: was Ollama über das lokale Modell weiß. `local: false` = kein lokales Ollama-Modell. */
  noteAgentContextInfo: (params: { model: string }) => Promise<{
    success: boolean;
    local?: boolean;
    modelMax?: number | null;
    loaded?: { sizeBytes: number; vramBytes: number; contextLength: number | null } | null;
    totalRamBytes?: number;
    error?: string;
  }>;
  /** Speicherbild für ein lokales Modell (shared/memoryPicture.ts). `supported: false` = kein lokales Modell oder kein gemeinsamer Speicher. */
  noteAgentMemoryPicture: (params: { model: string }) => Promise<{
    success: boolean;
    supported?: boolean;
    picture?: import('./memoryPicture').MemoryPicture;
    swapUsedBytes?: number | null;
    apps?: import('./memoryPicture').ProcessGroup[];
    projectionContext?: number | null;
    reopenable?: string[];
    sizesPartial?: boolean;
    /** Welcher Speicher das Modell trägt: gemeinsamer (Apple Silicon), Grafikspeicher (NVIDIA) oder Arbeitsspeicher. */
    kind?: import('./memoryPicture').MemoryKind;
    /** Geladen und teils auf dem Prozessor gerechnet: so viel liegt nicht im Grafikspeicher. */
    offloadedBytes?: number | null;
    /** Zahl der NVIDIA-Karten, deren Speicher der Balken zusammenzählt. */
    gpuCount?: number | null;
    /** Weitere geladene Modelle im Anteil „System und Programme“. */
    otherModels?: import('./memoryPicture').OtherLoadedModel[];
    /** Bei `supported: false`: 'platform' = dieser Rechner hat gar kein Speicherbild (Intel-Mac). */
    reason?: 'platform';
    error?: string;
  }>;
  /** Platz schaffen: Programme beenden (der Main fragt selbst nach) und später wieder öffnen. */
  noteAgentMemoryReliefQuit: (params: { paths: string[]; en?: boolean }) => Promise<{ success: boolean; closed?: string[]; failed?: string[]; cancelled?: boolean; stale?: boolean; error?: string }>;
  noteAgentMemoryReliefReopen: (params: { en?: boolean }) => Promise<{ success: boolean; reopened?: string[]; skipped?: string[]; failed?: string[]; cancelled?: boolean; error?: string }>;
  noteAgentCancel: (runId: string) => Promise<{ success: boolean }>;
  /** Dazwischenreden: Hinweis an den laufenden Lauf, zugestellt vor dem nächsten Modellaufruf. */
  noteAgentInterject: (runId: string, text: string) => Promise<{ success: boolean; code?: 'not-running' | 'empty' | 'too-long' | 'too-many' | 'too-late' | 'error'; error?: string }>;
  computerControlPickApp: () => Promise<{ success: boolean; app?: { id: string; label: string; path: string }; error?: string }>;
  // Externe Werkzeuge (MCP) — Einstellungen. Speichern nur nach nativem Dialog im Main.
  mcpList: () => Promise<{ success: boolean; servers?: McpServerSummary[]; blockers?: Record<string, string>; sandbox?: { ok: boolean; reason?: string }; error?: string }>;
  mcpPickPath: (kind: 'file' | 'folder') => Promise<{ success: boolean; path?: string | null; error?: string }>;
  mcpSaveStdio: (input: { id?: string; label: string; command: string; script?: string; args?: string[]; extraReadPaths?: string[]; vaultRead?: boolean; network?: boolean; fullAccess?: boolean }) => Promise<{ success: boolean; server?: McpServerSummary; error?: string }>;
  mcpSaveHttp: (input: { id?: string; label: string; url: string; headers?: Record<string, string>; secretHeaders?: Record<string, string>; profile?: 'business-central'; microsoft?: { clientId?: string; tenant?: string }; useOAuth?: boolean; template?: string }) => Promise<{ success: boolean; server?: McpServerSummary; error?: string }>;
  mcpAddCatalog: (catalogId: string) => Promise<{ success: boolean; server?: McpServerSummary; error?: string }>;
  mcpOAuthLogin: (id: string) => Promise<{ success: boolean; server?: McpServerSummary; error?: string }>;
  mcpOAuthCancel: () => Promise<{ success: boolean }>;
  mcpOAuthLogout: (id: string) => Promise<{ success: boolean; error?: string }>;
  mcpImportConfig: () => Promise<{ success: boolean; canceled?: boolean; found?: string[]; already?: string[]; unmatched?: string[]; error?: string }>;
  mcpMsLogin: (id: string) => Promise<{ success: boolean; server?: McpServerSummary; error?: string }>;
  mcpMsCancel: () => Promise<{ success: boolean }>;
  mcpMsLogout: (id: string) => Promise<{ success: boolean; error?: string }>;
  mcpRemove: (id: string) => Promise<{ success: boolean; error?: string }>;
  mcpInspect: (id: string, vaultPath?: string) => Promise<{ success: boolean; tools?: import('./mcp').McpToolView[]; ms?: number; error?: string }>;
  mcpSetTool: (id: string, toolName: string, approved: boolean) => Promise<{ success: boolean; server?: McpServerSummary; error?: string }>;
  mcpConfirmReadOnly: (id: string, confirmed: boolean) => Promise<{ success: boolean; server?: McpServerSummary; error?: string }>;
  mcpReapprove: (id: string) => Promise<{ success: boolean; server?: McpServerSummary; error?: string }>;
  noteAgentRemember: (vaultPath: string, text: string) => Promise<{ success: boolean; relPath?: string; error?: string }>;
  noteAgentRulesStatus: (vaultPath: string) => Promise<import('./agentRules').AgentRulesFolderStatus>;
  noteAgentRulesSetFolder: (vaultPath: string, folder: string) => Promise<{ success: boolean; error?: string; status?: import('./agentRules').AgentRulesFolderStatus }>;
  noteAgentMemoryStatus: (vaultPath: string) => Promise<{ state: 'empty' | 'filled' | 'long'; relPath: string; rules: import('./agentMemoryRules').MemoryRule[]; rulesHidden: number; rulesNotInRun: number; freeLines: number }>;
  imageGenHasKey: () => Promise<boolean>;
  // Agent-Skills Stufe 1
  noteSkillsList: (vaultPath: string) => Promise<{ skills: NoteAgentSkill[]; vaultKey?: string; skipped?: { tooLarge: string[]; overLimit: number }; bodyLimit?: number; error?: string }>;
  brandGet: (vaultPath: string) => Promise<BrandStatusResult & { logoDataUrl?: string | null }>;
  brandPickLogo: () => Promise<{ success: boolean; canceled?: boolean; error?: string; token?: string; width?: number; height?: number; dataUrl?: string; suggestion?: import('./brandPalette').PaletteSuggestion }>;
  brandSave: (vaultPath: string, data: BrandSaveData, logoToken?: string) => Promise<BrandStatusResult>;
  brandSetEnabled: (vaultPath: string, enabled: boolean) => Promise<BrandStatusResult>;
  brandRemove: (vaultPath: string) => Promise<{ success: boolean; error?: string; removed?: number; keptFolder?: boolean }>;
  noteSkillsSetEnabled: (vaultPath: string, folderName: string, enabled: boolean) => Promise<{ success: boolean; error?: string }>;
  noteSkillsCreate: (vaultPath: string, name: string) => Promise<{ success: boolean; relPath?: string; folderName?: string; error?: string }>;
  noteSkillsInstallStarter: (vaultPath: string) => Promise<{ success: boolean; installed: string[]; error?: string }>;
  // Skill-Updater: `outdated` = unveränderte ältere Auslieferung, `modified` = vom Nutzer angepasst
  noteSkillsUpdates: (vaultPath: string) => Promise<{ updates: Array<{ folderName: string; state: 'outdated' | 'modified' }>; error?: string }>;
  noteSkillsUpdatePreview: (vaultPath: string, folderName: string) => Promise<{ success: boolean; preview?: { folderName: string; state: 'current' | 'outdated' | 'modified'; oldText: string; newText: string; carried: string | null }; error?: string }>;
  noteSkillsUpdateApply: (vaultPath: string, folderNames: string[], confirmedModified: string[]) => Promise<{ success: boolean; updated: string[]; needsConfirm: string[]; failed: Array<{ folderName: string; error: string }>; error?: string }>;
  // Agent-Skills Stufe 2: Katalog + Import
  noteSkillsCatalog: () => Promise<{ skills: NoteAgentCatalogSkill[]; error?: string }>;
  noteSkillsCatalogInstall: (vaultPath: string, id: string) => Promise<{ success: boolean; relPath?: string; folderName?: string; error?: string }>;
  noteSkillsImportDialog: (vaultPath: string) => Promise<{ success: boolean; cancelled?: boolean; relPath?: string; folderName?: string; includedScripts?: boolean; error?: string }>;
  noteAgentAcceptResult: (runId: string, resultId: string, timings?: { reviewMs?: number; waitingMs?: number }) => Promise<{ success: boolean; fileName?: string; relPath?: string; absPath?: string; error?: string }>;
  activityAppend: (vaultPath: string, entry: ActivityEvent) => Promise<{ success: boolean; error?: string }>;
  dayLogRead: (vaultPath: string, range?: { from: number; to: number }) => Promise<{ success: boolean; log?: { state: 'ok' | 'missing' | 'broken'; since: number | null; events: import('./dayLog').DayLogEvent[]; gaps?: import('./dayLog').DayLogGap[] }; error?: string }>;
  activitySummary: (vaultPath: string, range?: { from: number; to: number }) => Promise<{ success: boolean; summary?: ActivitySummary; error?: string }>;
  /** Alle Tätigkeits-Ereignisse des Vaults (90 Tage), ohne Inhalte — für die Messgeschichte. */
  activityEvents: (vaultPath: string) => Promise<{ success: boolean; events?: ActivityEvent[]; error?: string }>;
  activityForeground: (vaultPath: string, id: string, foregroundMs: number) => Promise<{ success: boolean; error?: string }>;
  /** Hebt die Vordergrundzeit eines Plugin-Vorgangsabschlusses an — nur anheben, nie senken. */
  activityJobForeground: (vaultPath: string, jobId: string, jobType: string, activeMs: number) => Promise<{ success: boolean; error?: string }>;
  /** Manuelle Zeitkorrektur an einem Lauf, Mail-Durchgang oder Vorgang (Nutzerangabe, nie Messung). */
  activityCorrectTime: (vaultPath: string, targetId: string, extraMs: number) => Promise<{ success: boolean; error?: string }>;
  comparisonLoad: (vaultPath: string) => Promise<{ success: boolean; data?: ComparisonData; error?: string }>;
  comparisonCreateCampaign: (vaultPath: string, params: { taskClass: string; inclusionRules: string; acceptanceDefinition: string }) => Promise<{ success: boolean; campaignId?: string; data?: ComparisonData; error?: string }>;
  comparisonCreateCase: (vaultPath: string, campaignId: string, label: string) => Promise<{ success: boolean; case?: ComparisonCase; data?: ComparisonData; error?: string }>;
  comparisonUpdateCase: (vaultPath: string, caseId: string, action: ComparisonActionInput) => Promise<{ success: boolean; data?: ComparisonData; error?: string }>;
  comparisonEndCampaign: (vaultPath: string, campaignId: string) => Promise<{ success: boolean; data?: ComparisonData; error?: string }>;
  comparisonReport: (vaultPath: string, campaignId: string) => Promise<{ success: boolean; report?: CampaignReport; error?: string }>;
  comparisonExport: (vaultPath: string, campaignId: string, format: 'md' | 'csv', labels: ExportLabels) => Promise<{ success: boolean; path?: string; cancelled?: boolean; error?: string }>;
  onActivityChanged: (callback: (payload: { vaultPath: string }) => void) => () => void;
  noteAgentDiscardResult: (runId: string, resultId: string, timings?: { reviewMs?: number; waitingMs?: number }) => Promise<{ success: boolean; error?: string }>;
  noteAgentPreviewResult: (runId: string, resultId: string) => Promise<{ success: boolean; kind?: string; binary?: boolean; text?: string; truncated?: boolean; sizeBytes?: number; error?: string }>;
  onNoteAgentProgress: (callback: (p: NoteAgentProgressEvent) => void) => void;
  onNoteAgentContext: (callback: (p: { runId: string; context: import('./contextBudget').ContextSnapshot; turns?: { used: number; max: number }; imageView?: { ok: true; model: string; budget: number } | { ok: false; reason: string } | null }) => void) => void;
  onNoteAgentDone: (callback: (p: NoteAgentDoneEvent) => void) => void;
  onNoteAgentRunEvicted: (callback: (p: { runId: string }) => void) => void;
  onNoteAgentMemorySuggestion: (callback: (p: { runId: string; text: string }) => void) => void;

  // Ollama Local AI API
  ollamaCheck: () => Promise<boolean>;
  ollamaModels: () => Promise<OllamaModelInfo[]>;
  ollamaImageModels: () => Promise<Array<{ name: string; size: number }>>;
  ollamaGenerate: (request: {
    model: string;
    prompt: string;
    action: 'translate' | 'summarize' | 'continue' | 'improve' | 'custom' | 'ocr-cleanup';
    targetLanguage?: string;
    originalText: string;
    customPrompt?: string;
    cloud?: { model: string; provider?: 'openrouter' | 'llmbase' } | null;
    contextAttachmentIds?: string[];
  }) => Promise<{
    success: boolean;
    result?: string;
    error?: string;
    model?: string;
    action?: string;
    prompt?: string;
    originalText?: string;
    targetLanguage?: string;
    customPrompt?: string;
    timestamp?: string;
  }>;
  ollamaGenerateImage: (request: {
    model: string;
    prompt: string;
    vaultPath: string;
    width?: number;
    height?: number;
    steps?: number;
  }) => Promise<{
    success: boolean;
    fileName?: string;
    relativePath?: string;
    error?: string;
  }>;
  onOllamaImageProgress: (callback: (progress: { completed: number; total: number }) => void) => void;
  ollamaPullModel: (name: string) => Promise<{ success: boolean; error?: string }>;
  ollamaDeleteModel: (name: string) => Promise<{ success: boolean; error?: string }>;
  onOllamaPullProgress: (callback: (progress: { status: string; completed?: number; total?: number }) => void) => void;

  // Ollama Embeddings für Smart Connections
  ollamaEmbeddings: (model: string, text: string) => Promise<{
    success: boolean;
    embedding?: number[];
    error?: string;
  }>;
  ollamaEmbeddingModels: () => Promise<Array<{ name: string; size: number }>>;

  // LLM-as-Judge-Reranker für Smart Connections
  ollamaRerankPair: (model: string, query: string, document: string) => Promise<{
    success: boolean;
    score?: number;
    error?: string;
  }>;

  // Ollama Chat für Notes Chat
  ollamaChat: (model: string, messages: Array<{ role: string; content: string; imageIds?: string[] }>, context: string, chatMode?: 'direct' | 'socratic' | 'grill' | 'email' | 'petrol', cloud?: { model: string; provider?: 'openrouter' | 'llmbase' } | null, contextAttachmentIds?: string[], requestId?: string, webTopics?: Array<{ text: string; clipped: boolean }>, images?: Array<{ id: string; dataBase64: string }>) => Promise<{
    success: boolean;
    response?: string;
    error?: string;
    imageDelivery?: Record<string, import('./chatImages').ChatImageDelivery>;
  }>;
  onOllamaChatChunk: (callback: (chunk: string) => void) => void;
  onOllamaChatDone: (callback: () => void) => void;
  onOllamaEmailChatChunk: (callback: (chunk: string) => void) => void;
  onOllamaEmailChatDone: (callback: () => void) => void;
  onPetrolChatChunk: (callback: (chunk: { requestId: string; delta: string }) => void) => void;
  petrolChatAbort: (requestId: string) => Promise<boolean>;
  petrolChatWeb: (params: import('./webChat').PetrolWebRequest) => Promise<{ success: boolean; result?: import('./webChat').WebChatResult; error?: string }>;
  webFetchStatsGet: () => Promise<import('./webFetchStats').WebFetchStatsSummary | null>;
  webFetchStatsClear: () => Promise<boolean>;
  petrolChatSnapshotsDrop: (scopeId: string) => Promise<boolean>;
  /** Teilmenge der Kennungen, deren eingefrorene Auszüge der Main noch hält (Codex F02). */
  petrolChatSnapshotsAlive: (scopeId: string, ids: string[]) => Promise<string[]>;
  petrolConvOpen: (vaultPath: string | null, id: string | null) => Promise<import('./petrolChat').PetrolConvOpenResult>;
  petrolConvSend: (vaultPath: string | null, id: string, req: import('./petrolChat').PetrolConvSendRequest) => Promise<import('./petrolChat').PetrolConvResult>;
  petrolConvStop: (vaultPath: string | null, id: string) => Promise<import('./petrolChat').PetrolConvResult>;
  /** Lernkarten aus einer Antwort des Gesprächs, Text und Freigabe prüft der Main (Notiz-Antworten: nur lokal oder mit 'petrol-vault'). */
  petrolConvFlashcards: (vaultPath: string | null, id: string, at: number, opts: { model: string; backend: 'ollama' | 'lm-studio'; cloud: { model: string; provider: 'openrouter' | 'llmbase' } | null }) => Promise<{ success: boolean; cards?: Array<{ front: string; back: string; topic: string }>; error?: string }>;
  /** Schalter „Notizen“: ist der Vault-Index dieses Vaults abfragbar? Nur Anzeige, der Main prüft je Frage erneut. */
  petrolVaultReady: (vaultPath: string | null) => Promise<boolean>;
  petrolConvClose: (id: string) => Promise<boolean>;
  petrolConvSearch: (vaultPath: string | null, query: string) => Promise<import('./petrolChatSearch').PetrolConvSearchResult>;
  petrolConvList: (vaultPath: string | null) => Promise<import('./petrolChat').PetrolConvListResult>;
  petrolConvImage: (vaultPath: string | null, id: string, imageId: string) => Promise<string | null>;
  petrolConvUpdate: (vaultPath: string | null, id: string, patch: { title?: string; pinned?: boolean; archived?: boolean }) => Promise<{ ok: true; storage: import('./petrolChat').PetrolChatStorageState } | { ok: false; error: string }>;
  petrolConvDelete: (vaultPath: string | null, id: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  petrolConvDeleteAll: (vaultPath: string | null) => Promise<{ ok: true } | { ok: false; error: string }>;
  onPetrolConvClosed: (callback: (e: { id: string }) => void) => void;
  onPetrolConvChanged: (callback: () => void) => void;
  onPetrolChatProgress: (callback: (p: import('./webChat').PetrolWebProgress) => void) => void;

  // Projekt-RAG: Projektordner semantisch befragen (lokal)
  projectRagStatus: (vaultPath: string, projectFolderRel: string, embedModel: string) => Promise<RagIndexStatus>;
  projectRagIndex: (vaultPath: string, projectFolderRel: string, embedModel: string) => Promise<{ success: boolean; chunkCount?: number; fileCount?: number; error?: string }>;
  onProjectRagIndexProgress: (callback: (progress: { done: number; total: number }) => void) => void;
  projectRagQuery: (vaultPath: string, projectFolderRel: string, query: string, embedModel: string, opts?: object) => Promise<RagQueryResult>;
  projectRagAnswer: (vaultPath: string, projectFolderRel: string, query: string, embedModel: string, chatModel: string, language?: 'de' | 'en') => Promise<{ success: boolean; response?: string; sources?: RetrievedChunk[]; error?: string }>;
  onProjectRagAnswerChunk: (callback: (chunk: string) => void) => void;
  onProjectRagAnswerDone: (callback: () => void) => void;
  onProjectRagAnswerSources: (callback: (sources: RetrievedChunk[]) => void) => void;
  projectRagRerankCandidates: (vaultPath: string, queryText: string, candidateFolderRels: string[], embedModel: string) => Promise<{ success: boolean; ranking: Array<{ folderRel: string; score: number | null }>; error?: string }>;
  // Vault-RAG (Phase 1)
  vaultRagStatus: (vaultPath: string) => Promise<{ success: boolean; status?: VaultRagStatusDto; error?: string }>;
  vaultRagConfigSet: (vaultPath: string, patch: Partial<VaultRagSettings>) => Promise<{ success: boolean; config?: VaultRagSettings; error?: string }>;
  vaultRagEstimate: (vaultPath: string) => Promise<{ success: boolean; estimate?: { files: number; bytes: number; chunksApprox: number }; error?: string }>;
  vaultRagBuild: (vaultPath: string) => Promise<{ success: boolean; jobId?: string; error?: string }>;
  vaultRagBuildControl: (vaultPath: string, action: 'pause' | 'resume' | 'cancel') => Promise<{ success: boolean; error?: string }>;
  vaultRagQuery: (vaultPath: string, query: string, filters: VaultQueryFiltersDto | undefined, opts: { topK?: number; minScore?: number; perFileCap?: number } | undefined, requestId: string) => Promise<VaultRagQueryResponse>;
  onVaultRagProgress: (callback: (progress: VaultBuildProgressDto) => void) => () => void;
  vaultRagAnswer: (vaultPath: string, query: string, requestId: string, language?: 'de' | 'en', options?: { ignoreTimeScope?: boolean }) => Promise<{ success: boolean; requestId?: string; kind?: string; error?: string }>;
  vaultRagAnswerCancel: (requestId: string) => Promise<{ success: boolean }>;
  vaultRagLocateSource: (vaultPath: string, ref: { fileRel: string; sourceHash: string; chunkHash: string; sourceStart: number; sourceEnd: number; startLine: number }) => Promise<{ success: boolean; result?: VaultLocateSourceResult; error?: string }>;
  onVaultRagAnswerChunk: (callback: (payload: { requestId: string; chunk: string }) => void) => () => void;
  onVaultRagAnswerDone: (callback: (payload: VaultRagAnswerDone) => void) => () => void;

  // PolyStrata: geführte Einrichtung unter Windows (main/polystrata/ipc.ts)
  llamacppProbe: () => Promise<import('./llamacppSetup').LlamaCppProbeResult | null>;
  /** Nur der Serverzustand, ohne Platte und Installation — für wiederholte Abfragen. */
  llamacppAlive: () => Promise<import('./llamacppSetup').LlamaCppProbeResult['server'] | null>;
  /** In Ollama geladene Modelle freigeben (Suchmodelle bleiben); nur auf ausdrücklichen Klick aufrufen. */
  ollamaReleaseModels: () => Promise<string[]>;
  /** `byUser` nur beim Klick: dann gibt der Main vorher in Ollama geladene Modelle frei. */
  llamacppSetup: (byUser?: boolean) => Promise<import('./llamacppSetup').LlamaCppActionResult>;
  llamacppRestart: () => Promise<import('./llamacppSetup').LlamaCppActionResult>;
  polystrataProbe: () => Promise<import('./polystrataSetup').PolystrataProbeResult | null>;
  polystrataInstall: (byUser?: boolean) => Promise<import('./polystrataSetup').PolystrataActionResult>;
  polystrataStart: (byUser?: boolean) => Promise<import('./polystrataSetup').PolystrataActionResult>;
  polystrataStatus: (port: number) => Promise<import('./polystrataStatus').PolystrataLiveStatus | null>;
  onPolystrataProgress: (callback: (progress: import('./polystrataSetup').PolystrataProgress) => void) => () => void;

  // LM Studio Local AI API (OpenAI-kompatibel)
  lmstudioCheck: (port?: number) => Promise<boolean>;
  lmstudioModels: (port?: number) => Promise<Array<{ name: string; size: number }>>;
  lmstudioModelsState: (port?: number) => Promise<import('./localServer').LocalModelsResult>;
  lmstudioGenerate: (request: {
    model: string;
    prompt: string;
    action: 'translate' | 'summarize' | 'continue' | 'improve' | 'custom' | 'ocr-cleanup';
    targetLanguage?: string;
    originalText: string;
    customPrompt?: string;
    port?: number;
    contextAttachmentIds?: string[];
  }) => Promise<{
    success: boolean;
    result?: string;
    error?: string;
    model?: string;
    action?: string;
    prompt?: string;
    originalText?: string;
    targetLanguage?: string;
    customPrompt?: string;
    timestamp?: string;
  }>;
  lmstudioChat: (model: string, messages: Array<{ role: string; content: string; imageIds?: string[] }>, context: string, chatMode?: 'direct' | 'socratic' | 'grill' | 'petrol', port?: number, contextAttachmentIds?: string[], requestId?: string, webTopics?: Array<{ text: string; clipped: boolean }>, images?: Array<{ id: string; dataBase64: string }>) => Promise<{
    success: boolean;
    response?: string;
    error?: string;
    imageDelivery?: Record<string, import('./chatImages').ChatImageDelivery>;
  }>;
  lmstudioEmbeddings: (model: string, text: string, port?: number) => Promise<{
    success: boolean;
    embedding?: number[];
    error?: string;
  }>;
  lmstudioEmbeddingModels: (port?: number) => Promise<Array<{ name: string; size: number }>>;

  // Wikilink Stripping
  stripWikilinksInFolder: (folderPath: string, vaultPath: string) => Promise<{
    success: boolean;
    filesProcessed?: number;
    filesModified?: number;
    wikilinksRemoved?: number;
    error?: string;
  }>;

  // Voice / Whisper STT
  voiceCheckWhisper: (command: string) => Promise<{
    available: boolean;
    command: string | null;
    binary: string | null;
    error?: string;
  }>;
  voiceTranscribe: (audio: ArrayBuffer, extension: string, opts: { command: string; model: string; language: string }) => Promise<{
    success: boolean;
    text?: string;
    error?: string;
  }>;

  // Voice / ElevenLabs TTS
  elevenlabsSaveKey: (apiKey: string) => Promise<{ success: boolean; error?: string }>;
  elevenlabsLoadKey: () => Promise<string | null>;
  elevenlabsDeleteKey: () => Promise<{ success: boolean }>;
  elevenlabsListVoices: () => Promise<{
    success: boolean;
    voices?: Array<{ voice_id: string; name: string; labels?: Record<string, string>; category?: string }>;
    error?: string;
  }>;
  elevenlabsSynthesize: (params: { text: string; voiceId: string; modelId: string; stability: number; similarity: number }) => Promise<{
    success: boolean;
    audio?: ArrayBuffer;
    error?: string;
  }>;
  elevenlabsExportMp3: (params: { text: string; defaultFileName: string; voiceId: string; modelId: string; stability: number; similarity: number }) => Promise<{
    success: boolean;
    path?: string;
    chars?: number;
    canceled?: boolean;
    error?: string;
  }>;

  // Docling PDF Extraction API
  doclingCheck: (baseUrl?: string) => Promise<{
    available: boolean;
    version?: string;
  }>;
  doclingConvertPdf: (pdfPath: string, baseUrl?: string, options?: DoclingOptions) => Promise<{
    success: boolean;
    content?: string;
    sourceFile?: string;
    error?: string;
  }>;

  // Vision OCR (Ollama Vision Models)
  visionOcrModels: () => Promise<{ name: string; size: number }[]>;
  petrolChatImageOcr: (requestId: string, images: Array<{ id: string; dataBase64: string }>) => Promise<{
    success: boolean
    error?: string
    results: Array<{ id: string; text: string; error?: string; incomplete?: boolean }>
  }>
  petrolChatImageOcrAbort: (requestId: string) => Promise<boolean>
  visionOcrExtractPage: (base64Image: string, model: string, pageNum: number) => Promise<{
    success: boolean;
    content: string;
    error?: string;
    /** Das Modell wiederholte die Seite; die Wiederholung wurde abgeschnitten. */
    repeated?: boolean;
    /** Ausgabegrenze erreicht ohne erkennbare Wiederholung — Seite evtl. unvollständig. */
    incomplete?: boolean;
  }>;

  // Readwise Integration API
  readwiseCheck: (apiKey: string) => Promise<{ available: boolean }>;
  readwiseSync: (apiKey: string, syncFolder: string, vaultPath: string, lastSyncedAt?: string, syncCategories?: Record<string, boolean>) => Promise<{
    success: boolean;
    stats?: { new: number; updated: number; total: number };
    syncedFiles?: string[];
    error?: string;
  }>;
  onReadwiseSyncProgress: (callback: (progress: { current: number; total: number; status: string; title?: string }) => void) => void;

  // LanguageTool Grammar/Spell Check API
  languagetoolCheck: (mode?: 'local' | 'api', localUrl?: string, apiKey?: string) => Promise<{
    available: boolean;
  }>;
  languagetoolAnalyze: (text: string, language?: string, mode?: 'local' | 'api', localUrl?: string, apiUsername?: string, apiKey?: string) => Promise<{
    success: boolean;
    matches?: LanguageToolMatch[];
    detectedLanguage?: string;
    error?: string;
  }>;

  // Custom Logo
  selectCustomLogo: () => Promise<string | null>;
  removeCustomLogo: () => Promise<boolean>;

  // Update-Checker & What's New
  getAppVersion: () => Promise<string>;
  getSystemMemory: () => Promise<{ totalGB: number; freeGB: number; cpus: number }>;
  /** MINDGRAPH_DISABLE_UPDATE_CHECK gesetzt: Prüfung und Download sind im Main gesperrt. */
  updateCheckDisabledByAdmin: boolean;
  getWhatsNewContent: (version: string) => Promise<string | null>;
  // Update auf Befehl (main/update/ipc.ts, shared/updateFlow.ts)
  updateGetState: () => Promise<{ state: UpdateState; pendingOpen: boolean }>;
  updateCheck: (source: 'startup' | 'manual') => Promise<UpdateState>;
  updateDownload: () => Promise<boolean>;
  updateInstall: () => Promise<boolean>;
  updateOpenAck: () => Promise<boolean>;
  onUpdateState: (callback: (state: UpdateState) => void) => () => void;
  onUpdateOpen: (callback: () => void) => () => void;
  /** Nur in der Entwicklungsfassung. */
  updateDevSimulate?: (phase: string, patch?: Partial<UpdateState>) => Promise<boolean>;
  updateDevMenuClick?: () => Promise<boolean>;

  // Quiz / Spaced Repetition
  quizGenerateQuestions: (model: string, content: string, count: number, sourcePath: string, cloud?: { model: string; provider?: 'openrouter' | 'llmbase' } | null) => Promise<{
    success: boolean;
    questions?: QuizQuestion[];
    error?: string;
  }>;
  quizEvaluateAnswer: (model: string, question: string, expectedAnswer: string, userAnswer: string, cloud?: { model: string; provider?: 'openrouter' | 'llmbase' } | null) => Promise<{
    success: boolean;
    score?: number;
    feedback?: string;
    correct?: boolean;
    error?: string;
  }>;
  quizAnalyzeResults: (model: string, results: QuizResult[], questions: QuizQuestion[], cloud?: { model: string; provider?: 'openrouter' | 'llmbase' } | null) => Promise<{
    success: boolean;
    analysis?: QuizAnalysis;
    error?: string;
  }>;
  flashcardsGenerate: (model: string, content: string, count: number, sourcePath: string, cloud?: { model: string; provider?: 'openrouter' | 'llmbase' } | null) => Promise<{
    success: boolean;
    cards?: { front: string; back: string; topic: string }[];
    error?: string;
  }>;
  onQuizProgress: (callback: (progress: { current: number; total: number; status: string }) => void) => void;

  // Learning Progress Persistence
  saveLearningProgress: (vaultPath: string, progress: Record<string, LearningProgress>) => Promise<boolean>;
  loadLearningProgress: (vaultPath: string) => Promise<Record<string, LearningProgress> | null>;

  // Flashcards Persistence
  flashcardsLoad: (vaultPath: string) => Promise<Flashcard[] | null>;
  flashcardsSave: (vaultPath: string, flashcards: Flashcard[]) => Promise<boolean>;

  // Anki Import
  importAnki: (vaultPath: string) => Promise<{
    success: boolean
    canceled?: boolean
    cards?: Flashcard[]
    mediaCount?: number
    deckNames?: string[]
    cardCount?: number
    error?: string
  }>;

  // Study Statistics Persistence
  studyStatsLoad: (vaultPath: string) => Promise<StudyStatsData | null>;
  studyStatsSave: (vaultPath: string, data: StudyStatsData) => Promise<boolean>;

  // Sync
  syncSetup: (vaultPath: string, passphrase: string, relayUrl: string, autoSyncInterval?: number, activationCode?: string) => Promise<{ vaultId: string }>;
  syncJoin: (vaultPath: string, vaultId: string, passphrase: string, relayUrl: string, autoSyncInterval?: number, activationCode?: string) => Promise<boolean>;
  syncNow: (force?: boolean) => Promise<SyncResult>;
  syncDisable: () => Promise<boolean>;
  syncSetAutoSync: (intervalSeconds: number) => Promise<boolean>;
  syncStatus: () => Promise<{
    status: SyncProgress['status'];
    vaultId: string;
    connected: boolean;
    lastSyncTime: number | null;
  }>;
  syncSavePassphrase: (passphrase: string) => Promise<SecretStorageResult>;
  syncLoadPassphrase: () => Promise<string | null>;
  syncRestore: (vaultPath: string, vaultId: string, relayUrl: string, autoSyncInterval?: number) => Promise<SyncRestoreResult>;
  syncSetExcludeConfig: (config: { folders: string[]; extensions: string[] }) => Promise<boolean>;
  syncGetDeletedFiles: () => Promise<DeletedFileInfo[]>;
  syncRestoreFile: (filePath: string) => Promise<boolean>;
  onSyncProgress: (callback: (data: SyncProgress) => void) => void;
  onSyncLog: (callback: (entry: Omit<SyncLogEntry, 'timestamp'>) => void) => void;

  // Email Integration
  emailConnect: (account: EmailAccount) => Promise<{ success: boolean; error?: string }>;
  emailListFolders: (account: EmailAccount) => Promise<{ success: boolean; folders: EmailFolder[]; error?: string }>;
  emailMove: (payload: { accountId: string; host: string; port: number; user: string; tls: boolean; sourceFolder: string; uid: number; destinationFolder: string; messageId?: string }) => Promise<{ success: boolean; newUid?: number; destinationFolder?: string; error?: string }>;
  emailFetch: (vaultPath: string, accounts: Array<EmailAccount & { folder?: string }>, maxPerAccount: number, mode?: EmailFetchMode) => Promise<EmailFetchResult>;
  emailSetFlags: (payload: { accountId: string; host: string; port: number; user: string; tls: boolean; folder: string; uid: number; add?: string[]; remove?: string[] }) => Promise<{ success: boolean; error?: string }>;
  emailStageForwardAttachments: (payload: { accountId: string; host: string; port: number; user: string; tls: boolean; folder: string; uid: number }) => Promise<{ success: boolean; attachments?: ComposeAttachment[]; skipped?: string[]; error?: string }>;
  emailDiscardStagedAttachments: (paths: string[]) => Promise<{ success: boolean; removed: number }>;
  /** Lokale Kopien entfernen (mit Grabstein, damit sie nicht vom Zweitgerät zurückkommen). */
  emailDeleteLocal: (vaultPath: string, ids: string[]) => Promise<{ success: boolean; removed: number; error?: string }>;
  emailAnalyze: (vaultPath: string, model: string, emailIds?: string[], lowPowerMode?: boolean, cloud?: { model: string; provider?: 'openrouter' | 'llmbase' } | null) => Promise<{ success: boolean; analyzed: number; failed?: number; total?: number; lastError?: string | null; error?: string }>;
  emailRelevanceConfigLoad: (vaultPath: string) => Promise<{ success: boolean; config?: RelevanceConfig; hasBlock?: boolean; notePath?: string; error?: string }>;
  emailRelevanceConfigSave: (vaultPath: string, config: RelevanceConfig) => Promise<{ success: boolean; notePath?: string; error?: string }>;
  emailLoad: (vaultPath: string) => Promise<EmailStoreLoadResult | null>;
  /** Einzeländerungen an der Mailliste ablegen. Die ganze Liste wird nie geschickt. */
  emailApply: (vaultPath: string, ops: EmailStoreOp[]) => Promise<EmailStoreApplyResult>;
  emailContactsLoad: (vaultPath: string) => Promise<SavedEmailContact[]>;
  emailSavePassword: (accountId: string, password: string) => Promise<boolean>;
  emailLoadPassword: (accountId: string) => Promise<string | null>;
  /** Microsoft 365: Anmeldung im Systembrowser. Gibt nie eine Zugangsmarke zurück. */
  /** Verschiebt alle gespeicherten Microsoft-Anmeldungen dieses Geräts in einen Sicherungsordner (Ausweg bei unlesbarer Ablage). */
  emailMicrosoftResetStorage: () => Promise<{ success: true; movedFiles: number } | { success: false; error: string; errorCode: string }>;
  emailMicrosoftLogin: (options?: { clientId?: string; tenant?: string; expectedAccountId?: string }) => Promise<
    | { success: true; account: { id: string; username: string; displayName?: string }; status: MicrosoftMailStatus }
    | { success: false; error: string; errorCode: string }
  >;
  /** Bricht eine laufende Anmeldung ab (z.B. Browser ohne Anmeldung geschlossen). */
  emailMicrosoftCancelLogin: () => Promise<{ success: true }>;
  emailMicrosoftStatus: (accountId: string) => Promise<{ success: true; status: MicrosoftMailStatus } | { success: false; error: string; errorCode: string }>;
  emailMicrosoftLogout: (accountId: string) => Promise<{ success: true } | { success: false; error: string; errorCode: string }>;
  // OpenRouter Cloud-Backend
  openrouterSaveKey: (apiKey: string) => Promise<{ success: boolean; hasKey?: boolean; error?: string }>;
  openrouterHasKey: () => Promise<boolean>;
  openrouterClearKey: () => Promise<{ success: boolean }>;
  openrouterListModels: () => Promise<{ success: boolean; models: Array<{ id: string; name: string; contextLength?: number; promptPrice?: string; completionPrice?: string; pricing?: import('./llmCost').ModelPricing }>; error?: string }>;
  openrouterTest: (model: string) => Promise<{ success: boolean; reply?: string; error?: string }>;
  // LLMBase Cloud-Backend (EU/DSGVO)
  llmbaseSaveKey: (apiKey: string) => Promise<{ success: boolean; hasKey?: boolean; error?: string }>;
  llmbaseHasKey: () => Promise<boolean>;
  llmbaseClearKey: () => Promise<{ success: boolean }>;
  llmbaseListModels: () => Promise<{ success: boolean; models: Array<{ id: string; name: string; contextLength?: number; promptPrice?: string; completionPrice?: string; pricing?: import('./llmCost').ModelPricing }>; error?: string }>;
  llmbaseTest: (model: string) => Promise<{ success: boolean; reply?: string; error?: string }>;

  // Webrecherche (Opt-in) — Provider-Config + API-Keys liegen Main-seitig (0d), pro Provider.
  webResearchLoadConfig: () => Promise<{ provider: 'tavily' | 'searxng' | 'linkup'; searxngUrl: string; approvedPrivateOrigin?: string; hasTavilyKey: boolean; hasLinkupKey: boolean }>;
  webResearchSaveConfig: (input: { provider?: 'tavily' | 'searxng' | 'linkup'; searxngUrl?: string }) => Promise<{ success: boolean; config?: { provider: 'tavily' | 'searxng' | 'linkup'; searxngUrl: string }; error?: string }>;
  webResearchSaveKey: (provider: 'tavily' | 'linkup', apiKey: string) => Promise<{ success: boolean; hasKey?: boolean; error?: string }>;
  webResearchHasKey: (provider: 'tavily' | 'linkup') => Promise<boolean>;
  webResearchClearKey: (provider: 'tavily' | 'linkup') => Promise<{ success: boolean; error?: string }>;
  webResearchTest: () => Promise<{ success: boolean; count?: number; error?: string }>;
  onEmailFetchProgress: (callback: (progress: { current: number; total: number; status: string }) => void) => void;
  onEmailAnalysisProgress: (callback: (progress: { current: number; total: number }) => void) => void;
  emailSetup: (vaultPath: string, inboxFolderName?: string) => Promise<{ success: boolean; folderPath?: string; instructionPath?: string; error?: string }>;
  emailCreateNote: (vaultPath: string, email: EmailMessage, inboxFolderName?: string) => Promise<{ success: boolean; path?: string; alreadyExists?: boolean; error?: string }>;
  emailSend: (composeData: object) => Promise<EmailSendResult>;
  emailSelectSignatureImage: (vaultPath: string) => Promise<{ success: boolean; path?: string; dataUrl?: string; error?: string }>;
  emailLoadSignatureImage: (imagePath: string) => Promise<string | null>;

  // Apple Reminders (macOS)
  platform: string;
  createAppleReminder: (options: { title: string; notes?: string; dueDate?: string; dueTime?: string; list?: string }) => Promise<{ success: boolean; error?: string }>;

  // Apple Calendar (macOS)
  calendarGetEvents: (startDate: string, endDate: string) => Promise<{ success: boolean; events: CalendarEvent[]; error?: string; needsPermission?: boolean; neverAsked?: boolean }>;
  calendarCreateEvent: (params: { title: string; startIso: string; durationMinutes: number; notes?: string; location?: string; url?: string; reminderMinutes?: number[] ; allDay?: boolean; endDate?: string }) => Promise<{ success: boolean; eventId?: string; error?: string; needsPermission?: boolean }>;
  calendarSaveIcs: (draft: CalendarEventDraft, reminderMinutes?: number[]) => Promise<{ success: boolean; path?: string; canceled?: boolean; error?: string }>;
  emailExtractEvent: (payload: { model: string; cloud?: { model: string; provider?: 'openrouter' | 'llmbase' } | null; subject: string; body: string; from?: string; todayIso: string }) => Promise<{ success: boolean; draft?: CalendarEventDraft; problems?: Array<{ field: string; message: string }>; noEvent?: boolean; error?: string }>;
  calendarRequestAccess: () => Promise<{ success: boolean; status: 'granted' | 'alreadyGranted' | 'denied' | 'deniedPersistent' | 'unsupported' | 'error' | 'unknown'; error?: string; raw?: string }>;

  // reMarkable (USB)

  // edoobox Agent: vollständig nach src/plugins/edoobox/ migriert (Aufruf via edooboxClient) —
  // inkl. Formular-Import + IQ-/Anwesenheitsliste-DOCX (Phase 2). Datentypen (EdooboxImportResult,
  // IqReportData, AttendanceListData) bleiben hier, der Renderer nutzt sie weiter.

  // Antares CS: migriert nach src/plugins/antares/ — Aufruf via pluginInvoke('antares', actionId, payload).
  // Die Antares-Datentypen (AntaresEntleiher/VerleihRow/Lizenz/DashboardCounts) bleiben hier (Renderer nutzt sie).

  // Marketing (WordPress + Imagen): nach src/plugins/edoobox/ migriert (Aufruf via edooboxClient,
  // bytes-basierter Bild-Flow). Keine electronAPI-Methoden mehr (Phase 2b).

  // Office-Formate
  officeParseExcel: (filePath: string) => Promise<{ success: boolean; data?: ExcelData; error?: string }>;
  officeExcelToMarkdown: (filePath: string, sheetName?: string) => Promise<{ success: boolean; markdown?: string; error?: string }>;
  officeParseDocx: (filePath: string) => Promise<{ success: boolean; data?: WordData; error?: string }>;
  officeImportDocx: (vaultPath: string, sourcePath: string, targetFolder?: string) => Promise<{ success: boolean; relativePath?: string; error?: string }>;
  officeExportDocx: (markdownContent: string, suggestedName: string) => Promise<{ success: boolean; filePath?: string; canceled?: boolean; error?: string }>;
  officeParsePptx: (filePath: string) => Promise<{ success: boolean; data?: PowerPointData; error?: string }>;
  officeImportPptx: (vaultPath: string, sourcePath: string, targetFolder?: string) => Promise<{ success: boolean; relativePath?: string; error?: string }>;

  // Vault Settings
  loadVaultSettings: (vaultPath: string) => Promise<Record<string, unknown> | null>;
  saveVaultSettings: (vaultPath: string, settings: object) => Promise<boolean>;

  // Embeddings Cache
  saveEmbeddingsCache: (vaultPath: string, model: string, cache: object) => Promise<boolean>;
  loadEmbeddingsCache: (vaultPath: string, model: string) => Promise<object | null>;

  // External
  /** true = an die OS-Shell übergeben (nur http/https/mailto, siehe open-external in main/index.ts). */
  openExternal: (url: string) => Promise<boolean>;

  // Email attachments
  emailSelectAttachments: () => Promise<ComposeAttachment[]>;
  emailFetchAttachments: (payload: { accountId: string; host: string; port: number; user: string; tls: boolean; folder: string; uid: number }) => Promise<{ success: boolean; attachments?: Array<{ filename: string; contentType: string; size: number; contentBase64: string | null; tooLarge: boolean }>; error?: string }>;
  emailSaveAttachment: (filename: string, contentBase64: string) => Promise<{ success: boolean; path?: string; canceled?: boolean; error?: string }>;

  // Transport (Quick Capture)
  transportGetConfig: () => Promise<{ vaultPath: string | null; transport: { destinations: { label: string; folder: string }[]; predefinedTags: string[]; defaultDestinationIndex: number } | null }>;
  transportListVaultSubdirs: () => Promise<string[]>;
  transportSaveNote: (data: { title: string; category: string; tags: string[]; content: string; destinationFolder: string }) => Promise<{ success: boolean; relativePath?: string; error?: string }>;
  transportZettelContext: (preferredFolder?: string) => Promise<{ zettelFolder: string | null; tags: string[] }>;
  zettelSuggestMeta: (request: { model: string; title?: string; quote?: string; thought?: string; candidateTags?: string[] }) =>
    Promise<{ success: boolean; tags?: string[]; emojis?: string; error?: string; model?: string }>;
  transportSaveZettel: (data: { title: string; emojis: string; quote: string; thought: string; source: string; tags: string[]; destinationFolder: string }) =>
    Promise<{ success: boolean; relativePath?: string; error?: string }>;
  transportOpenInMain: (relativePath: string) => Promise<void>;
  transportClose: () => Promise<void>;
  transportShow: () => Promise<void>;
  transportUpdateShortcut: (shortcut: string) => Promise<{ success: boolean; error?: string }>;
  openInVSCode: (absolutePath: string) => Promise<{ success: boolean; error?: string }>;
  htmlPreviewExport: (vaultPath: string, relativePath: string, format: 'pdf' | 'epub') =>
    Promise<{ success: boolean; path?: string; error?: string; warning?: string; canceled?: boolean }>;
  openPath: (absolutePath: string) => Promise<{ success: boolean; error?: string }>;
  onAiActionProgress: (callback: (progress: { action: string; current: number; total: number }) => void) => () => void;
  tasksUpdateLine: (data: {
    vaultPath: string;
    relativePath: string;
    lineIndex: number;
    expectedOldLine: string;
    newLine: string;
  }) => Promise<{ success: boolean; error?: string }>;
  tasksCreate: (data: {
    vaultPath: string;
    relativePath: string;
    taskLine: string;
  }) => Promise<{ success: boolean; relativePath?: string; error?: string }>;
  tasksSuggestTags: (request: {
    model: string;
    taskText: string;
    noteTitle?: string;
    candidateTags?: string[];
    existingTags?: string[];
  }) => Promise<{ success: boolean; tags?: string[]; model?: string; error?: string }>;
  onTransportNoteCreated: (callback: (data: { relativePath: string }) => void) => void;
  onTransportOpenNote: (callback: (relativePath: string) => void) => void;
  onTransportWindowShown: (callback: () => void) => void;

  // Telegram Bot
  telegramSaveToken: (token: string) => Promise<boolean>;
  telegramHasToken: () => Promise<boolean>;
  telegramUpdateConfig: (config: {
    ollamaModel?: string;
    excludedFolders?: string[];
    includeEmails?: boolean;
    includeOverdue?: boolean;
    allowedChatIds?: string[];
    priorityFolders?: string[];
    agentEnabled?: boolean;
    agentInboxFolder?: string;
    agentMaxIterations?: number;
    agentAllowedTools?: string[];
    agentConfirmTools?: string[];
    projectsRootFolder?: string;
    projectRagEmbeddingModel?: string;
  }) => Promise<boolean>;
  telegramStart: () => Promise<{ success: boolean; error?: string; alreadyRunning?: boolean }>;
  telegramStop: () => Promise<{ success: boolean; alreadyStopped?: boolean }>;
  telegramStatus: () => Promise<{ active: boolean }>;

  // Agent Memory (persistente Fakten für den Telegram-Agenten)
  agentMemoryLoad: () => Promise<{ entries: Array<{ id: string; key: string; value: string }> }>;
  agentMemorySave: (store: { entries: Array<{ id: string; key: string; value: string }> }) => Promise<boolean>;

  // Scheduler (zeitgesteuerte Read-Only-Aktionen)
  schedulerLoad: () => Promise<{ enabled: boolean; rules: Array<{ id: string; enabled: boolean; action: string; hour: number; minute: number; weekdays: number[]; label?: string }> }>;
  schedulerSave: (config: { enabled: boolean; rules: Array<{ id: string; enabled: boolean; action: string; hour: number; minute: number; weekdays: number[]; label?: string }> }) => Promise<boolean>;
  schedulerStart: () => Promise<boolean>;
  schedulerStop: () => Promise<boolean>;
  schedulerStatus: () => Promise<{ running: boolean; enabled: boolean; rules: Array<{ id: string; enabled: boolean; action: string; hour: number; minute: number; weekdays: number[]; label?: string }> }>;

  // Brain (lokales Tagesgedächtnis)
  brainConsolidateDay: (input: BrainConsolidateInput) => Promise<BrainConsolidateResult>;

  // E-Mail Markdown-Vorschau
  emailRenderHtml: (body: string, inlineImages?: Array<{ inlineId: string; path: string; width?: number }>) => Promise<string>;
  /** Abgelegte oder eingefügte Dateien in die Zwischenablage des Schreibfensters kopieren.
   *  Bilder (PNG/JPEG/GIF/WebP) kommen mit `inlineId` zurück. */
  emailStageComposeFiles: (files: Array<{ name: string; data: Uint8Array }>) => Promise<{ success: boolean; attachments: ComposeAttachment[]; skipped: string[]; error?: string }>;

  // Workflow Canvas
  workflowLoad: (vaultPath: string) => Promise<import('./workflow/model').WorkflowFile | null>;
  workflowSave: (vaultPath: string, file: import('./workflow/model').WorkflowFile) => Promise<{ success: boolean; error?: string }>;
  workflowRun: (payload: import('./workflow/model').WorkflowRunPayload) => Promise<import('./workflow/model').WorkflowRun>;
  workflowRunsList: (vaultPath: string, opts?: { workflowId?: string; limit?: number }) => Promise<{ success: boolean; error?: string; runs: import('./workflow/runRecord').RunRecordSummary[]; oldest: string | null; more: boolean }>;
  workflowRunRecord: (vaultPath: string, runId: string) => Promise<{ success: boolean; error?: string; record: import('./workflow/runRecord').RunRecord | null }>;
  workflowPendingList: (vaultPath: string, opts?: { workflowId?: string }) => Promise<{ success: boolean; error?: string; pending: Array<{ runId: string; workflowId: string; workflowName: string; trigger: import('./workflow/model').WorkflowRunTrigger; label: string; pausedAt: string; expiresAt: string }> }>;
  workflowPendingGet: (vaultPath: string, runId: string) => Promise<{ success: boolean; error?: string; run: import('./workflow/model').WorkflowRun | null }>;
  webhookTargetsList: () => Promise<{ success: boolean; error?: string; targets: import('./webhookTargets').WebhookTargetView[] }>;
  webhookTargetAdd: (input: import('./webhookTargets').WebhookTargetInput) => Promise<{ success: boolean; error?: string; target?: import('./webhookTargets').WebhookTargetView }>;
  webhookTargetRemove: (id: string) => Promise<{ success: boolean; error?: string }>;
  workflowResume: (req: { vaultPath: string; runId: string; decision: 'approve' | 'reject'; editedText?: string; models?: { selected: string; overrides: Record<string, string> }; features?: Record<string, boolean>; projectsFolderRel?: string }) => Promise<{ success: boolean; error?: string; run?: import('./workflow/model').WorkflowRun }>;

  // Plugin-Transport
  pluginInvoke: (pluginId: string, actionId: string, payload?: unknown) => Promise<import('./plugins/transport').PluginInvokeResult>;
  pluginList: () => Promise<import('./plugins/transport').PluginInvokeResult>;
  pluginSetEnabled: (pluginId: string, enabled: boolean) => Promise<import('./plugins/transport').PluginInvokeResult>;
  pluginInstall: () => Promise<{ ok: boolean; data?: { id: string; version: string; idempotent: boolean }; error?: string; code?: string; canceled?: boolean; restartRequired?: boolean }>;
  pluginInstallFromGithub: (repo: string, tag?: string) => Promise<{ ok: boolean; data?: { id: string; version: string; idempotent: boolean }; error?: string; code?: string; restartRequired?: boolean }>;
  pluginUninstall: (pluginId: string) => Promise<{ ok: boolean; error?: string }>;
  pluginInstallErrors: () => Promise<{ ok: boolean; data?: Array<{ id: string; version: string; code: string; message: string }>; error?: string }>;
  pluginInstalled: () => Promise<{ ok: boolean; data?: Array<{ id: string; version: string; activation: string; readiness: string | null; error: string | null }>; error?: string }>;
  pluginCheckUpdates: () => Promise<{ ok: boolean; data?: Array<{ id: string; repo: string; current: string; latest: string; hasUpdate: boolean }>; error?: string }>;
  pluginCatalog: () => Promise<{ ok: boolean; data?: Array<{ id: string; name: string; repo: string; description?: string; author?: string; category?: string; tag?: string }>; error?: string; code?: string }>;
  pluginWidgets: () => Promise<import('./plugins/widget').WidgetListResult>;
  pluginWidgetData: (instanceId: string) => Promise<import('./plugins/widget').WidgetDataResult>;
  onPluginWidgetsChanged: (callback: () => void) => () => void;
  // Renderer-Plugin-Host (ADR plugin-renderer-host §5.3/§6): byte-freie Liste + Serve der verifizierten
  // Bytes (Blob-Import) + capability-gated Vault-Bridge + Lifecycle-Push + Aktivierungs-Ack (F06).
  pluginRenderers: () => Promise<import('./plugins/renderer').RendererListResult>;
  pluginRendererEntry: (pluginId: string) => Promise<import('./plugins/renderer').RendererServeResult>;
  pluginHost: (rendererInstanceId: string, op: string, args: unknown[]) => Promise<import('./plugins/renderer').RendererHostOpResult>;
  onPluginRenderersChanged: (callback: () => void) => () => void;
  pluginRendererActivated: (ack: import('./plugins/renderer').RendererActivateAck) => Promise<{ ok: boolean }>;
  // Gerichteter Teardown (ADR §5.2/§5.5, F15/F16): Main fordert den Teardown EINER instanceId an, der
  // Renderer disposed (Mounts + module.deactivate + Styles + Blob) und ackt den §5.5-Ausgang zurück.
  onPluginRendererTeardown: (callback: (rendererInstanceId: string) => void) => () => void;
  pluginRendererTornDown: (ack: import('./plugins/renderer').RendererTeardownAck) => Promise<{ ok: boolean }>;

  // Projekt-Status-Crystallizer
  projectStatusDiscover: (vaultPath: string, projectsFolderRel: string) => Promise<{ success: boolean; projects?: DiscoveredProject[]; error?: string }>;
  projectStatusMark: (vaultPath: string, projectFolderRel: string, keywords: string[], priority: 'high' | 'med' | 'low') => Promise<{ success: boolean; statusFilePath?: string; error?: string }>;
  projectStatusSuggestKeywords: (vaultPath: string, projectFolderRel: string) => Promise<{ success: boolean; keywords?: string[]; error?: string }>;
  projectStatusCrystallize: (input: ProjectStatusCrystallizeInput) => Promise<ProjectStatusResult>;
  projectStatusCleanup: (vaultPath: string, filePath: string, refsToRemove: string[], language: 'de' | 'en') => Promise<{ success: boolean; removedLineCount?: number; remainingFindings?: LintFinding[]; error?: string }>;
  projectStatusDeleteDraft: (vaultPath: string, filePath: string) => Promise<{ success: boolean; error?: string }>;
  projectStatusSetStatus: (vaultPath: string, projectFolderRel: string, status: 'active' | 'done') => Promise<{ success: boolean; error?: string }>;
  projectStatusGenerateSynonyms: (vaultPath: string, projectFolderRel: string, model: string) => Promise<{ success: boolean; cache?: ProjectSynonymCache; error?: string }>;
  projectStatusLoadSynonyms: (vaultPath: string, projectFolderRel: string) => Promise<{ success: boolean; cache?: ProjectSynonymCache | null; error?: string }>;
}

// Brain (lokales Tagesgedächtnis — Phase 1)
export interface BrainSensorNote {
  title: string;
  path: string;
  tags: string[];
  events: { opened: number; updated: number; created: boolean };
}

export interface BrainSensorTasks {
  completed: number;
  /** false: kein lesbares Tagesprotokoll — `completed` ist dann unbekannt, nicht 0. Fehlt = bekannt. */
  completedKnown?: boolean
  created: number;
  examples: string[];
}

export interface BrainSensorEmail {
  from: string;
  subject: string;
  relevance: number;
  needsReply: boolean;
}

export interface BrainSensorEmails {
  received: number;
  replied: number;
  topRelevant: BrainSensorEmail[];
}

export interface BrainSensorJournal {
  title: string;
  path: string;
  excerpt: string;  // Body ohne Frontmatter, gekürzt auf ~2000 Zeichen
}

export interface BrainSensors {
  notes: BrainSensorNote[];
  tasks: BrainSensorTasks;
  emails: BrainSensorEmails;
  journal?: BrainSensorJournal;
}

export interface BrainConsolidateInput {
  vaultPath: string;
  folderPath: string;          // Relativer Pfad im Vault, z.B. '800 - 🧠 brain'
  date: string;
  generatedAtIso: string;
  model: string;
  language: 'de' | 'en';
  sensors: BrainSensors;
}

export interface BrainConsolidateResult {
  success: boolean;
  notePath?: string;
  error?: string;
}

// Projekt-Status-Crystallizer
//
// Idee: Aus deinen Tagesnotizen (Brain), Inbox-Mails und Projekt-Dateien
// destilliert das Modul wöchentlich pro markiertem Projekt einen lebenden
// Status — lokal via Ollama, mit Wikilink-Lint und Audit-Trail.
//
// Markierung pro Projekt:
//   Frontmatter in `<Projektordner>/_STATUS.md` mit `keywords:` + `priority:`.
//   Existiert die Datei, ist das Projekt eingeschrieben.
//
// Wochen-Output:
//   `<Projektordner>/_STATUS-<ISO-Woche>.md` (Draft — wird nie überschrieben).

export type ProjectPriority = 'high' | 'med' | 'low';

/**
 * Lebenszyklus-Zustand eines markierten Projekts.
 *   - `active` (Default, auch bei fehlendem Feld): wird verfolgt, erscheint oben.
 *   - `done`: abgeschlossen — bleibt erfasst (Keywords/Synonyme/Drafts intakt),
 *     wird aber in eine eingeklappte „Abgeschlossen"-Sektion einsortiert.
 * Reversibel: `done` lässt sich jederzeit wieder auf `active` setzen.
 */
export type ProjectStatus = 'active' | 'done';

/** Frontmatter-Marker, der ein Projekt für den Crystallizer aktiviert. */
export interface ProjectStatusMarker {
  project: string;        // Anzeigename (in der Regel = Ordnername)
  keywords: string[];     // Identifikations-Begriffe für Brain-/Inbox-Filterung
  priority: ProjectPriority;
  status?: ProjectStatus; // optional; fehlt = 'active' (Rückwärtskompatibilität)
}

/** Ein in der Übersicht gefundenes, markiertes Projekt. */
export interface DiscoveredProject {
  folderName: string;             // z.B. "134 - AIS chat change"
  folderRel: string;              // vault-relativer Pfad zum Ordner
  marker: ProjectStatusMarker;
  lastBrainSignal: {
    date: string | null;          // YYYY-MM-DD oder null wenn kein Signal in 60 Tagen
    ageDays: number | null;       // Tage seit letztem Signal, null = unbekannt/zu alt
  };
  currentWeekDraft: string | null; // vault-relativer Pfad zum neuesten `_STATUS-<WW>*.md` oder null
  currentWeekDrafts: string[];     // alle Drafts der aktuellen Woche, neueste zuerst
}

/** Ein vorgefilterter Brain-Tag, der das Projekt-Keyword matched. */
export interface ProjectStatusBrainEntry {
  date: string;               // YYYY-MM-DD aus Pfad
  body: string;               // Inhalt ohne YAML-Frontmatter
  evidence: string[];         // welche Keywords matched haben
}

/** Eine projektzugehörige Quell-Datei (Projektdatei, Inbox-Note oder Email-Notiz). */
export interface ProjectStatusSourceFile {
  name: string;               // basename ohne .md
  pathRel: string;            // vault-relativer Pfad
  content: string;            // ggf. gekürzt auf ~60 Zeilen wenn zu groß
  origin: 'project' | 'inbox' | 'email';
}

/** Eingabe für den Crystallize-Lauf eines Projekts. */
export interface ProjectStatusCrystallizeInput {
  vaultPath: string;
  projectFolderRel: string;   // z.B. "100 - ✅ Projekte/134 - AIS chat change"
  model: string;              // z.B. "gemma4:latest"
  language: 'de' | 'en';
  brainFolderRel?: string;    // optional — Standard "800 - 🧠 brain"
  inboxFolderRel?: string;    // optional — Standard "000 - 📥 inbox/010 - 📥 Notes"
  emailFolderRel?: string;    // optional — Standard "‼️📧 - emails"
  ragEmbeddingModel?: string; // optional — wenn gesetzt, ergänzt Projekt-RAG (Unterordner) die Quellen
}

/** Lint-Findung im erzeugten Status — drei Klassen. */
export type LintFindingKind =
  | 'hallucination'            // ⚠ — Wikilink zu nicht existierender Datei
  | 'suggestion'               // 💡 — Wikilink fast richtig (ZK-ID/Emoji-Präfix fehlt)
  | 'markdown-link';           // 📝 — `[Text]` wo `[[Text]]` gemeint sein dürfte

export interface LintFinding {
  kind: LintFindingKind;
  ref: string;                 // wie es im Text steht
  count: number;               // Vorkommen im Dokument
  suggestion?: string;         // Empfehlung (für `suggestion` und `markdown-link`)
}

/** Vom Synonym-Generator erzeugter Cache pro Projekt. */
export interface ProjectSynonymCache {
  synonyms: string[];
  generatedAt: string;          // ISO-Timestamp
  model: string;                // verwendetes Ollama-Modell
  sourceCount: number;          // Anzahl betrachteter Dateien (inkl. _STATUS.md)
}

/** Ergebnis eines Crystallize-Laufs. */
export interface ProjectStatusResult {
  success: boolean;
  notePath?: string;            // absoluter Pfad zur erstellten `_STATUS-<WW>.md`
  weekTag?: string;             // z.B. "2026-W21"
  brainEntriesUsed?: number;
  inboxNotesUsed?: number;
  emailNotesUsed?: number;
  findings?: LintFinding[];
  error?: string;
}

// Office-Formate
export interface ExcelSheet {
  name: string;
  rows: string[][];
}
export interface ExcelData {
  sheets: ExcelSheet[];
}
export interface WordData {
  html: string;
  markdown: string;
  messages: string[];
}
export interface PowerPointSlide {
  index: number;
  title: string;
  text: string;
  notes?: string;
  images: { name: string; dataUrl: string }[];
}
export interface PowerPointData {
  slides: PowerPointSlide[];
}

// Email Integration Types
/** Zustand eines Microsoft-365-Mailkontos, wie ihn der Main meldet (ohne Zugangsmarken). */
export interface MicrosoftMailStatus {
  known: boolean
  signedIn: boolean
  username?: string
  displayName?: string
  /** Abruf über IMAP berechtigt */
  fetchReady: boolean
  /** Versand über Graph berechtigt */
  sendReady: boolean
  errorCode?: string
}

export interface EmailMessage {
  id: string              // Message-ID Header
  uid: number
  accountId: string
  from: { name: string; address: string }
  to: { name: string; address: string }[]
  /** CC-Empfänger aus dem IMAP-Envelope. Fehlt bei Mails, die vor Einführung
   *  des Felds gefetcht wurden — Anzeige und Reply-All behandeln undefined wie []. */
  cc?: { name: string; address: string }[]
  /** Reply-To-Header aus dem IMAP-Envelope. Antworten gehen bevorzugt hierhin
   *  (Formularsysteme, Ticketsysteme, Listen). Fehlt bei älteren Mails — dann
   *  gilt wie bisher `from`. */
  replyTo?: { name: string; address: string }[]
  subject: string
  date: string            // ISO
  snippet: string         // Erste ~200 Zeichen
  bodyText: string
  /** Original-HTML-Body (gekappt), nur für die optionale HTML-Ansicht in der Detail-View.
   *  Wird im Renderer via sanitizeEmailHtml() entschärft (Remote-Bilder blockiert). */
  bodyHtml?: string
  flags: string[]         // \Seen, \Flagged etc.
  fetchedAt: string
  analysis?: EmailAnalysis
  noteCreated?: boolean   // true wenn Notiz bereits erstellt wurde
  notePath?: string       // Pfad zur erstellten Notiz
  sent?: boolean          // true fuer vom User gesendete Emails
  hasAttachments?: boolean
  attachmentNames?: string[]
  /** In-Reply-To-Header: Message-ID der Mail, auf die diese antwortet.
   *  Für den Reply-Received-Trigger (Match gegen gesendete Message-IDs). */
  inReplyTo?: string
  /** Beim letzten Abgleich war die Mail in ihrem Ordner auf dem Server nicht
   *  mehr vorhanden (extern gelöscht oder verschoben). Nur Markierung — die
   *  lokale Kopie bleibt, bis der Nutzer entscheidet. */
  missingOnServer?: boolean
  /** Verschoben, aber die neue Nummer im Zielordner ist noch unbekannt (`uid` 0). Die Mail liegt auf dem
   *  Server — anders als eine nur lokale Kopie ohne UID. Der nächste Abruf des Ordners trägt sie nach. */
  uidPending?: boolean
  /** References-Header: Kette der Message-IDs im Thread (normalisiert als Array). */
  references?: string[]
  /** Vom User manuell zugewiesener Projektordner (vault-relativer Pfad).
   *  null = explizit "kein Projekt"; undefined = auto-Match aktiv. */
  userProject?: string | null
  /** ISO-Zeitpunkt der letzten Änderung an `userProject` — auch beim
   *  Zurücksetzen auf auto-Match. Da `undefined` keine JSON-Runde übersteht,
   *  trägt dieser Zeitstempel die Absicht beim Zusammenführen zweier Geräte. */
  userProjectChangedAt?: string
  /** IMAP-Folder, aus dem die Mail abgerufen wurde. Default 'INBOX' (für Legacy-Mails ohne Feld). */
  folder?: string
}

export interface EmailFolder {
  /** Voller IMAP-Pfad inkl. Delimiter (z.B. 'INBOX.Archive.2025') — eindeutig pro Account. */
  path: string
  /** Anzeigename (letztes Pfad-Segment). */
  name: string
  /** IMAP-Hierarchie-Trennzeichen ('.' bei Courier/Dovecot mit Prefix, '/' bei Gmail). */
  delimiter: string
  /** RFC 6154 SPECIAL-USE (\\Inbox, \\Sent, \\Drafts, \\Trash, \\Junk, \\Archive, \\All, \\Flagged). */
  specialUse?: string
  /** \\Noselect-Folder können keine Mails enthalten (nur Container für Subfolder). */
  selectable?: boolean
  /** Subscription-Status (RFC 3501). */
  subscribed?: boolean
}

export interface EmailSuggestedAction {
  action?: string
  beschreibung?: string
  date?: string
  datum?: string
  time?: string
  uhrzeit?: string
  [key: string]: unknown
}

export interface EmailAnalysis {
  relevant: boolean
  relevanceScore: number  // 0-100
  sentiment: 'positive' | 'neutral' | 'negative' | 'urgent'
  summary: string
  extractedInfo: string[]
  categories: string[]
  suggestedActions?: (EmailSuggestedAction | string)[]
  needsReply?: boolean
  replyUrgency?: 'low' | 'medium' | 'high'
  /** Hybrid-Scorer: vom LLM als zutreffend beurteilte (weiche) Kriterien — für Erklärbarkeit. */
  matchedCriteria?: string[]
  /** Hybrid-Scorer: zusammengeführte, menschenlesbare Gründe (harte Signale + weiche Kriterien). */
  relevanceReasons?: string[]
  /** Hybrid-Scorer: deterministischer Code-Floor aus VIP/Domain/Keyword/Antwort-Häufigkeit. */
  hardFloor?: number
  replyHandled?: boolean   // true wenn User die Antwort anderweitig erledigt hat (z.B. Telefon)
  replyHandledAt?: string  // ISO-Timestamp wann markiert
  /** ISO-Zeitpunkt der letzten Änderung an `replyHandled` — auch beim
   *  Zurücknehmen. Grundlage für das Zusammenführen zweier Geräte
   *  (`shared/emailMerge.ts`); ohne ihn wäre ein Zurücknehmen nicht übertragbar. */
  replyHandledChangedAt?: string
  /** Exactly-once-Marker: workflowId → runId. Verhindert Mehrfach-Auslösung
   *  desselben Workflows für dieselbe Mail über Re-Analyse/Neustart (Decision #5). */
  workflowRuns?: Record<string, string>
  analyzedAt: string
  model: string
}

export interface EmailFilter {
  sender?: string
  subject?: string
  content?: string
  onlyRelevant?: boolean
  onlyUnread?: boolean
  sentiment?: string
}

export interface EmailAccount {
  id: string
  name: string
  host: string
  port: number
  user: string
  fromAddress?: string
  tls: boolean
  smtpHost: string
  smtpPort: number
  smtpTls: boolean
  /** Nur Anzeige. Welchen Weg der Main nimmt, entscheidet er an der Form der ID (emailAccountKind.ts). */
  auth?: 'password' | 'microsoft'
}

export interface ComposeAttachment {
  path: string
  filename: string
  size: number
  /** Gesetzt = Bild im Text. Der Platzhalter `![…](bild:<inlineId>)` im Mailtext
   *  verweist darauf (shared/emailInlineImages.ts). Ohne Platzhalter geht das Bild nicht mit. */
  inlineId?: string
  /** Pixelbreite des Bildes, falls lesbar. */
  width?: number
}

export interface ComposeEmail {
  to: { name: string; address: string }[]
  cc?: { name: string; address: string }[]
  /** Blindkopie: geht mit, steht aber weder in den Kopfzeilen der Mail noch
   *  in der lokalen Kopie. */
  bcc?: { name: string; address: string }[]
  subject: string
  body: string
  inReplyTo?: string
  references?: string
  accountId: string
  attachments?: ComposeAttachment[]
  /** Gesetzt, wenn die Antwort wegen eines Reply-To-Headers NICHT an den
   *  Absender geht. Das Compose-Fenster zeigt die Umleitung an — bei
   *  Formularmails erwünscht, bei manipulierten Mails soll man es sehen. */
  replyRedirect?: { replyTo: string; from: string }
  /** Antwortentwurf: zuletzt gewählter Modus des Umschalters „Absender | Alle“. */
  replyMode?: 'reply' | 'all'
  /** Adressen (lowercase), die „Allen antworten“ bzw. der Umschalter selbst
   *  eingefügt hat. Nur diese entfernt der Wechsel zurück auf „Absender“. */
  replyAllAdded?: string[]
  /** Kennung in der Entwurfsablage (localStorage pro Vault). */
  draftId?: string
  /** true, solange der Nutzer nichts geändert hat. Unangefasste Entwürfe
   *  werden beim Schließen still verworfen, angefasste behalten. */
  pristine?: boolean
  /** Weiterleiten: Stand der Übernahme der Originalanhänge. `names` = was
   *  übernommen wurde; `skipped` = was (zu groß, nicht ladbar) NICHT mitgeht
   *  und deshalb sichtbar genannt wird. */
  forwardAttachments?: {
    status: 'loading' | 'done' | 'failed'
    names?: string[]
    skipped?: string[]
    error?: string
    /** Quellmail, damit ein unterbrochener Download beim Wiederöffnen des
     *  Entwurfs fortgesetzt werden kann. */
    sourceEmailId?: string
  }
}

export interface EmailSendResult {
  success: boolean
  messageId?: string
  error?: string
  appendWarning?: string  // Send erfolgreich, aber Speichern im Gesendet-Ordner schlug fehl
  sentMailbox?: string    // Name des verwendeten Sent-Folders bei erfolgreichem Append
  /** UID der Kopie im Gesendet-Ordner (APPENDUID). Damit lässt sich die
   *  eigene Mail später verschieben und ihre Anhänge laden — vorher stand
   *  die lokale Kopie dauerhaft mit uid 0 da. */
  sentUid?: number
  /** Transportweg. 'graph': von Microsoft angenommen (202) — das ist noch keine Zustellung. */
  transport?: 'smtp' | 'graph'
  /** true: unklar, ob die Mail hinausging (Abbruch nach dem Absenden). Nicht automatisch wiederholen. */
  uncertain?: boolean
}

/** `incremental` = ab dem Abruf-Merker (Automatik); `full` = das ganze
 *  Aufbewahrungsfenster: Umschlagabgleich bekannter Mails (Flags, Ordner,
 *  Verschwinden) und unbekannte ältere Mails im Rahmen des Kontingents. */
export type EmailFetchMode = 'incremental' | 'full'

/** Antwort von `emailLoad`. `revision` ist der Inhalts-Hash der geladenen Datei;
 *  daran erkennt das Fenster, ob inzwischen ein anderer Stand auf der Platte liegt. */
export interface EmailStoreLoadResult {
  emails: EmailMessage[]
  lastFetchedAt: Record<string, string>
  /** Löschmarken der Datei (Mail-Kennung → Zeitpunkt). */
  deleted?: Record<string, string>
  revision: string
  /** Gesetzt, wenn die gespeicherte Datei beschaedigt ist. Dann sind `emails`
   *  leer und `revision` ist leer — es wird NICHT darauf geschrieben, und die
   *  Oberflaeche muss das zeigen statt eine leere Inbox vorzutaeuschen. */
  damaged?: string
  /** Aufbewahrungsfenster in Tagen — wirkt nur noch auf die ANZEIGE.
   *  Frueher kuerzte der Ladevorgang damit die Datei und loeschte so die
   *  laengere Historie des anderen Geraets. */
  retainDays: number
}

/** Antwort von `emailApply`. Weicht `baseRevision` von der Revision ab, die das Fenster geladen hat,
 *  stand auf der Platte schon ein neuerer Stand — dann lädt es nach. `damaged`: Die Datei ist
 *  beschädigt und blieb unangetastet; die Änderung ist noch nirgends abgelegt. */
export interface EmailStoreApplyResult {
  success: boolean
  baseRevision?: string
  revision?: string
  /** Eine Versandkopie wurde nicht übernommen, weil die Mail inzwischen gelöscht ist: neu laden. */
  dropped?: boolean
  damaged?: string
  error?: string
}

export interface EmailFetchResult {
  success: boolean
  newCount: number
  totalCount: number
  /** Unbekannte Mails, die wegen `maxEmailsPerFetch` liegen blieben. Sie sind
   *  NICHT verloren — der nächste Abruf holt sie. Wird angezeigt, damit ein
   *  Rückstand nicht wieder still bleibt. */
  skippedCount?: number
  error?: string
  /** Ergebnis je Konto/Ordner. Ein fehlendes Passwort oder ein Verbindungsfehler
   *  eines Kontos kippt den Gesamtabruf nicht — er muss aber sichtbar werden.
   *  Vorher stand danach „Abruf fertig, 0 neu", auch wenn kein Konto erreichbar war. */
  accountResults?: EmailFetchAccountResult[]
}

export interface EmailFetchAccountResult {
  accountId: string
  folder: string
  ok: boolean
  /** Kurzer Fehlertext (Passwort fehlt, Anmeldung abgelehnt, Zeitüberschreitung …). */
  error?: string
  /** Wie viele Mails aus diesem Konto/Ordner diesmal neu übernommen wurden. */
  imported: number
}

/** Persistenter Kontakt-Speicher ({vault}/.mindgraph/contacts.json).
 *  Empfänger gesendeter Mails — unabhängig vom Mailbestand geführt,
 *  damit selten angeschriebene Adressen im Compose-Autocomplete bleiben. */
export interface SavedEmailContact {
  email: string
  name?: string
  lastUsedAt?: string  // ISO-Datum der letzten gesendeten Mail an diese Adresse
}

export interface AggregatedContact {
  id: string
  name: string
  email: string
  aliases: string[]
  sources: ('email' | 'edoobox' | 'vault')[]
  emailCount: number
  lastEmailDate?: string
  edooboxBookings?: { offerId: string; offerName: string; status: string }[]
  vaultMentions?: string[]
}

// Apple Calendar Types
export interface CalendarEvent {
  title: string
  startDate: string
  endDate: string
  location?: string
  calendar?: string
  allDay?: boolean
}

// edoobox Agent Types
export interface EdooboxSpeaker {
  name: string
  role?: string
  institution?: string
}

export interface EdooboxEventDate {
  date: string       // ISO date YYYY-MM-DD
  startTime: string  // HH:mm
  endTime: string    // HH:mm
}

export interface EdooboxEvent {
  id: string
  title: string
  description: string
  maxParticipants?: number
  dates: EdooboxEventDate[]
  location?: string
  speakers: EdooboxSpeaker[]
  contact?: string
  price?: number
  category?: string
  status: 'imported' | 'pushed' | 'error'
  warnings?: string[]
  error?: string
  edooboxOfferId?: string
  importedAt: string  // ISO
  pushedAt?: string   // ISO
  sourceFile?: string
}

export interface EdooboxOffer {
  id: string
  name: string
  status: string
  dateCount: number
}

export interface EdooboxCategory {
  id: string
  name: string
}

export interface EdooboxBooking {
  id: string
  offerId: string
  userName: string
  userEmail: string
  /** 'active' = fester Platz, 'waitlist' = Warteliste (edoobox-Feld `waiting_list`). */
  status: string
  bookedAt: string  // ISO
  present?: boolean
  schule?: string
  personalNr?: string
  /** true = Nachrücker ohne festen Platz. Gehört NICHT auf die Anwesenheitsliste. */
  waitingList?: boolean
}

export interface EdooboxOfferDashboard {
  id: string
  name: string
  number: string
  status: string
  bookingCount: number
  maxParticipants: number
  dateStart?: string
  dateEnd?: string
  epHash?: string
  location?: string
  leaders?: string[]
  description?: string
  bookings: EdooboxBooking[]
}

export interface EdooboxImportResult {
  event: EdooboxEvent
  warnings: string[]
}

export interface AttendanceParticipant {
  name: string
  vorname: string
  personalNr?: string
  schule?: string
}

export interface AttendanceListData {
  title: string
  location?: string
  laNr?: string
  akkrNr?: string
  schuljahr?: string
  dates: string[]  // ISO YYYY-MM-DD
  participants: AttendanceParticipant[]
}

export interface IqReportData {
  title: string
  dateStart?: string
  dateEnd?: string
  location?: string
  laNr?: string
  veranstaltungsNr?: string
  countTotal: number
  countTeachers: number
  countPrincipals: number
  checkFragebogen: boolean
  checkZielscheibe: boolean
  checkPositionieren: boolean
  checkMuendlich: boolean
  checkSonstiges: boolean
  checkDokumentiert: boolean
}

// Docling Options for PDF conversion
export interface DoclingOptions {
  ocrEnabled?: boolean;
  ocrLanguages?: string[];
}

// LanguageTool Settings
export interface LanguageToolSettings {
  enabled: boolean;
  url: string;
  language: string;  // 'auto', 'de-DE', 'en-US', etc.
  autoCheck: boolean;
  autoCheckDelay: number;  // ms
}

// LanguageTool API Response Types
export interface LanguageToolMatch {
  message: string;
  shortMessage: string;
  offset: number;
  length: number;
  replacements: Array<{ value: string }>;
  rule: {
    id: string;
    category: { id: string; name: string };
  };
}

export interface LanguageToolResponse {
  matches: LanguageToolMatch[];
  language: {
    name: string;
    code: string;
    detectedLanguage?: {
      name: string;
      code: string;
    };
  };
}

// ---- Antares CS (Medienzentrum-Verleihsystem) ----

/** Ein Entleiher aus der Antares-DB (Person, die Medien/Geräte ausleiht). */
export interface AntaresEntleiher {
  identifier: string
  fn_ename: string         // Nachname
  fn_vorname: string       // Vorname (oft mit trailing whitespace)
  fn_enr: string           // Entleihernummer
  fn_schulname: string
  fn_schulnr: string
  class: string
  __fromtable?: string
}

/** Eine Lizenz-Zeile (z.B. ablaufende Lizenz). */
export interface AntaresLizenz {
  identifier: string
  fn_erfdat: string       // ISO YYYY-MM-DD — Erfassungsdatum
  fn_enddat: string       // ISO YYYY-MM-DD — Ablaufdatum
  fn_titel: string        // Lizenz-/Medien-Titel
  fn_prod: string         // Quelle / Produzent
  fn_nnr: string          // Lizenznummer
  verf?: string           // Verfügbarkeit
  [k: string]: unknown
}

/** Counts aus dem Antares-Dashboard (geparst aus HTML). */
export interface AntaresDashboardCounts {
  offeneRegistrierungen: number
  offeneAnfragenGeraete: number
  offeneVorbestellungenGeraete: number
  stornierteVorbestellungen: number
  ueberfaelligeGeraete: number
  offeneVorbestellungenMedien: number
  ueberfaelligeMedien: number
}

/** Eine Verleih-Zeile (entliehene Kopie eines Mediums oder Geräts). */
export interface AntaresVerleihRow {
  identifier: string
  fn_leihnr: string        // Leihnummer
  fn_titel: string
  fn_info: string          // 'geraete' | 'medien'
  fn_status: string        // '10','11','20','21','40' etc.
  fn_mahnstufe?: string
  fn_kopienummer?: string
  fn_entldatum: string     // ISO YYYY-MM-DD (Ausleihdatum)
  fn_rueckdatum: string    // ISO YYYY-MM-DD (Rückgabedatum, fällig)
  fn_eingdatum?: string    // tatsächliche Rückgabe (oder leer)
  fn_versanddatum?: string
  fn_mahndat?: string
  fn_ename: string         // Entleiher-Nachname
  fn_vorname: string
  fn_enr: string
  fn_schulname: string
  fn_schulnr: string
  fn_erfname?: string      // Mitarbeiter der erfasst hat
  [k: string]: unknown
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

// Hausdesign-Builder (Einstellungen → Skills)
export interface BrandSaveData {
  name: string
  subline?: string
  logoHasName: boolean
  contact: import('./brand').BrandContact
  colors: import('./brand').BrandColors
  withLetter: boolean
  enabled: boolean
}

export interface BrandStatusResult {
  success: boolean
  error?: string
  exists?: boolean
  folderRel?: string
  profile?: import('./brand').BrandProfile
}
