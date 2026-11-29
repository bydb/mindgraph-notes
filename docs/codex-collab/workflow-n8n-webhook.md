# Workflow Canvas: Baustein „n8n-Webhook auslösen“ (29.11.2026)

> Plan von Claude, Entwurf 1. Noch kein Code. Schritt 4 aus `workflows-geschaeftseinsatz-n8n.md`.

## Aufgabe

Ein Ablauf im Workflow Canvas soll nach der menschlichen Freigabe einen n8n-Ablauf beim Kunden starten
können — fest verdrahtet, ohne dass ein Modell entscheidet, was gesendet wird. Typischer Fall:
„Mail → Entwurf → **Freigabe** → an n8n übergeben (Ticket anlegen, ERP-Vorgang, Versand)“.

## Kontext/Anker

- Netzweg mit Pinning, ohne Weiterleitungen, private Ziele nur mit Freigabe:
  `app/src/main/mcp/httpFetch.ts` (`assertMcpUrlAllowed`, `createMcpFetch`), Auflöser
  `app/src/main/webResearch/egress.ts`.
- Geheimnisse verschlüsselt im Profil, Freigabe per Main-Dialog, Bindung an genau ein Origin:
  `app/src/main/mcp/store.ts` und `ipc.ts` (Muster, nicht unbedingt wiederverwendet).
- Runner und Dienste: `app/src/main/workflows/runner.ts`, `ipc.ts` (`buildServices`).
- Freigabe-Baustein und Ablaufprüfung: `human.approve`, `app/src/shared/workflow/validation.ts`.
- Laufprotokoll: `app/src/shared/workflow/runRecord.ts`.

## Warum Webhook und nicht MCP im Runner

Die Prüfung in Schritt 1 (Antigravity) empfahl für den Canvas einen festen Baustein statt eines
MCP-Clients: Der Canvas soll vorhersehbar sein. Ein n8n-Webhook ist genau das — eine Adresse, ein
JSON-Körper, eine Antwort. Mit `Respond: When Last Node Finishes` liefert n8n das Ergebnis direkt
zurück; ein eigener Rückweg ist für kurze Abläufe nicht nötig.

## Vorschlag

### A — Ziele werden im Hauptprozess verwaltet, nicht im Ablauf

- Neuer Bereich in Einstellungen → Externe Werkzeuge: „Webhook-Ziele“. Ein Ziel hat Name, Adresse und
  optional eine geheime Kopfzeile (z. B. `Authorization`, bei n8n „Header Auth“).
- Gespeichert unter userData, Geheimnis verschlüsselt (`safeStorage`), gebunden an genau das Origin
  der Adresse. Anlegen und Ändern nur über einen nativen Dialog des Main; Adressen im eigenen Netz
  brauchen die bekannte Zusatzfreigabe.
- Der Baustein speichert im Ablauf nur die **Kennung** des Ziels. `workflows.json` wird synchronisiert
  — Adresse und Schlüssel sollen dort nicht stehen.

### B — Baustein `n8n.webhook`

- Eingänge: `text` (Pflicht) und optional `email` (nur Kennung und Absender, siehe C). Ausgang: `text`
  (Antwort des Dienstes).
- Einstellung: Ziel (Auswahl aus A).
- Senden: `POST` mit JSON `{ "text": …, "lauf": <laufId>, "ablauf": <Name>, "idempotenz": <laufId:Baustein> }`
  und Kopfzeile `Idempotency-Key`. Zeitgrenze 60 s, Antwort höchstens 1 MB.
- Ergebnis: Statuscode 2xx → Antworttext (JSON wird als Text weitergegeben) auf `text`.
  Sonst Schritt fehlgeschlagen mit verständlicher Meldung (`friendlyMcpConnectError`).
- Bei Zeitüberschreitung: „Ausgang unbekannt — nicht ungeprüft wiederholen“. Keine automatische
  Wiederholung.

### C — Was hinausgeht

Nur der Text am Eingang, die Lauf-Kennung und der Ablaufname. Am Eingang `email` nur Kennung und
Absenderadresse, nie der Mailtext — wer den Inhalt senden will, muss ihn bewusst über `text`
verdrahten (und damit durch die Freigabe). Der Inspector zeigt beim Baustein, was gesendet wird.

### D — Freigabe ist Pflicht

Die Ablaufprüfung meldet einen **Fehler**, wenn ein `n8n.webhook` nicht hinter einem `human.approve`
liegt (der Text am Eingang muss aus der Freigabe stammen). Damit geht nie etwas hinaus, das kein Mensch
gesehen hat. Der Runner prüft das beim Ausführen zusätzlich (ein umgangener Renderer könnte die Prüfung
übergehen).

### E — Protokoll

Ziel-Kennung und Origin (nicht die volle Adresse), Statuscode, Dauer, HMAC von gesendetem Text und
Antwort; kein Inhalt, kein Schlüssel.

## Nicht Teil dieses Plans

- Rückweg von n8n in den Vault über einen Ablageordner (vorgeschlagen in Schritt 1). Mit der direkten
  Antwort des Webhooks ist er für kurze Abläufe nicht nötig; für lange Abläufe eigenes Vorhaben.
- Andere Ziele als n8n: Der Baustein ist technisch ein allgemeiner Webhook, wird aber als
  „n8n-Webhook“ angeboten und an n8n gemessen.
- OAuth für Webhooks.

## Beleg nach dem Bau

- Tests: Ablaufprüfung (ohne Freigabe = Fehler), Körper und Kopfzeilen, Fehler- und Zeitgrenzen,
  Protokoll ohne Inhalt, Ablage der Ziele (Bindung, Geheimnis).
- `npm run typecheck`, `npm run test`, `npm run build`.
- Live-Test gegen den Container `n8n-mcp-test` mit einem Webhook-Testablauf, im Test-Vault.

## Offene Entscheidungen beim Nutzer

- **N1 — Ziele im Hauptprozess** (Vorschlag: ja, wie bei den externen Werkzeugen) oder einfacher die
  Adresse direkt im Baustein (dann stünde sie in `workflows.json` und ginge mit in den Sync)?
- **N2 — Freigabe als Pflicht** vor dem Webhook (Vorschlag: ja, Fehler in der Ablaufprüfung) oder nur
  als Warnung?
- **N3 — Rückweg über einen Ablageordner** jetzt mitbauen oder zurückstellen (Vorschlag: zurückstellen)?

## Stand (gebaut 29.11.2026, nicht committet) — Anker für die Prüfung

Nutzer folgt den Empfehlungen zu N1–N3. Abweichung vom Entwurf: Die Ziele werden im Inspector des
Bausteins angelegt und entfernt, nicht in den Einstellungen (Regeln unverändert: Main, Systemdialog,
verschlüsselt).

- Regeln, rein: `app/src/shared/webhookTargets.ts` (`normalizeWebhookInput`, `webhookBody`, Kennungen).
- Ablage: `app/src/main/workflows/webhookTargets.ts` (userData, `webhook-targets.json` + je Ziel
  `webhook-secrets/<id>.enc` über safeStorage; Ändern = entfernen und neu anlegen).
- Handler und Versand: `app/src/main/workflows/ipc.ts` (`webhook-targets-list`, `webhook-target-add`
  mit Dialogen, `webhook-target-remove`; `callWebhook` in `buildServices` über `createMcpFetch` /
  `assertMcpUrlAllowed`, 60 s, 1 MB, `Idempotency-Key`).
- Baustein `n8n.webhook` (`registry.ts`, Modul `webhook`), Executor und Freigabe-Pflicht im Runner
  (`runner.ts`: nur wenn eine VORGÄNGER-Freigabe in diesem Lauf mit „approved/edited“ entschieden ist),
  Fehler in der Ablaufprüfung (`validation.ts` Abschnitt 6), Protokoll `steps[].external`
  (`runRecord.ts`).
- Oberfläche: `app/src/renderer/components/WorkflowCanvas/WebhookTargetField.tsx`, eingebunden in
  `WorkflowInspector.tsx`.
- Tests: `app/src/main/workflows/webhook.test.ts`.

Fragen an den Prüfer: Kann etwas hinausgehen, das kein Mensch freigegeben hat (andere Eingänge des
Webhooks, Verzweigungen, Freigabe in einem anderen Zweig, Simulation, Renderer schickt eigenen Ablauf)?
Kann ein Geheimnis an eine andere Adresse gehen oder in Ablauf, Protokoll, Log oder Renderer landen?
Netzweg: Weiterleitungen, private Ziele, Antwortgröße, Zeitgrenze, Doppelversand bei Wiederholung.
Ehrlichkeit der Meldungen bei Zeitüberschreitung.

## Codex-Findings

Prüfer: Antigravity, 29.11.2026

### F01 — Freigabe-Pflicht lässt sich umgehen: `n8n.webhook` prüft nur Vorgänger im Graphen, nicht die Herkunft von `text`
Schwere: hoch
Stelle: `app/src/shared/workflow/validation.ts:196-209`, `app/src/main/workflows/runner.ts:151-158`, `app/src/main/workflows/runner.ts:161-171`, `app/src/main/workflows/runner.ts:665-669`
Status: [OFFEN]

Plan D verspricht: „der Text am Eingang muss aus der Freigabe stammen. Damit geht nie etwas hinaus, das kein Mensch gesehen hat.“ Sowohl die Ablaufprüfung (`validation.ts:200-206`) als auch der Runner (`runner.ts:665-669`) prüfen über `ancestorsOf` jedoch nur, ob irgendein `human.approve` transitiver Vorgänger des `n8n.webhook`-Knotens ist — nicht, ob `inputs.text` unverändert aus dieser Freigabe stammt.

Konkrete Umgehungen:
1. **Regulär im Canvas baubar (besteht `validateWorkflow` und `runWorkflow`):** `Auslöser → human.approve → ollama.transformText` (oder `ollama.summarize`, `ollama.extractTasks`, `notes.search` oder ein erster `n8n.webhook`) `→ n8n.webhook`. Der Nutzer gibt einen harmlosen Text frei, der Folgeschritt erzeugt neuen, ungesehenen Text (KI-Ausgabe, Vault-Suchtreffer oder Antwort des ersten Webhooks), und `n8n.webhook` sendet diesen ungesehen nach außen.
2. **Umgangener Renderer / manipulierte `workflows.json`:** `runWorkflow` ruft `validateWorkflow` nicht auf, `ancestorsOf` (`runner.ts:151-158`) prüft keine Port-Kennungen, und `gatherInputs` (`runner.ts:161-171`) überschreibt `inputs[edge.toPortId]` mit der letzten Kante. Ein Ablauf mit `human.approve (text) → n8n.webhook (text oder beliebiger Portname)` und einer zweiten Kante `email.analyze (text = roher Mailinhalt) → n8n.webhook (text)` legt dem Nutzer einen harmlosen Text vor, sendet nach dem Fortsetzen aber den rohen, nie vorgelegten Mailtext an n8n.

Vorschlag: In `validation.ts` (Abschnitt 6) und `runner.ts:665-669` verlangen, dass genau eine Kante am Port `text` des `n8n.webhook` endet (`edge.toNodeId === wh.id && edge.toPortId === 'text'`), deren `fromNodeId` direkt ein `human.approve`-Baustein ist (`fromPortId` ist `text` oder `draft`), und im Runner prüfen, dass genau dieser `fromNodeId` in `approvals` mit `approved`/`edited` entschieden wurde. Wird Text nach einer Freigabe noch bearbeitet, braucht es vor dem Webhook eine weitere Freigabe.

### F02 — `res.text()` liegt außerhalb von `try/catch`: Zeitüberschreitung im Antwortkörper und > 1 MB liefern keine ehrliche Meldung
Schwere: hoch
Stelle: `app/src/main/workflows/ipc.ts:407-425`, `app/src/main/mcp/httpFetch.ts:86-106`
Status: [OFFEN]

`createMcpFetch` löst das Promise bereits auf, sobald die Antwort-Kopfzeilen eintreffen (`httpFetch.ts:99`), und schaltet den Socket-Timeout dort ab (`httpFetch.ts:106`). Das Lesen des Antwortkörpers steht in `ipc.ts:421` (`const text = await res.text()`) jedoch **außerhalb** des `try/catch`-Blocks (`ipc.ts:407-420`).

Konkrete Folgen:
1. **Zeitüberschreitung beim Antwortkörper:** Antwortet n8n oder ein Reverse-Proxy sofort mit `HTTP 200` (z. B. chunked) und hängt dann im Körper, feuert `AbortSignal.timeout(60_000)` erst während `res.text()`. Der Fehler umgeht `catch`; statt „Ob der Ablauf beim Dienst gestartet wurde, ist unbekannt — nicht ungeprüft wiederholen“ erscheint der rohe Node-Fehler (`The operation was aborted due to timeout`).
2. **Antwort größer als 1 MB:** `httpFetch.ts:88` bricht den Strom mit `res.destroy(new Error('Antwort größer als 1 MB — abgebrochen.'))` ab. Auch dieser Abbruch fällt aus dem `try/catch` — ohne Zielnamen und ohne den Hinweis, dass der Dienst bereits mit z. B. `HTTP 200` geantwortet (den Ablauf also ausgeführt) hat.
3. **Verbindungsabbruch im Körper:** `ECONNRESET` / `Premature close` beim Lesen bleibt ungefangen und unübersetzt.
4. **Ungenaue Timeout-Erkennung (`ipc.ts:416`):** `/abort|timeout|Zeitüberschreitung/i.test(raw)` deutet auch sofortige Fehler mit „abort“ (z. B. `Connection aborted`) fälschlich als 60-s-Zeitüberschreitung.

Vorschlag: `const text = await res.text()` in den `try/catch`-Block hineinziehen, das Timeout über das eigene `AbortSignal` (`signal.aborted`) bzw. `e.name === 'TimeoutError'` erkennen und unterscheiden, ob bereits Antwort-Kopfzeilen eingegangen sind (dann explizit mit Statuscode melden, dass der Dienst erreicht wurde — nicht ungeprüft wiederholen).

### F03 — Fehlerantwort des Webhooks verrät geheimen Webhook-Pfad in Renderer und synchronisiertem Protokoll — und meldet „MCP-Zugang“
Schwere: hoch
Stelle: `app/src/main/workflows/ipc.ts:419-424`, `app/src/shared/mcpConnect.ts:76-80`, `app/src/main/mcp/httpFetch.ts:82`, `app/src/shared/workflow/runRecord.ts:156-169`
Status: [OFFEN]

1. **Pfad-/Inhaltsleck über den Antwortkörper:** Bei HTTP-Status ≠ 2xx übergibt `ipc.ts:423` den rohen Antwortkörper (`HTTP ${res.status}: ${text}`) an `friendlyMcpConnectError`, das bis zu 200 Zeichen daraus anhängt (`mcpConnect.ts:80`). Die echte n8n-404-Antwort bei inaktivem Ablauf lautet `{"code":404,"message":"The requested webhook \"POST <webhook-uuid>\" is not registered."}` (oder bei einem Proxy `Cannot POST /webhook/<webhook-uuid>`). Dieser Text landet in `WorkflowRun.error` (Renderer) und im synchronisierten Laufprotokoll (`.mindgraph/workflow-runs/*.json`). `sanitizeRecordError` (`runRecord.ts:163`) schützt davor nicht: Ohne Schrägstriche bleibt die UUID unverändert, mit Schrägstrich lässt `base(m)` gerade das letzte Pfadsegment stehen — also den geheimen Webhook-Token. Ebenso können 400/500-Antworten Teile des gesendeten Arbeitstexts zurückspiegeln, die dann im Protokoll stehen (gegen Plan E: „nicht die volle Adresse … kein Inhalt“).
2. **Falsche MCP-Wortlaute und fehlender Hinweis bei HTTP 504:** Bei Webhook-HTTP-404 meldet `mcpConnect.ts:77` „Unter dieser Adresse gibt es keinen MCP-Zugang“, bei 3xx-Weiterleitung `httpFetch.ts:82` „Weiterleitungen sind bei MCP-Servern nicht erlaubt“. Bei `HTTP 504 Gateway Timeout` liefert `mcpConnect.ts:64` nur „Ist er erreichbar?“, ohne die Warnung „Ausgang unbekannt — nicht ungeprüft wiederholen“.

Vorschlag: Für `callWebhook` eine eigene Fehlerzuordnung ohne MCP-Wortlaut nutzen (inkl. „Ausgang unbekannt“ bei 504/Timeout) und den rohen Antwortkörper bei HTTP-Fehlern nicht in die Fehlermeldung / das Laufprotokoll übernehmen (nur Statuscode und verständliche Ursache).

### F04 — Keine Absenderprüfung (`isTrustedSender`) an den Webhook-Ziel-Handlern und offener Dialog-Fallback
Schwere: mittel
Stelle: `app/src/main/workflows/ipc.ts:721-783`, `app/src/main/index.ts:2619`
Status: [OFFEN]

Während `registerMcpIpc` (`app/src/main/mcp/ipc.ts:239`) und die übrigen sensiblen Main-Handler in `app/src/main/index.ts` jeden Aufruf mit `isTrustedSender(event)` auf den eigenen Top-Frame beschränken, prüfen `webhook-targets-list` (`ipc.ts:727`), `webhook-target-add` (`ipc.ts:731`) und `webhook-target-remove` (`ipc.ts:768`) den Absender gar nicht (und haben anders als `workflow-run` auch kein `assertApprovedVault`). Zudem fällt `confirmDialog` (`ipc.ts:721-725`) bei fehlendem oder zerstörtem Absenderfenster auf `BrowserWindow.getFocusedWindow()` oder einen elternlosen Dialog zurück, statt wie `mcpCallConfirmer` (`app/src/main/mcp/ipc.ts:206-208`) fail-closed `false` zu liefern.

Vorschlag: `isTrustedSender` an `registerWorkflowIpc` übergeben und in den Webhook-Ziel-Handlern prüfen; in `confirmDialog` bei `!win || win.isDestroyed() || event.sender.isDestroyed()` sofort `false` zurückgeben.

### F05 — Oberfläche verspricht verschlüsselte Ablage der Adresse, gespeichert wird sie aber im Klartext
Schwere: mittel
Stelle: `app/src/renderer/utils/translations.ts:329`, `app/src/renderer/utils/translations.ts:3890`, `app/src/main/workflows/webhookTargets.ts:17`, `app/src/main/workflows/webhookTargets.ts:34-36`, `app/src/main/workflows/webhookTargets.ts:67-72`, `app/src/main/workflows/ipc.ts:404`
Status: [OFFEN]

Im Inspector steht unter dem Ziel-Feld: „Adresse und Schlüssel liegen verschlüsselt auf diesem Gerät, nicht im Ablauf.“ (`translations.ts:329`, engl. `:3890`). In `webhookTargets.ts:35, 72` wird jedoch nur der Wert von `secretHeaderName` per `safeStorage` in `webhook-secrets/<id>.enc` verschlüsselt; die vollständige `url` steht im Klartext in `userData/webhook-targets.json` (zwar `0o600`, aber unverschlüsselt). Gerade bei n8n ist der Webhook-Pfad ohne zusätzliche Kopfzeile oft selbst das Geheimnis (Capability-UUID).

Kleinere Robustheitslücken in derselben Ablage: `writeAll` (`webhookTargets.ts:34-36`) löscht die `.tmp`-Datei bei Fehler nicht; `add` (`:67-72`) schreibt `.enc` direkt (ohne tmp+rename) vor `writeAll`, sodass bei Schreibfehler eine verwaiste `.enc`-Datei bleibt; fehlt eine `.enc`-Datei beim Versand, wirft `webhookStore().secret(targetId)` (`ipc.ts:404`, vor `try/catch`) rohes `ENOENT` samt lokalem `userData`-Pfad in `WorkflowRun.error`.

Vorschlag: Entweder auch `url` über `safeStorage` verschlüsselt ablegen (im Klartext-Index nur `id`, `name`, `origin`) oder den UI-Hinweis ehrlich korrigieren („Adresse liegt lokal auf diesem Gerät, nicht im Ablauf; geheime Kopfzeilen zusätzlich verschlüsselt“). Schreibpfad mit Aufräumen im Fehlerfall absichern und fehlende `.enc`-Dateien verständlich melden.

### F06 — Laufprotokoll verliert `steps[].external` bei Fehlschlag/Timeout und nach einer zweiten Freigabe; Verlauf zeigt es nicht an
Schwere: mittel
Stelle: `app/src/main/workflows/runner.ts:269`, `app/src/main/workflows/runner.ts:680-683`, `app/src/main/workflows/ipc.ts:467-471`, `app/src/main/workflows/ipc.ts:491`, `app/src/main/workflows/ipc.ts:504-506`, `app/src/main/workflows/pendingRuns.ts:47`, `app/src/renderer/components/WorkflowCanvas/WorkflowRunHistory.tsx:57-71`
Status: [OFFEN]

1. **Kein `external` bei Fehler oder Zeitüberschreitung:** Schlägt `callWebhook` fehl (HTTP 4xx/5xx oder 60-s-Timeout, bei dem unklar ist, ob n8n gestartet hat), ruft `runner.ts:682` `opts.observe` ohne `external` auf. Im strukturierten Protokoll fehlt dann, welches Ziel und Origin angesprochen wurden und welcher Statuscode kam.
2. **Verlust über eine zweite Freigabe hinweg:** In `Freigabe 1 → n8n.webhook → Freigabe 2` sichert `persistPause` (`ipc.ts:491`, `stepModelsOf` `:467-471`) im Zwischenstand (`pendingRuns.ts:47`) nur `{ model, modelTried }`, nicht `external`. Nach Freigabe 2 (oder Ablehnung/Verfall) baut `recordRun` (`ipc.ts:635, 662`) das Protokoll aus `priorObservations(pending.stepModels)` neu — `steps[].external` des bereits gelaufenen Webhooks wird damit überschrieben und geht verloren.
3. **Nicht in der Verlaufsansicht:** `WorkflowRunHistory.tsx:57-71` zeigt `step.model` und `step.modelTried`, rendert `step.external` (`target`, `origin`, `status`) aber nirgends.
4. **Abweichung von Plan E:** Plan E nennt „Ziel-Kennung und Origin“, `runner.ts:269` speichert nur den Anzeigenamen (`target: res.targetName`), nicht die stabile `targetId`.

Vorschlag: `external` auch im Fehlerfall (mit Statuscode oder `0` bei Netz-/Timeout-Fehler) beobachten, im `PendingRun` über weitere Freigaben hinweg erhalten, in `WorkflowRunHistory.tsx` anzeigen und zusätzlich die stabile `targetId` protokollieren.

### F07 — Testlücken: echter HTTP-Netzweg (`callWebhook`), IPC-Handler und Umgehungs-Graphen sind ungetestet
Schwere: mittel
Stelle: `app/src/main/workflows/webhook.test.ts:1-170`, `app/src/main/workflows/ipc.ts:399-426`, `app/src/main/workflows/runner.ts:264`, `app/src/main/workflows/runner.ts:527`
Status: [OFFEN]

`webhook.test.ts` testet `runWorkflow` ausschließlich gegen ein gemocktes `callWebhook` (`:22, :87`). Der reale Versandweg (`ipc.ts:399-426`) hat keinen einzigen Test — deshalb fielen F02 (`res.text()` außerhalb `try/catch` bei Körper-Timeout und > 1 MB) und F03 (MCP-Wortlaut und 404-Pfad-Leck) nicht auf. Ebenso fehlen Tests für: 3xx-Weiterleitung über `callWebhook`, privates Ziel ohne/mit `approvedPrivateOrigin`, `Idempotency-Key` und geheimer Header auf der Leitung, Umgehungs-Graphen (`human.approve → ollama.transformText → n8n.webhook`, Doppelkante auf `text`), sowie den `email`-Port am echten `n8n.webhook`-Executor in `runWorkflow`.

Kleiner Nebenfund im Runner (`runner.ts:264` vs. `:527`): Wird `runWorkflow` ohne `opts.runId` aufgerufen, erzeugt `baseRun` zwar eine eigene ID (`genId('run')`), der Executor nutzt aber `opts.runId ?? 'ohne-lauf'`, sodass alle solchen Läufe denselben `Idempotency-Key` (`ohne-lauf:<nodeId>`) bekommen.

Vorschlag: `callWebhook` (z. B. als exportierte Hilfsfunktion mit injiziertem Store/Fetch) gegen einen lokalen HTTP-Testserver prüfen (200, 302, 404 ohne Pfad-Leck/MCP-Text, > 1 MB, Kopf- und Körper-Timeout, privates Ziel gesperrt/erlaubt, Header auf der Leitung), Regressionstests für F01 und F06 ergänzen und in `runner.ts:264` `baseRun.id` verwenden.

### F08 — Inspector wickelt `<WebhookTargetField>` in `<label>` und „Abbrechen“ leert geheimes Eingabefeld nicht
Schwere: niedrig
Stelle: `app/src/renderer/components/WorkflowCanvas/WorkflowInspector.tsx:104-109`, `app/src/renderer/components/WorkflowCanvas/WebhookTargetField.tsx:46-68`
Status: [OFFEN]

1. `WorkflowInspector.tsx:105` umschließt jedes Konfigurationsfeld mit `<label className="wf-field">`. Bei `n8n.webhook.target` liegen dadurch `<select>`, mehrere `<button>`-Elemente und vier `<input>`-Felder innerhalb eines einzigen `<label>` — ungültiges HTML5; ein Klick auf Beschreibungstext, Leerraum oder einen deaktivierten Button im Formular aktiviert das erste Element (`<select>`) und zieht den Fokus aus dem Formular.
2. In `WebhookTargetField.tsx:64` setzt „Abbrechen“ nur `setAdding(false)` und `setError(null)`, nicht aber `form` zurück — ein bereits eingetipptes Geheimnis (`form.secretValue`) bleibt im Komponenten-State und steht beim nächsten Öffnen von „Neues Ziel …“ erneut im Feld.

Vorschlag: In `WorkflowInspector.tsx:105` für `isWebhookTarget` ein `<div className="wf-field">` statt `<label>` verwenden; beim Abbrechen in `WebhookTargetField.tsx:64` auch `form` leeren.

### Nachprüfung 29.11.2026

Prüfer: Antigravity, 29.11.2026

- **F01 — adressiert:** `webhookApprovalSource` (`app/src/shared/workflow/validation.ts:212-224`) und `app/src/main/workflows/runner.ts:659-664` verlangen genau eine Verbindung direkt aus `human.approve` (`text`/`draft`) an `text` sowie die erteilte Freigabe genau dieses Knotens im Lauf; Zwischenschritte und Doppelkanten werden abgewiesen (`webhook.test.ts:149-181`).
- **F02 — adressiert:** `sendWebhook` (`app/src/main/workflows/webhookSend.ts:12-49`) zieht Senden und `res.text()` in ein gemeinsames `try/catch` mit eigenem `AbortController` und unterscheidet Kopf- vs. Körper-Zeitüberschreitung sowie > 1 MB (`webhook.test.ts:290-304`).
- **F03 — adressiert:** `webhookErrorText` (`app/src/shared/webhookTargets.ts:90-116`) gibt nur Statuscode und Ursache ohne Antwortkörper und ohne MCP-Wortlaut aus und warnt bei 408/502/503/504/5xx vor ungeprüfter Wiederholung (`webhook.test.ts:270-289`).
- **F04 — adressiert:** `isTrustedSender` wird über `app/src/main/index.ts:2620` durchgereicht und vor allen drei Ziel-Handlern geprüft (`app/src/main/workflows/ipc.ts:727, 732, 770`); `confirmDialog` (`ipc.ts:717-723`) lehnt ohne eigenes Fenster ab.
- **F05 — adressiert:** Adresse und geheimer Kopfzeilen-Wert liegen gemeinsam verschlüsselt in `webhook-secrets/<id>.enc` (`app/src/main/workflows/webhookTargets.ts:88-98`), Schreiben erfolgt atomar mit Aufräumen, und `resolve` (`:64-78`) meldet fehlende/unlesbare Dateien ohne lokalen Pfad (`webhook.test.ts:199-229`).
- **F06 — adressiert:** `WebhookCallRecord` trägt `targetId`, Fehlschläge hängen `external` an (`ipc.ts:403-418`, `runner.ts:678-679`), `stepModelsOf`/`PendingRun` erhalten `external` über weitere Freigaben und `housekeeping` (`ipc.ts:460-466, 486, 692, 706`, `pendingRuns.ts:48`), und `WorkflowRunHistory.tsx:66` zeigt es an.
- **F07 — adressiert:** Lokaler HTTP-Testserver in `app/src/main/workflows/webhook.test.ts:232-311` prüft 200 samt Kopfzeilen, 302, 404, 500, 504, Größenlimit, Kopf-/Körper-Timeout und privates Ziel; `runner.ts:519` setzt `opts.runId` immer.
- **F08 — adressiert:** `WorkflowInspector.tsx:104-106` rendert `<div>` statt `<label>`, `WebhookTargetField.tsx:64` leert `form` bei „Abbrechen“.

### F09 — Ziel-Kennung wird nach Entfernen und Neuanlegen unter demselben Namen wiederverwendet
Schwere: mittel
Stelle: `app/src/main/workflows/webhookTargets.ts:5`, `app/src/main/workflows/webhookTargets.ts:84-87`, `app/src/main/workflows/ipc.ts:610`, `app/src/main/workflows/ipc.ts:777`
Status: [OFFEN]

Der Löschdialog verspricht: „Abläufe, die dieses Ziel nutzen, können danach nichts mehr senden, bis ein anderes Ziel gewählt ist“ (`ipc.ts:777`), und `webhookTargets.ts:5` fordert: „Ändern heißt: entfernen und neu anlegen — so kann nichts an eine andere Adresse gehen.“ Weil `add()` (`webhookTargets.ts:84-86`) die Kennung jedoch deterministisch aus dem Namen bildet und erst bei aktuell vorhandenen Einträgen hochzählt, vergibt es nach dem Löschen exakt dieselbe Kennung erneut.

Konkretes Beispiel: Ein Nutzer löscht das Ziel „n8n Tickets“ (`wh-n8n-tickets`, Adresse A) und legt unter demselben Namen ein neues Ziel mit Adresse B an — es bekommt wieder `wh-n8n-tickets`. Alle bestehenden Abläufe in `workflows.json`, die auf das gelöschte Ziel zeigten, senden damit stillschweigend an Adresse B, ohne dass dort ein neues Ziel gewählt wurde. Auch ein bis zu 14 Tage wartender Lauf an `human.approve` passiert die `definitionHash`-Prüfung (`ipc.ts:610`, weil `config.target` unverändert `'wh-n8n-tickets'` ist) und sendet nach dem Fortsetzen an Adresse B.

Vorschlag: In `webhookTargets.ts:85-87` jeder neuen Ziel-Kennung ein kurzes Zufalls-Suffix anhängen (z. B. `${target.idBase}-${randomBytes(4).toString('hex')}`; höchstens 52 Zeichen, passt in `isValidWebhookTargetId`), sodass eine gelöschte Kennung nie wiederverwendet wird.

### F10 — Doppelter 60-s-Timer (`connectTimeoutMs` vs. `AbortController`) und fehlende `ETIMEDOUT`/`Zeitüberschreitung`-Zuordnung
Schwere: niedrig
Stelle: `app/src/main/workflows/ipc.ts:411-413`, `app/src/main/workflows/webhookSend.ts:22`, `app/src/main/workflows/webhookSend.ts:43`, `app/src/main/mcp/httpFetch.ts:103-105`, `app/src/shared/webhookTargets.ts:107-115`
Status: [OFFEN]

`ipc.ts:411, 413` übergibt denselben Wert `60_000` sowohl als `timeoutMs` an `sendWebhook` (startet `AbortController`-Timer in `webhookSend.ts:22`) als auch als `connectTimeoutMs` an `createMcpFetch` (startet `req.setTimeout` in `httpFetch.ts:103`). Feuert `req.setTimeout` einen Tick früher — oder bricht der TCP-Stack vor 60 s mit `ETIMEDOUT` ab —, ist `ctrl.signal.aborted` in `webhookSend.ts:43` noch `false`. `webhookErrorText` (`shared/webhookTargets.ts:107-115`) hat keinen Zweig für `Zeitüberschreitung` oder `ETIMEDOUT`/`ESOCKETTIMEDOUT` und fällt auf das unspezifische „Senden fehlgeschlagen“ (allerdings weiter mit „nicht ungeprüft wiederholen“) zurück.

Vorschlag: In `webhookErrorText` einen Zweig für `/ETIMEDOUT|ESOCKETTIMEDOUT|Zeitüberschreitung/i` ergänzen (mit `unknownOutcome: true`) und/oder `connectTimeoutMs` größer als `timeoutMs` wählen, damit der `AbortController` allein die Zeitgrenze führt.

## Claude-Antwort

Nutzer hat am 29.11.2026 alle acht freigegeben. Alle acht vorher gegen den Code geprüft: tragen.

- **F01 [ADRESSIERT]** `webhookApprovalSource` (`shared/workflow/validation.ts`, Ende): genau eine Verbindung an `text`, direkt aus `human.approve` (`text`/`draft`); sonst nur `email`, höchstens einmal. Ablaufprüfung Abschnitt 6 und Runner nutzen dieselbe Funktion; der Runner verlangt zusätzlich, dass GENAU diese Freigabe in diesem Lauf `approved`/`edited` ist. Tests: KI-Schritt dazwischen, zweite Verbindung auf `text`, Mail-Eingang.
- **F02 [ADRESSIERT]** Versand in `main/workflows/webhookSend.ts` (`sendWebhook`): Senden UND Lesen des Körpers in einem try; Zeitgrenze über eigenen `AbortController` (`signal.aborted`), getrennt nach „keine Kopfzeilen“ / „Kopfzeilen da, Körper hängt (HTTP n)“. Zu große Antwort und Abbruch im Körper: eigene Meldung, Ausgang unbekannt.
- **F03 [ADRESSIERT]** `webhookErrorText` (`shared/webhookTargets.ts`): nur Statuscode und Ursache, nie Antworttext, kein MCP-Wortlaut; 408/502/503/504 und 5xx mit „nicht ungeprüft wiederholen“.
- **F04 [ADRESSIERT]** `isTrustedSender` kommt über `deps` (`main/index.ts` → `registerWorkflowIpc`) und steht vor allen drei Ziel-Handlern; `confirmDialog` ohne eigenes Fenster = abgelehnt.
- **F05 [ADRESSIERT]** Adresse liegt jetzt mit dem Kopfzeilen-Wert verschlüsselt in `webhook-secrets/<id>.enc`; der Index kennt nur Name, Origin, Kopfzeilen-Name. Schreiben tmp+rename mit Aufräumen; `.enc` wird bei Indexfehler entfernt; fehlende/unlesbare Datei → Klartext ohne Pfad (`store.resolve`). Oberflächentext stimmt damit.
- **F06 [ADRESSIERT]** `WebhookCallRecord` mit `targetId`; ein Fehler aus `callWebhook` trägt `external` (Status oder 0) und der Runner protokolliert ihn im catch; `stepModels` im Zwischenstand führt `external` mit; Verlauf zeigt „an Ziel (Origin), Antwort n“.
- **F07 [ADRESSIERT]** Tests gegen lokalen HTTP-Server über `createMcpFetch`: 200 + Kopfzeilen auf der Leitung, 302, 404 ohne Pfad, 500 ohne Spiegelung, 504, zu groß, Kopf- und Körper-Zeitgrenze, privates Ziel ohne Freigabe. Runner setzt `opts.runId` immer (eigene Idempotenz-Kennung je Lauf). Die Handler selbst (Dialoge) bleiben ohne Test — Live-Test.
- **F08 [ADRESSIERT]** Ziel-Feld in `<div>` statt `<label>`; „Abbrechen“ leert das Formular.

Belege: `npm run typecheck` grün, `npm run test` grün bis auf die zwei bekannten Zeitüberschreitungen in `shellExecution.test.ts`, `npm run build` grün.

### Zur Nachprüfung (Nutzer hat F09/F10 am 29.11.2026 freigegeben)

- **F09 [ADRESSIERT]** `webhookTargets.ts` `add()`: Kennung = `<idBase>-<8 Hex zufällig>`, auch bei gleichem Namen; eine gelöschte Kennung wird nie wieder vergeben. Test: entfernen, gleichnamig neu anlegen → andere Kennung, alte bleibt leer.
- **F10 [ADRESSIERT]** Socket-Grenze im Netzweg = Zeitgrenze + 5 s (`ipc.ts`), damit `sendWebhook` allein entscheidet; `webhookErrorText` erkennt `ETIMEDOUT`/`ESOCKETTIMEDOUT`/„Zeitüberschreitung“ als Zeitüberschreitung mit Ausgang unbekannt. Test ergänzt.

### Live-Test 29.11.2026 (Dev-App, Testprofil, Test-Vault `~/dev/mindgraph-test/vault`, n8n-Testcontainer)

Testablauf in n8n: „MindGraph-Test: Ticket annehmen“ (Webhook → Antwort mit erfundener Ticketnummer, empfangenem Text und Idempotenz-Kennung; schreibt nichts).

1. Ziel anlegen über den echten Handler: Dialog „Adresse im eigenen Netz“ → Erlauben, Dialog „Webhook-Ziel anlegen?“ mit Adresse und Liste dessen, was gesendet wird → Anlegen. Mit „Abbrechen“ im zweiten Dialog: nichts angelegt. Auf der Platte: Index nur mit Name/Origin, Adresse nur in der safeStorage-Datei (`v10…`), Rechte 600.
2. Ablauf Zeitplan → Freigabe → Webhook → Notiz: hält an; Freigabe mit geändertem Text → n8n erhielt genau den geänderten Text und `Idempotency-Key: <laufId>:wh`, Antwort (Ticketnummer) in der Notiz. Protokoll: `external` mit Kennung, Name, Origin, 200; kein Text, keine Ticketnummer, kein Pfad; Freigabe „edited“; kein Zwischenstand übrig.
3. Webhook ohne Freigabe davor: Lauf scheitert mit „direkt aus einer Freigabe … Es wird nichts gesendet.“
4. Ziel mit unbekanntem Pfad: „kein aktiver Webhook (HTTP 404)“, ohne Pfad; im Protokoll `external.status: 404`, Pfad nicht enthalten.
5. Ziel entfernen (Dialog) und erneut laufen: „Das gewählte Webhook-Ziel gibt es nicht mehr“.
6. Oberfläche: Ziel-Auswahl, „Neues Ziel …“, „Ziel entfernen“, Hinweistext im Inspector; Verlauf zeigt „an n8n Ticket Test (http://127.0.0.1:5679), Antwort 200“.

Beim allerersten Anlegen wurde der zweite Dialog bestätigt, bevor das Prüfskript klickte (vermutlich am Bildschirm); beim zweiten Durchgang blieb der Aufruf korrekt offen, bis der Dialog beantwortet war.

Aufgeräumt: Testdateien im Vault, Ziele im Profil, Profileinstellungen zurück, Container angehalten. In n8n bleibt der Testablauf „Ticket annehmen“ (veröffentlicht, nur lokal).

Nicht geprüft: echtes https-Ziel im Internet, geheime Kopfzeile gegen einen Dienst, der sie verlangt (nur im Test gegen den lokalen Server), Zeitüberschreitung gegen den echten n8n.

## Status

- 29.11.2026: Entwurf 1, wartet auf Entscheidung des Nutzers.
