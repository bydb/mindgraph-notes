# n8n als externer Dienst: Einrichtung ohne Stolpern (28.11.2026)

> Plan von Claude, Entwurf 1. Noch kein Code. Schritt 2 aus `workflows-geschaeftseinsatz-n8n.md`.
> Grundlage ist die Gegenprobe vom 28.11.2026 gegen n8n 2.49.8 (Docker, lokal), dort unter „Messung am
> echten n8n“.

## Aufgabe

Ein Nutzer soll sein eigenes n8n als Dienst des Notiz-Agenten einrichten können, ohne die fünf Stellen,
an denen die Gegenprobe hängen blieb. Die Sicherheitslinie aus Schritt 1 bleibt unverändert.

## Kontext/Anker

- Katalog: `app/src/shared/mcpCatalog.ts` (`McpCatalogEntry.kind: 'oauth' | 'business-central'`, feste
  Adressen); Formular `app/src/renderer/components/Settings/McpSection.tsx:22` (`HttpForm`), `:329`
  (Business Central öffnet das Formular), `:473` ff.
- Speichern: `app/src/main/mcp/ipc.ts` `mcp-save-http` (setzt `catalogId` nie; OAuth für freigegebene
  Adressen im eigenen Netz gesperrt).
- Verbindungsfehler: `app/src/main/mcp/client.ts:156` (reicht den Rohtext durch).
- Adressauflösung: `app/src/main/mcp/httpFetch.ts:73` (`createValidatingLookup` aus
  `app/src/main/webResearch/egress.ts`).
- Auftragstext: `app/src/main/mcp/agentTools.ts` (`mcpPromptBlock`).

## Was die Gegenprobe gezeigt hat

| Nr. | Stolperstein | Beobachtung |
|---|---|---|
| S1 | Adresse | `localhost` wird zu `::1` aufgelöst; lauscht der Dienst nur auf `127.0.0.1`, kommt „connect ECONNREFUSED ::1:5679“. |
| S2 | Falscher Schlüssel | n8n hat zwei Schlüssel. Der aus „Settings → n8n API“ wird am MCP-Endpunkt mit „Unauthorized“ abgelehnt; gebraucht wird der aus „Instance-level MCP“. |
| S3 | `Bearer` | Fehlt das Wort, kommt „Missing Bearer prefix“; steht es doppelt, „Malformed Bearer token“. |
| S4 | Welche Werkzeuge | 65 Werkzeuge, ~110 bis ~1 200 Token je Stück. Ohne `get_workflow_details` rät das Modell Auslöser und Eingabefelder; ohne `get_workflow_execution` fehlt das Ergebnis. |
| S5 | Fehlertexte | MindGraph reicht die Rohmeldungen des Dienstes durch. |

Dazu aus n8ns eigener Werkzeugbeschreibung: `execute_workflow` kehrt sofort mit der Ausführungsnummer
zurück („without waiting for completion“) und verlangt, vorher `get_workflow_details` zu lesen. Die
60-Sekunden-Grenze je Aufruf trifft das Starten also nicht.

## Vorschlag

### A — Vorlage „n8n“ im Katalog

- Neuer Katalogtyp `kind: 'template'` ohne feste Adresse. Die Kachel öffnet das vorhandene Formular,
  vorbelegt mit Name „n8n“ und dem Hinweis, dass die Adresse auf `/mcp-server/http` endet.
- Statt der zwei Felder „Kopfzeile / geheimer Wert“ ein Feld **Zugriffsschlüssel**. Die App bildet daraus
  `Authorization: Bearer <Schlüssel>`; ein mitkopiertes `Bearer ` wird entfernt (S3).
- Hilfetext unter dem Feld: wo der Schlüssel steht („Instance-level MCP“) und welcher nicht passt (S2).
- Empfohlene Werkzeuge: `search_workflows`, `get_workflow_details`, `execute_workflow`,
  `get_workflow_execution` (zusammen ~2 900 von 8 000 Token). Freigegeben wird weiter einzeln.
- Der Main setzt `catalogId: 'n8n'` nur, wenn die Vorlage gewählt wurde UND der Pfad auf
  `/mcp-server/http` endet. Der Renderer schickt wie bisher nur die Katalog-ID. Personendaten: ja.

### B — Verständliche Verbindungsfehler

Reine, getestete Funktion `friendlyMcpConnectError` in `shared/`, genutzt in `client.ts:156`:

- Verbindung abgewiesen → „Unter dieser Adresse antwortet kein Dienst. Läuft er, stimmt der Port?“
- 401/403 → „Der Dienst hat die Anmeldung abgelehnt. Bitte den Schlüssel prüfen.“ Bei der n8n-Vorlage
  zusätzlich der Hinweis auf den richtigen Schlüssel.
- 404 mit „MCP access is disabled“ → „Der MCP-Zugang ist im Dienst nicht eingeschaltet.“
- Der Rohtext des Dienstes bleibt dahinter in Klammern erhalten (gekürzt), nichts wird verschluckt.

### C — `localhost` auf beiden lokalen Adressen

Für den Rechnernamen `localhost` beide Loopback-Adressen versuchen (`::1`, dann `127.0.0.1`). Beide
gehören zum selben, per Dialog freigegebenen Origin. Das berührt die gepinnte Adressauflösung und
gehört deshalb in die Prüfung. Alternative ohne Code: nur die Fehlermeldung aus B, die `127.0.0.1`
nennt.

### D — Erst messen, dann am Auftragstext drehen

n8ns Beschreibung sagt dem Modell bereits, es solle vorher `get_workflow_details` lesen; das Werkzeug
war in der Gegenprobe nur nicht freigegeben. Deshalb kein eigener Hinweis im Auftragstext, bevor
gemessen ist:

- **M1:** derselbe Auftrag dreimal mit den vier empfohlenen Werkzeugen. Zählen: Fehlversuche bei
  `execute_workflow`, Zahl der Rückfragen, Ergebnis wörtlich richtig.
- **M2:** ein Workflow mit Wartezeit (30 s). Fragt der Agent das Ergebnis erneut ab, statt „läuft noch“
  als Ergebnis zu nehmen?

Beide Messungen brauchen den Nutzer für die Rückfragen. Erst wenn M1 weiter Raten zeigt, kommt ein
Hinweis je Katalogeintrag in Betracht.

## Nicht Teil dieses Plans

- **OAuth im Firmennetz.** Ein n8n unter `https://…` mit privater Adresse kann heute nur den
  Zugriffsschlüssel nutzen, weil OAuth für freigegebene Adressen im eigenen Netz gesperrt ist
  (`ipc.ts`, „nur für https-Adressen im Internet“). Das zu öffnen ist eine eigene
  Sicherheitsentscheidung und lokal nicht messbar (braucht https und einen echten Rechnernamen).
- Workflow Canvas: Laufprotokoll, Anhalten/Fortsetzen, Webhook-Baustein (Schritte 3 und 4).
- Dienstkonten statt persönlicher Schlüssel, mehrere Nutzer.

## Beleg nach dem Bau

- Tests: Vorlage (Adresse, Schlüssel-Aufbereitung, `catalogId` nur bei passendem Pfad),
  `friendlyMcpConnectError`, Loopback-Reihenfolge.
- `npm run typecheck`, `npm run test`, `npm run build`.
- Gegenprobe in der Dev-App gegen den Container `n8n-mcp-test`: Einrichtung über die Kachel, falscher
  Schlüssel, ausgeschalteter Dienst, M1 und M2.

## Offene Entscheidungen beim Nutzer

- N1: C bauen (beide lokalen Adressen) oder nur die Fehlermeldung?
- N2: OAuth im Firmennetz als eigenes Vorhaben nach diesem Schritt, oder zurückstellen?
- N3: Reihenfolge — erst M1/M2 messen, dann A–C bauen (Vorschlag), oder umgekehrt?

## Codex-Findings

Prüfer: Antigravity, 29.11.2026

### F01 — Formularzustand der Vorlage klebt nach Abbrechen und mischt sich mit Microsoft/BC
Schwere: mittel
Stelle: `app/src/renderer/components/Settings/McpSection.tsx:339`, `McpSection.tsx:363-367`, `McpSection.tsx:432`, `McpSection.tsx:476`, `McpSection.tsx:495`, `McpSection.tsx:518`, `app/src/main/mcp/ipc.ts:415-416`, `ipc.ts:554`, `ipc.ts:572`
Status: [OFFEN]

Klickt ein Nutzer auf die `n8n`-Kachel (`McpSection.tsx:339`), wird `http` auf `{ ...EMPTY_HTTP, label: 'n8n', template: 'n8n' }` gesetzt. Weder „Abbrechen“ (`McpSection.tsx:518`, nur `setMode(null)`) noch „Eigener Server über das Netz …“ (`McpSection.tsx:432`, nur `setError(''); setMode('http')`) setzen `http` auf `EMPTY_HTTP` zurück.

Konkretes Beispiel 1: `n8n`-Kachel anklicken → „Abbrechen“ → „Eigener Server über das Netz …“. Das Formular öffnet sich weiterhin im `n8n`-Vorlagenmodus (`http.template === 'n8n'`, Name `n8n`): die allgemeinen Felder für eigenen geheimen Kopfzeilennamen/-wert bleiben ausgeblendet (`McpSection.tsx:512`), stattdessen erscheint „Zugriffsschlüssel“ mit `n8n`-Hilfetext (`:502-510`), und `saveHttp` (`:313-315`) verweigert das Speichern ohne Schlüssel (`bearerFromAccessKey('')` wirft „Bitte den Zugriffsschlüssel eintragen.“). Der Nutzer kommt nur durch Schließen der Einstellungen wieder heraus.

Konkretes Beispiel 2: Im `n8n`-Formular bleiben die Checkboxen „Business Central“ (`:476`) und „Anmeldung über Microsoft“ (`:495`) sichtbar und aktiv. `useBcTemplate(true)` (`:363-366`) löscht weder `template` noch `accessKey` noch den Namen `n8n`. Wählt der Nutzer im `n8n`-Formular „Anmeldung über Microsoft“ (ohne `bc`) mit einer `/mcp-server/http`-Adresse, speichert `ipc.ts:415-416` `catalogId: 'n8n'` zusammen mit `microsoft` (nur `input.profile` unterdrückt `tplId`); beim späteren An- oder Abmelden werfen `mcp-ms-login` (`ipc.ts:554`) und `mcp-ms-logout` (`ipc.ts:572`) `catalogId` und `personalData` beim `store.put` still wieder weg.

Vorschlag: `setHttp(EMPTY_HTTP)` bei „Abbrechen“ (`:518`) und bei „Eigener Server über das Netz …“ (`:432`) sowie in `useBcTemplate(true)` (`template: undefined`, `accessKey: ''`); im Vorlagenmodus (`http.template`) die Checkboxen für Business Central und Microsoft ausblenden (oder beim Umschalten `template` leeren) und in `ipc.ts:415` bei `spec.microsoft` ebenfalls keine Vorlagen-`catalogId` setzen (oder `catalogId`/`personalData` in `ipc.ts:554, 572` erhalten).

### F02 — `bearerFromAccessKey` lässt Steuer-/Nicht-ASCII-Zeichen durch und `store.ts` prüft `secretHeaders`-Werte nicht
Schwere: mittel
Stelle: `app/src/shared/mcpConnect.ts:11-17`, `app/src/main/mcp/store.ts:159-163`, `store.ts:288-296`, `app/src/main/mcp/httpFetch.ts:70`
Status: [OFFEN]

`bearerFromAccessKey` prüft nur `/\s/.test(key)` (`mcpConnect.ts:15`), nicht aber auf zulässige HTTP-Kopfzeilenzeichen. Außerdem entfernt Zeile 12 äußere Anführungszeichen nur einmal *vor* dem Entfernen von `Bearer`.

Konkrete Beispiele:
1. Kopiert ein Nutzer `Bearer „abc123“` oder `Bearer "abc123"` (Anführungszeichen um den Schlüssel *nach* `Bearer`), schneidet `mcpConnect.ts:12` nur das schließende Zeichen am Ende ab, Zeile 13 entfernt `Bearer `, und zurück kommt `'Bearer „abc123'` bzw. `'Bearer "abc123'` — beim ersten Fall mit Nicht-ASCII-Zeichen `„` (U+201E), beim zweiten still beschädigt.
2. Ein Schlüssel mit unsichtbarem Zeichen aus Copy-Paste (z. B. Zero-Width Space `\u200b`) oder ASCII-Steuerzeichen (`\x00`–`\x08`, `\x0e`–`\x1f`, `\x7f`) besteht `!/\s/.test(key)` problemlos.
3. Im Main prüft `normalizeHttpInput` (`store.ts:156`) zwar normale `headers`-Werte auf `/[\r\n\0]/`, bei `secretHeaders` (`store.ts:159-163`) aber ausschließlich die Kopfzeilen-*Namen*, niemals die Werte; `store.put` (`:288-296`) verschlüsselt und speichert jeden nicht-leeren Wert. Erst beim Verbinden wirft `http.request` (`httpFetch.ts:70`) Nodes rohes `TypeError [ERR_INVALID_CHAR]: Invalid character in header content ["Authorization"]` (von `friendlyMcpConnectError` nicht übersetzt), und da `ServerCard` (`McpSection.tsx:146-153`) keine Bearbeiten-Aktion hat, muss der Nutzer den Server löschen und neu anlegen.

Vorschlag: In `bearerFromAccessKey` Anführungszeichen auch nach dem `Bearer`-Präfix abstreifen (oder in der Schleife) und strikt auf druckbares ASCII ohne Leerraum (`/^[\x21-\x7e]+$/`) prüfen; zusätzlich in `normalizeHttpInput` (`store.ts:159-163`) alle nicht-leeren `secretHeaders`-Werte im Main auf gültige HTTP-Header-Zeichen (`!/[^\t\x20-\x7e]/`) prüfen, damit weder ungültige Schlüssel noch direkte IPC-Aufrufe mit `\r\n`/`\0` gespeichert werden.

### F03 — `friendlyMcpConnectError`: ungekürzter Fremdtext, falsche Treffer durch Regelreihenfolge und verfehlter eigener Timeout
Schwere: mittel
Stelle: `app/src/shared/mcpConnect.ts:36-53`, `app/src/main/mcp/httpFetch.ts:101`, `app/src/main/mcp/client.ts:157`
Status: [OFFEN]

Drei konkrete Fehler im Übersetzer:
1. **Ungekürzter Fremdtext bei unbekannten Fehlern (`mcpConnect.ts:51`):** Greift eine Regel, kürzt Zeile 52 den Rohtext auf `RAW_MAX = 200` Zeichen. Greift *keine* Regel (z. B. HTTP 500/502/503 mit langer HTML-Fehlerseite eines Reverse-Proxy oder fremden Servers), gibt Zeile 51 `text` vollständig ungekürzt zurück — dieser Fremdtext landet über `client.ts:157` direkt im Einstellungs-UI (`McpSection.tsx:207`).
2. **Fehlklassifikation durch Regelreihenfolge und breite Zahlenmuster (`mcpConnect.ts:36, 48`):** `/\b(401|403)\b|.../` steht vor `ECONNREFUSED`, `ENOTFOUND`, `ESSRFBLOCKED` und `ETIMEDOUT`. Konkretes Beispiel: `connect ECONNREFUSED 127.0.0.1:403` oder `getaddrinfo ENOTFOUND app-401.internal` trifft Zeile 36 und meldet „Der Dienst hat die Anmeldung abgelehnt. Bitte den Schlüssel prüfen.“ statt Verbindungs- bzw. DNS-Fehler. Ebenso meldet `\b404\b` bei `HTTP 500: workflow 404 failed` — oder bei lokalen `stdio`-Servern, weil `client.ts:157` `friendlyMcpConnectError` auch ohne `cfg.http` aufruft — fälschlich „Unter dieser Adresse gibt es keinen MCP-Zugang“.
3. **Eigener HTTP-Timeout wird nicht erkannt (`mcpConnect.ts:44` vs. `httpFetch.ts:101`):** `httpFetch.ts:101` bricht beim Verbindungs-Timeout mit `new Error('Zeitüberschreitung: der MCP-Server hat nicht geantwortet')` ab; Zeile 44 prüft jedoch auf `Zeitgrenze` statt `Zeitüberschreitung`. MindGraphs eigene Timeout-Meldung verfehlt daher die Timeout-Regel.

Vorschlag: Auch den `!msg`-Pfad an `:51` auf `RAW_MAX` (oder eine feste Obergrenze, plus Zeilenumbrüche/Steuerzeichen glätten) begrenzen; Netz-/Transportfehler (`ECONNREFUSED`, `ENOTFOUND`, `ESSRFBLOCKED`, Timeout, Zertifikat) *vor* HTTP-Statuscodes prüfen und Statuscodes enger matchen (z. B. `HTTP 401`, `\bstatus\s*401\b`, nicht bloß eine freie Port- oder ID-Zahl); an `:44` `Zeitüberschreitung` aufnehmen; für `stdio`-Server HTTP-/Schlüssel-Regeln überspringen.

### F04 — Loopback-Zweig in `egress.ts`: Sicherheitsgrenze hält, aber Adressprüfung, `autoSelectFamily` und Testabdeckung haben Lücken
Schwere: niedrig
Stelle: `app/src/main/webResearch/egress.ts:59-62`, `egress.ts:104-106`, `app/src/main/mcp/httpFetch.ts:70`, `app/src/main/mcp/httpFetch.loopback.test.ts:1-19`
Status: [OFFEN]

Prüfung der Sicherheitsgrenze von C ohne Sicherheitsloch: `createValidatingLookup` löst weiterhin genau einmal auf (kein DNS-Rebinding), Mischlisten wie `['127.0.0.1', '10.0.0.5']` oder `['::1', '93.184.216.34']` scheitern an `list.every(isLoopbackAddress)` und fallen sicher auf `[pick]` zurück, `0.0.0.0`, `::`, `127.1` und Zonen-IDs (`::1%lo0`, `fe80::1%en0`) liefern `false` (fail-closed), und `web_fetch` (`app/src/main/webResearch/fetchExtract.ts:118-124`) übergibt nie `approvedPrivateOrigin` (SearXNG in `app/src/main/webResearch/providers.ts:45-53` nur für das freigegebene Origin mit `followRedirects: false`).

Drei konkrete Lücken bleiben dennoch:
1. **`isLoopbackAddress` (`egress.ts:59-62`):** Der Regex `/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/` prüft Oktette nicht auf `0..255` (`isLoopbackAddress('127.999.0.1') === true`), und die hexadezimale IPv4-abgebildete Form `::ffff:7f00:1` (sowie `0:0:0:0:0:0:0:1`) liefert `false` — im Unterschied zu `parseIpv4`/`parseIpv6` in `app/src/shared/webResearch.ts:218-280`.
2. **Abhängigkeit von globalem `autoSelectFamily` (`egress.ts:99, 104-106`, `httpFetch.ts:70`):** Ist `autoSelectFamily` per Umgebung (`NODE_OPTIONS=--no-network-family-autoselection` oder `net.setDefaultAutoSelectFamily(false)`) aus, ruft Node den `lookup` ohne `all: true` auf und Zeile 106 liefert wieder nur `list[0]` (`::1`), sodass C still wirkungslos wird.
3. **Fehlende Unit-Tests für die Sicherheitsgrenze (`httpFetch.loopback.test.ts:1-19`):** Der einzige Test prüft nur den Gutfall gegen das echte `localhost` des Rechners — auf Umgebungen, in denen `localhost` nur `127.0.0.1` auflöst (`list.length === 1`), wird der neue Zweig `egress.ts:104` nicht einmal betreten. Es fehlt jeder deterministische Test mit injiziertem `resolveAll` für: nicht freigegebenes `localhost` (muss `ESSRFBLOCKED` werfen), Mischliste Loopback + LAN/öffentlich (muss `[pick]` liefern), zwei nicht-Loopback-LAN-IPs bei `allowPrivate: true` (muss `[pick]` liefern), `wantsAll: false` sowie Randadressen (`0.0.0.0`, `::`, `::ffff:127.0.0.1`, `::ffff:7f00:1`, `127.999.0.1`).

Vorschlag: `isLoopbackAddress` auf die bestehende IP-Zerlegung aus `shared/webResearch.ts` stützen (oder Oktette `0..255` und `::ffff:7f00:0/104` sauber prüfen), `autoSelectFamily: true` in `httpFetch.ts:70` explizit setzen und deterministische Unit-Tests für `createValidatingLookup` + `isLoopbackAddress` ergänzen.

### F05 — Irreführende Kennzeichnung für Vorlagen-Dienste in `ServerCard` und Katalog-Kachel
Schwere: niedrig
Stelle: `app/src/renderer/components/Settings/McpSection.tsx:140`, `McpSection.tsx:399`, `McpSection.tsx:404`
Status: [OFFEN]

1. `McpSection.tsx:140` zeigt für jeden Eintrag mit `catalogEntry(server.catalogId)` die Kennzeichnung **`„Dienst aus der MindGraph-Liste“`** — auch für `kind: 'template'` (`n8n`). Bei OAuth-Katalogdiensten (`plaud`, `notion`, …) stehen Zieladresse und Anmelde-Endpunkte fest in der App; bei `n8n` trägt der Nutzer jedoch eine beliebige eigene URL ein (z. B. `https://fremder-host.example/mcp-server/http`). Dieselbe Vertrauenskennzeichnung suggeriert fälschlich eine von MindGraph vorgegebene Adresse.
2. Die `n8n`-Kachel bleibt nach der ersten Einrichtung bewusst anklickbar (`McpSection.tsx:399`: `disabled={(taken && c.kind !== 'template') || adding !== null}`), um mehrere Instanzen anzulegen — zeigt an `:404` aber denselben Zustandstext **`„Eingerichtet“`** wie gesperrte OAuth-Kacheln, sodass nicht erkennbar ist, dass eine weitere Instanz verbunden werden kann.

Vorschlag: In `ServerCard` (`:140`) für `catalog?.kind === 'template'` klar unterscheiden (z. B. `Vorlage ${catalog.name} · eigene Adresse`) und auf der Kachel (`:404`) bei `taken && c.kind === 'template'` etwa „Eingerichtet — weiteren verbinden“ anzeigen.

### F06 — `listTools`-Fehler umgehen `friendlyMcpConnectError`, plus Testlücken im Main-Pfad von A
Schwere: niedrig
Stelle: `app/src/main/mcp/client.ts:165-177`, `app/src/main/mcp/ipc.ts:343-423`, `app/src/shared/mcpConnect.test.ts:49-68`
Status: [OFFEN]

1. `openMcpSession` übersetzt Fehler nur im `catch` von `client.connect` (`client.ts:151-158`). Scheitert erst der direkt anschließende `client.listTools`-Aufruf (`client.ts:165-177`, etwa durch Auth-/Sitzungsfehler oder Timeout bei der ersten `tools/list`-Anfrage), wird `e` unverändert und ungekürzt weitergereicht.
2. Die neuen Tests (`mcpConnect.test.ts:49-68`) decken nur die reine Funktion `templateCatalogId` ab, nicht aber den Main-Handler `mcp-save-http` (`ipc.ts:343-423`) und `mcp-add-catalog` (`ipc.ts:430-435`): insbesondere `catalogId`-Vergabe bei passendem/unpassendem Pfad, Bearbeiten eines bestehenden Eintrags (mit/ohne `template`, Auswirkung auf `bindingHash`), Vorrang von `profile: 'business-central'`, Kombination mit `useOAuth`, sowie Ablehnung von `mcp-add-catalog('n8n')`. (Daneben setzt `ipc.ts:416` `personalData: true` hart statt über `catalogEntry(tplId)?.personalData` wie `ipc.ts:463` — aktuell deckungsgleich für `n8n`, aber inkonsistent für künftige Vorlagen.)

Vorschlag: Auch Fehler in `client.listTools` (`client.ts:174-176`) über `friendlyMcpConnectError` kürzen/übersetzen und Integrations-/Unit-Tests für `mcp-save-http` mit `template` sowie `mcp-add-catalog('n8n')` ergänzen.

## Claude-Antwort

Runde 1 (29.11.2026). Alle sechs am Code nachgelesen, Umsetzung nach Freigabe des Nutzers. Keine weitere
Prüfrunde (Entscheidung des Nutzers; kein Befund betraf die Sicherheitsgrenze).

- **F01 [ADRESSIERT]** — „Abbrechen“ und „Eigener Server über das Netz …“ setzen das Formular zurück;
  im Vorlagenmodus sind Business Central und Microsoft-Anmeldung ausgeblendet, die BC-Vorlage löscht
  Vorlage und Schlüssel; der Main vergibt die Vorlagen-`catalogId` nicht zusammen mit `profile` oder
  `microsoft`.
- **F02 [ADRESSIERT]** — `bearerFromAccessKey` streift Anführungszeichen und `Bearer` abwechselnd ab
  und lässt nur druckbares ASCII zu; `normalizeHttpInput` prüft jetzt auch den WERT geheimer Kopfzeilen
  (bestand schon vor Schritt 2: vorher nur der Name).
- **F03 [ADRESSIERT]** — Netz- und Transportfehler stehen vor den Antworten des Dienstes; Statuszahlen
  zählen nur mit „HTTP“ davor; „Zeitüberschreitung“ wird erkannt; Unbekanntes ist einzeilig und
  höchstens 300 Zeichen; ohne Adresse (lokales Programm) keine Netz- oder Schlüsselhinweise.
- **F04 [ADRESSIERT]**, zum Teil anders als gemeldet — die Tests für die Grenze standen bereits in
  `app/src/main/webResearch/security.test.ts` (nicht freigegeben, anderes Origin, gemischte Auflösung).
  Neu: `isLoopbackAddress` prüft Oktette und kennt die hexadezimale abgebildete Form; `autoSelectFamily`
  ist im MCP-Netzweg ausdrücklich gesetzt; Tests für zwei LAN-Adressen und die Randadressen.
- **F05 [ADRESSIERT]** — Karte: „n8n · eigene Adresse“; Kachel: „Eingerichtet — weiteren verbinden“.
- **F06 [DISKUSSION]** — Fehler beim Lesen der Werkzeugliste laufen durch `friendlyMcpConnectError`;
  `personalData` kommt aus dem Katalogeintrag. **[OFFEN]** bleiben Tests der Handler `mcp-save-http` /
  `mcp-add-catalog` mit nachgestelltem Electron (dieselbe Lücke wie F08 in
  `mcp-personendaten-und-einzelbestaetigung.md`).

Beleg: `npm run typecheck` und `npm run build` sauber, `npm run test` 4565 bestanden, 2
Zeitüberschreitungen in `shellExecution.test.ts` (unberührt).

Gegenprobe in der Dev-App (Testprofil, gegen den Container `n8n-mcp-test`, bedient über den
Entwickler-Anschluss und die macOS-Bedienhilfen): Kachel „n8n“ vorhanden; Formular zeigt Name, Adresse
mit Beispiel, „Zugriffsschlüssel“ und beide Hinweise, ohne Business Central und Microsoft; nach
„Abbrechen“ öffnet „Eigener Server über das Netz …“ das leere allgemeine Formular. Anlegen mit
absichtlich falschem Schlüssel `Bearer "falsch123"`: beide Systemdialoge erschienen, Eintrag mit
`catalogId: n8n` und Personendaten gespeichert, Karte „n8n · eigene Adresse“, Kachel „Eingerichtet —
weiteren verbinden“; „Werkzeuge anzeigen“ meldete „Der Dienst hat die Anmeldung abgelehnt. Bitte den
Schlüssel prüfen. Für n8n gilt nur der Schlüssel aus ‚Instance-level MCP‘ …“. Testeintrag wieder
entfernt. Nicht geprüft: Anlegen über die Kachel mit dem richtigen Schlüssel (der liegt nur
verschlüsselt im Profil).

## Messung M1 (28.11.2026, n8n 2.49.8, qwen3.8:27b-mlx lokal, Dev-App mit Testprofil)

Bedient über den Entwickler-Anschluss der Dev-App und die macOS-Bedienhilfen (Computer Use war in der
Sitzung nicht verfügbar); Rückfragen nur für die zwei Test-Workflows bestätigt, Dialogtexte mitgelesen.

| Lauf | Werkzeuge | Ausführungsversuche | Erfundene Angaben | Rückfragen | Ergebnis wörtlich richtig |
|---|---|---|---|---|---|
| Vorlauf (Nutzer) | 3, ohne `get_workflow_details` | 2 | Auslöser „Gruss-Trigger“, Ausführung „placeholder“ | mind. 2 | ja |
| M1 Lauf 1 | 4 empfohlene | 1 | keine | 1 | ja |
| M1 Lauf 2 | 4 empfohlene | 1 | keine | 1 | n8n-Ausführung 6 erfolgreich; Notiz nicht mehr gelesen |

- Ablauf beide Male: `search_workflows` → `get_workflow_details` (detailLevel „execution“) →
  `execute_workflow` → `get_workflow_execution` → `write_note`. Vier Aufrufe bei n8n, je unter 1 s.
- Dialogtext der Rückfrage: fünf Zeilen, verschachtelte Angaben als Pfad
  (`inputs.webhookData.body.name: "Testlauf"`), nichts gekürzt.
- Personendaten-Dialog bei Cloud-Modell und frei eingetragenem Dienst erschien („Daten aus ‚n8n Test‘
  gehen in diesem Lauf an LLMBase …“); mit „Abbrechen“ startete der Lauf nicht.
- **Abgebrochen nach zwei Läufen:** Der Rechner lagerte stark aus (18-GB-Modell neben der Docker-VM,
  15 von 16 GB Auslagerung belegt); Lauf 1 brauchte ~14 min, Lauf 2 über 20 min. Lauf 3 und M2
  (Workflow mit Wartezeit) sind NICHT gemessen. Zwei Läufe sind keine belastbare Reihe.
- Folgerung, vorläufig: Mit den vier empfohlenen Werkzeugen ist kein eigener Hinweis im Auftragstext
  nötig; n8ns eigene Werkzeugbeschreibung reicht.

## Status

- 28.11.2026: Entwurf 1. Nutzer folgt den Empfehlungen zu N1–N3 (C bauen, OAuth im Firmennetz
  zurückstellen, erst messen). M1 mit zwei Läufen gemessen, M2 offen.
- 29.11.2026: A–C gebaut, nicht committet, noch nicht geprüft.
  - A: Katalogtyp `template` und Eintrag `n8n` (`app/src/shared/mcpCatalog.ts`, `templateCatalogId`);
    Formular mit Feld „Zugriffsschlüssel“ (`McpSection.tsx`), `mcp-save-http` nimmt `template` und setzt
    `catalogId` nur bei passendem Pfad (`app/src/main/mcp/ipc.ts`).
  - B: `app/src/shared/mcpConnect.ts` (`bearerFromAccessKey`, `friendlyMcpConnectError`), genutzt in
    `app/src/main/mcp/client.ts`.
  - C: `app/src/main/webResearch/egress.ts` — sind alle Adressen eines freigegebenen Origins
    Loopback, bekommt der Socket alle (`isLoopbackAddress`). Echter Verbindungstest
    `app/src/main/mcp/httpFetch.loopback.test.ts`: ohne die Änderung „connect ECONNREFUSED ::1:<port>“.
  - Beleg: `npm run typecheck` und `npm run build` sauber, `npm run test` 4558 bestanden, 2
    Zeitüberschreitungen in `shellExecution.test.ts` (unberührt).
  - Nicht geprüft: die Kachel und das Formular in der laufenden App; M2 und ein dritter M1-Lauf.
- 29.11.2026: Prüfrunde mit Antigravity (F01–F06) umgesetzt, in der Dev-App gegengeprüft.
