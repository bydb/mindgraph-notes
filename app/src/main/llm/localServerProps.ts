// Kontextfenster eines lokalen OpenAI-kompatiblen Servers erfragen (llama.cpp `GET /props`).
//
// LM Studio und PolyStrata kennen `/props` nicht — dort kommt 404 oder etwas anderes, und das
// Ergebnis ist null: der Agent rechnet dann wie bisher mit der Annahme. Die Auswertung der Antwort
// ist pur und getestet (shared/localServer.ts); hier steht nur der Abruf mit kurzer Wartezeit.
import { parseLlamaCppProps } from '../../shared/localServer'

const PROPS_TIMEOUT_MS = 1500

/** `baseUrl` ohne `/v1`, z.B. http://127.0.0.1:8080. Nie werfen: jeder Fehler heißt „unbekannt“. */
export async function fetchLocalServerContext(baseUrl: string | undefined, signal?: AbortSignal): Promise<number | null> {
  if (!baseUrl) return null
  const timeout = AbortSignal.timeout(PROPS_TIMEOUT_MS)
  try {
    const res = await fetch(`${baseUrl.replace(/\/+$/, '')}/props`, {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout
    })
    if (!res.ok) return null
    return parseLlamaCppProps(await res.json())
  } catch {
    return null
  }
}
