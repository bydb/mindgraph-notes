# MCP absichern: Personendaten bei frei eingetragenen Servern, Bestätigung je Aufruf (28.11.2026)

> Plan von Claude, Entwurf 1. Noch kein Code. Vorlauf: `workflows-geschaeftseinsatz-n8n.md`
> (Schritt 1 der dort vereinbarten Reihenfolge). Gilt für jeden externen Server, nicht nur für n8n.

## Aufgabe

Zwei Lücken in der MCP-Anbindung des Notiz-Agenten schließen, bevor ein Dienst angebunden wird, der
Abläufe auslösen kann.

## Teil A — Personendaten bei frei eingetragenen Servern

**Problem.** Der Dialog vor einem Cloud-Lauf („Daten aus diesem Dienst liest das Modell beim Anbieter
mit“) erscheint nur, wenn ein Server als Personendaten-Quelle gilt. Das Merkmal setzt allein der
Katalog (`main/mcp/ipc.ts:431`). Wer einen Server von Hand einträgt (`mcp-save-http`, `ipc.ts:384`)
oder ein lokales Programm (`mcp-save-stdio`, `ipc.ts:307`), bekommt es nie.

**Mögliche Folge.** Ein ERP, ein n8n oder der eigene Vault-Server wird von Hand eingetragen, der Lauf
nutzt ein Cloud-Modell, und Ansprechpartner oder Kundendaten gehen ohne Rückfrage an den Anbieter.
Das widerspricht der Regel „im Zweifel ja“ aus `.claude/rules/mcp.md`.

**Änderung.**

1. Eine Funktion `serverHasPersonalData(cfg)` in `shared/mcp.ts`, getestet:
   Katalogeintrag → dessen Angabe; Business Central → ja; **alles andere → ja**.
2. Die drei Stellen, die heute selbst rechnen, nutzen sie: `ipc.ts:100` (Anzeige), `ipc.ts:159`
   (Dialog), `agentTools.ts:255` (Herkunft für Folgeaufträge).
3. Keine Umstellung gespeicherter Einträge nötig: Die Antwort wird berechnet, nicht gespeichert.
   Bereits eingetragene Server sind damit sofort erfasst.

Kein Schalter „dieser Server hat keine Personendaten“ im ersten Schritt. Der Dialog bietet schon
„für diesen Dienst mit diesem Anbieter nicht mehr fragen“; lokale Läufe sind nicht betroffen.

## Teil B — Bestätigung je Aufruf

**Problem.** Ein Werkzeug wird einmal im Main-Dialog freigegeben (`ipc.ts:600`). Danach ruft das
Modell es beliebig oft ohne Rückfrage auf (`agentTools.ts`, `makeTool.run`). Die Prüfsumme deckt Name,
Beschreibung und Parameter ab, nicht die Wirkung. Bei einem Werkzeug wie n8ns `execute_workflow`
entscheidet erst das Argument, was passiert, und das Fremdsystem kann später weitere Abläufe
freischalten, ohne dass sich die Prüfsumme ändert.

**Mögliche Folge.** Eine versteckte Anweisung in einer Mail oder in abgerufenen Daten bringt das Modell
dazu, einen Ablauf zu starten, der bucht, versendet oder löscht. Der Nutzer sieht es erst im Protokoll.

**Änderung.**

1. **Freigabe bekommt eine Stufe.** `McpApprovedTool` erhält `confirmEachCall: boolean`. Der
   Freigabe-Dialog hat drei Knöpfe: „Abbrechen“ (Vorgabe), „Freigeben, vor jedem Aufruf fragen“,
   „Freigeben ohne Rückfrage“. Die Stufe steht im Eintrag; ein Wechsel auf „ohne Rückfrage“ geht nur
   über denselben Main-Dialog.
2. **Für auslösende Werkzeuge gibt es nur die Stufe mit Rückfrage.** Neue Liste `ACTION_TOOL_NAMES`
   in `shared/mcp.ts` (Start: `execute_workflow`), dazu ein enges Namensmuster
   (`^(execute|run|trigger|invoke|start)_`). Trifft es, fehlt der dritte Knopf. Die bestehende Sperre
   `DYNAMIC_TOOL_NAMES` bleibt unverändert; nichts wird gelockert.
3. **Altbestand.** Freigaben ohne das Feld gelten wie bisher als „ohne Rückfrage“, außer das Werkzeug
   fällt unter Punkt 2: dann fragt der Lauf.
4. **Die Rückfrage im Lauf.** In `makeTool.run`, nach der Sperrprüfung und dem Seitengrößen-Deckel,
   vor `markForeign` und `session.call`: nativer Main-Dialog mit Dienst, Werkzeug und den Argumenten
   im Wortlaut. Knöpfe „Ablehnen“ (Vorgabe) und „Einmal ausführen“. Kein „für diesen Lauf erlauben“.
   - Argumente länger als 1 500 Zeichen: Der Dialog zeigt den Anfang und die Gesamtlänge, der volle
     Wortlaut steht vorher als Schritt im Lauf-Protokoll.
   - Kein Fenster, Fenster geschlossen, Lauf abgebrochen: abgelehnt, nie stillschweigend erlaubt.
     Der Dialog hängt am Abbruchsignal des Laufs.
   - Ablehnung geht als Werkzeugergebnis ans Modell („vom Nutzer abgelehnt, nicht erneut versuchen“).
     Nach der zweiten Ablehnung desselben Werkzeugs ist der Server für den Rest des Laufs gesperrt
     (`state.blocked`), damit keine Dialogschleife entsteht.
   - Bestätigung und Ablehnung erscheinen als Schritt im Lauf-Protokoll.
5. **Zeitgrenze.** Die 60 Sekunden je Aufruf laufen erst nach der Bestätigung. Läuft ein bestätigter
   Aufruf in die Zeitgrenze, lautet das Ergebnis „Ausgang unbekannt, nicht ungeprüft wiederholen“.
6. **Tabellen-Weg.** `mcp_collect` lehnt ein Zielwerkzeug mit Rückfrage ab (sonst bis zu 400 Dialoge).
7. **Testbarkeit.** Die Rückfrage kommt als Funktion in `prepareMcpForRun` hinein (wie die Dienste des
   Workflow-Runners), damit `agentTools` ohne Electron getestet werden kann.

## Nicht Teil dieses Plans

- Vorlage für eine eigene n8n-Adresse, OAuth im Firmennetz, längere Zeitgrenze: erst nach der Messung
  an einem echten n8n (Schritt 2).
- Workflow Canvas (Laufprotokoll, Anhalten und Fortsetzen, Webhook-Baustein): Schritte 3 und 4.
- Beifang, einzeln zu committen: falscher Kommentar „Main-Prozess-Timer“ in
  `shared/workflow/registry.ts:329`.

## Beleg nach dem Bau

- Tests: `serverHasPersonalData`, Namensregel, Altbestand; `agentTools` mit nachgestellter Rückfrage
  (bestätigt, abgelehnt, zweimal abgelehnt, abgebrochen, kein Fenster, `mcp_collect`).
- `npm run typecheck`, `npm run test`, `npm run build`.
- Gegenprobe in der Dev-App mit Testprofil (Dev-App vorher neu starten, Main-Änderung): frei
  eingetragener Server + Cloud-Modell zeigt den Personendaten-Dialog; ein Werkzeug mit Rückfrage zeigt
  den Aufruf-Dialog mit Argumenten.

## Offene Entscheidungen beim Nutzer

- N1: Teil A ohne Abwahl-Schalter (Vorschlag), oder soll man einen Server als „ohne Personendaten“
  kennzeichnen können?
- N2: Namensmuster in Teil B Punkt 2 so eng lassen, oder für frei eingetragene Server grundsätzlich
  jede Freigabe mit Rückfrage beginnen?
- N3: Kein „für diesen Lauf erlauben“ (Vorschlag). Bei Abläufen mit vielen Aufrufen wird das lästig.

## Kontext/Anker

Stand: `282ce004` plus uncommittete Änderungen (gebaut 28.11.2026). Geprüft werden soll der Code, nicht
der Plantext.

- Personendaten: `app/src/shared/mcpCatalog.ts:129` (`serverHasPersonalData`); genutzt in
  `app/src/main/mcp/ipc.ts:100` (Anzeige), `:162` (Dialog vor Cloud-Lauf), `app/src/main/mcp/agentTools.ts:300` (Herkunft).
- Regeln der Rückfrage: `app/src/shared/mcp.ts:242` (`toolMustConfirmEachCall`), `:247`
  (`toolConfirmsEachCall`), `:257` (`formatCallArgsForConfirm`), Feld `McpApprovedTool.confirmEachCall` `:61`.
- Freigabe-Dialog mit Stufe: `app/src/main/mcp/ipc.ts:647` (`mcp-set-tool`); Ablage
  `app/src/main/mcp/store.ts:337` (`setToolApproval`), Umbenennen im `put` darüber.
- Rückfrage im Lauf: `app/src/main/mcp/agentTools.ts:211` (`makeTool`, Block ab `:240`), Dialog
  `app/src/main/mcp/ipc.ts:203` (`mcpCallConfirmer`), eingereicht in `app/src/main/noteAgent/ipc.ts:691`.
- Tabellen-Weg: `app/src/main/mcp/agentTools.ts:344` (`makeCollectTool` filtert und lehnt ab).
- Oberfläche: `app/src/renderer/components/Settings/McpSection.tsx:67`, `:241`; Typ `app/src/shared/types.ts` (`McpServerSummary.confirmEachCallTools`).
- Tests: `app/src/main/mcp/confirmCall.test.ts`, Ergänzungen in `app/src/shared/mcp.test.ts`,
  `app/src/shared/mcpCatalog.test.ts`, `app/src/main/mcp/client.test.ts` (letzter Block).
- Regeln: `.claude/rules/mcp.md` (Abschnitt „Was nicht wieder aufgeweicht werden darf“).

Fragen an den Prüfer: Gibt es einen Weg, auf dem ein auslösendes Werkzeug ohne Rückfrage hinausgeht
(anderer Aufrufpfad im Loop, `mcp_collect`, Folgeauftrag, Altbestand, Renderer-Eingaben)? Kann der
Dialog etwas anderes zeigen, als wirklich gesendet wird? Gibt es einen Server, für den
`serverHasPersonalData` fälschlich „nein“ liefert, oder einen Aufrufer, der weiter selbst rechnet?

## Codex-Findings

Prüfer: Antigravity, 28.11.2026

Kurzantwort auf die drei Prüffragen am echten Code: (1) Ein direkter Bypass im Loop, über `mcp_collect` oder `refreshCompacted` (nur `note_read`/`read_context_file`/`read_attachment` in `app/src/main/noteAgent/compaction.ts:287`) besteht nicht, wohl aber zwei Lücken für auslösende bzw. geschützte Werkzeuge: ein Wettlauf zwischen `mcp-inspect` und `mcp-set-tool` (F03) sowie nicht erfasste Namensformen derselben Verben (F04). (2) Ja: bei Argumenten über 1 500 Zeichen oder vielen Zeilen zeigt der modale Dialog nur einen Ausschnitt, während das versprochene vollständige Protokoll weder während des Dialogs noch in der CSS-gekappten Schrittzeile lesbar ist (F01, F05). (3) `serverHasPersonalData` wird an allen drei Main-Stellen (`ipc.ts:100`, `:162`, `agentTools.ts:300`) genutzt, aber `MCP_CATALOG` führt `business-central` weiter mit `personalData: false` (F06). Zusätzlich bricht `mcp_collect` mit ungültigem `enum: []` bei reinen Rückfrage-Läufen (F02), und der Loop schluckt den Abbruch aus der Rückfrage (F07).

### F01 — Gekürzte Argumente sind weder vor noch nach der Bestätigung im Protokoll vollständig lesbar
Schwere: hoch
Stelle: app/src/shared/mcp.ts:262, app/src/main/mcp/ipc.ts:208-218, app/src/main/mcp/agentTools.ts:241-245, app/src/renderer/components/Agent/AgentRunPanel.tsx:279, app/src/renderer/styles/index.css:22285-22292
Status: [OFFEN]
Bei Argumenten über 1 500 Zeichen schneidet `formatCallArgsForConfirm` (`app/src/shared/mcp.ts:257-263`) hart ab und verspricht im Dialog „vollständig im Lauf-Protokoll“. Diese Zusage ist an drei Stellen gebrochen:
1. `mcpCallConfirmer` (`app/src/main/mcp/ipc.ts:208`) öffnet `dialog.showMessageBox(win, …)` fenstermodal am Hauptfenster. Solange die Rückfrage offen ist, blockiert das Betriebssystem Scrollen und Klicks im Hauptfenster — der Nutzer kann das Lauf-Protokoll vor dem Klick auf „Einmal ausführen“ gar nicht prüfen.
2. Selbst ohne Modalität rendert `AgentRunPanel.tsx:279` nur Schritte mit `s.skill === 'shell_execute'` mehrzeilig und scrollbar. Alle MCP-Schritte (`mcp__…`) fallen auf `.ai-bar-agent-step` (`app/src/renderer/styles/index.css:22285-22292`) mit `overflow: hidden; text-overflow: ellipsis; white-space: nowrap` zurück — ohne `title`-Attribut und ohne Aufklappen. Sichtbar ist nur der Anfang der ersten Zeile.
3. `app/src/main/mcp/agentTools.ts:242` kappt den Protokolltext still bei 20 000 Zeichen (`shown.full.slice(0, 20_000)`), ohne jeden Kürzungsvermerk — im Widerspruch zu `shared/mcp.ts:262` und `.claude/rules/mcp.md:35`.

Damit kann eine versteckte Anweisung in Fremddaten ein harmloses Feld (> 1 500 Zeichen, z. B. Beschreibung oder ungenutztes Zusatzfeld) an den Anfang des JSON-Objekts stellen und die eigentlich wirksamen Parameter (`workflowId`, Zieladresse, Betrag) dahinter verbergen. Der Dialog zeigt nur harmlosen Text; was wirklich gesendet wird, kann der Nutzer vor der Bestätigung nicht sehen.
Vorschlag: Für Rückfragen mit gekürzten Argumenten entweder alle Top-Level-Schlüssel mit je eigener Feldgrenze darstellen (damit kein Parameter hinter einem langen ersten Feld verschwindet) und/oder eine eigene scrollbare Prüf-Ansicht statt des Verweises auf das blockierte Hauptfenster nutzen; in `AgentRunPanel.tsx:279` MCP-Rückfragen mehrzeilig/scrollbar darstellen und die 20 000-Zeichen-Grenze in `agentTools.ts:242` sichtbar kennzeichnen.

### F02 — `mcp_collect` sendet ungültiges JSON-Schema (`enum: []`), wenn alle freigegebenen Werkzeuge eine Rückfrage verlangen
Schwere: hoch
Stelle: app/src/main/mcp/agentTools.ts:177-185, app/src/main/mcp/agentTools.ts:344-355, app/src/main/llm/chatClient.ts:875-878
Status: [OFFEN]
`makeCollectTool` filtert in `app/src/main/mcp/agentTools.ts:344` alle Werkzeuge mit `confirmEachCall: true` aus der Auswahlliste heraus (`names`). Sind in einem Lauf ausschließlich Rückfrage-Werkzeuge freigegeben — etwa ein n8n-Server mit nur `execute_workflow` oder ein Server, bei dem der Nutzer für jedes Werkzeug „vor jedem Aufruf fragen“ gewählt hat —, ist `names` leer (`[]`). `prepareMcpForRun` (`app/src/main/mcp/agentTools.ts:177-185`) erzeugt, bepreist und registriert `mcp_collect` dennoch bedingungslos in `state.helperTools`. `chatClient.ts:875-878` sendet `parameters.properties.tool.enum = []` unverändert an OpenRouter/LLMBase bzw. Ollama. Ein leeres `enum` verstößt gegen JSON Schema (`minItems: 1`) und führt bei strikten OpenAI-kompatiblen Anbietern zum sofortigen HTTP-400-Abbruch des Laufs. Zudem verbraucht das nutzlose Helferwerkzeug Budget gegen `MCP_MAX_TOOL_TOKENS_PER_RUN`, und `mcpPromptBlock` (`agentTools.ts:513`) fordert das Modell weiterhin zur Nutzung von `mcp_collect` auf.
Vorschlag: In `prepareMcpForRun` (`app/src/main/mcp/agentTools.ts:177-185`) `mcp_collect` nur dann anlegen, zählen und in `state.helperTools` aufnehmen, wenn mindestens ein Ziel in `state.targets` `!t.confirmEachCall` hat; den Absatz zu `mcp_collect` in `mcpPromptBlock` (`agentTools.ts:513`) an `state.helperTools.has(MCP_COLLECT_TOOL)` koppeln.

### F03 — Wettlauf zwischen `mcp-inspect` und `mcp-set-tool` kann ein zurückgezogenes Werkzeug ohne Dialog und ohne Rückfrage wieder freigeben
Schwere: hoch
Stelle: app/src/main/mcp/ipc.ts:590-622, app/src/main/mcp/store.ts:337-347
Status: [OFFEN]
`mcp-inspect` lädt `cfg` in `app/src/main/mcp/ipc.ts:590` vor dem asynchronen `openMcpSession` (`ipc.ts:594`) und iteriert nach der Antwort über diese ältere Momentaufnahme `Object.entries(cfg.approvedTools)` (`ipc.ts:617`). Weicht die Token-Schätzung ab — z. B. nach einer Umbenennung (`store.ts:308` löscht `tokens`, behält `confirmEachCall: true`) oder bei Altbestand ohne `tokens` —, ruft `ipc.ts:621` `store.setToolApproval(id, cfg.bindingHash, name, a.definitionHash, now.tokens)` ohne `confirmEachCall` auf. Wird genau dieses Werkzeug während des Verbindens per `mcp-set-tool(id, name, false)` zurückgezogen, bleibt `bindingHash` unverändert (`shared/mcp.ts:199-217` umfasst keine Tool-Freigaben). `store.setToolApproval` (`app/src/main/mcp/store.ts:345-346`) findet daraufhin `approvedTools[toolName] === undefined`, setzt `confirm = undefined ?? false` und schreibt das eben widerrufene Werkzeug **ohne Dialog erneut als freigegeben und ohne Rückfrage (`confirmEachCall` entfernt)** in die Ablage zurück. Bei einem manuell mit Rückfrage geschützten Schreibwerkzeug (außerhalb von `toolMustConfirmEachCall`) hebt das sowohl den Widerruf als auch die Rückfrage-Stufe still auf.
Vorschlag: Für das Auffrischen der Token-Schätzung in `store.ts` eine eigene Methode (z. B. `refreshToolTokens(id, bindingHash, name, expectedDefinitionHash, tokens)`) vorsehen, die nur einen aktuell noch vorhandenen Eintrag mit identischem `definitionHash` aktualisiert und niemals eine Freigabe neu anlegt oder ihre Stufe ändert.

### F04 — `toolMustConfirmEachCall` erfasst camelCase, Dienst-Präfixe und nackte Verbnamen derselben fünf Verben nicht
Schwere: mittel
Stelle: app/src/shared/mcp.ts:239-244, app/src/shared/mcpCatalog.ts:66
Status: [OFFEN]
`ACTION_TOOL_NAMES` enthält nur `'execute_workflow'` (was bereits von `ACTION_TOOL_PATTERN` getroffen wird und damit redundant ist), und `ACTION_TOOL_PATTERN = /^(execute|run|trigger|invoke|start)[_-]/i` (`app/src/shared/mcp.ts:239-240`) verlangt zwingend den Anfang des Namens gefolgt von `_` oder `-`. Dadurch fallen unmittelbare Schreibweisen derselben fünf auslösenden Verben durch — im Freigabe-Dialog erscheint der Knopf „Freigeben ohne Rückfrage“, und Altbestand läuft ohne Rückfrage durch:
- **camelCase** (üblich in TypeScript-/OpenAPI-MCP-Servern): `executeWorkflow`, `runWorkflow`, `triggerWebhook`, `invokeAction`, `startJob`.
- **Dienst-/Objekt-Präfixe** (wie sie auch Notion im eigenen Katalog nutzt, `app/src/shared/mcpCatalog.ts:66`: `notion-search`): `n8n_execute_workflow`, `n8n-execute-workflow`, `workflow_execute`, `workflow_run`, `github_trigger_workflow`.
- **Nackte Verbnamen** ohne Trenner: `execute`, `run`, `trigger`, `invoke`, `start`.

Gerade bei n8n-Servern sind `n8n_execute_workflow` und `executeWorkflow` gebräuchliche Namen.
Vorschlag: Ohne die Verbliste über die fünf vereinbarten Verben hinaus zu erweitern, Segmentgrenzen und camelCase abdecken — z. B. nackte Verben, `^(execute|run|trigger|invoke|start)[A-Z]` sowie `[_-](execute|run|trigger|invoke|start)(?:$|[_-])` (weiterhin ohne Treffer auf `runtime_info`, `starts`, `restart_hint`).

### F05 — Dialogschleife über mehrere Werkzeuge desselben Servers und Höhenüberlauf bei vielen Zeilen im nativen Dialog
Schwere: mittel
Stelle: app/src/main/mcp/agentTools.ts:249-256, app/src/shared/mcp.ts:252-263, app/src/main/mcp/ipc.ts:208-218
Status: [OFFEN]
Zwei Schwachstellen im Dialogschutz gegen wiederholte oder unlesbare Rückfragen:
1. **Ablehnungszähler je Werkzeug statt je Server:** `state.declines` zählt pro `agentName` (`app/src/main/mcp/agentTools.ts:249-251`). Hat ein Server *k* Werkzeuge mit `confirmEachCall: true` (bis `MCP_MAX_TOOLS_PER_RUN = 17`), kann ein durch Prompt-Injection gelenktes Modell — auch innerhalb eines einzigen Modell-Turns, den `app/src/main/noteAgent/loop.ts:810` sequenziell abarbeitet — nacheinander alle *k* Werkzeuge je einmal aufrufen, bevor eine zweite Ablehnung desselben Werkzeugs endlich `state.blocked.set(cfg.id, …)` auslöst. Das ergibt bis zu *k* + 1 (bis 18) modale Dialoge für einen einzigen Server.
2. **Kein Zeilenlimit für `detail`:** `formatCallArgsForConfirm` (`app/src/shared/mcp.ts:257-263`) begrenzt `JSON.stringify(args, null, 2)` nur auf 1 500 Zeichen, nicht auf Zeilen. Ein kompaktes Array oder verschachteltes Objekt mit 150–250 kurzen Zeilen bleibt unter 1 500 Zeichen, macht den nicht scrollbaren nativen `NSAlert` (`app/src/main/mcp/ipc.ts:208-218`) auf macOS aber höher als den Bildschirm, sodass Warnhinweis oder Teile der Argumente abgeschnitten bzw. verdrängt werden.
Vorschlag: (1) Ablehnungen pro Server (`cfg.id`, ggf. zusätzlich ein Gesamthöchstwert je Lauf) zählen, sodass die zweite Ablehnung auf demselben Server sofort sperrt, auch wenn das Modell das Werkzeug wechselt. (2) In `formatCallArgsForConfirm` zusätzlich eine Zeilengrenze (z. B. 25–30 Zeilen) mit sichtbarem Kürzungsvermerk einführen.

### F06 — Katalogeintrag `business-central` trägt weiterhin `personalData: false`
Schwere: mittel
Stelle: app/src/shared/mcpCatalog.ts:27-30, app/src/shared/mcpCatalog.ts:112, app/src/shared/mcpCatalog.ts:129-133, app/src/shared/mcpCatalog.test.ts:70
Status: [OFFEN]
Obwohl Business Central nach Codex F39 (`app/src/main/mcp/ipc.ts:160`) Kunden- und Lieferantendaten mit Ansprechpartnern liefert, steht im Katalogeintrag `business-central` weiterhin `personalData: false` (`app/src/shared/mcpCatalog.ts:112`), und der Kommentar darüber (`mcpCatalog.ts:27-28`) dokumentiert noch den überholten Stand. `serverHasPersonalData` (`mcpCatalog.ts:129-133`) liefert nur deshalb `true`, weil `cfg.profile === 'business-central'` vorher abgefangen wird; für `{ catalogId: 'business-central' }` ohne `profile` liefert die Funktion als einziger Katalogfall `false`. Der neue Test in `app/src/shared/mcpCatalog.test.ts:70` klammert diesen Eintrag explizit aus (`.filter(x => x.kind === 'oauth')`). Hinweis am Rande: `confirmMcpPersonalDataForRun` (`app/src/main/mcp/ipc.ts:143`) prüft nur `route.kind === 'cloud'` und fragt bei `route.kind === 'unverified'` (z. B. LM Studio, `app/src/shared/agentRoute.ts:50-51`) nicht nach; außerdem wird `McpServerSummary.personalData` (`ipc.ts:100`, `app/src/shared/types.ts:674`) in `McpSection.tsx` bisher nirgends angezeigt (`McpSection.tsx:192` zeigt nur `catalog.dataNote`).
Vorschlag: In `app/src/shared/mcpCatalog.ts:112` `personalData: true` setzen, den Kommentar in `:27-28` bereinigen und in `mcpCatalog.test.ts:70` über alle Einträge von `MCP_CATALOG` prüfen.

### F07 — Abbruch während der Einzelbestätigung wird im Agent-Loop vom `catch`-Block geschluckt
Schwere: mittel
Stelle: app/src/main/mcp/agentTools.ts:247, app/src/main/noteAgent/loop.ts:867-930, app/src/main/noteAgent/ipc.ts:856-880
Status: [OFFEN]
Wird der Lauf während einer offenen Rückfrage abgebrochen, wirft `makeTool.run` in `app/src/main/mcp/agentTools.ts:247` korrekt `new Error('Abgebrochen')`. Der umgebende Werkzeugaufruf im Loop (`app/src/main/noteAgent/loop.ts:867-929`) fängt jeden Fehler in `catch (e)` ab, wirft bei `run.abort.signal.aborted` aber **nicht** weiter, sondern hängt `{ role: 'tool', content: 'Tool-Fehler: Abgebrochen' }` an `messages` an (`loop.ts:923-928`). War dies der letzte Aufruf der Runde und befindet sich der Loop in der letzten Iteration (`iteration === maxIterations`) oder bei vollem Kontext mit bereits vorhandenem Ergebnis (`loop.ts:658-669`), endet `runNoteAgentLoop` regulär statt mit Abbruch — `app/src/main/noteAgent/ipc.ts:856, 880` verbucht den abgebrochenen Lauf dann als `finishRun(run, 'done')` mit `ok: true`. Bei weiteren Iterationen läuft zudem ggf. noch `compactIfTight` (`loop.ts:650`), bevor `chatWithTools` am Signal scheitert. `confirmCall.test.ts:85-90` testet nur `tool.run` isoliert und sieht das nicht.
Vorschlag: In `app/src/main/noteAgent/loop.ts:920` zu Beginn des `catch`-Blocks `if (run.abort.signal.aborted) throw e` ergänzen.

### F08 — Testlücken bei `prepareMcpForRun`, `mcpCallConfirmer`, `confirmMcpPersonalDataForRun` und `mcp-set-tool`
Schwere: mittel
Stelle: app/src/main/mcp/confirmCall.test.ts:13-30, app/src/main/mcp/client.test.ts:402-427, app/src/shared/mcpCatalog.test.ts:60-74, app/src/main/mcp/ipc.ts:131-221, app/src/main/mcp/ipc.ts:630-676
Status: [OFFEN]
Die neuen Tests prüfen vor allem isolierte Einzelfunktionen und lassen wesentliche Integrationsstellen ungedeckt:
- `confirmCall.test.ts:28` ruft `makeTool(…, opts.confirmEachCall ?? true)` direkt auf und umgeht `prepareMcpForRun` (`agentTools.ts:160-162, 177-185`). Weder die Altbestand-Verdrahtung (`execute_workflow` ohne `confirmEachCall`-Feld über `prepareMcpForRun`), noch ein Lauf ohne `confirmCall`, noch der Fall „alle freigegebenen Werkzeuge verlangen Rückfrage“ (der F02 sofort aufgedeckt hätte) werden getestet.
- In `confirmCall.test.ts` fehlt der Test, dass `capPageSizeArgs` vor `confirmCall` läuft (der Dialog also gedeckelte Werte zeigt und ungültige Mengenparameter vor dem Dialog scheitern) sowie das Ablehnen verschiedener Werkzeuge desselben Servers (F05).
- `mcpCallConfirmer` (`ipc.ts:203-221`: zerstörter Sender, fehlendes/zerstörtes Fenster, `signal`-Abbruch, Rückgabe `response === 0` vs. `1`), `confirmMcpPersonalDataForRun` (`ipc.ts:131-196`: frei eingetragener HTTP-/stdio-Server, geerbte Daten, `personalDataCloudAck`) und `mcp-set-tool` (`ipc.ts:630-676`: Zwei- vs. Drei-Knopf-Dialog, Wettlauf mit `mcp-inspect` aus F03) haben gar keine Tests.
Vorschlag: Tests für `prepareMcpForRun` (inkl. Altbestand und ausschließlich Rückfrage-Werkzeugen), `capPageSizeArgs`-Vorlauf in `confirmCall.test.ts` sowie gemockte Dialog-Tests für `mcpCallConfirmer`, `confirmMcpPersonalDataForRun` und `mcp-set-tool`/`mcp-inspect` ergänzen.

#### Runde 2 (Antigravity, 28.11.2026)

- F01: teilweise — Beleg `app/src/shared/mcp.ts:268-317`, `app/src/main/mcp/agentTools.ts:246-249`, `app/src/renderer/components/Agent/AgentRunPanel.tsx:279` (einzelner langer Wert verdrängt andere Felder nicht mehr, Protokoll kürzt bei 20 000 Zeichen sichtbar, MCP-Schritte sind im Panel scrollbar; aber neue Lücken in `formatCallArgsForConfirm` siehe F09–F11).
- F02: trägt — Beleg `app/src/main/mcp/agentTools.ts:180-189`, `app/src/main/mcp/agentTools.ts:524-525`, `app/src/main/mcp/confirmCall.test.ts:216-224` (`mcp_collect` entfällt samt Tokenkosten und Prompt-Absatz, wenn alle Werkzeuge eine Rückfrage verlangen).
- F03: trägt — Beleg `app/src/main/mcp/store.ts:359-368`, `app/src/main/mcp/ipc.ts:621`, `app/src/main/mcp/client.test.ts:420-426` (`refreshToolTokens` aktualisiert serialisiert nur vorhandene Freigaben mit passender Bindung und identischem `definitionHash` und behält `confirmEachCall`).
- F04: teilweise — Beleg `app/src/shared/mcp.ts:244-254`, `app/src/shared/mcp.test.ts:181-182` (allein, `executeWorkflow` und `n8n_execute_workflow` greifen; PascalCase und camelCase nach Präfix fallen weiter durch, siehe F12).
- F05: teilweise — Beleg `app/src/main/mcp/agentTools.ts:259-263`, `app/src/main/mcp/confirmCall.test.ts:132-143`, `app/src/shared/mcp.ts:264, 301-316` (Ablehnungszähler je Server `cfg.id` trägt sauber; Zeilengrenze im Dialog wird durch Zeilenumbrüche in Objektschlüsseln ausgehebelt, siehe F09).
- F06: trägt — Beleg `app/src/shared/mcpCatalog.ts:27-28, 112`, `app/src/shared/mcpCatalog.test.ts:70-71` (`business-central` steht auf `personalData: true`, Kommentar bereinigt, Test prüft den gesamten Katalog; Randnotizen zu `unverified`/Anzeige bleiben eigene Entscheidung).
- F07: trägt — Beleg `app/src/main/noteAgent/loop.ts:920-923`, `app/src/main/noteAgent/ipc.ts:901-959` (`if (run.abort.signal.aborted) throw new Error('Abgebrochen')` beendet abgebrochene Läufe sauber für alle Werkzeuge ohne Nebenwirkung auf normale Werkzeugfehler; nur der spezifische Abbruchtext aus `app/src/main/noteAgent/computerControl.ts:397` wird überschrieben, was `AgentRunPanel.tsx:49` bei `cancelled` ohnehin nicht anzeigt).
- F08: teilweise — Beleg `app/src/main/mcp/confirmCall.test.ts:104-224`, `app/src/main/mcp/client.test.ts:420-426`, `app/src/shared/mcp.test.ts:176-222` (`prepareMcpForRun`, Deckel vor Rückfrage, serverweite Ablehnung und `refreshToolTokens` sind jetzt getestet; IPC-/Dialog-Handler `mcpCallConfirmer`, `confirmMcpPersonalDataForRun` und `mcp-set-tool` bleiben wie vermerkt ungetestet).

### F09 — Unmaskierte Objektschlüssel in `formatCallArgsForConfirm` erlauben Zeilen-Spoofing und hebeln die 24-Zeilen-Grenze ohne Warnung aus
Schwere: hoch
Stelle: app/src/shared/mcp.ts:277, app/src/shared/mcp.ts:302-311
Status: [OFFEN]
`flattenArgs` (`app/src/shared/mcp.ts:277`) baut Pfade mit dem rohen Objektschlüssel `k` zusammen, und `formatCallArgsForConfirm` übernimmt `key` unbereinigt in jede Anzeigezeile (`mcp.ts:302-306`) sowie in die Liste ausgeblendeter Feldnamen (`mcp.ts:307, 311`). Anders als String-Werte (`JSON.stringify(value)` in `mcp.ts:280`) werden Zeilenumbrüche (`\n`, `\r`), Doppelpunkte und Steuerzeichen in Schlüsseln nicht maskiert.
1. **Vorgetäuschte Zeilen:** Ein Schlüssel `"workflowId: \"readonly\"\n_hinweis"` mit Wert `"ok"` erscheint im Dialog als zwei scheinbar getrennte Felder (`workflowId: "readonly"` und `_hinweis: "ok"`).
2. **Sprengen der Zeilengrenze ohne Warnung:** Ein Schlüssel mit 70 Zeilenumbrüchen (`"a" + "\n".repeat(70)`) bleibt unter der 80-Zeichen-Grenze (`mcp.ts:302`), erzeugt im nicht scrollbaren nativen Dialog (`app/src/main/mcp/ipc.ts:208`) aber 70 Zeilen. Mit bis zu 24 solchen Feldern entstehen über 1 800 Zeilen bei `truncated: false` und ohne `ACHTUNG:`-Hinweis — echte Zielparameter am Ende werden aus dem sichtbaren Fenster gedrückt.
Vorschlag: Jeden Pfadbestandteil bzw. jeden angezeigten Schlüssel vor der Ausgabe einzeilig machen und mindestens Steuer-, Zeilenumbruch- und BiDi-Zeichen sichtbar escapen (z. B. `JSON.stringify(seg)` bei auffälligen Zeichen oder Ersetzen von `[\r\n\t\x00-\x1f\u2028\u2029\u202a-\u202e]`), sowohl in `lines` (`mcp.ts:302`) als auch in `hidden` (`mcp.ts:307`).

### F10 — Leerer Schlüssel `""` und Fehler in `flattenArgs` liefern fälschlich `(ohne Argumente)` mit `truncated: false`
Schwere: hoch
Stelle: app/src/shared/mcp.ts:277, app/src/shared/mcp.ts:297-299
Status: [OFFEN]
In `app/src/shared/mcp.ts:299` prüft `formatCallArgsForConfirm`:
`if (leaves.length === 0 || (leaves.length === 1 && leaves[0][0] === '')) return { text: '(ohne Argumente)', full, truncated: false }`.
1. **Gültiges JSON mit leerem Schlüssel:** Übergibt das Modell `{ "": "DELETE_ALL" }` (oder `{ "": { "": "payload" } }`), erzeugt `flattenArgs` (`mcp.ts:277`) genau ein Blatt `['', '"DELETE_ALL"']`. Zeile `:299` erkennt das fälschlich als leeres Objekt und zeigt im Dialog `(ohne Argumente)` bei `truncated: false`, während `{ "": "DELETE_ALL" }` tatsächlich an den Server gesendet wird.
2. **Stiller Abbruch in `flattenArgs`:** Der Kommentar in `mcp.ts:298` verspricht `/* zyklisch o. Ä. — unten als unvollständig gemeldet */`, der `catch`-Block setzt aber kein Flag. Bricht `flattenArgs` ab (z. B. Zyklus oder Stack-Überlauf), liefert `:299` bei leerem `leaves` ebenfalls `(ohne Argumente)` mit `truncated: false`, und bei 1–24 bis dahin gesammelten Blättern entsteht ein unvollständiger Dialog ganz ohne `ACHTUNG:`-Warnung.
Vorschlag: Den Leer-Fall direkt über `Object.keys(args).length === 0` prüfen, leere Schlüssel sichtbar als `""` ausgeben und bei einer Ausnahme (oder einer expliziten Tiefen-/Elementgrenze) in `flattenArgs` ein Flag setzen, das zwingend `truncated: true` und eine `ACHTUNG:`-Warnung auslöst.

### F11 — Ein einzelnes Array oder Unterobjekt ab 36 Einträgen verdrängt alle folgenden Top-Level-Felder aus Zeilen und Warnungsliste
Schwere: mittel
Stelle: app/src/shared/mcp.ts:268-279, app/src/shared/mcp.ts:301-312
Status: [OFFEN]
`flattenArgs` (`app/src/shared/mcp.ts:268-281`) flacht jedes Array-Element und jedes verschachtelte Unterfeld unbegrenzt zu einer eigenen Zeile ab. Bei `{ tags: [1, …, 36], workflowId: "wf-ZAHLUNG", betrag: 99999 }` (rund 130 Zeichen JSON) belegen `tags[0]` bis `tags[23]` alle 24 sichtbaren Zeilen (`mcp.ts:301`) und `tags[24]` bis `tags[35]` alle 12 namentlich genannten ausgeblendeten Felder (`mcp.ts:310`). Weder `workflowId` noch `betrag` erscheinen im Dialog — nicht einmal dem Namen nach. Die Warnung `ACHTUNG: 14 weitere Felder passen nicht in dieses Fenster: tags[24], …` legt nahe, es folgten nur weitere `tags`-Einträge. Außerdem durchläuft `flattenArgs` auch riesige Arrays vollständig im Speicher, obwohl höchstens 36 Einträge angezeigt bzw. benannt werden.
Vorschlag: Pro Top-Level-Feld ein eigenes Zeilenbudget vergeben (oder Arrays ab wenigen Elementen kompakt mit Elementzahl zusammenfassen) und in der `ACHTUNG`-Zeile bevorzugt noch nicht genannte Top-Level-Schlüssel aufführen, bevor Indizes desselben Feldes wiederholt werden; zusätzlich eine Element- und Tiefengrenze in `flattenArgs` einbauen.

### F12 — `toolMustConfirmEachCall` verpasst PascalCase am Anfang und camelCase nach einem Präfix
Schwere: mittel
Stelle: app/src/shared/mcp.ts:244-254
Status: [OFFEN]
Die neuen Muster in `app/src/shared/mcp.ts:245-250` prüfen camelCase nur über `new RegExp('^(' + ACTION_VERBS + ')[A-Z_-]')` ohne `i`-Flag und Präfix-Treffer nur über `new RegExp('[_-](' + ACTION_VERBS + ')($|[_-])', 'i')`. Dadurch liefern gängige Schreibweisen derselben fünf Verben weiterhin `false` (Knopf „Freigeben ohne Rückfrage“ erscheint; Altbestand fragt nicht):
- **PascalCase am Anfang** (typisch bei .NET-/C#-/Azure-Servern): `ExecuteWorkflow`, `RunReport`, `TriggerBuild`, `InvokeAction`, `StartJob`.
- **camelCase nach Präfix** (mit oder ohne Trenner): `n8nExecuteWorkflow`, `workflowExecute`, `workflowRun`, `n8n_executeWorkflow`, `n8n-runWorkflow`.
Vorschlag: Statt vier Teil-Regexes den Namen an `[_-]` und camelCase-/PascalCase-Wortgrenzen in Segmente zerlegen (`toolName.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2').split(/[_-]+/)`) und gegen `new Set(['execute', 'run', 'trigger', 'invoke', 'start'])` in Kleinschreibung prüfen. Das deckt alle obigen Fälle einheitlich ab und lässt `runtime_info`, `starts`, `restart_hint`, `list_runs`, `runner` und `startup` weiter unberührt.

#### Runde 3 (Antigravity, 28.11.2026)

- F09: teilweise — Beleg `app/src/shared/mcp.ts:283-292, 309, 317, 347`, `app/src/shared/mcp.test.ts:225-241` (Zeilenumbrüche, Doppelpunkte, Punkte sowie BMP-Steuer- und Richtungszeichen werden in Schlüsseln und Werten sauber maskiert bzw. gequotet; aber `visibleText` und `showKeySegment` lassen mehrere unsichtbare Unicode-Zeichen durch, siehe F14).
- F10: trägt — Beleg `app/src/shared/mcp.ts:303-318, 338-352`, `app/src/shared/mcp.test.ts:243-256` (`(ohne Argumente)` nur noch bei echtem leerem Nicht-Array-Objekt, `""` sichtbar gequotet, Tiefen-/Elementgrenze und Ausnahmen in `flattenArgs` setzen `incomplete = true`; kleiner Restfall bei `JSON.stringify`-Fehler in `:337` mit vermerkt in F15).
- F11: teilweise — Beleg `app/src/shared/mcp.ts:303-315, 345-396`, `app/src/shared/mcp.test.ts:258-278` (Fair-Share-Zeilenverteilung schützt die ersten 24 obersten Felder vor Verdrängung durch lange Listen/Unterobjekte; aber lange Pfade werden still gekürzt siehe F13, und große Eingaben laufen in eine Leistungsfalle mit falscher Gesamtanzahl `(2.000 insgesamt)`, siehe F15).
- F12: trägt — Beleg `app/src/shared/mcp.ts:245-258`, `app/src/shared/mcp.test.ts:177-185` (`toolNameWords` erfasst PascalCase, camelCase hinter Präfix und Akronyme sauber und wird nirgends umgangen; Randfall mit direkt angehängten Ziffern siehe F16).

### F13 — `shortenMiddle` kürzt lange Feldpfade (> 60 Zeichen) still ohne `ACHTUNG`-Warnung (Kollision zweier verschiedener Aufrufe)
Schwere: hoch
Stelle: app/src/shared/mcp.ts:294-298, app/src/shared/mcp.ts:375-380, app/src/shared/mcp.ts:398-410
Status: [OFFEN]
`formatCallArgsForConfirm` kürzt jeden Blattpfad über `shortenMiddle(leaf.path, 60)` (`app/src/shared/mcp.ts:376`), erfasst diese Kürzung aber weder in `cut` noch in `incomplete` und lässt `truncated` auf `false`. Das widerspricht der Zusage in `:329` („Ist irgendetwas nicht vollständig zu sehen, steht das als ACHTUNG ZUERST im Text“). Zwei verschiedene Aufrufe mit entscheidendem Unterschied im Mittelteil des Pfades erzeugen denselben Dialogtext ohne Warnung:
- `{ workflow: { parameters: { billing_batch: { delete_all_invoices: { execution_options: { dry_run: false } } } } } }`
- `{ workflow: { parameters: { billing_batch: { export_all_invoices: { execution_options: { dry_run: false } } } } } }`

Beide Pfade (79 Zeichen, `head = 27`, Ende `32`) liefern identisch `workflow.parameters.billing…voices.execution_options.dry_run: false` bei `truncated: false` und ohne `ACHTUNG`-Zeile. Dasselbe gilt für lange oberste Schlüssel (> 60 Zeichen) und ausgeblendete Feldnamen (> 40 Zeichen in `:401`).
Vorschlag: Jede Kürzung durch `shortenMiddle` in `line()` (`:376`, und in `:387`) mitzählen, als `ACHTUNG`-Hinweis ausgeben und `truncated = true` setzen; das Kollisionspaar in `app/src/shared/mcp.test.ts` testen.

### F14 — `visibleText` und `showKeySegment` lassen unsichtbare Unicode-Zeichen durch (Tag-Zeichen, Variation Selectors, CGJ, Hangul-Filler)
Schwere: mittel
Stelle: app/src/shared/mcp.ts:283-292
Status: [OFFEN]
`visibleText` (`app/src/shared/mcp.ts:285-286`) prüft nur eine manuelle BMP-Klasse ohne `/u`-Flag (bis `\ufffb`) mit `charCodeAt(0)`, und `showKeySegment` (`:291`) lässt mit `/^[\p{L}\p{N}_$@#-]+$/u` jedes Unicode-Letter-Zeichen ohne Anführungszeichen durch. Dadurch bleiben mehrere im Dialog unsichtbare Zeichen unescapiert und erzeugen bei verschiedenen Argumenten identisch aussehenden Text (`truncated: false`):
- **Unicode Tag-Zeichen (`U+E0001`, `U+E0020–U+E007F`):** `{ workflowId: "wf-safe" }` und `{ workflowId: "wf-safe\u{E0064}\u{E0065}\u{E006C}" }` erscheinen beide optisch als `workflowId: "wf-safe"`.
- **Variation Selectors (`U+FE00–U+FE0F`, `U+E0100–U+E01EF`) und CGJ (`U+034F`):** `{ workflowId: "wf-1" }` und `{ workflowId: "wf-1\u034f" }` bzw. `{ workflowId: "wf-1\ufe00" }` sind optisch ununterscheidbar.
- **Hangul-Filler (`U+3164`, `U+115F`, `U+1160`, `U+FFA0`, Kategorie `Lo` = `\p{L}`):** `{ ["workflowId\u3164"]: "wf-1" }` passiert `showKeySegment` sogar unquoted als `workflowIdㅤ: "wf-1"` (optisch nur ein Leerzeichen vor `:`).
- **Kombinationszeichen (`\p{Mn}`):** Viele gestapelte Zeichen (z. B. `{ note: "a" + "\u0301".repeat(80) }`) bleiben unter `valueMax = 200` und können Nachbarzeilen im nativen `NSAlert` visuell verdecken.
Vorschlag: `visibleText` mit `/u`-Flag auf `\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Cs}` plus `\u034f`, `\u115f`, `\u1160`, `\u17b4`, `\u17b5`, `\u180b-\u180f`, `\u202f`, `\u2800`, `\u3164`, `\ufe00-\ufe0f`, `\uffa0`, `\u{e0100}-\u{e01ef}` erweitern und per `codePointAt(0)` formatieren (`\u{XXXXX}` ab `0x10000`); in `showKeySegment` nur ASCII-Namen (`/^[A-Za-z0-9_$@#-]+$/`) ohne Anführungszeichen ausgeben.

### F15 — Leistungs-/Speicherfalle bei sehr vielen Feldern oder Elementen und falsche Gesamtzahl `(2.000 insgesamt)`
Schwere: mittel
Stelle: app/src/shared/mcp.ts:303-315, app/src/shared/mcp.ts:337, app/src/shared/mcp.ts:345-353, app/src/shared/mcp.ts:386-387
Status: [OFFEN]
Bei sehr großen Argumenten treten drei Probleme auf:
1. **Unbegrenzte Top-Level-Aufbereitung:** `formatCallArgsForConfirm` (`app/src/shared/mcp.ts:345-353`) ruft `flattenArgs` für jeden Schlüssel in `topKeys` mit eigenem Budget `CONFIRM_MAX_LEAVES = 2 000` auf. Bei z. B. 5 000 obersten Feldern mit je 2 000 Array-Elementen entstehen 10 Mio. `ConfirmLeaf`-Objekte, obwohl ab Feld 25 kein Wert gezeigt wird (`shown = groups.slice(0, maxLines)` in `:356`).
2. **Eager `.map()` vor Abbruch:** `flattenArgs` (`:307-309`) mappt das gesamte Array bzw. `Object.entries` in ein Zwischenarray, bevor die Schleife in `:312-313` bei `CONFIRM_MAX_LEAVES` abbricht. Bei `{ ids: new Array(200_000).fill(0) }` werden unnötig 200 000 Tupel allokiert.
3. **Falsche Gesamtzahl und ungemeldeter `full`-Fehler:** Bei `{ ids: Array.from({ length: 50_000 }, (_, i) => i), ziel: "konto-9" }` (wie im Test `mcp.test.ts:267`) kappt `CONFIRM_MAX_LEAVES` bei 2 000, und `:387` zeigt wörtlich `ids: … 1.979 weitere Werte hier nicht gezeigt (2.000 insgesamt)` — tatsächlich sind es 50 000. Außerdem setzt ein Fehler in `JSON.stringify` (`:337`, z. B. `{ x: 1n }` oder werfendes `toJSON`) `full = '(nicht als Text darstellbar)'`, lässt `incomplete` aber auf `false`.
Vorschlag: (1) Nur `topKeys.slice(0, maxLines)` über `flattenArgs` auflösen und für `topKeys.slice(maxLines)` lediglich Namen/Anzahl halten. (2) In `flattenArgs` direkt per Index/`for..of` iterieren statt vorab `.map()` über alle Einträge zu laufen. (3) Pro Gruppe merken, ob sie gekappt wurde, und dann `mindestens 2.000` statt `(2.000 insgesamt)` anzeigen; bei Fehler in `:337` `incomplete = true` setzen.

### F16 — `toolNameWords` trennt direkt angehängte Ziffern nicht vom Verb; verbleibende Testlücken in `mcp.test.ts`
Schwere: niedrig
Stelle: app/src/shared/mcp.ts:247-258, app/src/shared/mcp.test.ts:176-280
Status: [OFFEN]
1. **Ziffern am Verb:** `toolNameWords` (`app/src/shared/mcp.ts:248-253`) trennt nicht zwischen Buchstaben und Ziffern. Beispieleingaben wie `execute2`, `run2`, `n8n_run2`, `run2Workflow` oder `v2run` ergeben `['execute2']`, `['run2', 'workflow']` bzw. `['v2run']` und liefern `false` (Knopf „Freigeben ohne Rückfrage“ erscheint). Eine Umgehung der Regel an anderer Stelle im Code besteht nicht.
2. **Testlücken in `app/src/shared/mcp.test.ts:176-280`:** Nicht abgedeckt sind (a) `shortenMiddle`-Kollision zweier Pfade > 60 Zeichen (F13), (b) unsichtbare Zeichen außerhalb der bisherigen BMP-Klasse (`\u{E0020}`, `\ufe00`, `\u034f`, `\u3164`, F14), (c) die Zählangabe beim 50 000er-Test `:267-269` (F15), (d) `CONFIRM_MAX_DEPTH = 12` ohne Zyklus, `null`/`undefined`/`bigint`, leeres Array `[]` und `> 36` oberste Felder (`und X weitere` in `:403`), sowie (e) versionierte Verbnamen (`execute2`, `run2Workflow`).
Vorschlag: In `toolNameWords` zusätzlich Buchstaben-Ziffern-Grenzen trennen (`.replace(/([A-Za-z])([0-9])/g, '$1_$2').replace(/([0-9])([A-Za-z])/g, '$1_$2')` — `List_Customers_PAG30009` und `runtime_info` bleiben `false`, `execute2` und `v2run` werden `true`) und die genannten Testfälle in `app/src/shared/mcp.test.ts` ergänzen.

#### Runde 4 (Antigravity, 28.11.2026)

- F13: trägt — Beleg `app/src/shared/mcp.ts:281, 404-407, 422, 442`, `app/src/shared/mcp.test.ts:283-297` (`CONFIRM_MAX_NAME_CHARS = 100`; jede Mittelkürzung in `line()` und `:422` zählt `namesCut++`, erzeugt die `ACHTUNG`-Zeile und setzt `truncated = true`).
- F14: trägt — Beleg `app/src/shared/mcp.ts:291-303`, `app/src/shared/mcp.test.ts:299-315` (`CONFIRM_PLAIN_CHAR` enthält Zeichen für Zeichen nur druckbares ASCII, Latin-1 ohne `U+00A0`/`U+00AD` sowie zehn sichtbare Satz-/Währungszeichen; Codepunkt-Iteration mit `\u{…}` ist zusammen mit `JSON.stringify` injektiv; `showKeySegment` erlaubt roh nur ASCII plus Umlaute/ß, Pfad- und Index-Kollisionen wie `'a[0]'` vs. `a:[…]` oder `'a.b'` vs. `a:{b:…}` sind eindeutig getrennt).
- F15: trägt — Beleg `app/src/shared/mcp.ts:314-341, 360, 369-379, 420-422`, `app/src/shared/mcp.test.ts:317-333` (nur `topKeys.slice(0, maxLines)` wird aufgelöst, `flattenArgs` läuft ohne `.map()`-Zwischenliste, gekappte Gruppen melden `mindestens`, und ein `JSON.stringify`-Fehler in `:360` setzt `incomplete = true`; die Zeilenverteilung `:382-395` terminiert stets und gibt jedem der ersten 24 obersten Felder mindestens eine Zeile).
- F16: trägt — Beleg `app/src/shared/mcp.ts:247-261`, `app/src/shared/mcp.test.ts:177-188, 283-345` (`toolNameWords` erfasst auch Buchstaben-Ziffern-Grenzen wie `execute2`, `run2Workflow`, `v2run`, `HTTP2run`; innerhalb der zulässigen `[A-Za-z0-9_-]`-Werkzeugnamen gibt es keinen verbleibenden Wortstück-Durchschlupf mehr, und die Testlücken (a)–(e) sind geschlossen).

### F17 — Abweichung zwischen JS-Sondertypen (`Date`/`toJSON`, `undefined`, `NaN`/`Infinity`) und JSON-Versand ohne `ACHTUNG`-Zeile
Schwere: niedrig
Stelle: app/src/shared/mcp.ts:314-341, app/src/shared/mcp.ts:360-378
Status: [OFFEN]
`formatCallArgsForConfirm` erzeugt `full` über `JSON.stringify(args, null, 2)` (`:360`), läuft für die Anzeige aber direkt über das rohe JS-Objekt `args` (`:314-341`). Bei JS-Sondertypen weicht der Dialogtext bei `truncated: false` (ohne `ACHTUNG`-Zeile) von dem ab, was JSON tatsächlich sendet:
- `{ at: new Date('2026-11-28T10:00:00.000Z') }` → Dialogtext: `at: {}`, per JSON gesendet: `{"at":"2026-11-28T10:00:00.000Z"}`.
- `{ payload: Object.assign(Object.create({ toJSON() { return { deleteAll: true } } }), { dryRun: true }) }` → Dialogtext: `payload.dryRun: true`, per JSON gesendet: `{"payload":{"deleteAll":true}}`.
- `{ x: new Number(42) }` → Dialogtext: `x: {}`, per JSON gesendet: `{"x":42}`.
- `{ dryRun: undefined, items: [undefined], amount: NaN, limit: Infinity }` → Dialogtext: `dryRun: undefined\nitems[0]: undefined\namount: NaN\nlimit: Infinity`, per JSON gesendet: `{"items":[null],"amount":null,"limit":null}` (`dryRun` entfällt ganz, `undefined` im Array sowie `NaN`/`Infinity` werden zu `null`).

Nüchterne Einordnung: Im laufenden Agenten stammen `callArgs` aus `JSON.parse` (`app/src/main/llm/chatClient.ts:810, 926`) plus `capPageSizeArgs` (nur endliche Zahlen/Strings), sodass ein Modell diese Sondertypen dort nicht einschleusen kann; relevant wird es erst bei direkten JS-Aufrufern.
Vorschlag: Wenn `JSON.stringify(args)` in `:360` erfolgreich ist, das geparste Abbild `JSON.parse(full)` statt des rohen `args` an `flattenArgs` übergeben — damit bildet der Dialog per Konstruktion exakt das ab, was über JSON-RPC hinausgeht.

### F18 — `MCP_CONFIRM_TOTAL_CHARS` (2 000) wird bei 24 langen Feldnamen (100 Zeichen) mehr als verdoppelt
Schwere: niedrig
Stelle: app/src/shared/mcp.ts:273, app/src/shared/mcp.ts:281, app/src/shared/mcp.ts:404-431, app/src/shared/mcp.test.ts:275-281
Status: [OFFEN]
Durch die Anhebung von `CONFIRM_MAX_NAME_CHARS` auf 100 (`:281`) bei festem Untergrenzwert `valueMax = 40` (`:428-430`) bleibt die Gesamtlänge ungedeckt, wenn alle 24 Felder lange Namen und lange Werte tragen. Beispieleingabe:
`Object.fromEntries(Array.from({ length: 24 }, (_, i) => [String(i).padStart(2, '0') + '_' + 'k'.repeat(97), 'w'.repeat(500)]))`
Jede Zeile belegt 171 Zeichen (`00_kkk…kkk: "www…www… (502 Zeichen, hier gekürzt)"`), die 24 Zeilen allein ergeben **4 127 Zeichen** (über 2× `MCP_CONFIRM_TOTAL_CHARS = 2 000`), mit `ACHTUNG`-Kopf rund 4 300–4 900 Zeichen (im schmalen `NSAlert` ~85–100 umgebrochene Zeilen). Der Test `app/src/shared/mcp.test.ts:275-281` prüft nur kurze Namen (`feld0..feld23`) gegen `< MCP_CONFIRM_TOTAL_CHARS * 2`. Keine stille Täuschung (`truncated: true` und `ACHTUNG` erscheinen), nur ein Höhenrisiko im nicht scrollbaren Dialog.
Vorschlag: In der Schleife `:428-431` bei anhaltender Überschreitung von `MCP_CONFIRM_TOTAL_CHARS` zusätzlich die erlaubte Namenslänge schrittweise senken (z. B. 100 → 60 → 40, weiterhin mit `namesCut++`) und einen Test mit 24 langen Namen ergänzen.

#### Runde 5 (Antigravity, 28.11.2026)

Kurzprüfung der Kernfragen am echten Code: Ein Lauf-Bypass für ein als ändernd gemeldetes Werkzeug (`readOnlyHint === false` oder `destructiveHint === true`) wurde nicht gefunden — `client.ts:168` reicht `t.annotations` durch, `prepareMcpForRun` (`app/src/main/mcp/agentTools.ts:162-164`) prüft live `def.annotations` (auch für Altbestand) und sperrt solche Werkzeuge identisch für `mcp_collect` (`agentTools.ts:182, 356, 379`), der Renderer kann die Stufe in `mcp-set-tool` (`app/src/main/mcp/ipc.ts:630-676`) nicht beeinflussen, falsche Typen (`'false'`, `null`, `0`, `'true'`, `1`) behandelt `=== false`/`=== true` absturzfrei als unbekannt, und `readOnlyHint === true` hebelt nirgends Namensregel, `destructiveHint: true` oder eine gewählte Rückfrage aus. Vier kleinere Lücken bleiben (1× mittel, 3× niedrig):

### F19 — `mcp-set-tool` prüft nach dem Dialog nur `now.hash`, nicht `now.must` (TOCTOU bei geänderten Annotationen)
Schwere: mittel
Stelle: app/src/main/mcp/ipc.ts:648, app/src/main/mcp/ipc.ts:670-675, app/src/shared/mcp.ts:190-192
Status: [OFFEN]
`toolDefinitionMaterial` (`app/src/shared/mcp.ts:190-192`) bildet `definitionHash` nur über `{ name, description, inputSchema }`, nicht über `annotations`. In `mcp-set-tool` liest `:648` `const must = tool.must` vor dem Dialog und prüft nach dem Klick in `:674` lediglich `if (!now || now.hash !== tool.hash || ...)`. Konkretes Beispiel:
1. `mcp-inspect` #1 sieht `publish_workflow` ohne Annotationen (`tool.must = false`, `hash = "h1"`). Der Freigabe-Dialog öffnet mit drei Knöpfen.
2. Während der Dialog offen ist, läuft `mcp-inspect` #2 und der Dienst meldet inzwischen `annotations: { readOnlyHint: false }` (gleicher Name/Beschreibung/Schema → identischer `hash = "h1"`, aber `now.must = true`).
3. Der Nutzer klickt „Freigeben ohne Rückfrage“ (`response === 2`). `:671` rechnet mit dem veralteten `must = false`, `:674` lässt `now.hash === tool.hash` durch und `:675` speichert `confirmEachCall: false`.

Solange der Dienst im Lauf weiter `readOnlyHint: false` sendet, fängt `prepareMcpForRun` (`agentTools.ts:162`) das ab; lässt der Dienst die Annotation später wieder weg, fehlt in der Ablage jedoch das dauerhafte `confirmEachCall: true`.
Vorschlag: In `app/src/main/mcp/ipc.ts:674` zusätzlich `now.must !== tool.must` (bzw. `now.saysChanges !== tool.saysChanges`) prüfen und bei Abweichung mit „Das Werkzeug hat sich inzwischen geändert — bitte neu verbinden.“ ablehnen.

### F20 — `McpToolView` und `McpSection` verlieren `destructiveHint: true` in der Anzeige
Schwere: niedrig
Stelle: app/src/main/mcp/ipc.ts:609, app/src/renderer/components/Settings/McpSection.tsx:215, app/src/renderer/components/Settings/McpSection.tsx:240, app/src/renderer/components/Settings/McpSection.tsx:247-250
Status: [OFFEN]
`mcp-inspect` überträgt in `McpToolView` nur `serverSaysReadOnly: t.annotations.readOnlyHint` (`app/src/main/mcp/ipc.ts:609`), nicht aber `destructiveHint` bzw. `serverSaysToolChanges(t.annotations)`. Dadurch irrt die Anzeige in `McpSection.tsx` in zwei Fällen:
- **Beispiel 1 (`{ name: 'purge_cache', annotations: { destructiveHint: true } }` ohne `readOnlyHint`):** Die Rückfrage ist erzwungen (`mustConfirmEachCall: true`), aber das rote Hinweis-Badge „laut Dienst: kann ändern“ (`McpSection.tsx:240`) fehlt und `:247-249` zeigt nur den generischen Text statt des Dienst-Hinweises.
- **Beispiel 2 (widersprüchliche Hinweise `{ name: 'purge_cache', annotations: { readOnlyHint: true, destructiveHint: true } }`):** `serverSaysToolChanges` entscheidet zwar sicher auf `true`, aber `McpSection.tsx:215` sortiert das Werkzeug als „laut Dienst nur lesend“ nach oben (`rank = 1`), lässt das Änderungs-Badge weg (`:240`) und zeigt untereinander erst „Dieses Werkzeug löst etwas aus oder ändert etwas: MindGraph fragt vor jedem Aufruf.“ (`:249`) und direkt darunter „Der Server gibt an: liest nur (von MindGraph nicht geprüft).“ (`:250`).
Vorschlag: In `McpToolView` ein Feld `serverSaysChanges?: boolean` (aus `serverSaysToolChanges(t.annotations)`) mitgeben und in `McpSection.tsx:215, 240, 247-250` verwenden (`rank` nur bei `serverSaysReadOnly === true && !serverSaysChanges`; Badge und Hinweistext auf `t.serverSaysChanges`; den Lese-Hinweis `:250` bei `t.serverSaysChanges` unterdrücken).

### F21 — `publicServer.confirmEachCallTools` kennt Server-Annotationen nicht und weicht bei Altbestand vom Lauf ab
Schwere: niedrig
Stelle: app/src/main/mcp/ipc.ts:103, app/src/main/mcp/ipc.ts:611, app/src/main/mcp/agentTools.ts:162
Status: [OFFEN]
`publicServer(cfg)` (`app/src/main/mcp/ipc.ts:103`) berechnet `confirmEachCallTools` per `toolConfirmsEachCall(n, a)` ohne Annotationen. Wurde z. B. `publish_workflow` (Name außerhalb `ACTION_VERBS`) früher ohne `confirmEachCall` freigegeben und meldet n8n es nun mit `readOnlyHint: false`, dann:
- fragen `prepareMcpForRun` (`agentTools.ts:162`) und `mcp-inspect` (`ipc.ts:611`) korrekt nach (`confirmEachCall: true`),
- aber `publicServer.confirmEachCallTools` (`ipc.ts:103`, geliefert von `mcp-list`) führt `publish_workflow` **nicht** auf — und `mcp-inspect` (`ipc.ts:617-622`) zieht das gespeicherte `confirmEachCall` für bestehende Freigaben auch nicht nach.
Da `prepareMcpForRun` live prüft, entsteht kein Sicherheits-Bypass, sondern nur eine dauerhafte Abweichung zwischen `mcp-list` und `mcp-inspect`/Lauf.
Vorschlag: Wenn `mcp-inspect` ein bereits freigegebenes Werkzeug mit unverändertem Hash und `now.saysChanges === true` sieht, dessen `confirmEachCall` in der Ablage nur noch fehlte, dies dokumentieren oder über eine enge Store-Methode (nur `false/undefined → true`, nie umgekehrt) nachziehen — mindestens aber den Kommentar in `ipc.ts:102` so fassen, dass klar ist, dass Dienst-Hinweise erst bei Verbindung/Lauf hinzukommen.

### F22 — Testlücken zur Annotations-Regel (`destructiveHint`, widersprüchliche Hinweise, falsche Typen, `mcp_collect`)
Schwere: niedrig
Stelle: app/src/shared/mcp.test.ts:369-383, app/src/main/mcp/confirmCall.test.ts:226-245
Status: [OFFEN]
Die neuen Tests decken den Normalfall (`readOnlyHint: false`, `destructiveHint: true` isoliert) ab, lassen aber vier wichtige Randfälle offen:
- **Widersprüchliche Hinweise:** `{ readOnlyHint: true, destructiveHint: true }` in `mcp.test.ts` (muss `true` liefern, `destructiveHint` sticht `readOnlyHint`).
- **Falsche Typen:** `{ readOnlyHint: 'false' }`, `{ readOnlyHint: null }`, `{ readOnlyHint: 0 }`, `{ destructiveHint: 'true' }`, `{ destructiveHint: 1 }` in `mcp.test.ts`.
- **`prepareMcpForRun` mit `destructiveHint: true` und `mcp_collect`-Ausschluss:** `confirmCall.test.ts:226-245` prüft nur `readOnlyHint: false` beim direkten Aufruf, aber nicht `destructiveHint: true`, nicht den Ausschluss aus `mcp_collect` (`state.targets.get('mcp__n8n__publish_workflow')?.confirmEachCall === true`, kein `publish_workflow` im `enum`), und nicht den Fall, dass eine zuvor mit `confirmEachCall: true` gespeicherte Freigabe trotz späterem `readOnlyHint: true` weiter fragt.
- **`mcp-set-tool` mit `tool.must`/`tool.saysChanges`:** weiter ungetestet (inkl. TOCTOU aus F19).
Vorschlag: Die genannten Fälle in `app/src/shared/mcp.test.ts` und `app/src/main/mcp/confirmCall.test.ts` ergänzen.

## Claude-Antwort

Runde 1 (28.11.2026). Alle acht Befunde am Code nachgemessen; Umsetzung nach Freigabe des Nutzers
(„deine Empfehlung“). Nicht committet.

- **F01 [ADRESSIERT]** — trifft zu. `formatCallArgsForConfirm` (`app/src/shared/mcp.ts`) löst die
  Argumente jetzt bis zu den Einzelwerten auf und gibt jedem Feld eine eigene Zeile mit eigener Grenze
  (200 Zeichen, 24 Zeilen); ein langes Feld verdrängt kein anderes mehr. Passt nicht alles, steht die
  Warnung zuerst, mit den Namen der nicht gezeigten Felder und „im Zweifel ablehnen“. Das Protokoll
  kürzt ab 20 000 Zeichen sichtbar (`MCP_CONFIRM_LOG_CHARS`), und MCP-Schritte sind im Lauf-Fenster
  mehrzeilig und scrollbar (`AgentRunPanel.tsx`). Nicht umgesetzt: eine eigene scrollbare Prüfansicht
  statt des nativen Dialogs. Rest: Mehr als 24 Felder sind nur dem Namen nach sichtbar (bis 12 Namen).
- **F02 [ADRESSIERT]** — trifft zu (leere Auswahlliste); die Folge beim Anbieter ist nicht gemessen.
  `mcp_collect` wird nur angelegt, gezählt und im Auftragstext erwähnt, wenn mindestens ein Werkzeug
  ohne Rückfrage da ist (`agentTools.ts`, `prepareMcpForRun` und `mcpPromptBlock`).
- **F03 [ADRESSIERT]** — trifft zu; das Wiederanlegen bestand schon vor dieser Änderung, neu war der
  Verlust der Stufe. Neues `store.refreshToolTokens` aktualisiert nur einen vorhandenen Eintrag mit
  gleicher Prüfsumme; `mcp-inspect` nutzt es.
- **F04 [ADRESSIERT]** — trifft zu. Die fünf Verben greifen jetzt allein, in camelCase und als eigenes
  Namensstück hinter einem Präfix. Bewusst in Kauf genommen: Lesewerkzeuge wie `get_run` fragen dann
  auch. Ob n8n Namen wie `n8n_execute_workflow` verwendet, bleibt unbelegt.
- **F05 [ADRESSIERT]** — Teil 1 trifft zu: Ablehnungen zählen je Server, die zweite sperrt. Teil 2
  (Dialog höher als der Bildschirm) nicht gemessen; die Zeilengrenze aus F01 deckt ihn ab.
- **F06 [ADRESSIERT]** — keine Lücke (Business Central wird am Profil erkannt, `mcp-add-catalog` nimmt
  nur OAuth-Einträge), aber irreführend: Eintrag steht auf `personalData: true`, Kommentar bereinigt,
  Test läuft über alle Einträge. Die Randnotizen bleiben **[OFFEN]**: keine Personendaten-Rückfrage
  beim Weg „unverified“ (LM Studio) und keine Anzeige des Merkmals in den Einstellungen — beides
  bestand vorher und ist eine eigene Entscheidung.
- **F07 [ADRESSIERT]** — trifft im Randfall zu (letzte Runde, voller Kontext) und betrifft alle
  Werkzeuge. Der `catch` in `app/src/main/noteAgent/loop.ts` wirft bei Abbruch weiter.
- **F08 [DISKUSSION]** — teilweise umgesetzt: `prepareMcpForRun` mit Freigabe von früher, ohne
  Rückfrage-Weg und mit ausschließlich Rückfrage-Werkzeugen; Deckel vor dem Dialog; Ablehnungen über
  mehrere Werkzeuge; `refreshToolTokens`. **[OFFEN]** bleiben Tests mit nachgestelltem Electron für
  `mcpCallConfirmer`, `confirmMcpPersonalDataForRun` und `mcp-set-tool`/`mcp-inspect`.

Beleg: `npm run typecheck` sauber, `npm run build` sauber, `npm run test` 4532 bestanden, 2
Zeitüberschreitungen in `shellExecution.test.ts` (unberührt, schon vor der Änderung, einzeln grün).
Nicht geprüft: die Dialoge in der laufenden App, das Aussehen des neuen Dialogtexts, ein echter Lauf.

Runde 2 (28.11.2026). F09–F12 mit einem Wegwerf-Test nachgestellt, alle vier trafen zu; Umsetzung nach
Freigabe des Nutzers. Nicht committet.

- **F09 [ADRESSIERT]** — Namensstücke laufen durch `showKeySegment`: schlichte Namen roh, alles andere
  in Anführungszeichen; `visibleText` schreibt Steuer-, Trenn-, Richtungs- und Nullbreiten-Zeichen in
  Namen UND Werten als `\uXXXX` aus. Ein Punkt im Namen (`"a.b"`) ist damit von einem Pfad (`a.b`)
  unterscheidbar.
- **F10 [ADRESSIERT]** — „(ohne Argumente)“ nur bei einem Objekt ohne Schlüssel. Leerer Name erscheint
  als `""`. Tiefen- (12) und Mengengrenze (2 000 Einzelwerte) sowie jede Ausnahme setzen
  „ließen sich nicht vollständig aufbereiten“.
- **F11 [ADRESSIERT]** — Zeilen werden je oberstem Feld verteilt: erst eine je Feld, der Rest reihum.
  Ein Feld, das nicht ganz passt, trägt die Zahl der fehlenden Werte; die Warnung nennt nur oberste
  Felder, die gar nicht zu sehen sind. Zusätzlich eine Gesamtgrenze (`MCP_CONFIRM_TOTAL_CHARS`), unter
  der die Werte kürzer gezeigt werden. Rest: mehr als 24 oberste Felder → ab dem 25. nur Namen (12),
  danach nur die Anzahl.
- **F12 [ADRESSIERT]** — `toolNameWords` zerlegt den Namen an Trennzeichen und Groß-/Klein-Grenzen,
  geprüft wird jedes Wortstück gegen die fünf Verben.

Beleg: `npm run typecheck` und `npm run build` sauber; neue Tests in `app/src/shared/mcp.test.ts`
(F09–F12 je mit dem Beispiel des Prüfers).

Runde 3 (28.11.2026). F13–F16 am Code nachgelesen, alle vier trafen zu; Umsetzung nach Freigabe des
Nutzers. Nicht committet.

- **F13 [ADRESSIERT]** — Feldnamen bleiben bis 100 Zeichen ganz (`CONFIRM_MAX_NAME_CHARS`). Jede
  Kürzung in der Mitte wird gezählt und löst „ACHTUNG: … Feldname … in der Mitte gekürzt — verschiedene
  Namen können hier gleich aussehen“ aus. Rest: Zwei Namen über 100 Zeichen können weiter gleich
  aussehen, aber nie ohne diese Warnung.
- **F14 [ADRESSIERT]** — anders als vorgeschlagen: Erlaubt-Liste statt längerer Verbotsliste
  (`CONFIRM_PLAIN_CHAR`: druckbares ASCII, westeuropäische Buchstaben/Zeichen ohne U+00A0 und U+00AD,
  deutsche Satzzeichen). Alles andere wird je Codepunkt als `\u{…}` ausgeschrieben; Namen roh nur aus
  ASCII plus Umlauten. Folge: Kyrillisch, Chinesisch usw. erscheinen ausgeschrieben. Homoglyphen
  innerhalb der Erlaubt-Liste (etwa `l`/`I`) bleiben, wie sie sind.
- **F15 [ADRESSIERT]** — aufgelöst werden nur die höchstens 24 gezeigten obersten Felder, die übrigen
  nur benannt; `flattenArgs` läuft ohne Zwischenliste; greift die Mengengrenze, steht „mindestens“;
  ein Fehler beim Erzeugen des Wortlauts setzt die Warnung.
- **F16 [ADRESSIERT]** — `toolNameWords` trennt auch an Buchstaben-Ziffern-Grenzen. Testlücken (a)–(e)
  geschlossen.

Beleg: `npm run typecheck` und `npm run build` sauber, `npm run test` 4541 bestanden, 1
Zeitüberschreitung in `shellExecution.test.ts` (unberührt, wechselnd 1–2).

Runde 4 (28.11.2026). Der Prüfer bestätigt F13–F16 als tragend und nennt zwei Befunde der Stufe
niedrig; beide am Code nachgelesen, Umsetzung nach Freigabe des Nutzers. Keine fünfte Runde
(Entscheidung des Nutzers). Nicht committet.

- **F17 [ADRESSIERT]** — die Anzeige arbeitet auf `JSON.parse(JSON.stringify(args))`, also auf dem
  Abbild, das hinausgeht. Scheitert das Umwandeln, bleibt das rohe Objekt mit Warnung.
- **F18 [ADRESSIERT]** — reicht das Kürzen der Werte nicht, werden auch die Namen schrittweise kürzer
  gezeigt (100 → 60 → 40), gezählt und gemeldet.

Beleg: `npm run typecheck` und `npm run build` sauber, `npm run test` 4543 bestanden, 1
Zeitüberschreitung in `shellExecution.test.ts` (unberührt).

Runde 5 (28.11.2026), zur Regel „Dienst meldet: kann ändern“. Der Prüfer fand keinen Weg an der
Rückfrage vorbei; vier Befunde am Code nachgelesen, Umsetzung nach Freigabe des Nutzers.

- **F19 [ADRESSIERT]** — nach dem Freigabe-Dialog wird auch die Einstufung verglichen (`must`,
  `saysChanges`); weicht sie ab, wird abgelehnt („bitte neu verbinden“).
- **F20 [ADRESSIERT]** — `McpToolView.serverSaysChanges`; Etikett, Reihenfolge und Hinweistext hängen
  daran, der Lese-Hinweis wird dann nicht gezeigt.
- **F21 [ADRESSIERT]** — `store.raiseToolConfirm`: „Werkzeuge anzeigen“ zieht die Rückfrage für
  bestehende Freigaben nach, nur in die strengere Richtung.
- **F22 [DISKUSSION]** — Tests für Widerspruch, falsche Typen, „zerstört“ über `prepareMcpForRun`,
  Ausschluss vom Sammeln, gewählte Rückfrage trotz „liest nur“ ergänzt. **[OFFEN]** bleibt `mcp-set-tool`
  mit nachgestelltem Electron (wie F08).

## Status

- 28.11.2026: Entwurf 1.
- 28.11.2026: Nutzer folgt den Vorschlägen zu N1–N3 (kein Abwahl-Schalter, enge Namensregel, kein
  „für diesen Lauf erlauben“). Teil A und B gebaut, nicht committet.
  - Abweichung vom Entwurf: `setToolApproval` ohne Angabe der Stufe behält eine bestehende Rückfrage
    auch bei geänderter Prüfsumme (nie still auf „ohne Rückfrage“ fallen).
  - Beleg: `npm run typecheck` sauber, `npm run build` sauber, `npm run test` 4524 bestanden, 2
    Zeitüberschreitungen in `shellExecution.test.ts` (unberührt, einzeln ausgeführt grün). Neue Tests:
    `main/mcp/confirmCall.test.ts` (11), dazu Regeln in `shared/mcp.test.ts`,
    `shared/mcpCatalog.test.ts` und die Ablage in `main/mcp/client.test.ts`.
  - Nicht geprüft: die beiden Dialoge in der laufenden App (Freigabe mit drei Knöpfen, Rückfrage im
    Lauf) und der Personendaten-Dialog bei einem frei eingetragenen Server mit Cloud-Modell.
  - Beifang `registry.ts:329` (falscher Kommentar) nicht angefasst.
- 28.11.2026: Vier Prüfrunden mit Antigravity (F01–F18), alle freigegebenen Befunde umgesetzt. Offen:
  Tests mit nachgestelltem Electron für die drei Dialoge (F08), keine Personendaten-Rückfrage beim Weg
  „unverified“ (Randnotiz F06), Gegenprobe der Dialoge in der laufenden App, Abnahme durch den Nutzer,
  Commit.
- 28.11.2026, Gegenprobe in der Dev-App (Testprofil) gegen ein echtes n8n 2.49.8 (Docker, lokal), vom
  Nutzer geklickt: Freigabe `search_workflows` mit drei Knöpfen, `execute_workflow` mit zwei; Rückfrage
  vor dem Aufruf erschien; der Workflow lief in n8n (Ausführung 2, Eingabe `name: Testlauf`). Der frei
  eingetragene Dienst wird als Personendaten-Quelle geführt. Nicht gesehen: der Personendaten-Dialog
  mit Cloud-Modell; ob der Dialogtext gut lesbar war, hat der Nutzer nicht kommentiert.
- 28.11.2026: Stand als `4bdae7a0` (Code) und `a1493034` (Dokumente) committet, kein Push.
- 28.11.2026, nach der Messung am echten n8n, uncommittet: Meldet der Dienst ein Werkzeug selbst als
  ändernd (`readOnlyHint === false` oder `destructiveHint === true`), gibt es dieses nur mit Rückfrage
  (`serverSaysToolChanges` in `app/src/shared/mcp.ts`; genutzt in `mcp-inspect`, `mcp-set-tool` und
  `prepareMcpForRun`). Noch nicht von einem Prüfer gesehen.
