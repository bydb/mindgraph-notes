# Sync: Rückkehr an früher gelöschte Pfade, leere Ordner, Meldung der Löschbremse

## Aufgabe

Adversariale Prüfung der Commits `606f9b08` und `1797a395` (Vergleichsstand `e3127c7d`). Die Änderung
bestimmt, welche Nutzerdateien der Sync löscht. Gesucht sind Abläufe, in denen Dateien verloren gehen
(lokal, auf dem Server oder auf dem zweiten Gerät), in denen absichtlich Gelöschtes wieder auftaucht oder
in denen die Meldung zu einer schädlichen Handlung rät.

Ausgangsfehler (im Sync-Test am 22.12.2026 real aufgetreten): 60 Notizen `Umzug` → `400 - Archiv/Umzug`
→ zurück nach `Umzug`. Der Löschvermerk des Servers für den alten Ort galt weiter, die Löschbremse hielt
an, die Meldung empfahl „Sync erzwingen“, und das räumte beide Orte leer. Der Test zeigte zusätzlich: das
zweite Gerät löschte zurückgekehrte Dateien wegen seines LOKALEN Vermerks wieder vom Server, unter der
Bremsschwelle ohne Meldung.

Bewusste Entscheidungen (dürfen trotzdem angegriffen werden):
- Server-Vermerk löscht lokal nur noch, wenn das Gerät nie einen Abgleich abgeschlossen hat
  (`lastSyncTime` 0) oder die Datei `syncedAt` trägt. Kein Zeitvergleich, weil der Vermerk die Serveruhr trägt.
- Lokale Vermerke (`tombstones`, `tombstonePrefixes`) lösen keine Server-Löschung mehr aus. `isTombstoned` ist entfernt.
- Der Empfänger entfernt Ordner, die durch Sync-Löschungen leer wurden, auch wenn sie auf dem Absender leer stehen blieben.

## Kontext/Anker

- `app/src/main/sync/fileTracker.ts:250-365` — `diffManifests`; Entscheidung ab `:271`, `:287`, `:318`
- `app/src/main/sync/syncEngine.ts:785-803` — Übernahme von `syncedAt`/`lastSyncTime` in das neue Manifest
- `app/src/main/sync/syncEngine.ts:827-960` — Löschbremse, `blockDeletions`, `recordedOnServer`, `alsoRemote`
- `app/src/main/sync/syncEngine.ts:1150-1315` — Server- und lokale Löschungen, Teilfehler, Vermerke, `lastSyncTime`
- `app/src/main/sync/syncEngine.ts:2169-2300` — Live-Push, Zeitfenster, Wechsel zum Voll-Sync
- `app/src/main/sync/trash.ts:29` — `removeEmptiedFolders`
- `app/src/main/sync/guardMessage.ts` — Meldungstexte
- `mindgraph-sync-server/src/storage.ts:146-292` — `storeFile`, `deleteFile`, `restoreFile`, `getDeletedManifest`
- Tests: `returnToOldPath.integration.test.ts`, `deletionGuard.integration.test.ts`, `fileTracker.test.ts`, `guardMessage.test.ts`

Prüffragen:
1. Gibt es Wege, auf denen `lastSyncTime > 0` ist, obwohl das Gerät den Pfad nur aus einer alten Kopie kennt
   (kopierter Vault samt `.mindgraph`, Teilfehler, vorher unlesbare oder ausgeschlossene Dateien, Vault-Wechsel)?
2. Kann eine Server-Löschung quittiert oder verloren sein, ohne dass `previousLocal.files` das richtig abbildet
   (Ack verloren, Absturz vor dem Speichern des Manifests, Live-Push parallel)?
3. Gemischte Versionen: ein Gerät neu, eines mit 1.4.43. Was geht verloren, was ließe sich vom neuen Gerät abfangen?
4. Wiederherstellen über „Gelöschte Dateien“ mit zwei Geräten.
5. „Sync erzwingen“: Kann es weiterhin denselben Inhalt in einem Lauf an beiden Orten entfernen?
   Sollte das unabhängig von `force` ausgeschlossen werden?
6. `removeEmptiedFolders`: Symlinks, Groß-/Kleinschreibung, Windows-Sperren, Wettlauf mit dem Vault-Watcher.
7. Rät eine Fassung der Meldung in irgendeinem Zustand zum Falschen?

## Codex-Findings

Geprüft wurde `e3127c7d → 1797a395 → 606f9b08`, zusätzlich der Tag `v1.4.43`. Zeilen ohne Versionsangabe beziehen sich auf `606f9b08`. Kurznamen für Sync-Dateien beziehen sich auf `app/src/main/sync/`, für `server.ts` und `storage.ts` auf `mindgraph-sync-server/src/`.

Reproduktionen in `/private/tmp/review.6oZhZO` mit der gebündelten echten `SyncEngine.sync`, echten Scans, Manifesten und Dateisystemoperationen. Electron und Transport waren ersetzt, Serverdateien und Löschvermerke im Speicher simuliert. Für den Schreibweisen-Test lief auch der echte Download ab `requestFile` mit synthetischen Daten. Keine echte Netzwerkverbindung, keine Windows-Ausführung. „Leer“ meint die aktiven Pfade. Lokale Verschiebungen nach `.sync-trash` und Server-Soft-Deletes sind grundsätzlich rückholbar (`app/src/main/fileTrash.ts:72–83`, `storage.ts:215–229,252–269,293–298`).

### F01 — Verlorene Löschquittung räumt beim Rückweg beide Orte leer
Schwere: kritisch  
Stelle: syncEngine.ts:783–792,835,1163–1193,1232–1238,1312–1315 · fileTracker.ts:284–286,312–315,374–380,496–505 · server.ts:231–233  
Status: [OFFEN]

Fragen 2 und 5. Reproduziert mit und ohne Force. Erst a.md abgleichen, nach b.md verschieben, Upload von b bestätigen, a auf dem Server löschen und nur die Antwort verlieren. Der Fehlerzweig trägt a wieder ins Manifest ein, b ist ebenfalls bestätigt. Vor dem nächsten Scan b nach a zurückschieben. a erbt sein altes `syncedAt` und landet lokal im Papierkorb. Das fehlende b löst die Serverlöschung aus. Beide Läufe meldeten Erfolg, beide aktiven Bestände waren leer. Eine Löschung je Richtung unterschreitet beide Schwellen. Bei 25 verschiedenen Inhalten je Richtung stoppt die Absolutgrenze, Force überspringt sie. Auch ein Absturz nach dem Ack vor dem Speichern kann den alten Eintrag hinterlassen. War b noch nicht gespeichert, fehlt für b allerdings der zweite Löschauftrag.

Vorschlag: Vor jeder Ausführung, auch bei Force, die letzten Kopien desselben Inhalts über beide Löschlisten hinweg schützen. Unklare Quittungen dauerhaft als offene Operation mit eigener ID führen und vor Wiederholung auflösen.

### F02 — Ein ausgeschlossener Altbestand verdrängt die gelöschte Serverfassung
Schwere: kritisch  
Stelle: fileTracker.ts:137–143,169–178,186–190,215–230,271,287–300 · syncEngine.ts:430–464,801–816,1312–1328 · storage.ts:180–188  
Status: [OFFEN]

Frage 1. Neue Folge von 606f9b08. Reproduziert mit D/a.md. Auf B den synchronisierten Ordner D ausschließen und abgleichen. Das entfernt seine Historie. A löscht die Datei auf dem Server. B hebt den Ausschluss auf und lädt die unveränderte Altdatei trotz Vermerk hoch. War A vor dem Löschen weiter als B, entfernt der echte Server dabei die neuere, noch wiederherstellbare Fassung endgültig aus der Tabelle. Dasselbe Risiko besteht, wenn der Scan eine Datei bei bereits erfolgter Serverlöschung nicht lesen kann und sie erst später wieder sieht. Fehlt nur die lokale Lesbarkeit bei aktiver Serverdatei, kann schon das Überspringen den Server-Delete auslösen (fileTracker.ts:312–315).

Auch Teilfehler setzen die globale Zeit. Eine Kopie samt Manifest mit gleicher Vault-ID übernimmt sie, unabhängig von Gerät, Verzeichnis und Relay. Dafür muss der konkrete Pfad im Manifest fehlen oder unbestätigt sein. Bei passender bestätigter Datei greift dagegen F05. Bei anderer Vault-ID setzt `join` die Zeit auf null.

Vorschlag: Scanfehler separat erfassen, betroffene Teilbäume sperren und ausgeschlossene Historie behalten. Bei unbekannter Herkunft und Serververmerk beide Fassungen sichern und die Entscheidung offenlassen. Serverseitig gelöschte Versionen getrennt von neuen Uploads aufbewahren.

### F03 — Gescheiterter Papierkorb macht aus einer Löschung einen Upload
Schwere: hoch  
Stelle: syncEngine.ts:1232–1242,1312–1324 · fileTracker.ts:225–226,284–300 · app/src/main/fileTrash.ts:77–82  
Status: [OFFEN]

Fragen 1 und 6. Reproduziert beim ersten Abgleich einer alten a.md mit Serververmerk. Eine reguläre Datei namens `.sync-trash` blockiert das Anlegen des Papierkorbs. Der leere Catch lässt a mit `syncedAt: null` stehen. Der Lauf meldet Erfolg und setzt die globale Zeit. Schon der zweite Lauf lädt a wieder hoch, obwohl die Blockade fortbesteht. Eine Windows-Sperre mit fehlgeschlagenem Rename nimmt denselben Fehlerzweig. Bei bereits bestätigter Datei bleibt es stattdessen beim wiederholten stillen Löschversuch.

Vorschlag: Lokalen Fehler mit Pfad melden und die ausstehende Löschung versionsgebunden speichern. Bis zur Klärung keinen automatischen Upload dieser Altdatei zulassen.

### F04 — Wiederherstellen kann sofort dieselbe Serverlöschung erneut auslösen
Schwere: hoch  
Stelle: storage.ts:252–269 · server.ts:258–264 · app/src/main/index.ts:10491–10499 · syncEngine.ts:753–755,1167–1179,1573–1580,2419–2443 · fileTracker.ts:312–322 · app/src/renderer/components/Settings/SyncSettingsTab.tsx:326–335  
Status: [OFFEN]

Fragen 2 und 4. A löscht a, die Quittung geht verloren. B stellt a über „Gelöschte Dateien“ wieder her. Beim nächsten Abgleich von A ist a remote vorhanden und lokal weg, mit altem bestätigtem Eintrag. A löscht die wiederhergestellte Datei nochmals. Reproduziert durch Reaktivieren des identischen Servereintrags zwischen den Läufen. Das funktioniert auch bei geändertem Serverinhalt, denn der Delete prüft nur den Pfad (storage.ts:215–223). Nach sauber gespeicherter Löschung fehlt der Eintrag hingegen und der neue Client lädt herunter.

Die Oberfläche meldet bereits den Servererfolg. Der Folgeabgleich wird weder abgewartet noch bei laufendem Sync garantiert. Zusätzlich akzeptieren gleichzeitig offene Restore-Handler jedes `file-restored`, obwohl die Antwort den Pfad enthält. Zwei schnelle Klicks auf verschiedene Zeilen können beide als erfolgreich gelten, wenn nur die erste gelingt.

Vorschlag: Jede Wiederherstellung erzeugt eine neue Revision, auch bei identischem Hash. Delete nur gegen die erwartete Revision akzeptieren. Antworten dem angefragten Pfad zuordnen und den lokalen Download separat bestätigen.

### F05 — Eine offline bearbeitete oder neu belegte Datei erbt die Löschung
Schwere: hoch  
Stelle: syncEngine.ts:783–790,1215–1238 · fileTracker.ts:282–287,312–315,336–345 · app/src/main/index.ts:7459–7469 · syncEngine.ts:758–768,1406–1409,2169–2175,2233–2248  
Status: [OFFEN]

Fragen 2, 3 und 5. Reproduziert mit abgeglichener a.md, Serverlöschung und lokal geändertem Text. Der Lauf meldete Erfolg und verschob die neue Fassung in den Papierkorb. Der Hashvergleich greift nur bei beidseitiger Existenz. Spiegelbildlich kann ein lokal gelöschter Pfad die neue Fassung von B auf dem Server löschen. Auch ein Speichern zwischen Scan und Papierkorb ist ungeschützt. Die Engine wartet zwar auf den eigenen laufenden Push-Stapel. Neue Watcher-Meldungen während des Laufs kommen erst danach zum Zug, wenn der Pfad bereits fehlen kann. Ein früherer Live-Push kann umgekehrt ohne Manifestvergleich eine Löschung zurücknehmen (syncEngine.ts:1531–1556,2276–2289).

Vorschlag: Beide einseitigen Löschungen bei Abweichung vom bestätigten Hash als Konflikt behandeln. Unmittelbar vor dem Verschieben die Datei erneut prüfen und seit dem Scan geänderte Pfade zurückstellen. Auch Live-Uploads an die bekannte Serverrevision binden.

### F06 — Ein Gerät mit 1.4.43 kann den Rückweg oder Restore weiterhin rückgängig machen
Schwere: hoch  
Stelle: v1.4.43 fileTracker.ts:38–46,291–297,315–321 und syncEngine.ts:1159,1203 · 606f9b08 fileTracker.ts:284–286,312–322 · syncEngine.ts:1022–1027,1232–1238  
Status: [OFFEN]

Fragen 3 und 4. B mit 1.4.43 hat die erste Löschung übernommen und einen lokalen Vermerk. A neu lädt die zurückgekehrte Datei hoch. B sieht nur den Serverpfad und löscht ihn wegen des Vermerks erneut. A hat inzwischen `syncedAt` und räumt seine Kopie weg. Dasselbe gilt für eine Wiederherstellung. Ist das alte Gerät der Zurückverschiebende, reicht ihm der Serververmerk unmittelbar für die lokale Löschung. Der neue Empfänger kann eine nie hochgeladene Fassung nicht rekonstruieren.

Vorschlag: Auf dem neuen Gerät eine unmittelbar nach Rückkehr erneut eintreffende Löschung separat bestätigen lassen und die lokale Kopie schützen. Bis alle Geräte aktualisiert sind, vor Restore und Rückverschiebung auf das Risiko hinweisen. Dauerhaft serverseitig veraltete Löschaufträge abweisen.

### F07 — Gescheiterter Ersatz-Upload lässt die alte Serverkopie trotzdem verschwinden
Schwere: hoch  
Stelle: syncEngine.ts:935–956,1004–1017,1161–1169,1215–1231 · storage.ts:170–178 · fileTracker.ts:477–490  
Status: [OFFEN]

Frage 5. Reproduziert ohne Force. a nach b verschieben und den Upload von b ablehnen. Der Lauf meldete einen Uploadfehler, löschte aber a auf dem Server. Nur lokal blieb b aktiv. Bei ausgeschöpftem Speicher ist das plausibel, weil der neue Pfad vor der Freigabe des alten Platz benötigt. B kann beim nächsten Abgleich a verlieren, ohne je b zu erhalten (fileTracker.ts:284–286). Der Schutz vor fehlgeschlagenen Downloads hat kein Gegenstück für Uploads.

Vorschlag: Die alte Serverkopie erst nach bestätigtem Ersatz löschen. Bei Platzmangel einen atomaren serverseitigen Umzug ermöglichen oder die Löschung zurückstellen, auch bei Force.

### F08 — Reine Änderung der Schreibweise löscht den gerade heruntergeladenen Pfad
Schwere: hoch  
Stelle: crypto.ts:56–58 · fileTracker.ts:273–286,312–322 · syncEngine.ts:1071–1098,1232–1249,1691–1706 · app/src/main/fileTrash.ts:77–82  
Status: [OFFEN]

Frage 6. Auf dem lokalen Dateisystem reproduziert. B kennt a.md, der Server führt nur A.md mit demselben Inhalt. Die Pfade sind verschiedene Schlüssel, lokal bezeichnen sie dieselbe Datei. B schreibt A.md, verschiebt danach a.md in den Papierkorb und speichert A.md als bestätigt. Der nächste Lauf löscht A.md auf dem Server. Der Schaden entsteht bereits vor der Ordnerbereinigung. Bei einer Änderung des Ordnernamens kann diese zusätzlich das nun leere Verzeichnis entfernen (trash.ts:29–47).

Vorschlag: Vor dem Anwenden des Plans lokale Dateidentitäten und Namenskollisionen prüfen. Reine Schreibweisenwechsel auf solchen Volumes über einen temporären Namen ausführen und nur einen Manifestpfad übernehmen.

### F09 — Die Ordnerbereinigung löscht vermeintliche Systemdateien unwiderruflich
Schwere: mittel  
Stelle: trash.ts:17–18,29–51 · fileTracker.ts:170–175,186–200 · app/src/main/index.ts:7450–7469 · syncEngine.ts:1247–1250  
Status: [OFFEN]

Frage 6. Reproduziert mit einer selbst geschriebenen Datei Ordner/Thumbs.db als einzigem Rest. `removeEmptiedFolders` entfernte Datei und Ordner ohne Papierkorb. Entscheidend ist allein die exakte Schreibweise. Andere Schreibweisen bleiben liegen. Der Scan steigt nicht in bestehende Verzeichnis-Symlinks ein. Bei einem zwischenzeitlich ausgetauschten Elternverzeichnis prüft die Bereinigung aber weder Identität noch Linkauflösung vor `readdir` und `unlink`. Ein fremder Zielordner kann so betroffen sein. Diesen Wettlauf habe ich nicht ausgeführt.

Eine neu hinzugekommene normale Datei verhindert das nichtrekursive `rmdir`. Ein gleichnamiger Ersatz für einen gelisteten Systemeintrag kann vorab durch `unlink` verloren gehen. Bei Sperre bleibt der Ordner ohne Fehlermeldung und ohne festen Wiederholungsauftrag stehen. Der Watcher stößt für `unlinkDir` keinen Push an.

Vorschlag: Nur tatsächlich leere und weiterhin identische Verzeichnisse entfernen. Bei Links oder unklarer Identität abbrechen, Metadaten liegen lassen und Sperren protokollieren.

### F10 — Beide Sprachfassungen empfehlen Force für einen ungeprüften zweiten Löschplan
Schwere: hoch  
Stelle: guardMessage.ts:56–90 · syncEngine.ts:780–816,835,880–885,908–956 · storage.ts:273–290,293–298 · app/src/renderer/components/Settings/SyncSettingsTab.tsx:197–205,343–344  
Status: [OFFEN]

Fragen 5 und 7. Bei 25 zurückgeschobenen Dateien wie in F01 nennt die lokale Meldung ein anderes Gerät als Urheber und empfiehlt bei Absicht Force. Tatsächlich hat dasselbe Gerät die ursprüngliche Löschung ausgelöst. Der Server liefert nur Pfad und Zeit. Die Zusatzwarnung zählt die 25 Serverlöschungen, erkennt aber nicht, dass sie jeweils die letzte aktive Kopie entfernen. Die lokale Prüfung kehrt vor der Gegenprüfung zurück.

Umgekehrt genügen 25 absichtliche Finder-Löschungen auf dem Gerät und eine unabhängige lokale Löschung durch den Server. Die einzelne lokale Löschung passiert die Schwelle (fileTracker.ts:374–380,496–505). Der Servertext empfiehlt Force ohne Hinweis auf diese lokale Datei. Die Schaltfläche startet jeweils einen neuen Scan ohne Bindung an die gezeigten Pfade. Auch die Verbindungsdiagnose bei fehlenden Vermerken ist unsicher, weil der Server alte Einträge nach 90 Tagen entfernt. Die Empfehlung zur Wiederherstellung unterliegt F04.

Vorschlag: Beide Richtungen vor der Meldung auswerten, vollständige Pfade und gefährdete Inhalte zeigen. Nur den festgestellten Serverzustand beschreiben. Die Zustimmung an den geprüften Plan binden und bei Änderungen erneut fragen. Den Schutz der letzten aktiven Kopie unabhängig von Force durchsetzen.

### Runde 2

Geprüft gegen `606f9b08` mit dem uncommitteten Diff einschließlich `spelling.ts` und `noSilentLoss.integration.test.ts`. Zeilen ab hier beziehen sich auf diesen Arbeitsstand, Kurznamen wie oben. Wiederholung und neue Gegenproben unter `/private/tmp/review.6oZhZO` mit echten Engines, Scans, Manifesten und Dateizugriffen auf macOS, teils zwei Instanzen einschließlich des aus dem Tag extrahierten Altclients. Synthetischer Server im Speicher, Upload, Löschquittung und Manifestabruf simuliert, echte Downloadverarbeitung ab der Antwort von `requestFile`. Kein laufender Electron-Watcher, kein Produktionszugriff. Windows und Linux sind Codeableitungen. Kein endloses Hin und Her in den ausgeführten Folgen beobachtet, wohl aber wiederholbare Fehler und stille Verluste.

**Urteile zu Runde 1**

- **F01 teilweise behoben.** Der Rückweg nach verlorenem Ack behielt a.md mit und ohne Force, doch die Erkennung der letzten Kopie irrt bei Überschreibungen und veralteten Einträgen (syncEngine.ts:798–804,1284–1285, fileTracker.ts:408–425, F14–F15).
- **F02 teilweise behoben.** Die bekannte Altdatei landete nach Aufheben des Ausschlusses korrekt im Papierkorb, aber Erstscan und Ausschlusswechsel bleiben gefährlich (syncEngine.ts:787–850,1442–1446, F12–F13).
- **F03 im Ausgangsfall behoben.** Zwei Läufe mit blockiertem Papierkorb meldeten Fehler ohne Upload, doch die künstliche Bestätigung kann einen Restore rückgängig machen (syncEngine.ts:1320–1324,1363–1372, F17).
- **F04 weiter offen und zurückgestellt.** Nach verlorenem Ack verschwand die identisch reaktivierte Serverdatei erneut, da die Löschung weiterhin nur den Pfad benennt (fileTracker.ts:341–349, syncEngine.ts:1706–1713).
- **F05 teilweise behoben.** Eine lokale Änderung überlebte vor und während des Laufs, die Gegenrichtung prüft ebenfalls den Hash, aber eine jüngere gelöschte Serverfassung ist ungeschützt (fileTracker.ts:306–312,342–346, syncEngine.ts:1348–1356, F18).
- **F06 weiter offen.** Mit A auf v1.4.43 löschte A nach eigener Löschung die von B neu hochgeladene Offline-Bearbeitung erneut, im zweiten Lauf räumte B sie weg und im dritten blieben beide leer (v1.4.43 fileTracker.ts:38–46,319–321, syncEngine.ts:1159, neuer Stand fileTracker.ts:306–315).
- **F07 teilweise behoben.** Ein abgelehnter identischer Ersatz ließ a.md auf dem Server, nach Bearbeitung von b.md ging dieser Schutz trotz fortgesetzter Ablehnung verloren (syncEngine.ts:1053–1059,1073–1078,1258–1275, F19).
- **F08 teilweise behoben.** Der einfache Wechsel a.md → A.md hielt über den Folgelauf, Mehrfachziele und konkurrierende Bearbeitung scheiterten (syncEngine.ts:1125–1163, F11 und F21).
- **F09 im Ausgangsfall behoben.** Der Inhalt von Thumbs.db lag im Papierkorb, wobei `realpath` nur den aufgelösten Namen zum Prüfzeitpunkt und keine unveränderte Ordneridentität belegt (trash.ts:38–53, F23).
- **F10 teilweise behoben.** Beide Richtungen werden gezählt, aber die lokale Prüfung kann vor der Gegenprüfung zurückkehren und eine zusätzliche Datei wurde ungezeigt gelöscht (syncEngine.ts:875–877,925–943,986–1011, F20 und F22).

**Vor dem Release nötig**

### F11 — Zwei zunächst freie Downloadziele verdrängen eine Serverfassung
Schwere: kritisch
Stelle: syncEngine.ts:1125–1154,1161–1189,1254–1275,1824–1839 · fileTracker.ts:341–349,373–391 · storage.ts:185–188 · noSilentLoss.integration.test.ts:181–189
Status: [OFFEN]

Reproduziert mit leerem Empfänger und a.md = x, A.md = y auf dem Server. Die Vorprüfung sieht beide Ziele als frei. Beide Downloads schreiben dieselbe lokale Datei und bestätigen zwei Manifestpfade. Im beobachteten Lauf stand danach nur A.md mit x auf der Platte. Der zweite Lauf ersetzte A.md auf dem Server durch x und löschte a.md. Drei Erfolgsmeldungen, y war unter keinem Serverpfad mehr vorhanden. Die Schreibreihenfolge kann variieren. Der vorhandene Test beginnt mit einem schon belegten Ziel. Ein Linux-Gerät mit getrennten Namen kann das Paar regulär erzeugen, ein Windows-Volume ohne Unterscheidung der Schreibweise hat dasselbe Risiko wie der getestete Mac.

Vorschlag: Alle geplanten Zielnamen vor dem ersten Schreiben auf Kollisionen untereinander und mit vorhandenen Dateien prüfen. Mehrdeutige Gruppen samt zugehörigen Löschungen anhalten und beide Inhalte getrennt sichern.

### F12 — Ausschluss während des Abgleichs räumt nacheinander beide Seiten leer
Schwere: kritisch
Stelle: app/src/renderer/stores/syncStore.ts:468–483 · app/src/main/index.ts:10475–10477 · syncEngine.ts:787–828,1356–1361,2516–2518 · fileTracker.ts:304–315,341–349
Status: [OFFEN]

Reproduziert mit abgeglichener a.md. Während des Manifestabrufs den Ausschluss für md setzen. Die Datei steht im lokalen Scan mit Sync-Stand, wird aber aus dem Serverbild gefiltert. Sie wandert lokal in den Papierkorb, ihre Historie in `excludedFiles`. Ausschluss wieder aufheben. Der übernommene Eintrag deutet das durch den Sync verursachte Fehlen als lokale Löschung. Auch der Server ist jetzt leer. Beide Läufe erfolgreich. Schon bei stabiler Konfiguration genügte es, eine vorher synchronisierte Datei während des Ausschlusses nur lokal zu entfernen. Die Wiederaufnahme löschte die Serverkopie ebenfalls.

Vorschlag: Eine Konfiguration pro Lauf festhalten und bei Änderung vor destruktiven Aktionen neu planen. Fehlende Dateien bei Wiederaufnahme zunächst als unbekannt behandeln, bis eine Löschabsicht aus einem beobachteten Zeitraum vorliegt.

### F13 — Erster unlesbarer oder ausgeschlossener Scan legitimiert die Altdatei
Schwere: hoch
Stelle: fileTracker.ts:185–189,239–244,316–329 · syncEngine.ts:820–845,1442–1456 · storage.ts:180–188
Status: [OFFEN]

Zwei Reproduktionen mit neuem Gerät, lokaler Altdatei und Serververmerk. Beim ersten Lauf einmal Leserecht entzogen, einmal md ausgeschlossen. Beide Läufe meldeten Erfolg. Nach Freigabe wurde die Altdatei hochgeladen. Die beiden Speicher für frühere Einträge helfen nur, wenn der Pfad bereits bekannt war. Der echte Server entfernt beim Upload den gelöschten Vorgänger. Auch bei unlesbarer Vault-Wurzel kann der Scan ohne Einträge enden (fileTracker.ts:185–189,255–259).

Vorschlag: Unbeobachtete Bereiche dauerhaft markieren, beim ersten lesbaren Scan gegen Löschvermerke abgleichen und bei unklarer Herkunft keine gelöschte Version automatisch ersetzen.

### F14 — Zwei gewollte Löschungen werden als Rückverschiebung behandelt
Schwere: hoch
Stelle: fileTracker.ts:408–426,542–551 · syncEngine.ts:850–855,1002–1011,1067–1073
Status: [OFFEN]

Reproduziert auf zwei neuen Geräten mit zwei identischen Dateien a.md und b.md. A löscht a und gleicht ab. B hat unabhängig b gelöscht. B lädt a wieder hoch und löscht b, A bekommt a zurück. Beide Läufe erfolgreich. Ein gemeinsamer Inhalt belegt keine Verschiebung, besonders bei leeren Notizen und Vorlagen. Die Rettung erfolgt vor der Prüfung bestätigter Löschungen und kann mehrere gleichlautende Pfade wiederbeleben.

Vorschlag: Bei gegenläufigen Löschungen ohne belastbaren Bewegungsnachweis die letzte Kopie separat sichern und den Konflikt anzeigen. Keine automatische Rückkehr unter einem absichtlich gelöschten Namen.

### F15 — Eine überschriebene oder unlesbare Kopie entlastet beide Löschungen
Schwere: kritisch
Stelle: syncEngine.ts:832–853,899–905,1161–1184,1254–1275,1348–1358 · fileTracker.ts:408–419,547–550
Status: [OFFEN]

Reproduziert mit drei ursprünglich identischen Dateien a, b, c = X. Auf dem Server fehlt a, lokal fehlt b, der Server hat c inzwischen auf Y geändert. Das noch lokale c = X verhindert die Rettung. Der Download überschreibt c mit Y, danach verschwinden b vom Server und a lokal. X bleibt an keinem aktiven Ort. Zweite Variante mit serverseitig fehlendem c, lokal auf Y geändertem und unlesbarem c. Der alte Manifestwert X wird vor der Rettung wieder eingefügt und sogar von der Bremse als lesbare Kopie gezählt. Auch hier verschwanden beide aktiven X-Kopien.

Vorschlag: Historie und tatsächlich gelesene Dateien getrennt halten. Überschreibungsziele aus der Überlebensrechnung entfernen und den verbleibenden Inhalt nach den Transfers vor beiden Löschphasen verifizieren.

### F16 — pendingDelete lässt eine unveränderte Rückkehr einen neuen Serverstand überschreiben
Schwere: kritisch
Stelle: syncEngine.ts:798–804,1284–1285,1980–2017 · fileTracker.ts:370–388 · storage.ts:185–188
Status: [OFFEN]

Reproduziert mit X, lokaler Löschung und verlorenem Ack. Ein anderes Gerät legt am selben Pfad Y an. Lokal kehrt das unveränderte X mit neuerem Dateizeitstempel zurück. Der gespeicherte Vergleichshash X wird wegen `pendingDelete` nicht übernommen. Aus einer einseitigen Serveränderung wird ein Konflikt, den die neuere lokale mtime gewinnt. Ergebnis auf dem simulierten Server war X, Erfolg ohne lokale Sicherung von Y. Der Server ersetzt die aktive Zeile. Der Test setzte die lokale mtime ausdrücklich später als die von Y.

Vorschlag: Bei beidseitiger Existenz den letzten bestätigten Hash für den Vergleich erhalten. Nur die einseitige Schlussfolgerung „remote fehlt, also lokal löschen“ für zurückgekehrte Pfade sperren.

### F17 — keepDue erfindet die Grundlage einer Serverlöschung
Schwere: hoch
Stelle: syncEngine.ts:1320–1324,1363–1372,1442–1446 · fileTracker.ts:341–349 · storage.ts:252–269
Status: [OFFEN]

Reproduziert ohne verlorene Quittung. Beim Erstabgleich blockiert eine Datei namens `.sync-trash` das Wegräumen einer alten Kopie. Der Nutzer entfernt die liegen gebliebene Datei lokal, das zweite Gerät stellt dieselbe Fassung auf dem Server wieder her. Der nächste Lauf löscht sie erneut. `keepDue` hat den nie bestätigten Stand mit Uhrzeit und Hash als synchronisiert gespeichert. Auch ein fehlgeschlagener Ersatzdownload kann diesen Zustand erzeugen (syncEngine.ts:1330–1334).

Vorschlag: Eine fällige lokale Papierkorbaktion separat speichern. Bei lokalem Fehlen erledigen, ohne daraus ein Recht zum Löschen auf dem Server abzuleiten.

### F18 — Offline-Bearbeitung vernichtet die jüngere gelöschte Serverversion
Schwere: kritisch
Stelle: fileTracker.ts:304–312 · syncEngine.ts:1067–1073,2375–2382 · storage.ts:180–188,273–290
Status: [OFFEN]

Reproduziert bis zum Upload. Beide Geräte kennen X. A synchronisiert Y und löscht danach die Datei. B bearbeitet offline X zu Z. Der neue Zweig lädt Z automatisch auf denselben Pfad. Der Vermerk enthält keine Information, ob Y dem Gerät B bekannt war. Auf dem echten Server löscht dieser Upload die wiederherstellbare Zeile mit Y endgültig. Das ist bei einem Mischbetrieb besonders ungünstig, weil der Altclient anschließend auch Z wieder löschen kann (F06).

Vorschlag: Bis zur getrennten Versionierung Z lokal erhalten und eine Konfliktkopie unter freiem Pfad anbieten. Den vermerkten Serverpfad auch im Live-Push nicht automatisch ersetzen.

### F19 — Der Schutz eines fehlgeschlagenen Umzugs endet beim nächsten Speichern
Schwere: hoch
Stelle: syncEngine.ts:1053–1059,1073–1078,1254–1275 · storage.ts:162–177,225–228
Status: [OFFEN]

Reproduziert mit a → b und durchgehend abgelehntem Upload. Im ersten Lauf bleibt a auf dem Server. Nach einer Änderung in b scheitert der Upload weiter, doch der neue Hash schützt a nicht mehr. Der Server ist leer. Bei unverändertem Inhalt blieben dagegen drei Versuche mit derselben Fehlermeldung hängen. An der Speichergrenze benötigt der neue Pfad zusätzlichen Platz, während die geschützte alte Datei ihn belegt. Ohne externe Änderung kann der Retry daran nichts ändern. Der Test simulierte die Ablehnung, die Quotenrechnung folgt aus dem Servercode.

Vorschlag: Die Abhängigkeit zwischen altem und neuem Pfad bis zur Bestätigung dauerhaft speichern. Bei Quotenfehlern einen konkreten Hinweis geben und später einen atomaren Umzug auf dem Server ermöglichen.

### F20 — Force löscht kleine ungezeigte Erweiterungen des Plans
Schwere: hoch
Stelle: syncEngine.ts:875–877,929–943,980–986,1005–1015 · fileTracker.ts:440–444,561–570 · noSilentLoss.integration.test.ts:199–211
Status: [OFFEN]

Reproduziert mit vier verschiedenen Dateien. Drei Serverlöschungen lösen die Bremse aus. Vor Force verschwindet die vierte auf dem Server. Force meldet Erfolg und verschiebt alle vier lokal in den Papierkorb. Nur der ungezeigte Rest wird gegen die normale Schwelle geprüft, eine Datei reicht nicht. Der Test ergänzt 30 Pfade und verfehlt diesen Fall. Der gespeicherte Plan enthält zudem nur Richtung und Pfad. Bei erneutem Blockieren zählt die Meldung nur den ungeprüften Rest, speichert aber wieder die Gesamtmenge.

Vorschlag: Bei Force jede Erweiterung und jeden Versionswechsel des Plans erneut vorlegen, unabhängig von der Schwelle. Pfade, Richtung und Inhaltsstand an die konkrete Meldung binden.

### F21 — Offline-Änderung und Schreibweisenwechsel erzeugen einen dauerhaften Downloadfehler
Schwere: hoch
Stelle: fileTracker.ts:306–312,355–356 · syncEngine.ts:1067–1073,1125–1147,1161–1173 · spelling.ts:11–25,29–41
Status: [OFFEN]

Reproduziert mit zwei neuen Engines. A benennt a.md in A.md um, B bearbeitet offline a.md. B lädt zuerst a.md hoch. Für den Download von A.md fehlt nun ein Kandidat in `toDeleteLocal`. Drei Läufe in Folge melden denselben Fehler, beide Schreibweisen bleiben auf dem Server. Der nächste leere Empfänger riskiert F11. In einer zweiten Gegenprobe änderte der Server nur d/a.md in D/a.md. Die Ordnerumbenennung zog d/b.md mit, der Folgelauf ersetzte auch auf dem Server d/b.md durch D/b.md. Unter Linux können d und D getrennte Bäume sein.

Vorschlag: Namenskonflikte vor dem Upload für die gesamte Pfadgruppe prüfen, einschließlich Geschwisterdateien. Bei unvereinbaren Namen getrennte Kopien mit wählbarer Auflösung anbieten und keine Ordneränderung still zurücksenden.

### F22 — Die versprochene vollständige Liste fehlt im sichtbaren Protokoll
Schwere: hoch
Stelle: guardMessage.ts:56–71,85–90 · syncEngine.ts:86–90,245–249,263–266,925–943 · logBuffer.ts:38–49 · app/src/renderer/components/Settings/SyncSettingsTab.tsx:230–235,291–298
Status: [OFFEN]

Die Einzelpfade gehen nur an die Protokolldatei, nicht an die sichtbare Liste. Der Bremsfehler liefert keinen Dateipfad mit. Bei 2.100 simulierten Serverlöschungen kamen selbst mit unterdrückten sonstigen Logmeldungen nur 2.000 „Would delete“-Zeilen in der Datei an. Wiederholungen überspringen gleich gebliebene Einträge. Beide Sprachfassungen verweisen im lokalen Vermerkfall auf eine vollständige Liste, die der Nutzer so nicht prüfen kann. Der Servertext empfiehlt Force weiterhin allein aufgrund der eigenen Löschabsicht, obwohl die Zusatzwarnung auch lokale Löschungen nennen kann.

Vorschlag: Vollständigen, revisionsgebundenen Plan direkt in der Bremsmeldung zugänglich machen und beide Richtungen vor der Freigabe zeigen. Das begrenzte Diagnoseprotokoll genügt dafür nicht.

**Später nachziehen**

### F23 — Ordneridentität und Windows-Sperren bleiben ungeklärt
Schwere: mittel
Stelle: trash.ts:38–53 · spelling.ts:13–25,35–40 · syncEngine.ts:1129–1141,1261–1264,1363–1369,1378–1381
Status: [OFFEN]

Codeableitung. Ein ausgetauschter normaler Ordner am gleichen Ort besteht den `realpath`-Vergleich. Ein gesperrtes `rmdir` bleibt ohne Wiederholungsauftrag. Bei einem Windows-Rename, der wegen einer Sperre scheitert, meldet der Download pauschal einen belegten Namen. Wenn bereits `lstat` mit einem Zugriffsfehler scheitert, liefert `existsOnDisk` denselben Wert wie bei Abwesenheit. Dann kann der Papierkorbfehler den Manifeststand verlieren oder die Prüfung auf einen zurückgekehrten Pfad versagen. Die konkreten Windows-Fehlercodes wurden nicht ausgeführt.

Vorschlag: Nur eindeutiges Fehlen als Abwesenheit werten, unbekannte Zustände von Löschungen ausnehmen und Fehlerursachen getrennt melden. Ordneridentität vor der Bereinigung prüfen und unter Windows mit gesperrten Dateien testen.

### Runde 3

Stand `606f9b08` plus Arbeitsbaum, Zeilen ab hier für diesen Stand, sofern nicht anders angegeben. Nur die neun beauftragten Punkte und ihre Folgen. Je Ablauf zwei echte `SyncEngine`-Instanzen in getrennten temporären Verzeichnissen unter `/private/tmp/review.6oZhZO`. Der `FakeRelay` aus dem Repo lief über Nachrichten im Speicher (testRelay.ts:114–134,148–184). Neustart bedeutet Disconnect, neue Instanz und `join` mit dem gespeicherten Manifest (syncEngine.ts:437–471). Vergleichsengines aus `git archive` von `e3127c7d` und `v1.4.43`. Uploadfehler gezielt injiziert, konkurrierende Änderungen nach dem Manifestabruf eingetaktet, Vermerke für den Ablauf der Frist im Test entfernt. Kein echter Server, keine laufende Electron-Oberfläche. Der Test-Relay bewahrt gelöschte Blobs nicht auf, Aussagen zu deren endgültigem Verlust folgen aus storage.ts:180–188.

**Urteile zu den neun Punkten**

- **F11 teilweise behoben.** Bei a.md und A.md blieben beide Serverinhalte über drei Läufe samt Neustart erhalten, bei weiteren auf dem Testvolume gleichwertigen Namen scheiterte die Prüfung (syncEngine.ts:1164–1175, spelling.ts:11–25, F28).
- **F12 teilweise behoben.** Der alte Wechsel während des Abrufs und das lokale Entfernen im Ausschluss bestanden, ein neu gesetzter Ausschluss kann aber einen laufenden Server-Delete nicht mehr stoppen (syncEngine.ts:789–799,817–832, F25).
- **F13 teilweise behoben.** Beim neuen Erstscan hielten Ausschluss und Lesefehler die Altdatei auch nach Neustart zurück, beim Update und über andere Übertragungswege fehlt dieser Schutz (fileTracker.ts:300–304,342–356, F24, F26).
- **F15 teilweise behoben.** Die beiden Reproduktionen mit überschriebenem und unlesbarem c bewahrten X, ein nur angekündigter Download zählt weiter als Ersatz (fileTracker.ts:435–446, syncEngine.ts:864–871,938–944, F29).
- **F16 im geprüften Ablauf behoben.** Nach abgelehnter Löschung, Neustart und Rückkehr von X mit neuerer mtime blieb Y auf dem Server und wurde lokal übernommen (syncEngine.ts:801–807,835–842, fileTracker.ts:400–419).
- **F17 im Ausgangsfall behoben.** Nach gesperrtem Papierkorb, Neustart und lokalem Entfernen wurde die reaktivierte Fassung heruntergeladen, doch die offene Aktion hängt noch vom Serververmerk ab (syncEngine.ts:1371–1375, fileTracker.ts:342–343, F26).
- **F19 teilweise behoben.** Mit einem Lauf zwischen Bearbeitung und erneutem Verschieben blieb a bis zum erfolgreichen Upload von c erhalten, ohne Zwischenlauf und bei Lesefehlern nicht (syncEngine.ts:1091–1116,1304–1328, F27).
- **F20 teilweise behoben.** Die vierte unerklärte Löschung stoppte Force und ein geänderter Hash im simulierten Altfall ohne Vergleichshash ebenfalls, doch der ausgeführte Plan kann von der Freigabe abweichen (syncEngine.ts:903–916,969–979, F30–F31).
- **F22 für die Ausgabe behoben.** Die Engine lieferte 2.100 verschiedene Pfade als 2.100 Einträge und der Renderer iteriert über die ganze Liste, deren Zusage zur Ausführung aber zu weit geht (syncEngine.ts:973–979, app/src/renderer/components/Settings/SyncSettingsTab.tsx:212–229, F30).

### F24 — Update von 1.4.43 lässt eine alte Kopie die gelöschte Serverfassung ersetzen
Schwere: kritisch
Stelle: v1.4.43 syncEngine.ts:760–773,1269 · syncEngine.ts:452–457,795–809,871–879 · fileTracker.ts:300–304,311,334–356 · storage.ts:180–188
Status: [OFFEN]

Beide Geräte kennen X. B unter 1.4.43 schließt md aus und synchronisiert. Die alte Engine entfernt den Eintrag, speichert aber eine positive Abgleichzeit. A synchronisiert Y und löscht anschließend die Datei. B öffnet nach dem Update dasselbe Manifest erstmals ohne Ausschluss. Weder `excludedFiles` noch `unobserved` sind vorhanden. B lädt das unveränderte X hoch, A lädt es wieder herunter. Beide melden Erfolg. Auf dem echten Server wird dabei die noch wiederherstellbare Zeile mit Y hart gelöscht. Ebenfalls reproduziert mit einem schon beim ersten Altclient-Lauf ausgeschlossenen Pfad.

**Vergleich:** `e3127c7d` war hier besser, ebenso 1.4.43. Beide verschoben X in den Papierkorb und ließen den Serververmerk bestehen (jeweils fileTracker.ts:291–297). Das ist ein Rückschritt beim Update selbst, auch wenn anschließend alle Geräte aktuell sind.

Vorschlag: Beim Laden eines Altmanifests ohne Beobachtungshistorie unbekannte lokale Pfade mit Serververmerk zunächst zurückhalten. Den Schutz vor dem ersten Live-Push aktivieren und erst nach eindeutiger Entscheidung aufheben.

### F25 — Ein während des Abrufs gesetzter Ausschluss kommt für den Server zu spät
Schwere: hoch
Stelle: app/src/renderer/stores/syncStore.ts:468–483 · app/src/main/index.ts:10475–10477 · syncEngine.ts:787–790,813–832,1301–1328,2566–2568 · fileTracker.ts:367–376
Status: [OFFEN]

Gegenprobe zu F12 mit lokal bereits fehlender Datei. Beide Geräte kennen a.md, B entfernt die lokale Kopie. Zwischen Scan und Rückgabe des Servermanifests setzt B den Ausschluss für md. Der Setter übernimmt die Einstellung, der laufende Abgleich löscht a trotzdem auf dem Server. A verschiebt seine Kopie beim nächsten Lauf in den Papierkorb. Beide Läufe erfolgreich. Die feste Konfiguration verhindert inkonsistente Scans, die laufende Löschentscheidung wird jedoch nicht ungültig.

**Vergleich:** `e3127c7d` und 1.4.43 waren in diesem Ablauf besser. Beide filterten den Pfad noch vor dem Diff aus, Server und A behielten X (e3127c7d syncEngine.ts:792–813, v1.4.43 syncEngine.ts:760–773).

Vorschlag: Den festen Scan beibehalten, bei geänderter Konfigurationsversion vor der Ausführung neu planen und inzwischen ausgeschlossene Pfade aus noch offenen Aktionen ausnehmen.

### F26 — Unveränderte Altdateien verlassen die Rückstellung ohne Inhaltsänderung
Schwere: hoch
Stelle: fileTracker.ts:47–52,342–356 · syncEngine.ts:871–881,1371–1375,1492–1506,2352–2358,2425–2432 · app/src/main/index.ts:7459–7469 · storage.ts:180–188,293–298
Status: [OFFEN]

B hält X nach erstem Ausschluss und anschließendem Aufheben nachweislich in `heldBack`. Nach Neustart nur die mtime geändert und den Watcher-Einstieg `pushFile` direkt aufgerufen. Der unveränderte Inhalt ging hoch und der Vermerk verschwand. Der Live-Push prüft weder den zurückgehaltenen Hash noch die offene Papierkorbaktion. Die Auslieferung eines Watcher-Ereignisses durch das Betriebssystem wurde nicht vorausgesetzt oder getestet.

Zweite Gegenprobe ohne Push. Nach Ablauf des Serververmerks lädt schon der Voll-Sync X unverändert hoch, sowohl bei `heldBack` als auch bei `pendingTrash` nach blockiertem Papierkorb. Die lokale Erinnerung allein reicht in beiden Zweigen nicht. Der Voll-Sync meldet selbst für den zurückgehaltenen Pfad Erfolg, die Warnung erscheint nur beim ersten Zurückhalten im Log.

**Vergleich:** `e3127c7d` war beim normalen Ausschlussablauf besser, weil X schon nach Aufhebung im Papierkorb lag (fileTracker.ts:294–297). Sein Live-Push selbst war ebenso ungeschützt (syncEngine.ts:2235–2241). Nach blockiertem Papierkorb und abgelaufenem Vermerk war das Ergebnis gleich, X wurde hochgeladen.

Vorschlag: Unveränderte zurückgestellte Inhalte vor jedem Upload anhand des lokalen Vermerks prüfen. Beim Wegfall des Serververmerks den Zustand sichtbar klären, bis eine aktive Serverfassung oder eine Entscheidung vorliegt.

### F27 — waitingFor verwechselt einen ausgebliebenen Versuch mit erfolgreichem Ersatz
Schwere: hoch
Stelle: syncEngine.ts:844–857,1091–1097,1111–1116,1304–1328,1498–1506 · fileTracker.ts:32–36,253–255 · noSilentLoss.integration.test.ts:290–304
Status: [OFFEN]

B verschiebt a nach b, Upload abgelehnt, a bleibt korrekt auf dem Server. Nach Neustart b vorübergehend unlesbar gemacht. b fehlt in `notUploaded`, weil kein Versuch stattfand. Das neu berechnete `waitingFor` ist leer. B löscht a, meldet Erfolg und A räumt seine Kopie weg. Kein aktiver Serverpfad bleibt. In einer zweiten Reproduktion b zwischen zwei Läufen bearbeitet und nach c verschoben. Trotz erneut abgelehntem Upload von c verschwanden a auf Server und A, weil nun weder Pfad noch Hash passen. Der Test im Repo schiebt genau dazwischen einen zusätzlichen Abgleich ein.

Auch ohne vorigen Uploadfehler reproduziert. B verschiebt a nach D/z.md, das zuvor ausgeschlossen und auf dem Server als gelöscht vermerkt war. B hält D/z.md zurück, löscht aber a auf dem Server. Beide Geräte melden Erfolg, nur B hat noch eine aktive Kopie.

**Vergleich:** `e3127c7d` war schlechter. Es löschte a schon beim ersten Uploadfehler und verschob im dritten Fall auch das lokale Ziel in den Papierkorb (syncEngine.ts:1015,1170,1235, fileTracker.ts:294–297). Der neue Schutz verzögert den Verlust, garantiert aber keinen Ersatz.

Vorschlag: Die alte Kopie bis zum positiven Nachweis eines aktiven Ersatzes behalten. Ungelesene, zurückgehaltene und nicht mehr zuordenbare Ziele als offen ausweisen. Bei nicht auflösbarem Umzug eine Entscheidung einholen.

### F28 — Zwei verschiedene Unicode-Schreibweisen schreiben weiterhin in dieselbe Datei
Schwere: kritisch
Stelle: spelling.ts:11,18–23 · syncEngine.ts:1164–1175,1197–1209,1300–1316,1874–1889 · fileTracker.ts:400–419 · storage.ts:185–188
Status: [OFFEN]

Auf dem getesteten macOS-Volume bezeichnen σ.md und ς.md dieselbe Datei, ebenso s.md und ſ.md. Beide Paare bleiben nach NFC und Kleinschreibung verschieden. A lud den ersten Namen mit x hoch, der zweite Servereintrag wurde mit y im Relay angelegt. Auf leerem B liefen beide Downloads durch. Nach Neustart und zwei weiteren erfolgreichen Läufen enthielten beide Servereinträge y. x war unter keinem Servernamen mehr vorhanden. Das Ergebnis hängt von der Schreibreihenfolge ab. Der Test mit a.md und A.md verhielt sich dagegen wie vorgesehen.

**Vergleich:** `e3127c7d` war beim Inhalt gleich schlecht und verlor bei σ/ς zusätzlich einen Pfad (syncEngine.ts:1074,1170,1684). Der neue Stand verhindert den Verlust von x für dieses Paar nicht.

Vorschlag: Neue Zielnamen vor dem Schreiben auf dem tatsächlichen Zielvolume exklusiv reservieren. Wenn zwei Namen denselben Eintrag belegen, keine zweite Bestätigung ins Manifest übernehmen und beide Serverfassungen schützen.

### F29 — Ein erfolgreicher Download kann den versprochenen Ersatz verfehlen
Schwere: hoch
Stelle: fileTracker.ts:435–446 · syncEngine.ts:1002–1006,1207–1216,1327–1328,1381–1407,1791–1792,1820–1833,1878–1889
Status: [OFFEN]

Beide Geräte kennen a und b mit X. A entfernt a und legt c mit X an, B entfernt b. B erhält das Manifest mit c = X. Noch vor dem Download synchronisiert A für c den neuen Inhalt Y. B bewertet X als gerettet, verifiziert den Download korrekt gegen die Antwort mit Y und löscht b auf dem Server sowie a lokal. A räumt danach b weg. Beide Läufe erfolgreich, nur c = Y blieb aktiv. Das ist keine fehlgeschlagene Übertragung und gelangt deshalb nicht in die Liste fehlender Ersatzinhalte.

**Vergleich:** `e3127c7d` war gleich schlecht. Dieselbe Folge endete ebenfalls nur mit c = Y (syncEngine.ts:1062–1081,1170,1218,1235).

Vorschlag: Vor beiden Löschphasen mit den tatsächlich geschriebenen Hashes neu rechnen. Bei abweichendem Ersatz die betroffenen Löschungen aussetzen und neu planen.

### F30 — „Genau für diese Liste“ gilt nicht für nachträglich als erklärt eingestufte Pfade
Schwere: mittel
Stelle: syncEngine.ts:903–916,969–979,1014–1024 · fileTracker.ts:570–586 · app/src/renderer/utils/translations.ts:3159–3162,6874–6877
Status: [OFFEN]

B sieht drei lokale Löschungen für drei unterschiedliche Inhalte. Zwei weitere Dateien 3.md und 4.md haben identischen Text. A löscht zusätzlich 3.md. B erzwingt den alten Plan. 3.md wandert ungezeigt mit in den Papierkorb, weil 4.md den Inhalt bewahrt. Der Pfad ist weg, die Bytes bleiben erhalten. Die Implementierung prüft nur unerklärte Ergänzungen, beide Sprachfassungen versprechen die exakte Liste.

**Vergleich:** `e3127c7d` führte dieselbe zusätzliche Löschung aus (syncEngine.ts:832,1235). Neu ist die unzutreffende Zusage der exakten Liste. Die Gegenprobe mit einem vierten eigenständigen Inhalt stoppt heute korrekt.

Vorschlag: Für die Zusage einer exakten Liste jede neue Kombination aus Richtung, Pfad und Hash erneut vorlegen. Andernfalls die Einschränkung im Hinweis benennen.

### F31 — Die Zustimmung zum Hash endet beim Manifestabruf
Schwere: hoch
Stelle: syncEngine.ts:813,903–916,969–972,1048–1049,1304–1328,1756–1763 · server.ts:221–233 · storage.ts:215–223
Status: [OFFEN]

B lässt sich drei Serverlöschungen anzeigen. Im Force-Lauf unmittelbar nach dem Abruf des unveränderten Manifests synchronisiert A eine neue Fassung von 0.md. B erhält für den gezeigten alten Hash Zustimmung, die Löschanfrage enthält aber nur die Pfadkennung. Der Server entfernt auch die nie gezeigte neue Fassung aus dem aktiven Bestand. B meldet Erfolg. Auf A hielt die Bremse beim nächsten Lauf an und die neue Datei war dort noch vorhanden. Kein endgültiger Verlust nachgewiesen.

**Vergleich:** `e3127c7d` war gleich schlecht, ebenso 1.4.43. Der Pfad allein bestimmte den Delete (e3127c7d syncEngine.ts:832,1170,1568–1573). Der neue Hashvergleich schützt Änderungen vor dem zweiten Manifestabruf, nicht danach.

Vorschlag: Den erwarteten Inhalt im Löschauftrag mitsenden und serverseitig atomar prüfen. Bei Abweichung den geänderten Plan erneut zeigen.

**Gesamturteil — Ist dieser Stand für Nutzer sicherer als 1.4.43? Nein, für ein allgemeines Update in dieser Form.** Der direkte Vergleich zeigt echte Verbesserungen bei a/A, der vierten unerklärten Löschung und fehlgeschlagenen Umzügen. Ausschlaggebend ist F24. Ein normaler Versionswechsel kann ohne neue Bearbeitung eine zuvor wiederherstellbare Fassung endgültig ersetzen. Hinzu kommt die gegenüber beiden Vergleichsständen neu mögliche Löschung trotz geändertem Ausschluss (F25).

**Vor dem Release blockieren aus meiner Sicht F24–F27.** Erforderlich sind die sichere Übernahme alter Manifeste, der Abbruch überholter Löschentscheidungen bei Ausschlusswechsel, ein gemeinsamer Schutz für zurückgestellte Inhalte in Live-Push und Voll-Sync sowie der positive Ersatznachweis bei offenen Umzügen. F28, F29 und F31 sind ernste, bereits im Vergleichsstand vorhandene Restrisiken. F30 betrifft zusätzlich das neue Versprechen der exakten Liste. Diese vier Punkte würde ich getrennt nachziehen und die Zusage bis dahin einschränken.

### Runde 4

**Ja, der Arbeitsstand ersetzt in reproduzierbaren Fällen eine unter v1.4.43 noch wiederherstellbare Serverfassung.** Geprüft wurde `606f9b08` plus Arbeitsbaum gegen den Tag `v1.4.43`. Je Ablauf zwei echte Engines in getrennten temporären Verzeichnissen unter `/private/tmp/review.6oZhZO`, jeweils alt/alt, neu/neu und beide Mischrichtungen. Für die Updatefälle schrieb zuerst 1.4.43 das Manifest von B. Neustart über neue Instanz und `join` von der Platte (syncEngine.ts:452–457). Nur Electron und Nachrichtentransport waren nachgebildet. Die unveränderte Serverlogik lief mit isolierten SQLite-Testdatenbanken. Nach jedem Verlustkandidaten wurde `restoreFile` ausgeführt und der tatsächlich abrufbare Inhalt entschlüsselt (storage.ts:146–156,180–188,195–213,215–229,252–269).

In F32–F35 entschied die Version von **B**, dem zuletzt abgleichenden Gerät. Mit B auf 1.4.43 gelang die Wiederherstellung, mit B auf dem Arbeitsstand war der Ersatz aktiv und `restoreFile` lieferte false, jeweils auch bei umgekehrter Version von A. Der Upload löscht die bisherige gelöschte Zeile vor dem Einfügen (storage.ts:180–188). Gemessen ist der Verlust der Wiederherstellbarkeit auf dem Server, unabhängig von etwaigen lokalen Sicherungen.

Die ursprünglichen F24-, F25- und F26-Abläufe einschließlich Update ohne alten Pfadvermerk, Ausschlusswechsel, blockiertem Papierkorb und Fristablauf sowie zwei Konflikten am selben Tag in beiden Richtungen und einfachem Schreibweisenwechsel zeigten keinen Rückschritt (syncEngine.ts:807–825,1134–1164,1929–1943,2008–2033, spelling.ts:11–41).

### F32 — Ein lokaler Löschvermerk gibt auch eine spätere Serverfassung zum Ersetzen frei
Schwere: kritisch
Stelle: fileTracker.ts:292–317 · syncEngine.ts:1313–1319,1366–1371,1410–1437 · v1.4.43 fileTracker.ts:289–297 · storage.ts:180–188
Status: [OFFEN]

Beide kennen a.md = X. B löscht a und gleicht ab. A schreibt Y, überträgt Y per Live-Push, löscht a und gleicht ab. B startet neu und legt offline die alte Kopie X zurück. **1.4.43** verschob X in den Papierkorb, der Restore ergab Y. **Neu** lud B X hoch und ersetzte Y. Dasselbe Ergebnis, wenn B die erste Löschung nur empfangen hatte. Auch beim Rückweg a.md → A.md → a.md nach zwischenzeitlichem Upload und Löschen von Y blieb Y nur unter 1.4.43 wiederherstellbar.

Der Test mit einem in der Testdatei auf 91 Tage gealterten lokalen Vermerk ergab ebenfalls X statt Y. Die Bereinigung erfolgt erst nach dem Diff. Schon ohne Altersunterschied reicht ein Eintrag zum Pfad, ohne Bindung an die konkrete Löschung.

Vorschlag: Vor dem Upload nachweisen, dass genau die bekannte gelöschte Fassung ersetzt wird, oder die bisherige Serverfassung getrennt erhalten. Bei unklarer Zuordnung die Rückkehr separat sichern.

### F33 — Ein verbrauchter Vermerk aus 1.4.43 oder einem Live-Push überlebt den Ausschluss
Schwere: kritisch
Stelle: v1.4.43 syncEngine.ts:767–773,1227–1235,2172–2179 · syncEngine.ts:452–457,814–825,1410–1419,2397–2404,2454–2460 · fileTracker.ts:304–317 · v1.4.43 fileTracker.ts:294–297
Status: [OFFEN]

B unter 1.4.43 löscht a.md, synchronisiert, legt L dort an, überträgt L per Live-Push und führt einen Vollabgleich aus. B schließt md aus und synchronisiert erneut. A überträgt Y an diesem Pfad und löscht Y. Beim Neustart ohne Ausschluss enthielt das echte Altmanifest noch den Vermerk, aber keinen Dateieintrag. **Weiter mit 1.4.43** kam L in den Papierkorb und Y ließ sich wiederherstellen. **Nach Update** ersetzte das unveränderte L die gelöschte Fassung Y.

Auch mit durchgehend neuen Engines reproduziert, wenn der Ausschluss direkt nach dem Live-Push vor dem nächsten Vollabgleich greift. Der Push bestätigt L, entfernt den Vermerk aber nicht. Die Filterung entfernt dann den bestätigten Eintrag vor der Bereinigung. Als Gegenprobe verbrauchte ein neuer Vollabgleich mit sichtbarem L den Vermerk tatsächlich und Y blieb erhalten.

Vorschlag: Alte Vermerke ohne eindeutigen Versionsbezug beim Update nicht als Uploadfreigabe übernehmen. Verbrauchte Vermerke bereits mit der Uploadquittung entfernen und gemeinsam mit dem bestätigten Stand speichern.

### F34 — Eine Offline-Bearbeitung ersetzt die unbekannte gelöschte Fassung auch ohne lokalen Vermerk
Schwere: kritisch
Stelle: fileTracker.ts:292–304 · syncEngine.ts:1075–1081,1929–1943,2008–2033 · v1.4.43 fileTracker.ts:289–294 · v1.4.43 syncEngine.ts:1199–1203
Status: [OFFEN]

Beide kennen X. A synchronisiert Y und löscht die Datei samt anschließendem Abgleich. B bearbeitet offline X zu Z. **1.4.43** bewahrte Z in `.sync-trash` und der Server stellte Y wieder her. **Neu** blieb Z aktiv, aber Y war nicht mehr wiederherstellbar. Der Zweig für geänderten Inhalt lädt vor der Prüfung des Serververmerks hoch. Die Sicherung durch `saveConflictCopy` wird bei diesem einseitigen Diff nicht aufgerufen.

Vorschlag: Z behalten, aber bei unbekannter gelöschter Gegenfassung unter einem freien Namen sichern, bis Y separat erhalten oder der Konflikt entschieden ist.

### F35 — Die Rettung der letzten Kopie überschreibt eine andere gelöschte Fassung
Schwere: kritisch
Stelle: fileTracker.ts:294–303,396–416 · syncEngine.ts:845–849,1075–1081 · v1.4.43 fileTracker.ts:289–294,314–318 · storage.ts:180–188
Status: [OFFEN]

Beide kennen a.md und b.md mit demselben Text X. A ändert nur a zu Y, synchronisiert und löscht a mit erneutem Abgleich. B löscht offline b und synchronisiert. **1.4.43** verschob a mit X in den Papierkorb und stellte auf dem Server für a den Text Y wieder her. **Neu** erkannte `rescueLastCopies` X in beiden Löschlisten und lud X nach a hoch. Der Restore von Y scheiterte. B hatte weder a bearbeitet noch einen früheren lokalen Vermerk für a. Eine Korrektur allein am Vermerkvergleich greift daher nicht.

Vorschlag: X am noch vorhandenen Serverpfad b erhalten oder separat sichern. Einen als gelöscht geführten Zielpfad erst nach Sicherung seiner bisherigen Fassung belegen.

**Kann dieser Stand 1.4.43 ablösen? Nein.** Alle vier Wege ersetzen nachweislich eine Fassung, die im identischen Ablauf mit 1.4.43 wiederherstellbar blieb.

### Runde 5

Geprüft mit je zwei echten Engines aus dem Arbeitsbaum und dem Tag v1.4.43. Temporäre Vaults unter `/private/tmp/review.6oZhZO`, isolierte SQLite-Datenbanken, echter Nachrichtenhandler aus server.ts:37–271 samt rateLimit.ts und storage.ts. Electron und WebSocket-Transport nachgebildet, Benachrichtigungen im Paralleltest an die echte Engine weitergereicht. Neustart durch Trennen und neues `join` mit dem Manifest von der Platte. Kein Produktivzugriff. Geprüft wurden entschlüsselte aktive und per `restoreFile` abrufbare Serverinhalte, beide Dateibestände, Konfliktkopien und Papierkörbe.

**F32–F35 im normalen Ablauf bestanden.** Bei eigenem Vermerk, Update mit verbrauchtem 1.4.43-Vermerk, Offline-Bearbeitung und Rettung der letzten Kopie fand sich Y jeweils in `.sync-trash/a.md` von B, während 1.4.43 Y auf dem Server wiederherstellen konnte. Auch der Live-Push mit bekanntem Vermerk und der Vollabgleich mit bereits belegtem Papierkorbnamen sicherten Y (syncEngine.ts:1076–1085,1732–1756,2534–2537, app/src/main/fileTrash.ts:40–62,87–98).

### F36 — Nach abgebrochener Sicherung überschreibt der Folgelauf die einzige Serverkopie
Schwere: kritisch
Stelle: syncEngine.ts:792–799,1078–1092,1457–1470,1633–1635,1739–1756,2294–2297 · fileTracker.ts:358–379 · storage.ts:185–188,252–269 · noSilentLoss.integration.test.ts:397–411
Status: [OFFEN]

Beide kennen X. A löscht X ohne vorherige Änderung, B bearbeitet offline zu Z. B stellt X wieder her. Vor dem Download die Engine getrennt und neu gestartet. X ist jetzt aktiv und entspricht exakt dem letzten bestätigten Hash von B. Der nächste Lauf sieht daher nur eine lokale Änderung. Er lädt Z ohne weitere Sicherung hoch. Danach weder X auf dem Server noch im Papierkorb oder als Konfliktkopie. Mit 1.4.43 blieb X wiederherstellbar und Z im Papierkorb (v1.4.43 fileTracker.ts:289–297, syncEngine.ts:1199–1203). Gleiches Ergebnis mit neuem B und altem A.

Auch reproduziert mit blockiertem Papierkorb, einer fehlerhaften Downloadantwort ohne Pfadangabe und einem im Transport unlesbar gemachten Download. Der erste Lauf meldet den Fehler korrekt, der zweite verliert X. Der bestehende Abbruchtest verwendet stattdessen eine gegenüber X geänderte Serverfassung Y und erreicht deshalb die Konfliktsicherung.

Ohne injizierten Übertragungsfehler mit 1.672 verschiedenen Notizen wiederholt. Nach initialem Abgleich löschte A alle 1.672, B änderte sie offline. Das echte Anfragelimit unterbrach die Sicherung. Nach Neustart und simuliertem Ablauf des Minutenfensters meldete der Folgelauf Erfolg. Für n1109.md fehlte die ursprüngliche Fassung, bei 1.4.43 waren alle 1.672 abrufbar. Die Grenze liegt bei 5.000 Anfragen pro IP und Minute (rateLimit.ts:9–11,22–35, server.ts:67–70).

Vorschlag: Gelöschte Inhalte ohne Aktivierung lesen. Falls der Restore vorerst nötig bleibt, vor dem Request eine ausstehende Sicherung dauerhaft eintragen und bis zur verifizierten Ablage jeden Upload dieses Pfads sperren, auch nach Neustart und im Live-Push.

### F37 — Die Restore-Benachrichtigung lässt das Altgerät vor der Sicherung Y ersetzen
Schwere: kritisch
Stelle: syncEngine.ts:1739–1753,1763–1794 · server.ts:43–50,258–263 · v1.4.43 syncEngine.ts:678–684,701–710,1836–1844 · storage.ts:185–188
Status: [OFFEN]

A auf 1.4.43 und B kennen X. A synchronisiert Y, löscht es und hat danach am selben Pfad eine noch nicht übertragene Fassung W mit neuerer mtime. B hat offline Z geschrieben. Im Test wurde die Downloadanfrage von B nach dem Restore um 2,6 Sekunden verzögert. Der Server meldete bereits `file-changed`. Nach zwei Sekunden startete A selbst den Abgleich, sah Y als aktiv und lud das neuere W hoch. B erhielt daraufhin W, sicherte W im Papierkorb und lud Z hoch. Beide Geräte hatten am Ende Z, Y war nirgends abrufbar. Die Ereignisfolge wurde über den normalen Benachrichtigungshandler ausgelöst, ohne manuellen Sync von A.

Mit zwei Altgeräten blieb Y wiederherstellbar, A behielt W und B bewahrte Z im Papierkorb. Mit zwei neuen Geräten rettete in dieser konkreten Folge die Konfliktkopie auf A noch Y (syncEngine.ts:2107–2114). Der Rückschritt betrifft den Mischbetrieb mit dem neuen Gerät als sicherndem Client.

Vorschlag: Die Sicherung darf den gelöschten Stand vor dem Lesen nicht als aktive Datei veröffentlichen. Den gelöschten Blob versionsgebunden direkt abrufen oder serverseitig getrennt aufbewahren. Eine längere Verzögerung der Benachrichtigung schließt parallele manuelle Abgleiche nicht aus.

### F38 — Gleichheit beim Lesen garantiert keine Gleichheit beim späteren Upload
Schwere: kritisch
Stelle: syncEngine.ts:35,1076–1085,1679–1698,1734–1753 · app/src/main/fileTrash.ts:87–98 · storage.ts:185–188
Status: [OFFEN]

Zwei Dateien im selben Paket. A hat a.md von X auf Y geändert, synchronisiert und beide Dateien gelöscht. B hat a.md unabhängig ebenfalls auf Y geändert und b.md bearbeitet. Die Sicherung liest für a auf beiden Seiten Y und überspringt deshalb die Kopie. Die zweite Restore-Anfrage wurde um 550 ms verzögert. Auf beiden Ständen schrieb der Test 180 ms nach Sync-Start Z nach a.md. Die neue Engine liest a beim Upload erneut und ersetzt Y durch Z. Auch nach einem weiteren Abgleich blieben nur Z und die Sicherung von b. Der Restore von a scheiterte.

Mit 1.4.43 blieb Y auf dem Server wiederherstellbar, im Papierkorb lagen Y und Z unter getrennten Namen. Auch mit altem A und neuem B ging Y verloren. Für die spätere Bearbeitung wurde direkt auf die Testdatei geschrieben, ohne Editor-Backup.

Vorschlag: Auch bei momentaner Gleichheit die geholte Serverfassung vor der Freigabe des Uploads im Papierkorb sichern. Die vorhandene Inhaltsprüfung in `saveIntoVaultTrash` vermeidet bereits ein erneutes Schreiben bei identischer vorhandener Kopie.

**Kann dieser Stand 1.4.43 ablösen? Nein.** F36 und F38 verlieren wiederherstellbare Fassungen bereits mit zwei neuen Geräten. F37 kommt beim schrittweisen Update hinzu.

### Runde 6

**F32–F38:** Ja, in den ursprünglichen Abläufen blieb die gelöschte Fassung auf dem neuen Server abrufbar. Geprüft mit je zwei echten Engines (neu/neu, beide Mischrichtungen, 1.4.43/1.4.43) sowie bisherigem Server mit zweimal 1.4.43 als Vergleich. Der Test verband den echten Nachrichtenhandler und SQLite-Speicher über einen simulierten WebSocket mit temporären Vaults. Geprüft wurden Auflisten, Wiederherstellen und Entschlüsseln, auch mit 1.4.43 als anfragendem Gerät neben aktivem Z (mindgraph-sync-server/src/server.ts:237–264, mindgraph-sync-server/src/storage.ts:198–221,264–330, v1.4.43 app/src/main/sync/syncEngine.ts:2306–2361).

- F32–F35 umfassten eigenen Löschvermerk, altes Manifest nach Ausschluss, Offline-Änderung und Rettung der letzten Kopie. Bei F33 war Y die zweite archivierte Fassung.
- Die Zwischenwiederherstellung aus F36–F38 entfällt. Geprüft wurden Abbruch vor dem Upload mit Neustart, 1.672 Dateien mit Einzelprüfung, Benachrichtigung des zweiten Geräts und der Wechsel Y auf Z im Zweierpaket (app/src/main/sync/syncEngine.ts:1689–1700, mindgraph-sync-server/src/server.ts:169–182,258–261).

**Einspielen:** Die additive Schemaänderung lief auf einer synthetischen SQLite-Datei des alten Schemas mit 3.703.664.640 Bytes, aktiven und gelöschten Einträgen durch. Nach Rückwechsel, weiteren Schreibvorgängen und erneutem Upgrade war die archivierte Fassung lesbar. SQLite meldete bei `quick_check` ein `ok`. Die Summe aktiver Bytes stimmte mit `total_size` überein. Erzwungene Fehler beim Aktualisieren von `vault_meta` rollten Upload und Versionswiederherstellung einschließlich Archivänderung zurück. Alle fünf vorhandenen Tests bestanden (mindgraph-sync-server/src/storage.ts:9–54,198–211,294–326, mindgraph-sync-server/test/deletedVersions.test.ts:27–76). Der Versuch prüft weder freien Platz noch Laufzeit auf dem Produktivsystem.

### F39 — Ein späterer Einzelupload kann die einzige wiederhergestellte Fassung vernichten
Schwere: kritisch
Stelle: mindgraph-sync-server/src/storage.ts:301–325,180–211 · mindgraph-sync-server/src/server.ts:258–261 · app/src/main/index.ts:10491–10499 · app/src/main/sync/syncEngine.ts:2382–2404,1689–1700
Status: [OFFEN]

A und B haben X in `a.md`. A synchronisiert Y und danach die Löschung. B synchronisiert seine Offline-Änderung Z. A hat lokal bereits W unter `a.restored-<UTC-Datum>.md` angelegt (im Test Änderungszeit +60 Sekunden), noch ohne Upload. B stellt Y wieder her. Der Server prüft nur serverseitig belegte Namen, schreibt Y genau unter diesem Namen und entfernt den Archiveintrag. Y ließ sich dort entschlüsseln. B startet vor dem Download neu. Die App bestätigt den Restore, ohne den anschließenden Sync abzuwarten.

Erst jetzt lädt A per `pushFile` W hoch. Der Server ersetzt das aktive Y ohne Archivierung. Nach den beiden aufeinanderfolgenden Abgleichen lagen bei neu/neu auf beiden Geräten und auf dem Server nur Z und W, keine Papierkorb- oder Konfliktkopie, leere Löschliste, erneuter Restore erfolglos. Auch mit A auf 1.4.43 und neuem B fehlte Y. **Bisheriger Server mit zweimal 1.4.43 behielt Y** am ursprünglichen Pfad als erneut wiederherstellbare Fassung. Der zweite Restore lieferte tatsächlich Y. Kein überlappender Sync.

Vorschlag: Beim Restore aus dem Archiv die Quelle bis zur ursprünglichen Ablaufzeit behalten. Solange die identische Fassung am Wiederherstellungsziel liegt, kann die Liste sie ausblenden. Bei Ersetzung muss sie wieder erscheinen. Genau die Reihenfolge Restore, Neustart, Einzelupload als Regressionstest aufnehmen.

### F40 — Nach einem Rollback kann ein gelöschter Vault seine archivierten Fassungen zurückbekommen
Schwere: hoch
Stelle: mindgraph-sync-server/src/storage.ts:264–275,294–300,372–379,419–423 · v1.4.43 mindgraph-sync-server/src/storage.ts:232–240,338–342 · mindgraph-sync-server/src/server.ts:341–346
Status: [OFFEN]

Nach Rückwechsel löschte der alte Server die beiden Dateien des Test-Vaults und seine Metadaten. Die neue Tabelle blieb unangetastet. Nach erneutem Upgrade und Registrierung derselben Vault-ID waren 15 archivierte Fassungen wieder sichtbar. Eine andere Vault-ID sah keine davon. Auch im neuen Code sind die drei Löschungen getrennte Commits. Ein erzwungener Fehler beim zweiten DELETE hinterließ null Dateien, eine Archivfassung und sieben gezählte aktive Bytes.

Vorschlag: Alle drei Löschungen in eine Transaktion nehmen. Für den Rückwechsel eine Version mit Archivbereinigung bereithalten oder Vault-Löschung während des Rückwechsels sperren und die Bereinigung vor dem erneuten Upgrade sicherstellen.

### F41 — Wiederholtes Löschen und Hochladen desselben Inhalts belegt ungezählten Archivplatz
Schwere: hoch
Stelle: mindgraph-sync-server/src/storage.ts:180–221,244–257,264–274,372–379,426–431
Status: [OFFEN]

16 Lösch- und Uploadzyklen desselben 1-MiB-Inhalts am selben Pfad ergaben 16 MiB Archivdaten zusätzlich zur aktiven Datei. Die Größenanzeige blieb bei 1 MiB. Die Löschliste blendete alle Kopien aus, bis sich der aktive Inhalt änderte. Der alte Server behielt bei diesem Ablauf nur eine Datei. Das 5-GiB-Limit für aktive Daten begrenzt diese Zusatzlast während der 90 Tage nicht. Damit lässt sich der Platzbedarf nach dem Einspielen aus der bisherigen Datenbankgröße allein nicht abschätzen.

Vorschlag: Archivbytes separat erfassen und überwachen, identische Fassungen platzsparend halten und vor Erschöpfung des Speichers den Upload mit verständlichem Fehler ablehnen, solange die alte Fassung noch sicher vorliegt.

### F42 — Ungültige Restore-Kennungen werden umgedeutet oder werfen eine Ausnahme
Schwere: hoch
Stelle: mindgraph-sync-server/src/storage.ts:294–300,329–330 · mindgraph-sync-server/src/server.ts:248–264,362–364 · mindgraph-sync-server/test/deletedVersions.test.ts:59–68
Status: [OFFEN]

Im isolierten Speichertest wurde `version:1e0` als `version:1` akzeptiert. Eine fremde Vault-ID blieb korrekt ausgeschlossen. Ein numerischer Pfad ergab früher false und warf jetzt bei `startsWith` einen TypeError. Der Handler prüft nur auf einen vorhandenen Wert und fängt diesen Fehler am Nachrichtenaufruf nicht ab. Einen Prozessabsturz habe ich nicht getestet.

Vorschlag: Vor dem Präfixtest den Stringtyp prüfen, ausschließlich kanonische positive dezimale IDs im sicheren Zahlenbereich zulassen und ungültige Eingaben kontrolliert ablehnen. Tests für ungültige Typen und Schreibweisen ergänzen.

### F43 — Der zusätzliche Namensbestandteil kann die Wiederherstellung lokal unmöglich machen
Schwere: mittel
Stelle: mindgraph-sync-server/src/storage.ts:307–324 · mindgraph-sync-server/src/server.ts:258–261 · app/src/main/sync/syncEngine.ts:1835 · v1.4.43 app/src/main/sync/syncEngine.ts:1651 · mindgraph-sync-server/test/deletedVersions.test.ts:27–38
Status: [OFFEN]

Mit 240 ASCII-Buchstaben und `.md` war der ursprüngliche Name auf beiden Geräten gültig. Neben aktivem Z erzeugte der Server einen 263 Byte langen Namen und bestätigte Erfolg. Beide neuen Engines scheiterten beim Schreiben mit `ENAMETOOLONG`, ebenso der alte Empfänger im Mischbetrieb. Y war weiterhin auf dem Server entschlüsselbar, fehlte aber in der Löschliste und auf beiden Geräten. Beim alten Gesamtstand blieb Y unter dem gültigen Originalnamen wiederherstellbar.

Vorschlag: Den Basisnamen unter Berücksichtigung von UTF-8-Bytes, Endung und laufender Nummer kürzen und den Archivzugriff wie in F39 erhalten.

**Darf der Server eingespielt werden? Nein.** Vorher F39–F42 absichern. F43 kann bei gesichertem Archivzugriff nachfolgen.

**Kann die App danach 1.4.43 ablösen? Nein.** Mit diesem Server verliert der neue Gesamtstand in F39 eine bisher wiederherstellbare Fassung. Vor der Freigabe den Ablauf nach der Korrektur mit zwei neuen und gemischten Geräten wiederholen.

### Runde 7

Alle zehn Servertests bestanden (mindgraph-sync-server/test/deletedVersions.test.ts:27–124). Die folgenden Nachprüfungen liefen außerhalb des Repos mit isoliertem SQLite, bei F39 und dem ursprünglichen F43 mit zwei echten Engines, dem aktuellen Nachrichtenhandler und simuliertem WebSocket. Die Pfade unten beziehen sich auf `mindgraph-sync-server/`.

- **F39 behoben.** Nach Restore, Neustart vor Download und Einzelupload von W ließ sich Y bei neu/neu und altem A mit neuem B erneut neben W und Z entschlüsseln, bei neuem A mit altem B blieb Y am Originalpfad wiederherstellbar, und ein separater Serverneustart vor und nach dem Ersetzen bestätigte das Aus- und Einblenden über `restored_path` (src/storage.ts:309–319,349–379, test/deletedVersions.test.ts:79–87).
- **F40 teilweise behoben.** Beim erzwungenen Fehler blieben beide Dateien, beide Archivzeilen und der Zähler erhalten und verwaiste Fassungen verschwanden nach Löschung mit dem alten Server, aber die Zeitprüfung ist unsicher (src/storage.ts:86–91,477–483, F44).
- **F41 im ursprünglichen Ablauf behoben.** 16 identische Lösch- und Uploadzyklen mit je 1 MiB ergaben genau eine Archivkopie, exakt 5 GiB waren zulässig und das nächste Byte wurde ohne Überschreiben abgelehnt, wobei die Grenztests die Größenfelder in SQLite setzten (src/storage.ts:232–265, test/deletedVersions.test.ts:105–113).
- **F42 behoben.** Zahl, Objekt, Exponentialschreibweise und führende Null ergaben kontrollierte Fehler, der fremde Vault erhielt keinen Zugriff und der Handler beantwortete auch eine Ausnahme bei vollem Archiv (src/storage.ts:351–354,382–388, src/server.ts:248–270, test/deletedVersions.test.ts:60–65).
- **F43 für den gemeldeten Namen behoben.** 240 ASCII-Zeichen vor `.md` funktionierten nun auch mit altem Empfänger und der UTF-8-Test bestand, lange Endungen bleiben offen (src/storage.ts:335–342, test/deletedVersions.test.ts:115–124, F48).

**Einspielen und Rückwechsel.** Die synthetische Datenbank des bisherigen Servers mit 3.703.664.640 Bytes, aktiven und gelöschten Dateien blieb beim Schemawechsel gleich groß. Erzwungene Fehler bei der Zähleränderung rollten Upload und Restore zurück. Der alte Code sah nach Rückwechsel Z, schrieb eine weitere Datei und ließ das Archiv unangetastet. Nach erneutem Upgrade gelang der Restore, aktive Bytes und Zähler stimmten mit 3.700.000.013 überein, SQLite meldete bei `quick_check` ein `ok` (src/storage.ts:9–99,208–222,349–379). Der Sonderfall einer Vault-Neuanlage beim Rückwechsel folgt in F44.

### F44 — Die Startbereinigung verwechselt Uhrzeit und Identität eines Vaults
Schwere: hoch
Stelle: src/storage.ts:59–64,86–91,101–109,293–296 · test/deletedVersions.test.ts:89–103 · v1.4.43 src/storage.ts:73–82,338–342
Status: [OFFEN]

Die Bereinigung löscht jede Fassung, deren Löschzeit vor der Anlagezeit liegt. Für einen simulierten Rücksprung der Serveruhr habe ich in der Testdatenbank die Anlagezeit des unverändert lebenden Vaults auf zwei Sekunden nach der Löschzeit gesetzt. Vor dem Neustart war Y gelistet, danach blieb Z aktiv, die Liste war leer und der Restore von Y scheiterte. Es gab keine Vault-Löschung und keinen Fristablauf.

Die Gegenprobe lief ohne Eingriff in Zeitwerte. Y archivieren, auf den alten Code wechseln, Vault löschen und dieselbe ID noch in der Sekunde der Archivierung neu registrieren, wieder den neuen Code starten. Beide Zeitwerte waren identisch. Im neuen Vault war Y gelistet und mit dem bisherigen Testschlüssel entschlüsselbar. Der vorhandene Test verschiebt die Löschzeit ausdrücklich um zehn Sekunden.

Vorschlag: Die Archivbereinigung an die tatsächliche Löschung der Metadaten koppeln, etwa mit einem in der Datenbank verbleibenden SQLite-Trigger, der auch beim DELETE des alten Servers läuft. Keine lebenden Vaults anhand von Zeitvergleichen bereinigen. Beide Grenzfälle testen.

### F45 — Das Zusammenlegen kann eine intakte Archivkopie durch eine beschädigte ersetzen
Schwere: hoch
Stelle: src/storage.ts:135–143,232–250,309–319,370–375 · test/deletedVersions.test.ts:105–113
Status: [OFFEN]

Y intakt archiviert, Y am selben Pfad erneut mit frischer Verschlüsselung hochgeladen und zur Fehlersimulation nur den Authentifizierungstag der aktiven SQLite-Zeile beschädigt. Vor dem nächsten Download löschte das Gerät die Datei und lud W hoch. Ohne vorherige Unlesbarkeitsmeldung ersetzte der neuere Blob den intakten im Archiv. Der Server bestätigte den Restore, die Entschlüsselung scheiterte. Mit vorheriger Meldung blieb Y lesbar. Ein fehlender Fehlerbericht belegt also keine erfolgreiche Entschlüsselung. Der Test setzt eine beschädigte Kopie voraus.

Vorschlag: Die vorhandene Archivkopie bei gleichem Hash nicht allein aufgrund einer fehlenden Fehlermeldung überschreiben. Bei unklarer Lesbarkeit beide Kopien bis zur bestätigten Wiederherstellung behalten. Gemeldete unlesbare Ziele dürfen eine intakte Archivfassung nicht aus der Liste ausblenden.

### F46 — Dieselbe Restore-Bestätigung kann wiederholt aktive Kopien über das Limit hinaus erzeugen
Schwere: hoch
Stelle: src/storage.ts:198–206,315–319,349–379 · src/server.ts:258–267 · test/deletedVersions.test.ts:79–87
Status: [OFFEN]

Mit simuliertem aktivem Zähler von 5 GiB und archiviertem Y von einem Byte bestätigte der Handler die Wiederherstellung. Nach Neustart war die Liste leer. Zwei weitere nacheinander eingereichte Anfragen mit derselben gültigen Kennung erzeugten trotzdem die Kopien mit den Zusätzen `-2` und `-3`. Der Zähler stand auf 5.368.709.123 Bytes. Eine einzige aufbewahrte Fassung lässt sich damit wiederholt in aktive Daten verwandeln. Die Archivgrenze greift hier nicht.

Vorschlag: Innerhalb der Transaktion zuerst prüfen, ob der Inhalt bereits am Original- oder Wiederherstellungsort abrufbar ist. Eine Wiederholung dann ohne weitere Kopie beantworten. Vor einer tatsächlichen Kopie die aktive Grenze prüfen und bei Platzmangel die Archivfassung abrufbar lassen.

### F47 — Ein volles Archiv blockiert das Wiederherstellen trotz freiem Platz für aktive Dateien
Schwere: mittel
Stelle: src/storage.ts:252–258,356–369 · src/server.ts:258–264 · test/deletedVersions.test.ts:105–113
Status: [OFFEN]

Bei exakt 5 GiB simuliertem Archivbestand, null aktiven Bytes und einer weiteren gelöschten Datei am Originalpfad schlug der Restore einer älteren Fassung mit `Storage limit for deleted versions exceeded (5 GB)` fehl. Die Transaktion erhielt alle drei gelöschten Fassungen. Die Blockade entsteht, weil der Server zuerst die jüngste Löschung ins volle Archiv verschieben will. Ein freier Nebenname wäre verfügbar.

Vorschlag: In diesem Fall den gelöschten Eintrag unberührt lassen und die ältere Fassung unter einem freien Nebennamen wiederherstellen, sofern die aktive Grenze es erlaubt.

### F48 — Bei langer Endung überschreitet der Wiederherstellungsname weiterhin 255 Bytes
Schwere: niedrig
Stelle: src/storage.ts:335–342,363–375 · test/deletedVersions.test.ts:115–124
Status: [OFFEN]

Ein gültiger Name aus `a.` und 240 ASCII-Zeichen ergab nach Restore neben der aktiven Datei 262 statt höchstens 255 Bytes. Der Server meldete Erfolg und blendete die Archivfassung aus. Die Schleife kürzt nur den Stamm und lässt mindestens ein Zeichen stehen. Die Serverkopie blieb vorhanden.

Vorschlag: Wenn die Endung das verbleibende Bytebudget überschreitet, einen kurzen Ersatznamen verwenden und die gesamte Pfadkomponente einschließlich Nummer prüfen.

**Darf der Server eingespielt werden? Nein.** F44 und F45 gefährden wiederherstellbare Inhalte, F46 lässt die aktive Größenbegrenzung wirkungslos werden. Diese drei Punkte vor dem Einspielen korrigieren.

**Kann die App danach 1.4.43 ablösen? Nein.** F39 ist behoben, aber der geprüfte Server schützt die dafür benötigte Archivfassung noch nicht zuverlässig. Die eng begrenzte Nachprüfung ergab keinen eigenständigen neuen App-Befund.

### Runde 8

Die Pfade beziehen sich auf `mindgraph-sync-server/`. Vergleichsstand war der bisherige Server mit zwei Engines aus v1.4.43.

- **F44 behoben.** Bei simulierter Anlagezeit zwei Sekunden nach der Löschung blieb Y über den Neustart abrufbar, während die tatsächliche Vault-Löschung durch den alten Server auch bei sofortiger Neuregistrierung derselben ID nur das zugehörige Archiv entfernte (src/storage.ts:86–92, v1.4.43 src/storage.ts:338–342, test/deletedVersions.test.ts:89–103,126–130).
- **F45 im geprüften Ablauf behoben.** Mit beschädigtem Authentifizierungstag wahlweise der älteren oder jüngeren Kopie ließ sich nach Unlesbarkeitsmeldung und Neustart die andere als Y entschlüsseln, und im ursprünglichen Ablauf blieb das ältere Y auch ohne Meldung erhalten (src/storage.ts:234–261,311–315,354–359, test/deletedVersions.test.ts:132–155).
- **F46 behoben.** Bei simulierten 5 GiB aktiver Daten wurde die zusätzliche Archivkopie abgelehnt, mit einem Byte Restplatz erzeugten drei bestätigte Anfragen derselben Ein-Byte-Fassung über Neustarts hinweg genau eine Kopie und der Zähler blieb bei 5.368.709.120 Bytes (src/storage.ts:354–364,385–393, test/deletedVersions.test.ts:157–166).
- **F47 behoben.** Bei simulierten 5 GiB Archivdaten und freiem aktivem Speicher ließ sich die ältere Fassung unter einem Nebennamen entschlüsseln, die jüngere Löschung blieb am Originalpfad abrufbar (src/storage.ts:366–389, test/deletedVersions.test.ts:168–176).
- **F48 behoben.** Aus `a.` und 240 ASCII-Zeichen entstand ein 255 Byte langer Wiederherstellungsname, auch die Tests mit langem Stamm und Mehrbytezeichen bestanden (src/storage.ts:331–340, test/deletedVersions.test.ts:115–124).

### F49 — Kein schwerer Rückschritt gegenüber v1.4.43 in den geprüften Abläufen
Schwere: niedrig
Stelle: src/storage.ts:9–99,209–222,304–315,347–395 · test/deletedVersions.test.ts:79–103,115–176 · v1.4.43 src/storage.ts:338–342
Status: [OFFEN]

**Blockiert das Einspielen:** Kein reproduzierter Befund. Alle 15 Servertests bestanden. F39 lief mit zwei echten Engines, dem Nachrichtenhandler über simulierten WebSocket, temporären Vaults und isoliertem SQLite. Nach Restore, Neustart vor Download und späterem Einzelupload von W ließ sich Y bei neu/neu und altem A mit neuem B erneut neben W und Z entschlüsseln. Bei neuem A mit altem B, zwei alten Geräten am neuen Server und im Vergleichslauf am bisherigen Server war Y am ursprünglichen Pfad erneut abrufbar.

Die synthetische Datenbank des bisherigen Servers hatte vor und nach dem Einspielen 3.703.664.640 Bytes. Erzwungene Fehler beim Zählerupdate rollten Upload und Restore zurück. Der alte Code konnte nach dem Rückwechsel Z lesen und eine weitere Datei schreiben. Nach erneutem Upgrade gelang der Restore, aktive Bytes und Zähler stimmten mit 3.700.000.013 überein und SQLite meldete bei `quick_check` ein `ok`. Beim zweiten Rückwechsel löschte der alte Server 41 Dateien. Nach Neuregistrierung und Upgrade waren Manifest und Löschliste leer, die alte Versionskennung war ungültig. Eine separate Gegenprobe mit zwei Vaults erhielt das Archiv des anderen Vaults.

Vorschlag: Den Rückwechsel mit echtem altem `deleteVault` und zweitem Vault als dauerhaften Integrationstest übernehmen. Das kann nachfolgen.

### F50 — Bei nur einem freien Byte belegt die Offline-Änderung den letzten Platz vor dem Restore
Schwere: niedrig
Stelle: src/storage.ts:199–215,354–364,369–393 · v1.4.43 src/storage.ts:252–271 · test/deletedVersions.test.ts:157–176
Status: [OFFEN]

**Kann nachfolgen.** Zwei echte Engines hatten X. A synchronisierte Y und danach die Löschung. Vor Bs Abgleich mit der Offline-Änderung Z setzte der Test auf beiden Ständen den aktiven SQLite-Zähler auf 5 GiB minus ein Byte. Y und Z waren je ein Byte groß. Beim bisherigen Server mit zweimal 1.4.43 blieb der Platz frei und Bs Restore lieferte sofort Y. Mit zwei neuen Engines wurde Z aktiv, der Zähler erreichte die Grenze und Bs Restore lieferte false. Y blieb gelistet. Nach Freigabe des Bytes durch serverseitiges Löschen von Z stellte dieselbe Kennung Y wieder her und Z blieb als Löschung abrufbar. Der Nachteil ist der zusätzliche Schritt bei vollem Vault. Ein Inhaltsverlust trat nicht ein.

Vorschlag: Bei Platzmangel den fehlenden Speicher für die Wiederherstellung konkret nennen und das erneute Anfordern nach Freigabe von Platz testen. Die Grenze beibehalten.

**Darf der Server eingespielt werden? Ja.**

**Kann die App danach 1.4.43 ablösen? Ja.**

### Runde 9

### F51 — Ein späterer Einzelupload vernichtet die neue Notiz am fremden Löschort
Schwere: kritisch
Stelle: app/src/main/sync/fileTracker.ts:292–317,361–379 · app/src/main/sync/syncEngine.ts:1094–1102,1838–1846,2385–2407 · mindgraph-sync-server/src/storage.ts:209–215 · v1.4.43 app/src/main/sync/fileTracker.ts:289–297
Status: [OFFEN]

**Blockiert die App.** B gleicht den leeren Vault einmal ab. Nur A hatte jemals `a.md`. A synchronisiert dort Y, löscht die Datei, synchronisiert wieder und geht offline. B schreibt eine neue Notiz N an diesen Pfad. Sein Vollabgleich endet erfolgreich. N ist jetzt lokal und auf dem Server lesbar. Erst danach startet A mit seinem gespeicherten Manifest neu, legt Y wieder an und sendet es vor dem nächsten Vollabgleich per `pushFile`. Kein Abgleich überlappt den anderen.

Der neue Zweig lädt N trotz Serververmerk hoch. Dabei wandert Y ins Archiv. As späterer Einzelupload ersetzt das aktive N ohne Archivierung. B betrachtet sein N als bestätigt und lädt Y ohne Konfliktkopie darüber. Nach sechs weiteren Runden A → B stand auf beiden Geräten und auf dem Server nur Y. Beide Papierkörbe und die sichtbare Löschliste waren leer. Auch die direkte SQLite-Prüfung ergab in `deleted_versions` ausschließlich den Hash von Y.

Reproduziert mit neu/neu und A auf 1.4.43, B neu. Beim bisherigen Server mit zweimal 1.4.43 lag N weiterhin in Bs `.sync-trash/a.md`, Y war ebenfalls erhalten. Auch mit neuem Server und altem B blieb N erhalten. Mit einem anderen Inhalt W anstelle von Y beim Einzelupload ging N gleichfalls verloren.

Vorschlag: Beim ersten Upload gegen einen Serververmerk den tatsächlich übertragenen Inhalt N zusätzlich wiederherstellbar sichern, bevor er als bestätigt gilt. Das schützt auch gegen einen späteren Einzelupload eines Altgeräts. Den Test mit offline geschaltetem A, Neustart und anschließendem Einzelupload aufnehmen und die Wiederherstellbarkeit von N prüfen.

### F52 — Der Server weist gültige Änderungszeiten vor 1970 ab
Schwere: mittel
Stelle: mindgraph-sync-server/src/server.ts:53–68,81–86,203–206 · app/src/main/sync/syncEngine.ts:1681–1703 · v1.4.43 app/src/main/sync/syncEngine.ts:1494–1516 · v0.10.0-beta app/src/main/sync/syncEngine.ts:680–700
Status: [OFFEN]

**Blockiert das Einspielen in dieser Form.** Die gemeinsame Prüfung von `size` und `modifiedAt` verlangt für beide eine nichtnegative Zahl. Die Engines senden die Änderungszeit direkt aus dem Dateisystem. Im Test hatte eine lesbare `a.md` den Zeitstempel 31.12.1969 UTC, also −86.400.000 ms. Der bisherige Server nahm den Upload mit 1.4.43 und mit v0.10.0-beta an. Das zweite Gerät lud jeweils den Inhalt D. Der neue Server antwortete mit `Invalid field: modifiedAt`. D blieb nur lokal. Der Fehler trat mit neu/neu, in beiden Mischrichtungen, mit zweimal 1.4.43 und mit der älteren Beta auf. Normale Zeitstempel funktionierten. Schon ein reines Serverupdate verhindert hier die Sicherung einer bisher unterstützten Datei.

Vorschlag: Nur für `size` die Untergrenze null verlangen. Für `modifiedAt` endliche Zahlen beider Vorzeichen zulassen. Einen Upload mit negativer Dateizeit und anschließendem Download durch ein zweites Gerät als Kompatibilitätstest ergänzen.

**Weitere Nachprüfung und Pingpong.** Zwei echte Engines liefen mit temporären Vaults, echten Nachrichtenhandlern und isoliertem SQLite über einen simulierten WebSocket. Die Vollabgleiche wurden gezielt abwechselnd ausgelöst. Vergleich waren der bisherige Server mit zweimal 1.4.43 sowie der neue Server mit neu/neu, beiden Mischrichtungen und alt/alt. Nach den Änderungen und nach Wiederherstellungen liefen jeweils sechs Runden A → B. In den letzten zwei Runden traten in keinem dieser Abläufe weitere Uploads, Downloads oder Löschungen auf. Eine Endlosschleife ließ sich nicht reproduzieren.

- Bei neu/neu blieben die neue Notiz am fremden Löschort, die verschobene und bearbeitete Notiz sowie Änderungen nach dem Scan und nach der Uploadbestätigung erhalten, solange kein weiterer Einzelupload wie in F51 dazwischenkam. Geprüft wurden auch die Rückkehr nach eigener und empfangener Löschung sowie Setzen und Aufheben des Ausschlusses. Ein altes A konnte die Rückkehr erneut löschen, dabei blieb die Kopie in Bs Papierkorb (app/src/main/sync/fileTracker.ts:292–317,330–345, app/src/main/sync/syncEngine.ts:788–825,1359–1378).
- Beim ersten Abgleich kam der Altbestand in den Papierkorb. Mit blockiertem `.sync-trash` blieb die Abgleichzeit beim neuen B auch nach Neustart und erneutem Fehler null. Nach Freigabe und weiterem Neustart wurde die Datei in den Papierkorb verschoben. Eine während des ersten Laufs bearbeitete Datei blieb bei neu/neu mit der Änderung erhalten (app/src/main/sync/syncEngine.ts:452–469,1359–1382,1453–1460).
- F24 lief mit einem Manifest aus 1.4.43 und Ausschluss sowohl ab dem ersten Lauf als auch nach vorherigem Abgleich von X. Bei F24, F32–F35 und F39 war Y nach Auswahl der betreffenden Fassung wiederherstellbar und entschlüsselbar, einschließlich des erneuten Restores nach Kollision mit W in F39 (app/src/main/sync/fileTracker.ts:292–317,396–416, mindgraph-sync-server/src/storage.ts:209–215,304–315,347–395).
- Der Handler akzeptierte 4.096 UTF-8-Bytes und wies 4.098 zurück. Bei drei übertragenen Bytes und gemeldeten 900 ohne Hash wurden drei gespeichert und gezählt, mit Hash wurde die Abweichung abgelehnt. Ungültige Feldtypen ergaben kontrollierte Fehler. Ein erzwungener SQLite-Fehler bei der Registrierung erreichte den äußeren Fang, danach gelang die Registrierung über denselben simulierten Socket (mindgraph-sync-server/src/server.ts:53–86,176–206,396–403).

**Kann nachfolgen:** Die manuell geprüften Mischbetriebsszenarien als automatisierte Dauertests übernehmen. Für F51 und F52 sollten die jeweiligen Regressionstests mit der Korrektur kommen.

**Darf der Server eingespielt werden? Nein.** Zuerst F52 beheben.

**Kann die App danach 1.4.43 ablösen? Nein.** F51 verliert eine neue Notiz auch bei vollständig getrennten Abgleichen.

## Claude-Antwort

Runde 1, uncommitted auf `606f9b08`. F01–F05 und F07–F09 selbst mit der echten Engine und dem Test-Relay nachgestellt, alle bestätigt; F06 und F10 am Code. Der Nutzer hat F01, F02, F03, F05, F07, F08, F09, F10 freigegeben. Tests: `app/src/main/sync/noSilentLoss.integration.test.ts`.

- **F01 [ADRESSIERT]** `rescueLastCopies` (fileTracker.ts) vor der Bremse, unabhängig von Force; offene Löschungen tragen `pendingDelete`, ein zurückgekehrter Pfad erbt den alten Stand nicht. Keine Operations-IDs.
- **F02 [ADRESSIERT]** Ausgeschlossene Pfade behalten ihren Stand (`excludedFiles`). Nicht lesbare Dateien/Ordner nehmen an keiner Entscheidung teil. Nicht abgedeckt: kopierter Vault, dessen Manifest den Pfad nicht kennt; getrennte Aufbewahrung gelöschter Versionen auf dem Server.
- **F03 [ADRESSIERT]** Fehler wird gemeldet, die Löschung bleibt fällig (`keepDue`).
- **F04 [DISKUSSION]** Braucht Revisionen auf dem Server; vom Nutzer zurückgestellt.
- **F05 [ADRESSIERT]** Abweichung vom `syncedHash` → Upload bzw. Download statt Löschung; vor dem Papierkorb wird der Inhalt erneut gelesen. Nicht abgedeckt: Live-Push ohne Revisionsbindung, Manifeste ohne `syncedHash`.
- **F06 [DISKUSSION]** Hinweis in den Release-Notizen: erst alle Geräte aktualisieren.
- **F07 [ADRESSIERT]** `notUploadedHashes` stellt die Server-Löschung zurück, auch bei Force und bei zu großen Dateien.
- **F08 [ADRESSIERT]** `spelling.ts`: gleiche Datei → umbenennen statt herunterladen und löschen; belegter Name → kein Download, Meldung.
- **F09 [ADRESSIERT]** Systemdateien gehen in `.sync-trash`; `realpath`-Prüfung vor dem Entfernen.
- **F10 [ADRESSIERT]** Beide Richtungen werden vor der Meldung bewertet, Force gilt nur für den gezeigten Plan, vollständige Liste im Protokoll, Texte vorsichtiger.

### Runde 2

F11, F12, F14, F15, F16, F19 und F20 nachgestellt, auf dem Arbeitsstand und auf `e3127c7d`. F12, F14 und F16 waren Folgen meines Umbaus, F11, F15, F19 und F20 bestanden vorher. Bei F12 griff im Ablauf „Ausschluss mitten im Lauf“ in meinem Aufbau die Löschbremse, die zweite Variante trug. Leitregel für die Korrektur: unklare Lage → nichts löschen, nichts überschreiben. Nutzerentscheidung zum Umfang: F11, F12, F13, F15, F16, F17, F19, F20, F22 jetzt.

- **F11 [ADRESSIERT]** Je gefaltetem Namen höchstens ein Download auf Dateisystemen ohne Groß/Klein; der zweite wird gemeldet.
- **F12 [ADRESSIERT]** Ausschlüsse je Lauf eingefroren; fehlt eine Datei beim Aufheben, wird ihr alter Stand verworfen und sie kommt per Download zurück.
- **F13 [ADRESSIERT]** `unobserved` merkt sich Unsichtbares, `heldBack` lässt unklare Altdateien liegen, bis sich der Inhalt ändert.
- **F14 [DISKUSSION]** Bewusst später: Pfad kehrt zurück, kein Verlust.
- **F15 [ADRESSIERT]** Download- und Konfliktziele sowie ungelesene Einträge zählen nicht als überlebende Kopie, auch nicht in der Bremse.
- **F16 [ADRESSIERT]** Bestätigter Hash bleibt Maßstab, solange der Pfad auf dem Server liegt.
- **F17 [ADRESSIERT]** `pendingTrash` statt erfundenem Sync-Stand.
- **F18 [DISKUSSION]** Bewusst später mit Server-Versionen; die aktuelle Bearbeitung hat Vorrang.
- **F19 [ADRESSIERT]** `waitingFor` verfolgt den neuen Ort über Bearbeiten und erneutes Verschieben. Kein eigener Quotenhinweis.
- **F20 [ADRESSIERT]** Zustimmung gilt für Richtung, Pfad und Hash; eine ungezeigte unerklärte Löschung hält an.
- **F21, F23 [DISKUSSION]** Bewusst später.
- **F22 [ADRESSIERT]** Vollständiger Plan als `failures` (`would-delete-*`) unter der Meldung in den Einstellungen.

### Runde 3: Rückbau statt weiterer Umbau

Deinem Gesamturteil folge ich. Alle Merkzettel aus Runde 2 sind entfernt (`excludedFiles`, `pendingDelete`, `heldBack`, `pendingTrash`, `waitingFor`, `unobserved`). Regel jetzt: Upload trotz Server-Vermerk nur, wenn dieses Gerät die Löschung selbst vermerkt hat (`previousLocal.tombstones`); sonst Papierkorb wie in 1.4.43.

- **F24, F25, F26 [ADRESSIERT]** durch den Rückbau; ausgeschlossene Pfade fallen vor dem Diff auf beiden Seiten heraus.
- **F27 [DISKUSSION]** Schutz gilt nur im Lauf des Fehlschlags (wie F19). 1.4.43 löscht schon dort.
- **F28 [DISKUSSION]** Später. **F31 [DISKUSSION]** Braucht den Server.
- **F29 [ADRESSIERT]** Kam beim Download ein anderer Inhalt an als geplant, bleiben beide Löschungen des alten Inhalts aus.
- **F30 [ADRESSIERT]** Hinweistext eingeschränkt.
- **Neu, selbst gefunden:** Bearbeiten beide Geräte dieselbe Notiz und die hiesige ist neuer, ging die andere Fassung ohne Kopie verloren; eine zweite Konfliktkopie am selben Tag ersetzte die erste. Beides auch in 1.4.43, jetzt behoben (`saveConflictCopy`).

**Direkter Vergleich**, gleiche Zufallsabläufe mit zwei Engines (Schreiben, Verschieben, Löschen, Neustart, Ausschluss, Uploadfehler, verlorene Quittung, Erzwingen), v1.4.43 gegen Arbeitsstand: 1289 Abläufe, verlorene Texte 743 → 26, davon 22 im Papierkorb. Kein Ablauf, in dem nur der neue Stand einen Text verliert.

### Runde 4

- **F32, F33, F34, F35 [ADRESSIERT]** an der gemeinsamen Stelle: `secureDeletedVersions` (syncEngine.ts) holt vor jedem Upload-Paket, im Voll-Sync und im Live-Push, die gelöschte Serverfassung per `restore-file` + `download` und legt sie in `.sync-trash` (`saveIntoVaultTrash`). Gelingt das nicht, geht die Datei nicht hoch und erscheint als Fehlschlag. Bricht es nach dem Wiederherstellen ab, ist die Fassung aktiv und der nächste Lauf löst einen normalen Konflikt mit Kopie. Kein neuer Eintrag im Manifest.
- Grenze: der Live-Push kennt nur die Vermerke des letzten Manifestabrufs, wie bisher.
- Tests je Befund plus zwei Abbruchfälle; ohne den Schritt schlagen alle sechs fehl. Zufallsvergleich mit 613 neuen Abläufen: verlorene Texte 375 → 18 (17 im Papierkorb), keiner nur im neuen Stand.

### Runde 5: Lösung im Server

- **F32–F38 [ADRESSIERT]** `storeFile` verschiebt eine gelöschte Fassung nach `deleted_versions`, statt sie zu löschen (eine Transaktion, gleiche 90 Tage). `getDeletedFiles` listet sie als `version:<id>`, `restoreFile` stellt sie her, ohne eine aktive Datei zu ersetzen (`Name.restored-JJJJ-MM-TT.md`). Ältere Apps brauchen keine Änderung. `secureDeletedVersions` ist aus der App entfernt.
- Nachgestellt gegen den echten Serverprozess mit SQLite-Testdatenbank, neu/neu, gemischt in beiden Richtungen und alt/alt: bisheriger Server verliert Y, neuer behält Y in allen Abläufen F32–F38. Servertests: `mindgraph-sync-server/test`.
- Offen, auch in 1.4.43 bei jeder Notiz: Gleichen zwei Geräte exakt gleichzeitig verschiedene Fassungen ab, gewinnt der letzte Upload. Braucht Dateiversionen (F04).
- Reihenfolge: erst Server, dann App-Release.

### Runde 6

- **F39 [ADRESSIERT]** Die aufgehobene Fassung bleibt nach dem Wiederherstellen bis zum Fristende. `restored_path` blendet sie aus, solange derselbe Inhalt dort liegt; wird er ersetzt, erscheint sie wieder.
- **F40 [ADRESSIERT]** `deleteVault` ist eine Transaktion. Beim Start werden Fassungen ohne Vault oder aus der Zeit vor dessen Neuanlage entfernt.
- **F41 [ADRESSIERT]** Gleicher Inhalt am selben Pfad wird einmal aufgehoben. Eigene Grenze von 5 GB je Vault; darüber wird der Upload abgelehnt, die alte Fassung bleibt.
- **F42 [ADRESSIERT]** Nur Text und schlichte positive Zahlen als Kennung; der `restore-file`-Handler fängt Fehler ab.
- **F43 [ADRESSIERT]** Name wird auf 255 Bytes gekürzt.

Belege: 10 Servertests; F32–F39 gegen den echten Serverprozess in allen vier Gerätepaarungen, offen nur die zurückgestellten exakt gleichzeitigen Abgleiche.

### Runde 7

- **F44 [ADRESSIERT]** Kein Aufräumen nach Uhrzeit mehr. Trigger `vault_deleted_versions` in der Datenbank räumt beim Löschen der Vault-Metadaten auf, auch unter dem alten Server.
- **F45 [ADRESSIERT]** Gleicher Inhalt je Pfad höchstens zweimal: älteste und jüngste Kopie. Als unlesbar gemeldete Dateien blenden keine Fassung aus.
- **F46 [ADRESSIERT]** Liegt der Inhalt schon am Original- oder Wiederherstellungsort, wird nur bestätigt. Vor jeder echten Kopie gilt die Vault-Grenze.
- **F47 [ADRESSIERT]** Bei voller Ablage kommt die Fassung unter einem Nebennamen zurück.
- **F48 [ADRESSIERT]** Überlange Endungen zählen zum Namen und werden mitgekürzt.

### Runde 8: Änderungen nach dem zweiten Prüfer (agy)

- **F49 [DISKUSSION]** Test mit altem `deleteVault` folgt später. **F50 [DISKUSSION]** später.
- App, `diffManifests`: Server-Vermerk räumt lokal nur noch beim ERSTEN Abgleich weg. Danach geht eine nie abgeglichene Datei hoch. Grund: eine neue Notiz auf B an einem Ort, den nur A je hatte, landete still im Papierkorb. Der Einwand aus F24 entfällt, weil der Server die gelöschte Fassung aufhebt; Gelöschtes kann dafür sichtbar zurückkehren.
- App: Bleibt beim ersten Abgleich etwas wegen gesperrtem Papierkorb liegen, gilt er nicht als abgeschlossen.
- Server: Typprüfung aller Felder, Pfade höchstens 4096 Bytes, gemessene statt gemeldete Größe, äußerer Fang. Ungültige Nachrichten beendeten vorher den Prozess.

### Runde 9

**F51, F52 [ADRESSIERT]**

- Server, `storeFile` mit `replacesUnseen`: Überschreibt eine Verbindung eine aktive Fassung, die sie nie gesehen hat (weder Manifest noch Download noch eigener Upload seit deren Änderung), wandert diese nach `deleted_versions`. Kenntnis je Verbindung nur im Speicher (`hasSeenCurrent` in server.ts). Nicht für `.mindgraph/`; höchstens die halbe Ablage, darüber gilt wie bisher „letzter Upload gewinnt“. Damit bestehen auch die bisher zurückgestellten exakt gleichzeitigen Abgleiche.
- `modifiedAt` darf negativ sein.
- App: `firstSyncUnfinished` berücksichtigt auch `deferredLocalDeletes`.
- Bekannte Grenze: Löst eine App 1.4.43 selbst einen Konflikt (Download, dann Upload der eigenen Fassung), geht die andere verloren wie bisher bei jeder Notiz. Behoben in der neuen App (`saveConflictCopy`). Deshalb Hinweis im Release: erst alle Geräte aktualisieren.

Belege: 18 Servertests; 40 Abläufe gegen den echten Serverprozess in vier Gerätepaarungen, rot nur F51 mit altem A aus dem genannten Grund.

## Status

Vom Nutzer am 22.12.2026 abgenommen. Letzte Änderung (F51, F52) von agy geprüft, von Codex nicht: der Lauf kam nicht zustande. Offen als Aufräumpunkte: F49, F50, agy F08.
