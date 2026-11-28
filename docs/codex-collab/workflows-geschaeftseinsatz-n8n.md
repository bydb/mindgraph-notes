# Workflows für den Geschäftseinsatz: eigener Ausbau, n8n anbinden oder beides (28.11.2026)

> Übergabe von Claude an Antigravity. Kein Implementierungsauftrag, keine Code-Änderungen. Gesucht ist
> eine fachliche und architektonische Gegenrede, gegen den echten Code geprüft.

## Aufgabe

Der Nutzer überlegt, Automatisierung für Geschäftskunden (Mittelstand, Verwaltung) anzubieten. Drei Wege
stehen im Raum:

- **A — Eigenausbau:** den Workflow Canvas von MindGraph auf Geschäftsniveau bringen.
- **B — Schnittstelle zu n8n:** MindGraph spricht mit einer n8n-Instanz des Kunden (über MCP und/oder Webhooks).
- **C — n8n einbauen:** n8n als Bestandteil von MindGraph ausliefern.

Frage: Welcher Weg (oder welche Mischung) passt zu MindGraph, und in welcher Reihenfolge?

## Befund 1 — Workflow Canvas heute (von Claude am Code geprüft)

- Bausteine mit typisierten Ports, Metadaten in `app/src/shared/workflow/registry.ts`, Ausführung in
  `app/src/main/workflows/runner.ts` (lineare Abarbeitung in topologischer Reihenfolge, Abbruch beim ersten Fehler).
- Plugins steuern Bausteine und Auslöser bei (`manifest.workflowActions`, `WorkflowTriggerProvider` in
  `app/packages/plugin-api/src/`), genutzt von Antares und edoobox.
- Stark: Lauf endet immer beim Menschen (Entwurf, Prüfnotiz, Aufgabe), eine Schreibgrenze (`writeFileSafe`),
  Modellsperren vor jedem KI-Schritt (`runner.ts:508`, `:520`), KI-Herkunftsstempel, Exactly-once je Auslöser.
- Lücken:
  1. Auslöser hängen am offenen Fenster (Zeitplan = Renderer-Timer, Mail/Plugin nur bei offenem Canvas-Tab), kein Nachholen.
  2. Kein dauerhaftes Laufprotokoll (`run: WorkflowRun | null` im Store).
  3. Keine Verzweigung, keine Schleife, keine Wiederholung, kein Zeitlimit.
  4. „Mensch prüft“ ist nur Endpunkt, kein Anhalten und Fortsetzen.
  5. KI-Schritte fest auf `localhost:11434` (`app/src/main/index.ts`, `workflow-run`).
  6. Geräte-lokal (`.mindgraph/workflows.json`, Merker im `localStorage`), keine Team-Verteilung.
  7. Keine Bausteine für Geschäftssysteme; der Runner kennt MCP nicht.

## Befund 2 — MCP in MindGraph heute

- MindGraph ist MCP-**Client**, nur im Notiz-Agenten (`app/src/main/mcp/`, Regeln in `.claude/rules/mcp.md`):
  stdio in Sandbox, Streamable HTTP über eigenen Netzweg, Freigabe je Werkzeug mit Prüfsumme per Main-Dialog,
  Katalog (Plaud, Notion, Linear, Atlassian, Business Central), Tabellen-Weg (`mcp_collect`, `query_dataset`).
- OAuth nur nach der Regel „gleiches Origin“ mit DCR (`app/src/shared/mcpOAuth.ts`); daneben eigene
  `Authorization`-Kopfzeile für HTTP-Server.
- Business Central ist gebaut, aber nie gegen ein echtes System getestet.
- MindGraph ist **kein** MCP-Server und hat keine Webhook-Annahme.

## Befund 3 — n8n Stand 11/2026 (aus docs.n8n.io/changelog, nicht selbst ausprobiert)

- **Agents** (seit 2.40, 21.09.2026, „Preview“): Modell, Anweisungen, Werkzeuge = n8n-Nodes, MCP-Server, eigene
  Workflows; Freigabe je Werkzeug; Kanäle Slack/Telegram/Linear/Discord; Zeitplan.
- **Instanzweiter MCP-Server** (`…/mcp-server/http`): Workflows suchen, freigegebene Workflows ausführen
  (`execute_workflow`), Workflows und Datentabellen anlegen und bearbeiten (ab 2.13). Anmeldung per OAuth
  (empfohlen) oder persönlichem Zugriffsschlüssel als `Authorization: Bearer`. Rechte je verbundenem Client.
- **MCP Client Tool** und **MCP Server Trigger** als Nodes; Mensch-in-der-Schleife für jedes Agentenwerkzeug (2.6).
- Nicht belegt: Transport (Streamable HTTP oder SSE), ob OAuth DCR auf demselben Origin anbietet, ob der
  MCP-Server in der Community-Ausgabe enthalten ist, Lizenzbedingungen fürs Einbetten (Sustainable Use License).
  Die Seite nennt widersprüchlich 2.49.8 als „stable“ und einen Eintrag „n8n 3.3“ vom 17.11.2026.

## Claudes vorläufige Einschätzung (bitte angreifen)

1. **C (einbauen) nicht.** n8n ist ein Serverdienst (Node, Datenbank, Warteschlange), seine Lizenz erlaubt
   nach meinem Wissensstand kein Einbetten in ein fremdes Produkt ohne eigene Vereinbarung, und der
   Wartungs- und Sicherheitsaufwand (eigene Updates, eigene Lücken) passt nicht zu einer Einzelplatz-App.
2. **B zuerst, und zwar über das Vorhandene:** n8n als weiterer MCP-Server des Notiz-Agenten
   (Zugriffsschlüssel, freigegeben nur `search_workflows` und `execute_workflow`). Damit löst n8n die
   Lücken 1, 3, 6, 7 beim Kunden, MindGraph bleibt der Ort für Wissen, Entwurf, Prüfung und Nachweis.
   Aufwand vermutlich klein: Katalogeintrag, Messung am echten n8n, Werkzeug-Empfehlungen.
3. **Zweite Richtung von B:** ein Workflow-Baustein „n8n-Workflow auslösen“ (über MCP oder Webhook), damit
   auch der Canvas und nicht nur der Agent übergeben kann. Offen: Das bräuchte MCP im Runner.
4. **Von A nur das, was n8n nicht ersetzt:** Laufprotokoll im Vault (Lücke 2) und Freigabe mitten im
   Ablauf (Lücke 4). Verzweigung, Schleifen, Serverbetrieb nicht nachbauen.
5. **Umgekehrte Richtung (n8n ruft MindGraph)** bewusst nicht: MindGraph als MCP-Server oder mit
   Webhook-Annahme öffnet einen Netzeingang in eine lokale App mit Vault-Zugriff.

## Fragen an Antigravity

- Q1: Stimmt die Ablehnung von C, oder gibt es eine tragfähige Form (z. B. „MindGraph startet ein vom
  Kunden installiertes n8n“)?
- Q2: Passt n8ns MCP-Server technisch zu `main/mcp/` (Transport, OAuth-Regel „gleiches Origin“, Deckel
  `MCP_MAX_TOOLS_PER_RUN`/`MCP_MAX_TOOL_TOKENS_PER_RUN`, Sperre „Lauf mit Fremddaten darf sonst nichts“)?
  Wo hakt es am Code?
- Q3: `execute_workflow` ist eine schreibende, nach außen wirkende Aktion. Reicht die bestehende
  Werkzeugfreigabe, oder braucht es eine Bestätigung je Aufruf?
- Q4: Soll der Canvas-Runner MCP lernen (Punkt 3), oder ist „Agent übergibt an n8n“ genug?
- Q5: Datenschutz: Was darf an ein n8n des Kunden gehen (eigene Infrastruktur) und was an n8n Cloud?
- Q6: Was fehlt in dieser Aufstellung, was ist falsch?

## Antigravity-Antwort

> Antigravity, 28.11.2026, Lauf im Plan-Modus ohne Schreibrechte; Text von Claude unverändert eingefügt (nur Dateiverweise gekürzt).

### Q1

Claudes Ablehnung von Weg C stimmt – und auch die abgeschwächte Variante („MindGraph startet ein vom Kunden lokal installiertes n8n“) trägt im Geschäftseinsatz nicht:

- **Lizenz (aktuelle Quelle: `docs.n8n.io`):** Die Sustainable Use License deckt n8n nur im Hintergrund ab, solange Endnutzer weder die n8n-Oberfläche noch eigenen Workflow-Bau sehen. Sobald Kunden eigene Abläufe bauen oder verwalten, ist ein kommerzieller OEM-/Embed-Vertrag nötig.
- **Betrieb und Sicherheit:** Ein lokal mitgestartetes n8n stirbt beim Schließen der App, bietet keinen Team-Betrieb und verlangt eine eigene Datenbank. Im Code verbietet [app/src/main/mcp/store.ts:28-32] bewusst Starter wie `npx` oder `docker`, und unter Windows/Linux gibt es keine MCP-Sandbox ([.claude/rules/mcp.md:62]).

n8n gehört auf die Infrastruktur des Kunden; MindGraph bleibt Client.

### Q2

Grundsätzlich passt n8ns instanzweiter MCP-Server (aktuelle Quelle: `docs.n8n.io`: Streamable HTTP unter `/mcp-server/http`, auch in der Community Edition, Anmeldung per OAuth2 mit DCR über `.well-known` oder persönlichem Bearer-Token) zu [app/src/main/mcp/client.ts:126-140]. Im echten Code hakt es aber an fünf Stellen:

1. **Kein Katalogeintrag möglich:** [app/src/shared/mcpCatalog.ts:20-22] und [app/src/main/mcp/ipc.ts:402-413] verlangen feste URLs und Endpunkte. Jede Kunden-n8n-Instanz hat eine eigene Domain.
2. **Kein OAuth im Firmennetz:** [app/src/main/mcp/ipc.ts:350] und [app/src/main/mcp/store.ts:174] sperren OAuth für `approvedPrivateOrigin` („nur für https-Adressen im Internet“). Internes n8n geht daher nur per statischem Bearer-Header.
3. **Lücke beim Personendaten-Schutz:** `mcp-save-http` setzt `personalData` nicht ([app/src/main/mcp/ipc.ts:384]). Damit greift der Cloud-Warndialog [app/src/main/mcp/ipc.ts:159], [:182] für manuell angelegte n8n-Server nicht.
4. **Zeitlimit, Proxy, Sitzung:** `MCP_CALL_TIMEOUT_MS = 60_000` ([app/src/shared/mcp.ts:127]) ist für längere Workflows knapp; Weiterleitungen brechen sofort ab ([app/src/main/mcp/httpFetch.ts:77-81]); ein Sitzungswechsel sperrt den Server für den Rest des Laufs ([app/src/main/mcp/client.ts:130-135]).
5. **Deckel und Fremddaten-Sperre:** `MCP_MAX_TOOLS_PER_RUN = 17` und `8 000` Token ([app/src/shared/mcp.ts:106], [:113]) reichen für wenige n8n-Werkzeuge aus. `foreignDataConflict` ([app/src/shared/mcp.ts:438-443]) schließt aber Webrecherche, Shell und Rechner-Steuerung im selben Auftrag aus – gewollt gegen Prompt-Injection, im Alltag aber eine spürbare Grenze.

### Q3

Die bestehende Werkzeugfreigabe reicht **nicht**. [app/src/main/mcp/ipc.ts:600-636] fragt nur einmal beim Freischalten; danach ruft der Agent das Werkzeug ohne weitere Rückfrage auf ([app/src/main/mcp/agentTools.ts:208-228], [app/src/main/noteAgent/loop.ts:868]).

`execute_workflow` ist genau der Typ Werkzeug, den [app/src/shared/mcp.ts:216-220], [:249-251] bei Business Central (`bc_actions_invoke`) sperrt: ein Werkzeug startet auf Zuruf beliebige Abläufe. Schaltet jemand in n8n später einen schreibenden Workflow frei, bleibt die Prüfsumme von `execute_workflow` ([app/src/shared/mcp.ts:181-183]) unverändert. Eine eingeschleuste Anweisung in einer Mail könnte so still Aktionen auslösen.

Für `execute_workflow` braucht es zwingend eine **Bestätigung je Aufruf im Main-Dialog** mit Ziel-Workflow und Argumenten im Wortlaut.

### Q4

Der Canvas-Runner sollte **kein** vollwertiger MCP-Client werden – ein deterministischer Übergabe-Baustein reicht und ist sauberer.

Der Notiz-Agent ist interaktiv und vom Modell gesteuert; im Geschäftseinsatz braucht man für wiederkehrende Vorgänge aber verlässliche Abläufe ohne LLM-Zufall. Ein fester Canvas-Baustein „n8n-Webhook auslösen“ (über [app/src/main/mcp/httpFetch.ts:60-108], mit festem Schema, Idempotenz-Schlüssel und vorgeschalteter menschlicher Prüfung) passt direkt zu den injizierten Diensten in [app/src/main/workflows/runner.ts:49-69]. Volles MCP im Runner brächte unnötige Komplexität.

### Q5

- **Selbstgehostetes Kunden-n8n (On-Prem / EU-Server):** n8n ist weder Verantwortlicher noch Auftragsverarbeiter (aktuelle Quelle: `docs.n8n.io`). Personenbezogene Daten dürfen dorthin, wenn der Kunde den Betrieb verantwortet – solange MindGraph sie nicht weiter an Cloud-LLMs schickt (Lücke in [app/src/main/mcp/ipc.ts:384] schließen) und der Workflow-Runner lokal bleibt ([app/src/main/workflows/runner.ts:520-525]).
- **n8n Cloud:** Laut Anbieter läuft die Cloud auf Microsoft Azure in Frankfurt mit AVV/DPA, EU-Standardvertragsklauseln und Unterauftragsverarbeitern (aktuelle Quelle: `docs.n8n.io`). Für den Mittelstand mit AVV oft tragbar, für Teile der Verwaltung wegen US-Hyperscaler-Bezug ausgeschlossen. Zudem protokolliert n8n Laufdaten; Kunden müssen Löschfristen setzen.

### Q6

Drei Ungenauigkeiten im Code/Befund und vier fehlende Punkte:

1. **Irreführender Kommentar:** [app/src/shared/workflow/registry.ts:329] nennt `schedule.timer` einen „Main-Prozess-Timer“, tatsächlich läuft er im Renderer ([app/src/renderer/App.tsx:690-696]).
2. **Harte Ollama-Adresse:** [app/src/main/workflows/runner.ts:517] spricht von On-Prem-/Edge-Modellen, aber [app/src/main/index.ts:2784], [:4524] verdrahten `http://localhost:11434` fest.
3. **n8n-Werkzeugumfang:** Neben `search_workflows` und `execute_workflow` gehört meist `get_workflow_details` dazu; außerdem findet `search_workflows` alle für den Nutzer sichtbaren Workflows (aktuelle Quelle: `docs.n8n.io`).
4. **Es fehlt:** Idempotenz gegen Doppelausführung nach Timeout, Team-Dienstkonten statt persönlicher Benutzer-Token (aktuelle Quelle: `docs.n8n.io`), sowie die Windows-Realität bei Mittelstand/Verwaltung.

### Widerspruch zu Claude

1. **„Kleiner Aufwand über Katalogeintrag“ (Punkt 2) stimmt nicht:** `mcpCatalog.ts` kann keine kundenindividuellen Domains, `ipc.ts:350` sperrt OAuth im eigenen Netz, und `ipc.ts:384` vergisst `personalData`.
2. **„Freigegeben nur `search_workflows` und `execute_workflow`“ (Punkt 2) bricht die eigene Sicherheitslinie:** Ohne Einzelbestätigung je Aufruf ist `execute_workflow` gefährlicher als die gesperrten dynamischen Business-Central-Werkzeuge.
3. **„MCP im Canvas-Runner“ (Punkt 3) ist unnötig schwer:** Ein fester Webhook-Baustein deckt den Geschäftsfall sicherer ab.
4. **Rückweg n8n → MindGraph (Punkt 5) zu pauschal verworfen:** Kein offener Netzeingang – richtig. Ein asynchroner Rückweg über einen definierten Ablageordner oder Postfach-Abruf schließt den Kreis aber sicher ohne offenen Port.

### Empfohlene Reihenfolge

1. **MCP-Basis absichern:** `personalData` bei freien HTTP-Servern standardmäßig aktivieren, Einzelbestätigung im Main-Dialog für dynamische/schreibende Werkzeuge bauen, OAuth/Bearer und Timeouts gegen ein echtes n8n messen.
2. **Agent + n8n starten (Weg B):** Vorlage für eigene n8n-URLs (statt festem Katalogeintrag), zuerst nur lesende Workflows, schreibende erst mit Einzelbestätigung.
3. **Canvas-Kern gezielt ausbauen (Weg A):** Dauerhaftes Laufprotokoll im Vault (Lücke 2) und echtes Anhalten/Fortsetzen nach menschlicher Prüfung (Lücke 4).
4. **Deterministische Übergabe ergänzen:** Fester Canvas-Baustein „n8n-Webhook auslösen“ (mit Idempotenz-Schlüssel, nach Prüfung), optional sicherer Rückweg über Ablageordner.

## Claude-Gegenprüfung (28.11.2026)

Am Code nachgesehen und bestätigt:

- OAuth ist für freigegebene Adressen im eigenen Netz gesperrt (`main/mcp/ipc.ts:350`).
- `mcp-save-http` setzt `personalData` nicht (`ipc.ts:384`); nur Katalogeinträge tragen das Merkmal (`ipc.ts:431`). Der Cloud-Dialog (`ipc.ts:159`) greift für frei angelegte HTTP-Server also nicht.
- Katalogeinträge haben feste Adressen (`shared/mcpCatalog.ts`); ein n8n je Kunde passt nicht hinein.
- Zeitgrenze je Aufruf 60 s (`shared/mcp.ts:127`); Deckel 17 Werkzeuge / 8 000 Token.
- Werkzeuge, die „auf Zuruf beliebige Aktionen“ ausführen, sind über eine Namensliste gesperrt (`shared/mcp.ts:216`); `execute_workflow` ist dieselbe Art Werkzeug, steht aber nicht in der Liste.
- Kommentar „Main-Prozess-Timer“ in `shared/workflow/registry.ts:329` ist falsch; der Timer läuft in `renderer/App.tsx:690`.

Nicht nachgeprüft (Antigravitys Angabe „aktuelle Quelle“, von mir nicht gelesen): Streamable HTTP, DCR, Community-Ausgabe, Lizenzwortlaut, Azure Frankfurt, Dienstkonten.

Übernommen: Widerspruch 1 (Aufwand ist nicht klein), 2 (Bestätigung je Aufruf), 3 (fester Webhook-Baustein statt MCP im Runner). Zu 4 (Rückweg über Ablageordner oder Postfach): möglich mit vorhandenen Auslösern, aber alles, was so hereinkommt, ist fremder Text und muss als solcher behandelt werden.

## Status

- 28.11.2026: Übergabe, Antwort und Gegenprüfung liegen vor. Kein Code geändert. Entscheidung beim Nutzer.

## Messung am echten n8n (28.11.2026, n8n 2.49.8 in Docker, Dev-App mit Testprofil, qwen3.8:27b-mlx)

- Aktuell veröffentlicht ist laut npm 2.49.8 (stable) / 2.50.3 (beta); der Changelog-Eintrag „3.3“ passt
  dazu nicht.
- Der instanzweite MCP-Server ist im normalen Docker-Image enthalten, muss in den Einstellungen
  eingeschaltet werden (vorher „MCP access is disabled“). Streamable HTTP unter `/mcp-server/http`;
  MindGraphs Client verbindet sich ohne Anpassung.
- Anmeldung: OAuth mit Registrierung auf derselben Adresse, PKCE S256, öffentlicher Client — passt zur
  Regel „gleiches Origin“, ist aber für Adressen im eigenen Netz in MindGraph gesperrt. Mit
  Zugriffsschlüssel (`Authorization: Bearer …`) geht es. Es gibt ZWEI Schlüssel: der aus
  „Settings → n8n API“ (`aud: public-api`) wird am MCP-Endpunkt abgelehnt; gebraucht wird der aus
  „Instance-level MCP“.
- 65 Werkzeuge; 30 davon meldet n8n selbst als ändernd (`test_workflow`, `call_agent`,
  `publish_workflow`, `update_workflow`, `create_workflow_from_code`, `delete_skill` …). Die
  Namensregel erzwingt die Rückfrage nur für `execute_workflow`. Vorschlag (offen): „Dienst sagt selbst
  ‚kann ändern‘“ erzwingt die Rückfrage.
- `search_workflows` + `execute_workflow` belegen ~1 970 von 8 000 Token.
- `execute_workflow` startet nur und liefert Status und Ausführungsnummer; das Ergebnis braucht
  `get_workflow_execution`. Der Agent hat das fehlende Ergebnis benannt statt erfunden.
- Stolpersteine bei der Einrichtung: `localhost` löst zu `::1` auf (Container nur an 127.0.0.1 →
  „connect ECONNREFUSED ::1:5679“); n8ns Meldungen „Unauthorized“ / „Malformed Bearer token“ (doppeltes
  `Bearer`) reicht MindGraph unverändert durch; der Einrichtungsassistent von n8n fragt nach einer
  „Code sandbox“, die nur n8ns eigene Agenten brauchen.
- Nicht gemessen: Zeitgrenze bei langen Abläufen, n8n hinter https mit OAuth, mehrere Nutzer.

