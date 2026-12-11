# llama.cpp als lokale Laufzeit: Empfehlungskarte, Ein-Klick-Einrichtung, Mitstarten

Prüfer dieser Runde: **agy**. Der Abschnitt heißt weiter „Codex-Findings“, weil
`scripts/pruefgrenze.sh` genau diese Überschrift erwartet.

## Aufgabe

Die llama.cpp-Einbindung adversarial prüfen. Stand: Commit `828b9e5f` (erschienen in 1.4.26,
Bump `4525e191`) plus eine uncommittete Änderung in
`app/src/renderer/components/Agent/AgentView.tsx`.

Die Einbindung entstand am 11.12.2026 unter Zeitdruck und ging **ohne Prüfdurchlauf** in das
Release. Der Nutzer will sie jetzt „richtig einrichten“. Gesucht sind Löcher, nicht Bestätigung.

### Teil A — erschienen in 1.4.26

- llama.cpp als vierte Auswahl neben Ollama, LM Studio und PolyStrata. Alle drei lokalen
  OpenAI-kompatiblen Server laufen über denselben Datenweg (`ollama.backend: 'lm-studio'`,
  `lmStudioPort`); `ollama.localServer` unterscheidet nur Name und Port-Vorgabe.
- Karte „Empfehlung für diesen Rechner“ in Einstellungen → KI.
- Ein Klick richtet llama.cpp auf dem Mac ein: Der Main schreibt ein festes Skript nach
  `userData/llamacpp/` und öffnet es im Terminal. Das Skript nimmt ein vorhandenes `llama-server`
  oder lädt ein festes, per SHA-256 geprüftes Paket von GitHub, dann `llama-server -hf …`.
- Die App verbindet sich von selbst, sobald der Server antwortet (App-Ebene, alle 10 s, Klick
  verfällt nach 24 h), und startet den Server beim App-Start mit.
- Der Notiz-Agent liest das Kontextfenster vom Server (`GET /props`) und übernimmt es nur nach unten.
- PolyStrata-Karte (Windows): prüft beim Öffnen von selbst, Ein-Klick-Knopf, Warten auf App-Ebene.

### Teil B — uncommittet

Meldung des Nutzers aus der installierten 1.4.26: Qwen 4 erscheint im Chat, fehlt aber im
Agent-Auftrag. Vermutete Ursache: `lmstudio-models` gibt bei HTTP 503 oder nicht erreichbarem
Server `[]` zurück, der Agent-Tab merkte sich das als geladene Liste und fragte nie wieder.
Änderung: Eine leere Liste von einem lokalen Server gilt als „noch nicht bereit“ und wird bei
Fensterfokus und alle 10 s neu abgefragt. In der Dev-App mit spät gestartetem Probe-Server belegt,
**in der installierten App des Nutzers nicht bestätigt**.

### Worauf es ankommt (bitte gezielt angreifen)

1. **Sicherheit der Ein-Klick-Einrichtung.** Skript in userData, das im Terminal läuft: Kann es
   zwischen Schreiben und Ausführen ausgetauscht werden? Was, wenn im Verzeichnis `llama/` schon
   ein fremdes `llama-server` liegt (`find … | head -1`, keine Prüfsumme des entpackten Programms
   beim zweiten Start)? Reicht die Prüfsumme nur für das Archiv? Pfade mit Leerzeichen oder
   Sonderzeichen im Benutzernamen/userData („MindGraph Notes“)? Shell-Einschleusung über Werte,
   die ins Skript geschrieben werden? Vertrauen in ein vorhandenes `llama-server` aus `PATH`.
   Ist `isTrustedSender` an beiden Handlern ausreichend?
2. **Selbstverbinden und Mitstarten.** Die App stellt Backend, Port und Modell ohne weiteren
   Klick um. Kann das den Nutzer überraschen oder eine bewusste Wahl überschreiben (er wählt
   inzwischen ein Cloud-Modell oder Ollama, der Klick liegt noch in der 24-h-Frist)? Lauscht auf
   Port 8080 ein **fremder** Server (PolyStrata nutzt dieselbe Vorgabe, oder irgendein anderer
   Dienst), verbindet sich die App mit ihm? `models[0]` statt `firstChatModel` in
   `connectLlamaCpp`. `autoStartDone` als Modulvariable, Verhalten bei mehreren Fenstern, bei
   Profilwechsel, bei Fehlstart. Mitstarten lädt bei jedem App-Start rund 20 GB — ist das als
   Standard vertretbar, und ist der Schalter auffindbar?
3. **Empfehlung.** `recommendLocalSetup`: Grenzfälle der RAM-Schwellen (`os.totalmem()` liefert
   auf einem 32-GB-Mac nicht exakt 32 · 2³⁰), Intel-Mac, Linux, Windows auf ARM. Wird eine nicht
   selbst gemessene Empfehlung überall als solche beschriftet? Prüfung des freien Plattenplatzes.
4. **Kontextfenster vom Server.** `fetchLocalServerContext` / `parseLlamaCppProps` /
   `resolveContextWindow`: falsche oder fremde `/props`-Antworten, mehrere Slots, Zeitüberschreitung,
   Wirkung auf LM Studio und PolyStrata, die denselben Weg nehmen.
5. **Teil B.** Trägt die Diagnose? Erklärt sie, warum der Chat das Modell zeigt und der Agent
   nicht — oder gibt es einen zweiten Weg (anderer Ladeeffekt, `loadedSource`, `chatModelsOnly`,
   Abhängigkeiten des Effekts)? Nebenwirkungen: Dauerabfrage alle 10 s bei einem LM Studio, das
   dauerhaft ohne geladenes Modell läuft; Zustand `modelsFailed` zeigt dann eine Fehlermeldung,
   wo vorher „keine Modelle“ stand; Wechsel des Backends während der Abfrage.
6. **Vollständigkeit.** Stellen, die weiter „LM Studio“ sagen, obwohl llama.cpp läuft
   (NotesChat, SmartConnectionsPanel, Fehlermeldungen im Main). Qwen 4 fehlt in
   `shared/modelCompatibility.ts` — Folgen für Verdict und Hard-Lock. Englische Texte.
   Verhalten unter Windows/Linux, wo keine Ein-Klick-Einrichtung existiert.
7. **Was die Tests nicht abdecken.** Die Tests liegen in `shared/llamacppSetup.test.ts`,
   `shared/localServer.test.ts`, `renderer/utils/useLocalSetupAutoConnect.test.ts`. Welche der
   obigen Fälle sind ungetestet?

## Kontext/Anker

Regeldatei mit Architektur, Belegen und bekannten Grenzen: `.claude/rules/local-servers.md`.
Sie kann irren — der Code ist die Wahrheit.

| Thema | Stelle |
|---|---|
| IPC `llamacpp-probe` / `llamacpp-setup`, Skript schreiben und öffnen | `app/src/main/llamacpp/ipc.ts:59`, `:78`, `:86`–`:90` |
| Erreichbarkeit, 503 als „nicht bereit“ | `app/src/main/llamacpp/ipc.ts:46` |
| Vorhandenes Programm erkennen | `app/src/main/llamacpp/ipc.ts:28`, `:70` |
| Anmeldung im Main, Preload | `app/src/main/index.ts:133`, `:9356`; `app/src/main/preload.ts:564` |
| Empfehlung (RAM-Schwellen, Plattform) | `app/src/shared/llamacppSetup.ts:44` |
| Startangaben des Servers | `app/src/shared/llamacppSetup.ts:57`, `:70` |
| Festes Paket, URL, Prüfsumme | `app/src/shared/llamacppSetup.ts:79`–`:84` |
| Startskript (PATH, find, curl, shasum, tar, Neuanläufe) | `app/src/shared/llamacppSetup.ts:93` ff. |
| Namen und Port-Vorgaben der lokalen Server | `app/src/shared/localServer.ts` |
| Selbstverbinden, 24-h-Frist | `app/src/renderer/utils/useLocalSetupAutoConnect.ts:16`–`:34`, `:60`–`:72` |
| PolyStrata-Selbstverbinden | `app/src/renderer/utils/useLocalSetupAutoConnect.ts:37`, `:74`–`:86` |
| Mitstarten beim App-Start | `app/src/renderer/utils/useLocalSetupAutoConnect.ts:14`, `:51`, `:92`–`:100` |
| Einhängen in die App | `app/src/renderer/App.tsx` (`useLocalSetupAutoConnect`) |
| Karte „Empfehlung für diesen Rechner“ | `app/src/renderer/components/Settings/LocalSetupCard.tsx` |
| PolyStrata-Karte | `app/src/renderer/components/Settings/PolystrataSetupCard.tsx` |
| Gespeicherte Einstellungen (`localServer`, `localSetupPendingSince`, `localServerAutoStart`) | `app/src/renderer/stores/uiStore.ts` |
| Kontextfenster vom Server lesen | `app/src/main/llm/localServerProps.ts`; `app/src/main/noteAgent/loop.ts:527`–`:531`, `:590` |
| Nur nach unten übernehmen | `app/src/shared/contextBudget.ts:208`–`:222` |
| Modellliste lokaler Server (gibt bei Fehler `[]`) | `app/src/main/index.ts:6966`–`:6984` |
| **Teil B:** Modellliste im Agent-Tab, „nicht bereit“ und Neuversuch | `app/src/renderer/components/Agent/AgentView.tsx:296`–`:326` (`git diff` zeigt die Änderung) |
| Zum Vergleich: Modellliste im Chat | `app/src/renderer/components/Agent/PetrolChat.tsx` |
| Texte | `app/src/renderer/utils/i18n/localSetup.ts`, `polystrata.ts`, `agentCard.ts` |

Vom Bauenden bereits als Schwäche benannt (bitte prüfen, ob die Liste stimmt und was fehlt):
kein Prüfdurchlauf vor dem Release; PolyStrata-Ein-Klick, Warten auf App-Ebene und Mitstarten auf
Windows nie gelaufen; die App kann den Server nicht stoppen; Agent und Chat wählen weiter das
Cloud-Modell vor; einige Oberflächen sagen weiter „LM Studio“; Qwen 4 ohne Eintrag in der
Kompatibilitäts-Matrix; Empfehlung ab 46 GB nur Herstellerangabe; englische Oberfläche und
gepackter Build der neuen Karten ungeprüft; das Skript läuft im Terminal und nicht als Prozess
unter Kontrolle der App.

## Codex-Findings

### F01 — Keine Integritätsprüfung nach dem Entpacken, blindes `find | head -1`, Vertrauenslücke über `PATH` und kaputter Update-Pfad
Schwere: hoch
ADR-Stelle: app/src/shared/llamacppSetup.ts:96,102-116; app/src/main/llamacpp/ipc.ts:28,67
Status: [OFFEN]
Die SHA-256-Prüfung in `llamacppStartScript` (`app/src/shared/llamacppSetup.ts:110`) deckt ausschließlich das heruntergeladene `.tar.gz`-Archiv beim ersten Lauf ab. Bei jedem weiteren Start (auch beim automatischen Mitstarten beim App-Start) gilt stattdessen:
1. Zeile 102 (`SERVER="$(command -v llama-server 2>/dev/null)"`) vertraut dem gesamten Benutzer-`PATH` (nicht nur den beiden in `ipc.ts:28` geprüften Homebrew-Pfaden). Liegt irgendwo im `PATH` ein fremdes oder älteres `llama-server`, hat es Vorrang vor dem gepinnten, prüfsummengeprüften Paket `LLAMACPP_TAG` — obwohl der eigene Kommentar in `llamacppSetup.ts:76` betont, dass sich Schalter wie `--lazy-mode` zwischen Ständen ändern.
2. Zeile 104 (`find "$HERE/llama" -name llama-server -type f 2>/dev/null | head -1`) führt das erstbeste Treffer-Binary im benutzerbeschreibbaren Ordner `userData/llamacpp/llama` ohne SHA-256-Prüfung und ohne Ausführbarkeitsprüfung (`-perm`) aus. Eine dort abgelegte (fremde oder nicht ausführbare) Datei namens `llama-server` wird blind gestartet bzw. treibt die 8er-Schleife in wiederholte Fehler.
3. Das Entpacken (`llamacppSetup.ts:111-112`) erfolgt direkt nach `$HERE/llama` ohne temporäres Ziel und atomares Umbenennen (anders als `app/src/main/polystrata/ipc.ts:201-218`). Bricht `tar` ab, existiert der Ordner `llama/` trotzdem, und `ipc.ts:67` (`fs.existsSync(path.join(scriptDir(), LLAMACPP_LOCAL_DIR))`) meldet dauerhaft `installed: true`.
4. Da der Zielordner nicht nach `LLAMACPP_TAG` versioniert ist (`llama/` statt `llama/b12977/`), bleibt bei einem späteren Update von `LLAMACPP_TAG` das alte Binary in `llama/` liegen und wird mit möglicherweise inkompatiblen neuen CLI-Schaltern gestartet.
Vorschlag: Das entpackte Paket in einen tag-spezifischen Unterordner (`llama/<LLAMACPP_TAG>/`) atomar über ein Temp-Verzeichnis entpacken, den erwarteten relativen Binary-Pfad plus SHA-256 der ausführbaren Datei vor jedem Start prüfen, und bei `command -v` nicht ungeprüft den gesamten `PATH` bevorzugen (oder die selbst geladene, gepinnte Version immer bevorzugen).

### F02 — TOCTOU/Symlink-Risiko, fehlende Parallelitätssperre, `.command`-Zuordnungsfalle und ungequotete Argumente in `llamacpp-setup`
Schwere: hoch
ADR-Stelle: app/src/main/llamacpp/ipc.ts:59,76-93; app/src/shared/llamacppSetup.ts:94,108-113,124; app/src/main/plugins/transport.ts:18-28; app/src/main/transport/trayManager.ts:96,114
Status: [OFFEN]
Bei der Ausführung der Ein-Klick-Einrichtung bestehen mehrere Sicherheits- und Robustheitslücken:
1. **Symlink und TOCTOU (`ipc.ts:84-88`):** Das Skript wird unter einem festen Namen (`userData/llamacpp/MindGraph-llama-cpp-starten.command`) mit `fs.promises.writeFile` + `chmod(0o755)` geschrieben und über `shell.openPath` asynchron an macOS übergeben. Ein vorher an dieser Stelle angelegter Symlink wird von `writeFile`/`chmod` verfolgt (Zieldatei wird überschrieben und ausführbar gemacht); zwischen Schreiben und Öffnen im Terminal bleibt ein TOCTOU-Fenster im nicht als `0o700` angelegten Verzeichnis (`mkdir(..., { recursive: true })` ohne Mode).
2. **Keine Parallelitätssperre (`ipc.ts:76-93`):** Anders als `polystrata/ipc.ts:169,260` (`let installing = false`) verhindert `llamacpp-setup` keine parallelen Aufrufe (z.B. Autostart und gleichzeitiger Klick). Zwei Terminal-Fenster laden dann gleichzeitig in dasselbe `$ARCHIVE` (`llamacppSetup.ts:108-109`), korrumpieren Download/SHA-256/Entpackung und konkurrieren um Port 8080.
3. **Umbelegte `.command`-Dateizuordnung (`ipc.ts:88-89`):** `shell.openPath` öffnet `.command` mit dem Standardprogramm des Nutzers. Ist `.command` (auf Mac-Entwicklerrechnern häufig) einem Editor wie VS Code oder BBEdit zugeordnet, öffnet sich nur der Quelltext im Editor, `shell.openPath` liefert `""` (`{ ok: true }`), und die App wartet 24 Stunden auf einen nie gestarteten Server.
4. **Ungequotete `${args}`-Interpolation (`llamacppSetup.ts:94,124`):** Mit den heutigen statischen Konstanten (`llamacppSetup.ts:57-68`) besteht zwar aktuell **keine** aktive Shell-Einschleusung aus dem Renderer, aber `llamacppServeArgs(plan).join(' ')` wird unquoted in `"$SERVER" ${args}` eingesetzt. Sobald künftig ein Argument Leerzeichen, Glob-Zeichen (`*`, `?`) oder Shell-Metazeichen enthält, greifen Word-Splitting und Expansion. Auch `echo "${SHA}  $ARCHIVE" | shasum -a 256 -c -` (`:110`) funktioniert zwar bei Leerzeichen wie `MindGraph Notes`, ist bei ungewöhnlichen Zeichen im Pfad (`\` oder Zeilenumbruch über `MINDGRAPH_USER_DATA_DIR`) aber fragil.
5. **Einordnung `isTrustedSender` (`ipc.ts:59,77`, `plugins/transport.ts:18-28`, `trayManager.ts:96,114`):** `isTrustedSender` erlaubt jedes eigene `BrowserWindow`-Hauptframe — damit neben `mainWindow` auch `transportWindow` (Schnellerfassung), weil es dasselbe Preload lädt. Die versteckten Export-/Rasterfenster (`htmlExport.ts:113`, `nativeServices.ts:309`, `index.ts:8142`) haben kein Preload. Für einen Handler, der ausführbare Skripte schreibt und startet, sollte die Prüfung zumindest auf das Hauptfenster beschränkt und durch eine In-Flight-Sperre ergänzt werden.
Vorschlag: `llamacpp-setup` per In-Flight-Sperre schützen, Verzeichnis mit `0o700` anlegen, Skript per `O_EXCL`/`O_NOFOLLOW` oder atomarem Tempfile+Rename schreiben, unter macOS Terminal gezielt statt blindem `shell.openPath` auf `.command` ansprechen (oder direkt aus dem Main steuern) und jedes Argument in `llamacppStartScript` einzeln shell-quoten.

### F03 — Selbstverbinden überschreibt bewusste Nutzerwahl 24 Stunden lang, kapert fremde Dienste auf Port 8080 und nutzt `models[0]` statt `firstChatModel`
Schwere: hoch
ADR-Stelle: app/src/renderer/utils/useLocalSetupAutoConnect.ts:18-46,58-86; app/src/main/llamacpp/ipc.ts:45-55,81; app/src/main/polystrata/ipc.ts:157-167; app/src/renderer/components/Settings/Settings.tsx:1652-1659
Status: [OFFEN]
Das automatische Verbinden auf App-Ebene greift zu aggressiv und ohne Identitätsprüfung in die Einstellungen ein:
1. **Bewusste Nutzerwahl wird still überschrieben:** `localSetupPendingSince` und `polystrataPendingSince` bleiben bis zu 24 Stunden gesetzt (`useLocalSetupAutoConnect.ts:16,18-20`). Wechselt der Nutzer in dieser Zeit in `Settings.tsx:1652-1659` bewusst auf Ollama, LM Studio oder einen Cloud-Anbieter, wird keiner der beiden Zeitstempel gelöscht. Sobald innerhalb von 24 Stunden irgendein Server auf `127.0.0.1:8080/v1/models` antwortet, überschreibt `connectLlamaCpp` (`:28-31`) bzw. `connectPolystrata` (`:41-44`) im Hintergrund `enabled`, `backend`, `localServer`, `lmStudioPort`, `selectedModel` und aktiviert `localServerAutoStart: true`.
2. **Keine Server-Identitätsprüfung auf Port 8080:** Sowohl `llamacpp/ipc.ts:45-55` als auch `polystrata/ipc.ts:157-167` werten jedes HTTP 200 auf `http://127.0.0.1:8080/v1/models` mit `data[].id` als ihren eigenen Server. Lauscht auf Port 8080 ein fremder OpenAI-kompatibler Dienst (z.B. lokaler Proxy, vLLM, anderes Modell oder sogar der jeweils andere Server bei gleichem Standardport 8080), verbindet sich die App still mit dem fremden Dienst — und `llamacpp/ipc.ts:81` bricht `llamacpp-setup` dann sogar mit `{ ok: true }` ab, ohne überhaupt ein Terminal zu öffnen.
3. **`models[0]` statt `firstChatModel` (`useLocalSetupAutoConnect.ts:25`):** Im Gegensatz zu `connectPolystrata` (`:38`) fällt `connectLlamaCpp` bei fehlendem `LLAMACPP_MODEL_ALIAS` ungefiltert auf `result.server.models[0]` zurück. Liefert ein Dienst auf Port 8080 zuerst ein Embedding- oder Reranker-Modell, wird dieses als Chat- und Agent-Modell gesetzt.
Vorschlag: `localSetupPendingSince` und `polystrataPendingSince` bei jedem manuellen Backend-/Modellwechsel und bei explizitem Abbruch löschen; bei `llamacpp-probe` nur verbinden, wenn `/props` (oder erwarteter Alias `LLAMACPP_MODEL_ALIAS`) den eigenen Server belegt; bei `polystrata-probe` zusätzlich `/health` (`service === "strata"`, wie in `polystrata/ipc.ts:127`) prüfen; in `connectLlamaCpp` `firstChatModel` statt `models[0]` verwenden.

### F04 — Mitstarten (`localServerAutoStart`): unter Windows gar nicht abschaltbar, auf dem Mac bei abweichendem Modell unsichtbar und mit ~20+ GB RAM-Last ungefragt aktiv
Schwere: hoch
ADR-Stelle: app/src/renderer/utils/useLocalSetupAutoConnect.ts:14,30,43,51-56,91-100; app/src/renderer/components/Settings/LocalSetupCard.tsx:18-19,108-112; app/src/renderer/components/Settings/PolystrataSetupCard.tsx:81-184; app/src/shared/profilePresets.ts:120-138
Status: [OFFEN]
Das automatische Mitstarten beim App-Start ist inkonsistent verdrahtet und für den Nutzer teilweise nicht abschaltbar:
1. **Unter Windows fehlt der Schalter vollständig:** `connectPolystrata` setzt `localServerAutoStart: true` (`useLocalSetupAutoConnect.ts:43`), und `autoStartTarget` startet PolyStrata daraufhin bei jedem App-Start (`:54,98`). In `PolystrataSetupCard.tsx` und im gesamten übrigen `Settings.tsx` existiert jedoch kein einziger Schalter für `localServerAutoStart`. Der Nutzer kann das Mitstarten unter Windows über die Oberfläche nicht abschalten.
2. **Auf dem Mac verschwindet der Schalter, während der Autostart weiterläuft:** `LocalSetupCard.tsx:108-112` zeigt den Schalter nur, wenn `usingIt` gilt — und `usingIt` verlangt `selectedModel === LLAMACPP_MODEL_ALIAS` (`:18`). `autoStartTarget` (`useLocalSetupAutoConnect.ts:51-56`) prüft `selectedModel` aber nicht. Verbindet `connectLlamaCpp` auf ein anderes Modell (`models[0]`) oder wählt der Nutzer in den Einstellungen ein anderes llama.cpp-Modell, startet MindGraph beim nächsten Start weiter das Qwen4-Skript, während der Abschalter aus der Karte verschwunden ist.
3. **Ungeprüfter `llamacppSetup()`-Aufruf und ~20+ GB RAM als Default:** `connectLlamaCpp` aktiviert `localServerAutoStart: true` ohne Zustimmung, obwohl `localSetup.ts:15` selbst davor warnt, dass der Arbeitsspeicher dann fast voll ist (bei jedem kurzen Öffnen der App werden ~20+ GB geladen und ein Terminal geöffnet). Außerdem ruft `useLocalSetupAutoConnect.ts:96` im Gegensatz zu PolyStrata (`:98`, prüft `r.installed`) `llamacppSetup()` auch dann auf, wenn `r.installed === false` ist — nach Entfernen von `llama-server` oder auf einem geklonten Profil stößt ein einfacher App-Start ungefragt den erneuten Download von llama.cpp und 32 GB Modell an.
4. **Profilwechsel (`viewer`) und Fehlerverschluckung (`autoStartDone`):** Das Read-Only-Profil `viewer` (`profilePresets.ts:120-138`) deaktiviert KI-Funktionen, lässt `ollama.enabled` und `ollama.localServerAutoStart` aber unangetastet, sodass der Server auch im Viewer-Profil mitstartet. Zudem wird `autoStartDone = true` (`useLocalSetupAutoConnect.ts:94`) vor dem Abschluss des IPC-Aufrufs gesetzt, und sowohl `{ ok: false }` als auch abgelehnte Promises werden in `:96,98` kommentarlos verschluckt. (Mehrfachfenster lösen `autoStartDone` aktuell nicht doppelt aus, da Single-Instance-Lock gilt und `transportWindow` `transport.html` lädt; ein Renderer-Reload setzt `autoStartDone` jedoch zurück.)
Vorschlag: `localServerAutoStart` als Opt-in (oder mit klarer Wahl bei der Einrichtung) behandeln, den Schalter in `LocalSetupCard` an `backend === 'lm-studio' && localServer === 'llamacpp'` (statt zusätzlich `selectedModel`) binden, einen gleichwertigen Schalter in `PolystrataSetupCard` ergänzen, beim Autostart `r.installed` prüfen und Fehler sichtbar melden.

### F05 — 24-Stunden-Sperre des Ein-Klick-Knopfs ohne Abbruchmöglichkeit; fehlgeschlagene PolyStrata-Einrichtung setzt trotzdem den Wartezustand
Schwere: hoch
ADR-Stelle: app/src/renderer/components/Settings/PolystrataSetupCard.tsx:48-63,83-91,123; app/src/renderer/components/Settings/LocalSetupCard.tsx:23,54-65,99
Status: [OFFEN]
1. **PolyStrata sperrt sich nach Fehler selbst für 24 Stunden (`PolystrataSetupCard.tsx:83-91,123`):** In `runAll` gibt `runAction` kein Ergebnis zurück (`:48-63` fängt Fehler und setzt nur `error`). Scheitert `polystrataInstall()` oder `polystrataStart()` (z.B. Downloadfehler), läuft `runAll` weiter zu Zeile 88–90, `connectPolystrata` liefert `null`, und Zeile 90 setzt dennoch `setOllama({ polystrataPendingSince: Date.now() })`. Damit erscheinen gleichzeitig Fehlermeldung und „Die Einrichtung läuft im geöffneten Fenster“, der Ein-Klick-Knopf bleibt 24 Stunden deaktiviert (`disabled={... || auto}`, `:123`), und die App pollt 24 Stunden alle 10 s.
2. **Kein Abbrechen/Neustarten bei beiden Karten (`LocalSetupCard.tsx:23,99`, `PolystrataSetupCard.tsx:81,123`):** Schließt der Nutzer das Terminal-Fenster oder bricht das Skript nach 8 fehlgeschlagenen Download-Versuchen ab, bleibt `localSetupPendingSince` bzw. `polystrataPendingSince` 24 Stunden gesetzt. Beide Karten deaktivieren den Hauptknopf (`disabled={busy || waiting}` bzw. `disabled={... || auto}`) und bieten keine Aktion, um das Warten abzubrechen oder die Einrichtung neu anzustoßen.
Vorschlag: `runAction` muss ein `boolean` zurückgeben und `runAll` bei Misserfolg sofort ohne `polystrataPendingSince` abbrechen. In beiden Karten neben dem Wartehinweis eine Schaltfläche „Warten abbrechen / erneut starten“ anbieten, die den Pending-Zeitstempel löscht.

### F06 — Teil B (`AgentView.tsx`): `modelsFailed` bei leerer Liste drückt Nutzer ohne Cloud-Route ins Cloud-Setup-Overlay und pollt bei leerem LM Studio endlos alle 10 s
Schwere: hoch
ADR-Stelle: app/src/renderer/components/Agent/AgentView.tsx:292-326,639-646,1094; app/src/main/index.ts:6966-6984; app/src/shared/llmBackend.ts:246-252
Status: [OFFEN]
Die uncommittete Änderung in `AgentView.tsx:309-325` behandelt jede leere Modellliste eines `lm-studio`-Servers pauschal als `modelsFailed = true` und startet einen 10-Sekunden-Timer. Das hat vier handfeste Nebenwirkungen:
1. **Unerwarteter Sprung und Verriegelung im Cloud-Setup-Overlay (`AgentView.tsx:639-646`):** Hat der Nutzer keinen Cloud-Anbieter freigegeben und in den Einstellungen auf llama.cpp/LM Studio gewechselt (dort wird `selectedModel: ''` gesetzt, `Settings.tsx:1654-1658`), ist `noAiRoute === true`. Sobald `lmstudio-models` beim Laden des Servers `[]` liefert und Teil B `modelsFailed = true` setzt, wird `needsAiSetup` sofort `true` und verriegelt `inAiSetup` per `useEffect` (`:645`) auf `true`. Selbst wenn der 10-s-Retry eine Minute später erfolgreich Qwen 4 lädt, bleibt der Nutzer auf der Cloud-Einrichtungsseite gefangen (er sieht Chat und Auftrag gar nicht mehr, bis er „Loslegen“ klickt).
2. **Dauer-Polling alle 10 s und falsche Fehlermeldung bei laufendem LM Studio ohne geladenes Modell (`AgentView.tsx:309-326,1094`):** Weil `lmstudio-models` (`main/index.ts:6966-6984`) HTTP 503/Netzwerkfehler und ein reguläres HTTP 200 `{ data: [] }` ununterscheidbar zu `[]` zusammenfaltet, pollt ein offener Agent-Tab (auch wenn er im Modus `Chat` steht, weil `AgentView` gemountet bleibt) bei laufendem LM Studio ohne geladenes Modell dauerhaft alle 10 Sekunden und zeigt im Modell-Menü dauerhaft `agentCard.modelsNotLoaded` („Die Modellliste konnte nicht geladen werden – läuft Ollama bzw. LM Studio? Die App versucht es erneut, wenn du ins Fenster zurückkehrst.“). Der Text ist zudem inhaltlich veraltet (nennt weder llama.cpp/PolyStrata noch den 10-s-Takt).
3. **Timer läuft weiter, wenn KI ausgeschaltet wird (`AgentView.tsx:293,319-326`):** Wird `ollama.enabled` während `modelsFailed === true` auf `false` gestellt, kehrt der Lade-Effekt in Zeile 293 vor `setModelsFailed(false)` zurück. Der Intervall-Effekt (`:319-326`) läuft dadurch weiter und inkrementiert `modelsRetry` alle 10 s ohne Effekt.
4. **Fehldiagnose auf falscher Schicht:** Das eigentliche Problem liegt in `main/index.ts:6966-6984`: Der IPC-Handler darf Verbindungsfehler und HTTP 503 („Loading model“) nicht als reguläre leere Modellliste `[]` maskieren.
Vorschlag: `lmstudio-models` (oder ein neuer strukturierter Rückgabetyp) muss zwischen „nicht erreichbar / HTTP 503 lädt noch“ (`retryable`) und „HTTP 200, 0 Modelle geladen“ unterscheiden. `inAiSetup` darf nicht beim vorübergehenden Server-Start (`notReady`) einrasten, und der Retry-Effekt muss bei `!ollama.enabled` gestoppt sowie `modelsFailed` zurückgesetzt werden.

### F07 — Teil B erklärt „Qwen 4 im Chat, fehlt im Agent-Auftrag“ nur teilweise: `moduleModelOverrides['note-agent']` und fehlender Retry in `PetrolChat` / Macher-Leiste
Schwere: hoch
ADR-Stelle: app/src/renderer/components/Agent/AgentView.tsx:221,292-326,803-812; app/src/renderer/components/Agent/PetrolChat.tsx:261-279; app/src/renderer/components/Editor/MarkdownEditor.tsx:2389-2403; app/src/renderer/utils/useLocalSetupAutoConnect.ts:28-31; app/src/renderer/components/Settings/Settings.tsx:1653-1658
Status: [OFFEN]
Die Diagnose für Teil B (später fertiger Server → `AgentView` bleibt über `chat`/`task`-Umschaltung gemountet und merkt sich `[]` in `loadedSource`, während `<PetrolChat>` beim Umschalten neu mountet) ist ein plausibler Mechanismus, erklärt aber nicht alle realen Pfade — und die Änderung fixt nur eine von drei Oberflächen:
1. **Stehenbleibendes `moduleModelOverrides['note-agent']` (`AgentView.tsx:221` vs. `PetrolChat.tsx:279`):** `PetrolChat` nimmt `localModel || ollama.selectedModel || ''` und zeigt nach `connectLlamaCpp` sofort `qwen4-35b-a3b`. `AgentView` priorisiert jedoch `ollama.moduleModelOverrides?.['note-agent']` vor `ollama.selectedModel`. Weder `connectLlamaCpp` (`useLocalSetupAutoConnect.ts:28-31`) noch der Backend-Umschalter (`Settings.tsx:1653-1658`) leeren oder kennzeichnen ein noch gesetztes Ollama-Override für `note-agent`. Im Agent-Auftrag bleibt dann das alte Ollama-Modell stehen, während der Chat bereits Qwen 4 anzeigt.
2. **Kein Retry in `PetrolChat.tsx:261-276`:** Öffnet der Agent-Tab standardmäßig im Modus `Chat`, lädt `PetrolChat` gleichzeitig mit `AgentView` während des Server-Starts, erhält ebenfalls `[]` und fragt nie wieder nach (kein `modelsFailed`, kein Fokus-/Timer-Retry). Im Auswahlfeld taucht Qwen 4 dann nur als `value`-Fallback auf (`ModelPicker.tsx:55`), fehlt aber in der aufklappbaren Liste.
3. **Kein Retry in der Macher-Leiste (`MarkdownEditor.tsx:2389-2403`):** Auch dort wird `lmstudioModels` beim Öffnen genau einmal abgefragt; liefert der Server während des Starts `[]`, bleibt die Liste leer, bis `aiBarOpen` oder Port/Backend sich ändern.
Vorschlag: Beim Wechsel auf ein anderes lokales Backend (`connectLlamaCpp`, `connectPolystrata`, `Settings.tsx:1653-1658`) prüfen, ob `moduleModelOverrides` fremde Ollama-Modelle enthalten (mindestens warnen oder für den Backend-Wechsel trennen), und die zentrale Modelllisten-Logik inklusive 503-Retry zwischen `AgentView`, `PetrolChat` und `MarkdownEditor` teilen.

### F08 — Zusage „Suche nach Bedeutung läuft weiter über Ollama“ ist im Code falsch: Smart Connections bricht bei llama.cpp ab und der Vault-Index verschwindet aus den Einstellungen
Schwere: hoch
ADR-Stelle: app/src/renderer/utils/i18n/localSetup.ts:26,61; app/src/renderer/components/SmartConnectionsPanel/SmartConnectionsPanel.tsx:391-395,805-833; app/src/renderer/components/Settings/Settings.tsx:1731,1834; app/src/main/petrolChats/vaultTurn.ts:8-11
Status: [OFFEN]
`LocalSetupCard` verspricht in beiden Sprachen ausdrücklich: „Tagesgedächtnis, Mail-Auswertung und Suche nach Bedeutung laufen weiter über Ollama.“ (`localSetup.ts:26`, englisch `:61`). Der tatsächliche Code widerspricht dieser Aussage an drei Stellen:
1. `SmartConnectionsPanel.tsx:391-395` schaltet bei `llmSettings.backend === 'lm-studio'` auf `lmstudioCheck(llmSettings.lmStudioPort)` und `lmstudioEmbeddingModels(llmSettings.lmStudioPort)` um — fragt also llama.cpp auf Port 8080 statt Ollama auf 11434 ab. Da `llama-server` nur Qwen 4 geladen hat, liefert `lmstudioEmbeddingModels` `[]`, und Smart Connections ist defekt (zeigt zudem „Lade ein Embedding-Modell in LM Studio“, `:831`).
2. `Settings.tsx:1731` und `:1834` blenden sowohl das Embedding-Modell (`projectRagEmbeddingModel`) als auch die gesamte Vault-Index-Sektion (`VaultIndexSection`) hinter `!isLm` aus, sobald llama.cpp aktiv ist.
3. Im Petrol-Chat sperrt `vaultTurn.ts:10` („Notizen“-Schalter) das Backend `lm-studio` komplett — auch wenn Ollama für den Vault-Index weiterläuft (`i18n/petrolChat.ts:130` meldet dazu „Bei LM Studio kann die App nicht prüfen, wo das Modell rechnet“).
Vorschlag: Entweder Smart Connections und die Vault-Index-Einstellungen tatsächlich fest über Ollama laufen lassen (so wie Brain und Projekt-RAG-Embeddings es bereits tun) oder den Hinweistext in `localSetup.ts:26,61` korrigieren, damit er nicht das Gegenteil des realen Verhaltens behauptet.

### F09 — Kontextfenster vom Server (`GET /props`): fehlendes `redirect: 'manual'`, keine Body-Begrenzung, fehlende Identitätsprüfung und irreführende UI-Beschriftung bei Deckelung
Schwere: mittel
ADR-Stelle: app/src/main/llm/localServerProps.ts:11-23; app/src/shared/localServer.ts:37-44; app/src/shared/contextBudget.ts:221-223,262-264; app/src/main/noteAgent/loop.ts:527-531,590-594; app/src/renderer/components/Agent/AgentRunPanel.tsx:125
Status: [OFFEN]
1. **Kein `redirect: 'manual'` und kein Größenlimit (`localServerProps.ts:15-19`):** Während `polystrata/ipc.ts:83-120` explizit `redirect: 'manual'` und `readCapped(res, 64 * 1024)` nutzt (nach Sicherheitsbefund agy G01), folgt `fetchLocalServerContext` Weiterleitungen und liest `await res.json()` unbegrenzt. Bei `!res.ok` wird zudem `res.body` nicht verworfen.
2. **Keine Prüfung auf llama.cpp-Struktur/Modell und gefährliche Untergrenze (`localServer.ts:37-44`, `contextBudget.ts:262-264`):** `parseLlamaCppProps` akzeptiert jede JSON-Antwort mit `default_generation_settings.n_ctx` zwischen `512` und `16_777_216`, ohne zu prüfen, ob der Wert zum angefragten Modell passt (relevant bei Multi-Model-/Router-Servern oder fremden Diensten auf demselben Port). Bei einem kleinen gemeldeten Wert (z.B. `512`) setzt `createContextBudget(512, 8192)` `outputReserve = 256`, wodurch der Basis-Prompt (Systemprompt + Werkzeug-Schemata) das Budget sofort sprengt, ohne klaren Hinweis auf das zu kleine Serverfenster.
3. **Unnötiger `/props`-Abruf für LM Studio & PolyStrata (`loop.ts:527-529`):** Jeder Agent-Lauf über LM Studio oder PolyStrata ruft `/props` ab (bis zu 1,5 s Verzögerung, falls der Server nicht schnell abweist), obwohl PolyStrata sein echtes Kontextfenster längst über `/v1/status` bereitstellt (`polystrata/ipc.ts:130`, `AgentContextCard.tsx:25-50`), das hier ungenutzt bleibt.
4. **Irreführendes Label bei Deckelung (`contextBudget.ts:222`, `AgentRunPanel.tsx:125`):** Meldet llama.cpp ein größeres Fenster (z.B. 131.072 Token), deckelt `resolveContextWindow` auf `32 768`, behält aber `source: 'server'`. Im `ContextMeter` (`AgentRunPanel.tsx:125`) erscheint dadurch „32 768 Token · Fenstergröße laut Server“, obwohl der Server 131.072 gemeldet hat und die 32.768 tatsächlich die App-Obergrenze sind.
Vorschlag: `redirect: 'manual'` und eine 64-KB-Lesegrenze wie in `polystrata/ipc.ts` übernehmen; `source` bei Deckelung unterscheiden (oder auf `'assumed'` belassen, wenn `serverTokens > ASSUMED_CONTEXT_WINDOW`); bei PolyStrata perspektivisch `/v1/status` statt `/props` nutzen.

### F10 — Empfehlung, RAM-Schwellen, Plattenplatzprüfung und widersprüchliche Messangaben
Schwere: mittel
ADR-Stelle: app/src/shared/llamacppSetup.ts:34-54; app/src/main/llamacpp/ipc.ts:36-43; app/src/renderer/components/Settings/LocalSetupCard.tsx:88-91,101-103; app/src/renderer/utils/i18n/localSetup.ts:13,26-35,48
Status: [OFFEN]
1. **Windows auf ARM und Windows ohne NVIDIA-GPU (`llamacppSetup.ts:46`, `localSetup.ts:27-28`):** `if (facts.platform === 'win32') return { runtime: 'polystrata' }` empfiehlt pauschal „Empfohlen: PolyStrata mit NVIDIA-Grafikkarte“ auf jedem Windows-Rechner — auch auf Windows-on-ARM-Notebooks (`arch: 'arm64'`, ohne CUDA/NVIDIA) und Standard-Laptops mit Intel/AMD-Grafik.
2. **Fehlende „nicht selbst gemessen“-Kennzeichnung außerhalb Apple Silicon (`llamacppSetup.ts:50-53`, `LocalSetupCard.tsx:121-129`):** Für Intel-Macs und Linux-Rechner unter 15 GB RAM empfiehlt `recommendLocalSetup` konkret `qwen3.5:4b` (laut Kommentar `:34` auf einem 8-GB-Mac gemessen), ohne dies als „auf dieser Plattform nicht selbst gemessen“ zu kennzeichnen. Auf einem 16-GB- oder 24-GB-Apple-Silicon-Mac fehlt dagegen trotz vorhandener Matrix-Empfehlungen (`ministral-3:8b`, `gemma4:12b-mlx`) jede konkrete Modellnennung (`model: null`).
3. **Widersprüchliche Messangaben in der Karte (`localSetup.ts:13,26,48,61`):** Der Text `localSetup.llamacpp.measured` nennt „etwa 66 Token pro Sekunde, Mail-Auswertung auf dem Niveau des bisherigen Standardmodells“. Das widerspricht zum einen den eigenen Messwerten (61,8 bzw. 52,5 Tok/s laut Regeldatei) und zum anderen dem Satz unmittelbar darunter (`localSetup.llamacpp.stays`, `:26`), wonach die Mail-Auswertung gar nicht über llama.cpp, sondern weiter über Ollama läuft.
4. **Plattenplatzprüfung am falschen Ort und ohne Sperre (`llamacpp/ipc.ts:36-43`, `LocalSetupCard.tsx:90-91,103`):** `freeDisk()` prüft `os.homedir()`, während das Paket in `app.getPath('userData')` und der 32-GB-Download im Hugging-Face-/llama.cpp-Cache (`LLAMA_CACHE` bzw. `~/Library/Caches/llama.cpp`) landet (kann auf anderem Volume liegen). Außerdem ist `diskLow` (`freeGb < downloadGb + 5`) nur eine Warnung ohne Sperre (anders als `polystrataSetup.ts:181`), und sie unterscheidet nicht zwischen Erst-Download und reinem Server-Neustart — wer nach dem 32-GB-Download noch 30 GB frei hat, sieht vor jedem „Server starten“ weiter eine Platzwarnung für den Download.
Vorschlag: Für Windows vor der PolyStrata-Empfehlung mindestens `arch !== 'arm64'` prüfen (oder GPU-Fakten abfragen), Messzahlen und Leistungsbeschreibung in `localSetup.ts:13,48` an die tatsächlichen Messwerte und Funktionen angleichen, und bei der Plattenplatzprüfung den Cache-Pfad berücksichtigen sowie zu knappen Platz vor einem Erst-Download stärker absichern.

### F11 — Qwen 4 fehlt in `shared/modelCompatibility.ts`: `supportsNativeToolCalls` liefert `false`, alle Module zeigen „ungetestet“, kein Hard-Lock
Schwere: mittel
ADR-Stelle: app/src/shared/modelCompatibility.ts:925-945,1006-1032,1040-1053,1129-1149,1268-1321; app/src/main/noteAgent/ipc.ts:502-525
Status: [OFFEN]
Das über die Ein-Klick-Einrichtung aktiv beworbene Modell `qwen4-35b-a3b` existiert in `shared/modelCompatibility.ts` gar nicht. Das hat über den bekannten „ungetestet“-Status hinaus konkrete technische Folgen:
1. **`supportsNativeToolCalls('qwen4-35b-a3b')` gibt `false` zurück (`modelCompatibility.ts:1268-1290,1313-1321`):** `TOOL_CAPABLE_FAMILIES` enthält `'qwen3'` und `'qwen2.5'`, aber nicht `'qwen4'`. Im `lmstudio`-Pfad greift das Gate aktuell nur deshalb nicht, weil `noteAgent/ipc.ts:521` es für `localBackend === 'lmstudio'` auslässt; im Ollama-Fallback (wenn `/api/show` nicht antwortet) oder bei anderen Aufrufern von `supportsNativeToolCalls` wird Qwen 4 fälschlich ausgesperrt.
2. **Widerspruch in der Oberfläche & kein Hard-Lock (`modelCompatibility.ts:925-945,1006-1032`):** `LocalSetupCard` empfiehlt Qwen 4 als „gemessen“, während `ActiveModelBadge` und `ModelCompatibilitySection` in Einstellungen → KI überall „ungetestet“ anzeigen. Weder `isHardLocked` noch `shellLockReason` haben ein gemessenes Verdict für Qwen 4 (insbesondere für Shell- und Rechner-Steuerung gibt es keine geprüfte Sicherheitsbewertung).
3. **Schiefe RAM-Schätzung im Modell-Mix (`modelCompatibility.ts:1040-1053,1129-1149`, `Settings.tsx:1730`):** `estimateModelRamFromName('qwen4-35b-a3b')` schätzt pauschal `25,5 GB` (`35 * 0,7 + 1`) und zählt es in `checkModelMixRamFit` mit Ollama-Modellen zusammen.
Vorschlag: Mindestens `'qwen4'` in `TOOL_CAPABLE_FAMILIES` aufnehmen und Qwen 4 erst nach vollständigen Benchmark-Läufen in die Kompatibilitäts-Matrix eintragen (bis dahin in `LocalSetupCard` nicht implizieren, alle Module seien durchgemessen).

### F12 — `onConnected={checkLmstudioConnection}` liest veralteten `ollama.lmStudioPort` aus dem vorherigen Render
Schwere: mittel
ADR-Stelle: app/src/renderer/components/Settings/Settings.tsx:1140-1145,1237-1254,1693,1695; app/src/renderer/components/Settings/LocalSetupCard.tsx:34-39; app/src/renderer/components/Settings/PolystrataSetupCard.tsx:88-89
Status: [OFFEN]
Wenn der Nutzer in `LocalSetupCard` („Als Standard verwenden“) oder `PolystrataSetupCard` („Mit einem Klick einrichten“) verbindet, ruft die Karte synchron nach `connectLlamaCpp`/`connectPolystrata` den Callback `onConnected()` auf, der auf `checkLmstudioConnection` in `Settings.tsx:1237` zeigt. `checkLmstudioConnection` liest `ollama.lmStudioPort` jedoch aus dem React-Closure des **alten** Renders (also typischerweise `1234` statt `8080`, bevor React nach `setOllama` neu rendert). Gleichzeitig startet `Settings.tsx:1140-1145` im Folgerender wegen des geänderten `ollama.lmStudioPort` einen zweiten `checkLmstudioConnection`-Lauf auf Port 8080. Es gibt keinen Request-Zähler: Antwortet der ältere Check auf Port 1234 langsamer mit Fehler als der neue Check auf Port 8080 mit Erfolg, überschreibt er `lmstudioStatus` zurück auf `'disconnected'`.
Vorschlag: `checkLmstudioConnection` über `useUIStore.getState().ollama.lmStudioPort` lesen lassen und mit einer monotonen Request-ID gegen veraltete Antworten absichern.

### F13 — Verstreute „LM Studio“-Hardcodings (inkl. Datenfluss-Anzeige im Agent-Tab) und rein deutsches Startskript bei englischer UI
Schwere: mittel
ADR-Stelle: app/src/shared/agentRoute.ts:50-52; app/src/renderer/components/Agent/AgentView.tsx:1181-1183; app/src/main/llm/chatClient.ts:556-570,598,708,1310; app/src/main/index.ts:5735,7067,7200,7289; app/src/renderer/components/NotesChat/NotesChat.tsx:1183-1210; app/src/renderer/components/Settings/AgentContextCard.tsx:18-19,57,110; app/src/renderer/utils/i18n/petrolChat.ts:35,130,252,284,501,596,718,748; app/src/renderer/utils/i18n/agentCard.ts:104,162,167,283,341,346; app/src/renderer/utils/i18n/settingsPages.ts:21,449; app/src/shared/llamacppSetup.ts:98-133; app/src/main/llamacpp/ipc.ts:77-80
Status: [OFFEN]
Über die vom Bauenden bereits benannten Stellen (NotesChat, SmartConnectionsPanel, Main-Fehlermeldungen) hinaus gibt es weitere konkrete Bruchstellen:
1. **Datenfluss-Klapptext im Agent-Tab sagt weiter „LM Studio“ (`AgentView.tsx:1181-1183`, `shared/agentRoute.ts:51`):** Obwohl Zeile 1119 korrekt `localServerName(ollama.localServer)` einsetzt, übergibt Zeile 1183 für `agentCard.flowModelUnverified` `route?.providerLabel ?? runtimeLabel`. Weil `classifyRoute` (`agentRoute.ts:51`) hart `providerLabel: 'LM Studio'` liefert, steht unter „Welche Daten wohin gehen“ bei llama.cpp und PolyStrata weiter „Modell – über LM Studio, Ausführungsort nicht geprüft“.
2. **Kontextfenster-Karte in den Einstellungen (`AgentContextCard.tsx:18-19,57,110`, `settingsPages.ts:21,449`):** Für PolyStrata existiert eine eigene `PolystrataContextCard`, für llama.cpp fällt `AgentContextCard` aber in `OllamaContextCard` → `not-local` und zeigt „… LM Studio legt es selbst fest“, obwohl der Agent das Fenster bei llama.cpp über `/props` ausliest.
3. **Petrol-Chat-Hinweise (`i18n/petrolChat.ts:35,130,252,284` DE; `:501,596,718,748` EN) und Agent-Hinweise (`i18n/agentCard.ts:104,162,167` DE; `:283,341,346` EN):** Alle vier Petrol-Chat-Meldungen (Bilder, Vault-Notizen, leere Antwort, Lernkarten) sowie die drei Agent-Texte nennen fest „LM Studio“ statt `{runtime}`.
4. **Fehlermeldungen im Main (`chatClient.ts:558,567,569,598,708,1310`, `main/index.ts:5735,7067,7200,7289`):** Bei abgestürztem oder nicht erreichbarem `llama-server` liest der Nutzer „LM Studio ist nicht erreichbar … Bitte LM Studio starten und den lokalen Server aktivieren“ bzw. „In LM Studio unter ‚Developer‘ laden“.
5. **Englische Oberfläche & Startskript (`llamacppSetup.ts:98-133`, `llamacpp/ipc.ts:77-80`):** Das erzeugte Terminal-Skript (inkl. `toLocaleString('de-DE')` in `:117`) und alle IPC-Fehlermeldungen von `llamacpp-setup` sind ausschließlich auf Deutsch, unabhängig von der gewählten App-Sprache.
Vorschlag: `AgentView.tsx:1183` über `route.provider === 'lmstudio' ? localServerName(ollama.localServer) : ...` auflösen, die i18n-Schlüssel in `petrolChat.ts`, `agentCard.ts`, `settingsPages.ts` parametrisieren, im Main neutrale Meldungen („Lokaler Modellserver“) oder den konfigurierten Servernamen nutzen und `llamacppStartScript` sprachabhängig ausgeben.

### F14 — `llama-server -hf` lädt ungefragt `mmproj` mit, obwohl MindGraph Bilder auf diesem Weg komplett sperrt
Schwere: niedrig
ADR-Stelle: app/src/shared/llamacppSetup.ts:39,49,57-68; app/src/shared/polystrataSetup.ts:191,195; app/src/renderer/components/Agent/PetrolChat.tsx:347-351; app/src/main/index.ts:7109; app/src/main/noteAgent/describeImage.ts:78-80
Status: [OFFEN]
`llamacppServeArgs` (`llamacppSetup.ts:57-68`) startet `llama-server -hf unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS` ohne `--no-mmproj`. Dadurch lädt und hält der Server die multimodale Projektionsdatei (`mmproj`) im Speicher und vergrößert den Download von der 20,5-GB-Modellfassung (Kommentar `:39`) auf rund 31–32 GB (`:49`), obwohl MindGraph Bildanhänge auf dem gesamten `lm-studio`-Weg sowohl im Chat (`PetrolChat.tsx:350`, `main/index.ts:7109`) als auch im Notiz-Agenten (`describeImage.ts:78-80`) explizit ablehnt. Bei PolyStrata wurde genau das mit `--vision no` bewusst vermieden (`polystrataSetup.ts:191,195`: „der Bildleser kostete nur Speicher“). Auf einem 32-GB-Mac mit ohnehin knapper Speicherreserve (11 % frei) verschenkt das sowohl Downloadzeit/Plattenplatz als auch Arbeitsspeicher.
Vorschlag: Prüfen, ob `llama-server` in Stand `b12977` `--no-mmproj` unterstützt und damit Download und RAM-Belegung deutlich senkt, solange Bilder über llama.cpp ohnehin nicht verarbeitet werden.

### F15 — Testlücken: IPC-Handler, `/props`-Fetch, Auto-Connect-Mutationen, Setup-Karten und Teil B sind vollständig ungetestet
Schwere: mittel
ADR-Stelle: app/src/shared/llamacppSetup.test.ts:1-51; app/src/shared/localServer.test.ts:1-55; app/src/renderer/utils/useLocalSetupAutoConnect.test.ts:1-28
Status: [OFFEN]
Die drei neuen Testdateien decken nur kleine Teile der puren Hilfsfunktionen ab; genau die fehleranfälligen Stellen bleiben komplett ohne Tests:
1. **`app/src/main/llamacpp/ipc.ts` (0 Tests):** Kein Test für `llamacpp-probe`, `llamacpp-setup`, `isTrustedSender`-Ablehnung, Plattform-/Empfehlungssperre, HTTP 503 vs. 200 in `readServer`, `freeDisk`-Fallback, parallele Aufrufe oder Symlink-Abwehr.
2. **`app/src/main/llm/localServerProps.ts` (0 Tests):** Kein Test für Timeout, externes `AbortSignal`, Redirect-Verhalten, Body-Limit, nicht-OK-Status, kaputtes JSON oder Trailing-Slash in `baseUrl`. In `localServer.test.ts` fehlen zudem Grenzwerte von `parseLlamaCppProps` (`511`, `512`, `16_777_216`, `16_777_217`, `NaN`, `Infinity`, LM Studios HTTP-200-`{"error":...}`-Antwort).
3. **`useLocalSetupAutoConnect.test.ts` (nur 2 von 5 Funktionen getestet):** Weder `connectLlamaCpp` (inkl. `models[0]` vs. `firstChatModel`, Alias-Vorrang, leere Liste, Store-Patch) noch `connectPolystrata` noch der Hook `useLocalSetupAutoConnect` (24-h-Ablauf, Aufräumen des Zeitstempels, `autoStartDone`, Fehlerpfade) sind getestet.
4. **`llamacppSetup.test.ts`:** Keine Grenzwerte für RAM-Schwellen (`29.9`/`30`/`36`/`45.9`/`46`/`14.9`/`15` GB), kein `win32`+`arm64`-Fall und keine Syntax-/Ausführungsprüfung des generierten Bash-Skripts (`bash -n`, Pfade mit Leerzeichen/Sonderzeichen).
5. **Teil B (`AgentView.tsx`) und Setup-Karten (`LocalSetupCard.tsx`, `PolystrataSetupCard.tsx`) (0 Tests):** Weder die 503-vs.-200-Unterscheidung noch der 10-s-Retry, die `needsAiSetup`/`inAiSetup`-Verriegelung, das Deaktivieren von `ollama.enabled` während `modelsFailed` noch `runAll` bei fehlgeschlagener PolyStrata-Installation sind durch Tests abgesichert.
Vorschlag: Unit-Tests für `main/llamacpp/ipc.ts`, `main/llm/localServerProps.ts`, `connectLlamaCpp`/`connectPolystrata`, die RAM-/Props-Grenzwerte, `bash -n` auf dem erzeugten Skript sowie die Statusübergänge der Modellliste in Teil B ergänzen.

### Hinweis zur Schwächenliste des Bauenden
Die im Abschnitt „Kontext/Anker“ vom Bauenden genannte Liste trifft zu, unterschätzt aber die realen Brüche: Neben fehlendem Prüfdurchlauf, ungetestetem Windows-Pfad, fehlendem Server-Stopp, Cloud-Vorwahl, „LM Studio“-Resten, fehlendem Qwen-4-Matrix-Eintrag, ungemessener 46-GB-Empfehlung und Terminal-Ausführung fehlen dort insbesondere der faktische Ausfall von Smart Connections entgegen dem Kartentext (F08), der unter Windows fehlende bzw. auf dem Mac ausblendbare Autostart-Abschalter (F04), die 24-Stunden-Falle nach fehlgeschlagener PolyStrata-Einrichtung bzw. abgebrochenem Terminal (F05), die stille Überschreibung bewusster Nutzerwahlen und fremder Port-8080-Dienste (F03), die Integritäts-/Upgrade-Lücken im Skript (F01/F02) sowie die `inAiSetup`-Verriegelung und Endlos-Abfrage in Teil B (F06/F07).

### F16 — Nachprüfung: bestätigt behoben
Schwere: niedrig
ADR-Stelle: siehe Einzelnachweise unten
Status: [OFFEN]
Folgende als adressiert gemeldete Punkte sind im aktuellen Arbeitsbaum (Stand `4525e191` plus uncommittete Änderungen) am echten Code belegt und wirksam behoben (verbleibende Kanten oder neu entstandene Fehler stehen getrennt in F17–F23):
- **F01 (Punkte 1–4, ohne Nach-Entpack-Hash und mit weiterem Homebrew-Vorrang wie deklariert):** feste Homebrew-Orte statt `PATH` (`app/src/shared/llamacppSetup.ts:91,107,117-119`), `find ... -perm -u+x` (`:121,137`), atomares Entpacken über Zwischenordner `TMP` + `mv` nach `llama/<LLAMACPP_TAG>/` (`:89,115,130-136`). Migration von 1.4.26-Altbestand und reine Ordnerprüfung in `ipc.ts:74` siehe F20.
- **F02 (Punkt 4):** `shellQuote` (`app/src/shared/llamacppSetup.ts:94-96,106-107,117,147`) quotet alle nicht-trivialen Zeichen inklusive leerem String und Hochkommas korrekt. Punkt 2 (Startsperre) hat neue Fehler, siehe F18.
- **F03 (Teil `ownServerOnly` und `firstChatModel`):** `connectLlamaCpp` (`app/src/renderer/utils/useLocalSetupAutoConnect.ts:31-43,86`) verbindet von selbst nur bei `LLAMACPP_MODEL_ALIAS` und nutzt beim manuellen Klick `firstChatModel` statt `models[0]`. Lücken bei `clearLocalSetupPending` und Fremdserver-Erkennung siehe F18/F19.
- **F04 (Punkte 1, 2, Teil von 3):** Schalter `localServerAutoStart` in `PolystrataSetupCard.tsx:85-86,138-142` ergänzt, in `LocalSetupCard.tsx:21,115-119` an `usingServer` statt `usingIt` gebunden, Autostart prüft `r.installed` (`useLocalSetupAutoConnect.ts:118`). Wechselwirkung mit 1.4.26-Altbestand siehe F20.
- **F05:** `runAction` liefert `Promise<boolean>` (`PolystrataSetupCard.tsx:49-60`), `runAll` bricht bei Misserfolg ohne `polystrataPendingSince` ab (`:93`); „Warten beenden“ in `LocalSetupCard.tsx:107-111` und `PolystrataSetupCard.tsx:133-137` vorhanden.
- **F06 (Punkte 2, 3, 4; sowie Beurteilung Punkt 1):** `lmstudio-models-state` (`app/src/main/index.ts:6989-6996`) + `classifyModelsResponse` (`app/src/shared/localServer.ts:54-70`) trennen `ready`/`empty`/`unreachable`, sodass ein laufendes LM Studio ohne Modell nicht mehr dauerhaft abgefragt wird (`AgentView.tsx:316-325`); `if (!ollama.enabled) { setModelsFailed(false); return }` (`:299`) beendet den Zeitgeber bei ausgeschalteter KI; Hinweistext nennt `{runtime}` und automatisches Nachfragen (`app/src/renderer/utils/i18n/agentCard.ts:162,341`). **Zu F06 Punkt 1 (Ablehnung als Regression):** begründet. In `4525e191:app/src/renderer/components/Agent/AgentView.tsx:305,634,639` erfüllte `modelsLoaded` mit leerer Liste bereits dieselbe Bedingung `(modelsLoaded || modelsFailed) && models.length === 0` und verriegelte `inAiSetup` ebenfalls. Es ist daher keine Regression von Teil B — wohl aber ein offener Mangel, weil der neue 10-s-Retry Nutzer nach dem Einrasten von `inAiSetup` nicht wieder herausführt. Neue Kanten der Retry-Schleifen siehe F22.
- **F07 (Teil `AgentView.tsx` und `PetrolChat.tsx`-Retry):** `resolveAgentModel` (`app/src/shared/localServer.ts:90-105`) und Anzeige im Agent-Tab (`AgentView.tsx:222-227,640,1109-1111`) lösen den Fall `moduleModelOverrides['note-agent']` bei laufendem lokalem Server; `PetrolChat.tsx:264-285` fragt bei `unreachable` alle 10 s nach und räumt den Timer auf. Fehler in `MarkdownEditor.tsx` und Kanten in `AgentView`/`PetrolChat` siehe F17, F21, F22.
- **F08 (Punkt 1 und Kartentext):** `embeddingsOverOllama` (`app/src/shared/localServer.ts:77-80`) hält Smart Connections bei llama.cpp und PolyStrata auf Ollama (`SmartConnectionsPanel.tsx:340,395,515,809-834`), und `localSetup.ts:26,61` beschreibt den Unterschied zwischen Smart Connections und Vault-Index/Notizen-Schalter jetzt zutreffend. Verbleibende Race-/Modellwahl-Kante siehe F23.
- **F11 (Punkt 1):** `'qwen4'` in `TOOL_CAPABLE_FAMILIES` (`app/src/shared/modelCompatibility.ts:1270`).
- **F12:** `checkLmstudioConnection` (`app/src/renderer/components/Settings/Settings.tsx:1241-1265`) liest `port` und `now` frisch aus `useUIStore.getState().ollama`, verwirft überholte Antworten per `lmCheckSeq` und nutzt `firstChatModel`. (Kleiner Altbestand: bei `!connected` bleibt `lmstudioModels` unverändert.)
- **F13 (Punkt 1):** `AgentView.tsx:1200` nutzt `localServerName(ollama.localServer)` für `route?.provider === 'lmstudio'`.

### F17 — `MarkdownEditor.tsx`: `resolveAgentModel` greift wegen fehlender Dependency `aiModels` nicht und `aiModels` bleibt nach Backend-Wechsel veraltet
Schwere: hoch
ADR-Stelle: app/src/renderer/components/Editor/MarkdownEditor.tsx:2145-2166,2395-2416,5924-5925
Status: [OFFEN]
Der Fix für F07 in der Macher-Leiste (`MarkdownEditor.tsx`) hat zwei neue bzw. fortbestehende Fehler, durch die `resolveAgentModel` dort praktisch unwirksam bleibt:
1. **Fehlende Dependency `aiModels` in `agentRunStart` (`MarkdownEditor.tsx:2145-2148,2166`):** `agentRunStart` berechnet `model` mit `resolveAgentModel({ ..., available: aiModels.map(m => m.name) })`, listet `aiModels` aber **nicht** im Dependency-Array von `useCallback` (`:2166`: `[effectiveNoteId, vaultPath, agentTargetFolder, activeAiCloudRoute, agentRoutes, ollama, aiModel, selectedNote, t]`). Weil `aiModels` beim ersten Render `[]` ist, behält `agentRunStart` die veraltete Closure mit `aiModels = []`, auch nachdem `lmstudioModelsState` die Modellliste (sofort oder nach 10-s-Retry) geladen hat. `resolveAgentModel` sieht `available: []` (`localServer.ts:101`) und überspringt das Ollama-Override deshalb nie.
2. **Stale Liste des vorherigen Backends blockiert Neuladen (`MarkdownEditor.tsx:2395-2416`):** Zeile 2396 bricht bei `if (!aiBarOpen || aiModels.length > 0 || !ollama.enabled) return` ab, und nirgends wird `aiModels` bei einem Wechsel von `ollama.backend` oder `ollama.lmStudioPort` geleert. War die Leiste vorher unter Ollama offen (`aiModels` enthält z.B. `qwen3.8:27b-mlx`), wird nach dem Wechsel auf llama.cpp/LM Studio überhaupt nicht neu geladen: Der Picker (`:5925`) zeigt weiter die alten Ollama-Modelle, und selbst mit reparierter Dependency sähe `resolveAgentModel` das alte Ollama-Modell in `available` und überspränge es nicht.
3. **Abweichung zwischen Anzeige und Start (`MarkdownEditor.tsx:5924` vs. `:2145`):** Der Modell-Picker zeigt weiter `aiModel || ollama.selectedModel` statt des Ergebnisses von `resolveAgentModel`.
Vorschlag: `aiModels` in das Dependency-Array von `agentRunStart` (`:2166`) aufnehmen, in der Macher-Leiste `modelsSource` (`${ollama.backend}:${ollama.lmStudioPort}`) genau wie in `AgentView.tsx` verfolgen (bei Wechsel `aiModels` leeren und neu laden statt `aiModels.length > 0` als Abbruchbedingung) und dieselbe `resolveAgentModel`-Auflösung auch für `model` an `AiActionBar` (`:5924`) nutzen.

### F18 — `llamacpp-setup`: 90-s-Startsperre und fremder HTTP 503 melden still `{ ok: true }` ohne Terminal; fremder Nicht-JSON-Dienst auf Port 8080 fällt auf `'start'`
Schwere: hoch
ADR-Stelle: app/src/main/llamacpp/ipc.ts:44-55,60-62,88-105; app/src/shared/llamacppSetup.ts:182-185; app/src/renderer/components/Settings/LocalSetupCard.tsx:57-68,100-101,107-113
Status: [OFFEN]
Die neue Startsperre und `llamacppSetupStep` führen zu drei konkreten Fehlverhalten:
1. **90-s-Startsperre täuscht erfolgreichen Start vor (`ipc.ts:60,93`, `LocalSetupCard.tsx:61-65,107-111`):** Schließt der Nutzer das Terminal-Fenster (z.B. versehentlich oder nach Abbruch bei fehlendem Netz), klickt in der Karte auf „Warten beenden“ und innerhalb von 90 Sekunden erneut auf „Mit einem Klick einrichten“ / „Server starten“ (oder startet nach einem Autostart-Abbruch innerhalb von 90 s neu), greift `Date.now() - lastStartAt < START_GUARD_MS` (`ipc.ts:93`) und liefert kommentarlos `{ ok: true }`, **ohne** ein Terminal zu öffnen. `LocalSetupCard.tsx:62-64` setzt daraufhin erneut `localSetupPendingSince` und zeigt „Ein Terminal-Fenster hat sich geöffnet …“ — der Nutzer wartet auf ein Fenster, das nie aufgegangen ist.
2. **Fremder HTTP-503-Dienst wird als eigenes Laden gewertet (`ipc.ts:48,88,92`, `llamacppSetup.ts:184`):** Antwortet irgendein fremder lokaler Dienst auf `127.0.0.1:8080/v1/models` mit HTTP 503 (z.B. Wartungsseite, Proxy, anderes startendes Programm), setzt `readServer` `loading: true`, `llamacppSetupStep` gibt `'loading'` zurück, und `llamacpp-setup` meldet `{ ok: true }` ohne Terminal-Start — die Karte versetzt sich für 24 Stunden in den Wartemodus.
3. **Fremder Nicht-JSON-Server auf Port 8080 wird nicht als `'foreign'` erkannt, und die Karte ignoriert `'foreign'` (`ipc.ts:46-54`, `LocalSetupCard.tsx:100-101,113`):** Läuft auf Port 8080 ein gewöhnlicher HTTP-Server (HTML/Text mit 200, z.B. lokaler Webserver), wirft `res.json()` in `ipc.ts:49`, der `catch`-Block liefert `{ reachable: false, models: [] }`, und `llamacppSetupStep` wählt `'start'` statt `'foreign'` — `llama-server` läuft dann 8× in einen Port-Bind-Fehler. Umgekehrt zeigt `LocalSetupCard.tsx:100-101,113` bei einem fremden OpenAI-Server (200 JSON ohne `qwen4-35b-a3b`) weiter „Der llama.cpp-Server läuft bereits“ + Knopf „Als Standard verwenden“ statt eines Hinweises auf das fremde Programm.
Vorschlag: `START_GUARD_MS` deutlich kürzer halten oder bei blockiertem Zweitstart `{ ok: false, error: ... }` mit klarem Hinweis (statt stillem `{ ok: true }`) zurückgeben — bzw. nur echte Parallelität (`starting`) still abfangen und manuelle Klicks zulassen, wenn auf Port 8080 nichts lauscht. In `readServer()` bei HTTP 503 den llama.cpp-Körper prüfen (`Loading model`) und bei jeder unerwarteten HTTP-Antwort (inkl. Nicht-JSON 200 oder 404/401) einen eigenen Zustand `foreign` setzen, den auch `LocalSetupCard` auswertet.

### F19 — `clearLocalSetupPending` lückenhaft: KI-Ausschalten, Modellwahl, Port-Wechsel und Ollama-Pull lassen 24-h-Auto-Connect aktiv
Schwere: mittel
ADR-Stelle: app/src/renderer/utils/useLocalSetupAutoConnect.ts:39,52,62-66,79-105; app/src/renderer/components/Settings/Settings.tsx:1206,1665,1679,1715,1724
Status: [OFFEN]
`clearLocalSetupPending()` wird ausschließlich beim Klick auf das Laufzeit-Segmented-Control aufgerufen (`Settings.tsx:1665`). Mindestens vier weitere bewusste Nutzeraktionen löschen den 24-Stunden-Wartezustand nicht:
1. **KI abschalten (`Settings.tsx:1679`):** Der Hauptschalter `setOllama({ enabled: v })` ruft `clearLocalSetupPending()` nicht auf, und `useLocalSetupAutoConnect` (`:79-105`) prüft `ollama.enabled` nicht. Schaltet der Nutzer KI bewusst aus, während noch ein Wartezustand aktiv ist, dreht `connectLlamaCpp` (`:39`) bzw. `connectPolystrata` (`:52`) mit `enabled: true` die KI bis zu 24 Stunden später still wieder auf „an“.
2. **Ollama-Modell ziehen (`Settings.tsx:1206`):** `setOllama({ selectedModel: modelToPull, enabled: true, backend: 'ollama' })` wechselt auf Ollama, ohne `clearLocalSetupPending()` aufzurufen.
3. **Manueller Port- oder Modellwechsel (`Settings.tsx:1715,1724`) sowie Cloud-Einrichtung (`CloudSetup` / Standard-Cloud-Anbieter):** Keiner dieser Wege beendet das laufende Warten.
Vorschlag: In `useLocalSetupAutoConnect` das Polling an `ollama.enabled` koppeln (bei `enabled === false` nicht verbinden) und `clearLocalSetupPending()` auch beim KI-Hauptschalter (`!v`), beim Ollama-Pull (`Settings.tsx:1206`) und beim Wechsel des Standardmodells/Ports aufrufen.

### F20 — Altbestand aus 1.4.26 im Ordner `llama/`: Update auf `llama/b12977` bricht Mitstarten ohne Homebrew und lässt alte Dateien liegen
Schwere: mittel
ADR-Stelle: app/src/shared/llamacppSetup.ts:88-89,115,120-139; app/src/main/llamacpp/ipc.ts:74; app/src/renderer/utils/useLocalSetupAutoConnect.ts:118
Status: [OFFEN]
Durch die Umstellung von `llama/` (Stand 1.4.26) auf `llama/b12977` (`LLAMACPP_LOCAL_BUILD_DIR`, `llamacppSetup.ts:89`) entsteht ein Migrationsbruch für Bestandsnutzer der veröffentlichten 1.4.26 ohne Homebrew:
1. **Mitstarten bricht nach dem Update still ab:** Bei 1.4.26-Nutzern liegt `llama-server` direkt unter `userData/llamacpp/llama/...`, nicht unter `llama/b12977/`. Nach dem Update meldet `ipc.ts:74` (`fs.existsSync(path.join(scriptDir(), LLAMACPP_LOCAL_BUILD_DIR))`) deshalb `installed: false`. Da der Autostart in `useLocalSetupAutoConnect.ts:118` nun `r.installed` verlangt, startet der Server nach dem Update auf diese Version überhaupt nicht mehr mit — ohne jeden Hinweis.
2. **Alte Dateien bleiben liegen & Ordner-Existenz genügt für `installed`:** Klickt der Nutzer erneut auf Einrichten, lädt das Skript das 17-MB-Archiv erneut nach `llama/b12977`, lässt die alten 1.4.26-Dateien unter `llama/` aber dauerhaft als Leichen stehen (ebenso wie frühere `llama/<alter-tag>`-Ordner bei künftigen Updates). Zudem prüft `ipc.ts:74` weiter nur `fs.existsSync(path.join(scriptDir(), LLAMACPP_LOCAL_BUILD_DIR))` statt ob darin tatsächlich ein ausführbares `llama-server` liegt; schlägt Zeile 138 (`[ -n "$SERVER" ] || stop ...`) nach dem `mv` (`:136`) fehl, bleibt ein defekter `llama/b12977`-Ordner als `installed: true` zurück.
Vorschlag: Vor dem `mv` (`llamacppSetup.ts:136`) prüfen, dass `$TMP` tatsächlich ein ausführbares `llama-server` enthält (sonst `$TMP` löschen und abbrechen); in `ipc.ts:74` nicht nur den Ordner, sondern die vorhandene Binary prüfen (bzw. einmaligen Legacy-Fallback/Aufräumen für das alte `llama/`-Layout aus 1.4.26 vorsehen).

### F21 — `resolveAgentModel` in `AgentView.tsx`: leere Anführungszeichen bei leerem `selectedModel`, kurzzeitig veraltete Modellliste und altes Override während Boot-Phase
Schwere: mittel
ADR-Stelle: app/src/renderer/components/Agent/AgentView.tsx:222-227,290-303,1109-1111; app/src/shared/localServer.ts:90-105
Status: [OFFEN]
Im Zusammenspiel von `resolveAgentModel` und `AgentView.tsx` treten drei Kanten auf:
1. **Kaputter Hinweistext mit leeren Anführungszeichen (`AgentView.tsx:1109-1111`):** Hat der Nutzer ein Ollama-Override (`moduleModelOverrides['note-agent'] = 'qwen3.8:27b-mlx'`) und wechselt in den Einstellungen manuell auf `llama.cpp` (was `selectedModel: ''` setzt, `Settings.tsx:1669`), liefert `resolveAgentModel` bei laufendem Server `{ model: '', skippedOverride: 'qwen3.8:27b-mlx' }`. Zeile 1109 prüft `effectiveModel` nicht und rendert „… deshalb läuft der Auftrag mit ‚‘.“ direkt über „Kein Modell gewählt“.
2. **Kurzzeitig veraltete Liste des vorherigen Backends (`AgentView.tsx:222-227,290-303`):** `modelNames` wird direkt aus `models` gebildet, ohne `modelsLoaded` zu prüfen. Im ersten Render nach einem Wechsel von Ollama auf `lm-studio` (bevor `useEffect` in Zeile 302 `setModels([])` ausführt) erhält `resolveAgentModel` noch die alte Ollama-Liste als `available` — was einen überflüssigen Preflight-Aufruf mit dem alten Modell auslösen kann.
3. **Altes Override während der Server-Startphase (`localServer.ts:101`):** Solange `llama-server` beim App-Start noch lädt (`available = []`), greift `resolveAgentModel` weiter auf `override` (das alte Ollama-Modell) zurück, statt während `unreachable` erkennbar auf `selected` zu bleiben oder zu warten; bei laufendem LM Studio ohne geladenes Modell (`empty`, `available = []`) bleibt das Ollama-Override dauerhaft aktiv.
Vorschlag: In `AgentView.tsx:225` `available: modelsLoaded ? modelNames : null` übergeben und in `:1109` zusätzlich `&& !!effectiveModel` prüfen (oder bei fehlendem `effectiveModel` einen eigenen Satz ohne leere Anführungszeichen zeigen).

### F22 — Neuversuch-Effekte (`AgentView.tsx`, `PetrolChat.tsx`, `lmstudio-models-state`): 10-s-Flackern samt Listener-Neubau, alte Modelle in `PetrolChat` und Endlos-Polling bei fremdem 200-Dienst
Schwere: mittel
ADR-Stelle: app/src/renderer/components/Agent/AgentView.tsx:298-340; app/src/renderer/components/Agent/PetrolChat.tsx:261-285; app/src/main/index.ts:6989-6996; app/src/shared/localServer.ts:61-70
Status: [OFFEN]
Bei den neuen Retry-Schleifen und `lmstudio-models-state` gibt es zwar keine klassischen Timer-Lecks (alle `clearInterval`/`clearTimeout`-Cleanups greifen sauber), aber drei konkrete Mängel:
1. **`modelsFailed` flackert alle 10 s und baut Listener + Intervall jedes Mal neu auf (`AgentView.tsx:306,333-340`):** Jeder 10-s-Tick von `setModelsRetry` lässt den Lade-Effekt (`:298-332`) neu anlaufen, der in Zeile 306 sofort `setModelsFailed(false)` setzt — noch **bevor** `lmstudioModelsState` geantwortet hat. Dadurch blendet der Hinweis (`:1108`) alle 10 Sekunden aus und nach der Antwort (bei Timeout bis zu 5 s später) wieder ein, und der zweite Effekt (`:333-340`) meldet `focus` + `setInterval` bei jedem Tick ab und wieder an.
2. **`PetrolChat.tsx` leert `models` bei Backend-/Port-Wechsel oder deaktivierter KI nicht (`PetrolChat.tsx:261-285`):** Wechselt der Nutzer von Ollama auf llama.cpp (oder umgekehrt) oder schaltet KI aus (`!ollama.enabled`), bleibt der alte Inhalt von `models` stehen, bis der nächste Abruf erfolgreich ist (und bei einem Fehler im `catch`-Block `:280` dauerhaft). Im Modus `chat` laufen außerdem `AgentView`- und `PetrolChat`-10-s-Polling parallel gegen denselben Port.
3. **Endlos-Polling gegen fremden 200-Server (`main/index.ts:6989-6996`, `localServer.ts:61-70`):** Antwortet auf dem eingestellten Port ein fremder Dienst mit HTTP 200 und Nicht-JSON (HTML) oder einem JSON ohne `data`-Array (`{ error: ... }`), liefert `lmstudio-models-state` dauerhaft `state: 'unreachable'` — `AgentView` und `PetrolChat` (sowie `MarkdownEditor` bei offener Leiste) pollen dann unbegrenzt alle 10 Sekunden. Zudem fehlen in `lmstudio-models-state` `redirect: 'manual'` und eine Body-Größenbegrenzung.
Vorschlag: In `AgentView.tsx:306` `setModelsFailed(false)` nur bei echtem Wechsel von `modelsSource` ausführen (nicht bei `modelsRetry`-Ticks); in `PetrolChat.tsx` `setModels([])` bei `!ollama.enabled` und bei Wechsel von `backend`/`lmStudioPort` setzen; in `lmstudio-models-state` `redirect: 'manual'` setzen und bei Nicht-JSON-200 bzw. fremder Antwort nicht dauerhaft als `unreachable` weiterpollen.

### F23 — `SmartConnectionsPanel.tsx`: fehlendes `cancelled`-Flag in `checkBackend` und stehenbleibendes `selectedModel` bei Wechsel von LM Studio auf Ollama ohne Embedding-Modell
Schwere: niedrig
ADR-Stelle: app/src/renderer/components/SmartConnectionsPanel/SmartConnectionsPanel.tsx:388-423,507-528
Status: [OFFEN]
Durch `embeddingsOverOllama` kann `embedViaLmStudio` jetzt zur Laufzeit beim Umschalten zwischen LM Studio und llama.cpp/PolyStrata kippen (`:340,423`). Zwei Altlasten im Effekt `checkBackend` (`:388-423`) werden dadurch relevant:
1. **Race Condition ohne `cancelled`-Flag (`:388-423`):** Wechselt der Nutzer von einem nicht laufenden/langsamen LM Studio (`lmstudioCheck`, 3 s Timeout) zu llama.cpp (`ollamaCheck`), laufen beide `checkBackend`-Aufrufe parallel. Schließt der ältere LM-Studio-Abruf nach dem schnelleren Ollama-Abruf ab, überschreibt er `isBackendAvailable`, `embeddingModels` und `selectedModel` mit den LM-Studio-Werten, während `getEmbedding` (`:515`) bereits gegen Ollama sendet.
2. **`selectedModel` bleibt bei leerem Ollama-Ergebnis stehen (`:410-413`):** Hatte der Nutzer vorher ein LM-Studio-Embedding-Modell in `selectedModel` aktiv und wechselt auf llama.cpp, während Ollama läuft, aber kein Embedding-Modell hat (`models = []`), greift `if (preferred)` nicht — `selectedModel` und der geladene `embeddingsCache` behalten das alte LM-Studio-Modell (die Hauptansicht versteckt das zwar hinter `embeddingModels.length === 0`, aber der Zustand bleibt inkonsistent).
Vorschlag: `checkBackend` mit `let cancelled = false` und Cleanup-Funktion absichern und bei `!preferred` explizit `setSelectedModel('')` (sowie vor dem Wechsel `setEmbeddingModels([])`) setzen.

## Claude-Antwort

Runde 1, 11.12.2026. Vom Nutzer freigegeben: die treffenden Nutzerfehler (F07, F08, F05, F03, F04),
der Umbau des uncommitteten Fixes (F06) und danach F01, die Startsperre aus F02, F11, F12, F13
mit Tests. Zurückgestellt: übrige Teile von F02, F09, F10, F14. Stand: uncommittet.

Gegenmessung vorab: In den Einstellungen der installierten App des Nutzers steht
`moduleModelOverrides['note-agent'] = 'qwen3.8:27b-mlx'` bei `selectedModel = 'qwen4-35b-a3b'`.
Das ist F07.1 und erklärt die Nutzermeldung („Qwen 4 im Chat, fehlt im Auftrag“) unmittelbar; der
ursprüngliche Fix in Teil B traf einen anderen, ebenfalls echten Fehler.

- **F01 [ADRESSIERT, Punkte 1–4]** Schwere aus meiner Sicht mittel: als Angriff setzt es Schreibrecht
  im Benutzerkonto voraus. Skript nimmt nur noch die beiden festen Homebrew-Orte
  (`LLAMACPP_BINARY_PLACES`), nicht den Suchpfad; entpackt nach `llama/<LLAMACPP_TAG>/` über einen
  Zwischenordner mit Umbenennen; `find … -perm -u+x`; `installed` prüft den Stand-Ordner.
  Nicht umgesetzt: Prüfsumme des entpackten Programms vor jedem Start; ein per Homebrew
  aktualisiertes `llama-server` hat weiter Vorrang vor dem festen Stand.
- **F02 [ADRESSIERT: Punkt 2 und 4; DISKUSSION: 1, 3, 5]** Startsperre im Handler (`starting`,
  90 s nach dem Öffnen) und kein zweites Fenster, solange der Server mit 503 lädt
  (`llamacppSetupStep`). Angaben laufen durch `shellQuote`. Symlink/TOCTOU setzt einen Angreifer im
  Benutzerkonto voraus; `.command`-Zuordnung und die Beschränkung von `isTrustedSender` auf das
  Hauptfenster sind offen.
- **F03 [ADRESSIERT]** Wechsel der Laufzeit in den Einstellungen beendet das Warten
  (`clearLocalSetupPending`). Das Verbinden von selbst verlangt den festen Modellnamen
  (`ownServerOnly`); beim ausdrücklichen Klick `firstChatModel` statt `models[0]`.
  `llamacpp-setup` meldet ein fremdes Programm auf dem Port als Fehler statt als Erfolg.
  Offen: PolyStrata-Seite prüft weiter nur `/v1/models`, nicht `/health`.
- **F04 [ADRESSIERT: 1, 2, Teil von 3; DISKUSSION: Standard, 4]** Schalter in `LocalSetupCard`
  hängt an der Laufzeit, nicht am Modell; gleicher Schalter in `PolystrataSetupCard`; Mitstarten
  nur bei `installed`. Mitstarten bleibt nach der Ein-Klick-Einrichtung eingeschaltet — das ist
  eine Produktentscheidung des Nutzers. Nur-Lesen-Profil und verschluckte Fehler nicht angefasst.
- **F05 [ADRESSIERT]** `runAction` gibt den Erfolg zurück, `runAll` bricht bei Misserfolg ohne
  Wartezustand ab; beide Karten haben „Warten beenden“.
- **F06 [ADRESSIERT: 2, 3, 4; ABGELEHNT als Regression: 1]** Neuer Handler
  `lmstudio-models-state` mit `classifyModelsResponse` (`ready` / `empty` / `unreachable`); nur
  `unreachable` löst den Neuversuch aus, ein LM Studio ohne Modell wird nicht mehr dauernd
  abgefragt. Der Zeitgeber endet mit ausgeschalteter KI. Text nennt die Laufzeit und den
  Neuversuch. Punkt 1: Der Sprung in die Einrichtung bestand vor der Änderung genauso
  (`modelsLoaded` mit leerer Liste erfüllte dieselbe Bedingung), ist also keine Folge von Teil B;
  das Einrasten von `inAiSetup` bleibt offen.
- **F07 [ADRESSIERT]** `resolveAgentModel`: eine Modul-Vorgabe, die der laufende lokale Server
  nicht anbietet, wird übersprungen (nicht gelöscht) und im Auftrag als Hinweis gezeigt; gilt auch
  in der Macher-Leiste. Chat und Macher-Leiste fragen bei `unreachable` alle 10 s neu.
  Am Bildschirm geprüft (Dev-App, Testprofil, laufender llama.cpp-Server mit Vorgabe
  `qwen3.8:27b-mlx`): Auftrag zeigt `qwen4-35b-a3b` samt Hinweis.
- **F08 [ADRESSIERT: 1; Text korrigiert für 2, 3]** Smart Connections bettet bei llama.cpp und
  PolyStrata über Ollama ein (`embeddingsOverOllama`). Vault-Index und Schalter „Notizen“ bleiben
  an Ollama als gewählte Laufzeit gebunden (Codex F10 im Petrol-Chat war Absicht); der Kartentext
  sagt das jetzt. Am Bildschirm nicht geprüft.
- **F09 [OFFEN]** zurückgestellt.
- **F10 [OFFEN]** zurückgestellt. „66 Token pro Sekunde“ nicht gegen die Messdateien geprüft.
- **F11 [ADRESSIERT: Punkt 1]** `qwen4` in `TOOL_CAPABLE_FAMILIES`. Matrix-Eintrag erst nach
  vollständiger Messung.
- **F12 [ADRESSIERT]** `checkLmstudioConnection` liest den Port aus dem Store und verwirft
  überholte Antworten; Vorauswahl über `firstChatModel`.
- **F13 [ADRESSIERT: Punkt 1; OFFEN: 2–5]** Datenweg-Anzeige im Agent-Tab nennt den Server. Die
  übrigen Texte, Main-Fehlermeldungen und das deutsche Skript sind offen.
- **F14 [OFFEN, mit Korrektur]** `--no-mmproj` existiert im festen Stand. Die Größenangabe stimmt
  nicht: die Bilddatei hat 861 MB, das Modell selbst 30 GB (zwei Teile, 19 + 11 GB). Gewinn klein.
- **F15 [ADRESSIERT für das Geänderte]** Neue Tests: `classifyModelsResponse`,
  `embeddingsOverOllama`, `resolveAgentModel`, `llamacppSetupStep`, `shellQuote`, Skript
  (`bash -n`, Stand-Ordner, feste Orte), `connectLlamaCpp`, `clearLocalSetupPending`.
  Weiter ohne Test: die IPC-Handler selbst, `fetchLocalServerContext`, die Karten.

Belege: `npm run typecheck` grün, `npm run test` 5325 bestanden, `npm run build` grün.
Nicht geprüft: alles unter Windows (PolyStrata-Karte, Schalter, `runAll`), die Einrichtungskarte
und Smart Connections am Bildschirm, der Neuversuch bei spät startendem Server mit dem neuen
Handler, das geänderte Startskript in einem echten Lauf ohne Homebrew.

### Runde 2 (11.12.2026, Nachprüfung F16–F23)

Der Nutzer hat vor seiner Abwesenheit „agy soll nachprüfen … mache alles fertig“ freigegeben;
die tragenden Befunde sind deshalb ohne weiteren Halt umgesetzt. Stand: uncommittet.

- **F16 [ADRESSIERT]** Bestätigung zur Kenntnis genommen.
- **F17 [ADRESSIERT: 1, 2; OFFEN: 3]** `aiModels` steht in den Abhängigkeiten von `agentRunStart`;
  die Macher-Leiste merkt sich die Quelle der Liste (`aiModelsSource`) und lädt nach einem Wechsel
  von Laufzeit oder Port neu. Punkt 3: Die Auswahl in der Leiste gilt auch für „Notiz bearbeiten“,
  das die Modul-Vorgabe nicht kennt; die Anzeige bleibt deshalb beim allgemeinen Modell.
- **F18 [ADRESSIERT]** Die Startsperre (jetzt 20 s) meldet sich als Fehler mit Klartext statt als
  stiller Erfolg. `classifyLlamaCppProbe`: 503 gilt nur mit dem llama.cpp-Text „Loading model“ als
  Laden; jeder andere Status, Nicht-JSON und JSON ohne Modellliste ergeben `foreign`. Die Karte
  zeigt bei fremdem Modellserver und bei belegtem Port je einen eigenen Hinweis.
- **F19 [ADRESSIERT]** `clearLocalSetupPending` auch beim Ausschalten der KI, beim Laden eines
  Ollama-Modells, beim Port- und beim Standardmodell-Wechsel. Nicht umgesetzt: Kopplung des
  Wartens an `enabled` im Hook (die Ein-Klick-Einrichtung soll die KI einschalten dürfen) und
  die Cloud-Einrichtung als Auslöser.
- **F20 [ADRESSIERT]** Der Altbestand aus 1.4.26 gilt weiter, solange der Stand derselbe ist
  (`LLAMACPP_LEGACY_LAYOUT_TAG`), in Skript und `installed`. `installed` sucht das Programm statt
  nur den Ordner. Das Skript prüft den Zwischenordner vor dem Ablegen. Alte Ordner werden nicht
  aufgeräumt.
- **F21 [ADRESSIERT: 1, 2; DISKUSSION: 3]** Hinweis nur mit Modell; `available` erst, wenn die
  Liste zur aktiven Laufzeit gehört. Punkt 3: Solange der Server nicht antwortet, ist unbekannt,
  ob er die Vorgabe anbietet — die Vorgabe gilt dann weiter und wird nach dem Laden korrigiert.
- **F22 [ADRESSIERT]** Zurücksetzen nur beim echten Wechsel der Quelle, nicht je Neuversuch;
  `PetrolChat` leert die Liste bei Wechsel und bei ausgeschalteter KI; HTTP 200 ohne Modellliste
  ist `empty` (kein Dauerabfragen), `redirect: 'manual'` gesetzt. Keine Größenbegrenzung des
  Körpers; Agent-Tab und Chat fragen weiter getrennt.
- **F23 [ADRESSIERT]** `cancelled` im Effekt, Modellwahl wird bei leerer neuer Quelle geleert.

Belege Runde 2: `npm run typecheck` grün, `npm run test` 5333 bestanden, `npm run build` grün.
Am Bildschirm (Dev-App, Testprofil, laufender llama.cpp-Server): Auftrag zeigt `qwen4-35b-a3b`
mit Hinweis auf die übersprungene Vorgabe; Karte „Empfehlung für diesen Rechner“ mit Schalter
fürs Mitstarten und neuem Text. Nicht geprüft: Windows, Smart Connections am Bildschirm, spät
startender Server mit dem neuen Handler, das Startskript in einem echten Lauf ohne Homebrew,
ein fremdes Programm auf Port 8080.

### Nachtrag: Qwen 4 in der Kompatibilitäts-Matrix (F11 Punkt 2)

`qwen4-35b-a3b` steht jetzt in allen sechs Modulen (`version` 2026-12-11), gemessen über
llama.cpp mit je 3 Durchgängen: task-extraction, mail-summary, dashboard-snapshot,
project-status green; brain yellow (wertende Wörter in 4/12 Läufen); note-agent yellow
(„Vault ist leer“ 3/6, stumm bei fehlender Notiz 3/6). Brain, Dashboard und Projekt-Status
wurden am 11.12. abends nachgemessen (`qwen4-rest-run-2026-12-11.log` im Prüfstand).

## Status

Runde 1 (F01–F15) und Runde 2 (F16–F23) durch agy, gegengeprüft, tragende Befunde umgesetzt,
uncommittet. Offen: F09, F10, F14, Reste von F02/F13/F17/F19/F21 wie oben benannt; Gegenproben
unter Windows; Abnahme durch den Nutzer.
