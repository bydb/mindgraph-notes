// Versand an ein Webhook-Ziel (Plan Schritt 4, B). Eigene, getestete Funktion (Prüfung F02, F03,
// F07): Fehler beim Verbinden UND beim Lesen des Antwortkörpers werden gleich behandelt; die Meldung
// enthält nie den Antworttext des Dienstes (er kann den geheimen Pfad oder gesendeten Inhalt
// zurückspiegeln). Netzweg: createMcpFetch (Pinning, keine Weiterleitungen, Byte-Grenze).
import { webhookErrorText } from '../../shared/webhookTargets'
import type { McpFetch } from '../mcp/httpFetch'

export class WebhookError extends Error {
  constructor(message: string, readonly status: number, readonly unknownOutcome: boolean) { super(message) }
}

export async function sendWebhook(input: {
  targetName: string
  url: URL
  headers: Record<string, string>
  body: string
  idempotencyKey: string
  fetchFn: McpFetch
  timeoutMs: number
}): Promise<{ status: number; body: string }> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(new Error('Zeitgrenze')), input.timeoutMs)
  let status = 0
  let headersReceived = false
  try {
    const res = await input.fetchFn(input.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json, text/plain;q=0.9, */*;q=0.1', 'Idempotency-Key': input.idempotencyKey, ...input.headers },
      body: input.body,
      signal: ctrl.signal
    })
    status = res.status
    headersReceived = true
    const text = await res.text()
    if (status < 200 || status >= 300) {
      const e = webhookErrorText({ targetName: input.targetName, status })
      throw new WebhookError(e.message, status, e.unknownOutcome)
    }
    return { status, body: text }
  } catch (e) {
    if (e instanceof WebhookError) throw e
    const raw = e instanceof Error ? e.message : String(e)
    const timedOut = ctrl.signal.aborted
    const m = webhookErrorText({ targetName: input.targetName, status: headersReceived ? status : undefined, raw, timedOut, headersReceived, timeoutS: Math.round(input.timeoutMs / 1000) })
    throw new WebhookError(m.message, headersReceived ? status : 0, m.unknownOutcome)
  } finally {
    clearTimeout(timer)
  }
}
