// Einrichtung eines Dienstes über das Netz: Zugriffsschlüssel aufbereiten und Verbindungsfehler in
// verständliche Sätze übersetzen. Rein, getestet. Anlass: Gegenprobe gegen n8n 2.49.8 (28.11.2026) —
// „Missing Bearer prefix“, „Malformed Bearer token“ (doppeltes Bearer), „Unauthorized“ (falscher
// Schlüssel) und „connect ECONNREFUSED ::1:5679“ kamen als Rohtext beim Nutzer an.

/**
 * Macht aus dem eingefügten Zugriffsschlüssel den Wert der Kopfzeile `Authorization`. Ein
 * mitkopiertes „Bearer“ (auch mehrfach), Anführungszeichen und Leerraum am Rand werden entfernt.
 * Leerraum IM Schlüssel ist ein Kopierfehler und wird abgelehnt statt still repariert.
 */
export function bearerFromAccessKey(raw: string): string {
  // Anführungszeichen und „Bearer“ abwechselnd abstreifen, bis nichts mehr davon am Rand steht —
  // auch `Bearer "abc"` und `"Bearer abc"` (Prüfung F02).
  let key = (raw ?? '').trim()
  for (let i = 0; i < 8; i++) {
    const before = key
    key = key.replace(/^["'„“”‚‘’]+|["'„“”‚‘’]+$/g, '').trim()
    if (/^bearer(\s+|$)/i.test(key)) key = key.replace(/^bearer\s*/i, '').trim()
    if (key === before) break
  }
  if (!key) throw new Error('Bitte den Zugriffsschlüssel eintragen.')
  if (/\s/.test(key)) throw new Error('Der Zugriffsschlüssel enthält Leerzeichen oder Zeilenumbrüche — bitte vollständig und in einem Stück kopieren.')
  // Nur druckbares ASCII: Unsichtbares aus der Zwischenablage (Nullbreite, Steuerzeichen) und
  // Sonderzeichen sind in einer Kopfzeile nicht zulässig und scheiterten sonst erst beim Verbinden.
  if (!/^[\x21-\x7e]+$/.test(key)) throw new Error('Der Zugriffsschlüssel enthält unzulässige Zeichen (unsichtbare oder Sonderzeichen) — bitte neu kopieren.')
  return `Bearer ${key}`
}

const RAW_MAX = 200

/** Fremden Fehlertext für die Oberfläche: einzeilig, ohne Steuerzeichen, begrenzt. */
function tidyRaw(text: string, max: number): string {
  // eslint-disable-next-line no-control-regex
  const flat = text.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max)}…` : flat
}

/** Ohne passende Regel bleibt der Text des Dienstes stehen — aber nie länger als das. */
const UNKNOWN_MAX = 300

/**
 * Verständlicher Satz zu einem Verbindungsfehler; der Rohtext des Dienstes bleibt gekürzt dahinter
 * stehen, nichts wird verschluckt. `catalogId` ergänzt Hinweise, die nur für diesen Dienst gelten.
 * Reihenfolge (Prüfung F03): erst Netz und Transport, dann Antworten des Dienstes — sonst wird
 * „connect ECONNREFUSED 127.0.0.1:403“ zur abgelehnten Anmeldung. Statuszahlen zählen nur mit
 * „HTTP“ davor, nie als freie Zahl (Port, Kennung). Ohne `url` (lokales Programm) gelten nur die
 * Netzregeln nicht; die Länge wird immer begrenzt.
 */
export function friendlyMcpConnectError(raw: string, opts: { catalogId?: string; url?: string } = {}): string {
  const text = (raw ?? '').toString()
  const n8n = opts.catalogId === 'n8n'
  const overNet = !!opts.url
  let host = ''
  try { host = opts.url ? new URL(opts.url).hostname : '' } catch { host = '' }
  let msg: string | null = null
  if (!overNet) {
    msg = null
  } else if (/ESSRFBLOCKED|SSRF-Schutz/i.test(text)) {
    msg = 'Die Adresse liegt im eigenen Netz und ist dafür nicht freigegeben. Bitte den Dienst neu speichern und die Adresse im Dialog erlauben.'
  } else if (/ECONNREFUSED/i.test(text)) {
    msg = `Unter dieser Adresse antwortet kein Dienst. Läuft er, und stimmt der Port?${host === 'localhost' ? ' Bei „localhost“ hilft manchmal die Adresse 127.0.0.1.' : ''}`
  } else if (/ENOTFOUND|EAI_AGAIN/i.test(text)) {
    msg = 'Der Rechnername in der Adresse ist nicht bekannt. Bitte die Adresse prüfen.'
  } else if (/ETIMEDOUT|ESOCKETTIMEDOUT|timed? ?out|Zeitüberschreitung|Zeitgrenze/i.test(text)) {
    msg = 'Der Dienst antwortet nicht rechtzeitig. Ist er erreichbar (Netz, VPN, Firewall)?'
  } else if (/CERT_|self[- ]signed|UNABLE_TO_VERIFY|certificate/i.test(text)) {
    msg = 'Das Zertifikat des Dienstes wird nicht anerkannt (selbst ausgestellt oder abgelaufen).'
  } else if (/ERR_INVALID_CHAR|Invalid character in header/i.test(text)) {
    msg = 'Der gespeicherte Schlüssel enthält unzulässige Zeichen. Bitte den Dienst entfernen und mit neu kopiertem Schlüssel anlegen.'
  } else if (/MCP access is disabled/i.test(text)) {
    msg = `Der MCP-Zugang ist im Dienst nicht eingeschaltet.${n8n ? ' In n8n: Settings → Instance-level MCP → „Enable MCP access“.' : ''}`
  } else if (/Missing Bearer prefix|Malformed Bearer|Invalid authorization header/i.test(text)) {
    msg = 'Der Dienst kann den Schlüssel so nicht lesen. Erwartet wird „Bearer“, ein Leerzeichen und dann der Schlüssel — genau einmal.'
  } else if (/\bHTTP\s*(401|403)\b|\bUnauthorized\b|\bForbidden\b|invalid[_ ]token|unknown-issuer/i.test(text)) {
    msg = `Der Dienst hat die Anmeldung abgelehnt. Bitte den Schlüssel prüfen.${n8n ? ' Für n8n gilt nur der Schlüssel aus „Instance-level MCP“ (Reiter „API key“), nicht der aus „Settings → n8n API“.' : ''}`
  } else if (/\bHTTP\s*404\b|\b404 Not Found\b|Cannot (GET|POST) \//i.test(text)) {
    msg = `Unter dieser Adresse gibt es keinen MCP-Zugang. Bitte den Pfad prüfen.${n8n ? ' Bei n8n endet die Adresse auf /mcp-server/http.' : ''}`
  }
  if (!msg) return tidyRaw(text, UNKNOWN_MAX)
  return `${msg} (Meldung: ${tidyRaw(text, RAW_MAX)})`
}
