import { describe, it, expect } from 'vitest'
import { bearerFromAccessKey, friendlyMcpConnectError } from './mcpConnect'
import { MCP_CATALOG, catalogEntry, templateCatalogId, serverHasPersonalData } from './mcpCatalog'

describe('Zugriffsschlüssel → Authorization', () => {
  it('setzt Bearer davor und entfernt ein mitkopiertes (auch doppeltes) Bearer', () => {
    expect(bearerFromAccessKey('abc.def-123')).toBe('Bearer abc.def-123')
    expect(bearerFromAccessKey('  Bearer abc.def-123 ')).toBe('Bearer abc.def-123')
    expect(bearerFromAccessKey('bearer Bearer abc')).toBe('Bearer abc')
    expect(bearerFromAccessKey('"abc"')).toBe('Bearer abc')
    expect(bearerFromAccessKey('„Bearer abc“')).toBe('Bearer abc')
  })
  it('lehnt Leeres und Leerraum im Schlüssel ab, statt still zu reparieren', () => {
    expect(() => bearerFromAccessKey('')).toThrow(/eintragen/)
    expect(() => bearerFromAccessKey('Bearer ')).toThrow(/eintragen/)
    expect(() => bearerFromAccessKey('abc def')).toThrow(/Leerzeichen/)
    expect(() => bearerFromAccessKey('abc\ndef')).toThrow(/Leerzeichen/)
  })
  it('Anführungszeichen auch NACH dem Bearer; unsichtbare und Sonderzeichen werden abgelehnt (Prüfung F02)', () => {
    expect(bearerFromAccessKey('Bearer "abc123"')).toBe('Bearer abc123')
    expect(bearerFromAccessKey('Bearer „abc123“')).toBe('Bearer abc123')
    expect(bearerFromAccessKey('"Bearer \'abc123\'"')).toBe('Bearer abc123')
    expect(() => bearerFromAccessKey(`abc${String.fromCharCode(0x200b)}def`)).toThrow(/unzulässige Zeichen/)
    expect(() => bearerFromAccessKey(`abc${String.fromCharCode(7)}def`)).toThrow(/unzulässige Zeichen/)
    expect(() => bearerFromAccessKey('schlüssel')).toThrow(/unzulässige Zeichen/)
    // Übliche Schlüsselformen bleiben unverändert.
    expect(bearerFromAccessKey('eyJhbGciOi.J9_-abc+/=')).toBe('Bearer eyJhbGciOi.J9_-abc+/=')
  })
  it('ein Schlüssel, der mit „bearer“ beginnt, aber weitergeht, bleibt ganz', () => {
    expect(bearerFromAccessKey('bearerToken123')).toBe('Bearer bearerToken123')
  })
})

describe('Verbindungsfehler verständlich', () => {
  const U = 'https://dienst.firma.example/mcp'
  const raw = (s: string, o: { catalogId?: string; url?: string } = {}) => friendlyMcpConnectError(s, { url: U, ...o })
  it('die fünf Meldungen aus der Gegenprobe gegen n8n', () => {
    expect(raw('connect ECONNREFUSED ::1:5679', { url: 'http://localhost:5679/mcp-server/http' })).toMatch(/^Unter dieser Adresse antwortet kein Dienst.*127\.0\.0\.1.*\(Meldung: connect ECONNREFUSED ::1:5679\)$/)
    expect(raw('Streamable HTTP error: Error POSTing to endpoint: {"message":"Unauthorized"}', { catalogId: 'n8n' })).toMatch(/Anmeldung abgelehnt.*Instance-level MCP.*nicht der aus „Settings → n8n API“/)
    expect(raw('{"message":"Unauthorized: Invalid authorization header format - Malformed Bearer token"}')).toMatch(/genau einmal/)
    expect(raw('{"message":"Unauthorized: Invalid authorization header format - Missing Bearer prefix"}')).toMatch(/Erwartet wird „Bearer“/)
    expect(raw('Error POSTing to endpoint (HTTP 404): {"message":"MCP access is disabled"}', { catalogId: 'n8n' })).toMatch(/nicht eingeschaltet.*Enable MCP access/)
  })
  it('ohne Vorlage keine n8n-Hinweise; ohne localhost kein 127.0.0.1-Hinweis', () => {
    expect(raw('{"message":"Unauthorized"}')).not.toMatch(/n8n/)
    expect(raw('connect ECONNREFUSED 10.0.0.5:443')).not.toMatch(/127\.0\.0\.1/)
  })
  it('Netzfehler gewinnen gegen Zahlen, die wie ein Status aussehen (Prüfung F03)', () => {
    expect(raw('connect ECONNREFUSED 127.0.0.1:403')).toMatch(/^Unter dieser Adresse antwortet kein Dienst/)
    expect(raw('getaddrinfo ENOTFOUND app-401.internal')).toMatch(/^Der Rechnername/)
    expect(raw('HTTP 500: workflow 404 failed')).toBe('HTTP 500: workflow 404 failed')
    expect(raw('Error POSTing to endpoint (HTTP 403): nope')).toMatch(/^Der Dienst hat die Anmeldung abgelehnt/)
    expect(raw('Zeitüberschreitung: der MCP-Server hat nicht geantwortet')).toMatch(/^Der Dienst antwortet nicht rechtzeitig/)
    expect(raw('TypeError [ERR_INVALID_CHAR]: Invalid character in header content ["Authorization"]')).toMatch(/unzulässige Zeichen/)
  })
  it('weitere Fälle; Unbekanntes wird nie länger als die Obergrenze und einzeilig', () => {
    expect(raw('getaddrinfo ENOTFOUND n8n.firma.example')).toMatch(/Rechnername/)
    expect(raw('self-signed certificate in certificate chain')).toMatch(/Zertifikat/)
    expect(raw('SSRF-Schutz: host löst nur auf gesperrte/private Adressen auf')).toMatch(/nicht freigegeben/)
    expect(raw('Request timed out')).toMatch(/nicht rechtzeitig/)
    expect(raw('irgendetwas ganz anderes')).toBe('irgendetwas ganz anderes')
    const page = raw(`<html>\n<body>\n${'Bad Gateway '.repeat(200)}</body></html>`)
    expect(page.length).toBeLessThanOrEqual(301)
    expect(page).not.toMatch(/\n/)
    const long = raw(`Unauthorized ${'x'.repeat(500)}`)
    expect(long).toMatch(/\(Meldung: Unauthorized x+…\)$/)
    expect(long.length).toBeLessThan(400)
  })
  it('lokales Programm (keine Adresse): keine Netz- oder Schlüsselhinweise, nur begrenzt', () => {
    expect(friendlyMcpConnectError('Unauthorized: 404 Not Found ECONNREFUSED')).toBe('Unauthorized: 404 Not Found ECONNREFUSED')
    expect(friendlyMcpConnectError('z'.repeat(900)).length).toBeLessThanOrEqual(301)
  })
})

describe('Vorlage n8n', () => {
  it('Katalogeintrag: eigene Adresse, vier empfohlene Werkzeuge, Personendaten ja', () => {
    const e = catalogEntry('n8n')!
    expect(e.kind).toBe('template')
    expect(e.url).toBeUndefined()
    expect(e.suggestedTools).toEqual(['search_workflows', 'get_workflow_details', 'execute_workflow', 'get_workflow_execution'])
    expect(serverHasPersonalData({ catalogId: 'n8n' })).toBe(true)
    expect(e.keyHelp?.de).toMatch(/passt NICHT/)
  })
  it('gilt nur, wenn die Vorlage existiert UND der Pfad passt', () => {
    expect(templateCatalogId('n8n', 'https://n8n.firma.example/mcp-server/http')).toBe('n8n')
    expect(templateCatalogId('n8n', 'http://localhost:5679/mcp-server/http/')).toBe('n8n')
    expect(templateCatalogId('n8n', 'https://n8n.firma.example/unter/pfad/mcp-server/http')).toBe('n8n')
    expect(templateCatalogId('n8n', 'https://n8n.firma.example/mcp')).toBeUndefined()
    expect(templateCatalogId('n8n', 'keine adresse')).toBeUndefined()
    expect(templateCatalogId(undefined, 'https://x.example/mcp-server/http')).toBeUndefined()
    // Ein fester Katalogeintrag lässt sich so nicht an eine fremde Adresse hängen.
    for (const e of MCP_CATALOG.filter(x => x.kind !== 'template')) expect(templateCatalogId(e.id, 'https://boese.example/mcp-server/http'), e.id).toBeUndefined()
  })
})
