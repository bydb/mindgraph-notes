// Kontextfenster eines lokalen OpenAI-kompatiblen Servers erfragen (llama.cpp `GET /props`).
//
// LM Studio und PolyStrata kennen `/props` nicht — dort kommt 404 oder etwas anderes, und das
// Ergebnis ist null: der Agent rechnet dann wie bisher mit der Annahme. Die Auswertung der Antwort
// ist pur und getestet (shared/localServer.ts); hier steht nur der Abruf mit kurzer Wartezeit.
import fs from 'fs'
import { parseLlamaCppProps, parseLlamaCppIdentity, llamaCppServesModel } from '../../shared/localServer'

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

/** Kleinste Datei, die als Modell gilt. Ein Platzhalter oder Verweis mit GGUF-Endung ist kein Modell. */
const MIN_MODEL_BYTES = 50 * 1024 * 1024

/**
 * Rechnet der Server unter `baseUrl` nachweislich auf diesem Rechner?
 *
 * Ja nur, wenn alles zutrifft: Die Adresse ist eine Loopback-Adresse, `/props` weist sich als
 * llama.cpp aus (ohne Weiterleitung), und die genannte Modelldatei liegt als gewöhnliche Datei
 * auf der Platte, und — wenn `model` genannt ist — der Server hat genau dieses Modell geladen.
 * Jeder Zweifel und jeder Fehler heißt „nicht geprüft“ — nie „lokal“.
 *
 * Grenzen (agy F01, 12.12.2026), die diese Prüfung NICHT schließt und die deshalb in
 * `.claude/rules/local-servers.md` stehen: ein llama-server, der mit `--rpc` Rechenarbeit an
 * andere Rechner verteilt (aus `/props` nicht ablesbar; die Einrichtung der App setzt den
 * Schalter nie), ein Tunnel oder Programm auf diesem Rechner, das sich als llama.cpp ausgibt,
 * und eine Modelldatei auf einem Netzlaufwerk. Die Adresse muss wörtlich 127.0.0.1 oder [::1]
 * sein — `localhost` hängt an der Namensauflösung. `stat` folgt Verknüpfungen mit Absicht: der
 * Hugging-Face-Zwischenspeicher legt jedes Modell als Verknüpfung ab.
 */
export async function verifyLlamaCppLocal(baseUrl: string | undefined, model?: string): Promise<boolean> {
  if (!baseUrl) return false
  try {
    const url = new URL(baseUrl)
    if (url.protocol !== 'http:' || !['127.0.0.1', '[::1]'].includes(url.hostname)) return false
    if (url.username || url.password || url.search || url.hash || !['', '/'].includes(url.pathname)) return false
    const res = await fetch(`${url.origin}/props`, { redirect: 'error', signal: AbortSignal.timeout(PROPS_TIMEOUT_MS) })
    if (!res.ok) return false
    const identity = parseLlamaCppIdentity(await res.json())
    if (!identity) return false
    if (model !== undefined && !llamaCppServesModel(identity, model)) return false
    const stat = await fs.promises.stat(identity.modelPath)
    return stat.isFile() && stat.size >= MIN_MODEL_BYTES
  } catch {
    return false
  }
}
