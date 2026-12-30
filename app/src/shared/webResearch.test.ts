import { describe, it, expect } from 'vitest'
import {
  normalizeWebUrl,
  hostnameFromUrl,
  DENYING_HTTP_STATUS,
  isDenyingHttpStatus,
  webSiteKey,
  isPrivateIp,
  isForbiddenHostname,
  extractUrlsFromInstruction,
  parseSearxngResults,
  parseLinkupResults,
  parseTavilyResults,
  normalizeQuery,
  isQueryTooLong,
  isSearchAllowedInPhase,
  mergeDeterministicSources,
  deterministicSourcesSheet,
  unfetchedUrlsInCells,
  mergeDeterministicSourcesHtml,
  browserOnlyFetches,
  sanitizeSourceTitle,
  isWebResearchConfigComplete,
  WEB_QUERY_MAX_CHARS,
  MAX_USER_URLS,
  MAX_HITS_PER_SEARCH,
  WEB_SNIPPET_MAX_CHARS
} from './webResearch'

describe('normalizeWebUrl', () => {
  it('akzeptiert http/https und verwirft das Fragment', () => {
    expect(normalizeWebUrl('https://Example.com/a/b?x=1#frag')).toBe('https://example.com/a/b?x=1')
    expect(normalizeWebUrl('http://foo.com')).toBe('http://foo.com/')
  })

  it('vereinheitlicht den Wurzelpfad, unterscheidet aber Unterpfade', () => {
    expect(normalizeWebUrl('https://host')).toBe(normalizeWebUrl('https://host/'))
    expect(normalizeWebUrl('https://host/foo')).not.toBe(normalizeWebUrl('https://host/foo/'))
  })

  it('lehnt eingebettete Credentials ab (SSRF-Trick)', () => {
    expect(normalizeWebUrl('http://user:pass@example.com/')).toBeNull()
    expect(normalizeWebUrl('http://admin@example.com/')).toBeNull()
  })

  it('lehnt Nicht-http(s)-Schemata und Müll ab', () => {
    expect(normalizeWebUrl('file:///etc/passwd')).toBeNull()
    expect(normalizeWebUrl('ftp://host/x')).toBeNull()
    expect(normalizeWebUrl('javascript:alert(1)')).toBeNull()
    expect(normalizeWebUrl('nicht mal eine url')).toBeNull()
    expect(normalizeWebUrl('')).toBeNull()
  })

  it('lehnt zu lange URLs ab', () => {
    expect(normalizeWebUrl('https://host/' + 'a'.repeat(3000))).toBeNull()
  })
})

describe('isPrivateIp — IPv4', () => {
  it('blockt Loopback, RFC1918, Link-local, CGNAT, 0/8', () => {
    for (const ip of ['127.0.0.1', '127.1.2.3', '10.0.0.1', '172.16.0.1', '172.31.255.255',
      '192.168.1.1', '169.254.1.1', '100.64.0.1', '100.127.255.255', '0.0.0.0', '198.18.0.1']) {
      expect(isPrivateIp(ip), ip).toBe(true)
    }
  })

  it('blockt Multicast, reserviert und Broadcast', () => {
    for (const ip of ['224.0.0.1', '239.255.255.250', '240.0.0.1', '255.255.255.255']) {
      expect(isPrivateIp(ip), ip).toBe(true)
    }
  })

  it('blockt Doku-/Benchmark-/6to4-Anycast-Netze (nur global routbar erlauben)', () => {
    for (const ip of ['192.0.2.1', '198.51.100.1', '203.0.113.1', '192.0.0.1', '192.88.99.1']) {
      expect(isPrivateIp(ip), ip).toBe(true)
    }
  })

  it('erlaubt öffentliche v4-Adressen', () => {
    for (const ip of ['8.8.8.8', '1.1.1.1', '93.184.216.34', '172.15.0.1', '172.32.0.1', '100.63.0.1', '100.128.0.1']) {
      expect(isPrivateIp(ip), ip).toBe(false)
    }
  })

  it('behandelt kaputte v4 fail-closed', () => {
    expect(isPrivateIp('999.1.1.1')).toBe(true)
    expect(isPrivateIp('1.2.3')).toBe(true)
    expect(isPrivateIp('')).toBe(true)
  })
})

describe('isPrivateIp — IPv6', () => {
  it('blockt Loopback, unspezifiziert, ULA, Link-local, Site-local, Multicast', () => {
    for (const ip of ['::1', '::', 'fc00::1', 'fd12:3456::1', 'fe80::1', 'fec0::1', 'ff02::1']) {
      expect(isPrivateIp(ip), ip).toBe(true)
    }
  })

  it('blockt Doku (2001:db8::/32), 6to4 (2002::/16) und IPv4-compatible (::/96)', () => {
    for (const ip of ['2001:db8::1', '2002:7f00:1::', '::7f00:1', '::8.8.8.8']) {
      expect(isPrivateIp(ip), ip).toBe(true)
    }
  })

  it('blockt IPv4-mapped v6, das auf private v4 zeigt (auch Hex-Schreibweise)', () => {
    expect(isPrivateIp('::ffff:127.0.0.1')).toBe(true)
    expect(isPrivateIp('::ffff:7f00:1')).toBe(true)      // = 127.0.0.1, wie Node es normalisiert
    expect(isPrivateIp('::ffff:10.0.0.1')).toBe(true)
    expect(isPrivateIp('::ffff:0a00:1')).toBe(true)      // = 10.0.0.1
  })

  it('blockt NAT64-eingebettete private v4', () => {
    expect(isPrivateIp('64:ff9b::7f00:1')).toBe(true)    // 64:ff9b::127.0.0.1
  })

  it('erlaubt öffentliche v6 und öffentlich-gemappte v4', () => {
    expect(isPrivateIp('2001:4860:4860::8888')).toBe(false)
    expect(isPrivateIp('::ffff:8.8.8.8')).toBe(false)
  })

  it('behandelt kaputte v6 fail-closed', () => {
    expect(isPrivateIp('::gg')).toBe(true)
    expect(isPrivateIp('1::2::3')).toBe(true)
  })
})

describe('isForbiddenHostname', () => {
  it('blockt localhost und interne TLDs', () => {
    for (const h of ['localhost', 'foo.localhost', 'router.local', 'db.internal', 'x.home.arpa']) {
      expect(isForbiddenHostname(h), h).toBe(true)
    }
  })

  it('blockt auch mit FQDN-Wurzelpunkt (trailing dot)', () => {
    for (const h of ['localhost.', 'router.local.', 'db.internal.']) {
      expect(isForbiddenHostname(h), h).toBe(true)
    }
  })

  it('blockt private IP-Literale (v4 und v6)', () => {
    expect(isForbiddenHostname('127.0.0.1')).toBe(true)
    expect(isForbiddenHostname('192.168.0.5')).toBe(true)
    expect(isForbiddenHostname('[::1]')).toBe(true)
    expect(isForbiddenHostname('::1')).toBe(true)
  })

  it('erlaubt normale DNS-Namen und öffentliche Literale (DNS-Check folgt im Main)', () => {
    expect(isForbiddenHostname('example.com')).toBe(false)
    expect(isForbiddenHostname('sub.domain.co.uk')).toBe(false)
    expect(isForbiddenHostname('8.8.8.8')).toBe(false)
  })
})

describe('extractUrlsFromInstruction', () => {
  it('zieht URLs aus dem Auftrag, schneidet Satzzeichen ab', () => {
    const urls = extractUrlsFromInstruction('Fasse https://example.com/artikel zusammen, siehe auch http://test.org.')
    expect(urls).toEqual(['https://example.com/artikel', 'http://test.org/'])
  })

  it('behält balancierte Klammern, trimmt unbalancierte', () => {
    expect(extractUrlsFromInstruction('siehe https://de.wikipedia.org/wiki/Funktion_(Mathematik) hier'))
      .toEqual(['https://de.wikipedia.org/wiki/Funktion_(Mathematik)'])
    expect(extractUrlsFromInstruction('(https://example.com) auch'))
      .toEqual(['https://example.com/'])
  })

  it('verwirft private/interne Hosts (auch mit trailing dot)', () => {
    const urls = extractUrlsFromInstruction('lokal http://localhost:8080/x, intern http://192.168.1.1/y, FQDN http://localhost./ aber https://echt.com/z')
    expect(urls).toEqual(['https://echt.com/z'])
  })

  it('dedupliziert und deckelt auf MAX_USER_URLS', () => {
    const many = Array.from({ length: 10 }, (_, i) => `https://site${i}.com/`).join(' ')
    expect(extractUrlsFromInstruction(many + ' https://site0.com/').length).toBe(MAX_USER_URLS)
  })

  it('leerer/URL-freier Text → []', () => {
    expect(extractUrlsFromInstruction('nur Text, keine Adresse')).toEqual([])
    expect(extractUrlsFromInstruction('')).toEqual([])
  })
})

describe('parseSearxngResults', () => {
  it('mappt echte SearXNG-Antwort auf Hits', () => {
    const json = {
      query: 'test',
      results: [
        { title: 'Erster Treffer', url: 'https://a.example/1', content: 'Ein   Snippet\nmit  Umbruch' },
        { title: 'Zweiter', url: 'http://b.example/2', content: 'noch einer' }
      ]
    }
    const hits = parseSearxngResults(json)
    expect(hits).toEqual([
      { title: 'Erster Treffer', url: 'https://a.example/1', snippet: 'Ein Snippet mit Umbruch' },
      { title: 'Zweiter', url: 'http://b.example/2', snippet: 'noch einer' }
    ])
  })

  it('verwirft Treffer mit unbrauchbarer URL, deckelt auf MAX_HITS_PER_SEARCH', () => {
    const results = [{ title: 'bad', url: 'ftp://x/y', content: 'c' }]
    for (let i = 0; i < 20; i++) results.push({ title: `t${i}`, url: `https://ok${i}.com/`, content: 'c' })
    const hits = parseSearxngResults({ results })
    expect(hits.length).toBe(MAX_HITS_PER_SEARCH)
    expect(hits.every(h => h.url.startsWith('https://ok'))).toBe(true)
  })

  it('robuste Rückgabe bei kaputter/leerer Eingabe', () => {
    expect(parseSearxngResults(null)).toEqual([])
    expect(parseSearxngResults({})).toEqual([])
    expect(parseSearxngResults({ results: 'nope' })).toEqual([])
    expect(parseSearxngResults('<html>keine json</html>')).toEqual([])
  })

  it('kappt überlange Snippets', () => {
    const hits = parseSearxngResults({ results: [{ title: 't', url: 'https://a.com/', content: 'x'.repeat(2000) }] })
    expect(hits[0].snippet.length).toBe(WEB_SNIPPET_MAX_CHARS)
  })
})

describe('parseLinkupResults', () => {
  it('mappt Linkup searchResults (name→title) auf Hits', () => {
    const json = {
      results: [
        { type: 'text', name: 'Linkup-Titel', url: 'https://c.example/', content: 'Inhalt' }
      ]
    }
    expect(parseLinkupResults(json)).toEqual([
      { title: 'Linkup-Titel', url: 'https://c.example/', snippet: 'Inhalt' }
    ])
  })

  it('überspringt Nicht-Text-Treffer (type: image)', () => {
    const json = {
      results: [
        { type: 'image', name: 'Bild', url: 'https://img.example/pic.jpg' },
        { type: 'text', name: 'Text', url: 'https://c.example/', content: 'Inhalt' }
      ]
    }
    expect(parseLinkupResults(json)).toEqual([
      { title: 'Text', url: 'https://c.example/', snippet: 'Inhalt' }
    ])
  })

  it('robuste Rückgabe bei kaputter Eingabe', () => {
    expect(parseLinkupResults(null)).toEqual([])
    expect(parseLinkupResults({ results: [{ name: 'x', url: 'nope' }] })).toEqual([])
  })
})

describe('parseTavilyResults', () => {
  it('mappt Tavily /search (title/url/content) auf Hits', () => {
    const json = { results: [{ title: 'Canberra', url: 'https://x.example/c', content: 'Hauptstadt', score: 0.9 }] }
    expect(parseTavilyResults(json)).toEqual([{ title: 'Canberra', url: 'https://x.example/c', snippet: 'Hauptstadt' }])
  })

  it('robuste Rückgabe bei kaputter Eingabe', () => {
    expect(parseTavilyResults(null)).toEqual([])
    expect(parseTavilyResults({ results: [{ title: 't', url: 'nope' }] })).toEqual([])
  })
})

describe('normalizeQuery / isQueryTooLong', () => {
  it('normalizeQuery trimmt nur, kürzt nicht', () => {
    expect(normalizeQuery('  hallo  ')).toBe('hallo')
    expect(normalizeQuery('q'.repeat(400)).length).toBe(400)   // keine stille Kürzung
  })

  it('isQueryTooLong zählt Codepoints (Emoji zählt als 1) und lehnt Überlänge ab', () => {
    expect(isQueryTooLong('kurz')).toBe(false)
    expect(isQueryTooLong('q'.repeat(WEB_QUERY_MAX_CHARS))).toBe(false)
    expect(isQueryTooLong('q'.repeat(WEB_QUERY_MAX_CHARS + 1))).toBe(true)
    // 250 Emojis = 250 Codepoints (aber 500 UTF-16-Einheiten) → gerade noch erlaubt
    expect(isQueryTooLong('😀'.repeat(WEB_QUERY_MAX_CHARS))).toBe(false)
    expect(isQueryTooLong('😀'.repeat(WEB_QUERY_MAX_CHARS + 1))).toBe(true)
  })
})

describe('isSearchAllowedInPhase (Zustandsmaschine)', () => {
  it('Suche nur in der search-Phase', () => {
    expect(isSearchAllowedInPhase('search')).toBe(true)
    expect(isSearchAllowedInPhase('fetch')).toBe(false)
    expect(isSearchAllowedInPhase('write')).toBe(false)
  })
})

describe('isWebResearchConfigComplete', () => {
  it('SearXNG braucht eine gültige Basis-URL', () => {
    expect(isWebResearchConfigComplete({ provider: 'searxng', searxngUrl: 'https://searx.example/' })).toBe(true)
    expect(isWebResearchConfigComplete({ provider: 'searxng', searxngUrl: '' })).toBe(false)
    expect(isWebResearchConfigComplete({ provider: 'searxng', searxngUrl: 'kaputt' })).toBe(false)
  })

  it('Tavily/Linkup sind config-seitig vollständig (Key prüft der Main)', () => {
    expect(isWebResearchConfigComplete({ provider: 'tavily', searxngUrl: '' })).toBe(true)
    expect(isWebResearchConfigComplete({ provider: 'linkup', searxngUrl: '' })).toBe(true)
  })

  it('undefined → false', () => {
    expect(isWebResearchConfigComplete(undefined)).toBe(false)
  })
})

describe('Nur im Browser lesbare Seiten in Ergebnissen (Codex F18)', () => {
  const ok = (url: string) => ({ requestedUrl: url, finalUrl: url, redirectChain: [url], title: 'Gelesen', fetchedAt: '2026-11-06T10:00:00.000Z', status: 'ok' as const })
  const bo = (url: string) => ({ requestedUrl: url, finalUrl: url, redirectChain: [url], title: '', fetchedAt: '2026-11-06T10:00:00.000Z', status: 'failed' as const, browserOnly: 'locator' as const })
  const fail = (url: string) => ({ requestedUrl: url, finalUrl: url, redirectChain: [url], title: '', fetchedAt: '2026-11-06T10:00:00.000Z', status: 'failed' as const })

  it('Markdown: getrennt unter „Nicht gelesen“, nie in der Quellenliste; gewöhnliche Fehlschläge bleiben draußen', () => {
    const md = mergeDeterministicSources('Text.', [ok('https://a.de/1'), bo('https://www.bdkparfums.com/stores'), bo('https://www.bdkparfums.com/stores'), fail('https://c.de/x')])
    expect(md).toContain('- [Gelesen](https://a.de/1) — abgerufen am 2026-11-06\n\nNicht gelesen (lädt ihre Inhalte erst im Browser, hier nicht gelesen — bitte selbst öffnen):\n\n- [bdkparfums.com](https://www.bdkparfums.com/stores)')
    expect(md.match(/bdkparfums\.com\/stores/g)).toHaveLength(1)
    expect(md).not.toContain('c.de/x')
  })

  it('Markdown: nur nicht lesbare Seiten ergeben trotzdem den Abschnitt', () => {
    const md = mergeDeterministicSources('Text.', [bo('https://x.de/stores')])
    expect(md).toContain('## Quellen\n\nNicht gelesen (')
  })

  it('eine Seite, die doch gelesen wurde, steht nicht unter „Nicht gelesen“', () => {
    expect(browserOnlyFetches([bo('https://x.de/stores'), ok('https://x.de/stores')])).toEqual([])
  })

  it('HTML: eigener Absatz mit Liste, escaped; ohne gelesene Quelle keine leere <ol>', () => {
    const html = mergeDeterministicSourcesHtml('<p>x</p>', [bo('https://x.de/stores?a=1&b=2')])
    expect(html).toContain('<p>Nicht gelesen (lädt ihre Inhalte erst im Browser, hier nicht gelesen — bitte selbst öffnen):</p>')
    expect(html).toContain('<a href="https://x.de/stores?a=1&amp;b=2">x.de</a>')
    expect(html).not.toContain('<ol>')
  })

  it('Excel: Zeile mit Vermerk, Hinweis-Spalte; ohne gelesene Seite bleibt der Warnhinweis oben', () => {
    const sheet = deterministicSourcesSheet([ok('https://a.de/1'), bo('https://x.de/stores')])
    expect(sheet[0]).toEqual(['Titel', 'URL', 'Abgerufen am', 'Hinweis'])
    expect(sheet[2]).toEqual(['x.de', 'https://x.de/stores', '', 'Nicht gelesen: lädt ihre Inhalte erst im Browser, hier nicht gelesen — bitte selbst öffnen'])
    const only = deterministicSourcesSheet([bo('https://x.de/stores')])
    expect(only[0]).toEqual(['Hinweis'])
    expect(only[1][0]).toContain('keine Seite erfolgreich abgerufen')
  })

  it('Tabellenlinks auf nicht lesbare Seiten bleiben verboten (B2-Vertrag)', () => {
    expect(unfetchedUrlsInCells([['https://x.de/stores']], [bo('https://x.de/stores')])).toEqual(['https://x.de/stores'])
  })
})

describe('Teilweise gelesene Seiten in Quellenblöcken (Codex F17)', () => {
  const rec = (url: string, partial?: true) => ({
    requestedUrl: url, finalUrl: url, redirectChain: [url], title: 'T', fetchedAt: '2026-11-06T10:00:00.000Z', status: 'ok' as const, ...(partial ? { partial } : {})
  })

  it('Markdown, HTML und Excel nennen den Vermerk nur bei gekappten Seiten', () => {
    const fetches = [rec('https://a.de/1', true), rec('https://b.de/2')]
    const md = mergeDeterministicSources('Text.', fetches)
    expect(md).toContain('- [T](https://a.de/1) — abgerufen am 2026-11-06 — nur Seitenanfang gelesen (Seite zu groß)')
    expect(md).toContain('- [T](https://b.de/2) — abgerufen am 2026-11-06\n')
    const html = mergeDeterministicSourcesHtml('<p>x</p>', fetches, 'en')
    expect(html).toContain('retrieved on 2026-11-06 — only the beginning was read (page too large)')
    const sheet = deterministicSourcesSheet(fetches)
    expect(sheet[0]).toEqual(['Titel', 'URL', 'Abgerufen am', 'Hinweis'])
    expect(sheet[1][3]).toBe('nur Seitenanfang gelesen (Seite zu groß)')
    expect(sheet[2][3]).toBe('')
  })

  it('ohne gekappte Seite bleibt das Excel-Blatt dreispaltig', () => {
    expect(deterministicSourcesSheet([rec('https://b.de/2')])[0]).toEqual(['Titel', 'URL', 'Abgerufen am'])
  })
})

describe('mergeDeterministicSources', () => {
  const rec = (url: string, title: string, status: 'ok' | 'failed' = 'ok') => ({
    requestedUrl: url, finalUrl: url, redirectChain: [url], title, fetchedAt: '2026-07-20T10:00:00.000Z', status
  })

  it('ersetzt nur die Quellenliste, nicht einen Abschnitt „Quellenkritik“, und schließt offene Codeblöcke', () => {
    const src = [rec('https://a.com/1', 'Titel A')]
    expect(mergeDeterministicSources('A\n\n## Quellenkritik\n\nInhalt', src)).toContain('Inhalt')
    for (const h of ['Quellen', 'Quellen:', 'Quellenverzeichnis', 'Quellen und Links']) {
      expect(mergeDeterministicSources(`A\n\n## ${h}\n\n- erfunden`, src)).not.toContain('erfunden')
    }
    expect(mergeDeterministicSources('A\n\n```\nx', src)).toContain('x\n```\n\n## Quellen')
  })

  it('hängt nur erfolgreich abgerufene, deduplizierte Quellen an', () => {
    const md = mergeDeterministicSources('Text.', [
      rec('https://a.com/1', 'Titel A'),
      rec('https://a.com/1', 'Titel A (dup)'),
      rec('https://b.com/2', 'Titel B'),
      rec('https://c.com/3', 'Fehlversuch', 'failed')
    ])
    expect(md).toContain('## Quellen')
    expect(md).toContain('- [Titel A](https://a.com/1) — abgerufen am 2026-07-20')
    expect(md).toContain('- [Titel B](https://b.com/2) — abgerufen am 2026-07-20')
    expect(md).not.toContain('c.com/3')           // Fehlversuch nicht als Quelle
    expect(md.match(/a\.com\/1/g)?.length).toBe(1) // dedupliziert
  })

  it('ersetzt einen vom Modell selbst geschriebenen Quellenblock', () => {
    const md = mergeDeterministicSources('Inhalt.\n\n## Quellen\n\n- [erfunden](https://fake.example/) — halluziniert', [
      rec('https://real.com/x', 'Echt')
    ])
    expect(md).not.toContain('fake.example')
    expect(md).toContain('https://real.com/x')
    expect(md.match(/## Quellen/g)?.length).toBe(1)
  })

  it('ohne erfolgreiche Fetches keinen Quellenblock', () => {
    expect(mergeDeterministicSources('Nur Text.', [rec('https://x.com/', 'X', 'failed')])).not.toContain('## Quellen')
  })

  it('entschärft eckige Klammern im Titel (Link-Text)', () => {
    const md = mergeDeterministicSources('T', [rec('https://x.com/', 'A [B] C')])
    expect(md).toContain('[A B C](https://x.com/)')
  })

  it('P1: ein manipulierter Titel kann KEINE zusätzliche (anklickbare) Quelle injizieren', () => {
    // Realer Angriff aus dem <title>: Zeilenumbruch + Listen-/Link-/Autolink-Syntax.
    const evil = 'Legitim\n- <https://evil.example/>\n[klick](https://evil2.example/)'
    const md = mergeDeterministicSources('Inhalt.', [rec('https://gut.example/', evil)])
    const quellen = md.slice(md.indexOf('## Quellen'))
    // Genau EIN Listeneintrag (die echte Quelle) — der Zeilenumbruch erzeugt keinen neuen:
    expect(quellen.match(/^- /gm)?.length).toBe(1)
    // Genau EIN Markdown-Link, und dessen href ist die ECHTE Quelle (nicht evil):
    expect(quellen.match(/\]\(https?:\/\//g)?.length).toBe(1)
    expect(quellen).toContain('](https://gut.example/)')
    // Keine Autolink-Syntax und keine Klammer-Link-Syntax auf evil-Ziele:
    expect(quellen).not.toContain('<https://')
    expect(quellen).not.toContain('](https://evil')
  })
})

describe('mergeDeterministicSourcesHtml', () => {
  const rec = (url: string, title: string, status: 'ok' | 'failed' = 'ok') => ({
    requestedUrl: url, finalUrl: url, redirectChain: [url], title, fetchedAt: '2026-07-20T10:00:00.000Z', status
  })

  it('hängt nur erfolgreich abgerufene, deduplizierte Quellen als HTML-Sektion an', () => {
    const html = mergeDeterministicSourcesHtml('<section><p>Text.</p></section>', [
      rec('https://a.com/1', 'Titel A'),
      rec('https://a.com/1', 'Titel A (dup)'),
      rec('https://b.com/2', 'Titel B'),
      rec('https://c.com/3', 'Fehlversuch', 'failed')
    ])
    expect(html).toContain('<section class="references">')
    expect(html).toContain('<h2>Quellen</h2>')
    expect(html).toContain('<a href="https://a.com/1">Titel A</a> — abgerufen am 2026-07-20')
    expect(html).toContain('<a href="https://b.com/2">Titel B</a>')
    expect(html).not.toContain('c.com/3')
    expect(html.match(/a\.com\/1/g)?.length).toBe(1)
  })

  it('ersetzt eine vom Modell selbst geschriebene Quellen-Sektion', () => {
    const body = '<p>Inhalt.</p>\n<section class="references"><h2>Quellen</h2><ol><li><a href="https://fake.example/">erfunden</a></li></ol></section>'
    const html = mergeDeterministicSourcesHtml(body, [rec('https://real.com/x', 'Echt')])
    expect(html).not.toContain('fake.example')
    expect(html).toContain('https://real.com/x')
    expect(html.match(/<h2>Quellen<\/h2>/g)?.length).toBe(1)
  })

  // P1-Befund 30.07.2026: die erste Fassung nutzte eine Regex mit $-Anker und verschluckte
  // dabei jedes weitere </section> — ein Fazit NACH den Quellen wurde gelöscht (Datenverlust).
  it('löscht KEINEN Inhalt, der nach der Quellen-Sektion steht', () => {
    const body = [
      '<section><h2>1 Einleitung</h2><p>Anfang.</p></section>',
      '<section class="references"><h2>Quellen</h2><ol><li><a href="https://fake.example/">erfunden</a></li></ol></section>',
      '<section><h2>2 Fazit</h2><p>Das Fazit darf nicht verschwinden.</p></section>'
    ].join('\n')
    const html = mergeDeterministicSourcesHtml(body, [rec('https://real.com/x', 'Echt')])
    expect(html).toContain('Das Fazit darf nicht verschwinden.')
    expect(html).toContain('<h2>2 Fazit</h2>')
    expect(html).toContain('<h2>1 Einleitung</h2>')
    expect(html).not.toContain('fake.example')
    expect(html.match(/<h2>Quellen<\/h2>/g)?.length).toBe(1)
  })

  it('entfernt nur die LETZTE Quellen-Sektion und lässt verschachtelte Sektionen intakt', () => {
    const body = [
      '<section><h2>1 Kapitel</h2><section><h3>1.1 Unterkapitel</h3><p>Verschachtelt.</p></section><p>Ende Kapitel.</p></section>',
      '<section><h2>Quellen</h2><ol><li>alt</li></ol></section>'
    ].join('\n')
    const html = mergeDeterministicSourcesHtml(body, [rec('https://real.com/x', 'Echt')])
    expect(html).toContain('1.1 Unterkapitel')
    expect(html).toContain('Ende Kapitel.')
    expect(html).not.toContain('<li>alt</li>')
    expect(html.match(/<h2>Quellen<\/h2>/g)?.length).toBe(1)
  })

  it('eine Quellen-Sektion tief im Dokument wird nicht mit einer äußeren Sektion verwechselt', () => {
    // Verschachtelt: die „Quellen"-Überschrift steht NICHT am Anfang der Top-Level-Sektion.
    const body = '<section><h2>Anhang</h2><section><h3>Quellen</h3><ol><li>alt</li></ol></section></section>'
    const html = mergeDeterministicSourcesHtml(body, [rec('https://real.com/x', 'Echt')])
    // Die äußere Sektion bleibt vollständig erhalten — nichts wird weggeschnitten.
    expect(html).toContain('<h2>Anhang</h2>')
    expect(html).toContain('<li>alt</li>')
    expect(html).toContain('https://real.com/x')
  })

  it('lässt einen Literatur-Abschnitt des Modells stehen (nur „Quellen" gehört der App)', () => {
    const body = '<p>Text.</p>\n<section class="references"><h2>Literatur</h2><ol><li>Zeigarnik, B. (1927)</li></ol></section>'
    const html = mergeDeterministicSourcesHtml(body, [rec('https://real.com/x', 'Echt')])
    expect(html).toContain('<h2>Literatur</h2>')
    expect(html).toContain('Zeigarnik, B. (1927)')
    expect(html).toContain('<h2>Quellen</h2>')
  })

  it('ohne erfolgreiche Fetches keine Quellen-Sektion', () => {
    expect(mergeDeterministicSourcesHtml('<p>Nur Text.</p>', [rec('https://x.com/', 'X', 'failed')]))
      .not.toContain('class="references"')
  })

  it('englische Seite bekommt englische Beschriftung', () => {
    const html = mergeDeterministicSourcesHtml('<p>Text.</p>', [rec('https://a.com/1', 'Title A')], 'en')
    expect(html).toContain('<h2>Sources</h2>')
    expect(html).toContain('retrieved on 2026-07-20')
  })

  it('P1: ein manipulierter Titel kann kein HTML injizieren', () => {
    // Realer Angriff aus dem <title>: Tag-Ausbruch + eigenes Script/Link.
    const evil = 'Legitim</a><script>alert(1)</script><a href="https://evil.example/">klick'
    const html = mergeDeterministicSourcesHtml('<p>Inhalt.</p>', [rec('https://gut.example/', evil)])
    const quellen = html.slice(html.indexOf('<section class="references">'))
    // Der Titel landet komplett als inerter Text — kein Tag überlebt, auch kein href
    // auf das evil-Ziel (der Text „evil.example" darf dastehen, klickbar ist er nicht).
    expect(quellen).not.toContain('<script>')
    expect(quellen).not.toContain('href="https://evil')
    // Genau EIN Listeneintrag und EIN Link, und der zeigt auf die echte Quelle:
    expect(quellen.match(/<li>/g)?.length).toBe(1)
    expect(quellen.match(/<a href=/g)?.length).toBe(1)
    expect(quellen).toContain('<a href="https://gut.example/">')
  })

  it('nicht-http(s)-URLs werden nicht verlinkt', () => {
    const html = mergeDeterministicSourcesHtml('<p>T</p>', [
      { ...rec('https://ok.com/', 'Gut'), finalUrl: 'javascript:alert(1)' }
    ])
    expect(html).not.toContain('<a href=')
    expect(html).toContain('<li>Gut —')
  })
})

describe('sanitizeSourceTitle', () => {
  it('reduziert auf eine Zeile und entfernt Markdown-/HTML-Steuerzeichen', () => {
    expect(sanitizeSourceTitle('Zeile1\nZeile2')).toBe('Zeile1 Zeile2')
    expect(sanitizeSourceTitle('a [b] <c> `d` \\e')).toBe('a b c d e')
    expect(sanitizeSourceTitle('  viel   Abstand \t hier  ')).toBe('viel Abstand hier')
  })

  it('leerer/kaputter Titel → leerer String', () => {
    expect(sanitizeSourceTitle('')).toBe('')
    expect(sanitizeSourceTitle('\n\n')).toBe('')
  })
})

describe('hostnameFromUrl', () => {
  it('liefert lowercase-Host ohne v6-Klammern', () => {
    expect(hostnameFromUrl('https://Example.COM/x')).toBe('example.com')
    expect(hostnameFromUrl('http://[::1]/')).toBe('::1')
    expect(hostnameFromUrl('kaputt')).toBeNull()
  })
})

describe('Host-Sperre (isDenyingHttpStatus, webSiteKey)', () => {
  it('erkennt genau 401, 403, 429 und 451 als abweisend', () => {
    expect([...DENYING_HTTP_STATUS].sort((a, b) => a - b)).toEqual([401, 403, 429, 451])
    for (const s of [401, 403, 429, 451]) expect(isDenyingHttpStatus(s)).toBe(true)
    for (const s of [undefined, 200, 301, 400, 404, 410, 500, 502, 503]) expect(isDenyingHttpStatus(s)).toBe(false)
  })

  it('normalisiert www., Großschreibung und abschließende Punkte, trennt aber Subdomains', () => {
    expect(webSiteKey('WWW.Idealo.DE.')).toBe('idealo.de')
    expect(webSiteKey('idealo.de')).toBe('idealo.de')
    expect(webSiteKey('shop.idealo.de')).toBe('shop.idealo.de')
    expect(webSiteKey('www.shop.idealo.de..')).toBe('shop.idealo.de')
  })
})

describe('Excel im Web-Lauf (chat-uebergabe-kontext.md, B2)', () => {
  const rec = (finalUrl: string, status: 'ok' | 'failed' = 'ok', extra: Partial<{ requestedUrl: string; redirectChain: string[]; title: string }> = {}) => ({
    requestedUrl: extra.requestedUrl ?? finalUrl, finalUrl, redirectChain: extra.redirectChain ?? [], title: extra.title ?? 'Titel', fetchedAt: '2026-10-25T08:00:00Z', status
  })

  it('Quellenblatt: nur erfolgreich abgerufene Seiten, ohne Dubletten, Titel entschärft', () => {
    const sheet = deterministicSourcesSheet([rec('https://a.de/x', 'ok', { title: '[Böse](https://evil)\nZeile' }), rec('https://a.de/x'), rec('https://b.de', 'failed')])
    expect(sheet[0]).toEqual(['Titel', 'URL', 'Abgerufen am'])
    expect(sheet).toHaveLength(2)
    expect(sheet[1][1]).toBe('https://a.de/x')
    expect(sheet[1][0]).not.toMatch(/[[\]\n]/)
    expect(sheet[1][2]).toBe('2026-10-25')
  })

  it('Quellenblatt ohne Abruf sagt das offen', () => {
    expect(deterministicSourcesSheet([rec('https://b.de', 'failed')])[1][0]).toMatch(/keine Seite erfolgreich abgerufen/)
  })

  it('findet Links auf nicht gelesene Seiten, akzeptiert abgerufene samt Weiterleitung', () => {
    const fetches = [rec('https://www.ctbuh.org/building/one-wtc', 'ok', { requestedUrl: 'https://ctbuh.org/one-wtc', redirectChain: ['https://ctbuh.org/one-wtc'] }), rec('https://failed.de/p', 'failed')]
    const cells = [['Gebäude', 'Quelle'], ['One WTC', 'https://www.ctbuh.org/building/one-wtc.'], ['X', 'siehe https://ctbuh.org/one-wtc'], ['Y', 'https://failed.de/p'], ['Z', 'https://erfunden.example/seite']]
    expect(unfetchedUrlsInCells(cells, fetches)).toEqual(['https://failed.de/p', 'https://erfunden.example/seite'])
  })
})
