---
paths:
  - ".github/**"
  - "app/package.json"
  - "app/entitlements*"
  - "app/scripts/build-signer.mjs"
  - "app/src/main/update/**"
  - "app/src/main/appMenu.ts"
  - "app/src/shared/update*.ts"
  - "app/src/shared/appMenuTemplate.ts"
  - "app/src/renderer/components/UpdateDialog/**"
---

# Code Signing, Notarisierung, Snap

> Ausgelagert aus CLAUDE.md am 09.11.2026. Wird nur geladen, wenn Dateien aus den obigen Pfaden gelesen werden.

## Apple Code Signing & Notarization

- **Developer ID Application**: Jochen Rudolf Leeder (Team ID: `2MA34D4SN6`)
- **Zertifikat Hash**: `5442E85C0D83043BDDA07C31F76DFC8130DFFE5C` (G2 Sub-CA)
- **Hardened Runtime**: `app/entitlements.mac.plist` (JIT, unsigned exec memory, disable library validation, network, files)
- **Notarization**: via `xcrun notarytool submit` als separater CI-Step (nicht electron-builder `notarize: true` — das hängt sich auf)
- **`notarize: false`** in `app/package.json` `build.mac` — Notarization wird separat gemacht
- **`continue-on-error: true`** auf Notarization-Step, damit signierte DMGs auch ohne Notarization hochgeladen werden
- **GitHub Secrets**: `CSC_LINK` (Base64 .p12), `CSC_KEY_PASSWORD`, `APPLE_API_KEY` (.p8 Inhalt), `APPLE_API_KEY_ID`, `APPLE_API_ISSUER`, `APPLE_TEAM_ID` (letzteres liest `build.yml` derzeit nicht, Stand 09.11.2026)
- **App Store Connect API Key**: Im CI als `.p8`-Datei geschrieben nach `$HOME/private_keys/`, nach Build gelöscht
- **Lessons Learned**:
  - electron-builder `notarize: true` hängt endlos → `xcrun notarytool` direkt verwenden
  - `APPLE_API_KEY` muss als Dateipfad gesetzt werden, nicht als Inhalt
  - `~` wird in GitHub Actions Env-Vars nicht expandiert → `$HOME` verwenden
  - Neue Developer-Accounts: erste Notarization dauert Stunden, danach 5-15 Min

## Windows Code Signing (Certum SimplySign)

- **Anlass (16.09.2026)**: ein Konzern-Einkauf prüft die App; Windows-Builds waren bis dahin unsigniert. In Konzern-Umgebungen startet die Client-Verwaltung unsignierte Programme gar nicht erst — Signierung ist dort Eintrittskarte, nicht Kosmetik.
- **Zertifikat**: Certum „Standard Code Signing in the Cloud" auf die natürliche Person (Bestellung 17.09.2026, 1 Jahr, ~249 € brutto). Kein Azure Artifact Signing: in der EU nur für eingetragene Organisationen, Einzelpersonen nur USA/Kanada. Kein EV: seit 2024 ohne SmartScreen-Vorschuss. Der Schlüssel liegt in Certums Cloud-HSM; SimplySign Desktop stellt ihn als Smartcard-Zertifikat im Speicher `CurrentUser\My` bereit, signtool sieht eine Smartcard.
- **CI** (`build.yml`, Job `build-windows`): Action `dismine/windows-app-signing-setup-action` (auf Commit gepinnt, Quelle gelesen) installiert SimplySign Desktop 9.4.7.95 (URL gepinnt — die Anmeldung bedient das Login-Fenster per Tastatur, ein neues Fenster bricht sie), erzeugt aus dem TOTP-Geheimnis den Einmalcode, meldet an und wartet auf das Zertifikat. Danach signiert electron-builder selbst App-Exe, DLLs, Uninstaller, Setup und portable Exe. Der Thumbprint kommt NUR per CLI (`--config.win.signtoolOptions.certificateSha1`), nie in die package.json — ein lokales `npm run dist` ohne Zertifikat bleibt unsigniert lauffähig.
- **GitHub Secrets**: `CERTUM_USERNAME` (SimplySign-Login), `CERTUM_OTP_URI` (vollständiger `otpauth://`-Link vom Einrichtungs-QR-Code — Langzeitgeheimnis, ersetzt die Handy-App), `CERTUM_KEY_ID` (SHA-1-Thumbprint des Zertifikats). Ohne Secrets baut die CI unsigniert, **ein Tag-Build ohne Secrets bricht ab** — analog zur Notarisierungspflicht beim Mac.
- **`win.signtoolOptions.publisherName` muss exakt dem CN des Zertifikats entsprechen und darf danach nie wieder wechseln**: electron-updater vergleicht vor jedem Update den CN des Installers mit diesem Wert (`app-update.yml`); ein Wechsel hieße, dass jede installierte Version das nächste Update ablehnt, und die SmartScreen-Reputation fängt bei null an. Der Schritt „Signaturen prüfen" erzwingt die Gleichheit (plus Status `Valid` und Zeitstempel) — schlägt er fehl, fällt das Release.
- **Der SimplySign-Pin muss die aktuelle Version sein** (real 17.09.2026): eine ältere zeigt beim Start „Neue Version gefunden“, und je nach Timing tippt die Action Benutzername und Code ins falsche Fenster — im Log steht dann nur „Credential rejected 5 times“, obwohl die Zugangsdaten stimmen. Erkennbar an `Modal popup … size=479x408` (das IST das Login-Fenster) oder `[initial detection] Visible windows: 0`. Der Schritt „SimplySign-Version prüfen“ bricht deshalb vor der Anmeldung ab, sobald Certum eine neuere Version anbietet: Pin anheben, mit `only_windows=true` testen. Fehlversuche nicht blind wiederholen — sie zählen bei Certum gegen das Konto.
- **Nur SHA-256, Zeitstempel `http://time.certum.pl`** (RFC 3161). Kein SHA-1-Doppelsignieren (Windows 7 ist tot, halbiert den Verbrauch am 5000er-Monatslimit).
- **Testlauf ohne Release**: Actions → „Build and Release" → „Run workflow" mit `only_windows=true` (überspringt macOS/Linux). Ergebnis in den Datei-Eigenschaften → Digitale Signaturen kontrollieren.
- **SmartScreen bleibt trotzdem**: ein frisch signiertes Zertifikat hat null Reputation, der Hinweis „Windows hat den PC geschützt" verschwindet erst mit Download-Volumen — auch bei EV. Nicht als Signierfehler deuten.
- **Erneuerung**: Certum stellt seit 27.02.2026 maximal 459 Tage aus. Neues Zertifikat = neuer Thumbprint → `CERTUM_KEY_ID` tauschen; der CN muss identisch bleiben (siehe oben).

## Windows Auto-Update (seit 01.12.2026)

- Das Windows-Setup (NSIS) aktualisiert sich wie macOS über electron-updater (`main/update/ipc.ts`, Weiche `shared/updateMode.ts`). Die portable `.exe` (erkannt an `PORTABLE_EXECUTABLE_DIR`) und Linux bleiben beim Hinweis auf die Release-Seite.
- **`nsis.artifactName` und `portable.artifactName` sind fest mit Bindestrichen gesetzt — nicht entfernen.** Ohne sie heißt die Datei `MindGraph Notes Setup X.exe`; GitHub macht beim Hochladen über softprops Punkte daraus (`MindGraph.Notes.Setup.X.exe`), `latest.yml` nennt aber `MindGraph-Notes-Setup-X.exe` → der Download findet die Datei nicht, das Update hängt still.
- `perMachine: true` bleibt (Nutzerentscheidung): jede Installation fragt nach Administratorrechten. Deshalb `autoInstallOnAppQuit` unter Windows aus — installiert wird nur auf Klick „Neu starten“, die Rückfrage kommt dann erwartet. `packElevateHelper: true` schreibt `isAdminRightsRequired` in `latest.yml`, der Updater startet den Installer direkt über `elevate.exe`.
- Wirkt erst ab der ersten Version, die das enthält; bis 1.4.15 muss einmal von Hand installiert werden. Prüfen geht nur mit zwei echten Releases (A installieren, B veröffentlichen). **Am 01.12.2026 vom Nutzer auf einem echten Windows-Rechner bestätigt** (1.4.16 → 1.4.17).

## macOS Auto-Update auf Intel (seit 01.12.2026)

- Jeder Mac-Build (arm64, x64) schreibt eine `latest-mac.yml` NUR mit seinen eigenen Dateien. Bis 1.4.17 kam nur die arm64-Fassung ins Release; electron-updater wirft auf Intel-Macs alle arm64-Dateien raus → leere Liste, Intel bekam nie ein Update.
- Jetzt laden beide Builds ihre yml hoch, der Release-Job führt sie mit `.github/scripts/merge-latest-mac.mjs` zusammen und löscht die x64-Kopie. Das Skript bricht ab, wenn die Versionen abweichen oder die Listen vertauscht sind — dann fällt das Release, statt still kaputt zu gehen.
- Gegenprobe nach jedem Release: `gh release download vX -p latest-mac.yml -O -` muss arm64- UND x64-Einträge zeigen.

## macOS: Absicherung gegen einen abstürzenden Installer (seit 15.12.2026)

- Squirrel konnte sein Entpack-Programm nicht starten („Ungültige Dateibeschreibung“) und riss die App etwa anderthalb Minuten nach JEDEM Start mit, solange ein geladenes Update anlag (real, 1.4.32 → 1.4.33).
- **Ursache: zu viele offene Dateien im Main-Prozess.** chokidar 5 hält je überwachter Datei einen Dateizeiger offen (kein FSEvents mehr); der Vault des Nutzers lag bei 10 180. Ab Nummer 10 240 (`OPEN_MAX`) scheitert Squirrels `NSTask`. Nachgestellt mit einem Mini-Programm: bis 2 000 offene Dateien entpackt Squirrel, ab 11 000 kommt genau diese Meldung — in Electron 42.11.18 UND 45.7.0, ein Electron-Update behebt es also nicht. Das macOS-Update vom Vortag war Zufall.
- **Abhilfe seit 15.12.2026:** unter macOS überwacht `main/vaultWatcher/treeWatcher.ts` den Vault mit EINEM FSEvents-Strom (`fs.watch` rekursiv) und leitet add/change/unlink/addDir/unlinkDir aus dem Vergleich mit dem gemerkten Stand ab (`classifyChange`, getestet; Änderung nur bei anderer Zeit oder Größe, sonst meldet FSEvents jede Metadaten-Berührung). Gemessen am Vault des Nutzers: 30 statt 10 198 offene Dateien, Installer entpackt. Windows und Linux bleiben bei chokidar. **Nicht auf chokidar zurückstellen** und keinen zweiten Wächter mit einem Zeiger je Datei einführen. Grenze: Inhalte hinter Ordner-Symlinks, die aus dem Vault zeigen, werden nicht gemeldet.
- `main/update/ipc.ts` schreibt deshalb unmittelbar vor der Übergabe an Squirrel `update-handover.json` ins Profil (`shared/updateHandover.ts`, getestet). Squirrel meldet Erfolg oder die App wird regulär beendet → Vermerk weg. Liegt er beim nächsten Start noch (Absturz) oder steht er auf `failed` (Squirrel meldete den Fehler selbst), lädt und installiert die App nichts mehr selbst und bietet die Release-Seite an (`manualReason: 'installer-failed'`). Gilt nur für dieselbe App- UND macOS-Version.
- **Fängt nicht den ersten Absturz ab**, nur die Wiederholung. Wirkt erst ab der Version, die es enthält.
- **Am echten Absturz nicht nachgewiesen** (nur Typprüfung + Tests der Entscheidungslogik): dafür braucht es einen richtig signierten Build mit niedrigerer Version als das neueste Release. Ein ad hoc signierter `npm run pack`-Build hängt an der Schlüsselbund-Abfrage.
- **Testfalle:** `MINDGRAPH_USER_DATA_DIR` wirkt nur ungepackt. Ein gepackter Build (auch die installierte App aus dem Terminal) nimmt damit das ECHTE Profil; isolieren geht dort nur mit `--args --user-data-dir=<Ordner>`.

## Update auf Befehl (seit 18.12.2026)

Plan, Prüfbefunde F01–F13 und Nutzerentscheidungen: `docs/codex-collab/updater-auf-befehl.md`.

- **Die App lädt nichts mehr von selbst** (`autoDownload = false`). Geprüft wird beim Start (Schalter `updateCheckOnStart`) und über „Nach Updates suchen …“ (Menü, Einstellungen → Allgemein, Befehlspalette); geladen und neu gestartet nur auf Klick im Update-Dialog.
- **Ausnahme Sicherheitsupdates:** lautet die LETZTE nichtleere Zeile des CHANGELOG-Eintrags wörtlich `Sicherheitsupdate: ja`, lädt der Main das Release selbst (`shared/updateSecurityFlag.ts`, nur Selbst-Updater, nie gegen die IT-Abschaltung). Der Was-ist-neu-Dialog und der Update-Dialog blenden die Zeile aus und zeigen stattdessen einen Hinweis. Grenzen: nur die Notes der neuesten Version zählen (ein Sicherheitsupdate, auf das ein gewöhnliches Release folgt, lädt nicht mehr von selbst); wer die Release-Beschreibung auf GitHub ändern darf, kann ein gewöhnliches Release selbst laden lassen — installiert wird trotzdem nur Signiertes.
- **Die Release-Beschreibung kommt beim Anlegen aus dem CHANGELOG** (`build.yml`, Schritt „Release notes from CHANGELOG“, `body_path`). `generate_release_notes` nicht wieder einschalten: sonst steht bis zum Nachtragen von Hand eine Commit-Liste da und die App sieht das Kennzeichen nicht.
- **`autoInstallOnAppQuit` bleibt, wie es war** (macOS an, Windows aus). Unter macOS reicht electron-updater ein geladenes Update nur bei eingeschaltetem Schalter sofort an Squirrel weiter; darauf baut der Übergabe-Wächter. Folge, die der Dialog offen sagt: ein geladenes Update wird auf dem Mac beim nächsten Beenden eingespielt, auch nach „Später“. Wer den Schalter auf dem Mac ausschaltet, bekommt einen Vermerk `started` ohne laufenden Installer (jeder spätere Absturz sperrt dann das Update) und einen Neustart-Knopf, der bis zu 90 Sekunden stumm hängt.
- **macOS: „bereit“ erst nach Squirrels eigener Meldung.** electron-updater meldet `update-downloaded` 10 bis 90 Sekunden, BEVOR Squirrel entpackt und die Signatur geprüft hat. Dazwischen gilt die Phase `verifying` ohne Neustart-Knopf; `ready` setzt `nativeUpdater.on('update-downloaded')`. Windows geht direkt auf `ready`. Meldet sich Squirrel fünf Minuten lang nicht (`HANDOVER_TIMEOUT_MS`) oder mit „kein Update“, gilt die Übergabe als gescheitert (`installerFailed`, Release-Seite); kommt die Erfolgsmeldung danach doch noch, geht es auf `ready` zurück.
- **Kennzeichen vor dem Kürzen lesen.** `prepareReleaseNotes` erkennt und entfernt `Sicherheitsupdate: ja` am ungekürzten Text und kappt erst die Anzeige — die Zeile steht am Ende, eine Obergrenze davor schnitte sie bei langen Notes weg. `stripSecurityFlagHtml` muss jede Form entfernen, die `hasSecurityFlag` erkennt (Tests führen beide über dieselben Fälle).
- **Ein Zustand, im Main** (`main/update/state.ts`, Übergänge pur in `shared/updateFlow.ts`): IPC `update-get-state`, EIN Ereignis `update-state`. Das Fenster spiegelt ihn nur (`stores/updateStore.ts`). Fehler von Prüfung und Download kommen über das abgelehnte Promise, das Ereignis `error` der Bibliothek zählt nur in `verifying`/`restarting` — sonst stünde jeder Fehler doppelt da. `installerFailed` lässt sich vom nachfolgenden allgemeinen Fehler desselben Vorfalls nicht überschreiben.
- **Fehler nie roh:** `shared/updateErrors.ts` bildet auf fünf feste Gründe ab (`offline`, `github`, `no-artifact`, `signature`, `unknown`).
- **Release-Notes sind fremder Text:** Anzeige nur über `renderer/utils/releaseNotesHtml.ts` (Überschriften, Absätze, Listen, fett/kursiv, Code, kein einziges Attribut), nie über `sanitizeHtml` — das lässt Bilder, Rahmen und `style` zu. Links bleiben Text; nach draußen führt nur der Knopf mit der vom Main gebauten Release-Adresse.
- **Update-Befehle nur vom Hauptfenster** (`fromMainWindow`): das Schnellerfassungs-Fenster lädt denselben Preload.
- **Menüklick ohne Fenster:** der Wunsch steht als Flag im Main, das Fenster holt ihn beim Laden ab und bestätigt ausdrücklich (`update-open-ack`). Hängt das Hauptfenster (`windowTrouble` aus `windowRecovery.ts`), zeigt der Main den Zustand als Systemdialog. Kein Rückfall nach Zeit.
- **Anwendungsmenü** (`main/appMenu.ts`, Daten in `shared/appMenuTemplate.ts`, getestet): eigenes, übersetztes Menü auf allen drei Plattformen. Es ERSETZT Electrons Standardmenü samt aller Kürzel — unter macOS arbeiten ⌘C/⌘V/⌘X/⌘Z/⌘A nur über Menürollen. ⌘W/Ctrl+W gehört dem Tab, „Fenster schließen“ liegt auf ⇧⌘W. Neu laden und Entwicklerwerkzeuge bleiben auch im fertigen Build (Support-Weg).
- **Ansehen ohne Release:** in der Dev-App `window.electronAPI.updateDevSimulate('downloading', { percent: 40 })` (alle Phasen aus `updateFlow.ts`), Menüklick über `updateDevMenuClick()`. Die Handler gibt es im gepackten Build nicht.
- **Tag = Paketversion (seit 28.12.2026):** der Job `check-version` in `build.yml` bricht vor jedem Bau ab, wenn der Tag nicht genau `v` + `app/package.json`-Version ist oder einen Zusatz trägt. Ein Tag geht sofort an alle Nutzer; für Betas gibt es keinen Weg (erwogen und verworfen).
- **Nicht lokal prüfbar:** Download, Übergabe an den Installer, Neustart und das Kennzeichen am echten Release. Der unsignierte lokale Build scheitert an der Signaturprüfung. Erst das übernächste Release zeigt es (das nächste bringt den neuen Updater, das danach ist sein erstes Ziel).

## Snap Store

- **Snap Name**: `mindgraph-notes` (registriert auf snapcraft.io)
- **Confinement**: `classic` (in `app/package.json` `build.snap`)
- **CI-Token**: `SNAPCRAFT_STORE_CREDENTIALS` GitHub Secret
- **Nur x64**: Snapcraft kann nicht arm64 auf amd64 cross-kompilieren
- **`continue-on-error: true`** auf Snap-Publish-Step
- **Channel**: `edge` (automatisch bei Tag-Push)
- Token erneuern: `snapcraft export-login --snaps=mindgraph-notes --channels=edge,beta,stable --expires YYYY-MM-DD -`
