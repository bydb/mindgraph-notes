// Single-Source-of-Truth für die Cloud-Backend-Policy (OpenRouter + LLMBase).
// Prozessübergreifend genutzt: Renderer (Settings-UI, Modell-Picker) UND
// Main (Key-Handling). KEINE Renderer-/Node-Imports hier.
//
// Privacy-Modell (User-Entscheidung 2026-06-19/20):
//   - Default ist IMMER lokal (Ollama). Niemand landet ungewollt in der Cloud.
//   - Jeder Cloud-Provider ist ein globaler Opt-in-Schalter (`enabled`) + Key + Modell.
//   - Mail-Analyse: der Email-Picker (`email.analysisModel === <Provider-Sentinel>`)
//     ist die EINZIGE autoritative Routing-Quelle. `cloudModules` ist nur noch ein
//     „schon bestätigt"-Merker fürs ⚠️-Confirm, KEIN Routing-Gate.
//   - Notes-Chat & Inline-Edit: pro-Feature-Opt-in via `cloudFeatures` (canUseCloudForFeature).
//   - Das Brain-Modul kann NIE in die Cloud (hardcoded localhost — Privacy-Konstante).
//
// Provider (2026-07-07): OpenRouter (US, größte Modellauswahl) und LLMBase
// (llmbase.ai, Eyloo GmbH — europäischer Anbieter, DSGVO-Positionierung; Verarbeitungsregion modellabhängig,
// Zero-Retention laut Anbieter). Beide OpenAI-kompatibel; identische Settings-Form.
//
// Siehe Memory: feedback-no-cloud-for-personal-data, project-openrouter-cloud-backend.

import type { ModuleId } from './modelCompatibility'

// Sentinel-Werte für Cloud-Provider als Eintrag in einem Modell-Picker (stehen zwischen
// den lokalen Modellen; Auswahl = Cloud-Routing). EIN Wert pro Provider für ALLE
// Oberflächen (Notes-Chat, Inline-Edit, Email-Analyse-Picker) — niemals lokal neu definieren.
export const OPENROUTER_MODEL_SENTINEL = '__openrouter__'
export const LLMBASE_MODEL_SENTINEL = '__llmbase__'

// Die zwei OpenAI-kompatiblen Cloud-Provider. Gemeinsame Settings-Form
// (CloudProviderSettings), getrennte Keys/Opt-ins.
export type CloudProviderId = 'openrouter' | 'llmbase'

export const CLOUD_PROVIDER_META: Record<CloudProviderId, {
  label: string
  sentinel: string
  keysUrl: string          // wo der User seinen API-Key bekommt
  privacyNote: { de: string; en: string }
}> = {
  openrouter: {
    label: 'OpenRouter',
    sentinel: OPENROUTER_MODEL_SENTINEL,
    keysUrl: 'https://openrouter.ai/keys',
    privacyNote: {
      de: 'US-Anbieter — Inhalte verlassen die EU.',
      en: 'US provider — content leaves the EU.'
    }
  },
  llmbase: {
    label: 'LLMBase',
    sentinel: LLMBASE_MODEL_SENTINEL,
    keysUrl: 'https://llmbase.ai',
    privacyNote: {
      de: 'Europäischer Anbieter, DSGVO-Positionierung mit AVV. Die Verarbeitungsregion hängt vom Modell ab — Inhalte verlassen in jedem Fall deinen Rechner.',
      en: 'European provider, GDPR positioning with DPA. The processing region depends on the model — either way, content leaves your computer.'
    }
  }
}

// Sentinel → Provider (null wenn kein Cloud-Sentinel). Für Picker-Routing.
export function cloudProviderForSentinel(value: string | null | undefined): CloudProviderId | null {
  if (value === OPENROUTER_MODEL_SENTINEL) return 'openrouter'
  if (value === LLMBASE_MODEL_SENTINEL) return 'llmbase'
  return null
}

// Cloud-fähige Features, die KEINE Matrix-Module sind (allgemeine Textarbeit auf
// Notiz-Inhalten). Bewusst getrennt von ModuleId, damit die Benchmark-/Hard-Lock-
// Matrix sauber bleibt. Alle sind personenbezogen → in der UI mit ⚠️ + Opt-in.
//
// 'email-draft' (E-Mail-Assistent in der Inbox: Entwurf, Zusammenfassung, Kontakt-Fragen)
// war bis 28.10.2026 im Main hart auf lokal gesperrt. Auf 8-GB-Rechnern ohne Grafikkarte
// fror der lokale Entwurf das System ein, und der Nutzer hatte keinen Ausweg. Jetzt Opt-in
// wie alle anderen; der Main prüft die Freigabe selbst (`isEmailDraftCloudAllowed`).
//
// 'petrol-vault' (12/2026, petrol-chat-vault-wissen.md Punkt 2): Fragen an die eigenen Notizen im
// Petrol-Chat. Eigene Freigabe, getrennt von 'notes-chat' — wer dem Chat die Cloud für
// Alltagsfragen erlaubt hat, hat damit keine Auszüge aus Notizen und abgelegten E-Mails Dritter
// freigegeben. Der Main prüft sie selbst (`isPetrolVaultCloudAllowed`).
export type CloudFeatureId = 'notes-chat' | 'note-edit' | 'quiz' | 'note-agent' | 'email-draft' | 'petrol-vault'

export const CLOUD_CAPABLE_FEATURES: CloudFeatureId[] = ['notes-chat', 'note-edit', 'quiz', 'note-agent', 'email-draft', 'petrol-vault']

// Die Provider-Settings (Teil von uiStore.ollama.openrouter bzw. uiStore.ollama.llmbase).
// EINE Form für beide Provider — divergiert nicht.
export interface CloudProviderSettings {
  enabled: boolean                 // globaler Opt-in
  hasApiKey: boolean               // ob ein Key hinterlegt ist (der Key selbst liegt verschlüsselt im Main)
  model: string                    // Default-Modell des Providers (z.B. 'qwen/qwen-2.5-7b-instruct')
  cloudModules: ModuleId[]         // „schon bestätigt"-Merker fürs Mail-⚠️-Confirm (KEIN Routing-Gate)
  cloudFeatures: CloudFeatureId[]  // pro-Feature-Opt-in für Notes-Chat/Inline-Edit
  moduleModelOverrides?: Partial<Record<ModuleId, string>> // optionales Provider-Modell je Modul (Mail)
}

// Historischer Name — bestehende Importe bleiben gültig.
export type OpenRouterSettings = CloudProviderSettings

export const DEFAULT_OPENROUTER_SETTINGS: CloudProviderSettings = {
  enabled: false,
  hasApiKey: false,
  model: '',
  cloudModules: [],
  cloudFeatures: [],
  moduleModelOverrides: {}
}

export const DEFAULT_LLMBASE_SETTINGS: CloudProviderSettings = {
  enabled: false,
  hasApiKey: false,
  model: '',
  cloudModules: [],
  cloudFeatures: [],
  moduleModelOverrides: {}
}

// Basis-Verfügbarkeit: ist der Provider überhaupt einsatzbereit (global an, Key da,
// ein Default-Modell gewählt)? EINE Quelle für alle Cloud-Entscheidungen, damit die
// Prüfung nicht an mehreren Stellen divergiert (Mail-Routing UND Feature-Gates).
export function isCloudProviderReady(settings: CloudProviderSettings | undefined): boolean {
  return !!settings?.enabled && !!settings.hasApiKey && settings.model.trim().length > 0
}

// Historischer Name — identische Prüfung, gilt für beide Provider-Settings.
export const isOpenRouterReady = isCloudProviderReady

// Darf `feature` (Nicht-Matrix-Feature wie notes-chat/note-edit) gerade Cloud nutzen?
// Basis-Verfügbarkeit + das Feature explizit freigeschaltet. Pro Provider prüfen.
export function canUseCloudForFeature(
  feature: CloudFeatureId,
  settings: CloudProviderSettings | undefined
): boolean {
  if (!isCloudProviderReady(settings)) return false
  return Array.isArray(settings!.cloudFeatures) && settings!.cloudFeatures.includes(feature)
}

// Main-seitige Prüfung für den E-Mail-Assistenten: Cloud nur, wenn der Nutzer 'email-draft'
// beim angefragten Anbieter freigegeben hat UND genau dessen eingestelltes Modell angefragt
// wird. `providers` stammt aus ui-settings.json (vom Main gelesen), nie aus dem Renderer.
export function isEmailDraftCloudAllowed(
  cloud: { model?: string; provider?: string } | null | undefined,
  providers: { openrouter?: CloudProviderSettings; llmbase?: CloudProviderSettings } | undefined
): boolean {
  const model = cloud?.model?.trim()
  if (!model) return false
  const id: CloudProviderId = cloud?.provider === 'llmbase' ? 'llmbase' : 'openrouter'
  const settings = providers?.[id]
  if (!canUseCloudForFeature('email-draft', settings)) return false
  return settings!.model.trim() === model
}

// Main-seitige Prüfung für Fragen an die Notizen im Petrol-Chat: Cloud nur, wenn der Nutzer
// 'petrol-vault' beim angefragten Anbieter freigegeben hat UND genau dessen eingestelltes Modell
// angefragt wird. Die Chat-Freigabe 'notes-chat' genügt NICHT (Codex F09). `providers` stammt aus
// ui-settings.json (vom Main frisch gelesen), nie aus dem Renderer.
export function isPetrolVaultCloudAllowed(
  cloud: { model?: string; provider?: string } | null | undefined,
  providers: { openrouter?: CloudProviderSettings; llmbase?: CloudProviderSettings } | undefined
): boolean {
  const model = cloud?.model?.trim()
  if (!model) return false
  const id: CloudProviderId = cloud?.provider === 'llmbase' ? 'llmbase' : 'openrouter'
  const settings = providers?.[id]
  if (!canUseCloudForFeature('petrol-vault', settings)) return false
  return settings!.model.trim() === model
}

// Hilfsform für Renderer-Picker: alle Provider, die `feature` gerade bedienen dürfen —
// je mit Sentinel + Anzeige-Label (`OpenRouter · <modell>`), in stabiler Reihenfolge.
export interface CloudFeatureRoute {
  provider: CloudProviderId
  sentinel: string
  label: string
  model: string
}
/**
 * Kürzt eine Cloud-Modell-ID fürs Anzeige-Label.
 *
 * OpenRouter-IDs tragen den Anbieter oft doppelt: `deepseek/deepseek-v4-flash`.
 * Im Auswahlfeld der Macher-Leiste ist der Platz knapp, und der Präfix frisst genau
 * die Stelle, an der der eigentliche Modellname stehen müsste — der Nutzer sieht dann
 * nur noch „OpenRouter · deepseek/deepseek…“ und weiß nicht, welches Modell läuft.
 *
 * Entfernt wird der Organisations-Präfix deshalb NUR, wenn der Rest ihn ohnehin
 * wiederholt. Bei `openai/gpt-5` oder `google/gemini-3` bleibt er stehen: dort trägt er
 * echte Information, die der Modellname allein nicht hergibt.
 *
 * Betrifft ausschließlich die Anzeige — `CloudFeatureRoute.model` behält die volle ID,
 * die an die API geht.
 */
export function shortenCloudModelId(modelId: string): string {
  const trimmed = modelId.trim()
  const parts = /^([^/]+)\/(.+)$/.exec(trimmed)
  if (!parts) return trimmed
  const [, org, rest] = parts
  return rest.toLowerCase().startsWith(org.toLowerCase()) ? rest : trimmed
}

export function cloudRoutesForFeature(
  feature: CloudFeatureId,
  providers: { openrouter?: CloudProviderSettings; llmbase?: CloudProviderSettings; localOnly?: boolean }
): CloudFeatureRoute[] {
  // „KI nur auf diesem Rechner" (11/2026): keine Anbieter-Wege anbieten. Der Main sperrt sie
  // ohnehin (llm/localOnlyGuard.ts) — so stehen sie gar nicht erst in den Auswahlen.
  if (providers.localOnly === true) return []
  const routes: CloudFeatureRoute[] = []
  for (const id of ['openrouter', 'llmbase'] as CloudProviderId[]) {
    const settings = providers[id]
    if (!canUseCloudForFeature(feature, settings)) continue
    const meta = CLOUD_PROVIDER_META[id]
    routes.push({
      provider: id,
      sentinel: meta.sentinel,
      label: `${meta.label} · ${shortenCloudModelId(settings!.model)}`,
      model: settings!.model.trim()
    })
  }
  return routes
}

/**
 * Welcher Cloud-Weg gilt, solange der Nutzer in einem Tab noch nichts gewählt hat?
 *
 * Bis 13.11.2026 gab es darauf keine Antwort: Chat, Agent und Macher-Leiste starteten immer
 * lokal. Wer keinen Rechner für lokale Modelle hat und einen Anbieter eingerichtet hatte,
 * sah trotzdem in jedem neuen Tab „kein Modell“ und musste den Anbieter jedes Mal von Hand
 * wählen.
 *
 * Reihenfolge:
 *   1. Hat der Nutzer im Tab ein lokales Modell gewählt (`localChosen`), bleibt es lokal.
 *   2. Der in den Einstellungen gesetzte Standardweg (`preferred`), sofern die Funktion
 *      bei diesem Anbieter freigegeben ist.
 *   3. Gibt es gar kein lokales Modell, der erste freigegebene Anbieter — sonst wäre die
 *      Funktion ohne Not tot.
 *
 * Die Freigabe je Funktion bleibt die Grenze: `routes` enthält nur, was freigegeben ist.
 */
export function defaultCloudRoute(
  routes: CloudFeatureRoute[],
  opts: { preferred?: CloudProviderId | null; localChosen: boolean; hasLocalModel: boolean }
): CloudFeatureRoute | null {
  if (opts.localChosen) return null
  const preferred = opts.preferred ? routes.find(r => r.provider === opts.preferred) : undefined
  if (preferred) return preferred
  return opts.hasLocalModel ? null : (routes[0] ?? null)
}

/** Ist `feature` überhaupt nutzbar — lokal über das Standardmodell oder über einen freigegebenen Anbieter? */
export function hasAiRouteFor(
  feature: CloudFeatureId,
  llm: { enabled?: boolean; selectedModel?: string; openrouter?: CloudProviderSettings; llmbase?: CloudProviderSettings }
): boolean {
  if (!llm.enabled) return false
  return !!llm.selectedModel?.trim() || cloudRoutesForFeature(feature, llm).length > 0
}
