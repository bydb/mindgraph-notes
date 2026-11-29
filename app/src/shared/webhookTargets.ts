// Webhook-Ziele für den Workflow-Baustein „n8n-Webhook auslösen“ (Plan:
// docs/codex-collab/workflow-n8n-webhook.md). Reine Regeln, getestet. Gespeichert werden die Ziele
// nur im Main (main/workflows/webhookTargets.ts), nie im Vault — `workflows.json` geht in den Sync
// und enthält nur die Kennung des Ziels.

export interface WebhookTarget {
  id: string
  name: string
  url: string
  /** Origin der Adresse; ein Geheimnis gilt nur für genau dieses Origin. */
  origin: string
  /** Name der geheimen Kopfzeile (z. B. `Authorization`); der Wert liegt verschlüsselt daneben. */
  secretHeaderName?: string
  /** Per Dialog freigegebenes Origin im eigenen Netz (sonst nur https ins Internet). */
  approvedPrivateOrigin?: string
  createdAt: string
}

/** Für die Oberfläche: ohne Adresse im Ganzen und ohne Geheimnis. */
export interface WebhookTargetView {
  id: string
  name: string
  origin: string
  hasSecret: boolean
}

export interface WebhookTargetInput {
  name: string
  url: string
  secretHeaderName?: string
  secretValue?: string
}

const HEADER_NAME = /^[A-Za-z0-9-]{1,64}$/
const RESERVED = new Set(['host', 'content-length', 'content-type', 'connection', 'transfer-encoding', 'idempotency-key', 'user-agent', 'accept-encoding'])

export function webhookTargetIdFromName(name: string): string {
  const base = name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
  return `wh-${base || 'ziel'}`
}

export function isValidWebhookTargetId(id: unknown): id is string {
  return typeof id === 'string' && /^wh-[a-z0-9-]{1,60}$/.test(id)
}

/**
 * Prüft die Eingabe aus dem Formular. Wirft mit Klartext. Adresse: http(s), ohne Zugangsdaten in der
 * Adresse und ohne Fragment; ob https Pflicht ist, entscheidet der Main (privates Ziel mit Freigabe).
 */
export function normalizeWebhookInput(input: WebhookTargetInput): { name: string; url: URL; secretHeaderName?: string; secretValue?: string } {
  const name = String(input?.name ?? '').trim().replace(/\s+/g, ' ')
  if (!name) throw new Error('Bitte einen Namen für das Ziel angeben.')
  if (name.length > 60) throw new Error('Der Name ist zu lang (höchstens 60 Zeichen).')
  let url: URL
  try { url = new URL(String(input?.url ?? '').trim()) } catch { throw new Error('Adresse: keine gültige URL.') }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Adresse: nur http oder https.')
  if (url.username || url.password) throw new Error('Zugangsdaten gehören nicht in die Adresse — dafür gibt es die geheime Kopfzeile.')
  url.hash = ''
  const headerName = String(input?.secretHeaderName ?? '').trim()
  const headerValue = String(input?.secretValue ?? '')
  if (headerName || headerValue) {
    if (!HEADER_NAME.test(headerName) || RESERVED.has(headerName.toLowerCase())) throw new Error(`Kopfzeile „${headerName || '(leer)'}“ ist nicht erlaubt.`)
    if (!headerValue.trim()) throw new Error('Bitte den geheimen Wert der Kopfzeile eintragen.')
    if (/[^\t\x20-\x7e]/.test(headerValue)) throw new Error('Der geheime Wert enthält unzulässige Zeichen (Zeilenumbruch, unsichtbare oder Sonderzeichen). Bitte neu kopieren.')
    return { name, url, secretHeaderName: headerName, secretValue: headerValue.trim() }
  }
  return { name, url }
}

/**
 * Körper der Anfrage. Nur der Text am Eingang (er stammt aus der Freigabe), Lauf-Kennung,
 * Ablaufname und Idempotenz-Kennung; von einer Mail nur Kennung und Absender — nie ihr Inhalt.
 */
export function webhookBody(input: { text: string; runId: string; workflowName: string; nodeId: string; email?: { id?: string; from?: string } | null }): { body: string; idempotencyKey: string } {
  const idempotencyKey = `${input.runId}:${input.nodeId}`
  const mail = input.email && (input.email.id || input.email.from)
    ? { mail: { ...(input.email.id ? { id: input.email.id } : {}), ...(input.email.from ? { absender: input.email.from } : {}) } }
    : {}
  return {
    body: JSON.stringify({ text: input.text, lauf: input.runId, ablauf: input.workflowName, idempotenz: idempotencyKey, ...mail }),
    idempotencyKey
  }
}

/**
 * Verständliche Meldung zu einem Webhook-Fehler — ohne Antworttext des Dienstes (er kann den
 * geheimen Pfad oder gesendeten Inhalt zurückspiegeln, Prüfung F03) und ohne MCP-Wortlaut.
 * `unknownOutcome`: Ob der Ablauf beim Dienst gelaufen ist, lässt sich nicht sagen.
 */
export function webhookErrorText(input: { targetName: string; status?: number; raw?: string; timedOut?: boolean; headersReceived?: boolean; timeoutS?: number }): { message: string; unknownOutcome: boolean } {
  const who = `Webhook „${input.targetName}“`
  const again = ' Ob der Ablauf beim Dienst gestartet wurde, ist unbekannt — nicht ungeprüft wiederholen.'
  if (input.timedOut) {
    return input.headersReceived
      ? { message: `${who}: Der Dienst hat geantwortet (HTTP ${input.status ?? '?'}), die Antwort kam aber nicht innerhalb von ${input.timeoutS ?? 60} s vollständig an.${again}`, unknownOutcome: true }
      : { message: `${who}: keine Antwort innerhalb von ${input.timeoutS ?? 60} s.${again}`, unknownOutcome: true }
  }
  const s = input.status
  if (typeof s === 'number' && s > 0) {
    if (s >= 300 && s < 400) return { message: `${who}: Der Dienst leitet weiter (HTTP ${s}). Weiterleitungen werden nicht verfolgt — bitte die endgültige Adresse eintragen.`, unknownOutcome: false }
    if (s === 401 || s === 403) return { message: `${who}: Der Dienst hat die Anmeldung abgelehnt (HTTP ${s}). Bitte die geheime Kopfzeile prüfen.`, unknownOutcome: false }
    if (s === 404) return { message: `${who}: Unter dieser Adresse ist kein aktiver Webhook (HTTP 404). In n8n den Ablauf veröffentlichen bzw. aktivieren und die Produktions-Adresse verwenden.`, unknownOutcome: false }
    if (s === 408 || s === 502 || s === 503 || s === 504) return { message: `${who}: Der Dienst oder ein Zwischenserver hat nicht rechtzeitig geantwortet (HTTP ${s}).${again}`, unknownOutcome: true }
    if (s >= 500) return { message: `${who}: Fehler im Ablauf beim Dienst (HTTP ${s}). Ob ein Teil davon schon gelaufen ist, ist unbekannt — nicht ungeprüft wiederholen.`, unknownOutcome: true }
    if (s >= 400) return { message: `${who}: Der Dienst hat die Anfrage abgelehnt (HTTP ${s}).`, unknownOutcome: false }
  }
  const raw = input.raw ?? ''
  if (/Antwort größer als/i.test(raw)) return { message: `${who}: Die Antwort war größer als erlaubt und wurde abgebrochen. Der Dienst hat den Ablauf vermutlich ausgeführt — nicht ungeprüft wiederholen.`, unknownOutcome: true }
  if (/Weiterleitung/i.test(raw)) return { message: `${who}: Der Dienst leitet weiter. Weiterleitungen werden nicht verfolgt — bitte die endgültige Adresse eintragen.`, unknownOutcome: false }
  if (/ECONNREFUSED/i.test(raw)) return { message: `${who}: Unter dieser Adresse antwortet kein Dienst. Läuft er, und stimmt der Port?`, unknownOutcome: false }
  if (/ENOTFOUND|EAI_AGAIN/i.test(raw)) return { message: `${who}: Der Rechnername in der Adresse ist nicht bekannt.`, unknownOutcome: false }
  if (/CERT_|self[- ]signed|UNABLE_TO_VERIFY|certificate/i.test(raw)) return { message: `${who}: Das Zertifikat des Dienstes wird nicht anerkannt.`, unknownOutcome: false }
  if (/ESSRFBLOCKED|SSRF-Schutz|nicht freigegeben/i.test(raw)) return { message: `${who}: Die Adresse liegt im eigenen Netz und ist dafür nicht freigegeben.`, unknownOutcome: false }
  if (/ETIMEDOUT|ESOCKETTIMEDOUT|Zeitüberschreitung|timed out/i.test(raw)) return { message: `${who}: keine Antwort in der erlaubten Zeit.${again}`, unknownOutcome: true }
  if (/ECONNRESET|socket hang up|Premature close|aborted/i.test(raw)) return { message: `${who}: Die Verbindung wurde unterbrochen.${again}`, unknownOutcome: true }
  return { message: `${who}: Senden fehlgeschlagen.${again}`, unknownOutcome: true }
}
