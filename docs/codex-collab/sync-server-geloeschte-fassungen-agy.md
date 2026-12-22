# Server hebt gelöschte Fassungen auf (unabhängige Prüfung durch agy)

## Aufgabe

Der Sync-Server hebt gelöschte Dateien 90 Tage auf. Bisher vernichtete ein neuer Upload auf denselben Pfad diese Fassung endgültig. Die uncommittete Änderung verschiebt sie stattdessen in die Tabelle `deleted_versions`, aus der sie wiederhergestellt werden kann.

Prüffragen:
1. Geht irgendwo eine Fassung oder eine aktive Datei verloren, die der bisherige Server (`git show HEAD:mindgraph-sync-server/src/storage.ts`) behält?
2. Ist das Einspielen auf eine bestehende Datenbank (3,7 GB) sicher, auch der Rückwechsel auf den alten Servercode?
3. Sind Vaults sauber getrennt, und kann eine Nachricht den Server zum Absturz bringen?
4. Behandelt die App Dateien richtig, die auf dem Server als gelöscht geführt werden, hier aber (wieder) liegen?

Bekannt und zurückgestellt: Gleichen zwei Geräte exakt gleichzeitig ab, gewinnt der letzte Upload. Was heute gleich oder schlimmer ist, ist kein Befund.

## Kontext/Anker

- `mindgraph-sync-server/src/storage.ts`: `initDatabase` (Tabelle, Trigger), `storeFile`, `archiveDeletedVersion`, `getDeletedFiles`, `restoredName`, `restoreVersion`, `restoreFile`, `purgeDeletedFiles`, `deleteVault`
- `mindgraph-sync-server/src/server.ts`: Zweig `restore-file`
- `mindgraph-sync-server/test/deletedVersions.test.ts` (Aufruf: `npm test` in `mindgraph-sync-server`)
- App: `app/src/main/sync/fileTracker.ts` (`diffManifests`, `rescueLastCopies`), `app/src/main/sync/syncEngine.ts` (`performSync`-Ablauf, `resolveConflict`, `saveConflictCopy`), `app/src/main/sync/noSilentLoss.integration.test.ts`

## Codex-Findings

### F01 — Quadratische Laufzeit in `restoredName` blockiert den Server per Einzelanfrage (DoS)
Schwere: hoch
Stelle: `mindgraph-sync-server/src/storage.ts:332-340`, `mindgraph-sync-server/src/storage.ts:379-383`, `mindgraph-sync-server/src/server.ts:169-179`
Status: [OFFEN]
`restoredName` kürzt überlange Dateinamen in einer Schleife, die bei jedem Schritt das gesamte Zeichen-Array neu zusammenfügt:
`while (chars.length > 1 && Buffer.byteLength(chars.join('') + suffix) > 255) chars.pop()` (`storage.ts:338`).
Das ist O(L²) in Rechenzeit und Speicherallokation. Da `upload` (`server.ts:178`) beliebig lange `originalPath`-Werte (bis zum 100-MiB-WebSocket-Limit) ohne Längenprüfung akzeptiert, kann ein angemeldeter Client den einsträngigen Node-Prozess innerhalb einer aktiven SQLite-Schreibtransaktion (`restoreVersion`, `storage.ts:348`) minutenlang einfrieren oder per V8-OOM zum Absturz bringen — alle Vaults und `/health` stehen dann still.
Ablauf (ausgeführt gegen `mindgraph-sync-server/src/storage.ts` über `/private/tmp/agy-server-verify.ts` und `/private/tmp/agy-dos-test.ts`):
1. Client lädt 1-Byte-Datei mit `originalPath = 'a'.repeat(L) + '.md'` hoch, löscht sie (`deleteFile`) und lädt denselben Pfad erneut hoch (alte Fassung wandert nach `deleted_versions`).
2. Client ruft `restore-file` mit `version:<id>` auf.
3. Gemessene Blockierzeit der Ereignisschleife: `L = 10.000` → 295 ms, `L = 20.000` → 1.167–2.325 ms, `L = 35.000` → 10.646 ms, `L = 50.000` → 14.557 ms. Bei `L = 200.000–500.000` (< 0,5 MB) friert der Server vollständig ein bzw. bricht mit OOM ab.
Vorschlag: `name` vor dem Kürzen linear (ein Durchlauf mit UTF-8-Bytebudget, höchstens 255 Zeichen) beschneiden statt in einer `while`-Schleife `chars.join('')` aufzurufen, und `msg.originalPath` beim `upload` hart begrenzen (z. B. ≤ 4096 Bytes).

### F02 — 5-GB-Grenze für `deleted_versions` lässt sich über ungeprüftes `file_size` umgehen
Schwere: mittel
Stelle: `mindgraph-sync-server/src/storage.ts:244-250`, `mindgraph-sync-server/src/storage.ts:361-364`, `mindgraph-sync-server/src/storage.ts:390-392`, `mindgraph-sync-server/src/server.ts:157-179`
Status: [OFFEN]
`archiveDeletedVersion` prüft die 5-GB-Obergrenze `MAX_DELETED_VERSION_BYTES` über `SUM(file_size)` (`storage.ts:245`), und `restoreVersion` prüft bzw. bucht `vault_meta.total_size` ebenfalls über `version.file_size` (`storage.ts:362, 392`). In `server.ts:157` greift die Größenprüfung `data.length !== msg.size` jedoch nur, wenn `msg.size && msg.hash` beide wahr sind. Sendet ein Client `upload` mit leerem `hash: ""` und kleinem oder negativem `size` (z. B. `size: 1` oder `size: -1000000000`), wird der ungeprüfte Client-Wert als `file_size` gespeichert, während `encrypted_data` bis zu 100 MB groß sein kann. (In `HEAD` existierte `msg.size` ohne Prüfung bereits, aber `storeFile` maß das 5-GB-Limit an `encryptedData.length`, und `deleted_versions` samt eigener 5-GB-Grenze ist neu.)
Ablauf (ausgeführt gegen `mindgraph-sync-server/src/storage.ts` über `/private/tmp/agy-server-verify.ts`, `server.ts:157-179` gelesen):
1. Client ruft `storeFile` wie über `upload` mit `hash = ""`, `size = -1_000_000_000` und 1 MB `encryptedData` auf, löscht die Datei (`deleteFile`) und lädt erneut hoch.
2. Ergebnis in der Datenbank: `deleted_versions` enthält `actual_bytes = 1.048.576` bei `file_size = -1.000.000.000`; `SUM(file_size)` bleibt negativ, die 5-GB-Grenze für `deleted_versions` greift nie (Platten-DoS / `SQLITE_FULL` möglich). Zudem sprang `vault_meta.total_size` nach `deleteFile` durch `total_size - (-1.000.000.000)` auf `1.001.048.577`.
Vorschlag: In `archiveDeletedVersion` und `restoreVersion` `LENGTH(encrypted_data)` statt `file_size` verwenden und in `server.ts:157` unabhängig von `msg.hash` immer `encryptedData.length` als `fileSize` speichern (bzw. `msg.size !== data.length` ablehnen).

### F03 — Neue Datei auf Zweitgerät am früher auf Gerät A gelöschten Pfad wird still in `.sync-trash` verschoben (Regression zu HEAD)
Schwere: hoch
Stelle: `app/src/main/sync/fileTracker.ts:304-311`, `app/src/main/sync/fileTracker.ts:396-417`, `app/src/main/sync/syncEngine.ts:1318`, `app/src/main/sync/syncEngine.ts:1366-1372`
Status: [OFFEN]
Die neue Bedingung `serverTombstones?.[filePath] && previousLocal?.tombstones?.[filePath] === undefined` (`fileTracker.ts:304`) verlangt für das Hochladen an einem serverseitig als gelöscht geführten Pfad, dass **dieses** Gerät zuvor einen eigenen lokalen Löschvermerk gesetzt hat. `syncEngine.ts` setzt `tombstones[filePath]` aber nur, wenn dieses Gerät selbst eine Datei entfernt hat (`1318`, `1371`) — nicht, wenn es den Server-Tombstone bereits in einem früheren Abgleich ohne lokale Datei gesehen hat.
Ablauf A (ausgeführt gegen `app/src/main/sync/fileTracker.ts` über `/private/tmp/agy-app-verify.ts`):
1. Gerät A und Gerät B sind synchronisiert (`lastSyncTime > 0`).
2. Gerät A legt `Notiz.md` an, synct, löscht `Notiz.md` und synct. Der Server führt `Notiz.md` 90 Tage in `deletedFiles`.
3. Gerät B war dazwischen offline oder hat erst nach dem Löschen gesynct: `Notiz.md` lag nie auf Gerät B, daher ist `previousLocal.tombstones['Notiz.md'] === undefined`.
4. Tage später (innerhalb von 90 Tagen) legt der Nutzer auf Gerät B eine brandneue `Notiz.md` an (z. B. offline, im Finder, bei geschlossener App oder per Massenänderung) und startet `sync()`.
5. `diffManifests` liefert `toUpload: []`, `toDeleteLocal: ['Notiz.md']`. Unterhalb der Löschbremse (< 3 Dateien) verschiebt `syncEngine.ts:1366` die brandneue Datei ohne jede Warnung in `.sync-trash/`. (In `HEAD` verhinderte `!hasSyncedBefore` diesen Verlust; `v1.4.43` hatte ihn ebenfalls.)
Ablauf B — Verschieben + Bearbeiten (ausgeführt über `/private/tmp/agy-app-verify.ts`):
1. Wie oben, aber der Nutzer verschiebt auf Gerät B `Alt.md` → `Notiz.md` und ändert vor dem Sync ein einziges Zeichen.
2. `diffManifests` liefert `toDeleteRemote: ['Alt.md']` und `toDeleteLocal: ['Notiz.md']`. `rescueLastCopies` (`fileTracker.ts:407`) rettet nichts (`rescued: []`), weil der Hash von `Notiz.md` nicht mehr mit dem von `Alt.md` übereinstimmt.
3. Folge: `Alt.md` wird auf dem Server gelöscht **und** das bearbeitete `Notiz.md` wandert lokal in `.sync-trash/` — der Inhalt verschwindet auf allen Geräten aus dem Vault.
Vorschlag: Beim Abschluss eines Syncs für alle syncbaren (nicht ausgeschlossenen, nicht unlesbaren) Pfade aus `lastServerTombstones`, die lokal nicht auf der Platte liegen, vermerken, dass dieses Gerät den Server-Löschvermerk bereits gesehen hat (z. B. in `tombstones` oder einem eigenen Feld `seenServerTombstones` mit `deletedAt`). Dann bleiben ausgeschlossene Ordner (F24) und frisch verbundene Geräte geschützt, während später neu angelegte Dateien auf Gerät B korrekt hochgeladen werden.

### F04 — Während des Syncs bearbeitete Datei aus dem Tombstone-Zweig wird im nächsten Lauf trotzdem gelöscht
Schwere: mittel
Stelle: `app/src/main/sync/syncEngine.ts:1360-1365`, `app/src/main/sync/fileTracker.ts:304-311`
Status: [OFFEN]
In `syncEngine.ts:1360-1365` prüft der neue Schutz vor dem lokalen Verschieben in `.sync-trash/`, ob sich die Datei seit dem Scan geändert hat:
`if (onDisk !== eigenerHash) { ... continue }` mit dem Kommentar *„Seit dem Scan bearbeitet? Dann bleibt sie, der nächste Lauf lädt sie hoch.“*
Das stimmt jedoch nicht für Dateien, die über `fileTracker.ts:304` (`syncedAt === null` + `serverTombstones[p]` + kein lokaler Tombstone) in `toDeleteLocal` gelangt sind.
Ablauf (Diff-Verhalten ausgeführt gegen `fileTracker.ts` über `/private/tmp/agy-app-verify.ts`, `syncEngine.ts:1360-1365` gelesen):
1. Sync 1: `Notiz.md` (`syncedAt: null`) steht wegen eines Server-Tombstones in `toDeleteLocal`. Während des Laufs bearbeitet der Nutzer `Notiz.md`.
2. `syncEngine.ts:1362` erkennt `onDisk !== eigenerHash`, loggt `Kept — edited during this sync` und lässt die Datei stehen. Im gespeicherten Manifest bleiben `syncedAt: null` und `tombstones['Notiz.md'] === undefined`.
3. Sync 2: `buildManifest` liest den neuen Inhalt (`syncedAt: null`), `serverTombstones['Notiz.md']` existiert weiter, `previousLocal.tombstones['Notiz.md']` ist weiter `undefined` → `diffManifests` setzt `Notiz.md` wieder in `toDeleteLocal`, und Sync 2 verschiebt die frisch bearbeitete Datei still in `.sync-trash/`.
Vorschlag: Wenn `syncEngine.ts:1362` eine Datei wegen einer Bearbeitung während des Laufs behält, `currentManifest.tombstones[filePath] = Date.now()` setzen (sofern `syncedAt === null`), damit der nächste Lauf sie tatsächlich hochlädt.

### F05 — `pushOnce` räumt lokalen Tombstone nicht ab (F24-Umgehung) und `syncEngine.ts:1375` setzt keinen Tombstone
Schwere: mittel
Stelle: `app/src/main/sync/syncEngine.ts:2398-2404`, `app/src/main/sync/syncEngine.ts:815-820`, `app/src/main/sync/syncEngine.ts:1411-1420`, `app/src/main/sync/syncEngine.ts:1374-1376`
Status: [OFFEN]
Seit `fileTracker.ts:304` einen vorhandenen Eintrag in `previousLocal.tombstones` als einzige Freigabe zum Überschreiben eines Server-Tombstones nutzt, darf ein verbrauchter lokaler Tombstone nicht liegen bleiben. `sync()` räumt ihn in Zeile 1415 ab und `downloadFile()` in Zeile 1210 — `pushOnce()` (`syncEngine.ts:2398-2404`) vergisst das jedoch.
Ablauf A (Diff-Schritt ausgeführt über `/private/tmp/agy-app-verify.ts`, `pushOnce`/`sync` in `syncEngine.ts` gelesen):
1. Gerät A löscht `D/a.md` und synct → `manifest.tombstones['D/a.md'] = T1`.
2. Gerät A legt `D/a.md` neu an; der Live-Push (`pushOnce`, `syncEngine.ts:2398-2404`) lädt hoch und aktualisiert `manifest.files['D/a.md']`, lässt `manifest.tombstones['D/a.md']` aber stehen.
3. Vor dem nächsten Voll-Sync schließt Gerät A Ordner `D` aus. Im nächsten `sync()` löscht Zeile 817 `this.manifest.files['D/a.md']`, während Zeile 1415 `tombstones['D/a.md']` mangels `currentManifest.files['D/a.md']` weiter mitschleppt.
4. Gerät B löscht `D/a.md` auf dem Server (`serverTombstones['D/a.md'] = T2`).
5. Gerät A hebt den Ausschluss für `D` auf → `fileTracker.ts:304` sieht den alten Tombstone aus Schritt 1 (`previousLocal.tombstones['D/a.md'] !== undefined`) und lädt die veraltete Datei wieder hoch (`toUpload: ['D/a.md']`), was F24 unterläuft.
Ablauf B (gelesen, `syncEngine.ts:1374-1376`): Ist eine Datei aus `toDeleteLocal` beim Verschieben in den Papierkorb bereits von der Platte verschwunden, löscht Zeile 1375 den Manifest-Eintrag, trägt aber im Gegensatz zu Zeile 1371 keinen `currentManifest.tombstones[filePath]` ein — eine spätere Neuanlage am selben Pfad wird im nächsten Sync gelöscht.
Vorschlag: In `pushOnce` (`syncEngine.ts:2399`) `delete this.manifest.tombstones?.[relativePath]` ergänzen und in `syncEngine.ts:1375` vor dem `continue` den lokalen Tombstone setzen.

### F06 — Kleinere Kantenfälle in `storage.ts`: leeres `original_path` bei Altdaten und 2-Kopien-Grenze bei >2,5 GB
Schwere: niedrig
Stelle: `mindgraph-sync-server/src/storage.ts:33`, `mindgraph-sync-server/src/storage.ts:242`, `mindgraph-sync-server/src/storage.ts:311`, `mindgraph-sync-server/src/storage.ts:325`, `mindgraph-sync-server/src/storage.ts:332-340`
Status: [OFFEN]
1. Altzeilen in `files` mit dem Spaltendefault `original_path = ''` (`storage.ts:33`) liefern in `getDeletedFiles` als Anzeige `version:<id>` (`storage.ts:325`, da `'' || 'version:1'`) und werden in `restoreVersion` bei belegtem Pfad über `restoredName('', 1)` als `.restored-JJJJ-MM-TT` ohne Dateiendung abgelegt (ausgeführt über `/private/tmp/agy-server-verify2.ts`). Für `.restored-2026-12-22` liefert `isSyncable` in der App `false` (ausgeführt über `/private/tmp/agy-app-verify.ts`) — die wiederhergestellte Datei verbleibt auf dem Server und zählt gegen `total_size`, wird aber nie von der App heruntergeladen.
2. Da `archiveDeletedVersion` pro `(vault_id, file_path, file_hash)` zwei Kopien aufhebt (`same.length > 1`, `storage.ts:242`), scheitert ein zweites Hin-und-Zurück-Verschieben eines >2,5-GB-Bestands innerhalb von 90 Tagen an `MAX_DELETED_VERSION_BYTES` (5 GB), obwohl der Inhalt identisch ist (ausgeführt über `/private/tmp/agy-server-verify2.ts`: 3-GB-Datei zweimal gelöscht und zurückgelegt → `Storage limit for deleted versions exceeded (5 GB)`). Kein Datenverlust, aber ein Blockierfall für große Vaults nahe der 5-GB-Grenze.
Vorschlag: Bei leerem `original_path` auf `version.file_path` zurückfallen statt `restoredName('', n)` aufzurufen; bei Überschreiten von `MAX_DELETED_VERSION_BYTES` erwägen, ob ein inhaltsgleiches Duplikat (`same.length === 1`) ersetzt werden darf, bevor der Upload abgelehnt wird.

### Beantwortung der vier Prüffragen (Kurzbilanz)

1. **Geht eine Fassung oder aktive Datei verloren, die der bisherige Server (`HEAD`) behält?**
   Nein. `storeFile` archiviert und ersetzt transaktional; `restoreVersion` überschreibt keinen bestehenden Eintrag in `files`, sondern weicht auf `restoredName` aus (und lässt bei voller Ablage eine am Ursprungsort gelöschte andere Datei unberührt). `deleteFile`, `restoreFile` (für `files`) und die 90-Tage-Frist auf `files` bleiben unverändert. Geprüft gegen `HEAD:mindgraph-sync-server/src/storage.ts` (gelesen + 15 Server-Tests und eigene Skripte unter `/private/tmp` ausgeführt).
2. **Ist das Einspielen auf eine bestehende Datenbank (3,7 GB) sicher, auch der Rückwechsel auf den alten Servercode?**
   Ja. `initDatabase` legt nur die neue Tabelle `deleted_versions`, den Index `idx_deleted_versions` und den Trigger `vault_deleted_versions` an und fasst `files` nicht neu an. `EXPLAIN QUERY PLAN` (ausgeführt) bestätigt Indexzugriffe auf `(vault_id, file_path)` für `getDeletedFiles` und `archiveDeletedVersion`. Der Rückwechsel auf `HEAD:mindgraph-sync-server/src/storage.ts` wurde direkt auf derselben SQLite-Datei ausgeführt: Start, Lesen aktiver Dateien, `restoreFile('version:1')` (`false`), Vault-Löschung über den Trigger (`deleted_versions` für gelöschten Vault leer, andere Vaults unberührt) und ein erneutes Hochrüsten funktionieren sauber. (Hinweis für den Rückwechsel-Zeitraum: solange der alte Server läuft, räumt `purgeDeletedFiles` `deleted_versions` nicht ab, und manuelles `DROP TABLE deleted_versions` ohne `DROP TRIGGER vault_deleted_versions` würde `deleteVault` brechen.)
3. **Sind Vaults sauber getrennt, und kann eine Nachricht den Server zum Absturz bringen?**
   - **Vault-Trennung:** Ja. Alle neuen SQL-Abfragen in `storage.ts` (`getDeletedFiles`, `archiveDeletedVersion`, `restoreVersion`, `deleteVault`, Trigger) filtern konsequent nach `vault_id`; `server.ts` prüft `registeredVaultId === msg.vaultId` vor jedem Zugriff.
   - **Absturz/Blockade durch Nachricht:** **Ja.** Durch den neuen Code in `restoredName` (`F01`, ausgeführt: 50 KB `originalPath` blockieren 14,6 s) lässt sich der Server mit einer einzelnen `restore-file`-Nachricht einfrieren bzw. per OOM abstürzen; über `F02` lässt sich das 5-GB-Limit von `deleted_versions` aushebeln. *(Hinweis außerhalb des Diffs, bereits in `HEAD` vorhanden und daher kein eigenes Finding: `handleMessage` in `server.ts:53-277` hat keinen äußeren `try/catch`; eine nicht authentifizierte 4-Byte-Nachricht `"null"` wirft in `server.ts:62` einen ungefangenen `TypeError` und beendet den Prozess sofort, ebenso nicht-string-Werte wie `vaultId: {}` / `123` bei `register` oder `path: {}` bei `download`/`delete`/`report-unreadable`. Der geänderte Zweig `restore-file` selbst fängt Ausnahmen ab und prüft `typeof filePath !== 'string'`.)*
4. **Behandelt die App Dateien richtig, die auf dem Server als gelöscht geführt werden, hier aber (wieder) liegen?**
   **Nein.** Siehe `F03` (brandneue Datei auf Zweitgerät oder Verschobenes+Bearbeitetes wird still nach `.sync-trash/` verschoben — Regression zu `HEAD`), `F04` (während des Syncs bearbeitete Datei wird entgegen Log/Kommentar im nächsten Lauf doch gelöscht) und `F05` (`pushOnce` hinterlässt veralteten Tombstone und unterläuft F24). Alle drei Kernpfade wurden gegen `fileTracker.ts` ausgeführt.

### Abschließendes Urteil

- **Darf der Server eingespielt werden?** **Nein.** Migration, Rückwechsel und Vault-Trennung sind zwar sauber, aber `F01` (O(L²)-DoS/Freeze in `restoredName`, neuer Code) und `F02` (Umgehung der 5-GB-Grenze in `deleted_versions` über `file_size`) sollten vor dem Einspielen auf den Produktivserver behoben werden. Beide Korrekturen sind klein und risikofrei.
- **Kann die App danach v1.4.43 ablösen?** **Nein.** Gegenüber `v1.4.43` bringt der Stand zwar erhebliche Verbesserungen (Rückkehr auf demselben Gerät, F01/F05/F08/F10/F24), aber `F03` (stilles Wegräumen brandneuer Dateien auf einem Zweitgerät bzw. Verlust bei Verschieben+Bearbeiten), `F04` (Löschen einer während des Syncs bearbeiteten Datei im Folgelauf) und `F05` (veralteter Tombstone nach `pushOnce`) betreffen unmittelbar das Kernverhalten von Prüffrage 4 und sollten vor der Ablösung von `v1.4.43` behoben werden.

### Runde 2

Nachprüfung gegen den aktuellen Stand (`mindgraph-sync-server/src/server.ts`, `mindgraph-sync-server/src/storage.ts`, `app/src/main/sync/fileTracker.ts`, `app/src/main/sync/syncEngine.ts`), erneut ausgeführt mit `npx tsc --noEmit`, `tsx --test test/deletedVersions.test.ts` (16/16), `vitest run` auf den reinen Sync-Tests (64/64) sowie `/private/tmp/r2-verify.ts`:

- **F01:** Behoben — `restoredName` (`storage.ts:338`) schneidet vorab auf 255 Zeichen und `invalidMessage` (`server.ts:66-68`) lehnt `path`/`originalPath` > 4096 Bytes ab; ausgeführt mit 500.000 ASCII-Zeichen (5 ms) sowie 1.000 Emojis mit Surrogat-Grenze bei 255 (0 ms, `isWellFormed() === true`, ≤ 255 Bytes).
- **F02:** Behoben — `server.ts:204` übergibt immer das gemessene `data.length` an `storeFile`, und `invalidMessage` (`server.ts:63-65`) lehnt negative, nicht-numerische und nicht-endliche Werte für `size`/`modifiedAt` ab (ausgeführt gegen `invalidMessage`, `server.ts:204` gelesen).
- **F03:** Behoben — `fileTracker.ts:304` nutzt `!previousLocal?.lastSyncTime`, sodass sowohl eine brandneue Datei auf Gerät B als auch Verschieben+Bearbeiten auf einen früher gelöschten Pfad sauber hochgeladen werden und zwischen zwei Geräten ohne Hin und Her konvergieren (ausgeführt über `/private/tmp/r2-verify.ts`).
- **F04:** Behoben — eine während eines abgeschlossenen Syncs bearbeitete Datei aus dem Tombstone-Zweig hat beim nächsten Lauf `lastSyncTime > 0` und wird über `fileTracker.ts:304` hochgeladen statt gelöscht (ausgeführt über `/private/tmp/r2-verify.ts`).
- **F05:** Behoben — lokale `manifest.tombstones` steuern keine Entscheidung in `fileTracker.ts` oder `syncEngine.ts` mehr (per Code-Suche geprüft), sodass liegengebliebene oder fehlende lokale Tombstones in `pushOnce` und `syncEngine.ts:1375` keinen Schaden mehr anrichten.
- **F06:** Erster Teil behoben (`storage.ts:381` fällt auf `version.file_path` zurück, ausgeführt über `/private/tmp/r2-verify.ts`); zweiter Teil (2-Kopien-Grenze bei >2,5 GB) bleibt als bewusste Abwägung ohne Datenverlust akzeptiert.
- **Absturz durch ungültige Nachrichten:** Behoben — `invalidMessage` (`server.ts:57-70`, ausgeführt mit 21 fehlerhaften Payloads inklusive `null`, Arrays, Objekten, Zahlen und überlangen Pfaden) sowie der äußere `try/catch`-Fang um `handleMessage` (`server.ts:397-402`, gelesen) verhindern Prozessabbrüche durch einzelne Nachrichten.

### F07 — Keine neuen schweren Befunde in Runde 2
Schwere: niedrig
Stelle: `app/src/main/sync/syncEngine.ts:1456-1457` (`firstSyncUnfinished`)
Status: [OFFEN]
Bei der Nachprüfung der Runde-2-Änderungen (`diffManifests`, `firstSyncUnfinished`, `invalidMessage`, gemessene Größe, äußerer Fang, `restoredName`) wurden keine schweren oder blockierenden Fehler gefunden; kein Rückschritt gegenüber Server `HEAD` plus App `v1.4.43`, kein Fassungsverlust und kein endloses Hin und Her zwischen zwei Geräten.

- **Blockiert:** nichts.
- **Kann nachfolgen:** `firstSyncUnfinished` (`syncEngine.ts:1456`) prüft nur `trashFailures.length > 0`, nicht `deferredLocalDeletes.length > 0`. Scheitert beim allerersten Sync eines frisch verbundenen Geräts (`lastSyncTime === 0`) der Download einer umbenannten Datei, bleibt deren alte lokale Kopie über `deferredLocalDeletes` liegen, `lastSyncTime` wird trotzdem gesetzt, und Lauf 2 lädt den alten Pfad sichtbar neben dem neuen wieder hoch (gelesen; kein Fassungsverlust, keine Schleife, besser als `HEAD` und `v1.4.43`). Ergänzung um `|| deferredLocalDeletes.length > 0` genügt bei Gelegenheit.

### Abschließendes Urteil (Runde 2)

- **Darf der Server eingespielt werden?** **Ja.**
- **Kann die App danach v1.4.43 ablösen?** **Ja.**

### Runde 3

Eng begrenzte Nachprüfung von `hasSeenCurrent`/`noteChange`/`knowledgeOf` und der Zahlenprüfung (`mindgraph-sync-server/src/server.ts`), `replacesUnseen` in `storeFile` (`mindgraph-sync-server/src/storage.ts`) sowie `firstSyncUnfinished` (`app/src/main/sync/syncEngine.ts:1456`). Ausgeführt mit `npx tsc --noEmit` (Server & App), `tsx --test test/deletedVersions.test.ts` (17/17), `vitest run` auf den reinen Sync-Tests (64/64) sowie `/private/tmp/r3-verify.ts`:

- **Abwechselnde Bearbeitung & gleichzeitige Uploads (`server.ts:59-83, 177, 241-244, 274`, `storage.ts:216-224`):** Ausgeführt — bei normalem Wechsel (Manifest/Download vor Upload) entstehen 0 überflüssige Fassungen; beim gleichzeitigen Upload ohne aktuelle Kenntnis wandert die ersetzte aktive Fassung in `deleted_versions` (außer `.mindgraph/` und identischer Hash).
- **Volle Ablage (`storage.ts:220-223`):** Ausgeführt — ab `MAX_DELETED_VERSION_BYTES / 2` (2,5 GB) fällt `replacesUnseen` ohne Fehler auf „letzter Upload gewinnt“ zurück; die zweite Hälfte bis 5 GB bleibt für echte Löschungen nutzbar.
- **Serverneustart (`server.ts:59-83`):** Ausgeführt — nach Neustart erzeugt ein Client nach `get-manifest` (`manifestAt = 0 >= changedAt(0)`) 0 Zusatzfassungen; ein sofortiger Live-Push ohne vorheriges `get-manifest` sichert genau einmal die ungesehene Vorfassung und zählt den Pfad danach als bekannt.
- **Zählung von `total_size` (`storage.ts:197, 221-233`):** Ausgeführt — nach normalem Upload, `replacesUnseen`-Archivierung, halb voller Ablage und anschließender Wiederherstellung stimmt `vault_meta.total_size` exakt mit der Summe der aktiven Dateien überein.
- **Zahlenprüfung (`server.ts:95-98`):** Ausgeführt — negative `modifiedAt` (vor 1970) und `size: 0` werden angenommen; negative `size` sowie nicht-numerische/nicht-endliche Werte für `size` und `modifiedAt` werden abgelehnt.
- **`firstSyncUnfinished` (`app/src/main/sync/syncEngine.ts:1456-1457`):** Gelesen + `typecheck`/Tests ausgeführt — `trashFailures.length + deferredLocalDeletes.length > 0 && !this.manifest?.lastSyncTime` schließt auch den Runde-2-Punkt aus F07 sauber.

### F08 — Keine neuen schweren Befunde in Runde 3 (kleine Aufräumpunkte in `server.ts` können nachfolgen)
Schwere: niedrig
Stelle: `mindgraph-sync-server/src/server.ts:61`, `mindgraph-sync-server/src/server.ts:159`, `mindgraph-sync-server/src/server.ts:177`, `mindgraph-sync-server/src/server.ts:297`, `mindgraph-sync-server/src/server.ts:332`, `mindgraph-sync-server/src/server.ts:417`
Status: [OFFEN]
Bei der Prüfung aller Runde-3-Änderungen wurden keine schweren oder blockierenden Fehler und kein Rückschritt gegenüber `HEAD` plus App `v1.4.43` gefunden.

- **Blockiert:** nichts.
- **Kann nachfolgen:**
  1. **Unbegrenztes Speicherwachstum in `lastChange` und `knowledgeOf(ws).paths` (ausgeführt in `/private/tmp/r3-verify.ts`, `server.ts` gelesen):** `get-manifest` (`server.ts:177`) setzt `manifestAt = changeCounter`, leert aber `knowledgeOf(ws).paths` nicht, obwohl alle bisherigen Pfadeinträge damit überholt sind (bei langlebigen Verbindungen bleiben sie unnötig im Speicher). Ebenso werden Einträge in `lastChange` (`server.ts:61`) bei `delete` (`server.ts:297`) und `DELETE /admin/vaults/:vaultId` (`server.ts:417`) nie entfernt; für reguläre Vaults sind das nur wenige MB, ein berechtigter Client könnte den Heap aber mit vielen 0-Byte-Uploads mit 4-KB-Pfaden langsam anwachsen lassen.
  2. **Toter Schlüssel bei `restore-file` für `version:<id>` (`server.ts:332`, gelesen):** Bei Wiederherstellung aus `deleted_versions` schreibt `noteChange(msg.vaultId, msg.path)` den Schlüssel `'version:<id>'` statt des tatsächlichen Zielpfads in `lastChange` (kein Fassungsverlust, weil die Version selbst in `deleted_versions` bleibt; hinterlässt nur ungenutzte Schlüssel).
  3. **Vault-Wechsel auf derselben Verbindung (`server.ts:159`, gelesen):** Registriert ein Socket nacheinander zwei Vaults, übernimmt `knowledgeOf(ws)` das `manifestAt` des ersten Vaults (`knowledge.delete(ws)` bei `register` schließt das).

### Abschließendes Urteil (Runde 3)

- **Darf der Server eingespielt werden?** **Ja.**
- **Kann die App danach v1.4.43 ablösen?** **Ja.**

## Claude-Antwort

### Runde 1

- **F01 [ADRESSIERT]** Name wird vor der Schleife auf 255 Zeichen geschnitten; Pfade über 4096 Bytes lehnt der Server ab.
- **F02 [ADRESSIERT]** Gespeichert wird immer die gemessene Größe; negative und nicht numerische Werte werden abgelehnt.
- **F03, F04, F05 [ADRESSIERT]** gemeinsam, durch eine einfachere Regel statt weiterer Vermerke: Nach dem ersten Abgleich eines Geräts gilt eine nie abgeglichene lokale Datei als neu oder zurückgekehrt und geht hoch (`diffManifests`). Der eigene Löschvermerk entscheidet nichts mehr, veraltete Vermerke schaden also nicht. Der frühere Einwand (eine Altdatei ersetzt die gelöschte Serverfassung) entfällt, weil der Server sie aufhebt. Folge, bewusst: Gelöschtes kann sichtbar zurückkehren, etwa nach aufgehobenem Ausschluss.
- **F06 [ADRESSIERT]** erster Teil (leerer Pfad). Zweiter Teil **[DISKUSSION]**: volle Ablage lehnt ab, statt eine vielleicht intakte Kopie zu ersetzen.
- **Hinweis außerhalb des Diffs [ADRESSIERT]** nachgestellt: `null` oder falsche Typen beendeten den Prozess ohne Anmeldung. Jetzt Typprüfung vor allem anderen und ein äußerer Fang (`mindgraph-sync-server/test/server.test.ts`).

Belege: 17 Servertests, 203 Sync-Tests. Zufallsvergleich 534 neue Abläufe: v1.4.43 verliert 297 Texte, der neue Stand 0.

### Runde 2

**F07 [ADRESSIERT]** Änderungen nach deinem Ja, ausgelöst vom anderen Prüfer:

- Server, `storeFile` mit `replacesUnseen`: Überschreibt eine Verbindung eine aktive Fassung, die sie nie gesehen hat (weder Manifest noch Download noch eigener Upload seit deren Änderung), wandert diese nach `deleted_versions`. Kenntnis je Verbindung nur im Speicher (`hasSeenCurrent` in server.ts). Nicht für `.mindgraph/`; höchstens die halbe Ablage, darüber gilt wie bisher „letzter Upload gewinnt“. Damit bestehen auch die bisher zurückgestellten exakt gleichzeitigen Abgleiche.
- `modifiedAt` darf negativ sein.
- App: `firstSyncUnfinished` berücksichtigt auch `deferredLocalDeletes`.
- Bekannte Grenze: Löst eine App 1.4.43 selbst einen Konflikt (Download, dann Upload der eigenen Fassung), geht die andere verloren wie bisher bei jeder Notiz. Behoben in der neuen App (`saveConflictCopy`). Deshalb Hinweis im Release: erst alle Geräte aktualisieren.

Belege: 18 Servertests; 40 Abläufe gegen den echten Serverprozess in vier Gerätepaarungen, rot nur F51 mit altem A aus dem genannten Grund.

## Status

Vom Nutzer am 22.12.2026 abgenommen. Letzte Änderung (F51, F52) von agy geprüft, von Codex nicht: der Lauf kam nicht zustande. Offen als Aufräumpunkte: F49, F50, agy F08.
