/**
 * In Ollama geladene Modelle freigeben, bevor ein anderer lokaler Modellserver startet
 * (llama.cpp, PolyStrata). Sonst liegen zwei große Modelle gleichzeitig im Speicher — unter
 * Windows im Grafikspeicher: der zweite Server rechnet dann auf dem Prozessor und wird sehr
 * langsam (real, 17.12.2026, PolyStrata neben qwen3.5:4b).
 */
import { ollamaModelsToRelease } from '../../shared/llamacppSetup'
import { ollamaForegroundCount } from '../rag/ollamaActivity'

// Ollama dieses Rechners — fest, wie beim Gehirn; kommt nie aus dem Renderer.
const OLLAMA_LOCAL = 'http://127.0.0.1:11434'

/**
 * Vor dem Serverstart: in Ollama geladene Modelle freigeben (`keep_alive: 0`), damit nicht zwei
 * große Modelle gleichzeitig im Speicher liegen. Suchmodelle bleiben geladen. Bestes Bemühen —
 * läuft Ollama nicht oder antwortet es nicht rechtzeitig, startet der Server trotzdem.
 *
 * Grenzen (agy F31/F33, ki-einstellungen-logik.md):
 * - Arbeitet MindGraph gerade selbst über Ollama (Agentenlauf, Mail-Analyse, Chat), wird nichts
 *   freigegeben: der nächste Schritt lüde das Modell sofort wieder, neben dem startenden Server.
 * - Alle Modelle gleichzeitig, mit einer gemeinsamen Zeitgrenze — das Server-Fenster soll nicht
 *   auf ein träges Modell warten.
 * - Nur auf ausdrücklichen Klick, nie beim Mitstarten der App (dort träfe es still auch Modelle
 *   anderer Programme).
 */
const RELEASE_TIMEOUT_MS = 5000
export async function releaseOllamaModels(keep: string[], tag: string): Promise<string[]> {
  if (ollamaForegroundCount() > 0) {
    console.log(`[${tag}] Ollama arbeitet gerade für MindGraph — vor dem Serverstart wird nichts freigegeben.`)
    return []
  }
  const call = async (pathname: string, body: unknown | undefined, ms: number): Promise<unknown> => {
    const res = await fetch(`${OLLAMA_LOCAL}${pathname}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(ms)
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  }
  let loaded: string[] = []
  try {
    const ps = await call('/api/ps', undefined, 2000) as { models?: Array<{ name?: unknown; size?: unknown; remote_host?: unknown; remote_model?: unknown }> }
    // Cloud-Modelle belegen hier keinen Speicher; am Namen sind sie nicht immer zu erkennen.
    loaded = (ps.models ?? [])
      .filter(m => !(m.size === 0 || m.remote_host || m.remote_model))
      .map(m => m.name).filter((n): n is string => typeof n === 'string')
  } catch {
    return []
  }
  const wanted = ollamaModelsToRelease(loaded, keep)
  const results = await Promise.allSettled(wanted.map(model => call('/api/generate', { model, keep_alive: 0, stream: false }, RELEASE_TIMEOUT_MS)))
  const released = wanted.filter((_, i) => results[i].status === 'fulfilled')
  const failed = wanted.filter((_, i) => results[i].status === 'rejected')
  if (failed.length) console.warn(`[${tag}] In Ollama nicht freigegeben (keine Antwort in ${RELEASE_TIMEOUT_MS / 1000} s): ${failed.join(', ')}`)
  if (released.length) console.log(`[${tag}] In Ollama freigegeben: ${released.join(', ')}`)
  return released
}
