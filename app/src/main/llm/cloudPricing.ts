// Preise (und Kontextfenster) der Cloud-Modelle — gecacht, damit die Kostenrechnung nicht bei jedem
// Aufruf den Katalog abfragt.
//
// Warum überhaupt Preise, wenn OpenRouter den Betrag mitliefert? Weil LLMBase es
// NICHT tut. Dort ist der Katalogpreis die einzige Quelle, und er muss zum
// Zeitpunkt des Aufrufs gelten — ein später geänderter Preis darf einen alten
// Lauf nicht rückwirkend teurer machen.
//
// Der Katalog wird höchstens einmal je Backend und Sitzung geholt. Schlägt das
// fehl, bleibt der Preis unbekannt: Der Lauf wird dann als „ohne Preis" gezählt,
// nicht als kostenlos (siehe shared/llmCost.ts).

import { parseModelPricing, type ModelPricing } from '../../shared/llmCost'
import type { CloudChatBackend } from './chatClient'

const TTL_MS = 6 * 60 * 60 * 1000   // Preise ändern sich selten; ein halber Tag reicht.

interface CacheEntry {
  fetchedAt: number
  byModel: Map<string, ModelPricing>
  // Kontextfenster laut Katalog (context_length) — derselbe Abruf, kein zweiter Request.
  contextByModel: Map<string, number>
  // Bildeingabe laut Katalog: OpenRouter `architecture.input_modalities`, LLMBase laut Codex F34
  // `input_modalities` auf oberster Ebene (dort noch nicht am echten Zugang geprüft).
  imageInputByModel: Map<string, boolean>
  // Größte Ausgabe je Antwort laut Katalog: `top_provider.max_completion_tokens`, bei OpenRouter
  // und bei LLMBase (dort zusätzlich `max_output_length`; am Livekatalog geprüft, 07.12.2026).
  maxOutputByModel: Map<string, number>
  /** Modelle, die laut Katalog den Parameter `reasoning` annehmen (`supported_parameters`). */
  reasoningParamModels: Set<string>
}

const cache = new Map<CloudChatBackend, CacheEntry>()
const inFlight = new Map<CloudChatBackend, Promise<void>>()

/**
 * LLMBase liefert Preise NUR mit `?metadata=true` — ohne den Parameter fehlt das
 * `pricing`-Feld komplett (geprüft am Livekatalog, 27.08.2026). OpenRouter liefert
 * sie ohnehin; der Parameter stört dort nicht.
 */
function catalogUrl(baseUrl: string): string {
  return `${baseUrl}/models?metadata=true`
}

const FAILURE_PAUSE_MS = 60_000
const lastFailure = new Map<CloudChatBackend, number>()

async function refresh(backend: CloudChatBackend, baseUrl: string, apiKey: string | undefined): Promise<void> {
  const res = await fetch(catalogUrl(baseUrl), {
    headers: apiKey ? { 'Authorization': `Bearer ${apiKey}` } : {},
    signal: AbortSignal.timeout(10000)
  })
  if (!res.ok) throw new Error(`Preiskatalog ${backend}: ${res.status}`)
  const json = await res.json() as { data?: Array<{ id?: string; pricing?: unknown; context_length?: unknown; input_modalities?: unknown; architecture?: { input_modalities?: unknown }; top_provider?: { max_completion_tokens?: unknown }; max_output_length?: unknown }> }
  const byModel = new Map<string, ModelPricing>()
  const contextByModel = new Map<string, number>()
  const imageInputByModel = new Map<string, boolean>()
  const maxOutputByModel = new Map<string, number>()
  const reasoningParamModels = new Set<string>()
  for (const m of json.data ?? []) {
    if (!m.id) continue
    const pricing = parseModelPricing(m.pricing)
    if (pricing) byModel.set(m.id, pricing)
    if (typeof m.context_length === 'number' && Number.isFinite(m.context_length) && m.context_length > 0) {
      contextByModel.set(m.id, m.context_length)
    }
    const modalities = m.architecture?.input_modalities ?? m.input_modalities
    if (Array.isArray(modalities)) imageInputByModel.set(m.id, modalities.includes('image'))
    // Erster BRAUCHBARER Wert, nicht der erste vorhandene: `??` fiele bei 0, einer negativen
    // Zahl oder einem String nicht auf das zweite Feld zurück (agy F12).
    const maxOut = [m.top_provider?.max_completion_tokens, m.max_output_length]
      .find((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0)
    if (maxOut !== undefined) maxOutputByModel.set(m.id, maxOut)
    const params = (m as { supported_parameters?: unknown }).supported_parameters
    if (Array.isArray(params) && params.includes('reasoning')) reasoningParamModels.add(m.id)
  }
  cache.set(backend, { fetchedAt: Date.now(), byModel, contextByModel, imageInputByModel, maxOutputByModel, reasoningParamModels })
}

/**
 * Preis eines Modells. Holt den Katalog bei Bedarf nach und gibt null zurück,
 * wenn er nicht verfügbar war — der Aufrufer darf daraus KEINE 0 machen.
 */
export async function getModelPricing(
  backend: CloudChatBackend,
  baseUrl: string,
  model: string,
  apiKey?: string
): Promise<ModelPricing | null> {
  await ensureCatalog(backend, baseUrl, apiKey)
  return cache.get(backend)?.byModel.get(model) ?? null
}

/**
 * Kontextfenster eines Modells laut Katalog (roh, ohne Abschlag — den setzt
 * shared/contextBudget.ts). null = Katalog nicht erreichbar oder Modell ohne Angabe;
 * dann rechnet der Agent weiter mit der vorsichtigen Annahme.
 */
export async function getModelContextLength(
  backend: CloudChatBackend,
  baseUrl: string,
  model: string,
  apiKey?: string
): Promise<number | null> {
  await ensureCatalog(backend, baseUrl, apiKey)
  return cache.get(backend)?.contextByModel.get(model) ?? null
}

/**
 * Größte Ausgabe je Antwort laut Katalog. null = Katalog nicht erreichbar oder ohne Angabe;
 * dann bleibt der Agent bei seiner festen Ausgabegrenze (shared/contextBudget.ts).
 */
export async function getModelMaxOutput(
  backend: CloudChatBackend,
  baseUrl: string,
  model: string,
  apiKey?: string
): Promise<number | null> {
  await ensureCatalog(backend, baseUrl, apiKey)
  return cache.get(backend)?.maxOutputByModel.get(model) ?? null
}

/**
 * Nimmt das Modell laut Katalog den Parameter `reasoning` an (Denkbudget)? false auch, wenn der
 * Katalog nicht erreichbar ist — ohne Beleg schickt die App die Steuerung nicht mit.
 */
export async function getModelReasoningParam(
  backend: CloudChatBackend,
  baseUrl: string,
  model: string,
  apiKey?: string
): Promise<boolean> {
  await ensureCatalog(backend, baseUrl, apiKey)
  return cache.get(backend)?.reasoningParamModels.has(model) ?? false
}

/**
 * Nimmt das Modell Bilder an? 'unknown', wenn der Katalog nicht erreichbar ist oder für
 * das Modell keine Eingabearten nennt — dann geht das Bild mit und ein Fehler des Anbieters
 * wird gemeldet, nie still ohne Bild weiter (Rev. 7 Punkt 21).
 */
export async function getModelImageInput(
  backend: CloudChatBackend,
  baseUrl: string,
  model: string,
  apiKey?: string
): Promise<'yes' | 'no' | 'unknown'> {
  await ensureCatalog(backend, baseUrl, apiKey)
  const v = cache.get(backend)?.imageInputByModel.get(model)
  return v === undefined ? 'unknown' : v ? 'yes' : 'no'
}

async function ensureCatalog(backend: CloudChatBackend, baseUrl: string, apiKey: string | undefined): Promise<void> {
  const entry = cache.get(backend)
  const stale = !entry || Date.now() - entry.fetchedAt > TTL_MS
  // Ein gescheiterter Abruf wird kurz gemerkt (agy F23): der Agent fragt die Kosten vor jeder Runde
  // ab und wartete sonst bei nicht erreichbarem Katalog jedes Mal bis zu 10 s.
  const failedAt = lastFailure.get(backend)
  if (stale && failedAt !== undefined && Date.now() - failedAt < FAILURE_PAUSE_MS) return
  if (stale) {
    // Parallele Aufrufe teilen sich EINE Abfrage — im Agenten-Loop laufen sonst
    // bis zu zwölf Iterationen kurz hintereinander gegen den Katalog.
    let pending = inFlight.get(backend)
    if (!pending) {
      pending = refresh(backend, baseUrl, apiKey)
        .then(() => { lastFailure.delete(backend) })
        .catch(() => { lastFailure.set(backend, Date.now()) })
        .finally(() => inFlight.delete(backend))
      inFlight.set(backend, pending)
    }
    await pending
  }
}

/** Für Tests. */
export function clearPricingCache(): void {
  cache.clear()
  inFlight.clear()
  lastFailure.clear()
}
