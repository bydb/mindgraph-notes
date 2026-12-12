import { DEFAULT_SHELL_GUARDRAILS, type ShellGuardrails } from '../../shared/shellGuardrails'
import { AGENT_COST_LIMIT_DEFAULT_USD } from '../../shared/agentCostLimit'
import { CHAT_RETENTION_DEFAULT, normalizeRetention, type ChatRetentionDays } from '../../shared/petrolChatStored'
import { normalizeWorkFocus, normalizeAgentTabMode, type WorkFocus, type AgentTabMode } from '../../shared/workFocus'
import { DEFAULT_COMPUTER_CONTROL, type ComputerControlSettings } from '../../shared/computerControl'
import { create } from 'zustand'
import { MAX_SKILL_REFERENCE_MINUTES, isSkillId, type ValuedType, type ReferenceMinutes, type ReferenceSources, type ReferenceSource, type SkillReferences } from '../../shared/activityLog'
import type { UpdateInfo } from '../../shared/types'
import type { NoteKindId } from '../utils/noteKind'
import { DEFAULT_OPENROUTER_SETTINGS, DEFAULT_LLMBASE_SETTINGS, type CloudProviderSettings } from '../../shared/llmBackend'
import { toggleTaskFolder } from '../../shared/taskFolderFilter'
import { buildProfilePatch, type ProfileId } from '../../shared/profilePresets'
import type { LocalServerKind } from '../../shared/localServer'

type ViewMode = 'editor' | 'split' | 'canvas'
type Theme = 'light' | 'dark' | 'system'
type CanvasViewMode = 'cards' | 'dots'
type FileTreeDisplayMode = 'name' | 'path'  // 'name' = nur Dateiname, 'path' = voller Pfad
type EditorViewMode = 'edit' | 'live-preview' | 'preview'
export interface EditorHeaderActions {
  languageTool: boolean
  pdf: boolean
  remarkable: boolean
  docx: boolean
  wordpress: boolean
  mp3: boolean
}
export type EditorExportKind = 'pdf' | 'docx' | 'remarkable' | 'wordpress' | 'mp3'
export interface EditorLastExport {
  kind: EditorExportKind
  at: number // Date.now() des letzten Exports
}
type PdfDisplayMode = 'both' | 'companion-only' | 'pdf-only'  // Anzeige von PDF/Companion im FileTree
type AccentColor = 'ink' | 'blue' | 'orange' | 'green' | 'purple' | 'pink' | 'teal' | 'rose' | 'coral' | 'mauve' | 'mint' | 'lime' | 'gold' | 'terracotta' | 'custom'
export type LLMBackend = 'ollama' | 'lm-studio'
export type Language = 'de' | 'en'
export type IconSet = 'default' | 'minimal' | 'colorful' | 'emoji'
export type UserProfile = ProfileId | null
export type OutlineStyle = 'default' | 'lines' | 'minimal' | 'bullets' | 'dashes'
export type FontFamily = 'system' | 'inter' | 'source-sans' | 'roboto' | 'open-sans' | 'lato' |
  'jetbrains-mono-nerd' | 'fira-code-nerd' | 'hack-nerd' | 'meslo-nerd' | 'cascadia-code-nerd' | 'iosevka-nerd' | 'victor-mono-nerd' | 'agave-nerd'

// Verfügbare Schriftarten
export const FONT_FAMILIES: Record<FontFamily, { name: string; value: string; category: 'sans' | 'nerd' }> = {
  // Sans-Serif Schriften
  system: { name: 'System', value: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', category: 'sans' },
  inter: { name: 'Inter', value: '"Inter", -apple-system, sans-serif', category: 'sans' },
  'source-sans': { name: 'Source Sans 3', value: '"Source Sans 3", -apple-system, sans-serif', category: 'sans' },
  roboto: { name: 'Roboto', value: '"Roboto", -apple-system, sans-serif', category: 'sans' },
  'open-sans': { name: 'Open Sans', value: '"Open Sans", -apple-system, sans-serif', category: 'sans' },
  lato: { name: 'Lato', value: '"Lato", -apple-system, sans-serif', category: 'sans' },
  // Nerd Fonts (Monospace mit Icons)
  'jetbrains-mono-nerd': { name: 'JetBrainsMono Nerd', value: '"JetBrainsMono Nerd Font", "JetBrainsMono NF", monospace', category: 'nerd' },
  'fira-code-nerd': { name: 'FiraCode Nerd', value: '"FiraCode Nerd Font", "FiraCode NF", monospace', category: 'nerd' },
  'hack-nerd': { name: 'Hack Nerd', value: '"Hack Nerd Font", "Hack NF", monospace', category: 'nerd' },
  'meslo-nerd': { name: 'MesloLG Nerd', value: '"MesloLGS Nerd Font", "MesloLGS NF", monospace', category: 'nerd' },
  'cascadia-code-nerd': { name: 'CaskaydiaCove Nerd', value: '"CaskaydiaCove Nerd Font", "CaskaydiaCove NF", monospace', category: 'nerd' },
  'iosevka-nerd': { name: 'Iosevka Nerd', value: '"Iosevka Nerd Font", "Iosevka NF", monospace', category: 'nerd' },
  'victor-mono-nerd': { name: 'VictorMono Nerd', value: '"VictorMono Nerd Font", "VictorMono NF", monospace', category: 'nerd' },
  'agave-nerd': { name: 'Agave Nerd', value: '"Agave Nerd Font", "AgaveNerdFont", monospace', category: 'nerd' }
}

// Verfügbare UI-Sprachen
export const UI_LANGUAGES: Record<Language, string> = {
  de: 'Deutsch',
  en: 'English'
}

// Verfügbare Übersetzungssprachen
export const AI_LANGUAGES = [
  { code: 'de', name: 'Deutsch' },
  { code: 'en', name: 'Englisch' },
  { code: 'fr', name: 'Französisch' },
  { code: 'es', name: 'Spanisch' },
  { code: 'it', name: 'Italienisch' }
] as const

export type AILanguageCode = typeof AI_LANGUAGES[number]['code']

// Farbpalette für Akzentfarben
export const ACCENT_COLORS: Record<AccentColor, { name: string; color: string; hover: string }> = {
  // 'ink' key = the theme-aware brand default; recolored to Petrol (App.tsx clears inline
  // overrides for this key → the per-theme CSS accent tokens apply: #10696b light / #3cbfb3 dark).
  ink: { name: 'Petrol (Standard)', color: '#10696b', hover: '#0d5a5c' },
  blue: { name: 'Blau', color: '#0a84ff', hover: '#0070e0' },
  orange: { name: 'Orange', color: '#ff9500', hover: '#e68600' },
  green: { name: 'Grün', color: '#30d158', hover: '#28b84c' },
  purple: { name: 'Violett', color: '#bf5af2', hover: '#a849d6' },
  pink: { name: 'Pink', color: '#ff375f', hover: '#e62e52' },
  teal: { name: 'Türkis', color: '#5ac8fa', hover: '#4ab8e8' },
  rose: { name: 'Rosé', color: '#f472b6', hover: '#ec4899' },
  coral: { name: 'Koralle', color: '#fb7185', hover: '#f43f5e' },
  mauve: { name: 'Malve', color: '#c084fc', hover: '#a855f7' },
  mint: { name: 'Mint', color: '#34d399', hover: '#10b981' },
  lime: { name: 'Limette', color: '#a3e635', hover: '#84cc16' },
  gold: { name: 'Gold', color: '#fbbf24', hover: '#f59e0b' },
  terracotta: { name: 'Terracotta', color: '#d4875a', hover: '#c47a4e' },
  custom: { name: 'Custom', color: '#d4875a', hover: '#c47a4e' }
}

// Hintergrundfarben (Pastelltöne)
export type BackgroundColor = 'default' | 'beige' | 'cream' | 'lavender' | 'mint' | 'blush' | 'sky' | 'peach' | 'sage' | 'rosepetal' | 'blossom' | 'seafoam' | 'pistachio' | 'lemonade' | 'cotton' | 'custom'

export const BACKGROUND_COLORS: Record<BackgroundColor, { name: string; light: string; dark: string }> = {
  default: { name: 'Standard', light: '#ffffff', dark: '#0d0d0d' },
  beige: { name: 'Beige', light: '#f5f0e8', dark: '#1a1814' },
  cream: { name: 'Creme', light: '#faf8f0', dark: '#18170f' },
  lavender: { name: 'Lavendel', light: '#f0eef8', dark: '#141318' },
  mint: { name: 'Mint', light: '#eef8f4', dark: '#121816' },
  blush: { name: 'Rosé', light: '#f8eef0', dark: '#181214' },
  sky: { name: 'Himmel', light: '#eef4f8', dark: '#121518' },
  peach: { name: 'Pfirsich', light: '#f8f2ee', dark: '#181614' },
  sage: { name: 'Salbei', light: '#f0f4ee', dark: '#141612' },
  rosepetal: { name: 'Rosenblatt', light: '#fce4ec', dark: '#1a1215' },
  blossom: { name: 'Kirschblüte', light: '#fdf2f8', dark: '#1a1118' },
  seafoam: { name: 'Meeresschaum', light: '#e8f5f0', dark: '#111815' },
  pistachio: { name: 'Pistazie', light: '#f0f7ee', dark: '#141712' },
  lemonade: { name: 'Limonade', light: '#fefce8', dark: '#191812' },
  cotton: { name: 'Baumwolle', light: '#faf5ff', dark: '#161218' },
  custom: { name: 'Custom', light: '#ffffff', dark: '#0d0d0d' }
}

// Icon Sets für FileTree
export const ICON_SETS: Record<IconSet, { name: string; description: string }> = {
  default: { name: 'Standard', description: 'Klassische Ordner-Icons' },
  minimal: { name: 'Minimal', description: 'Umriss-Icons' },
  colorful: { name: 'Bunt', description: 'Gradient-Icons' },
  emoji: { name: 'Emoji', description: '📁 📄 📕' }
}

// Outline-Styles für Listen
export const OUTLINE_STYLES: Record<OutlineStyle, { name: string; description: string }> = {
  default: { name: 'Standard', description: 'Normale Listen ohne Linien' },
  lines: { name: 'Vertikale Linien', description: 'Mit durchgehenden Linien' },
  minimal: { name: 'Minimal', description: 'Dezente Einrückung' },
  bullets: { name: 'Punkte', description: 'Gefüllte Aufzählungspunkte' },
  dashes: { name: 'Striche', description: 'Gedankenstriche als Marker' }
}

// Folder Color Palette (für Rechtsklick-Menü) - Pastellfarben
export const FOLDER_COLORS = [
  { id: 'default', name: 'Standard', color: '#F5A623' },
  { id: 'red', name: 'Rot', color: '#F4A4A4' },
  { id: 'orange', name: 'Orange', color: '#FBBF7D' },
  { id: 'yellow', name: 'Gelb', color: '#F7E19C' },
  { id: 'green', name: 'Grün', color: '#A8D8A8' },
  { id: 'teal', name: 'Türkis', color: '#9DD5D5' },
  { id: 'blue', name: 'Blau', color: '#A4C8E8' },
  { id: 'purple', name: 'Lila', color: '#C9B3D9' },
  { id: 'pink', name: 'Pink', color: '#F0B8D0' },
  { id: 'gray', name: 'Grau', color: '#B8B8B8' }
]

// Folder Icon Emojis (für Rechtsklick-Menü)
export const FOLDER_ICONS = [
  { id: 'default', emoji: '📁', name: 'Standard' },

  // Archiv & Bibliothek
  { id: 'temple', emoji: '🏛️', name: 'Archiv' },
  { id: 'cabinet', emoji: '🗄️', name: 'Ablage' },
  { id: 'cardbox', emoji: '🗃️', name: 'Kartei' },
  { id: 'inbox', emoji: '📥', name: 'Eingang' },
  { id: 'outbox', emoji: '📤', name: 'Ausgang' },

  // Dokumente & Notizen
  { id: 'books', emoji: '📚', name: 'Bücher' },
  { id: 'book', emoji: '📖', name: 'Buch' },
  { id: 'notebook', emoji: '📓', name: 'Notizbuch' },
  { id: 'memo', emoji: '📝', name: 'Memo' },
  { id: 'pencil', emoji: '✏️', name: 'Stift' },
  { id: 'writing', emoji: '✍️', name: 'Schreiben' },

  // Bildung & Lernen
  { id: 'graduation', emoji: '🎓', name: 'Studium' },
  { id: 'school', emoji: '🏫', name: 'Schule' },
  { id: 'teacher', emoji: '👨‍🏫', name: 'Lehre' },
  { id: 'student', emoji: '👨‍🎓', name: 'Lernen' },
  { id: 'abc', emoji: '🔤', name: 'Sprache' },
  { id: 'abacus', emoji: '🧮', name: 'Rechnen' },
  { id: 'dna', emoji: '🧬', name: 'Biologie' },
  { id: 'atom', emoji: '⚛️', name: 'Physik' },

  // PKM - Wissensmanagement
  { id: 'brain', emoji: '🧠', name: 'Wissen' },
  { id: 'thought', emoji: '💭', name: 'Gedanken' },
  { id: 'bulb', emoji: '💡', name: 'Ideen' },
  { id: 'link', emoji: '🔗', name: 'Verknüpfung' },
  { id: 'puzzle', emoji: '🧩', name: 'Zusammenhang' },
  { id: 'seedling', emoji: '🌱', name: 'Keimling' },
  { id: 'tree', emoji: '🌳', name: 'Ausgearbeitet' },
  { id: 'map', emoji: '🗺️', name: 'Übersicht' },
  { id: 'compass', emoji: '🧭', name: 'Navigation' },

  // Forschung & Projekte
  { id: 'microscope', emoji: '🔬', name: 'Forschung' },
  { id: 'flask', emoji: '🧪', name: 'Experiment' },
  { id: 'telescope', emoji: '🔭', name: 'Exploration' },
  { id: 'target', emoji: '🎯', name: 'Ziel' },
  { id: 'rocket', emoji: '🚀', name: 'Projekt' },
  { id: 'gear', emoji: '⚙️', name: 'System' },
  { id: 'tools', emoji: '🛠️', name: 'Werkzeuge' },

  // Organisation
  { id: 'clipboard', emoji: '📋', name: 'Liste' },
  { id: 'check', emoji: '✅', name: 'Erledigt' },
  { id: 'calendar', emoji: '📅', name: 'Kalender' },
  { id: 'clock', emoji: '🕐', name: 'Zeitlich' },
  { id: 'pin', emoji: '📌', name: 'Angeheftet' },
  { id: 'bookmark', emoji: '🔖', name: 'Lesezeichen' },
  { id: 'label', emoji: '🏷️', name: 'Label' },
  { id: 'search', emoji: '🔍', name: 'Suche' },

  // Bereiche & Kontext
  { id: 'home', emoji: '🏠', name: 'Privat' },
  { id: 'briefcase', emoji: '💼', name: 'Arbeit' },
  { id: 'art', emoji: '🎨', name: 'Kreativ' },
  { id: 'music', emoji: '🎵', name: 'Musik' },
  { id: 'camera', emoji: '📷', name: 'Foto' },
  { id: 'film', emoji: '🎬', name: 'Video' },
  { id: 'globe', emoji: '🌍', name: 'Welt' },
  { id: 'people', emoji: '👥', name: 'Personen' },

  // Kommunikation
  { id: 'speech', emoji: '💬', name: 'Gespräch' },
  { id: 'mail', emoji: '📧', name: 'E-Mail' },
  { id: 'megaphone', emoji: '📢', name: 'Ankündigung' },

  // Markierungen & Status
  { id: 'star', emoji: '⭐', name: 'Favorit' },
  { id: 'sparkles', emoji: '✨', name: 'Neu' },
  { id: 'heart', emoji: '❤️', name: 'Wichtig' },
  { id: 'fire', emoji: '🔥', name: 'Hot' },
  { id: 'gem', emoji: '💎', name: 'Premium' },
  { id: 'lightning', emoji: '⚡', name: 'Schnell' },
  { id: 'warning', emoji: '⚠️', name: 'Achtung' },
  { id: 'lock', emoji: '🔒', name: 'Privat' },
  { id: 'question', emoji: '❓', name: 'Offen' },
  { id: 'recycle', emoji: '♻️', name: 'Wiederholen' }
]

interface PendingTemplateInsert {
  content: string
  cursorPosition?: number
}

// Notiz-Agent Phase 1: „Mit KI bearbeiten" aus dem PDF-Viewer — der Editor hängt
// nach dem Notizwechsel die Datei als Kontext an und öffnet die Macher-Leiste.
// Gleiche Mechanik wie pendingTemplateInsert (Store trägt, Editor konsumiert).
interface PendingAgentContext {
  noteId: string
  relPath: string
}

// LLM AI Settings (Ollama & LM Studio)
interface LLMSettings {
  enabled: boolean
  backend: LLMBackend  // 'ollama' | 'lm-studio'
  selectedModel: string
  defaultTranslateLanguage: AILanguageCode
  lmStudioPort: number  // Default: 1234
  // Welches Programm hinter dem OpenAI-kompatiblen lokalen Weg (`backend: 'lm-studio'`) steht.
  // Nur Anzeige und Port-Vorgabe — der Datenweg ist derselbe. Fehlt = LM Studio.
  localServer?: LocalServerKind
  /** Zeitpunkt des Klicks auf „llama.cpp einrichten“; solange gesetzt, verbindet sich die App von selbst (utils/useLocalSetupAutoConnect.ts). */
  localSetupPendingSince?: number
  /** Dasselbe für die PolyStrata-Einrichtung unter Windows. */
  polystrataPendingSince?: number
  /** Den eingerichteten Modellserver (llama.cpp, PolyStrata) beim Start der App mitstarten. Die Ein-Klick-Einrichtung schaltet das ein. */
  localServerAutoStart?: boolean
  // Pro-Modul-Override: leer = nutze selectedModel.
  // Quelle: shared/modelCompatibility.ts (Stand 2026-05-14).
  moduleModelOverrides: {
    brain: string
    'task-extraction': string
    'mail-summary': string
    'dashboard-snapshot': string
    'smart-connections': string
    'project-status': string
    'note-agent': string
  }
  // Embedding-Modell fürs Projekt-RAG. EIN zentrales Setting — alle Surfaces
  // (Dashboard, NotesChat, Telegram, Workflow, loadProjectContext, Crystallizer)
  // MÜSSEN dasselbe lesen, sonst invalidiert ein Modell-Mismatch den Index bei
  // jedem Cross-Surface-Aufruf (Dauer-Rebuild). Default: bge-m3.
  projectRagEmbeddingModel: string
  // Cloud-Backends (opt-in). Single-Source-Policy in shared/llmBackend.ts.
  // Die API-Keys selbst liegen NICHT hier, sondern verschlüsselt im Main (safeStorage);
  // `hasApiKey` spiegelt nur, ob einer hinterlegt ist.
  openrouter: CloudProviderSettings
  // LLMBase (llmbase.ai) — europäischer Anbieter, DSGVO-Positionierung. Verarbeitungsregion modellabhängig.
  llmbase: CloudProviderSettings
  // Standardweg für neue Chats, Aufträge und die Macher-Leiste, solange im Tab nichts gewählt
  // ist (shared/llmBackend.ts → defaultCloudRoute). null/fehlend = dieser Rechner. Gesetzt vom
  // Anbieter-Weg im Onboarding und vom Schalter auf der Anbieter-Karte.
  defaultCloudProvider?: 'openrouter' | 'llmbase' | null
  // „KI nur auf diesem Rechner" (11/2026, Profil Schulverwaltung). Durchgesetzt im MAIN
  // (main/llm/localOnlyGuard.ts liest die gespeicherten Einstellungen): Cloud-Anbieter und
  // Ollama-Cloud-Modelle (auch mit neutralem Namen über remote_host) werden abgewiesen —
  // für Chat, Agent, Mail-Analyse, Editor-KI, Termin- und Tag-Vorschläge und Bilderkennung.
  localOnly: boolean
}

// Brain (lokales Tagesgedächtnis — speichert Tageszusammenfassungen im Vault)
export interface BrainSettings {
  folderPath: string  // Relativer Pfad im Vault, z.B. '800 - 🧠 brain'
  autoConsolidateEnabled: boolean
  autoConsolidateTime: string // HH:mm, lokale Zeit
}

// Smart Connections Gewichtungen (User-konfigurierbar)
export interface SmartConnectionsWeights {
  embedding: number   // Semantische Ähnlichkeit (0-100)
  keyword: number     // Keyword-Match (0-100)
  wikilink: number    // Explizite Wikilinks (0-100)
  tags: number        // Tag-Überlappung (0-100)
  folder: number      // Ordner-Nähe (0-100)
}

// Docling PDF Extraction Settings
export interface DoclingSettings {
  enabled: boolean
  url: string
  ocrEnabled: boolean
  ocrLanguages: string[]
}

// Vision OCR Settings (Ollama Vision Models)
export interface VisionOcrSettings {
  enabled: boolean
  model: string
  pageWidth: number
}

// Readwise Integration Settings
export interface ReadwiseSettings {
  enabled: boolean
  apiKey: string
  syncFolder: string        // Relativer Pfad im Vault, z.B. "500 - 📚 Readwise"
  autoSync: boolean
  autoSyncInterval: number  // Minuten (z.B. 60)
  lastSyncedAt: string      // ISO timestamp für inkrementellen Sync
  syncCategories: {         // Welche Kategorien synchronisiert werden sollen
    books: boolean
    articles: boolean
    tweets: boolean
    podcasts: boolean
    supplementals: boolean
  }
}

// LanguageTool Grammar/Spell Check Settings
export interface LanguageToolIgnoredRule {
  ruleId: string
  text: string  // The ignored text for this rule
}

export interface LanguageToolSettings {
  enabled: boolean
  mode: 'local' | 'api'  // local = Docker, api = LanguageTool API
  url: string  // For local mode
  apiUsername: string  // For Premium API (email)
  apiKey: string  // For API mode (optional for free tier, required for premium)
  language: string  // 'auto', 'de-DE', 'en-US', etc.
  autoCheck: boolean
  autoCheckDelay: number  // ms
  ignoredRules: LanguageToolIgnoredRule[]  // Persisted ignored matches
}

// Email Integration Settings
export interface EmailSettings {
  enabled: boolean
  accounts: Array<{ id: string; name: string; host: string; port: number; user: string; tls: boolean; smtpHost: string; smtpPort: number; smtpTls: boolean; fromAddress: string; auth?: 'password' | 'microsoft' }>
  /** Eigene App-Registrierung einer Organisation für die Microsoft-Anmeldung (leer = mitgelieferte). */
  microsoftClientId?: string
  microsoftTenant?: string
  fetchIntervalMinutes: number
  instructionNotePath: string
  inboxFolderName: string
  relevanceThreshold: number
  maxEmailsPerFetch: number
  retainDays: number
  autoAnalyze: boolean
  /** Schonmodus für schwache Hardware: Cooldown zwischen Mails bei Batch-Analyse (gegen Überhitzung). */
  lowPowerMode: boolean
  /** Einmaliger Auto-Vorschlag des Schonmodus auf <16-GB-Hardware bereits angewandt (verhindert Re-Override eines bewussten Aus-Schaltens). */
  lowPowerModeAutoApplied: boolean
  analysisModel: string
  signature: string
  signatureImagePath: string
  /** IMAP-Folder pro Account (accountId → Folder-Pfad). Fehlend = 'INBOX'. */
  activeFolders: Record<string, string>
  /** Öffnen einer Mail setzt \\Seen auf dem Server. Opt-in: manche nutzen das
   *  Ungelesen-Zeichen bewusst als Merker. */
  markSeenOnOpen: boolean
}

// WordPress-Plugin Settings (Publishing). Ehemals „Marketing"-Namespace der edoobox-
// Vertikale — seit Paket 3 der Modul-Entflechtung eigenes Plugin `wordpress` mit eigenem
// Modul-Gate. App-Passwort liegt in den Plugin-Secrets, der Imagen-Key im
// image-generation-Modul (safeStorage) — beides bewusst NICHT hier.
export interface WordpressSettings {
  enabled: boolean
  /** Site-URL; Feldname `baseUrl`, damit der generische resolveExtraAllowedHosts-Zweig greift. */
  baseUrl: string
  username: string
  defaultPostStatus: 'draft' | 'publish'
}

// edoobox Agent Settings
export interface EdooboxSettings {
  enabled: boolean
  baseUrl: string
  apiVersion: 'v1' | 'v2'
  webhookUrl: string
}

// Antares CS (Medienzentrum-Verleih) Settings

export interface ReMarkableSettings {
  enabled: boolean
  transport: 'usb'
  autoRefreshOnOpen: boolean
}

// Defaults für die generisch (pluginConfig) gespeicherten Vertikalen-Configs. Liegen — wie
// ANTARES_DEFAULTS — bewusst im KERN, damit auch die (noch im Kern liegenden) Settings-Tabs
// sie importieren können, ohne aus src/plugins/ zu importieren (Deletion-Test). A-pre Schritt 3.
export const WORDPRESS_DEFAULTS: WordpressSettings = {
  enabled: false,
  baseUrl: '',
  username: '',
  defaultPostStatus: 'draft'
}
export const EDOOBOX_DEFAULTS: EdooboxSettings = {
  enabled: false,
  baseUrl: 'https://app1.edoobox.com',
  apiVersion: 'v2',
  webhookUrl: ''
}
export const REMARKABLE_DEFAULTS: ReMarkableSettings = {
  enabled: false,
  transport: 'usb',
  autoRefreshOnOpen: true
}

/** Plugin-Ids, deren Config aus einem alten Top-Level-Key in die generische pluginConfig wandert. */
const LEGACY_PLUGIN_CONFIG_IDS = ['antares', 'edoobox', 'marketing', 'remarkable'] as const

/**
 * A-pre Schritt 3: Legacy Top-Level-Configs der Vertikalen (z.B. `settings.edoobox`) einmalig in
 * die generische `pluginConfig.<id>` übernehmen. Pure + getestet. Eine bereits vorhandene
 * pluginConfig.<id> gewinnt (kein Überschreiben). Inklusive edoobox-baseUrl-Normalisierung.
 */
export function migrateLegacyPluginConfig(
  saved: Record<string, unknown>,
  currentPluginConfig: Record<string, Record<string, unknown>>
): Record<string, Record<string, unknown>> {
  const pc: Record<string, Record<string, unknown>> = { ...currentPluginConfig }
  const migratedFromLegacy = new Set<string>()
  for (const id of LEGACY_PLUGIN_CONFIG_IDS) {
    const legacy = saved[id]
    if (legacy && typeof legacy === 'object' && !pc[id]) {
      pc[id] = { ...(legacy as Record<string, unknown>) }
      migratedFromLegacy.add(id)
    }
  }
  // edoobox-baseUrl-Normalisierung (vormals eigener Block): /v1|/v2-Suffix strippen, falsche
  // app2-Migration zurückdrehen.
  const edo = pc.edoobox as Partial<EdooboxSettings> | undefined
  if (edo) {
    if (typeof edo.baseUrl === 'string') {
      edo.baseUrl = edo.baseUrl.replace(/\/v[12]$/i, '').replace('app2.edoobox.com', 'app1.edoobox.com')
    }
    // apiVersion nur für ALTBESTÄNDE auf v1 nageln — also für Configs, die gerade aus dem alten
    // Top-Level-Key übernommen wurden. Die stammen aus der Zeit vor der V2-Anbindung und würden
    // sonst still auf eine andere API umgestellt.
    //
    // Frisch aktivierte Module bekamen hier früher ebenfalls v1 verpasst: der Modul-Schalter legt
    // `{ enabled: true }` an, `apiVersion` fehlt — und der gespeicherte v1-Wert überstimmt danach
    // dauerhaft den Default v2 aus EDOOBOX_DEFAULTS. Ergebnis: 401 beim Verbindungstest, obwohl
    // die Zugangsdaten stimmen (real aufgetreten 08/2026). Ohne Zuweisung greift der Default.
    if (migratedFromLegacy.has('edoobox') && !edo.apiVersion) edo.apiVersion = 'v1'
  }
  return pc
}

/**
 * Bestandsschutz Antares (11/2026): Bis 1.4.4 waren Serveradresse und Kontext mit dem Server eines
 * bestimmten Medienzentrums vorbelegt. Wer Antares nur eingeschaltet und die Felder nie geändert
 * hat, hat `{ enabled: true }` OHNE `baseUrl`/`context` gespeichert und bezog die Werte aus dem
 * Default. Seit die Defaults leer sind, würde dessen Anbindung still abreißen — deshalb werden die
 * alten Werte für AKTIVE Installationen fest in die gespeicherte Config geschrieben.
 * Nur bei `enabled === true`: Wer Antares nie aktiv genutzt hat, bekommt leere Felder, damit
 * niemand versehentlich Zugangsdaten an einen fremden Server schickt. Pur, idempotent, getestet.
 */
export const ANTARES_LEGACY_TARGET = {
  baseUrl: 'https://mzantares-he-16.datenbank-bildungsmedien.net',
  context: 'HE/16',
} as const

export function pinLegacyAntaresTarget(
  pluginConfig: Record<string, Record<string, unknown>>
): Record<string, Record<string, unknown>> {
  const a = pluginConfig.antares
  if (!a || a.enabled !== true) return pluginConfig
  const missingUrl = typeof a.baseUrl !== 'string'
  const missingCtx = typeof a.context !== 'string'
  if (!missingUrl && !missingCtx) return pluginConfig
  return {
    ...pluginConfig,
    antares: {
      ...a,
      ...(missingUrl ? { baseUrl: ANTARES_LEGACY_TARGET.baseUrl } : {}),
      ...(missingCtx ? { context: ANTARES_LEGACY_TARGET.context } : {}),
    },
  }
}

/**
 * Einmal-Migration um `pinLegacyAntaresTarget` (Live-GUI-Befund G01, 22.11.2026): Ohne Flag lief der
 * Bestandsschutz bei JEDEM Start — ein neues Medienzentrum, das Antares einschaltet und vor dem
 * Eintragen der Adresse neu startet, bekam den fremden Server eingetragen. Jetzt nur, solange die
 * GESPEICHERTEN Einstellungen das Flag noch nicht tragen (= Profil von vor dem Update); danach nie
 * wieder. Neue Installationen starten mit dem Flag (Default `true`). Pur, getestet.
 */
export function migrateAntaresTargetOnce(
  savedRaw: Record<string, unknown>,
  pluginConfig: Record<string, Record<string, unknown>>
): { pluginConfig: Record<string, Record<string, unknown>>; ranNow: boolean } {
  if (savedRaw.antaresTargetMigrated === true) return { pluginConfig, ranNow: false }
  return { pluginConfig: pinLegacyAntaresTarget(pluginConfig), ranNow: true }
}

// Daily Note Settings
export interface DailyNoteSettings {
  enabled: boolean
  folderPath: string
  templateId: string  // 'dailyNote' | 'zettel' | 'meeting' | 'empty' | custom template id | '' (= dailyNote)
  dateFormat: string
}

// Vorlauf in Tagen, ab wann eine Aufgabe in den "Bald fällig"-Bucket rückt.
// Mapping: kritisch (#dringend etc.) → critical, sonst → normal.
// `high` ist als Reserve-Stufe für künftige Differenzierung vorhanden.
export interface TaskLeadTime {
  critical: number
  high: number
  normal: number
}


export interface TransportDestination {
  label: string
  folder: string
}

export interface TransportSettings {
  enabled: boolean
  shortcut: string
  destinations: TransportDestination[]
  predefinedTags: string[]
  /** @deprecated Migriert auf defaultDestinationFolder. Nur noch für Rückwärtskompatibilität. */
  defaultDestinationIndex?: number
  defaultDestinationFolder: string   // Pfad zum Ziel-Ordner (aus destinations ODER Vault-Subdir)
  zettelDestinationFolder: string    // Zielordner für Zettel; leer = Auto-Erkennung („zettelkasten"-Ordner)
  showTitlebarButton: boolean
}

// Dashboard Widgets — identifier-basiert, Reihenfolge im Array = Anzeigereihenfolge
export type DashboardWidgetId = 'focus' | 'radar' | 'activity' | 'tasks' | 'emails' | 'calendar' | 'bookings' | 'antares' | 'project-status' | 'sync'

export interface DashboardSettings {
  enabled: boolean
  widgets: DashboardWidgetId[]         // aktive Widgets in Anzeigereihenfolge
  briefingEnabled: boolean             // Morning Briefing beim ersten Öffnen am Tag anzeigen
  briefingIncludeCalendar: boolean
  lastBriefingDate: string             // YYYY-MM-DD; leer = nie gezeigt
  calendarDaysAhead: number            // wie viele Tage Kalender voraus zeigen (default 1)
  /**
   * Stand der einmaligen Widget-Nachtrag-Migrationen (siehe `initializeUISettings`).
   * Ohne diesen Merker liefen die Nachträge bei JEDEM App-Start — ein bewusst
   * abgewähltes Widget (z.B. 'radar' samt KI-Relevanzanalyse) kam nach dem
   * nächsten Start immer zurück. Ausschalten hielt also nie.
   */
  widgetMigrationVersion: number
}

export const DASHBOARD_ALL_WIDGETS: DashboardWidgetId[] = ['focus', 'radar', 'activity', 'tasks', 'emails', 'calendar', 'bookings', 'antares', 'project-status', 'sync']

/**
 * Höchste Nummer der Widget-Nachtrag-Migrationen. Wird ein NEUES Widget eingeführt, das
 * bestehende Installationen bekommen sollen: hochzählen und den Nachtrag in
 * `initializeUISettings` an die Kette hängen. Nicht hochzählen für Änderungen an
 * bereits ausgelieferten Widgets — sonst kommt ein abgewähltes Widget zurück.
 */
export const DASHBOARD_WIDGET_MIGRATION_VERSION = 1

const normalizeVaultFolder = (folder: string): string => folder.trim().replace(/^\/+|\/+$/g, '')

// Telegram Bot Settings — nutzt ausschließlich Ollama (lokal oder -cloud-Modelle).
export interface TelegramBotSettings {
  enabled: boolean
  allowedChatIds: string[]      // Whitelist — nur diese Chat-IDs dürfen mit dem Bot reden
  ollamaModel: string            // konkretes Ollama-Modell (lokal oder -cloud)
  briefingIncludeEmails: boolean
  briefingIncludeOverdue: boolean
  priorityFolders: string[]     // Vault-relative Ordnerpfade — Notizen dort werden bei /ask + /inbox bevorzugt
  active: boolean                // true = Bot läuft (wird vom Main-Prozess aus gesetzt/gelesen)
  agentEnabled: boolean         // /agent verfügbar (Tool-Use-Loop)
  agentInboxFolder: string      // Default-Ordner für note_create
  agentMaxIterations: number    // Hard-Limit gegen Loops (1-15)
  agentAllowedTools: string[]   // Tool-Namen, die der Agent benutzen darf
  agentConfirmTools: string[]   // Untermenge — diese erfordern User-Bestätigung
}

// ===== Module-Registry (Kern vs. Plugins) =====
// Kern-Features sind immer aktiv und nicht in dieser Liste.
// Jedes Modul wrapt bestehende uiStore-Flags — der Toggle im Settings-Tab delegiert an diese.
export type ModuleCategory = 'ai' | 'communication' | 'business' | 'learning' | 'research' | 'devices' | 'documents'

export interface ModuleDescriptor {
  id: string
  label: string
  description: string
  category: ModuleCategory
  /** Optional: Markenzeichen/Buchstabe als Icon in der Modul-Liste (z. B. "Z" für Zotero). */
  iconText?: string
  /** Optional: Markenfarbe (Hintergrund des Icon-Badges). */
  iconColor?: string
  /**
   * Nur auf macOS anbieten. Ein Modul, das auf dieser Plattform gar nicht laufen kann,
   * darf nicht einschaltbar sein: Die Rechner-Steuerung liess sich unter Windows und Linux
   * aktivieren, der Schalter erschien am Auftrag — und der Lauf brach dann komplett ab,
   * bevor er begann. Der Auftrag war weg, die Meldung lautete „gibt es nur auf macOS".
   */
  macOnly?: boolean
}

export const MODULE_CATEGORIES: Record<ModuleCategory, string> = {
  ai: 'Lokale KI',
  communication: 'Kommunikation',
  business: 'Business & Automatisierung',
  learning: 'Lernen',
  research: 'Forschung & Wissen',
  devices: 'Geräte',
  documents: 'Dokument-Verarbeitung'
}

export const MODULES: ModuleDescriptor[] = [
  { id: 'notes-chat',       label: 'Notes-Chat',       description: 'Chat mit deinen Notizen als Kontext', category: 'ai' },
  { id: 'smart-connections',label: 'Smart Connections',description: 'Semantisch ähnliche Notizen finden', category: 'ai' },
  { id: 'language-tool',    label: 'LanguageTool',     description: 'Grammatik- und Rechtschreibprüfung im Editor', category: 'ai' },
  { id: 'email',            label: 'Email-Client',     description: 'IMAP/SMTP + KI-Analyse + Entwurfshilfe', category: 'communication' },
  { id: 'workflow-canvas',  label: 'Workflow Canvas',  description: 'Module als verbindbare Bausteine auf einem Canvas — visuelle Prozesse mit lokaler KI', category: 'business' },
  { id: 'flashcards',       label: 'Flashcards & Quiz',description: 'Karteikarten mit Spaced Repetition und Quiz-Modus', category: 'learning' },
  { id: 'semantic-scholar', label: 'Research', description: 'Paper via Semantic Scholar und OpenAlex durchsuchen und zitieren', category: 'research' },
  { id: 'zotero',           label: 'Zotero',           description: 'Bibliothek durchsuchen, Zitate einfügen (⌘⇧Z)', category: 'research', iconText: 'Z', iconColor: '#cc2936' },
  { id: 'readwise',         label: 'Readwise',         description: 'Highlights aus Readwise synchronisieren', category: 'research' },
  { id: 'docling',          label: 'Docling',          description: 'PDF-Textextraktion via Docling-Server', category: 'documents' },
  { id: 'vision-ocr',       label: 'Vision OCR',       description: 'Bilder und Scans per Vision-Modell in Text umwandeln', category: 'documents' },
  { id: 'speech',           label: 'Sprache',          description: 'Vorlesen (TTS) und Diktieren (Whisper, läuft offline in der App) in Editor & Flashcards', category: 'ai' },
  { id: 'project-rag',      label: 'Notizen befragen (RAG)', description: 'Projektordner oder den ganzen Vault semantisch befragen — Index, Embedding & Antwort lokal; der Vault-Index braucht ein eigenes Opt-in pro Vault', category: 'ai' },
  { id: 'web-research',     label: 'Webrecherche',     description: 'Websuche für Chat und Notiz-Agent, mit Quellen — nur wenn eingeschaltet. Suchdienst: Tavily (empfohlen), Linkup (EU) oder eine eigene Suchmaschine (SearXNG)', category: 'ai' },
  { id: 'agent-shell',      label: 'Agent-Shell',      macOnly: true,      description: 'Der Notiz-Agent darf nach Freigabe pro Lauf Befehle und Skripte ausführen — in einer Sandbox mit Schutzgrenzen (nur Anhänge lesen, nur Arbeitsordner schreiben, kein Netz); experimentell, derzeit macOS', category: 'ai' },
  { id: 'agent-mcp',        label: 'Externe Werkzeuge', description: 'Der Notiz-Agent darf freigegebene Werkzeuge externer Systeme abfragen (MCP), z.B. ein ERP. Drei Stufen: hier einschalten, Server und einzelne Werkzeuge in den Einstellungen freigeben, Server pro Lauf wählen. Lokale Programme laufen in einer Sandbox. Ob ein Werkzeug nur liest, legt das fremde System fest — nicht MindGraph', category: 'ai' },
  { id: 'agent-computer',   label: 'Rechner-Steuerung', macOnly: true, description: 'Der Notiz-Agent darf ein Ergebnis weiterreichen — Datei öffnen, im Finder zeigen, Mail-Entwurf in Apple Mail, drucken. Drei Stufen: hier einschalten, dann pro Lauf ein Schalter, dann eine Bestätigung beim Start. Kein Skript, keine Kurzbefehle, nichts holt Daten von aussen; Mails nie gesendet. Experimentell, nur macOS', category: 'ai' },
  { id: 'image-generation', label: 'Bild-Generierung', description: 'Bilder mit Google Nano Banana erzeugen (Cloud, eigener API-Key) — nutzbar im Marketing-Tab und Notiz-Agenten', category: 'ai' }
]

export type TtsEngine = 'system' | 'elevenlabs'
export type SttEngine = 'transformers' | 'whisper-cli'
export type TransformersWhisperModel = 'tiny' | 'base' | 'small'

export interface SpeechSettings {
  enabled: boolean
  ttsEngine: TtsEngine       // 'system' = Web Speech API (OS-Stimmen), 'elevenlabs' = Cloud
  ttsVoice: string           // voiceURI aus speechSynthesis.getVoices(); leer = Default
  ttsRate: number            // 0.5 – 2.0 (1.0 = normal)
  ttsPitch: number           // 0.5 – 2.0 (1.0 = normal)
  /**
   * deviceId des Aufnahmegeräts. Leer = macOS-Standard.
   * Ohne diese Wahl hängt die Aufnahme daran, welches Mikrofon das System gerade
   * bevorzugt — ein stummes eingebautes Mikrofon macht die Funktion dann unbenutzbar,
   * ohne dass die App etwas dagegen tun kann.
   */
  inputDeviceId: string
  sttLanguage: string        // Whisper-Sprachcode: 'de', 'en', 'auto'
  sttEngine: SttEngine       // 'transformers' = im Browser via WebGPU/WASM, 'whisper-cli' = lokales CLI (Power-User)
  transformersModel: TransformersWhisperModel  // Modellgröße fürs eingebaute Whisper (tiny ~39MB / base ~80MB / small ~244MB)
  flashcardsAutoPlay: boolean  // Karten automatisch vorlesen beim Wechsel
  whisperCommand: string     // CLI-Befehl; 'auto' = automatisch erkennen (whisper, whisper-cpp, whisper-ctranslate2)
  whisperModel: string       // 'tiny', 'base', 'small', 'medium', 'large'
  // ElevenLabs
  elevenlabsVoiceId: string  // voice_id, leer = kein Voice gewählt
  elevenlabsVoiceName: string // Anzeige-Name (für UI, keine API-Relevanz)
  elevenlabsModel: string    // 'eleven_multilingual_v2' | 'eleven_turbo_v2_5' | 'eleven_flash_v2_5'
  elevenlabsStability: number // 0 – 1
  elevenlabsSimilarity: number // 0 – 1
}

/**
 * Referenzzeiten für die Zeitersparnis (Effizienzindex).
 *
 * Bewusst leer voreingestellt: Die Anzeige darf NUR auf einer vom Nutzer selbst
 * eingetragenen Vergleichsdauer beruhen. Eine geratene Voreinstellung würde aus einer
 * Schätzung des Nutzers eine Behauptung der App machen.
 */
export interface ImpactSettings {
  referenceMinutes: ReferenceMinutes
  /** Tagesbilanz in der Statusleiste. An, aber abschaltbar — eine dauerhaft sichtbare
   *  Zahl über die eigene Arbeit will nicht jeder ständig vor sich haben. */
  showInStatusBar: boolean
  /**
   * Optionaler Stundensatz für den Zeitwert — eine offengelegte Szenariorechnung, kein
   * Geldfluss. Ohne Eintrag bleibt der Zeitwert ungerechnet; die App rät keinen Satz.
   */
  hourlyRate?: number | null
  /** ISO-Währungscode des Stundensatzes. Eine Nettorechnung gegen die USD-Ausgaben gibt es nur bei USD. */
  currency?: string
  /** Woher jede Referenzzeit stammt: geschätzt (Default) oder selbst gestoppt. */
  referenceSources?: ReferenceSources
  /**
   * Referenzzeit je Skill (Schlüssel = opake, vault-gebundene Kennung aus `noteSkillsList`
   * → `activityId`). Feiner als die Art: „Dokument" deckt ein Anschreiben wie einen
   * Foliensatz ab. Nur Nutzerangaben; der Main bereinigt vor dem Speichern.
   */
  skillReferences?: SkillReferences
  /** Skills, für die die Ergebniskarte nicht mehr nach der Referenzzeit fragt. */
  skillReferenceDismissed?: string[]
}

interface UIState {
  // Allgemein
  viewMode: ViewMode
  theme: Theme
  accentColor: AccentColor
  backgroundColor: BackgroundColor
  loadLastVaultOnStart: boolean
  /** Beim Start bei GitHub nach einer neuen Version fragen. Firmen-IT verteilt Updates oft selbst. */
  updateCheckOnStart: boolean
  language: Language
  fontFamily: FontFamily

  // Editor Settings
  editorFontSize: number
  editorLineNumbers: boolean
  editorDefaultView: EditorViewMode
  autoSaveInterval: number // in Millisekunden, 0 = deaktiviert
  editorHeadingFolding: boolean // Überschriften auf-/zuklappen
  editorOutlining: boolean // Einrückungsbasiertes Outlining (Listen etc.)
  outlineStyle: OutlineStyle // Outlining-Design: 'default', 'lines', 'minimal', 'bullets', 'dashes'
  editorShowWordCount: boolean // Wort-/Zeichenzähler anzeigen
  editorShowBacklinks: boolean // Backlinks-Bereich unter dem Editor anzeigen
  editorShowContextPanel: boolean // Kontextspalte rechts im Editor (Verknüpft/Ähnlich/Karteikarten)
  editorLastExport: EditorLastExport | null // „Zuletzt"-Gedächtnis des Export-Menüs
  editorHeaderActions: EditorHeaderActions // optionale Aktionen in der Editor-Kopfzeile
  imagesFolder: string // Vault-relativer Ordner für Bild-Drops/Pastes (default '.attachments')

  // UI State
  sidebarWidth: number
  sidebarVisible: boolean
  editorPreviewSplit: boolean
  textSplitEnabled: boolean  // Text-Split: zwei Notizen nebeneinander
  textSplitPosition: number  // Position des Text-Split Dividers (0-100)
  canvasFilterPath: string | null // null = alle anzeigen, sonst Ordnerpfad
  canvasViewMode: CanvasViewMode // 'cards' = Karten mit Titel, 'dots' = Punkte
  canvasShowEdges: boolean // Verbindungslinien anzeigen
  canvasShowTags: boolean // Tags in Karten anzeigen
  canvasShowLinks: boolean // Link-Anzahl in Karten anzeigen
  canvasShowImages: boolean // Bilder in Karten anzeigen
  canvasShowSummaries: boolean // Zusammenfassungen/Callouts in Karten anzeigen
  canvasCompactMode: boolean // Kompakt-Modus: nur Titel anzeigen
  canvasReadMode: boolean // Lese-Modus: Hover-Zoom aktiv, kein Bearbeiten
  canvasHoverScale: number // Hover-Vergrößerung im Lesemodus (1-8)
  canvasDefaultCardWidth: number // Standard-Kartenbreite (150-500)
  splitPosition: number // Prozent für Editor-Breite im Split-Modus (0-100)
  fileTreeDisplayMode: FileTreeDisplayMode // 'name' = nur Dateiname, 'path' = voller Pfad
  fileTreeKindFilter: NoteKindId[]
  notesRootFolder: string // Relativer Pfad im Vault für neue Arbeitsnotizen
  projectsRootFolder: string // Relativer Pfad im Vault für Projekt-Ordner (Crystallizer)
  pendingTemplateInsert: PendingTemplateInsert | null // Template das in Editor eingefügt werden soll
  pendingAgentContext: PendingAgentContext | null // Datei, die der Editor als KI-Kontext anhängen soll

  // LLM AI Settings (Ollama & LM Studio)
  ollama: LLMSettings

  // Brain (lokales Tagesgedächtnis — Phase 1)
  brain: BrainSettings

  // PDF Companion Settings
  pdfCompanionEnabled: boolean  // PDF Companion-Dateien automatisch erstellen
  pdfDisplayMode: PdfDisplayMode  // Anzeige im FileTree: 'both', 'companion-only', 'pdf-only'

  // FileTree Icon Settings
  iconSet: IconSet  // 'default' | 'minimal' | 'colorful' | 'emoji'

  // KI-Features (für ältere Rechner ohne Ollama deaktivierbar)
  smartConnectionsEnabled: boolean
  notesChatEnabled: boolean
  projectRagEnabled: boolean
  flashcardsEnabled: boolean
  workflowCanvasEnabled: boolean
  webResearchEnabled: boolean
  /**
   * Petrol-Chat: Websuche als Recherche-Schleife — das Modell sucht und liest selbst, bis die Frage
   * beantwortbar ist (main/llm/petrolWebLoop.ts). Standard seit 26.10.2026; aus = feste Suche
   * (schnell/gründlich). Der Main liest den Schlüssel selbst, fehlt er, gilt an.
   */
  petrolWebLoop: boolean
  /**
   * Petrol-Chat, Schalter „Notizen“: Folgefragen („und wann war das?“) vor der Suche eigenständig
   * umformulieren (shared/vaultFollowUp.ts). Ein zusätzlicher kurzer Modellaufruf je Folgefrage.
   * Opt-in, Standard aus: der Main liest den Schlüssel selbst und nutzt den Verlauf nur bei
   * ausdrücklichem `true`. Geändert wird über `setPetrolVaultFollowUpDurable` (sofort gespeichert).
   */
  petrolVaultFollowUp: boolean
  /**
   * Petrol-Chat: Prüfzeichen, Legende und „Prüfung je Satz“ in Webantworten (Quellenkritik).
   * Standard aus (Nutzerentscheidung 26.10.2026): Nutzer wollen eine Antwort, mit der sie etwas
   * anfangen können; Fußnoten und Quellen genügen zum Selbstprüfen. Wer prüfen will, schaltet ein.
   */
  petrolWebCheckMarks: boolean
  /**
   * Petrol-Chat: Aufbewahrung gespeicherter Gespräche in Tagen ab der letzten Nachricht, 0 = nie
   * löschen (Teil 1, chat-verlauf-notizen-bilder.md). Der Main liest den Wert aus ui-settings.json
   * (`normalizeRetention`, Standard 90).
   */
  petrolChatRetentionDays: ChatRetentionDays
  /** Abschnitt „Gespräche“ in der Seitenleiste aufgeklappt (Teil 1, Nutzer 05.11.2026). */
  petrolChatHistoryOpen: boolean
  /**
   * Petrol-Chat: Globus bleibt nach dem Senden an und gilt auch für neue Chats (Nutzerwunsch
   * 28.10.2026). Der letzte Klick auf den Globus setzt den Wert, es gibt keinen eigenen Schalter.
   */
  petrolWebSticky: boolean
  /** Einmalig: Globus auf „automatisch“ umgestellt (07.11.2026). */
  petrolWebAutoMigrated: boolean
  /** Einmalig: Bestandsschutz der Antares-Adresse gelaufen (11/2026, G01). Neue Profile: true. */
  antaresTargetMigrated: boolean
  // Shell-Zugriff des Notiz-Agenten (experimentell): erste Stufe des Opt-ins; die zweite
  // ist der Schalter pro Lauf. Der Main prüft dieses Flag in ui-settings.json selbst.
  agentShellEnabled: boolean
  /** Modul „Rechner-Steuerung": erlaubt dem Notiz-Agenten, andere Programme anzusprechen. */
  agentComputerEnabled: boolean
  /** Modul „Externe Werkzeuge" (MCP). Erste Stufe des Opt-ins; der Main liest das Flag selbst. */
  agentMcpEnabled: boolean
  /** Welche Vorgänge und Programme dabei freigegeben sind (siehe shared/computerControl.ts). */
  agentComputer: ComputerControlSettings
  // Schutzgrenzen der Shell (shared/shellGuardrails.ts). Der Main liest sie aus ui-settings.json.
  agentShell: ShellGuardrails
  // Spiegel der Main-seitigen Webrecherche-Config (0d) — nur zum Anzeigen in der KI-Leiste
  // (Provider-Tooltip, „konfiguriert?"). NICHT persistiert; wird per IPC geladen/aktualisiert.
  webResearchConfig: { provider: 'tavily' | 'searxng' | 'linkup'; searxngUrl: string; hasTavilyKey: boolean; hasLinkupKey: boolean } | null
  /** Bild-Generierung (Google Nano Banana, Cloud, eigener Key) — opt-in. Key liegt via safeStorage im Main. */
  imageGenerationEnabled: boolean
  /** Version der ausdrücklichen Zustimmung zu Cloud-Läufen des Agenten mit Vault-Zugriff
   *  (shared/agentRoute NOTE_AGENT_CLOUD_CONSENT_VERSION). Der Main liest sie selbst. */
  noteAgentCloudConsentVersion: number
  setNoteAgentCloudConsentVersion: (version: number) => void
  /** Kontextfenster lokaler Agentenläufe in Token (shared/agentContext.ts). Der Main liest den Wert selbst. */
  noteAgentLocalContextTokens: number
  setNoteAgentLocalContextTokens: (tokens: number) => void
  /** Kostengrenze je Cloud-Lauf des Notiz-Agenten in USD, 0 = aus (shared/agentCostLimit.ts). Der Main liest sie beim Laufstart. */
  noteAgentCostLimitUsd: number
  setNoteAgentCostLimitUsd: (usd: number) => void
  /** Agent-Gedächtnis (Regel-Vorschläge nach Läufen, Regeln in jedem Lauf). Standard aus; der Main liest den Wert selbst. */
  noteAgentMemoryEnabled: boolean
  setNoteAgentMemoryEnabled: (enabled: boolean) => void
  /** Zustimmung „Bilder an Cloud-Anbieter senden“ im Petrol-Chat, je Anbieter die Version
   *  (shared/chatImageGate CHAT_IMAGE_CLOUD_CONSENT_VERSION). Der Main liest sie selbst. */
  chatImageCloudConsent: { openrouter?: number; llmbase?: number }
  /** Nicht persistiert: eine Änderung der Bild-Zustimmung wird gerade gespeichert (Codex F54). */
  chatImageConsentSaving: boolean
  /**
   * Eine Einstellung, die der Main für Fragen an die Notizen von der Platte liest, wird gerade
   * gespeichert: der Schalter „Folgefragen eigenständig machen“ (Codex F17) oder die Cloud-Freigabe
   * „Notizen im Chat“ (Antigravity F22). Solange sperrt der Chat Fragen an die Notizen und
   * Lernkarten aus Notiz-Antworten, und die beiden Schalter selbst sind gesperrt — sonst träfe eine
   * Aktion direkt nach dem Ausschalten noch den alten Stand. Nie gespeichert.
   */
  petrolVaultFollowUpSaving: boolean
  setChatImageCloudConsent: (provider: 'openrouter' | 'llmbase', version: number) => void
  semanticScholarEnabled: boolean
  zoteroEnabled: boolean

  // Sprache (TTS + STT)
  speech: SpeechSettings

  // Task-Zählung: Ordner ausschließen. taskIncludedFolders sind Wieder-Aufnahme-Overrides
  // unterhalb ausgeschlossener Ordner — der tiefste Treffer entscheidet (shared/taskFolderFilter.ts).
  taskExcludedFolders: string[]
  taskIncludedFolders: string[]

  // Smart Connections Gewichtungen
  smartConnectionsWeights: SmartConnectionsWeights

  // Smart Connections Reranker (LLM-as-Judge über das gewählte Ollama-Chat-Modell,
  // utils/reranker/reranker.ts → IPC ollama-rerank-pair). Wenn an: nach Embedding-Sort
  // werden die Top-10 Kandidaten paarweise bewertet und neu sortiert. Kein eigener Download.
  smartConnectionsRerankerEnabled: boolean

  // Docling PDF Extraction Settings
  docling: DoclingSettings
  // Vision OCR (Ollama Vision Models)
  visionOcr: VisionOcrSettings

  // Readwise Settings
  readwise: ReadwiseSettings

  // LanguageTool Settings
  languageTool: LanguageToolSettings

  // Email Settings
  email: EmailSettings

  // Generische Plugin-Konfiguration (A-pre Schritt 3): pro pluginId ein Settings-Objekt,
  // ohne dass der uiStore die Form eines konkreten Plugins kennt. Antares, edoobox, marketing
  // und remarkable laufen hierüber (state.antares/edoobox/marketing/remarkable.* entfernt).
  pluginConfig: Record<string, Record<string, unknown>>

  // Daily Note Settings
  dailyNote: DailyNoteSettings

  // Migration-Marker: einmalige Resets, die bei bestehenden Usern beim
  // App-Start nachgezogen werden. Aktuell nur ein Eintrag — beim ersten Start
  // nach diesem Build wird editorDefaultView hart auf 'preview' gesetzt
  // (Direktive: Markdown-Editing ist out-of-the-box für niemanden lesbar).
  editorDefaultViewForcedToPreview: boolean
  // einmalige Migration: altes warmes Default-Design (cream/terracotta) → weiß/ink
  appearanceMigratedToLight: boolean
  // einmalige Migration: Google-Imagen-Key aus pluginConfig.marketing (Klartext-localStorage)
  // → safeStorage im Main (image-generation-Modul)
  imagenKeyMigratedToSafeStorage: boolean

  // Update-Checker & What's New
  lastSeenVersion: string
  updateAvailable: UpdateInfo | null
  whatsNewOpen: boolean

  // Custom Colors
  customAccentColor: string
  customBackgroundColorLight: string
  customBackgroundColorDark: string

  // Custom Logo
  customLogo: string | null

  // System-RAM (GB), beim Start einmal ermittelt. Transient (nicht persisted) — für
  // die Weak-HW-Warnung an den Modell-Pickern. null = noch nicht ermittelt.
  systemTotalRamGb: number | null

  // Onboarding
  onboardingCompleted: boolean
  onboardingOpen: boolean
  /** Geführte Anbieter-Einrichtung außerhalb des Onboardings (Chat/Agent ohne Modell). */
  cloudSetupOpen: boolean
  setCloudSetupOpen: (open: boolean) => void
  /** Transient (nicht persistiert): direkt nach Onboarding-Abschluss die Willkommen-Notiz öffnen */
  welcomeNotePending: boolean
  brainLensActive: boolean
  helpGuideOpen: boolean

  // Slash Commands
  slashCommandDateFormat: string
  slashCommandTimeFormat: string

  // Formatting Toolbar
  showFormattingToolbar: boolean
  showRawEditor: boolean
  /** Einmaliger Hinweis „Lesemodus — Cmd+E zum Schreiben" wurde weggeklickt oder durch Moduswechsel erledigt */
  readingModeHintDismissed: boolean

  // Präsentationsmodus: schaltet ganzflächige Weichzeichner und Übergänge ab. Gedacht für
  // Beamer/AirPlay, wo Chromium oft auf Software-Rendering zurückfällt und genau diese Effekte
  // die Oberfläche unbenutzbar machen.
  presentationMode: boolean
  /** Der Hinweis „riskante Bildschirm-Konstellation" wurde für diese Sitzung weggeklickt. */
  presentationHintDismissed: boolean

  // User Profile
  userProfile: UserProfile
  /** Schwerpunkt: Startansicht + hervorgehobener Knopf (shared/workFocus.ts). Schaltet nichts aus. */
  workFocus: WorkFocus
  /** Womit ein neuer Agent-Tab öffnet: Chat oder Auftrag (docs/codex-collab/chat-und-agent.md). */
  agentTabDefaultMode: AgentTabMode

  // Actions
  setViewMode: (mode: ViewMode) => void
  /** Tab-Fläche sichtbar machen: nur aus der alleinigen Brain-/Graph-Ansicht zurück zu einer
   *  Fläche. Split bleibt Split (docs/codex-collab/ansichts-leiste-logik.md, F04). */
  showTabArea: () => void
  setTheme: (theme: Theme) => void
  setAccentColor: (color: AccentColor) => void
  setBackgroundColor: (color: BackgroundColor) => void
  setLoadLastVaultOnStart: (value: boolean) => void
  setUpdateCheckOnStart: (value: boolean) => void
  setLanguage: (lang: Language) => void
  setFontFamily: (font: FontFamily) => void
  setEditorFontSize: (size: number) => void
  setEditorLineNumbers: (show: boolean) => void
  setEditorDefaultView: (mode: EditorViewMode) => void
  setAutoSaveInterval: (interval: number) => void
  setEditorHeadingFolding: (enabled: boolean) => void
  setEditorOutlining: (enabled: boolean) => void
  setOutlineStyle: (style: OutlineStyle) => void
  setEditorShowWordCount: (show: boolean) => void
  setEditorShowBacklinks: (show: boolean) => void
  setEditorShowContextPanel: (show: boolean) => void
  setEditorLastExport: (lastExport: EditorLastExport) => void
  setEditorHeaderActions: (settings: Partial<EditorHeaderActions>) => void
  setImagesFolder: (folder: string) => void
  setSidebarWidth: (width: number) => void
  toggleSidebar: () => void
  toggleEditorPreview: () => void
  setTextSplitEnabled: (enabled: boolean) => void
  setTextSplitPosition: (position: number) => void
  setCanvasFilterPath: (path: string | null) => void
  setCanvasViewMode: (mode: CanvasViewMode) => void
  setCanvasShowEdges: (show: boolean) => void
  setCanvasShowTags: (show: boolean) => void
  setCanvasShowLinks: (show: boolean) => void
  setCanvasShowImages: (show: boolean) => void
  setCanvasShowSummaries: (show: boolean) => void
  setCanvasCompactMode: (compact: boolean) => void
  setCanvasReadMode: (read: boolean) => void
  setCanvasHoverScale: (scale: number) => void
  setCanvasDefaultCardWidth: (width: number) => void
  setSplitPosition: (position: number) => void
  setFileTreeDisplayMode: (mode: FileTreeDisplayMode) => void
  setFileTreeKindFilter: (kinds: NoteKindId[]) => void
  toggleFileTreeKindFilter: (kind: NoteKindId) => void
  showOnlyFileTreeKind: (kind: NoteKindId) => void
  setNotesRootFolder: (folder: string) => void
  setProjectsRootFolder: (folder: string) => void
  setPendingTemplateInsert: (template: PendingTemplateInsert | null) => void
  setPendingAgentContext: (ctx: PendingAgentContext | null) => void
  setOllama: (settings: Partial<LLMSettings>) => void
  setBrain: (settings: Partial<BrainSettings>) => void
  setPdfCompanionEnabled: (enabled: boolean) => void
  setPdfDisplayMode: (mode: PdfDisplayMode) => void
  setIconSet: (set: IconSet) => void
  setSmartConnectionsEnabled: (enabled: boolean) => void
  setNotesChatEnabled: (enabled: boolean) => void
  setProjectRagEnabled: (enabled: boolean) => void
  setFlashcardsEnabled: (enabled: boolean) => void
  setWorkflowCanvasEnabled: (enabled: boolean) => void
  setWebResearchEnabled: (enabled: boolean) => void
  setPetrolWebLoop: (on: boolean) => void
  setPetrolVaultFollowUp: (on: boolean) => void
  setPetrolWebCheckMarks: (on: boolean) => void
  setPetrolChatRetentionDays: (days: ChatRetentionDays) => void
  setPetrolChatHistoryOpen: (open: boolean) => void
  setPetrolWebSticky: (on: boolean) => void
  setAgentShellEnabled: (enabled: boolean) => void
  setAgentShell: (patch: Partial<ShellGuardrails>) => void
  setAgentComputerEnabled: (enabled: boolean) => void
  setAgentMcpEnabled: (enabled: boolean) => void
  setAgentComputer: (patch: Partial<ComputerControlSettings>) => void
  setImageGenerationEnabled: (enabled: boolean) => void
  setWebResearchConfig: (config: { provider: 'tavily' | 'searxng' | 'linkup'; searxngUrl: string; hasTavilyKey: boolean; hasLinkupKey: boolean } | null) => void
  setSemanticScholarEnabled: (enabled: boolean) => void
  setZoteroEnabled: (enabled: boolean) => void
  setSpeech: (settings: Partial<SpeechSettings>) => void
  toggleTaskExcludedFolder: (folderPath: string) => void
  setSmartConnectionsWeights: (weights: Partial<SmartConnectionsWeights>) => void
  setSmartConnectionsRerankerEnabled: (enabled: boolean) => void
  setDocling: (settings: Partial<DoclingSettings>) => void
  setVisionOcr: (settings: Partial<VisionOcrSettings>) => void
  setReadwise: (settings: Partial<ReadwiseSettings>) => void
  setLanguageTool: (settings: Partial<LanguageToolSettings>) => void
  setEmail: (settings: Partial<EmailSettings>) => void
  /** Generischer Patch-Setter für die Plugin-Config eines pluginId (A-pre Schritt 3). */
  setPluginConfig: (pluginId: string, patch: Record<string, unknown>) => void
  /** Setzt einen manifest-deklarierten Boolean-Pfad, ohne eine Plugin-ID im Kern zu kennen. */
  setBooleanSettingPath: (path: string, value: boolean) => void
  setDailyNote: (settings: Partial<DailyNoteSettings>) => void
  setLastSeenVersion: (version: string) => void
  setUpdateAvailable: (info: UpdateInfo | null) => void
  setWhatsNewOpen: (open: boolean) => void
  setCustomAccentColor: (color: string) => void
  setCustomBackgroundColorLight: (color: string) => void
  setCustomBackgroundColorDark: (color: string) => void
  setCustomLogo: (logo: string | null) => void
  removeCustomLogo: () => void
  setOnboardingCompleted: (completed: boolean) => void
  setOnboardingOpen: (open: boolean) => void
  setWelcomeNotePending: (pending: boolean) => void
  setBrainLensActive: (active: boolean) => void
  setSystemTotalRamGb: (gb: number | null) => void
  setHelpGuideOpen: (open: boolean) => void
  setSlashCommandDateFormat: (format: string) => void
  setSlashCommandTimeFormat: (format: string) => void
  setShowFormattingToolbar: (show: boolean) => void
  setReadingModeHintDismissed: (dismissed: boolean) => void
  setShowRawEditor: (show: boolean) => void
  setPresentationMode: (enabled: boolean) => void
  setPresentationHintDismissed: (dismissed: boolean) => void
  setUserProfile: (profile: UserProfile) => void
  applyProfileDefaults: (profile: UserProfile) => void
  setWorkFocus: (focus: WorkFocus) => void
  setAgentTabDefaultMode: (mode: AgentTabMode) => void
  /** Onboarding erneut öffnen (⇧⌘O und Hilfe). Schwerpunkt bleibt — der Schritt wählt ihn vor. */
  restartOnboarding: () => void

  // Transport (Quick Capture)
  transport: TransportSettings
  setTransport: (settings: Partial<TransportSettings>) => void

  dashboard: DashboardSettings
  setDashboard: (settings: Partial<DashboardSettings>) => void

  // Effizienzindex: Referenzzeiten je Tätigkeitsart
  impact: ImpactSettings
  setReferenceMinutes: (type: ValuedType, minutes: number | null) => void
  setReferenceSource: (type: ValuedType, source: ReferenceSource) => void
  /** null oder 0 löscht die Referenz; `label` = Anzeigename des Skills zum Zeitpunkt der Eingabe. */
  setSkillReference: (id: string, minutes: number | null, label?: string, vault?: string) => void
  setSkillReferenceSource: (id: string, source: ReferenceSource) => void
  dismissSkillReferencePrompt: (id: string) => void
  setImpact: (settings: Partial<ImpactSettings>) => void

  // Telegram Bot
  telegramBot: TelegramBotSettings
  setTelegramBot: (settings: Partial<TelegramBotSettings>) => void

  // Aufgaben-Vorlauf (Lead Time)
  taskLeadTime: TaskLeadTime
  setTaskLeadTime: (settings: Partial<TaskLeadTime>) => void

  // Quick-Event-Modal (transient)
  quickEventModalOpen: boolean
  setQuickEventModalOpen: (open: boolean) => void
}

// Default-Werte für den Store
const defaultState = {
  // Allgemein
  viewMode: 'split' as ViewMode,
  theme: 'system' as Theme,
  accentColor: 'ink' as AccentColor,
  backgroundColor: 'default' as BackgroundColor,
  loadLastVaultOnStart: true,
  updateCheckOnStart: true,
  language: 'de' as Language,
  fontFamily: 'system' as FontFamily,

  // Editor Settings
  editorFontSize: 15,
  editorLineNumbers: true,
  editorDefaultView: 'preview' as EditorViewMode,
  autoSaveInterval: 500,
  editorHeadingFolding: false,
  editorOutlining: false,
  outlineStyle: 'default' as OutlineStyle,
  editorShowWordCount: true,
  editorShowBacklinks: true,
  editorShowContextPanel: true,
  editorLastExport: null as EditorLastExport | null,
  editorHeaderActions: {
    languageTool: true,
    pdf: true,
    remarkable: true,
    docx: true,
    wordpress: true,
    mp3: true
  } as EditorHeaderActions,
  imagesFolder: '.attachments',

  // UI State
  sidebarWidth: 250,
  sidebarVisible: true,
  editorPreviewSplit: true,
  textSplitEnabled: false,
  textSplitPosition: 50,
  canvasFilterPath: null as string | null,
  canvasViewMode: 'cards' as CanvasViewMode,
  canvasShowEdges: true,
  canvasShowTags: false,
  canvasShowLinks: true,
  canvasShowImages: true,
  canvasShowSummaries: true,
  canvasCompactMode: false,
  canvasReadMode: false,
  canvasHoverScale: 3.6,
  canvasDefaultCardWidth: 280, // Standard: 280px
  splitPosition: 50,
  fileTreeDisplayMode: 'name' as FileTreeDisplayMode,
  fileTreeKindFilter: ['problem', 'solution', 'info'] as NoteKindId[],
  notesRootFolder: '',
  projectsRootFolder: '',
  pendingTemplateInsert: null as PendingTemplateInsert | null,
  pendingAgentContext: null as PendingAgentContext | null,

  // LLM AI Settings (Ollama & LM Studio)
  ollama: {
    enabled: true,
    backend: 'ollama' as LLMBackend,
    localOnly: false,
    selectedModel: '',
    defaultTranslateLanguage: 'en' as AILanguageCode,
    lmStudioPort: 1234,
    moduleModelOverrides: {
      brain: '',
      'task-extraction': '',
      'mail-summary': '',
      'dashboard-snapshot': '',
      'smart-connections': '',
      'project-status': '',
      'note-agent': ''
    },
    projectRagEmbeddingModel: 'bge-m3',
    openrouter: { ...DEFAULT_OPENROUTER_SETTINGS },
    llmbase: { ...DEFAULT_LLMBASE_SETTINGS }
  },

  // Brain (lokales Tagesgedächtnis)
  brain: {
    folderPath: '800 - 🧠 brain',
    autoConsolidateEnabled: true,
    autoConsolidateTime: '21:30'
  } as BrainSettings,

  // PDF Companion Settings
  pdfCompanionEnabled: true,
  pdfDisplayMode: 'companion-only' as PdfDisplayMode,

  // FileTree Icon Settings
  iconSet: 'default' as IconSet,

  // Task-Zählung: Ordner ausschließen
  taskExcludedFolders: [] as string[],
  taskIncludedFolders: [] as string[],

  // KI-Features (opt-in - Human in the Loop)
  smartConnectionsEnabled: false,
  notesChatEnabled: false,
  projectRagEnabled: false,
  flashcardsEnabled: true,
  workflowCanvasEnabled: false,
  webResearchEnabled: false,
  petrolWebLoop: true,
  petrolVaultFollowUp: false,
  petrolWebCheckMarks: false,
  petrolChatRetentionDays: CHAT_RETENTION_DEFAULT,
  petrolChatHistoryOpen: true,
  // Standard an (07.11.2026): mit automatischer Websuche entscheidet das Modell selbst, ob es sucht.
  petrolWebSticky: true,
  petrolWebAutoMigrated: true,
  antaresTargetMigrated: true,
  agentShellEnabled: false,
  agentShell: { ...DEFAULT_SHELL_GUARDRAILS },
  agentComputerEnabled: false,
  agentMcpEnabled: false,
  agentComputer: { ...DEFAULT_COMPUTER_CONTROL, verbs: { ...DEFAULT_COMPUTER_CONTROL.verbs }, apps: [] },
  webResearchConfig: null,
  imageGenerationEnabled: false,
  noteAgentCloudConsentVersion: 0,
  noteAgentLocalContextTokens: 32_768,
  noteAgentCostLimitUsd: AGENT_COST_LIMIT_DEFAULT_USD,
  noteAgentMemoryEnabled: false,
  chatImageCloudConsent: {},
  chatImageConsentSaving: false,
  petrolVaultFollowUpSaving: false,
  semanticScholarEnabled: true,
  zoteroEnabled: true,

  // Sprache (TTS + STT) - opt-in, standardmäßig aus
  speech: {
    enabled: false,
    ttsEngine: 'system',
    ttsVoice: '',
    ttsRate: 1.0,
    ttsPitch: 1.0,
    inputDeviceId: '',
    sttLanguage: 'de',
    sttEngine: 'transformers',
    transformersModel: 'base',
    flashcardsAutoPlay: false,
    whisperCommand: 'auto',
    whisperModel: 'base',
    elevenlabsVoiceId: '',
    elevenlabsVoiceName: '',
    elevenlabsModel: 'eleven_multilingual_v2',
    elevenlabsStability: 0.5,
    elevenlabsSimilarity: 0.75
  } as SpeechSettings,

  // Smart Connections Gewichtungen (Summe sollte 100 ergeben)
  smartConnectionsWeights: {
    embedding: 50,   // Semantische Ähnlichkeit
    keyword: 30,     // Keyword-Match
    wikilink: 10,    // Explizite Wikilinks
    tags: 10,        // Tag-Überlappung
    folder: 0        // Ordner-Nähe (default: 0)
  },

  smartConnectionsRerankerEnabled: false,

  // Docling PDF Extraction Settings
  docling: {
    enabled: false,
    url: 'http://localhost:5001',
    ocrEnabled: false,
    ocrLanguages: ['de', 'en']
  },

  // Vision OCR Settings
  visionOcr: {
    enabled: false,
    model: '',
    pageWidth: 800
  },

  // Readwise Settings
  readwise: {
    enabled: false,
    apiKey: '',
    syncFolder: '500 - 📚 Readwise',
    autoSync: false,
    autoSyncInterval: 60,
    lastSyncedAt: '',
    syncCategories: {
      books: true,
      articles: true,
      tweets: false,
      podcasts: true,
      supplementals: false
    }
  },

  // LanguageTool Settings
  languageTool: {
    enabled: false,
    mode: 'local' as const,
    url: 'http://localhost:8010',
    apiUsername: '',
    apiKey: '',
    language: 'auto',
    autoCheck: false,
    autoCheckDelay: 1500,
    ignoredRules: []
  },

  // Email Settings
  email: {
    enabled: false,
    accounts: [],
    fetchIntervalMinutes: 15,
    instructionNotePath: '',
    inboxFolderName: '‼️📧 - emails',
    relevanceThreshold: 30,
    maxEmailsPerFetch: 2, // konservativ: kleine Analyse-Batches → schwache Hardware (8 GB) steigt nicht aus. Power-User hochsetzen.
    retainDays: 30,
    autoAnalyze: true,
    lowPowerMode: false,
    lowPowerModeAutoApplied: false,
    analysisModel: '',
    signature: '',
    signatureImagePath: '',
    activeFolders: {},
    markSeenOnOpen: false
  },

  // Generische Plugin-Config (A-pre Schritt 3) — antares/edoobox/marketing/remarkable leben hier
  // (pluginConfig.<id>), Defaults im Kern (ANTARES_DEFAULTS / EDOOBOX_DEFAULTS / …).
  pluginConfig: {},

  // Daily Note
  dailyNote: {
    enabled: true,
    folderPath: '',
    templateId: 'dailyNote',
    dateFormat: 'DD.MM.YY'
  },

  // Update-Checker & What's New
  editorDefaultViewForcedToPreview: false,
  appearanceMigratedToLight: false,
  imagenKeyMigratedToSafeStorage: false,
  lastSeenVersion: '',
  updateAvailable: null as UpdateInfo | null,
  whatsNewOpen: false,

  // Custom Colors
  customAccentColor: '#d4875a',
  customBackgroundColorLight: '#ffffff',
  customBackgroundColorDark: '#0d0d0d',

  // Custom Logo
  customLogo: null as string | null,

  // Onboarding
  onboardingCompleted: false,
  onboardingOpen: false,
  cloudSetupOpen: false,
  welcomeNotePending: false,
  brainLensActive: false,
  systemTotalRamGb: null,
  helpGuideOpen: false,

  // Slash Commands
  slashCommandDateFormat: 'DD.MM.YYYY',
  slashCommandTimeFormat: 'HH:mm',

  // Formatting Toolbar
  showFormattingToolbar: false,
  showRawEditor: false,
  readingModeHintDismissed: false,

  // Präsentationsmodus
  presentationMode: false,
  presentationHintDismissed: false,

  // User Profile
  userProfile: null as UserProfile,
  workFocus: 'notes' as WorkFocus,
  agentTabDefaultMode: 'chat' as AgentTabMode,

  // Transport (Quick Capture)
  transport: {
    enabled: true,
    shortcut: 'CommandOrControl+Shift+N',
    destinations: [
      { label: 'Inbox', folder: '00 - Inbox' }
    ],
    predefinedTags: ['idee', 'todo', 'frage', 'wichtig'],
    defaultDestinationFolder: '00 - Inbox',
    zettelDestinationFolder: '',
    showTitlebarButton: true
  } as TransportSettings,

  // Dashboard
  dashboard: {
    enabled: true,
    widgets: ['focus', 'radar', 'activity', 'tasks', 'emails', 'calendar', 'bookings', 'antares', 'project-status'],
    briefingEnabled: true,
    briefingIncludeCalendar: true,
    lastBriefingDate: '',
    calendarDaysAhead: 1,
    widgetMigrationVersion: DASHBOARD_WIDGET_MIGRATION_VERSION
  } as DashboardSettings,

  // Effizienzindex — leer heißt: keine Minutenanzeige, nur Zähler
  impact: { referenceMinutes: {}, showInStatusBar: true } as ImpactSettings,

  // Telegram Bot
  telegramBot: {
    enabled: false,
    allowedChatIds: [],
    ollamaModel: '',
    briefingIncludeEmails: true,
    briefingIncludeOverdue: true,
    priorityFolders: [],
    active: false,
    agentEnabled: false,
    agentInboxFolder: '000 - 📥 inbox/010 - 📥 Notes',
    agentMaxIterations: 8,
    agentAllowedTools: ['note_search', 'note_read', 'task_list', 'calendar_list'],
    agentConfirmTools: ['note_create', 'note_append', 'task_toggle']
  } as TelegramBotSettings,

  // Aufgaben-Vorlauf
  taskLeadTime: {
    critical: 7,
    high: 3,
    normal: 1
  } as TaskLeadTime,

  // Quick-Event-Modal (transient — nicht persisted)
  quickEventModalOpen: false
}

// Felder die persistiert werden sollen (keine Funktionen, keine transienten Werte)
const persistedKeys = [
  'viewMode', 'theme', 'accentColor', 'backgroundColor', 'loadLastVaultOnStart', 'updateCheckOnStart',
  'language', 'fontFamily', 'editorFontSize', 'editorLineNumbers', 'editorDefaultView',
  'autoSaveInterval', 'editorHeadingFolding', 'editorOutlining', 'outlineStyle', 'editorShowWordCount', 'editorShowBacklinks', 'editorShowContextPanel', 'editorLastExport', 'editorHeaderActions', 'imagesFolder',
  'sidebarWidth', 'sidebarVisible', 'editorPreviewSplit', 'textSplitEnabled', 'textSplitPosition',
  'canvasFilterPath', 'canvasViewMode', 'canvasShowEdges', 'canvasShowTags', 'canvasShowLinks', 'canvasShowImages', 'canvasShowSummaries',
  'canvasCompactMode', 'canvasReadMode', 'canvasHoverScale', 'canvasDefaultCardWidth', 'splitPosition', 'fileTreeDisplayMode', 'fileTreeKindFilter', 'notesRootFolder', 'projectsRootFolder', 'ollama', 'brain',
  'pdfCompanionEnabled', 'pdfDisplayMode', 'iconSet',
  'smartConnectionsEnabled', 'notesChatEnabled', 'projectRagEnabled', 'flashcardsEnabled', 'workflowCanvasEnabled', 'webResearchEnabled', 'petrolWebLoop', 'petrolVaultFollowUp', 'petrolWebCheckMarks', 'petrolChatRetentionDays', 'petrolChatHistoryOpen', 'petrolWebSticky', 'petrolWebAutoMigrated', 'antaresTargetMigrated', 'agentShellEnabled', 'agentShell', 'agentComputerEnabled', 'agentComputer', 'agentMcpEnabled', 'imageGenerationEnabled', 'noteAgentCloudConsentVersion', 'noteAgentLocalContextTokens', 'noteAgentCostLimitUsd', 'noteAgentMemoryEnabled', 'chatImageCloudConsent', 'imagenKeyMigratedToSafeStorage', 'semanticScholarEnabled', 'zoteroEnabled', 'smartConnectionsWeights', 'smartConnectionsRerankerEnabled', 'docling', 'visionOcr', 'readwise', 'languageTool', 'email', 'pluginConfig', 'dailyNote', 'taskExcludedFolders', 'taskIncludedFolders', 'speech',
  'editorDefaultViewForcedToPreview',
  'appearanceMigratedToLight',
  'lastSeenVersion',
  'customAccentColor', 'customBackgroundColorLight', 'customBackgroundColorDark',
  'customLogo',
  'onboardingCompleted',
  'userProfile',
  'workFocus',
  'agentTabDefaultMode',
  'slashCommandDateFormat',
  'slashCommandTimeFormat',
  'showFormattingToolbar',
  'showRawEditor',
  'readingModeHintDismissed',
  // Bewusst persistiert: Der wirksamste Sofort-Fix bei GPU-Aussetzern ist ein App-Neustart —
  // danach muss der Präsentationsmodus noch an sein. `presentationHintDismissed` dagegen NICHT
  // persistieren, sonst warnt die App beim nächsten Beamer-Termin nie wieder.
  'presentationMode',
  'transport',
  'dashboard',
  'impact',
  'telegramBot',
  'taskLeadTime'
] as const

export const useUIStore = create<UIState>()((set, get) => ({
  ...defaultState,

  // Actions
  setViewMode: (mode) => set({ viewMode: mode }),
  showTabArea: () => set((s) => (s.viewMode === 'canvas' ? { viewMode: 'editor' } : {})),
  setTheme: (theme) => set({ theme }),
  setAccentColor: (color) => set({ accentColor: color }),
  setBackgroundColor: (color) => set({ backgroundColor: color }),
  setLoadLastVaultOnStart: (value) => set({ loadLastVaultOnStart: value }),
  setUpdateCheckOnStart: (value) => set({ updateCheckOnStart: value }),
  setLanguage: (lang) => {
    set({ language: lang })
    window.electronAPI.setMainLanguage(lang)
  },
  setFontFamily: (font) => set({ fontFamily: font }),
  setEditorFontSize: (size) => set({ editorFontSize: Math.max(10, Math.min(24, size)) }),
  setEditorLineNumbers: (show) => set({ editorLineNumbers: show }),
  setEditorDefaultView: (mode) => set({ editorDefaultView: mode }),
  setAutoSaveInterval: (interval) => set({ autoSaveInterval: interval }),
  setEditorHeadingFolding: (enabled) => set({ editorHeadingFolding: enabled }),
  setEditorOutlining: (enabled) => set({ editorOutlining: enabled }),
  setOutlineStyle: (style) => set({ outlineStyle: style }),
  setEditorShowWordCount: (show) => set({ editorShowWordCount: show }),
  setEditorShowBacklinks: (show) => set({ editorShowBacklinks: show }),
  setEditorShowContextPanel: (show) => set({ editorShowContextPanel: show }),
  setEditorLastExport: (lastExport) => set({ editorLastExport: lastExport }),
  setEditorHeaderActions: (settings) => set((state) => ({
    editorHeaderActions: { ...state.editorHeaderActions, ...settings }
  })),
  setImagesFolder: (folder) => set({ imagesFolder: folder }),
  setSidebarWidth: (width) => set({ sidebarWidth: width }),
  toggleSidebar: () => set((state) => ({ sidebarVisible: !state.sidebarVisible })),
  toggleEditorPreview: () => set((state) => ({ editorPreviewSplit: !state.editorPreviewSplit })),
  setTextSplitEnabled: (enabled) => set({ textSplitEnabled: enabled }),
  setTextSplitPosition: (position) => set({ textSplitPosition: Math.max(20, Math.min(80, position)) }),
  setCanvasFilterPath: (path) => set({ canvasFilterPath: path }),
  setCanvasViewMode: (mode) => set({ canvasViewMode: mode }),
  setCanvasShowEdges: (show: boolean) => set({ canvasShowEdges: show }),
  setCanvasShowTags: (show: boolean) => set({ canvasShowTags: show }),
  setCanvasShowLinks: (show: boolean) => set({ canvasShowLinks: show }),
  setCanvasShowImages: (show: boolean) => set({ canvasShowImages: show }),
  setCanvasShowSummaries: (show: boolean) => set({ canvasShowSummaries: show }),
  setCanvasCompactMode: (compact: boolean) => set({ canvasCompactMode: compact }),
  setCanvasReadMode: (read: boolean) => set({ canvasReadMode: read }),
  setCanvasHoverScale: (scale: number) => set({ canvasHoverScale: Math.max(1, Math.min(8, scale)) }),
  setCanvasDefaultCardWidth: (width) => set({ canvasDefaultCardWidth: Math.max(150, Math.min(500, width)) }),
  setSplitPosition: (position) => set({ splitPosition: Math.max(20, Math.min(80, position)) }),
  setFileTreeDisplayMode: (mode) => set({ fileTreeDisplayMode: mode }),
  setFileTreeKindFilter: (kinds) => set({ fileTreeKindFilter: kinds }),
  toggleFileTreeKindFilter: (kind) => set((state) => {
    const current = state.fileTreeKindFilter
    if (current.length === 1 && current.includes(kind)) {
      return { fileTreeKindFilter: ['problem', 'solution', 'info'] }
    }
    const next = current.includes(kind)
      ? current.filter(k => k !== kind)
      : [...current, kind]
    return { fileTreeKindFilter: next }
  }),
  showOnlyFileTreeKind: (kind) => set({ fileTreeKindFilter: [kind] }),
  setNotesRootFolder: (folder) => set((state) => {
    const notesRootFolder = normalizeVaultFolder(folder)
    if (!notesRootFolder) return { notesRootFolder }

    return {
      notesRootFolder,
      transport: {
        ...state.transport,
        defaultDestinationFolder: notesRootFolder
      }
    }
  }),
  setProjectsRootFolder: (folder) => set({ projectsRootFolder: normalizeVaultFolder(folder) }),
  setPendingTemplateInsert: (template) => set({ pendingTemplateInsert: template }),
  setPendingAgentContext: (ctx) => set({ pendingAgentContext: ctx }),
  setOllama: (settings) => set((state) => ({ ollama: { ...state.ollama, ...settings } })),
  setBrain: (settings) => set((state) => ({ brain: { ...state.brain, ...settings } })),
  setPdfCompanionEnabled: (enabled) => set({ pdfCompanionEnabled: enabled }),
  setPdfDisplayMode: (mode) => set({ pdfDisplayMode: mode }),
  setIconSet: (iconSet) => set({ iconSet }),
  setSmartConnectionsEnabled: (enabled) => set({ smartConnectionsEnabled: enabled }),
  setNotesChatEnabled: (enabled) => set({ notesChatEnabled: enabled }),
  setProjectRagEnabled: (enabled) => set({ projectRagEnabled: enabled }),
  setFlashcardsEnabled: (enabled) => set({ flashcardsEnabled: enabled }),
  setWorkflowCanvasEnabled: (enabled) => set({ workflowCanvasEnabled: enabled }),
  setWebResearchEnabled: (enabled) => set({ webResearchEnabled: enabled }),
  setPetrolWebLoop: (on) => set({ petrolWebLoop: on === true }),
  setPetrolVaultFollowUp: (on) => set({ petrolVaultFollowUp: on === true }),
  setPetrolWebCheckMarks: (on) => set({ petrolWebCheckMarks: on === true }),
  setPetrolChatRetentionDays: (days) => set({ petrolChatRetentionDays: normalizeRetention(days) }),
  setPetrolChatHistoryOpen: (open) => set({ petrolChatHistoryOpen: open === true }),
  setPetrolWebSticky: (on) => set({ petrolWebSticky: on === true }),
  setAgentShellEnabled: (enabled) => set({ agentShellEnabled: enabled }),
  setAgentShell: (patch) => set((state) => ({ agentShell: { ...DEFAULT_SHELL_GUARDRAILS, ...state.agentShell, ...patch } })),
  setAgentComputerEnabled: (enabled) => set({ agentComputerEnabled: enabled }),
  setAgentMcpEnabled: (enabled) => set({ agentMcpEnabled: enabled }),
  setAgentComputer: (patch) => set((state) => {
    const base = { ...DEFAULT_COMPUTER_CONTROL, ...state.agentComputer }
    return { agentComputer: { ...base, ...patch, verbs: { ...base.verbs, ...(patch.verbs ?? {}) } } }
  }),
  setImageGenerationEnabled: (enabled) => set({ imageGenerationEnabled: enabled }),
  setNoteAgentCloudConsentVersion: (version) => set({ noteAgentCloudConsentVersion: version }),
  setNoteAgentLocalContextTokens: (tokens) => set({ noteAgentLocalContextTokens: tokens }),
  setNoteAgentCostLimitUsd: (usd) => set({ noteAgentCostLimitUsd: usd }),
  setNoteAgentMemoryEnabled: (enabled) => set({ noteAgentMemoryEnabled: enabled }),
  setChatImageCloudConsent: (provider, version) => set((st) => ({ chatImageCloudConsent: { ...st.chatImageCloudConsent, [provider]: version } })),
  setWebResearchConfig: (config) => set({ webResearchConfig: config }),
  setSpeech: (settings) => set((state) => ({ speech: { ...state.speech, ...settings } })),
  toggleTaskExcludedFolder: (folderPath) => set((state) => {
    // Kippt den EFFEKTIVEN Zustand des Ordners — ein via Eltern ausgeschlossener
    // Unterordner bekommt einen Include-Override statt (wie früher) fälschlich
    // einen zusätzlichen Exclude-Eintrag.
    const next = toggleTaskFolder(folderPath, state.taskExcludedFolders, state.taskIncludedFolders)
    return { taskExcludedFolders: next.excluded, taskIncludedFolders: next.included }
  }),
  setSemanticScholarEnabled: (enabled) => set({ semanticScholarEnabled: enabled }),
  setZoteroEnabled: (enabled) => set({ zoteroEnabled: enabled }),
  setSmartConnectionsWeights: (weights) => set((state) => ({
    smartConnectionsWeights: { ...state.smartConnectionsWeights, ...weights }
  })),
  setSmartConnectionsRerankerEnabled: (enabled) => set({ smartConnectionsRerankerEnabled: enabled }),
  setDocling: (settings) => set((state) => ({
    docling: { ...state.docling, ...settings }
  })),
  setVisionOcr: (settings) => set((state) => ({
    visionOcr: { ...state.visionOcr, ...settings }
  })),
  setReadwise: (settings) => set((state) => ({
    readwise: { ...state.readwise, ...settings }
  })),
  setLanguageTool: (settings) => set((state) => ({
    languageTool: { ...state.languageTool, ...settings }
  })),
  setEmail: (settings) => set((state) => ({
    email: { ...state.email, ...settings }
  })),

  setPluginConfig: (pluginId, patch) => set((state) => ({
    pluginConfig: {
      ...state.pluginConfig,
      [pluginId]: { ...(state.pluginConfig[pluginId] ?? {}), ...patch }
    }
  })),
  setBooleanSettingPath: (path, value) => set((state) => {
    const keys = path.split('.')
    if (keys.length < 2 || keys.some((key) => !/^[a-zA-Z][a-zA-Z0-9-]*$/.test(key))) return {}
    const root = keys[0] as keyof UIState
    const currentRoot = state[root]
    if (!currentRoot || typeof currentRoot !== 'object' || Array.isArray(currentRoot)) return {}

    const nextRoot = { ...(currentRoot as Record<string, unknown>) }
    let cursor = nextRoot
    for (let i = 1; i < keys.length - 1; i++) {
      const current = cursor[keys[i]]
      const next = current && typeof current === 'object' && !Array.isArray(current)
        ? { ...(current as Record<string, unknown>) }
        : {}
      cursor[keys[i]] = next
      cursor = next
    }
    cursor[keys[keys.length - 1]] = value
    return { [root]: nextRoot } as Partial<UIState>
  }),
  setDailyNote: (settings) => set((state) => ({
    dailyNote: { ...state.dailyNote, ...settings }
  })),
  setLastSeenVersion: (version) => set({ lastSeenVersion: version }),
  setUpdateAvailable: (info) => set({ updateAvailable: info }),
  setWhatsNewOpen: (open) => set({ whatsNewOpen: open }),
  setCustomAccentColor: (color) => set({ customAccentColor: color }),
  setCustomBackgroundColorLight: (color) => set({ customBackgroundColorLight: color }),
  setCustomBackgroundColorDark: (color) => set({ customBackgroundColorDark: color }),
  setCustomLogo: (logo) => set({ customLogo: logo }),
  removeCustomLogo: () => set({ customLogo: null }),
  setOnboardingCompleted: (completed) => set({ onboardingCompleted: completed }),
  setOnboardingOpen: (open) => set({ onboardingOpen: open }),
  setCloudSetupOpen: (open) => set({ cloudSetupOpen: open }),
  setWelcomeNotePending: (pending) => set({ welcomeNotePending: pending }),
  setBrainLensActive: (active) => set({ brainLensActive: active }),
  setSystemTotalRamGb: (gb) => set({ systemTotalRamGb: gb }),
  setHelpGuideOpen: (open) => set({ helpGuideOpen: open }),
  setSlashCommandDateFormat: (format) => set({ slashCommandDateFormat: format }),
  setSlashCommandTimeFormat: (format) => set({ slashCommandTimeFormat: format }),
  setShowFormattingToolbar: (show) => set({ showFormattingToolbar: show }),
  setShowRawEditor: (show) => set({ showRawEditor: show }),
  setReadingModeHintDismissed: (dismissed) => set({ readingModeHintDismissed: dismissed }),
  // Beim Einschalten den Hinweis miterledigen — er hat seinen Zweck dann erfüllt.
  setPresentationMode: (enabled) => set(
    enabled ? { presentationMode: true, presentationHintDismissed: true } : { presentationMode: false }
  ),
  setPresentationHintDismissed: (dismissed) => set({ presentationHintDismissed: dismissed }),
  setUserProfile: (profile) => set({ userProfile: profile }),
  setWorkFocus: (focus) => set({ workFocus: normalizeWorkFocus(focus) }),
  setAgentTabDefaultMode: (mode) => set({ agentTabDefaultMode: normalizeAgentTabMode(mode) }),
  restartOnboarding: () => set({ onboardingCompleted: false, userProfile: null, onboardingOpen: true }),
  setTransport: (settings) => set((state) => ({
    transport: { ...state.transport, ...settings }
  })),
  setDashboard: (settings) => set((state) => ({
    dashboard: { ...state.dashboard, ...settings }
  })),
  // 0 oder null löscht den Eintrag: „keine Angabe" und „null Minuten" dürfen nicht
  // dasselbe sein — sonst zeigte die Karte 0 gesparte Minuten statt gar keine Zahl.
  setImpact: (settings) => set((state) => ({ impact: { ...state.impact, ...settings } })),
  setReferenceMinutes: (type, minutes) => set((state) => {
    const next = { ...state.impact.referenceMinutes }
    if (minutes === null || !Number.isFinite(minutes) || minutes <= 0) delete next[type]
    else next[type] = Math.round(minutes)
    return { impact: { ...state.impact, referenceMinutes: next } }
  }),
  setSkillReference: (id, minutes, label, vault) => set((state) => {
    if (!isSkillId(id)) return {}
    const next = { ...(state.impact.skillReferences ?? {}) }
    if (minutes === null || !Number.isFinite(minutes) || minutes <= 0) delete next[id]
    else next[id] = {
      ...next[id],
      minutes: Math.min(MAX_SKILL_REFERENCE_MINUTES, Math.max(1, Math.round(minutes))),
      label: (label ?? next[id]?.label ?? '').trim().slice(0, 120),
      ...(vault ?? next[id]?.vault ? { vault: vault ?? next[id]?.vault } : {})
    }
    return { impact: { ...state.impact, skillReferences: next } }
  }),
  setSkillReferenceSource: (id, source) => set((state) => {
    const cur = state.impact.skillReferences?.[id]
    if (!cur) return {}
    return { impact: { ...state.impact, skillReferences: { ...state.impact.skillReferences, [id]: { ...cur, source } } } }
  }),
  dismissSkillReferencePrompt: (id) => set((state) => {
    if (!isSkillId(id)) return {}
    const cur = state.impact.skillReferenceDismissed ?? []
    return cur.includes(id) ? {} : { impact: { ...state.impact, skillReferenceDismissed: [...cur, id] } }
  }),
  setReferenceSource: (type, source) => set((state) => ({
    impact: { ...state.impact, referenceSources: { ...(state.impact.referenceSources ?? {}), [type]: source } }
  })),
  setTelegramBot: (settings) => set((state) => ({
    telegramBot: { ...state.telegramBot, ...settings }
  })),
  setTaskLeadTime: (settings) => set((state) => ({
    taskLeadTime: { ...state.taskLeadTime, ...settings }
  })),
  setQuickEventModalOpen: (open) => set({ quickEventModalOpen: open }),
  applyProfileDefaults: (profile) => {
    if (!profile) return
    // Werte liegen zentral in shared/profilePresets.ts (gleiche Schlüssel wie hier im Store).
    set(buildProfilePatch(get() as unknown as Record<string, unknown>, profile) as Partial<UIState>)
  }
}))

// Guard: Verhindert dass Settings gespeichert werden bevor sie geladen wurden
let settingsInitialized = false
// Für Abläufe beim Start, die eine gespeicherte Einstellung respektieren müssen (Codex F04:
// die Update-Prüfung las sonst den Default, wenn das Laden länger als eine Sekunde brauchte).
let resolveUISettingsReady: () => void = () => {}
export const uiSettingsReady: Promise<void> = new Promise(resolve => { resolveUISettingsReady = resolve })

// Deep merge: Saved settings mit Defaults zusammenführen, sodass neue Sub-Properties
// aus Updates nicht verloren gehen (z.B. neues Feld in dailyNote, languageTool etc.)
function deepMergeSettings(defaults: Record<string, unknown>, saved: Record<string, unknown>): Record<string, unknown> {
  const result = { ...defaults }
  for (const key of Object.keys(saved)) {
    if (
      saved[key] !== null &&
      typeof saved[key] === 'object' &&
      !Array.isArray(saved[key]) &&
      defaults[key] !== null &&
      typeof defaults[key] === 'object' &&
      !Array.isArray(defaults[key])
    ) {
      // Deep merge für Objekte: Saved values überschreiben Defaults, aber neue Default-Keys bleiben erhalten
      result[key] = { ...(defaults[key] as Record<string, unknown>), ...(saved[key] as Record<string, unknown>) }
    } else {
      result[key] = saved[key]
    }
  }
  return result
}

// Settings laden beim App-Start
export async function initializeUISettings(): Promise<void> {
  try {
    const savedSettings = await window.electronAPI.loadUISettings()
    if (savedSettings && Object.keys(savedSettings).length > 0) {
      console.log(`[UIStore] Loaded settings from file (${Object.keys(savedSettings).length} keys)`)

      // Defaults für persistierte Felder sammeln
      const defaultValues: Record<string, unknown> = {}
      for (const key of persistedKeys) {
        defaultValues[key] = defaultState[key as keyof typeof defaultState]
      }

      // Nur persistierte Felder übernehmen
      const savedPersistedOnly: Record<string, unknown> = {}
      for (const key of persistedKeys) {
        if (key in savedSettings) {
          savedPersistedOnly[key] = savedSettings[key]
        }
      }

      // Deep merge: Defaults + gespeicherte Werte (neue Sub-Properties bekommen Defaults)
      const validSettings = deepMergeSettings(defaultValues, savedPersistedOnly) as Partial<UIState>

      // Always start with 'editor' mode on startup
      validSettings.viewMode = 'editor'
      // Migrate Transport: defaultDestinationIndex → defaultDestinationFolder
      if (validSettings.transport) {
        const tr = validSettings.transport as TransportSettings
        if (!tr.defaultDestinationFolder && typeof tr.defaultDestinationIndex === 'number' && Array.isArray(tr.destinations) && tr.destinations.length > 0) {
          const idx = Math.min(Math.max(tr.defaultDestinationIndex, 0), tr.destinations.length - 1)
          tr.defaultDestinationFolder = tr.destinations[idx]?.folder || ''
        }
        if (!tr.defaultDestinationFolder && Array.isArray(tr.destinations) && tr.destinations.length > 0) {
          tr.defaultDestinationFolder = tr.destinations[0].folder
        }
      }

      // Dashboard-Widgets nachtragen — EINMALIG, nicht bei jedem Start.
      //
      // Vorher liefen diese Nachträge bei jedem `initializeUISettings()`-Lauf. Wer ein Widget
      // bewusst abwählte, hatte es nach dem nächsten App-Start wieder auf dem Dashboard. Beim
      // 'radar' war das besonders teuer: mit ihm kehrte die KI-Relevanzanalyse zurück, die pro
      // 🔴-Notiz einen Ollama-Lauf startet (an einem realen Vault: 37 Notizen à ~9 s auf einem
      // 27B-Modell, zwei parallel — rund drei Minuten Volllast bei jedem Dashboard-Öffnen).
      // Der Nutzer konnte das nicht abstellen, weil die Abwahl den Neustart nicht überlebte.
      //
      // `widgetMigrationVersion` merkt sich den erledigten Stand. Bestehende Installationen ohne
      // Merker werden als „fertig migriert" gestempelt, OHNE die Nachträge erneut anzuwenden:
      // alle betroffenen Widgets wurden vor 05/2026 eingeführt, jede aktive Installation hat sie
      // längst gesehen. Ein fehlendes Widget ist dann eine bewusste Entscheidung — die zählt mehr
      // als ein Nachtrag, den niemand mehr braucht. Fehlt ein neues Widget wirklich, holt der
      // Nutzer es in Einstellungen → Dashboard zurück.
      if (validSettings.dashboard) {
        const dash = validSettings.dashboard as DashboardSettings
        // Wichtig: die Version aus den GESPEICHERTEN Daten lesen, nicht aus `dash`. `dash` ist das
        // Ergebnis des Deep-Merge mit den Defaults und trägt deshalb immer schon die aktuelle
        // Versionsnummer — eine Prüfung darauf wäre tot und würde jede künftige Migration
        // stillschweigend überspringen.
        const savedDash = savedPersistedOnly.dashboard as Partial<DashboardSettings> | undefined
        const hasSavedWidgets = Array.isArray(savedDash?.widgets)
        const savedVersion = typeof savedDash?.widgetMigrationVersion === 'number'
          ? savedDash.widgetMigrationVersion
          : (hasSavedWidgets ? DASHBOARD_WIDGET_MIGRATION_VERSION : 0)

        if (savedVersion < 1 && Array.isArray(dash.widgets)) {
          // v1: Widgets, die nach der ersten Dashboard-Fassung dazukamen.
          if (!dash.widgets.includes('focus')) {
            dash.widgets = ['focus', ...dash.widgets]
          }
          if (!dash.widgets.includes('radar')) {
            const focusIndex = dash.widgets.indexOf('focus')
            dash.widgets = focusIndex >= 0
              ? [...dash.widgets.slice(0, focusIndex + 1), 'radar', ...dash.widgets.slice(focusIndex + 1)]
              : ['radar', ...dash.widgets]
          }
          if (!dash.widgets.includes('activity')) {
            const radarIndex = dash.widgets.indexOf('radar')
            dash.widgets = radarIndex >= 0
              ? [...dash.widgets.slice(0, radarIndex + 1), 'activity', ...dash.widgets.slice(radarIndex + 1)]
              : ['activity', ...dash.widgets]
          }
          if (!dash.widgets.includes('antares')) {
            dash.widgets = [...dash.widgets, 'antares']
          }
          // 'project-status' (eingeführt 2026-05-17)
          if (!dash.widgets.includes('project-status')) {
            dash.widgets = [...dash.widgets, 'project-status']
          }
        }
        dash.widgetMigrationVersion = DASHBOARD_WIDGET_MIGRATION_VERSION

        // Aufräumen: Die KI-Relevanzanalyse des Radars wurde 08/2026 entfernt. `deepMergeSettings`
        // reicht unbekannte gespeicherte Schlüssel durch, sonst schleppte jede Installation diese
        // drei toten Felder für immer weiter.
        const legacyDash = dash as unknown as Record<string, unknown>
        delete legacyDash.radarAiEnabled
        delete legacyDash.radarAiRefreshIntervalHours
        delete legacyDash.radarAiModel

      }
      // Migrate ollama: moduleModelOverrides ergänzen (eingeführt 2026-05-14)
      if (validSettings.ollama) {
        const ll = validSettings.ollama as LLMSettings
        const defaults = (defaultState.ollama as LLMSettings).moduleModelOverrides
        if (!ll.moduleModelOverrides || typeof ll.moduleModelOverrides !== 'object') {
          ll.moduleModelOverrides = { ...defaults }
        } else {
          ll.moduleModelOverrides = { ...defaults, ...ll.moduleModelOverrides }
        }
        // Projekt-RAG-Embedding-Modell ergänzen (eingeführt 2026-06-06)
        if (typeof ll.projectRagEmbeddingModel !== 'string' || !ll.projectRagEmbeddingModel) {
          ll.projectRagEmbeddingModel = 'bge-m3'
        }
        // OpenRouter-Cloud-Backend ergänzen (eingeführt 2026-06-19). Default lokal —
        // bestehende Installationen bekommen es deaktiviert, kein Cloud-Modul aktiv.
        if (!ll.openrouter || typeof ll.openrouter !== 'object') {
          ll.openrouter = { ...DEFAULT_OPENROUTER_SETTINGS }
        } else {
          ll.openrouter = {
            ...DEFAULT_OPENROUTER_SETTINGS,
            ...ll.openrouter,
            cloudModules: Array.isArray(ll.openrouter.cloudModules) ? ll.openrouter.cloudModules : [],
            cloudFeatures: Array.isArray(ll.openrouter.cloudFeatures) ? ll.openrouter.cloudFeatures : [],
            moduleModelOverrides: (ll.openrouter.moduleModelOverrides && typeof ll.openrouter.moduleModelOverrides === 'object')
              ? ll.openrouter.moduleModelOverrides : {}
          }
        }
        // LLMBase-Cloud-Backend ergänzen (eingeführt 2026-07-07). Gleiche Policy:
        // Default lokal, keine Cloud-Features aktiv.
        if (!ll.llmbase || typeof ll.llmbase !== 'object') {
          ll.llmbase = { ...DEFAULT_LLMBASE_SETTINGS }
        } else {
          ll.llmbase = {
            ...DEFAULT_LLMBASE_SETTINGS,
            ...ll.llmbase,
            cloudModules: Array.isArray(ll.llmbase.cloudModules) ? ll.llmbase.cloudModules : [],
            cloudFeatures: Array.isArray(ll.llmbase.cloudFeatures) ? ll.llmbase.cloudFeatures : [],
            moduleModelOverrides: (ll.llmbase.moduleModelOverrides && typeof ll.llmbase.moduleModelOverrides === 'object')
              ? ll.llmbase.moduleModelOverrides : {}
          }
        }
      }
      // Migrate Brain: automatische Tagesverdichtung ergänzen (eingeführt 2026-06-06)
      if (validSettings.brain) {
        const brain = validSettings.brain as BrainSettings
        if (typeof brain.autoConsolidateEnabled !== 'boolean') brain.autoConsolidateEnabled = true
        if (typeof brain.autoConsolidateTime !== 'string' || !/^\d{2}:\d{2}$/.test(brain.autoConsolidateTime)) {
          brain.autoConsolidateTime = '21:30'
        }
      }
      // (edoobox-baseUrl-Normalisierung läuft jetzt in der pluginConfig-Migration weiter unten.)
      // Existing users upgrading from pre-1.0.16: they have settings but no onboardingCompleted
      // → skip onboarding for them
      if (!('onboardingCompleted' in savedSettings)) {
        validSettings.onboardingCompleted = true
      }
      // Force editorDefaultView to 'preview' once for all existing users (2026-05-28).
      // Markdown-Editing ist nichts, was Office-/Mittelstands-User out-of-the-box
      // bedienen können — sie sollen mit dem Lesen-Modus starten und bei Bedarf
      // umschalten. Migration nur einmal pro User; danach respektieren wir die
      // bewusste Wahl wieder.
      if (!validSettings.editorDefaultViewForcedToPreview) {
        validSettings.editorDefaultView = 'preview'
        validSettings.editorDefaultViewForcedToPreview = true
      }
      // Einmalige Migration vom alten warmen Default-Design (cream/terracotta) auf
      // weiß/ink (2026-06-18). Nur wer noch auf den ALTEN Defaults sitzt, wird
      // umgestellt — eine bewusste andere Wahl (z.B. Mint, Blau) bleibt erhalten.
      // Danach respektieren wir die Nutzerwahl wieder (Flag-gesteuert, läuft 1×).
      if (!validSettings.appearanceMigratedToLight) {
        if (validSettings.backgroundColor === 'cream') {
          validSettings.backgroundColor = 'default'
        }
        if (validSettings.accentColor === 'terracotta') {
          validSettings.accentColor = 'ink'
        }
        validSettings.appearanceMigratedToLight = true
      }
      // Migrate old profile names to new ones
      const profileMigration: Record<string, UserProfile> = {
        'schueler': 'student',
        'studium': 'researcher',
        'wissensmanagement': 'professional'
      }
      if (validSettings.userProfile && profileMigration[validSettings.userProfile as string]) {
        validSettings.userProfile = profileMigration[validSettings.userProfile as string]
      }
      // Unbekannte Schwerpunkt-IDs (alt, künftig, von Hand editiert) → 'notes' (Codex F13).
      validSettings.workFocus = normalizeWorkFocus(validSettings.workFocus)
      // Chat im Agent-Tab (Stufe 1): Neue Installationen starten im Chat. Wer schon
      // Einstellungen hat, kennt den Agent-Tab als Auftragskarte — für ihn ändert sich
      // nichts ungefragt (Nutzerentscheidung 23.10.2026). Der Umschalter steht trotzdem da.
      // Globus heißt seit 07.11.2026 „automatisch“: an bedeutet nicht mehr „jede Nachricht sucht“,
      // sondern „das Modell sucht, wenn die Frage Fakten braucht“ (main/llm/petrolRoute.ts). Wer den
      // alten Globus aus hatte, tat das meist, um Suchen bei Plaudereien zu vermeiden — einmalig an.
      if ((savedSettings as Record<string, unknown>).petrolWebAutoMigrated !== true) {
        validSettings.petrolWebSticky = true
        validSettings.petrolWebAutoMigrated = true
      }
      validSettings.agentTabDefaultMode = 'agentTabDefaultMode' in savedSettings
        ? normalizeAgentTabMode(validSettings.agentTabDefaultMode)
        : 'task'
      // A-pre Schritt 3: Legacy Top-Level-Configs der Vertikalen → generische pluginConfig.<id>.
      const legacyPresent = LEGACY_PLUGIN_CONFIG_IDS.filter(
        (id) => { const v = (savedSettings as Record<string, unknown>)[id]; return v != null && typeof v === 'object' }
      )
      validSettings.pluginConfig = migrateLegacyPluginConfig(
        savedSettings as Record<string, unknown>,
        (validSettings.pluginConfig ?? {}) as Record<string, Record<string, unknown>>
      )
      // Antares-Bestandsschutz genau EINMAL (G01): Flag aus den rohen gespeicherten Daten lesen —
      // der Default `true` aus deepMerge würde ein Bestandsprofil sonst für migriert halten.
      const antaresMigration = migrateAntaresTargetOnce(
        savedSettings as Record<string, unknown>,
        validSettings.pluginConfig as Record<string, Record<string, unknown>>
      )
      validSettings.pluginConfig = antaresMigration.pluginConfig
      validSettings.antaresTargetMigrated = true
      // Einmalige Migration (Paket 2 Modul-Entflechtung): Google-Imagen-Key lag als
      // Klartext in pluginConfig.marketing.googleImagenApiKey (localStorage) → jetzt
      // safeStorage im Main (image-generation-Modul). Wer einen Key hatte, bekommt das
      // Modul aktiviert (kein Funktionsverlust im Marketing-Tab). Idempotent: bei Fehler
      // bleibt das Flag aus und der nächste Start versucht es erneut. Läuft bewusst NACH
      // migrateLegacyPluginConfig (sehr alte Installationen: Key noch top-level).
      if (!validSettings.imagenKeyMigratedToSafeStorage) {
        const marketingCfg = validSettings.pluginConfig?.marketing as { googleImagenApiKey?: string } | undefined
        const legacyKey = marketingCfg?.googleImagenApiKey
        if (legacyKey && typeof legacyKey === 'string') {
          try {
            const res = await window.electronAPI.imageGenSaveKey(legacyKey)
            if (res.success) {
              delete marketingCfg!.googleImagenApiKey
              validSettings.imageGenerationEnabled = true
              validSettings.imagenKeyMigratedToSafeStorage = true
            }
          } catch { /* nächster Start versucht es erneut */ }
        } else {
          validSettings.imagenKeyMigratedToSafeStorage = true
        }
      }
      // Migration (Paket 3 Modul-Entflechtung): Marketing-Config (pluginConfig.marketing)
      // → eigenes WordPress-Plugin (pluginConfig.wordpress). Wer Marketing aktiv hatte,
      // bekommt das WordPress-Modul aktiviert (kein Funktionsverlust im Marketing-Tab und
      // beim Editor-Publish). Präsenz-basiert und idempotent: der marketing-Namespace wird
      // danach entfernt — außer der Imagen-Key wartet oben noch auf einen Retry.
      const legacyMarketing = validSettings.pluginConfig?.marketing as {
        enabled?: boolean; wordpressUrl?: string; wordpressUser?: string
        defaultPostStatus?: 'draft' | 'publish'; googleImagenApiKey?: string
      } | undefined
      if (legacyMarketing) {
        if (!validSettings.pluginConfig!.wordpress) {
          validSettings.pluginConfig!.wordpress = {
            enabled: legacyMarketing.enabled === true,
            baseUrl: legacyMarketing.wordpressUrl ?? '',
            username: legacyMarketing.wordpressUser ?? '',
            defaultPostStatus: legacyMarketing.defaultPostStatus ?? 'draft'
          }
        }
        if (!legacyMarketing.googleImagenApiKey) {
          delete validSettings.pluginConfig!.marketing
        }
      }
      useUIStore.setState(validSettings)
      // Flag und ggf. festgeschriebene Antares-Werte sofort sichern (G01): sonst liefe die
      // Migration beim nächsten Start erneut, falls bis dahin nichts anderes gespeichert wurde.
      // saveUISettings im Main MERGT mit der Datei — es geht kein Feld verloren. (Bei Legacy-
      // Cleanup speichert der Block darunter ohnehin den vollen Stand.)
      if (antaresMigration.ranNow && legacyPresent.length === 0) {
        try {
          const persisted: Record<string, unknown> = {}
          const st = useUIStore.getState()
          for (const key of persistedKeys) persisted[key] = st[key as keyof typeof st]
          await window.electronAPI.saveUISettings(persisted)
        } catch (err) {
          console.error('[UIStore] Antares-Migrationsflag nicht gespeichert (nächster Start versucht es erneut):', err)
        }
      }
      // Karteileichen entfernen: erst die migrierte pluginConfig persistieren (crash-sicher),
      // DANN die alten Top-Level-Keys von der Platte prunen (saveUISettings mergt sonst weiter).
      if (legacyPresent.length > 0) {
        try {
          const persisted: Record<string, unknown> = {}
          const s = useUIStore.getState()
          for (const key of persistedKeys) persisted[key] = s[key as keyof typeof s]
          await window.electronAPI.saveUISettings(persisted)
          await window.electronAPI.pruneUISettingsKeys(legacyPresent as unknown as string[])
        } catch (err) {
          console.error('[UIStore] Legacy-pluginConfig-Cleanup fehlgeschlagen:', err)
        }
      }
    } else {
      console.log('[UIStore] No saved settings found, using defaults')
    }
  } catch (error) {
    console.error('[UIStore] Failed to load settings:', error)
  } finally {
    // Settings dürfen erst NACH dem Laden gespeichert werden
    settingsInitialized = true
    resolveUISettingsReady()
    console.log('[UIStore] Settings initialization complete, saving enabled')
  }
}

// Settings speichern - wird bei jeder Änderung aufgerufen
let saveTimeout: ReturnType<typeof setTimeout> | null = null

// Alle Schreibvorgänge laufen nacheinander, und jeder nimmt seinen Schnappschuss erst, wenn
// er dran ist. Sonst konnte ein älterer, schon laufender Autosave nach einem Sofort-Speichern
// ankommen und den neueren Stand überschreiben (Codex F18).
let saveChain: Promise<unknown> = Promise.resolve()

function writeSettingsNow(): Promise<boolean> {
  const next = saveChain.then(async () => {
    const state = useUIStore.getState()
    const toSave: Record<string, unknown> = {}
    for (const key of persistedKeys) {
      toSave[key] = state[key as keyof typeof state]
    }
    try {
      const ok = (await window.electronAPI.saveUISettings(toSave)) === true
      if (ok) console.log(`[UIStore] Settings saved (${Object.keys(toSave).length} keys)`)
      else console.error('[UIStore] Settings NOT saved (Main meldet Schreibfehler)')
      return ok
    } catch (error) {
      console.error('[UIStore] Failed to save settings:', error)
      return false
    }
  })
  saveChain = next.catch(() => undefined)
  return next
}

/**
 * Zeitbilanz sofort schreiben und das Ergebnis melden — für Knöpfe, die „gespeichert"
 * bestätigen. Der debouncte Autosave hat keinen Rückkanal; ohne diesen Weg sah der Nutzer
 * bei einem Schreibfehler eine Bestätigung für eine Referenz, die nach dem Neustart fehlt
 * (Codex F16).
 */
export async function saveImpactNow(): Promise<boolean> {
  if (!settingsInitialized) return false
  // Ausstehenden Autosave vorziehen statt parallel zu schreiben: EIN Schreibvorgang mit dem
  // aktuellen Stand, eingereiht hinter jeden schon laufenden (F18).
  if (saveTimeout) { clearTimeout(saveTimeout); saveTimeout = null }
  return writeSettingsNow()
}

function saveSettingsDebounced(): void {
  if (saveTimeout) {
    clearTimeout(saveTimeout)
  }
  saveTimeout = setTimeout(() => { saveTimeout = null; void writeSettingsNow() }, 300) // 300ms Debounce
}

/**
 * Sofort auf die Platte schreiben, statt auf den Debounce zu warten. Für Einstellungen,
 * die der Main direkt danach aus ui-settings.json liest (Cloud-Zustimmung des Agenten):
 * sonst prüft er noch den alten Stand, und der Klick scheint wirkungslos (real, 24.09.2026).
 */
/**
 * Ausstehende Einstellungen sofort schreiben. Liefert, ob der Main die Datei wirklich
 * geschrieben hat — wer danach etwas tut, das der Main aus ui-settings.json liest (Cloud-
 * Zustimmung des Notiz-Agenten), muss bei `false` zurückrollen statt weiterzumachen (Codex F21).
 */
/**
 * Bild-Zustimmung ändern und erst nach bestätigtem Speichern gelten lassen (Codex F43/F54):
 * der Main liest sie aus ui-settings.json. Scheitert das Schreiben, springt der Wert zurück;
 * solange es läuft, sperrt der Chat das Senden von Bildern.
 */
export async function setChatImageConsentDurable(provider: 'openrouter' | 'llmbase', version: number): Promise<boolean> {
  const st = useUIStore.getState()
  const previous = st.chatImageCloudConsent?.[provider] ?? 0
  useUIStore.setState({ chatImageConsentSaving: true })
  st.setChatImageCloudConsent(provider, version)
  let ok = false
  try {
    ok = await flushUISettings()
  } finally {
    if (!ok) useUIStore.getState().setChatImageCloudConsent(provider, previous)
    useUIStore.setState({ chatImageConsentSaving: false })
  }
  return ok
}

/**
 * Schalter „Folgefragen eigenständig machen“ umlegen und sofort schreiben (Codex F17): der Main
 * liest ihn aus ui-settings.json. Mit dem üblichen Aufschub von 300 ms war er im Fenster schon aus,
 * im Main aber noch an — eine Frage direkt nach dem Ausschalten hätte den Verlauf noch benutzt.
 * Scheitert das Schreiben, springt der Wert zurück.
 */
export async function setPetrolVaultFollowUpDurable(on: boolean): Promise<boolean> {
  const st = useUIStore.getState()
  // Nie überlappend (Antigravity F23): ein zweiter Klick während des Speicherns hob sonst die
  // Sperre des ersten vorzeitig auf, und dessen Rücksprung überschrieb den neueren Stand.
  if (st.petrolVaultFollowUpSaving) return false
  const previous = st.petrolVaultFollowUp === true
  // Sperre VOR der Änderung setzen: bis das Schreiben bestätigt ist, schickt der Chat keine Frage
  // an die Notizen (Codex F17, Runde 4).
  useUIStore.setState({ petrolVaultFollowUpSaving: true })
  st.setPetrolVaultFollowUp(on)
  let ok = false
  try {
    ok = await flushUISettings()
  } finally {
    if (!ok) useUIStore.getState().setPetrolVaultFollowUp(previous)
    useUIStore.setState({ petrolVaultFollowUpSaving: false })
  }
  return ok
}

/**
 * Freigabe „Notizen im Chat“ ('petrol-vault') für einen Cloud-Anbieter setzen und erst nach
 * bestätigtem Speichern gelten lassen: der Main liest sie vor jedem Versand von Notizauszügen
 * frisch aus ui-settings.json (petrol-chat-vault-wissen.md, Codex F09). Scheitert das Schreiben,
 * springt der Wert zurück.
 */
export async function setPetrolVaultCloudDurable(provider: 'openrouter' | 'llmbase', on: boolean): Promise<boolean> {
  const st = useUIStore.getState()
  const settings = st.ollama[provider]
  if (!settings) return false
  // Dieselbe Sperre wie der Folgefragen-Schalter, und nie überlappend (Antigravity F22/F23): bis
  // das Schreiben bestätigt ist, gehen weder Notiz-Fragen noch Notiz-Lernkarten hinaus.
  if (st.petrolVaultFollowUpSaving) return false
  const previous = Array.isArray(settings.cloudFeatures) ? settings.cloudFeatures : []
  const next = on ? Array.from(new Set([...previous, 'petrol-vault' as const])) : previous.filter(f => f !== 'petrol-vault')
  useUIStore.setState({ petrolVaultFollowUpSaving: true })
  st.setOllama({ [provider]: { ...settings, cloudFeatures: next } })
  let ok = false
  try {
    ok = await flushUISettings()
  } finally {
    if (!ok) {
      const now = useUIStore.getState().ollama[provider]
      if (now) useUIStore.getState().setOllama({ [provider]: { ...now, cloudFeatures: previous } })
    }
    useUIStore.setState({ petrolVaultFollowUpSaving: false })
  }
  return ok
}

/**
 * „KI nur auf diesem Rechner“ umlegen und sofort schreiben (Codex F27): Der Main liest den
 * Schalter aus ui-settings.json. Mit dem üblichen Aufschub von 300 ms war er im Fenster schon
 * an, im Main aber noch aus. Scheitert das Schreiben, springt der Wert zurück.
 */
export async function setLocalOnlyDurable(value: boolean): Promise<boolean> {
  const st = useUIStore.getState()
  const previous = st.ollama.localOnly === true
  st.setOllama({ localOnly: value })
  let ok = false
  try {
    ok = await flushUISettings()
  } finally {
    if (!ok) useUIStore.getState().setOllama({ localOnly: previous })
  }
  return ok
}

export async function flushUISettings(): Promise<boolean> {
  if (!settingsInitialized) return false
  if (saveTimeout) { clearTimeout(saveTimeout); saveTimeout = null }
  return writeSettingsNow()
}

// Store-Änderungen überwachen und automatisch speichern
useUIStore.subscribe((state, prevState) => {
  // Nicht speichern bevor Settings geladen wurden (verhindert Überschreiben mit Defaults)
  if (!settingsInitialized) return

  // Prüfen ob sich ein persistiertes Feld geändert hat
  let changed = false
  for (const key of persistedKeys) {
    if (state[key as keyof typeof state] !== prevState[key as keyof typeof prevState]) {
      changed = true
      break
    }
  }
  if (changed) {
    saveSettingsDebounced()
  }
})
