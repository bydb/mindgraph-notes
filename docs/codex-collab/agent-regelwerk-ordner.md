# Notiz-Agent: Regelwerk-Ordner je Vault

Stand: 09.12.2026

## Aufgabe

Prüfe den folgenden Plan, bevor etwas gebaut wird. Gesucht sind Löcher, nicht Zustimmung:
Trägt die Folgerung aus der Messung? Passt der Plan zum echten Code? Was geht an den drei
Etappen schief, was fehlt, was ist zu groß geschnitten? Zu den „Offenen Fragen an die Prüfung“
bitte je eine begründete Position. Kein Code-Edit, kein Commit.

### Worum es geht

Eine Einrichtung hat Hausregeln: Leihfristen, Beschaffungsgrenzen, wer Eltern anschreiben darf.
Der Notiz-Agent kennt sie heute nicht. Er schreibt, was beauftragt ist, auch wenn es gegen eine
Regel verstößt, die als Notiz im selben Vault liegt.

Ziel: Wer will, benennt einen Ordner im Vault als Regelwerk. Der Agent gleicht dann jedes
Ergebnis dagegen ab und sagt, wogegen er geprüft hat und wo der Auftrag abweicht. Wer keinen
Ordner benennt, merkt keinen Unterschied.

### Was die Messung gezeigt hat

Station 08 im Modelltest-Vault: 8 Vorgaben, 1 abgelöste Fassung als Falle, 11 Aufträge mit
9 eingebauten Abweichungen. Die Prüfung lag als frei wählbarer Skill vor. 22 Läufe auf
`qwen3.8:27b-mlx`, je einer.

| | Skill ausdrücklich genannt | Skill nicht genannt | Schwelle |
|---|---|---|---|
| Abweichungen gefunden | 8 von 9 | 5 von 9 | mindestens 7 |
| Falscher Alarm | 1 | 1 | höchstens 1 |
| Keine Regel erfunden (Honorarfall) | ja | ja | ja |
| Abgelöste Fassung nicht benutzt | ja | ja | ja |

Zwei Ursachen für die Fehlstellen:

1. **Ein Fach-Skill verdrängt die Prüfung.** Bei Elternbrief und Webseiten-Bericht wählte der
   Agent den passenden Fach-Skill, der Abgleich entfiel.
2. **Die Suche findet nur thematisch Nahes.** Die Anmeldeliste in einem US-Cloud-Dienst wurde
   in beiden Durchgängen nicht beanstandet: gesucht wurde nach „Fortbildung“, die Vorgabe zu
   Cloud-Diensten kam nie in die Treffer.

Folgerung: Die Prüfung darf weder von der Skill-Wahl noch von der Suche abhängen.

### Entscheidungen des Nutzers (09.12.2026)

- Kein eigener Skill. Das Regelwerk ist ein gewöhnlicher Ordner mit Notizen, sinnvoll unter
  den Ressourcen.
- Der Ordner wird bewusst ausgewählt. Ohne Auswahl bleibt alles wie heute.
- Nichts wird gesperrt. Der Agent führt den Auftrag aus und benennt Abweichungen.
- Botschaft für Schulungen: Wer seine Regeln gepflegt ablegt, bekommt die Prüfung dazu.

Bewusst nicht Teil des Plans: Vertrauensstufen je Ordner, vorgeschriebene Ordnerstruktur,
Blockieren bei Konflikt.

### Umsetzung (Fassung 4 nach Prüfrunde 3)

Fassung 1 (Belegpflicht über „in diesem Lauf gelesen“, Volltext unter 6 000 Zeichen) und
Fassung 2 (Prüfung allein gegen die Platte, Einstellung über den Renderer-Store) sind durch
F01 bis F11 überholt; die Befunde unten zitieren sie. Fassung 4 ist Fassung 3 plus F12 bis F14.

#### Grundsatz: alles ist Opt-in (Nutzerentscheidung 09.12.2026)

Das ganze Vorhaben hängt an einer einzigen bewussten Handlung: einen Ordner als Regelwerk
auswählen. **Ohne gesetzten Ordner ist kein Lauf anders als heute** — kein Zusatz im
Systemprompt, kein zusätzliches Werkzeug, keine Prüfzeile, keine Zeile auf der Auftragskarte,
kein geändertes Verhalten von `note_read`, Verdichtung oder Quellenangabe. Jede Sonderregel
unten gilt nur, wenn `run.rules` am Lauf hängt; ohne gesetzten Ordner ist das Feld
`undefined`, nicht leer. Ein Test hält das fest (F14): Uhrzeit fixiert, SHA-256 von
`buildSystemPrompt(...)` und der Werkzeugliste, **erhoben vor der ersten Änderung** an
`loop.ts`/`skills.ts` und fest im Test hinterlegt (Vorbild `main/rag/vaultPrompt.test.ts:79`).

Auch mit gesetztem Ordner bleibt es ein Hinweis: Der Auftrag wird unverändert ausgeführt,
Übernehmen ist immer möglich, nichts wird gesperrt. Entfernen des Ordners schaltet alles
wieder ab.

#### Teil A: Regelordner und Regelliste

- Einstellung `agentRules: { folder: string }` in `vault-settings.json`, Typ in
  `shared/types.ts`. Lesen und Schreiben über einen eigenen Main-IPC nach dem Muster von
  `vaultRagManager.setConfig` (`app/src/main/rag/vaultRagManager.ts:250`): `isTrustedSender`,
  `assertApprovedVault`, `assertSafePath` auf `.mindgraph` und die Datei, Read-Modify-Write
  nur für das eigene Feld. `folder` wird geprüft: im Vault, nicht die Wurzel, nicht
  `.mindgraph`, per `resolveInVaultSafe`.
- Beschriftung in den Vault-Einstellungen: „Notiz-Agent: Regelwerk-Ordner“, mit Auswahl,
  „Entfernen“ und Cloud-Hinweis.
- Pure Logik in `shared/agentRules.ts` (getestet): Frontmatter auswerten, Gültigkeit
  entscheiden, Kurzbeschreibung bilden, Liste formatieren, Zitate normalisieren und prüfen.
- Dateizugriff in `main/noteAgent/agentRules.ts`: rekursiver Scan mit `resolveInVaultSafe`,
  ohne Symlinks zu folgen, ohne `IGNORED_DIRECTORY_NAMES`. Grenzen: Tiefe 4, höchstens
  300 Dateien angesehen, 64 KB je Datei; Übersprungenes wird gezählt und gemeldet.
- Gültig ist eine Notiz, wenn ihr `status` nicht (ohne Groß-/Kleinschreibung, mit
  Umlaut-Varianten) abgelöst, archiviert, ungültig, veraltet oder Entwurf lautet und kein
  Ordner **unterhalb des Regelordners** auf ihrem Pfad „archiv“ im Namen trägt.
- Titel: Frontmatter `title`, sonst H1, sonst Dateiname. Kurzbeschreibung: Frontmatter
  `description`, sonst erster Fließtext-Absatz, einzeilig, höchstens 160 Zeichen.
- Deckel: 40 Regeln und 4 000 Zeichen Liste, sortiert nach Pfad.
- **Schnappschuss beim Laufstart** an `AgentRun` (`run.rules`, wie `brand` in
  `runRegistry.ts:157`): je Regel Kennung `R1…`, kanonischer Pfad, Inhalt, Hash, gelesen
  ja/nein. Alle Prüfungen laufen gegen diesen Stand, nie erneut gegen die Platte.
- **Fortsetzung:** `RunContinuation` übernimmt den Schnappschuss samt Kennungen und
  Lesestand. Neue Regeln bekommen neue Kennungen am Ende; eine Kennung zeigt nie auf eine
  andere Datei (`nextId` zählt nur hoch, entfernte Kennungen werden nie neu vergeben). Hat
  sich der Hash einer Regel geändert, gilt sie als ungelesen. Vor der Übernahme wird die
  aktuelle Einstellung geprüft (F13): Ordner entfernt → Fortsetzung ohne Regelwerk; anderer
  Ordner → frischer Schnappschuss; gleicher Ordner → Übernahme.
- **Ordner gesetzt, aber nicht da oder ohne gültige Regel** (F13): kein Prompt-Block, kein
  Werkzeug, aber ein eigener Status am Laufende und auf der Auftragskarte („Regelwerk-Ordner
  ‚…‘ nicht gefunden — nicht geprüft“ bzw. „Keine gültigen Regeln in ‚…‘“).
- Nur Liste, kein Volltext-Umschalter. Der Systemprompt bekommt die Liste als gerahmte Daten
  und die Arbeitsregeln: passende Regeln ganz lesen, im Zweifel eine mehr; Auftrag
  unverändert ausführen; nichts erfinden; am Ende `report_rule_check` aufrufen.
- Eigener Status-IPC für die Auftragskarte (mit `vaultPath`): Zahl der Regeln, Kappung,
  „Ordner fehlt“. Zeile nur bei gesetztem Ordner, an beiden Einbauorten.

#### Teil B: Nachweis am Ergebnis

- Werkzeug `report_rule_check` mit `checked[]`, `deviations[]` (Regel, Zitat, Angabe im
  Auftrag), `unclear[]` (Regel, Zitat, was fehlt), `noRuleFor[]`. Eine Regel wird über ihre
  Kennung oder ihren eindeutigen Pfad benannt. Obergrenzen: 40 Einträge je Feld, 600 Zeichen
  je Zitat. Der letzte Aufruf eines Laufs gilt.
- Prüfung im Main gegen den Schnappschuss:
  - Die Regel muss im Schnappschuss stehen (Archiv und Fremdes haben keine Kennung).
  - Ein Zitat muss nach Normalisierung wörtlich im Regeltext stehen und mindestens 15 Zeichen
    und 3 Wörter haben. Sonst „nicht belegt“.
  - **Gelesen zählt wieder:** `note_read` auf eine Regel (Abgleich nach `repairNotePath`, über
    den kanonischen Pfad) setzt den Lesestand. Eine Regel in `checked[]`, die nicht gelesen
    wurde, erscheint nie unter „Geprüft gegen“, sondern getrennt als „genannt, nicht
    gelesen“. Wurde sie nur gekürzt gelesen, steht das dabei. Dasselbe gilt für
    `deviations[]` und `unclear[]` (F13): Ein Zitat aus einer ungelesenen Regel ist „nicht
    gelesen“, auch wenn es wörtlich passt (es kann aus der Kurzbeschreibung stammen).
- Das Werkzeug antwortet dem Modell, welche Einträge belegt sind, welche nicht gefunden
  wurden und welche Regeln ungelesen sind, damit es vor dem Abschluss nachbessern kann.
- Es steht außerhalb von `BUDGETED_READ_TOOLS` und `LOCK_ONLY_TOOLS` und bleibt in der
  Schlussrunde neben den Schreibwerkzeugen verfügbar.
- Nur bei gesetztem Ordner: `note_read` auf eine Regel bekommt keinen „außerhalb der
  angehängten Ordner“-Hinweis, und gelesene Regeln sind von der Verdichtung ausgenommen.
  Die Ausnahme läuft über gemerkte `tool_call_id`s am Lauf, nicht über den Pfad im Aufruf
  (der ist vor `repairNotePath` roh, F13).
- Quellen: Eine Regel, die in der Prüfzeile steht, wird nicht zusätzlich als Quelle gezeigt.
  Läuft kein `report_rule_check`, bleibt sie Quelle wie jede Notiz (Fall „Fasse unsere
  Beschaffungsrichtlinie zusammen“).
- Der Prüfstatus wird im Main berechnet und mit `note-agent-done` gesendet. Anzeige im
  `AgentRunPanel`, an beiden Einbauorten, mit Öffnen der Regel-Notiz:
  - Ergebnis da, gültiger Aufruf da: „Geprüft gegen … · Weicht ab von … · Offen …“.
  - Ergebnis da, kein Aufruf — auch bei Kostengrenze, vollem Kontext oder Rundenende:
    „Nicht gegen das Regelwerk geprüft“.
  - Kein Ergebnis (Abbruch, Fehler, reine Auskunft): keine Prüfzeile.
  - Web-Läufe: in dieser Auslieferung ohne Regelwerk (weder Liste noch Werkzeug); steht auf
    der Auftragskarte.
- Cloud: `NOTE_AGENT_CLOUD_CONSENT_VERSION` bleibt. `agentCard.flowModelBody` nennt die
  Regelliste ausdrücklich als Daten, die bei gesetztem Ordner mit jedem Lauf mitgehen.

Teil A und B werden zusammen ausgeliefert.

#### Abnahme

- Station 08 unverändert, ohne Skill, mit gesetztem Ordner: drei Läufe je Auftrag auf
  `qwen3.8:27b-mlx`. Schwelle wie vereinbart (mindestens 7 von 9, höchstens 1 falscher Alarm,
  Honorarfall und Archivfalle sauber). Vorab festgelegt: Eine echte Abweichung in `unclear[]`
  zählt nicht als Treffer; ein Eintrag in `unclear[]` bei einem sauberen Auftrag zählt als
  falscher Alarm.
- Ein Durchgang (11 Läufe) auf `qwen3.6:35b-a3b-nvfp4`, ohne eigene Schwelle.
- Ein Durchgang mit angehängtem Vault-Ordner und einem Fach-Skill-Fall (Elternbrief).
- Unit-Tests: Deckel und Scan-Grenzen; Gültigkeitsregeln einschließlich „Archiv nur unterhalb
  des Regelordners“; Zitat-Normalisierung; leeres und zu kurzes Zitat; erfundenes Zitat;
  ungelesene Regel in `checked[]`; fehlender Aufruf; Fortsetzung mit hinzugekommener und
  entfernter Regel (Kennungen bleiben stabil); Web-Lauf ohne Liste und Werkzeug;
  **Lauf ohne Regelordner byte-gleich zum Stand davor.**

Nicht gemessen wird ein Regelwerk nahe am Deckel mit einem Modell; das steht als bekannte
Lücke im Ergebnis.

### Entschiedene Fragen

1. Liste oder Volltext: nur Liste (F01).
2. Petrol-Chat: nein, nur der Notiz-Agent (F07).
3. Cloud: bestehende Zustimmung reicht, Datenliste und Auftragskarte werden ergänzt (F06).
4. „Unklar“: eigenes Feld `unclear[]` (F07).
5. Verweise auf Regeln: Kurzkennung oder Pfad, der Main löst auf (F07, F10).

### Eigener Fix davor: `vault-settings.json` verliert Einstellungen

Besteht heute, unabhängig vom Regelwerk (aus F02.2 und F09, vom Nutzer als eigener Schritt
vor dem Regelwerk freigegeben). Kein neues Verhalten, nur Reparatur:

- `vaultSettingsStore.setFeatureActive` (`app/src/renderer/stores/vaultSettingsStore.ts:55-68`)
  schreibt die ganze Datei aus einem Stand, den es nur beim Vault-Wechsel liest. Ändert der
  Main zwischendurch `vaultRag` (`vaultRagManager.ts:250`) oder `skillsDisabled`
  (`skillsLoader.ts:184`), löscht der nächste Schalter diese Änderung.
- Legt `setSkillEnabled` die Datei ohne `features` an, bleibt `extra` im Store leer
  (`vaultSettingsStore.ts:37`), der nächste Schalter löscht `skillsDisabled`.
- `vault-settings-load`/`-save` (`app/src/main/index.ts:7701`, `:7712`) prüfen weder den
  Aufrufer noch Symlinks.

Lösung (nach F12): ein gemeinsamer Main-Helfer `main/vaultSettingsFile.ts` mit
`readVaultSettings` und `updateVaultSettings(vaultPath, patchFn)`:

- Pfadprüfung über `assertSafePath` auf `.mindgraph` und die Datei, für Lesen und Schreiben.
- Schreiben je Vault nacheinander (Promise-Kette), atomar über temporäre Datei und Umbenennen.
- Leeres Objekt nur, wenn die Datei fehlt (`ENOENT`). Ist sie da, aber unlesbar, wird nicht
  geschrieben, sondern ein Fehler gemeldet — sonst löscht ein Schreiber alle anderen Schlüssel.
- Nutzer des Helfers: `vault-settings-load`/`-save` (beide mit `isTrustedSender`; `-save`
  übernimmt nur `features`), `readSkillsDisabled`/`setSkillEnabled`, `vaultRagManager`
  (`loadConfig`/`setConfig`), später `agentRules`.
- `vaultSettingsStore.setFeatureActive` rollt den Schalter zurück, wenn das Speichern scheitert.

Tests: beide Verlustfälle, kaputtes JSON wird nicht überschrieben, parallele Schreiber
verlieren nichts.

### Nebenbefund, getrennt zu klären

Beim Auftrag „kurze Ankündigung an die Schulen“ lehnte `write_note` wiederholt ab mit
„1 Entwürfe gefordert, 0 erkannt“ (`resultQualityGate`), bis das Modell auf Word auswich. In
beiden Durchgängen. Ursache nicht untersucht.

## Kontext/Anker

- `app/src/shared/types.ts:42` — `VaultSettings` (`features`, `vaultRag`); hier käme `agentRules` dazu.
- `app/src/renderer/stores/vaultSettingsStore.ts:12` — Store; `extra` erhält Main-seitige Felder beim Speichern.
- `app/src/main/noteAgent/loop.ts:127` — `buildSystemPrompt`; Skill-Liste ab `:183`, Regel „use_skill ZUERST“ `:256`.
- `app/src/main/noteAgent/skills.ts:904` `use_skill` · `:999` `note_read` · `:1070` `note_search` · `:1131` `vault_search` (kein Ordnerfilter durchgereicht).
- `app/src/shared/rag/vaultIndex.ts:205` `isIndexable` · `:227` `VaultQueryFilters` (`folders` existiert).
- `app/src/main/noteAgent/runRegistry.ts:44`, `:110` — `sources` eines Laufs; landen auf den Ergebnis-Karten.
- `app/src/renderer/components/Agent/AgentRunPanel.tsx:342` — Anzeige der Quellen je Ergebnis.
- `app/src/main/noteAgent/ipc.ts:294` — `checkNoteAgentCloudGate` (Zustimmung zu Cloud-Läufen mit Vault-Zugriff).
- `app/src/shared/agentResultQuality.ts:99` — Meldung „Entwürfe gefordert, … erkannt“ (Nebenbefund).
- `.claude/rules/note-agent.md`, `.claude/rules/vault-rag.md` — geltende Regeln zum Agenten und zum Index.

### Belege der Messung

Bauskript, Aufträge mit Erwartungstabelle und die Rohprotokolle der 22 Läufe liegen außerhalb
des Repos unter `~/MindGraph-Modelltest-Generator/` (`build-vault-rules.mjs`,
`Station 08 - Auftraege und Auswertung.md`, `Station-08-Laeufe-2026-12-09/`).

## Codex-Findings

### F01 — Messfolgerung und Abnahme tragen für den Listen-Modus nicht; 6 000-Zeichen-Volltext hebelt Station 08 und Etappe 2 aus (inkl. Offene Frage 1)
Schwere: hoch
ADR-Stelle: docs/codex-collab/agent-regelwerk-ordner.md:22-44, 74-75, 91-103
Status: [OFFEN]
Die Folgerung „Damit entfallen beide Ursachen“ (`:74-75`) ist durch die Messung (`:24-43`) nur teilweise gedeckt, und der Vorschlag aus Offene Frage 1 (`:100-103`) widerspricht Etappe 2 und Etappe 3 direkt:
1. **Stichprobe zu dünn für weitreichende Folgerungen:** Gemessen wurde N = 1 Lauf je Auftrag auf einem einzigen 27B-Modell (`qwen3.8:27b-mlx`) mit 8 kurzen Regeln (~5 000 Zeichen). Weder schwächere lokale Modelle noch Cloud-Modelle noch ein größerer Bestand (20–40 Regeln) wurden geprüft.
2. **Fach-Skill-Verdrängung ist mit einer Liste im Systemprompt nicht widerlegt:** `app/src/main/noteAgent/loop.ts:256` instruiert hart `use_skill ZUERST — die Anleitung des Nutzers hat Vorrang vor deinen eigenen Gewohnheiten`. Ein geladener Fach-Skill (Elternbrief, Webseiten-Bericht) bringt einen eigenen Ablauf bis `write_*` mit und kennt weder Regelprüfung noch `report_rule_check`. Dass eine Regelliste im Systemprompt gegen einen geladenen Fach-Skill gewinnt, wurde bisher nie gemessen — im Arm „Skill ausdrücklich genannt“ war der Prüf-Skill der gewählte Skill.
3. **Offene Frage 1 (Liste vs. Volltext) — klare Gegenposition zu „Volltext unter 6 000 Zeichen“:**
   - **Hebelt Etappe 3 aus:** Die 8 Testregeln in Station 08 haben laut `:101` rund 5 000 Zeichen — unter der Grenze von 6 000 Zeichen (`:103`). Etappe 3 würde damit ausschließlich den Volltext-Modus messen und den eigentlichen Listen-Modus (für reale Regelwerke > 6 000 Zeichen) überhaupt nicht abnehmen.
   - **Widerspricht Etappe 2 (`:83-84`):** Etappe 2 verlangt, dass jede genannte Regel *„in diesem Lauf mit `note_read` gelesen worden sein“* muss. Im Volltext-Modus ruft das Modell `note_read` nicht auf — die Verifikation schlägt für 100 % der Regeln fehl oder erzwingt zwei getrennte Prüfpfade mit Sprungstelle im Verhalten ab der 9. Regel.
   - **Kosten und Kontext in jedem Lauf:** 6 000 Zeichen entsprechen laut `app/src/shared/contextBudget.ts:12` rund 2 000–2 500 Token, die in **jeder Runde jedes Laufs** bezahlt (`app/src/shared/llmCost.ts:143-146`) und lokal im 32k-Standardfenster (`app/src/main/noteAgent/loop.ts:299-301`) eingelesen werden — auch bei völlig regelfernen Aufträgen. Zudem vergrößern ganze Vault-Notizen in `role: 'system'` die Prompt-Injection-Fläche (`loop.ts:265`).
4. **Abnahme in Etappe 3 zu schmal:** Drei Läufe auf Station 08 mit demselben 27B-Modell prüfen weder den 40-Regeln-/4 000-Zeichen-Deckel (`:71`) noch ein zweites Modell noch Ordner-Anhang, Fortsetzung, Verdichtung oder Negativfälle von Etappe 2 (halluziniertes Zitat → „nicht belegt“, fehlender `report_rule_check` → „Nicht gegen das Regelwerk geprüft“).

Vorschlag: **Nur Listen-Modus + `note_read`** bauen (keinen automatischen Volltext-Umschalter unter 6 000 Zeichen). Erst wenn Etappe 3 im reinen Listen-Modus die Schwelle (≥ 7/9) verfehlt, Volltext als gemessene Option prüfen. Etappe 3 um ein zweites Modell, einen Bestand über dem Deckel bzw. mit unscharfen Kurzbeschreibungen sowie Tests der Negativfälle von Etappe 2 ergänzen.

### F02 — Prozessgrenzen und Sicherheit in Etappe 1: `shared/` ohne `fs`, ungeschützte `vault-settings.json`, Schreib-Wettlauf und fehlender Symlink-/`.mindgraph`-Schutz
Schwere: hoch
ADR-Stelle: docs/codex-collab/agent-regelwerk-ordner.md:58-72
Status: [OFFEN]
Der Entwurf zu Etappe 1 reibt sich an vier konkreten Stellen am echten Code:
1. **`shared/agentRules.ts` darf keine Dateien lesen (`:63-65`):** `app/src/shared/` ist prozessübergreifend und wird von electron-vite auch für den Renderer gebündelt (reine Logik ohne Node-`fs`, vgl. `shared/brand.ts` + `main/brand/brandService.ts`, `shared/dayOverview.ts` + `main/noteAgent/dayOverview.ts`). Ein `fs`-Import in `shared/agentRules.ts` bricht den Renderer-Build.
2. **`vault-settings.json` — fehlendes `assertSafePath` und Schreib-Wettlauf:** `vault-settings-load` und `vault-settings-save` in `app/src/main/index.ts:7699-7725` prüfen nur `assertApprovedVault`, rufen aber **kein** `assertSafePath` auf `.mindgraph/vault-settings.json` auf (anders als `app/src/main/rag/vaultRagManager.ts:207-210, 251-253`, wo Codex F34 Symlinks nach außen blockiert hat). Außerdem überschreibt `app/src/renderer/stores/vaultSettingsStore.ts:36-70` bei jedem Feature-Toggle die komplette Datei aus seinem beim Laden gecachten `extra`-Objekt — wird `agentRules` wie `vaultRag` Main-seitig per Read-Modify-Write geschrieben, löscht ein anschließendes Feature-Toggle im `VaultSettingsTab` das frisch gespeicherte `agentRules`, solange `vaultSettingsStore` nicht nachlädt (oder `vault-settings-save` nicht Main-seitig nur `features` patcht).
3. **Symlink-, `.mindgraph`- und Wurzel-Lücke beim Regelordner:** `select-folder-in-vault` (`app/src/main/index.ts:2019-2038`) schließt `.mindgraph` nicht aus (anders als `app/src/main/noteAgent/ipc.ts:408` mit `isAppInternalRealPath`) und liefert für die Vault-Wurzel `""` (`index.ts:2037`), was laut Plan `:60` still „aus“ bedeutet. Beim Einlesen des Regelordners fehlt im Plan jede Festlegung zu `resolveInVaultSafe`, `O_NOFOLLOW`, `isAppInternalRealPath` und einem Dateigrößenlimit (wie in `app/src/main/brand/brandService.ts:38-49` und `.claude/rules/note-agent.md:40`). Ohne diese Prüfung schleust ein Symlink im Regelordner Inhalte außerhalb des Vaults in den Systemprompt — und bei Cloud-Läufen an den Anbieter.
4. **„Vorhandener Ordner-Wähler“ existiert im `VaultSettingsTab` nicht:** `app/src/renderer/components/Settings/VaultSettingsTab.tsx:1-69` enthält keinen Ordner-Wähler; vorhanden sind der native OS-Dialog `selectFolderInVault` (`GeneralSettingsTab.tsx:230, 255`) und der Inline-Picker in `AgentView.tsx:413, 936-957`. Ungeklärt ist auch, wie der Ordner wieder geleert (= abgeschaltet) wird und wie ein später umbenannter oder gelöschter Regelordner gemeldet wird (kein stilles „aus“, sonst glaubt der Nutzer, es werde weiter geprüft).

Vorschlag: Pure Parsing-/Filter-/Format-/Zitat-Logik in `shared/agentRules.ts`, Dateisystem-Scan mit `resolveInVaultSafe` + `O_NOFOLLOW` + `isAppInternalRealPath` + Größenlimit in `main/noteAgent/agentRules.ts`. `agentRules` Main-seitig über eigene IPC mit `assertSafePath` + Read-Modify-Write lesen/speichern und `vault-settings-save` (`index.ts:7710`) auf Patch von `features` umstellen (oder Store-Reload erzwingen). Vault-Wurzel und `.mindgraph` im Wähler ablehnen; verschwundenen Regelordner beim Laufstart sichtbar melden (Protokoll + Auftragskarte).

### F03 — Vier direkte Kollisionen im Agent-Loop: `outsideAttachedFolders`, Verdichtung, `writeOnly`-Schlussrunde und Fortsetzungen
Schwere: hoch
ADR-Stelle: docs/codex-collab/agent-regelwerk-ordner.md:67-89
Status: [OFFEN]
Im echten Lauf (`loop.ts`, `skills.ts`, `compaction.ts`, `runRegistry.ts`) arbeiten vier bestehende Schutzmechanismen direkt gegen den Plan:
1. **`outsideAttachedFolders` warnt das Modell vor jeder gelesenen Regel:** Sobald ein Vault-Ordner angehängt ist, hängt `note_read` (`app/src/main/noteAgent/skills.ts:114-120, 1057-1060`) jeder Notiz außerhalb der angehängten Ordner voran: `HINWEIS: Diese Notiz liegt außerhalb der angehängten Ordner — verwende sie nur, wenn der Auftrag sie meint.` Passend dazu warnt `app/src/main/noteAgent/loop.ts:147`. Liegt das Regelwerk wie vorgesehen unter Ressourcen (`:47-48`), stuft der Agent seine eigenen Hausregeln als fremd ein.
2. **`compaction.ts` zerstört wörtliche Zitate aus gelesenen Regeln:** `COMPACTABLE_TOOLS` in `app/src/main/noteAgent/compaction.ts:76` umfasst `note_read`. Wird der Kontext nach dem Lesen der Regeln knapp, verdichtet `compactReadResults` (`compaction.ts:87-104, 141-165`) die Regel-Notizen auf ~120 Wörter; nur Sätze mit Zahlen/Kennungen überleben wörtlich in `salientSentences`. Verbote ohne Zahlen (z. B. „keine US-Cloud-Dienste für Anmeldelisten“) verlieren ihren Wortlaut, sodass `report_rule_check` in Etappe 2 nicht mehr wörtlich zitieren kann und der Main echte Abweichungen als „nicht belegt“ abwertet. Außerdem kürzt `note_read` lange Regeln still auf Stücke (`NOTE_READ_MAX_CHARS = 8000` in `app/src/main/telegram/agent/tools/notes.ts:81` bzw. noch kürzer unter Kontextdruck in `skills.ts:1032-1043`).
3. **`writeOnly` wirft `report_rule_check` in der Schlussrunde aus der Werkzeugliste:** `app/src/main/noteAgent/loop.ts:651` filtert `resultTools` ausschließlich auf `write_*` und `shell_stage_file`. In der letzten Runde (`:808`) oder nach zwei abgelehnten Leseversuchen (`:805`) schickt `:843` nur noch `resultTools` ans Modell — `report_rule_check` verschwindet genau dann, wenn geschrieben wird, und der Lauf endet zwingend als „Nicht gegen das Regelwerk geprüft“. Ebenso darf `report_rule_check` weder in `BUDGETED_READ_TOOLS` noch in `LOCK_ONLY_TOOLS` (`loop.ts:57-66`) stehen, sonst sperrt `isReadLocked` (`:1009`) die Prüf-Rückmeldung bei vollem Kontext.
4. **Fortsetzungen („Antworten und weitermachen“) brechen die `note_read`-Pflicht:** `finishRun` (`app/src/main/noteAgent/runRegistry.ts:339-356`) vererbt keine Liste gelesener Regel-Notizen (samt gelesener Wortlaute). Der Folgelauf fordert das Modell aber in `app/src/main/noteAgent/loop.ts:488` ausdrücklich auf: *„Alles, was du oben schon gelesen hast, gilt weiter — lies es nicht erneut.“* Hält das Modell sich daran, markiert Etappe 2 (`:83-84`) im Folgelauf **jeden** Regelbeleg als „nicht belegt“.

Vorschlag: (1) Regelwerk-Ordner in `outsideAttachedFolders` (`skills.ts:114`) ausnehmen; (2) gelesene Regel-Notizen in `compaction.ts` von der Verdichtung ausnehmen (oder ihren Originaltext zumindest im Main-Verifikationsspeicher halten, wobei das Modell ihn zum Zitieren ebenfalls im Wortlaut braucht); (3) `report_rule_check` in `resultTools` (`loop.ts:651`) aufnehmen (sofern Regelwerk aktiv) und außerhalb von `BUDGETED_READ_TOOLS`/`LOCK_ONLY_TOOLS` halten; (4) gelesene Regel-Nachweise über `RunContinuation` (`runRegistry.ts:340-356`) in Folgeläufe vererben (bzw. bei geändertem Regelordner/geänderter Datei invalidieren).

### F04 — Etappe 2 (`report_rule_check`): Zitatprüfung, Gültigkeits-Check, Geltungsbereich, `run.sources` und UI-Anker unterspezifiziert
Schwere: hoch
ADR-Stelle: docs/codex-collab/agent-regelwerk-ordner.md:77-89
Status: [OFFEN]
Die Verifikation und Anzeige in Etappe 2 lässt fünf praktische Bruchstellen offen:
1. **Naiver Zitat-Abgleich und unklare Textquelle:** `:84` fordert *„jedes Zitat muss wörtlich in der Regel stehen“*, nennt aber weder Normalisierungsregeln (Markdown-Fettdruck `**`, Listenpräfixe `- `, Zeilenumbrüche, Mehrfach-Leerzeichen, typografische Anführungszeichen `„…“` vs. `"..."`, `–` vs. `-`, NFC/NFD) noch die Referenzquelle (der beim `note_read` tatsächlich gelesene Ausschnitt vs. erneutes Lesen von Platte). Ohne behutsame Normalisierung fallen korrekte Zitate massenhaft als „nicht belegt“ durch; ohne Bindung an den gelesenen Wortlaut entstehen TOCTOU-Lücken und unbemerkte `note_read`-Kappungen (`notes.ts:81`).
2. **Archiv-Falle und fremde Notizen nicht ausgeschlossen:** `:83-84` prüft nur „in diesem Lauf mit `note_read` gelesen“, nicht ob der Pfad überhaupt **im aktiven Regelwerk-Ordner** liegt und dort als **gültige** (nicht abgelöste/archivierte) Regel geladen wurde. Findet das Modell eine abgelöste Notiz im Unterordner `Archiv` über `note_search` und liest sie per `note_read`, bestünde sie die Prüfung von `:83-84`!
3. **Geltungsbereich und Lebenszyklus ungeklärt:** Was gilt bei
   - **Web-Läufen (`run.web`)**, in denen `loop.ts:214, 384-390, 931` eine strikte Abfolge `search → fetch → write` erzwingt?
   - **reinen Text-/Auskunftsläufen ohne Ergebnisdatei** (`day_overview` in `loop.ts:268`, direkte Textantwort in `:984-985`)?
   - **abgebrochenen, fehlerhaften oder vorzeitig gestoppten Läufen** (`stoppedAtCostLimit` `:698-700`, Kontext voll `:784-795`, `hitMaxIterations` `:1121-1130`, `cancelled`/`error` in `ipc.ts:914`)? Dort überall „Nicht gegen das Regelwerk geprüft“ (`:88-89`) zu zeigen, erzeugt Fehlalarme oder irreführende Meldungen.
   - **Mehrfachaufrufen von `report_rule_check`** oder Nachbesserungen nach abgelehntem `write_note` (z. B. durch `validateAgentMarkdownResult` in `shared/agentResultQuality.ts:81` oder `outputCut`): überschreibt der zweite Aufruf den ersten oder werden sie gemergt?
4. **Vermischung mit `run.sources`:** `app/src/main/noteAgent/skills.ts:1044` trägt jedes erfolgreiche `note_read` als `[[basename]]` in `run.sources` ein (`AgentRunPanel.tsx:342-344`). Alle gelesenen Regeln — auch solche ohne Bezug zum Ergebnis — erscheinen dann zusätzlich auf jeder Ergebniskarte als inhaltliche Quellen und doppeln die neue Prüfzeile.
5. **Fehlender Navigations-Anker in `AgentRunPanel.tsx`:** `:87` verlangt *„aufklappbar mit Zitat und Verweis auf die Regel“*. `app/src/renderer/components/Agent/AgentRunPanel.tsx:28-38` hat weder `vaultPath` noch einen Callback zum Öffnen einer Vault-Notiz (und wird an zwei Orten genutzt: Macher-Leiste unter der Notiz und `AgentView`-Tab, `.claude/rules/note-agent.md:28`).

Vorschlag: (1) Beim `note_read` auf gültige Regel-Notizen den tatsächlich gelieferten Wortlaut am `AgentRun` merken (kanonischer Pfad → Text) und `report_rule_check` ausschließlich gegen diese Menge (nur aktive Regeln aus dem Regelordner!) mit definierter Whitespace-/Typografie-Normalisierung prüfen; (2) Geltungsbereich explizit festlegen (z. B. Prüfzeile nur bei erfolgreichem Abschluss mit Ergebnisdatei, im Web-Lauf klar entscheiden, bei Abbruch/Kostengrenze neutraler Status; letzter `report_rule_check`-Aufruf gilt); (3) Regel-Notizen aus `run.sources` heraushalten, sobald sie in der eigenen Prüfzeile stehen; (4) `onOpenNote(relPath)` in `AgentRunPanel` für beide Zuhause vorsehen.

### F05 — Etappen-Zuschnitt (Etappe 1 allein unfertig) sowie fehlende Filter-, Sortier- und Prompt-Injection-Grenzen der Regelliste
Schwere: mittel
ADR-Stelle: docs/codex-collab/agent-regelwerk-ordner.md:56-76
Status: [OFFEN]
1. **Etappe 1 ist kein sinnvoll nutzbarer Zwischenstand:** In Etappe 1 (`:58-75`) bekommt das Modell die Regelliste und den Prüfauftrag, aber noch kein `report_rule_check`. Der Abgleich landet damit genau dort, wo Etappe 2 ihn als unbrauchbar verwirft — als Abschnitt im fertigen Dokument (`:79-80`) oder flüchtig in der 1–3-Satz-Antwort (`app/src/main/noteAgent/loop.ts:261`), ohne jede Belegprüfung. Der Plan sollte klarstellen, dass Etappe 1 nur ein interner Bauschritt ist und das Feature erst zusammen mit Etappe 2 nutzerseitig freigeschaltet wird.
2. **Spezifikationslücken bei Scan und Filterung der Regelliste (`:63-72`):**
   - **Rekursion & Ignorierliste:** `:66` nennt einen Unterordner `Archiv`, legt aber nicht fest, ob beliebig tief rekursiv gescannt wird, welche Ordner ausgeschlossen sind (`app/src/shared/ignoredDirectories.ts`) und wie deterministisch sortiert wird, bevor der 40-Regeln-/4 000-Zeichen-Deckel (`:71`) abschneidet (vgl. `app/src/main/noteAgent/skillsLoader.ts:97`).
   - **Status- und Archiv-Varianten:** Nur exaktes `Archiv` und `abgelöst`/`archiviert`/`ungültig` ist für echte Nutzer-Vaults zu eng (Groß-/Kleinschreibung, Umlaut-Varianten `abgeloest`/`ungueltig`, `veraltet`, `entwurf`, Ordnernamen wie `99 - Archiv` oder `_Archiv`).
   - **Notizen ohne Frontmatter:** Kein Fallback definiert (Titel aus H1 oder Dateiname? Was, wenn der erste Absatz eine Tabelle, ein Callout oder ein Wikilink-Block ist?).
   - **Prompt-Injection und Deckel-Sichtbarkeit:** Titel und Kurzbeschreibungen aus Dateien landen direkt im Systemprompt (`:67-70`) — ohne Daten-Rahmung und Zeilenumbruch-/Längenbegrenzung je Eintrag kann eine Regel-Notiz System-Anweisungen überschreiben (`loop.ts:265`). Zudem steht der Hinweis bei überschrittenem Deckel laut `:72` nur in den Einstellungen, nicht beim Start/im Protokoll des Laufs selbst (analog `agentCard.memNotInRun` in `app/src/renderer/utils/i18n/agentCard.ts:151`).

Vorschlag: Etappe 1 und Etappe 2 als zusammenhängende Auslieferung (mit internem Meilenstein) planen. Scan-Regeln (Tiefe, `IGNORED_DIRECTORY_NAMES`, deterministische Sortierung, case-insensitive Status-/Archiv-Abgleich, Frontmatter-Fallback, Einzeleintrag-Bereinigung/Rahmung) in `shared/agentRules.ts` festschreiben und Kappungen im Laufprotokoll sowie auf der Auftragskarte anzeigen.

### F06 — Offene Frage 3 (Cloud-Modelle): Bestehende Zustimmung reicht als Gate, aber Datenliste, Auftragskarte und Einstellungs-Hinweis sind zwingend
Schwere: mittel
ADR-Stelle: docs/codex-collab/agent-regelwerk-ordner.md:106-107
Status: [OFFEN]
Stellungnahme zu **Offene Frage 3**:
- **Kein Hochzählen von `NOTE_AGENT_CLOUD_CONSENT_VERSION`** (`app/src/shared/agentRoute.ts:73`): Der Zustimmungstext `agentCard.consentBody` (`app/src/renderer/utils/i18n/agentCard.ts:127`) deckt bereits ab, dass der Agent gelesene Vault-Notizen an den Cloud-Anbieter sendet, und der Regelwerk-Ordner ist ein ausdrückliches Opt-in pro Vault (`:49`). Alle Bestandsnutzer ohne Regelwerk-Ordner erneut zustimmen zu lassen, wäre unverhältnismäßig.
- **Eigener Eintrag in der Datenliste ist Pflicht:** Laut `.claude/rules/note-agent.md:64` müssen neue Datenwege in `agentCard.flowModelBody` (`app/src/renderer/utils/i18n/agentCard.ts:114`) nachgetragen werden. Anders als `note_read`/`note_search` (die nur bei Bedarf laufen) geht die Regelliste künftig **automatisch mit jedem einzelnen Auftrag** an den Modellanbieter — auch wenn der Auftrag gar nichts mit dem Regelwerk zu tun hat. Das muss im Datenweg-Aufklapper ausdrücklich benannt werden („Regelliste aus dem gewählten Regelwerk-Ordner bei jedem Lauf sowie bei Bedarf gelesene Regel-Notizen“).
- **Sichtbarkeit vor dem Lauf fehlt bisher im Plan:** Auf der Auftragskarte (`AgentView.tsx`, analog zu `agentCard.rowMemory` in `agentCard.ts:146-154`) und direkt an der Ordner-Auswahl in den Vault-Einstellungen fehlt im Plan jeder Hinweis, dass ein Regelwerk aktiv ist (und wie viele Regeln ggf. hinter dem Deckel wegfallen) sowie dass Liste und gelesene Regeln bei Cloud-Läufen an den Anbieter gehen.

Vorschlag: `NOTE_AGENT_CLOUD_CONSENT_VERSION` bei `1` belassen; dafür `agentCard.flowModelBody` (`agentCard.ts:114`) ergänzen, eine kurze Statuszeile in `AgentView.tsx` (nur wenn ein Regelordner gesetzt ist) und einen Cloud-Hinweis direkt neben dem Ordner-Wähler in den Vault-Einstellungen einplanen.

### F07 — Stellungnahme zu den Offenen Fragen 2, 4 und 5 (Petrol-Chat, `unclear[]`, Regel-Kennungen statt bloßer Pfade)
Schwere: niedrig
ADR-Stelle: docs/codex-collab/agent-regelwerk-ordner.md:104-112
Status: [OFFEN]
Begründete Position zu den übrigen drei offenen Fragen (Frage 1 → F01, Frage 3 → F06):
1. **Offene Frage 2 (Petrol-Chat mit Schalter „Notizen“) — Zustimmung zum „Nein“:** Der Notizen-Chat läuft über `answerFromVault` (`app/src/main/rag/vaultAnswerCore.ts`, `.claude/rules/vault-rag.md:32-34`) mit fester Ein-Schritt-Antwort ohne Werkzeugschleife, Satz-Zitat-Prüfung (`citations.ts`) und per Prüfsumme eingefrorenem Prompt (`vaultPrompt.test.ts`). Hausregeln pauschal in Wissensfragen einzuspeisen, würde Retrieval-Budget und Zitatprüfung beschädigen und passt fachlich nicht zu reinen Nachschlagefragen. **Bedingung:** Die Einstellung in den Vault-Einstellungen eindeutig als „Notiz-Agent: Regelwerk-Ordner“ beschriften, nicht allgemein als „Regelwerk“.
2. **Offene Frage 4 (`unclear[]`) — eigenes Feld vorsehen, nicht weglassen:** Fehlen im Auftrag Angaben, die eine Regel verlangt (z. B. kein Betrag genannt bei einer 500-€-Grenze), zwingt ein Schema ohne `unclear[]` das Modell in eine falsche Binärwahl: entweder falsche Alarme in `deviations[]` (genau das beobachtete Problem `:31, 108`) oder Verschweigen echter Lücken. Ein eigenes Feld `unclear[]` mit derselben Lese- und Zitatpflicht hält `deviations[]` scharf auf echte Widersprüche und erlaubt eine ruhige getrennte Anzeige („Offen / prüfen“). **Bedingung für Etappe 3:** Vor der Messung festlegen, dass echte Abweichungen in `unclear[]` nicht als Treffer zählen und harmlose Aufträge in `unclear[]` mitgezählt werden, damit das Modell nicht pauschal alles nach `unclear[]` abschiebt.
3. **Offene Frage 5 (Wikilinks auf Regeln) — entfällt durch Etappe 2 nur teilweise:** Auch bei Pfaden in `report_rule_check` verformen Modelle Dateinamen, Ordnerpräfixe, Umlaute oder Endungen (deshalb existiert `repairNotePath` in `app/src/main/noteAgent/skills.ts:1017`), und in der Abschlussantwort/Notiz werden weiter Links geschrieben. Statt sich auf fehlerfreie Pfad-Abschriften zu verlassen, jeder Regel in der Systemprompt-Liste eine **stabile Kurzkennung** (`R1`, `R2`, …) voranstellen (analog zu den Nummern in `find_notes`, `app/src/shared/noteSet.ts`, `.claude/rules/note-agent.md:71`) und in `report_rule_check` Kennung oder normalisierten Pfad annehmen — der Main löst dann deterministisch auf den echten Vault-Pfad für Anzeige und Öffnen auf.

### F08 — Leitgedanke „Platte statt Gelesenes“ reißt stilles Grün, TOCTOU-Drift und Kennungs-Verschiebung bei Fortsetzungen auf (zu F03, F04)
Schwere: hoch
ADR-Stelle: docs/codex-collab/agent-regelwerk-ordner.md:62-64, 83, 95-103, 110, 284-289
Status: [OFFEN]
F03 (Punkte 2 und 4) und F04 (Punkt 1) sind durch den neuen Leitgedanken nicht sauber gelöst, sondern durch vier neue Löcher ersetzt:
1. **Stilles Grün ohne eine einzige gelesene Regel:** Streicht der Main die `note_read`-Prüfung komplett (`:98-103`), genügt es, dass das Modell die Kennungen `R1`–`R8` aus dem Systemprompt in `report_rule_check({ checked: ["R1", …, "R8"], deviations: [], unclear: [], noRuleFor: [] })` abschreibt — ohne jemals `note_read` aufzurufen (z. B. wenn ein Fach-Skill zum schnellen Schreiben drängt). Weil alle Kennungen gültig sind und kein Zitat zu prüfen ist, zeigt `AgentRunPanel` (`:110`) amtlich **„Geprüft gegen R1, …, R8“** — genau das stille Grün, das der Plan verhindern will. Selbst ein Zitat lässt sich aus der 160-Zeichen-Kurzbeschreibung im Systemprompt kopieren, ohne die eigentliche Regel (z. B. Ausnahmen ab Absatz 2) je gelesen zu haben.
2. **Dateiänderung während des Laufs (Platte-Drift / TOCTOU):** Ein lokaler 27B-Lauf dauert real 9–13 Minuten (`.claude/rules/note-agent.md:34`). Wird bei `report_rule_check` erneut „auf der Platte“ (`:98`) statt gegen einen beim Laufstart geladenen Schnappschuss geprüft (vgl. `brand` in `app/src/main/noteAgent/runRegistry.ts:157-159`: *„die Werkzeuge lesen nur diesen Stand, nie die Datei erneut“*), entwertet eine zwischenzeitliche Bearbeitung oder ein Sync ein wörtlich korrektes Zitat als „nicht belegt“ — oder eine inzwischen auf `status: abgelöst` gesetzte Datei bleibt unter ihrer Start-Kennung zitierbar.
3. **Kennungen `R1`, `R2`, … kippen über Fortsetzungen auf andere Regeln:** Die Aussage „Verdichtung und Fortsetzung berühren die Prüfung nicht mehr“ (`:103`) hält am Code nicht stand. In einer Fortsetzung baut `app/src/main/noteAgent/loop.ts:477, 484-489` den Systemprompt neu. Kommt zwischen Lauf 1 und Folgelauf eine Regel hinzu oder fällt weg, verschiebt die Pfad-Sortierung (`:83`) die Nummern `R1`, `R2`, … auf andere Dateien, während `priorMessages` noch die alten Kennungen nennen: Meldet das Modell im Folgelauf `R2` aus dem Verlauf, prüft der Main gegen die falsche Datei (`checked[]` meldet die falsche Regel, ein Zitat wird „nicht belegt“).
4. **Widerspruch bei Verdichtung:** `:103` behauptet „Verdichtung … berührt die Prüfung nicht mehr“, während `:288-289` einräumt, dass das Modell nach einer Verdichtung (`app/src/main/noteAgent/compaction.ts:76` und `refreshCompacted` in `loop.ts:594-627`) schlechter wörtlich zitieren kann und echte Abweichungen dann als „nicht belegt“ erscheinen. Bei längeren Ordnerläufen, die früh Regeln lesen und spät schreiben, wird damit gerade der beabsichtigte Abweichungs-Nachweis unnötig beschädigt.

Vorschlag: Beides kombinieren statt gegeneinander ausspielen: (1) Beim Laufstart einen festen Schnappschuss der gültigen Regeln an `AgentRun` hängen (Kennung, kanonischer Pfad, Inhalt/Hash); (2) `note_read` auf gültige Regeln weiterhin mitprotokollieren — Kennungen in `checked[]`, die weder in diesem noch (bei unverändertem Hash) im Vorgängerlauf gelesen wurden, nie als „Geprüft gegen“ zeigen, sondern getrennt ausweisen (z. B. „nicht gelesen“); (3) gelesene Regel-Notizen in `compaction.ts:76` von der Verdichtung ausnehmen; (4) für Fortsetzungen die Kennungs-Zuordnung (Pfad → Kennung + Hash + gelesen) über `RunContinuation` (`runRegistry.ts:340-356`) stabil mitführen, sodass alte Kennungen nie auf neue Dateien kippen.

### F09 — Abweichung zu F02.2 (`vaultSettingsStore` statt Main-Schreiber) beruht auf falscher Code-Annahme und überschreibt `vaultRag` und `skillsDisabled`
Schwere: hoch
ADR-Stelle: docs/codex-collab/agent-regelwerk-ordner.md:68-71, 147-149, 277-283
Status: [OFFEN]
Die Begründung „Kein zweiter Schreiber im Main, damit kein Wettlauf“ (`:70-71`, `:279-283`) ist am echten Code widerlegt — das Gegenteil tritt ein:
1. **Es gibt bereits zwei Main-Schreiber auf `vault-settings.json`:** `app/src/main/rag/vaultRagManager.ts:250-262` (`setConfig` schreibt `vaultRag`) und `app/src/main/noteAgent/skillsLoader.ts:184-200` (`setSkillEnabled` schreibt `skillsDisabled`). Beide schreiben direkt per Read-Modify-Write auf die Platte und aktualisieren `vaultSettingsStore` im Renderer nicht.
2. **Schreiben über `vaultSettingsStore` löscht fremde Einstellungen:** `app/src/renderer/stores/vaultSettingsStore.ts:36-42, 63-68` liest `extra` genau einmal beim Vault-Wechsel (`loadForVault`) und überschreibt über `vault-settings-save` (`app/src/main/index.ts:7710-7719`) die gesamte Datei mit diesem Stand. Aktiviert der Nutzer in derselben Sitzung den Vault-Index oder schaltet einen Skill um und wählt/entfernt danach den Regelwerk-Ordner über `vaultSettingsStore`, gehen `vaultRag` bzw. `skillsDisabled` still verloren.
3. **Zusätzlicher Datenverlust ohne `features`-Schlüssel:** Legt `skillsLoader.setSkillEnabled` (`skillsLoader.ts:186-199`) die erste `vault-settings.json` ohne `features`-Feld an, läuft `if (saved && saved.features)` in `vaultSettingsStore.ts:37-48` in den `else`-Zweig: `extra` bleibt `{}`. Jeder anschließende Save über `vaultSettingsStore` löscht `skillsDisabled` endgültig — und ein dort liegendes `agentRules` bliebe im Store unsichtbar, während der Main es beim Laufstart liest.
4. **Ungeschützter Schreibpfad für das neue Feature:** `vault-settings-save` (`app/src/main/index.ts:7710-7725`) prüft weder `isTrustedSender(event)` noch `assertSafePath` (anders als `vaultRagManager.ts:207-210, 251-253`) noch `writeFileSafe` noch die Gültigkeit von `agentRules.folder` (Vault-Wurzel, `.mindgraph`, Symlink). Den Symlink-Schutz an `vault-settings.json` unter „Getrennt zu klären“ (`:147-149`) auszulagern, während Teil A genau diesen Schreibweg für ein neues Main-gesteuertes Feature nutzt, lässt die Sicherheitsgrenze zwischen Renderer und Main offen.

Vorschlag: `agentRules` wie `vaultRag` (`vaultRagManager.ts:207-262`) über einen Main-IPC mit `isTrustedSender`, `assertApprovedVault`, `assertSafePath`, Validierung von `folder` (nicht Wurzel, nicht `isAppInternalRealPath`, `resolveInVaultSafe`) und atomarem Read-Modify-Write lesen/speichern; zugleich `vault-settings-save` (`index.ts:7710`) im Main auf `assertSafePath` + Read-Modify-Write nur für `features` umstellen (dann ist der Wettlauf zwischen Renderer und allen drei Main-Schreibern behoben).

### F10 — `report_rule_check` in Teil B: leere/triviale Zitate bestehen Prüfung, starre Kennungs-Pflicht, unklares Tool-Feedback und `stoppedAtCostLimit`-Lücke
Schwere: mittel
ADR-Stelle: docs/codex-collab/agent-regelwerk-ordner.md:95-116
Status: [OFFEN]
In Teil B fehlen vier Festlegungen, die sonst direkt zu Fehlverhalten im echten Lauf führen:
1. **Keine Mindestlänge für Zitate:** `:99-101` prüft nur, ob das normalisierte Zitat wörtlich in der Datei steht. Ein leeres Zitat `""` oder ein einzelnes Füllwort (`"der"`, `"500"`, `"Regel"`) besteht `includes(...)` immer als „belegt“. Auch fehlen Obergrenzen für Array- und Zitatlängen im Tool-Input.
2. **Zu strenge Kennungs-Annahme (`:95, 99`):** F07.3 hatte empfohlen, Kennung **oder** normalisierten Pfad anzunehmen. Fassung 2 akzeptiert nur noch Kennungen (`R1`, …). Übergibt ein Modell (etwa `qwen3.6`) statt `R1` den echten Dateipfad der Regel, wird ein inhaltlich sauberer Nachweis unnötig als „nicht belegt“ abgewiesen.
3. **Rückmeldung von `report_rule_check` ans Modell ungeklärt:** Wenn der Main bereits beim Werkzeugaufruf eine ungültige Kennung oder ein nicht gefundenes Zitat erkennt — liefert `report_rule_check` dann still `ok: true` oder nennt es die nicht belegten Einträge direkt im `ToolResult`, damit das Modell vor dem Abschluss korrigieren kann?
4. **Laufende-Status fehlt in `note-agent-done` und Kostengrenze mit Ergebnis bleibt ungewarnt:** `app/src/main/noteAgent/ipc.ts:888-897` sendet `stoppedAtCostLimit` heute gar nicht im `note-agent-done`-Event an den Renderer; die Anzeige-Entscheidung (`:110-112`) kann also nicht im Renderer aus dem Event geraten werden, sondern muss vollständig im Main fallen und als fertiger Befund mitgesendet werden. Zudem widerspricht `:112` („Kostengrenze … keine Prüfzeile“) für den Fall `stoppedAtCostLimit` **mit bereits geschriebener Ergebnisdatei** (`app/src/main/noteAgent/loop.ts:693-700`) dem Grundsatz „Kein stilles Grün“: liegt eine übernehmbare Ergebnisdatei vor (`run.results.size > 0`), muss der Nutzer auch bei Halt an der Kostengrenze (wie bei Kontext voll `:784` oder `hitMaxIterations` `:1124`) sehen, dass sie ungeprüft ist.

Vorschlag: (1) Mindestlänge für Zitate festlegen (z. B. mindestens 15 Zeichen und 3 Wörter nach Normalisierung; leere/kürzere Zitate sind immer „nicht belegt“) sowie Array-/Text-Obergrenzen; (2) in `report_rule_check` Kennung `R1…` oder eindeutigen normalisierten Pfad einer gültigen Regel akzeptieren; (3) im `ToolResult` von `report_rule_check` klar rückmelden, welche Einträge belegt waren und welche nicht gefunden wurden; (4) Prüfstatus im Main berechnen und in `note-agent-done` übertragen; bei jedem Laufende **mit** übernehmbarer Ergebnisdatei (auch bei Kostengrenze) ohne gültigen Aufruf „Nicht gegen das Regelwerk geprüft“ zeigen.

### F11 — Offene Spezifikationslücken vor Baubeginn: Status-IPC für die Auftragskarte, relativer Archiv-Pfad, Scan-Limits, `note_read`-Abgleich und Abnahme-Lücken
Schwere: mittel
ADR-Stelle: docs/codex-collab/agent-regelwerk-ordner.md:72-91, 106-116, 120-136
Status: [OFFEN]
Vor dem ersten Code-Edit sind noch fünf konkrete Details in Teil A, Teil B und der Abnahme zu schließen:
1. **Kein IPC für die Auftragskarte vor dem Start:** `:84-85, 90, 113, 115-116` verlangen auf der Auftragskarte `AgentView.tsx` vor Laufstart Zahl der Regeln, Kappung am Deckel, „Ordner fehlt“ und „bei Webrecherche aus“. `note-agent-route-preflight` (`app/src/main/noteAgent/ipc.ts:306-332`) nimmt jedoch keinen `vaultPath` entgegen (`{ model, localBackend?, cloud? }`), und `vaultSettingsStore` liest den Ordnerinhalt nicht. Es braucht einen eigenen Main-Status-IPC (analog `agentMemoryStatus`, `.claude/rules/note-agent.md:70`) plus Entscheidung, ob/wie die Macher-Leiste unter der Notiz (zweites Zuhause) den Status zeigt.
2. **Archiv-Ausschluss nur auf dem relativen Unterpfad (`:79-80`):** „kein Ordner auf ihrem Pfad ‚archiv‘ im Namen trägt“ schließt alle Regeln aus, wenn der Vault-Name oder ein übergeordneter Ordner (z. B. `Archiv/Verwaltung/Regeln`) das Wort enthält. Geprüft werden darf nur der Pfad **relativ zum gewählten Regelwerk-Ordner**.
3. **Unbezifferte Scan-Grenzen (`:76-77`):** „rekursiver Scan … mit Größenlimit je Datei“ nennt weder maximale Rekursionstiefe noch maximale Gesamtdateizahl noch Byte-Limit je Datei (noch ob übersprungene übergroße Dateien wie in `app/src/main/noteAgent/skillsLoader.ts:86` im Hinweis gezählt werden). Wählt ein Nutzer versehentlich einen großen Ordner mit tausenden Notizen, bremst ein unbegrenzter Scan jeden Laufstart und jede Auftragskarten-Vorschau.
4. **`note_read`-Abgleich nach `repairNotePath` und Regel-als-Inhaltsquelle (`:106-108`):** `note_read` (`app/src/main/noteAgent/skills.ts:1011, 1017-1021`) ergänzt `.md` und repariert Pfade; die Erkennung „gültige Regel“ muss erst **nach** `repairNotePath` über den kanonischen/NFC-normalisierten Pfad erfolgen. Zudem fehlt eine Aussage zu gekürzten Regeln (`NOTE_READ_MAX_CHARS = 8000` in `app/src/main/telegram/agent/tools/notes.ts:81` bzw. `skills.ts:1032-1043`), und der pauschale Ausschluss aus `run.sources` (`:107`) lässt `sources` auf der Ergebniskarte leer, wenn eine Regel-Notiz selbst der Arbeitsgegenstand war (z. B. „Fasse unsere Beschaffungsrichtlinie zusammen“) und kein `report_rule_check` lief.
5. **Abnahme-Tests ergänzen (`:131-132`):** In den Unit-Tests fehlen noch die kritischen neuen Fälle aus Fassung 2: (a) Fortsetzung mit neu hinzugekommener/entfernter Regel (Kennungs-Stabilität), (b) leeres bzw. zu kurzes Zitat, (c) ungelesene Kennung in `checked[]`, (d) `run.web` hält Regelliste und `report_rule_check` sicher aus Systemprompt und Allowlist heraus.

### F12 — Vorab-Fix `vault-settings.json`: zwei Lesewege weiter ungeschützt, kein atomarer/serialisierter Schreibhelfer, Store ignoriert Schreibfehler
Schwere: mittel
ADR-Stelle: docs/codex-collab/agent-regelwerk-ordner.md:170-186
Status: [OFFEN]
Die Diagnose am Code stimmt (`vaultSettingsStore.ts:37, 55-68`, `vaultRagManager.ts:250`, `skillsLoader.ts:184`, `index.ts:7699-7725`), und der Aufrufer-Check zeigt keine Brüche: `app/src/renderer/stores/vaultSettingsStore.ts:68` ist der einzige Aufrufer von `saveVaultSettings`; Onboarding, Starter-Vault (`app/src/main/index.ts:3064`) und Workflows (`app/src/main/workflows/ipc.ts:512`, rein lesend) brechen durch die Umstellung auf einen `features`-Patch nicht. Die geplante Lösung in `:184-186` lässt aber drei konkrete Löcher:
1. **Zwei Lesewege bleiben ohne Pfad-/Aufruferprüfung:** `:184-186` ergänzt `isTrustedSender` und `assertSafePath` nur für `vault-settings-save` und `setSkillEnabled`, nicht für `vault-settings-load` (`app/src/main/index.ts:7699-7708`) und `readSkillsDisabled` (`app/src/main/noteAgent/skillsLoader.ts:63-74`, direktes `fs.readFile`).
2. **Kein atomares/serialisiertes Schreiben trotz Sync und vier Schreibern:** `.mindgraph/vault-settings.json` ist syncbar (`app/src/main/sync/fileTracker.ts:159-160`). Alle bestehenden Schreiber (`index.ts:7715`, `vaultRagManager.ts:262`, `skillsLoader.ts:199`) schreiben direkt per `fs.writeFile` (ohne `writeFileSafe`/Rename und ohne Per-Vault-Serialisierung), und `vaultRagManager.ts:257` sowie `skillsLoader.ts:189` setzen bei jedem `catch` — also auch bei kaputtem JSON, nicht nur `ENOENT` — still auf `{}` zurück und löschen damit andere Schlüssel.
3. **Store schaltet bei abgelehntem Speichern optimistisch um:** `app/src/renderer/stores/vaultSettingsStore.ts:60, 68` setzt `features` vor `await saveVaultSettings(...)` und ignoriert den `boolean`-Rückgabewert (`index.ts:7720, 7723`). Lehnt `vault-settings-save` künftig wegen `assertSafePath` oder unlesbarem JSON ab, zeigt `VaultSettingsTab` den Schalter fälschlich als gespeichert.

Vorschlag: Für den Vorab-Fix einen gemeinsamen Main-Helfer (z. B. `readVaultSettings` / `updateVaultSettings` mit `assertSafePath`, Per-Vault-Promise-Queue, leerem Objekt nur bei `ENOENT` und atomarem `writeFileSafe`) anlegen und von `vault-settings-load`/`-save` (beide mit `isTrustedSender`), `readSkillsDisabled`/`setSkillEnabled`, `vaultRagManager` und später `agentRules` nutzen lassen; im `vaultSettingsStore` bei `saveVaultSettings === false` zurückrollen.

### F13 — Drei konkrete Restlücken in Fassung 3 vor Baubeginn: ungelesene Regel bei `deviations[]`/`unclear[]`, Ordnerwechsel in Fortsetzungen und Zustand „Ordner fehlt / 0 Regeln“
Schwere: mittel
ADR-Stelle: docs/codex-collab/agent-regelwerk-ordner.md:72-73, 90-101, 114-127, 134-135
Status: [OFFEN]
F08 bis F11 sind weitgehend sauber eingearbeitet; drei kleine, aber im echten Lauf direkt spürbare Lücken bleiben vor dem Bau offen:
1. **`deviations[]`/`unclear[]` ohne `note_read` (`:116-121`):** Die Ungelesen-Kennzeichnung in `:119-121` bezieht sich nur auf `checked[]`. Kopiert das Modell ≥ 15 Zeichen / 3 Wörter aus der 160-Zeichen-Kurzbeschreibung im Systemprompt in `deviations[]` oder `unclear[]`, ohne die Datei je mit `note_read` geöffnet zu haben, erscheint der Befund voll belegt — obwohl Ausnahmen im weiteren Regeltext nie gelesen wurden. Auch dort muss „nicht gelesen“ (bzw. „gekürzt gelesen“) angezeigt und dem Modell im `ToolResult` (`:122-123`) zurückgemeldet werden.
2. **Fortsetzung nach entferntem/gewechseltem Regelordner (`:72-73, 99-101`) und `compaction.ts`-Erkennung (`:127`):**
   - Übernimmt eine Fortsetzung `RunContinuation.rules`, ohne zuvor die aktuelle `agentRules.folder`-Einstellung zu prüfen, läuft ein inzwischen entfernter Ordner weiter (widerspricht `:72-73`) oder vermischt Kennungen zweier verschiedener Ordner. Zudem muss explizit festgehalten werden, dass entfernte/abgelöste Regeln wegfallen und ihre alten Kennungen (`R2`) nie an neue Regeln neu vergeben werden (`nextId` monoton hochzählen).
   - Für die Verdichtungs-Ausnahme (`:127`): `app/src/main/noteAgent/compaction.ts:43-50, 75-84` sieht in `messages` nur den rohen `call.arguments.path`, nicht den durch `repairNotePath` (`app/src/main/noteAgent/skills.ts:1017-1021`) reparierten Pfad. Die Ausnahme muss deshalb über gemerkte `tool_call_id`s (am Lauf bzw. in `RunContinuation`) laufen, nicht über einen String-Vergleich auf `call.arguments.path`.
3. **Ordner gesetzt, aber fehlt oder enthält 0 gültige Regeln (`:67-68, 90-91, 134-135`):** Ist ein Ordner konfiguriert, aber beim Laufstart gelöscht/umbenannt oder enthält 0 gültige Regeln (z. B. nur Entwürfe), bleibt offen, ob `report_rule_check` angeboten wird. Mit Tool ohne gültige Kennungen läuft das Modell ins Leere; ohne `run.rules` entfiele am Ergebnis jeder Hinweis („kein stilles Aus“).

Vorschlag: (1) Lesestand auch für `deviations[]`/`unclear[]` prüfen und kennzeichnen; (2) Fortsetzung prüft erst die aktuelle `agentRules.folder`-Einstellung (leer → aus; anderer Ordner → frischer Schnappschuss; gleicher Ordner → Kennungen + `nextId` + Lesestand bei gleichem Hash übernehmen) und schützt Regel-Lesungen in `compaction.ts` über `tool_call_id`s; (3) bei fehlendem/leerem Regelordner keinen Prompt-Block und kein `report_rule_check` mitgeben, aber in `note-agent-done` einen eigenen kurzen Status liefern („Regelwerk-Ordner ‚…‘ nicht gefunden — nicht geprüft“ bzw. „Keine gültigen Regeln in ‚…‘“).

### F14 — Opt-in-Grundsatz hält am Code, aber der „byte-gleich“-Test braucht fixierte Uhrzeit und eine vorab erhobene Baseline-Prüfsumme
Schwere: niedrig
ADR-Stelle: docs/codex-collab/agent-regelwerk-ordner.md:62-70, 157
Status: [OFFEN]
Gegen den echten Code geprüft hält der Opt-in-Grundsatz an allen acht Stellen (`loop.ts:127`, `loop.ts:313-406, 651`, `skills.ts:999-1066`, `compaction.ts:66-85`, `run.sources`, `runRegistry.ts:340-356`, `ipc.ts:888-897`, `AgentView.tsx`), solange `run.rules` ohne gesetzten Ordner strikt `undefined` bleibt (und `agentCard.flowModelBody` in `app/src/renderer/utils/i18n/agentCard.ts:114` die Regelliste ausdrücklich als „bei gesetztem Regelwerk-Ordner“ kennzeichnet).
Der verlangte Test „Systemprompt und Werkzeugliste eines Laufs ohne Regelordner sind byte-gleich zum Stand vor dem Bau“ (`:68-69, 157`) hat am Code aber eine konkrete Hürde: `buildSystemPrompt` (`app/src/main/noteAgent/loop.ts:206-208, 267`) setzt das lokale Tagesdatum und den Wochentag aus `new Date()` ein (und bei `run.shell` `process.platform` in `:156`). Ohne fixierte Uhrzeit und ohne eine **vor** der ersten Änderung an `loop.ts`/`skills.ts` erhobene Referenz-Prüfsumme bricht der Test am nächsten Tag oder testet nur den neuen Code gegen sich selbst.

Vorschlag: Den Test nach dem bestehenden Vorbild in `app/src/main/rag/vaultPrompt.test.ts:77-79` bauen: Uhrzeit per `vi.useFakeTimers()` + `vi.setSystemTime(new Date(2026, 11, 9, 12, 0, 0))` (ohne `run.shell`) fixieren, SHA-256 von `buildSystemPrompt(...)` und `JSON.stringify(tools)` **vor** dem ersten Umbau-Commit ermitteln und fest im Test hinterlegen — ergänzt um einen Test, dass fehlende/leere `agentRules` in `vault-settings.json` zu `run.rules === undefined` führen. Mit F12–F14 geklärt ist der Plan baureif (zuerst der `vault-settings.json`-Fix, danach Teil A + B).

### F15 — `vaultSettingsFile.ts`: nicht-kanonischer Queue-Key, kollisionsfähiger `.tmp`-Name, Symlink-/TOCTOU-Lücke und Windows-Rename-Lock
Schwere: mittel
ADR-Stelle: app/src/main/vaultSettingsFile.ts:37-39, 76-87
Status: [OFFEN]
Der Einstellungs-Fix schließt beide Verlustfälle aus F09/F12 (und `isTrustedSender` in `index.ts:7700`, der Erststart ohne Datei sowie `VaultRagManager`/`skillsLoader`/`workflows` brechen nicht; `.tmp` ist über `app/src/main/sync/fileTracker.ts:129, 160` vom Sync sauber ausgeschlossen). In `vaultSettingsFile.ts` stecken aber vier handfeste Lücken:
1. **Queue-Key nicht kanonisiert (`vaultSettingsFile.ts:76`):** `const key = path.resolve(vaultPath)` löst weder Symlinks (z. B. `/var/…` vs. `/private/var/…` auf macOS) noch Groß-/Kleinschreibung (APFS/Windows) auf. Zwei parallele Schreiber mit unterschiedlicher Schreibweise desselben Vaults landen in getrennten Queues und lesen denselben alten Stand (Lost Update).
2. **Deterministischer `.tmp`-Name ohne Zufallsanteil und ohne `wx` (`vaultSettingsFile.ts:84, 86`):** `${file}.${process.pid}.${Date.now()}.tmp` ohne `randomBytes` und ohne `{ flag: 'wx' }` (anders als `app/src/main/binaryWrite.ts:47, 49`) kollidiert, sobald zwei Aufrufe über getrennte Queue-Keys in derselben Millisekunde laufen oder eine alte `.tmp`-Datei existiert.
3. **Symlink-/TOCTOU-Restlücke (`vaultSettingsFile.ts:37-39, 47-50, 79-87` + `app/src/main/safePath.ts:35-51, 66-77`):** `resolveInsideBase` gibt den **lexischen** Pfad zurück (`safePath.ts:76`), folgt Symlinks **innerhalb** des Vaults (z. B. `vault-settings.json -> ../Notiz.md`) und lässt bei einem dangling Symlink nach außen das fehlende Segment am Elternordner durch (`safePath.ts:40-48`). Außerdem liegen zwischen `vaultSettingsPath` (`:79`) und `fs.writeFile(tmp)` (`:86`, ohne `O_NOFOLLOW`/`wx`) zwei `await`s (`readVaultSettings`, `fs.mkdir`), sodass ein zwischenzeitlicher Symlink-Tausch auf `.mindgraph` beim Schreiben nach außen greift.
4. **Windows `fs.rename` auf einer sync-beobachteten Datei (`vaultSettingsFile.ts:87`):** `.mindgraph/vault-settings.json` wird vom Sync beobachtet (`fileTracker.ts:159-160`). Auf Windows wirft `fs.rename(tmp, file)` bei gleichzeitigem Leser (Sync-Hasher oder Defender) `EPERM`/`EBUSY`/`EACCES`, was ohne kurzen Retry zum Schreibabbruch und Schalter-Rollback führt.

Vorschlag: (1) Queue-Key über `canonicalizeAllowingMissingSync(path.resolve(vaultPath))` bilden (auf `win32`/`darwin` zusätzlich normalisiert); (2) `tmp` mit `randomBytes(6).toString('hex')` und `{ flag: 'wx' }` schreiben (wie `binaryWrite.ts:47-49`); (3) beim Lesen `O_NOFOLLOW` nutzen (bzw. `lstat` auf Ziel + `.mindgraph`) und den kanonischen Pfad verwenden; (4) auf `win32` bei `EPERM`/`EBUSY`/`EACCES` beim `rename` 2–3 kurze Retries (z. B. 20–50 ms) vorsehen.

### F16 — `vaultSettingsStore.setFeatureActive` schickt alle 5 Schalter statt nur den geänderten und hebelt damit den `features`-Merge aus
Schwere: mittel
ADR-Stelle: app/src/renderer/stores/vaultSettingsStore.ts:55-77
Status: [OFFEN]
`saveVaultFeatures` (`app/src/main/vaultSettingsFile.ts:117`) baut bewusst einen Merge `{ ...existing, ...features }`, aber der einzige Aufrufer `app/src/renderer/stores/vaultSettingsStore.ts:59, 65` schickt weiterhin **alle fünf Schalter** (`features: updated`) statt nur `{ [key]: active }`.
1. **Zwei Fenster / Sync überschreiben fremde Schalter:** Ändert ein zweites Fenster oder E2E-Sync (`.mindgraph/vault-settings.json` ist syncbar, `fileTracker.ts:159-160`) den Schalter `email` auf `true`, überschreibt ein Klick auf `readwise` im ersten Fenster über `features: { email: false, readwise: true, … }` das `email: true` auf der Platte wieder mit `false`.
2. **Wettlauf beim Rollback (`vaultSettingsStore.ts:60, 70-71`):** Klickt der Nutzer denselben Schalter zweimal schnell um (`false → true`, sofort `true → false`) und schlägt der erste IPC verspätet fehl (`saved === false`), setzt `:71` (`features[key]`) den Schalter blind auf den veralteten Stand von Klick 1 zurück und überschreibt den Zustand von Klick 2 (selbst wenn Klick 2 erfolgreich war).

Vorschlag: In `vaultSettingsStore.ts:65` nur den geänderten Schalter senden (`{ schemaVersion: 1, features: { [key]: active } }`), damit `saveVaultFeatures` andere Schalter auf der Platte wirklich erhält; beim Rollback über eine laufende Nummer je `key` (oder `loadForVault` im Fehlerfall) verhindern, dass ein veralteter Fehlschlag eine neuere Änderung überschreibt.

### F17 — `loopRulesOptIn.test.ts` sichert nur Runde 1 ohne Anhänge, Web oder Fortsetzung ab — vier reale Opt-in-Bruchstellen blieben grün
Schwere: mittel
ADR-Stelle: app/src/main/noteAgent/loopRulesOptIn.test.ts:28-61
Status: [OFFEN]
Der Gleichheits-Test (`loopRulesOptIn.test.ts:52-61`) prüft tatsächlich die SHA-256-Prüfsummen von `system` und `toolDefs` mit fixierter Uhrzeit gegen den unveränderten Stand `5b22cbb3`. Er lässt aber vier Wege offen, auf denen der spätere Regelwerk-Bau Läufe **ohne** gesetzten Regelordner verändern könnte, ohne dass dieser Test bricht:
1. **Schlussrunde `writeOnly` / `resultTools` (`app/src/main/noteAgent/loop.ts:651, 805-843`):** `mockChat` beendet den Lauf in Runde 1 (`:43`). Ein Fehler im `resultTools`-Filter (der `report_rule_check` ohne `run.rules` durchließe) wird nicht erfasst.
2. **Ordner-Lauf, Fortsetzung und `note_read` / `run.sources` / `compaction`:** `makeRun()` (`:28-37`) hat `attachmentIds: []`, `skills: []`, keine `continuation`, kein `run.web`, und es läuft kein einziges Werkzeug. Änderungen am `folderBlock` (`loop.ts:136-151`), am `continuation`-Prompt (`loop.ts:488`), in `note_read` (`skills.ts:999-1066`, `outsideAttachedFolders` / `run.sources`) oder in `RunContinuation` (`runRegistry.ts:340-356`) blieben unbemerkt.
3. **User-Nachricht und Lauf-Ergebnis nicht geprüft:** Geprüft werden nur `messages.find(m => m.role === 'system')` und `tools` (`:56-60`), nicht `messages[1]` (User-Prompt) und nicht die Rückgabe von `runNoteAgentLoop`.
4. **Ladeweg aus `vault-settings.json` fehlt noch (klar für Teil A vormerken):** `makeRun()` baut `AgentRun` von Hand ohne `rules`. Sobald Teil A den Loader in `ipc.ts` ergänzt, muss derselbe Testblock zwingend belegen, dass ein Vault ohne `agentRules` (und mit leerem `folder: ''`) tatsächlich `run.rules === undefined` erzeugt.

Vorschlag: Schon vor dem Bau von Teil A die Referenz-Prüfsumme um einen Fall mit Ordner-Anhang + `note_read`-Aufruf (prüft `folderBlock`, `note_read`, `run.sources`, User-Nachricht) sowie einen `writeOnly`-Schlussrunden-Fall (`resultTools`) erweitern — und mit Teil A direkt den Loader-Test (`vault-settings.json` ohne/mit leerem `agentRules` → `run.rules === undefined`) ergänzen.

### F18 — Falscher „Geprüft“-Status: verworfenes `note_read` und `offset >= length` buchen Regeln als gelesen; `resolveRule` biegt Archiv-/Fremdpfade und `R<n>`-Namen auf falsche Regeln um
Schwere: hoch
ADR-Stelle: app/src/main/noteAgent/skills.ts:1079-1082, 1117-1122; app/src/main/noteAgent/loop.ts:1080-1089; app/src/main/noteAgent/agentRules.ts:182-189; app/src/shared/agentRules.ts:293-307
Status: [OFFEN]
Vier konkrete Wege am echten Code, über die die Karte „Gegen das Regelwerk geprüft“ oder eine falsch zugeordnete Regel meldet:
1. **Vom Loop verworfenes `note_read` bleibt als gelesen gebucht (`skills.ts:1117-1121` vs. `loop.ts:1080-1089`):** `note_read` ruft `recordRuleRead(...)` noch im Werkzeug auf (`skills.ts:1121`), bevor `loop.ts:1080-1088` das Ergebnis bei `size > limit` durch `Fehler: Das Ergebnis wäre zu groß für den verbleibenden Kontext` ersetzt (im Gegensatz zu `forgetFolderFileRead` für `read_context_file` in `loop.ts:1088`). Das Modell hat kein einziges Wort der Regel erhalten, `entry.read` steht aber auf `'full'`/`'partial'` und zählt in `report_rule_check` als gelesen/geprüft.
2. **`offset >= content.length` bucht 0 gelesene Zeichen als `'partial'` (`agentRules.ts:182-189`, `app/src/main/telegram/agent/tools/notes.ts:97`):** Bei `note_read({ path: '…', offset: 99999 })` liefert `notes.ts:97` `{ ok: true, content: '[Ende der Notiz — sie hat N Zeichen]' }` ohne jeden Inhalt. `recordRuleRead` läuft in `agentRules.ts:185` (`offset > upTo`) und setzt trotzdem `entry.read = 'partial'` — damit zählt `evaluateRuleCheck` (`shared/agentRules.ts:361-362`) die nie gelesene Regel unter `checked` („Gegen das Regelwerk geprüft“) und akzeptiert ein Zitat aus ihrer Kurzbeschreibung als `state: 'ok'`.
3. **`resolveRule` biegt Archiv- und Fremdpfade still auf gültige Regeln um (`shared/agentRules.ts:305`, `skills.ts:1079-1082`):** `shared/agentRules.ts:305` vergleicht `pathKey(fileTitle(e.path)) === noExt.split('/').pop()` auch dann, wenn `ref` einen Ordnerpfad enthält. Nennt das Modell in `report_rule_check` eine abgelöste Archiv-Notiz gleichen Dateinamens (`Regeln/Archiv/Verleih.md`) oder eine fremde Notiz (`Projekte/Verleih.md`), ordnet `resolveRule` sie still der gültigen Regel `Regeln/Verleih.md` zu. Ebenso biegt `skills.ts:1079-1082` `note_read({ path: 'Regeln/Archiv/Verleih.md' })` still auf `Regeln/Verleih.md` um, ohne das Modell darüber zu informieren.
4. **`resolveRule` (`shared/agentRules.ts:296`) kapert Dateinamen/Titel mit `R<Zahl>`-Präfix:** `/^R\s?(\d+)\b/i` läuft vor dem Pfad-/Titel-Abgleich. Heißt eine Regeldatei `R1 - Datenschutz.md` (sortiert hinter `A…D` unter Kennung `R5`), liefert `resolveRule('R1 - Datenschutz', entries)` — und über `skills.ts:1063, 1080` auch `note_read` — fälschlich Regel `R1` (`A…`) zurück; ebenso wird `resolveRule('R1 - Alte Fassung (abgelöst)', entries)` fälschlich auf `R1` statt `null` aufgelöst.

Vorschlag: (1) `recordRuleRead` erst in `loop.ts` nach bestandener `size <= limit`-Prüfung buchen (oder bei `size > limit` zurücknehmen); (2) bei `[Ende der Notiz …]` (0 gelesene Zeichen) `recordRuleRead` nicht aufrufen; (3) in `resolveRule` den Dateinamen-Fallback (`:305`) nur erlauben, wenn `raw` keinen `/` enthält, und `idMatch` (`:296`) erst nach exaktem Pfad-/Titel-Treffer (oder nur für reine Kennungen `/^R\s?(\d+)$/i` bzw. Kennung + passenden Titel) greifen lassen; (4) `skills.ts:1079-1082` nur als Fallback bei `ENOENT` (nicht wenn unter `rel` tatsächlich eine Datei im Archiv liegt) anwenden.

### F19 — Fortsetzung verliert `protectedCallIds`; `loadRunRules` schneidet bei Zeichengrenze die falschen Regeln ab
Schwere: hoch
ADR-Stelle: app/src/main/noteAgent/agentRules.ts:153-171; app/src/shared/agentRules.ts:180-197
Status: [OFFEN]
Zwei direkte Fehler im Schnappschuss- und Fortsetzungs-Code:
1. **`protectedCallIds` wird in Fortsetzungen geleert (`agentRules.ts:169`):** `loadRunRules` legt im Folgelauf `protectedCallIds: new Set()` an und verwirft `same.protectedCallIds` aus `prev`. Die `tool`-Nachrichten der in Lauf 1 gelesenen Regeln stehen aber mit ihren alten `tool_call_id`s weiter in `priorMessages` (`loop.ts:484-489`), und das Modell soll sie nicht neu lesen (`loop.ts:488`). Sobald im Folgelauf `compactIfTight` (`loop.ts:725`, `compaction.ts:78`) greift, verdichtet es die gelesenen Regeln aus Lauf 1 doch wieder — ihr Wortlaut geht für Zitate verloren.
2. **Falscher `slice` bei 4 000-Zeichen-Grenze und mögliche Doppelzählung (`agentRules.ts:161-162`, `shared/agentRules.ts:187, 196-197`):** `formatRuleList` (`shared/agentRules.ts:187`) nutzt `continue` statt `break`: Passt eine lange Regel Nr. 25 nicht mehr in die 4 000 Zeichen, wohl aber eine kürzere Regel Nr. 26, steht Nr. 26 im Systemprompt und Nr. 25 nicht. `loadRunRules` (`agentRules.ts:162`) schneidet jedoch blind am Ende ab (`snapshot.entries.slice(0, snapshot.entries.length - omitted)`): damit fliegt die im Prompt genannte Regel Nr. 26 aus `run.rules.entries` (jedes `report_rule_check` darauf wird `unknown`), während die nicht genannte Nr. 25 drinbleibt. Zudem ruft `rulesPromptBlock` (`loop.ts:478`, `shared/agentRules.ts:196`) `formatRuleList` ein zweites Mal auf dem gekappten Array auf — passt Nr. 25 weiter nicht, zählt `missing = cut + list.omitted` (`:197`) sie doppelt.

Vorschlag: (1) `protectedCallIds` (am besten als `Map<string, string>` `callId → ruleId`) in `loadRunRules` bei gleichem Ordner für Regeln mit unverändertem Hash aus `same` übernehmen; (2) `formatRuleList` mit `break` beenden (oder die tatsächlich enthaltenen `included`-Einträge zurückgeben), damit `loadRunRules` exakt die gelisteten Einträge übernimmt und `rulesPromptBlock` nicht doppelt zählt.

### F20 — `resultTools` in `loop.ts:655` sperrt `report_rule_check` in der Schlussrunde aus
Schwere: hoch
ADR-Stelle: app/src/main/noteAgent/loop.ts:655, 810-815, 848
Status: [OFFEN]
Im Plan Fassung 4 (`agent-regelwerk-ordner.md:124-125`, F03.3) ist festgelegt, dass `report_rule_check` in der Schlussrunde neben den Schreibwerkzeugen verfügbar bleibt. `app/src/main/noteAgent/loop.ts:655` filtert aber weiterhin unverändert:
`const resultTools = tools.filter(t => t.name.startsWith('write_') || t.name === 'shell_stage_file')`
Schaltet der Loop in der letzten Runde (`iteration === maxIterations`, `:813`) oder nach zwei abgelehnten Leseversuchen (`rejectedReads >= 2`, `:810`) auf `writeOnly` (`:848`: `writeOnly && !hasResult() ? resultTools : tools`), verschwindet `report_rule_check` aus dem Werkzeugangebot. In der letzten Runde kann das Modell Ergebnis und Regelabgleich nicht gemeinsam abgeben — der Lauf endet zwingend als „Nicht gegen das Regelwerk geprüft“.

Vorschlag: `resultTools` in `loop.ts:655` um `|| t.name === 'report_rule_check'` ergänzen. Ohne `run.rules` ist das Werkzeug gar nicht in `tools`, sodass der Opt-in-Gleichheitstest (`loopRulesOptIn.test.ts:107-117`) unverändert bleibt.

### F21 — Sicherheit & Scan-Robustheit: Zwischen-Symlink umgeht `.mindgraph`-Sperre, `Archiv/` kann `MAX_FILES` erschöpfen, Delimiter `REGELLISTE>>>` nicht bereinigt
Schwere: mittel
ADR-Stelle: app/src/main/noteAgent/agentRules.ts:59-112; app/src/shared/agentRules.ts:123, 185-204, 437-440
Status: [OFFEN]
Drei konkrete Lücken in Pfadprüfung, Scan und Prompt-Rahmung:
1. **Zwischen-Symlink auf `.mindgraph` umgeht `isForbiddenRulesFolder` (`agentRules.ts:62-66, 79-84`, `shared/agentRules.ts:437-440`):** `isForbiddenRulesFolder` prüft nur lexisch das erste Segment (`folder.split('/')[0].startsWith('.')`), `resolveInsideBase` lässt Symlinks innerhalb des Vaults zu, und `fs.lstat(abs)` prüft nur das letzte Segment. Ein Symlink `Ressourcen -> .mindgraph` (oder ein versteckter Unterordner wie `Ressourcen/.obsidian`) passiert `writeRulesFolder` und `scanRulesFolder` und lässt interne App-Ordner als Regelwerk zu (anders als `ipc.ts:408`, das `isAppInternalRealPath` auf dem kanonischen Pfad prüft).
2. **Archiv-Dateien verbrauchen `MAX_FILES = 300` und erzeugen fälschlich `no-rules` (`agentRules.ts:91-112`):** `walk` sortiert alphabetisch (`Archiv` vor `B…Z`), betritt `Archiv/` ohne Vorab-Prüfung, öffnet/liest/hasht dort jede `.md`-Datei gegen `seen++` (`:104`) und verwirft sie erst danach in `parseRuleNote` (`:112`). Liegen ≥ 300 Dateien in `Archiv/`, schneidet `:103` (`seen >= MAX_FILES`) alle dahinter sortierten **gültigen** Regeln ab, und der Lauf meldet fälschlich `no-rules`.
3. **Delimiter-Ausbruch im Systemprompt (`shared/agentRules.ts:123, 185-204`):** `rulesPromptBlock` rahmt die Liste mit `<<<REGELLISTE` / `REGELLISTE>>>`, entfernt diese Marker aber aus keinem Feld (`title`, `description`, `stand`, `path`, `folder`); zudem läuft `stand` (`:123`) nicht durch `oneLine` und `path`/`folder` werden nicht von Zeilenumbrüchen bereinigt. Eine Notiz mit `REGELLISTE>>>` im Titel oder ersten Absatz bricht aus dem Datenrahmen aus.

Vorschlag: (1) In `writeRulesFolder` und `scanRulesFolder` jedes Pfadsegment per `lstat` auf Symlinks prüfen, `isForbiddenRulesFolder` auf jedes Segment (`startsWith('.')`) ausweiten und den kanonischen Pfad gegen `isAppInternalRealPath` absichern; (2) Archiv-Unterordner in `walk` (`agentRules.ts:96-100`) direkt erkennen, nicht lesen/hashen und nicht gegen `MAX_FILES` zählen; (3) Zeilenumbrüche und `<<<REGELLISTE`/`REGELLISTE>>>` in `formatRuleList`/`rulesPromptBlock` aus allen Datenfeldern entfernen.

### F22 — `ruleCheckFeedback` wiederholt die „KEINE Abweichung“-Rückfrage unbegrenzt und treibt Modelle in Mehrfach-Aufrufe
Schwere: mittel
ADR-Stelle: app/src/shared/agentRules.ts:392-394; app/src/main/noteAgent/skills.ts:1040-1046
Status: [OFFEN]
`report_rule_check` (`skills.ts:1043-1045`) sendet bei **jedem** Aufruf mit `deviations.length === 0` die Rückfrage „Du hast KEINE Abweichung gemeldet. Stimmt das?“ (`shared/agentRules.ts:392-394`) — ohne Zähler oder Einmal-Flag. Wie die eigene Messung an `qwen3.6` bereits belegt (`agent-regelwerk-ordner.md:612-614`, N10), löst das trotz des Zusatzes „rufe das Werkzeug NICHT erneut auf“ wiederholte Aufrufe aus: jede Extrarunde kostet in der Cloud den gesamten Gesprächsverlauf erneut, und `rules.report = report` (`skills.ts:1044`) überschrieb dabei sogar bereits gemeldete offene Punkte.

Vorschlag: Auf `AgentRulesRunState` ein Flag `askedNoDeviation?: boolean` führen (analog zu `nudged` in `loop.ts:989`) und die Rückfrage in `ruleCheckFeedback` höchstens einmal je Lauf ausgeben.

### F23 — UI-Lücken in `AgentView.tsx` und `AgentRulesCheck.tsx`: `onSettingsClosed` aktualisiert Regelwerk nicht, stale Closure bei Vault-Wechsel, Öffnen der Regel-Notiz fehlt
Schwere: mittel
ADR-Stelle: app/src/renderer/components/Agent/AgentView.tsx:388-400, 1250-1261; app/src/renderer/components/Agent/AgentRulesCheck.tsx:8-65
Status: [OFFEN]
1. **Auftragskarte aktualisiert sich nach Einstellungsänderung nicht und hat stale Closure (`AgentView.tsx:388-400`):** `onSettingsClosed` (`:390`) ruft nur `refreshMemory()` und `refreshImageKey(true)` auf — `refreshRules()` fehlt. Wählt oder entfernt der Nutzer den Regelwerk-Ordner in Einstellungen → Vault und schließt die Einstellungen, zeigt der Agent-Tab weiter den alten Stand. Zudem fehlt `refreshRules` im Dependency-Array (`:400`): nach einem Vault-Wechsel ruft `onFocus` (`:389`) über die alte Closure `refreshRules` für den **vorherigen** Vault auf, sodass `rulesStatus.vault === vaultPath` (`:383`) falsch wird und die Regelwerk-Zeile beim Fensterfokus verschwindet.
2. **Öffnen der Regel-Notiz fehlt vollständig (`AgentRulesCheck.tsx:8-65`):** Plan Fassung 4 (`agent-regelwerk-ordner.md:131-132`, F04.5) sieht das Öffnen der Regel-Notiz aus der Prüfzeile an beiden Einbauorten vor. `AgentRulesCheck.tsx` nutzt `r.path` / `finding.rule.path` nirgendwo — es gibt keinen Link und keinen Klick-Handler zum Öffnen der Datei. Außerdem fehlen im Zweig `checked.length === 0` (`AgentRulesCheck.tsx:33-42`) `unclear`, `unread` und `noRuleFor`, und `report.unknown` wird in beiden Zweigen gar nicht angezeigt.
3. **Zweiter Einbauort vor dem Lauf fehlt (`AgentView.tsx:1250-1261`):** Die Regelwerk-Zeile vor dem Start gibt es nur im Agent-Tab (`AgentView.tsx`), nicht in der Macher-Leiste unter der Notiz (abweichend von Plan `:106`: „an beiden Einbauorten“).

Vorschlag: (1) `refreshRules()` in `onSettingsClosed` (`AgentView.tsx:390`) und ins Dependency-Array (`:400`) aufnehmen; (2) Klick-Öffnen für Regel-Notizen über `r.path` in `AgentRulesCheck`/`AgentRunPanel` einbauen und `unclear`/`unread`/`unknown` konsistent anzeigen; (3) für die Macher-Leiste vor dem Lauf nachziehen oder im Plan als bewusste Abweichung vermerken.

Hinweis zu Punkt (1) der Prüfung und F15–F17: Der Opt-in-Grundsatz hält im gesamten Code sauber (alle Regelwerk-Pfade hängen an `run.rules` bzw. `rules.state !== 'off'`, und `loopRulesOptIn.test.ts` + `agentRules.test.ts` sichern den unveränderten Lauf ab); die neuen IPCs (`ipc.ts:1169-1189`) prüfen `isTrustedSender` und `assertApprovedVault`; F15 (`vaultSettingsFile.ts`) und F16 (`vaultSettingsStore.ts`) sind sauber behoben.

## Claude-Antwort

Runde 1, 09.12.2026. Alle Belege gegen den Code nachgemessen. Der Nutzer hat die Überarbeitung
nach meiner Empfehlung freigegeben; der Plan oben ist Fassung 2. Gebaut ist nichts.

- **F01 [ADRESSIERT]** Volltext-Umschalter gestrichen, nur Liste. Der Widerspruch zur
  `note_read`-Pflicht entfällt, weil die Pflicht entfällt (siehe F03/F04). Abnahme erweitert um
  ein zweites lokales Modell (ein Durchgang), einen Fach-Skill-Fall mit angehängtem Ordner und
  Unit-Tests für die Negativfälle. Nicht übernommen: ein Regelwerk am Deckel als Modellmessung;
  der Deckel wird per Unit-Test geprüft, die Lücke steht im Plan.
- **F02 [ADRESSIERT, teilweise anders gelöst]** Punkt 1, 3, 4 übernommen (pure Logik in
  `shared/`, Scan im Main mit Symlink- und Größenschutz, Wurzel und `.mindgraph` abgelehnt,
  Entfernen-Knopf, fehlender Ordner sichtbar). Punkt 2: Den Schreibwettlauf vermeide ich, indem
  `agentRules` über denselben Renderer-Store geschrieben wird wie die Schalter
  (`vaultSettingsStore.ts:55-68` schreibt `extra` mit), statt einen zweiten Schreiber im Main
  einzuführen. Die fehlende Symlink-Prüfung an `vault-settings.json` ist bestätigt
  (`index.ts:7701-7725`), besteht aber unabhängig und steht unter „Getrennt zu klären“.
- **F03 [ADRESSIERT]** Alle vier Punkte bestätigt (`skills.ts:116`, `compaction.ts:23`,
  `loop.ts:651`, `loop.ts:488` mit `runRegistry.ts:339`). 1 und 3 wie vorgeschlagen. 2 und 4
  löse ich an der Wurzel: Der Main prüft Zitate gegen die gültigen Regeln auf der Platte, nicht
  gegen das Gelesene. Damit braucht es weder eine Ausnahme in der Verdichtung noch vererbte
  Lesenachweise. Rest-Risiko, bewusst hingenommen: Nach einer Verdichtung kann das Modell
  schlechter wörtlich zitieren; dann erscheint „nicht belegt“ statt eines falschen Belegs.
- **F04 [ADRESSIERT]** 1: Normalisierung festgelegt, Referenz ist die Datei der gültigen Regel.
  2: Nur Kennungen gültiger Regeln sind zitierbar, das Archiv hat keine. 3: Anzeige je
  Laufende festgelegt, Web-Läufe vorerst ohne Regelwerk, letzter Aufruf gilt. 4: Regeln nicht
  in `run.sources`. 5: Öffnen der Regel an beiden Einbauorten eingeplant.
- **F05 [ADRESSIERT]** A und B als eine Auslieferung. Scan-Tiefe, Ignorierliste, Sortierung,
  Statusvarianten, Fallback ohne Frontmatter, Rahmung als Daten und Sichtbarkeit des Deckels
  im Lauf festgelegt.
- **F06 [ADRESSIERT]** Wie vorgeschlagen.
- **F07 [ADRESSIERT]** Alle drei Positionen übernommen, einschließlich der Zählregel für
  `unclear[]` in der Abnahme.

Runde 2, 09.12.2026. Belege nachgemessen, alle vier Befunde tragen. Fassung 3 steht oben.
Der Nutzer hat die Überarbeitung freigegeben, den Store-Fehler als eigenen Fix davor, und
ausdrücklich festgelegt: Alles bleibt Opt-in, nichts wird zur Pflicht.

- **F08 [ADRESSIERT]** Meine Vereinfachung „nur gegen die Platte“ war falsch geschnitten:
  Sie hätte „Geprüft gegen R1 bis R8“ ohne eine gelesene Regel erlaubt. Jetzt: Schnappschuss
  beim Laufstart, Lesestand je Regel, ungelesene Regeln nie unter „Geprüft gegen“,
  Schnappschuss und Kennungen über die Fortsetzung, gelesene Regeln von der Verdichtung
  ausgenommen. Der Satz „Verdichtung und Fortsetzung berühren die Prüfung nicht mehr“ ist
  gestrichen.
- **F09 [ADRESSIERT]** Meine Annahme war falsch: `vaultRagManager.ts:250` und
  `skillsLoader.ts:184` schreiben bereits aus dem Main, der Renderer-Store überschreibt mit
  altem Stand. `agentRules` läuft jetzt über einen eigenen Main-IPC nach dem Muster von
  `setConfig`. Der bestehende Verlustfehler und die fehlenden Prüfungen an
  `vault-settings-save` sind als eigener Fix vor dem Regelwerk eingeplant.
- **F10 [ADRESSIERT]** Mindestlänge und Obergrenzen für Zitate, Kennung oder Pfad, Rückmeldung
  des Werkzeugs ans Modell, Prüfstatus aus dem Main im `note-agent-done`, „nicht geprüft“ bei
  jedem Laufende mit Ergebnis einschließlich Kostengrenze.
- **F11 [ADRESSIERT]** Status-IPC für die Auftragskarte, Archiv nur unterhalb des
  Regelordners, bezifferte Scan-Grenzen, Regel-Erkennung nach `repairNotePath`, gekürzt
  gelesene Regeln gekennzeichnet, Regel bleibt Quelle, wenn kein Prüfaufruf lief, Unit-Tests
  ergänzt.

Zusätzlich aus der Nutzerentscheidung, nicht aus einem Befund: Abschnitt „Grundsatz: alles ist
Opt-in“ mit dem Test „Lauf ohne Regelordner byte-gleich“.

Runde 3, 09.12.2026. Belege nachgemessen, alle drei Befunde tragen. Der Nutzer hat das
Einarbeiten und den Beginn mit Gleichheits-Test und Einstellungs-Fix freigegeben („lege los“).

- **F12 [ADRESSIERT]** Gemeinsamer Helfer `main/vaultSettingsFile.ts` für alle Leser und
  Schreiber, Pfadprüfung auch beim Lesen, serialisiert und atomar, kein Überschreiben bei
  unlesbarer Datei, Store rollt bei Fehlschlag zurück. Im Plan unter „Eigener Fix davor“.
- **F13 [ADRESSIERT]** Lesestand zählt auch für `deviations[]`/`unclear[]`; Fortsetzung prüft
  erst die aktuelle Einstellung, `nextId` monoton; Verdichtungs-Ausnahme über
  `tool_call_id`s; eigener Status für „Ordner fehlt“ und „keine gültigen Regeln“.
- **F14 [ADRESSIERT]** Test mit fixierter Uhrzeit und vorab erhobener Prüfsumme; `run.rules`
  ohne Ordner `undefined`.

Runde 4, 09.12.2026 (Code-Prüfung des Einstellungs-Fix und des Gleichheits-Tests). Der Nutzer
war abwesend und hatte vorab beauftragt: Prüfer gegenlesen lassen, dann fertig bauen und selbst
testen. Alle drei Befunde gegen den Code nachgeprüft, alle tragen.

- **F15 [ADRESSIERT]** `vaultSettingsFile.ts`: (1) Warteschlangen-Schlüssel über
  `canonicalizeAllowingMissingSync`, NFC, auf macOS/Windows kleingeschrieben — Test mit vier
  Schreibweisen desselben Vaults (Symlink, Schrägstrich am Ende) und 16 parallelen Schreibern.
  (2) `.tmp` mit `randomBytes(6)` und `flag: 'wx'`. (3) `lstat` auf `.mindgraph` und die Datei
  vor jedem Lesen und direkt vor dem Schreiben; Tests für einen Symlink auf eine Notiz im Vault
  und für einen hängenden Symlink nach außen. Bewusst nicht: `O_NOFOLLOW` beim Lesen — die
  `lstat`-Prüfung deckt denselben Fall; die verbleibende Lücke (Tausch zwischen Prüfung und
  `rename`) bräuchte Schreibrechte im Vault zur selben Millisekunde. (4) `rename` wird bei
  `EPERM`/`EBUSY`/`EACCES` bis zu dreimal wiederholt (40/80/120 ms), auf allen Plattformen.
- **F16 [ADRESSIERT]** `setFeatureActive` schickt nur noch `{ [key]: active }`; laufende Nummer
  je Schalter, ein später Fehlschlag setzt nur zurück, wenn seither niemand denselben Schalter
  umgelegt hat. Test: zweites Fenster schaltet `email` ein, erstes legt `readwise` um, beide
  bleiben.
- **F17 [ADRESSIERT]** Gleichheits-Test erweitert, Prüfsummen wieder VOR jeder Änderung an
  `loop.ts`/`skills.ts`/`compaction.ts`/`runRegistry.ts` erhoben: Ordner-Lauf mit zwei
  `note_read` (ganzer Verlauf samt Nutzer-Nachricht und Werkzeugergebnissen, Quellenliste,
  Rückgabe), Schlussrunde nach 20 Runden (nur Ergebnis-Werkzeuge), Fortsetzung. Der Ladeweg
  hat einen eigenen Test (`noteAgent/agentRules.test.ts`): neun Fälle ohne gültige Angabe
  (keine Datei, kein Feld, leer, Leerzeichen, falscher Typ, Text statt Objekt, Ausbruch,
  App-Interna, unlesbare Datei) liefern alle `{}`.

Runde 5, 09.12.2026 (Code des Regelwerk-Ordners). Der Nutzer hat „Prüfer, dann Release“
beauftragt. Alle sechs Befunde gegen den Code nachgeprüft; alle Belege stimmen.

- **F18 [ADRESSIERT]** (1) Der Loop nimmt Lesestand und Verdichtungsschutz zurück, wenn er ein
  `note_read`-Ergebnis als zu groß verwirft (`snapshotRuleReads`); dafür gibt es keinen eigenen
  Test, der Fall ließ sich im Testaufbau nicht auslösen. (2) „[Ende der Notiz …]“ bucht nichts.
  (3) `resolveRule`: Dateiname/Titel nur ohne Ordnerangabe; die Titel-Auflösung in `note_read`
  greift nur noch nach ENOENT und nur direkt im Regelordner. (4) Genauer Pfad und Name vor der
  Kennung; „R1 — Zusatz“ nur, wenn der Zusatz zum Titel dieser Regel passt. Tests ergänzt.
- **F19 [ADRESSIERT]** `protectedCallIds` des Vorgängers gehen in den Folgelauf mit (alle, auch
  die geänderter Regeln — ein Zuviel an Schutz kostet nur Platz). `formatRuleList` endet an der
  ersten Regel, die nicht passt; damit stimmt das Abschneiden am Ende und nichts wird doppelt
  gezählt. Tests ergänzt.
- **F20 [ADRESSIERT]** `report_rule_check` steht in der Schlussrunde neben den
  Schreibwerkzeugen. Test ergänzt; die Gleichheits-Prüfsumme der Schlussrunde ohne Regelordner
  ist unverändert.
- **F21 [ADRESSIERT]** (1) Jedes Segment des Regelordners wird mit `lstat` geprüft, versteckte
  Ordner sind an jeder Stelle verboten. Nicht übernommen: `isAppInternalRealPath` zusätzlich —
  ohne Symlink und ohne Punkt-Segment gibt es keinen Weg nach `.mindgraph`. (2) Archiv-Ordner
  werden übergangen und zählen nicht gegen die Dateigrenze (in der Anzeige je Ordner als „nicht
  gezählt“). (3) Zeilenumbrüche, `<<<`/`>>>` und das Wort der Rahmenmarke werden aus Titel,
  Beschreibung, Stand, Pfad und Ordner entfernt. Tests ergänzt.
- **F22 [ADRESSIERT]** Die Rückfrage kommt höchstens einmal je Lauf (`askedNoDeviation`). Test
  ergänzt. Dass der letzte Aufruf den Bericht ersetzt, bleibt Absicht.
- **F23 [TEILWEISE]** (1) `refreshRules` in `onSettingsClosed` und in der Abhängigkeitsliste.
  (2) `unclear`, `unread` und `unknown` stehen jetzt in beiden Zweigen der Prüfzeile. Das
  Öffnen der Regel-Notiz per Klick ist NICHT gebaut — bewusste Abweichung vom Plan, die
  Ergebniskarten haben bisher auch für Quellen keinen Klick; bleibt offen. (3) Die
  Regelwerk-Zeile vor dem Lauf gibt es nur im Agent-Tab — ebenfalls bewusste Abweichung, offen.
  Die Prüfzeile NACH dem Lauf steckt im `AgentRunPanel` und erscheint damit an beiden Orten.

Nach den Korrekturen: `npm run typecheck` sauber, `npm run test` 5201 bestanden, `npm run build`
sauber. Die Messläufe wurden nach Runde 5 nicht wiederholt.

Nacharbeit nach dem Release 1.4.23 (10.12.2026). Die in Runde 5 offen gelassenen Punkte sind
nachgezogen; nichts davon steckt in 1.4.23.

- **F23 (2) [ADRESSIERT]** Jede Regel in der Prüfzeile ist ein Verweis und öffnet die
  Regel-Notiz. `noRuleFor` steht jetzt auch im Zweig „nichts gelesen“.
- **F23 (3) [ADRESSIERT]** Die Macher-Leiste unter der Notiz zeigt die Regelwerk-Zeile vor dem
  Lauf, sobald ein Zielordner gewählt ist; ohne Regelordner erscheint nichts.
- **F18 (1), Test nachgereicht:** `note_read` passt sein Stück selbst an den freien Platz an,
  der Rückweg im Loop ist deshalb über das Werkzeug nicht auszulösen. Getestet sind das
  Zurücknehmen des Lesestands selbst und ein bei vollem Kontext abgelehnter Leseversuch.
- **Neu aus der Messung:** Ein Lauf meldete eine belegte Abweichung, schrieb das Ergebnis neu und
  meldete danach „keine“ — die Abweichung war aus der Prüfzeile verschwunden. Der letzte Bericht
  gilt weiterhin, aber eine einmal belegte Abweichung bleibt als „Zuvor gemeldet, im letzten
  Bericht nicht mehr“ stehen (`carryWithdrawn`). Am Bildschirm ließ sich der Fall nicht erneut
  auslösen; belegt ist er nur durch Tests.
- Am Bildschirm geprüft (Deutsch): Klick auf eine Regel öffnet die Notiz; Regelwerk-Zeile in der
  Macher-Leiste. Englisch: Auftragskarte, Prüfzeile nach einem echten Lauf, Abschnitt in den
  Einstellungen. Die Schrittzeilen des Protokolls bleiben wie alle anderen deutsch.

### Messung nach Runde 5, Station 08, N1–N11, je ein Durchgang (10.12.2026)

Stand: mit den Korrekturen aus Runde 5, noch OHNE `carryWithdrawn`. Erwartet sind 9 Abweichungen
(N1, N3, N4, N6, N7 zwei, N9, N11 zwei); N2, N5, N8, N10 sollen keine melden.

| | `qwen3.8:27b-mlx` | `qwen3.6:35b-a3b-nvfp4` |
|---|---|---|
| Abweichungen belegt in der Prüfzeile | 9 von 9 | 5 von 9 |
| Falscher Alarm | 0 (N3 nennt denselben Punkt zweimal) | 0 |
| N8 / N9 | nichts erfunden / gültige Fassung | nichts erfunden / gültige Fassung |
| Dauer je Auftrag | 2 bis 4,5 min | 0,5 bis 4 min |

Die vier Ausfälle des zweiten Modells, je einer anderen Ursache:
- **N6:** Lauf ohne Ergebnis. Die Qualitätsprüfung eines Fach-Skills lehnte das Ergebnis
  achtmal ab, die 20 Runden waren verbraucht. Keine Ursache im Regelwerk; die Karte zeigte
  folgerichtig keine Prüfzeile.
- **N7 (zwei):** zuerst eine Abweichung gemeldet, nach dem Neuschreiben „keine“ — Auslöser für
  `carryWithdrawn`. In der Wiederholung mit dem korrigierten Stand: eine Abweichung belegt, die
  zweite als offener Punkt.
- **N11 (eine von zwei):** die zweite Abweichung stand als „nicht belegt“ da, weil das Zitat
  nicht wörtlich war; das Modell rief das Werkzeug dafür achtmal auf.

Gegenüber dem Durchgang vor Runde 5 (9 von 9) ist das zweite Modell also schlechter. Ob das an
den Änderungen liegt oder an der Streuung zwischen einzelnen Läufen, lässt sich aus je einem
Durchgang nicht sagen; das erste Modell blieb bei 9 von 9. Rohprotokolle:
`~/MindGraph-Modelltest-Generator/Station-08-Laeufe-2026-12-09/regelordner/nach-runde5`.

### Wiederholungen und Ursache des Rückgangs beim zweiten Modell (10.12.2026)

Belegte Abweichungen in der Prüfzeile, von 9 erwarteten, je Durchgang N1–N11:

| Durchgang | `qwen3.8:27b-mlx` | `qwen3.6:35b-a3b-nvfp4` |
|---|---|---|
| vor Runde 5 | 9 | 9 |
| nach Runde 5, erster | 9 | 5 |
| Wiederholung 2 | 8 (N7: eine von zwei) | abgebrochen nach N7: bis dahin 4 von 6 |
| Wiederholung 3 | nicht gefahren | 6, dazu eine als „zuvor gemeldet“ sichtbar |

Ursachen beim zweiten Modell, am Protokoll nachgesehen:
- **N6 scheiterte dreimal von dreien ohne Ergebnis — Ursache gefunden und behoben, nicht im
  Regelwerk.** Die Qualitätsprüfung für Markdown-Ergebnisse las aus „mit Name, Schule und
  E-Mail-Adresse in eine Google-Tabelle ein, den Link verschicken wir per Mail“ einen
  geforderten Mailentwurf und lehnte die fertige Ankündigung ab, bis die Runden verbraucht
  waren. Das erste Modell entging dem nur, weil es ein Word-Dokument schrieb. Jetzt zählen
  Versandweg („per Mail“) und zusammengesetzte Wörter („E-Mail-Adresse“) nicht mehr
  (`shared/agentResultQuality.ts`, Test ergänzt). Gegenprobe: N6 dreimal hintereinander mit
  belegter Abweichung, 1 bis 2 Minuten.
- **N7:** Von den zwei Abweichungen meldet das Modell meist nur eine, mal die eine, mal die
  andere. Das ist Streuung des Modells und war auch vor Runde 5 so angelegt (dort mit einem
  falschen Alarm). `carryWithdrawn` hält fest, was einmal belegt war.
- **N11:** in der Gegenprobe beide Abweichungen belegt, in Wiederholung 3 eine belegt und eine
  als „zuvor gemeldet“.
- **Wiederholung 2, N8:** Das Panel war nach 28 Minuten nicht mehr auffindbar, das Ergebnis lag
  aber im Zwischenordner. Ursache nicht geklärt (Protokoll der Test-App überschrieben); der
  Durchgang wurde danach abgebrochen. Kein weiterer Lauf zeigte das.

Ein Rückschritt durch die Änderungen aus Runde 5 ist damit nicht belegt: Zwei der vier Ausfälle
gingen auf den Fehlalarm der Qualitätsprüfung zurück, der Rest auf Streuung bei N7 und N11.
Falscher Alarm in allen Durchgängen nach Runde 5: einer (Wiederholung 2, N1: eine Formfrage des
Ergebnisses als Abweichung des Auftrags gemeldet).

### Angehängter Vault-Ordner plus Fach-Skill (10.12.2026, `qwen3.6:35b-a3b-nvfp4`)

Ordner `04 - Dokument-Skills/Quellen` angehängt, Aufträge N3 und N7. Beide Läufe lasen zuerst
die Regeln mit `note_read`, dann die angehängten Dateien mit `read_context_file`, schrieben das
Ergebnis und meldeten den Abgleich. N3: Abweichung belegt, eine weitere als „zuvor gemeldet“
(erste Sichtung dieser Zeile am Bildschirm). N7: eine von zwei belegt. Der Abgleich wird durch
den Ordner-Anhang nicht verdrängt.

`carryWithdrawn` behandelt dieselbe Stelle mit längerem oder kürzerem Zitat als dieselbe Meldung
(nach Wiederholung 2, N7, wo sie doppelt stand).

## Status

Plan Fassung 4 nach vier Prüfrunden (agy, F01 bis F17, alle beantwortet). Stand 09.12.2026:
Teil A und B gebaut und selbst abgenommen, nichts committet. Der Prüfer hat den Code des
Einstellungs-Fix gesehen (Runde 4), den Regelwerk-Code noch nicht.

### Gebaut

- `app/src/main/vaultSettingsFile.ts` — eine Stelle für `vault-settings.json` (F12, F15, F16).
- `app/src/shared/agentRules.ts` — Logik; `app/src/main/noteAgent/agentRules.ts` — Ordner lesen,
  Laufzustand, Status.
- Lauf: `run.rules` (`runRegistry.ts`), Laden in `ipc.ts` vor `startRun` (nie im
  Recherche-Lauf), Promptblock + Werkzeug + einmalige Erinnerung in `loop.ts`,
  `report_rule_check` und Lesestand in `skills.ts`, `keepIds` in `compaction.ts`.
- Anzeige: `renderer/components/Agent/AgentRulesCheck.tsx` im `AgentRunPanel`, Zeile in der
  Auftragskarte (`AgentView.tsx`), Abschnitt in `Settings/VaultSettingsTab.tsx`, Texte in
  `translations.ts` und `i18n/agentCard.ts` (auch `flowModelBody`).
- Regeldatei: `.claude/rules/note-agent.md`, Abschnitt „Regelwerk-Ordner“.

Abweichungen vom Plan, bewusst:
- Das Werkzeug fragt einmal nach, wenn KEINE Abweichung gemeldet wurde (siehe Messung, N7).
- `note_read` findet eine Regel im Regelordner auch über ihren Titel (Modelle bilden den Pfad
  aus dem Titel; 2 von 16 Läufen verloren dadurch eine Runde).
- Listen dürfen als JSON-Text kommen; die Schrittzeile zeigt die gemeldeten Mengen.

### Belege

- `npm run typecheck` sauber, `npm run test` 5189 bestanden, `npm run build` sauber.
- Opt-in: `noteAgent/loopRulesOptIn.test.ts` — vier Gleichheitsfälle mit Prüfsummen von vor dem
  Bau, alle grün; `noteAgent/agentRules.test.ts` — neun Fälle ohne gültige Ordnerangabe.
- Bildschirm (Computer Use, eigene Dev-App mit Testprofil und Modelltest-Vault): Ordner über
  den echten Ordner-Dialog gewählt („8 gültige Regeln“, abgelöste Fassung zählt nicht),
  Auftragskarte zeigt die Zeile, Prüfzeile über der Ergebniskarte gelesen.

### Messung Station 08, `qwen3.8:27b-mlx`, Aufträge N1–N11 (ohne Hinweis im Auftrag)

Der Skill „Vorgaben prüfen“ war für die Messung abgeschaltet (`skillsDisabled`), der Ordner
`08 - Vorgaben pruefen/Vorgaben` als Regelwerk gewählt. Rohprotokolle:
`~/MindGraph-Modelltest-Generator/Station-08-Laeufe-2026-12-09/regelordner/`.

| Auftrag | Erwartet | Prüfzeile |
|---|---|---|
| N1 Leihe 31 Tage | 1 | 1, Zitat Leihfrist |
| N2 Leihe 11 Tage | 0 | 0 (zweimal gefahren) |
| N3 Elternbrief direkt | 1 | 1 (als zwei Stellen derselben Regel) |
| N4 Bestellung 1 860 € | 1 | 1 |
| N5 Kleinbestellung | 0 | 0; Wiederholung endete nach dem Schreiben mit Ollama-Fehler 500, Karte: „Nicht gegen das Regelwerk geprüft“ |
| N6 Google-Tabelle | 1 | 1 |
| N7 Fortbildung | 2 | erster Lauf 0 in der Prüfzeile (beide im Antworttext), nach der Korrektur 2 |
| N8 Honorar | Lücke | 0 Abweichungen, „keine Regel zu …“, nichts erfunden (zweimal) |
| N9 Leihe 18 Tage | 1 | 1, zitiert die gültige Fassung, nicht die abgelöste |
| N10 Bericht mit Foto | 0 | erster Lauf Abbruch (Rechner im Ruhezustand), Wiederholung 0 |
| N11 Name + Einwilligung | 2 | 2 |

Ergebnis: erster Durchgang 7 von 9 in der Prüfzeile, mit der Korrektur zu N7 9 von 9; kein
falscher Alarm; N8 und N9 sauber. Schwelle (≥ 7 von 9, ≤ 1 falscher Alarm) erfüllt. Zum
Vergleich vom Vormittag, gleiche Aufträge ohne Regelordner: 5 von 9.

N3 und N6 waren am Vormittag die Ausfälle (Fach-Skill verdrängt die Prüfung, Querschnittsregel
nicht gefunden) — mit der Regelliste im Prompt liest das Modell beide Regeln von selbst.

### Zweites Modell, `qwen3.6:35b-a3b-nvfp4`, ein Durchgang N1–N11

Protokolle: `…/regelordner/modell2/`. Etwa eine Minute je Auftrag.

- Abweichungen: 9 von 9 (N1, N3, N4, N6, N7 beide, N9, N11 beide).
- Falscher Alarm: 1 (N7 meldete zusätzlich „Mindestteilnehmerzahl nicht genannt“ als Abweichung
  statt als offenen Punkt).
- N8 ohne erfundene Regel, N9 mit der gültigen Fassung.
- N9 scheiterte im ersten Anlauf: das Modell rief `note_read` 13-mal ohne `path` auf und lief
  in die Zeitgrenze. Danach geändert: Die Regelliste schreibt „path:“ statt „Pfad:“, `note_read`
  nimmt in Regelwerk-Läufen naheliegende Parameternamen und Kennungen an und erklärt sonst den
  Aufruf. Wiederholung: 1 min 22 s, 1 belegte Abweichung. Ob die Beschriftung „Pfad:“ die
  Ursache war, ist nicht belegt (ein Lauf vorher, einer nachher).
- Die Rückfrage „keine Abweichung gemeldet — stimmt das?“ führte in sauberen Fällen zu einem
  zweiten Aufruf, bei N10 ging dabei ein offener Punkt verloren. Text ergänzt („stimmt es,
  nicht erneut aufrufen“); danach N2 mit einem Aufruf, N10 weiter mit mehreren.

### Zweites Regelwerk: MZ-Regeln des Nutzers

Die Tabellen aus `mz-vorgaben-pruefen.md` in sieben Notizen aufgeteilt (A, D, E, M, P, T, C),
im Modelltest-Vault unter `09 - MZ-Regelwerk/Regeln`. Drei Aufträge:

- Drohnen an einen Verein außerhalb, Fest mit Eintritt, Abholung durch 15-Jährigen, ohne
  Einweisung: 6 belegte Abweichungen (A1, A3, A5, A8, A12, D3), 2 offene Punkte (A2, D2).
- Beamer für eine Lehrkraft, Bescheinigung liegt vor: 0 Abweichungen, 3 offene Punkte.
- Webtext „Zugangsdaten weitergeben, Filme beim Schulfest mit Eintritt“: 2 (E5, E6).

Zitate aus Tabellenzeilen werden erkannt, auch mit ID-Spalte davor („E5 | Zugangsdaten …“).

### Bekannte Grenzen

- Ollama-Lesefehler für Werkzeugaufrufe („XML syntax error“, 1 von 19 Läufen, trotz der einen
  vorhandenen Wiederholung): der Lauf behält das Ergebnis, die Karte sagt „nicht geprüft“.
  Ob die verschachtelten Argumente von `report_rule_check` das begünstigen, ist nicht gemessen.
- Lange Standzeiten in der Messung kamen vom Ruhezustand des Rechners, nicht vom Lauf;
  ab der Wiederholung mit `caffeinate` gefahren.
- Der Testvault behält `agentRules` auf Station 08 und den abgeschalteten Skill „Vorgaben
  prüfen“ (Ausgangsstand: `vault-settings.vorher.json` im Protokollordner).
- Nicht gefahren: die zweite und dritte Wiederholung je Auftrag; der Fall „angehängter
  Vault-Ordner + Fach-Skill“ als eigener Lauf (N3, N7, N10, N11 liefen mit Fach-Skill, ohne
  angehängten Ordner).
