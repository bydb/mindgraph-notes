---
paths:
  - "app/src/main/sync/**"
  - "mindgraph-sync-server/**"
  - "app/src/renderer/stores/syncStore*"
---

# E2E-Sync

> Ausgelagert aus CLAUDE.md am 09.11.2026. Wird nur geladen, wenn Dateien aus den obigen Pfaden gelesen werden.

## Sync (E2E verschlüsselt)

- Zero-Knowledge via WebSocket Relay (`wss://sync.mindgraph-notes.de`)
- AES-256-GCM, scrypt Key-Derivation
- Module: `app/src/main/sync/` (crypto.ts, fileTracker.ts, syncEngine.ts)
- Passphrase lokal via `electron.safeStorage`, wird nie zum Server gesendet
- Konfliktstrategie: neuerer Timestamp gewinnt, ältere als `.sync-conflict-YYYY-MM-DD`
- **Plaintext-Hash-Vergleich vor Conflict-Erzeugung** (v0.6.2): bevor `.sync-conflict-*`-Datei angelegt wird, wird Remote entschlüsselt und mit lokal verglichen — identischer Inhalt → kein Conflict-File, nur Manifest-Update. Verhindert Phantom-Konflikte.
- Mass-Deletion-Schutz: >10% und >=10 Dateien → SAFETY-Fehler, `sync(force=true)` überspringt Check
- Force Sync UI: Button in Settings bei SAFETY-Fehlern, ruft `triggerSync(true)` auf
- **Meldung der Löschbremse** (`sync/guardMessage.ts`, seit 22.12.2026, DE/EN über `engine.getLanguage`): Führt der Server jede unerklärte lokale Löschung einzeln als gelöscht, nennt sie „auf einem anderen Gerät gelöscht“ statt „Serverproblem“; fehlt auch nur ein Vermerk, bleibt der Verdacht. Angehalten wird in beiden Fällen. `SAFETY` muss im Text bleiben, daran hängt der Erzwingen-Knopf.
- **Leere Ordner** (`removeEmptiedFolders`, `sync/trash.ts`): Der Sync überträgt nur Dateien. Nach lokalen Löschungen räumt der Empfänger Ordner weg, die dadurch leer wurden — auch, wenn der Ordner auf dem Absender leer stehen blieb. Nur per `rmdir`, nie rekursiv: nicht übertragene Dateien (Office, HTML) halten den Ordner.
- **Tombstones**: Server speichert Löschungen (`deleted_at`), Client prüft bei `diffManifests()` ob Datei auf Server gelöscht wurde → verhindert Re-Upload gelöschter Dateien
- **Löschvermerke gelten nur gegen veraltete Kopien, nie gegen Zurückgekehrtes** (22.12.2026, `diffManifests`, `returnToOldPath.integration.test.ts`): Der Server-Vermerk löscht lokal nur auf einem Gerät ohne abgeschlossenen Abgleich (`lastSyncTime` 0) oder bei Dateien mit `syncedAt`; sonst ist die Datei seitdem neu entstanden und wird hochgeladen. Lokale Vermerke löschen nie mehr auf dem Server. Vorher ging eine Notiz verloren, die an einen früheren Pfad zurückkam — auf dem Empfänger unter der Bremsschwelle ohne Meldung. **Geräte bis 1.4.43 tun das noch.**
- **`getDeletedManifest()`** in `mindgraph-sync-server/src/storage.ts` liefert gelöschte Dateien
- **`lastServerTombstones`** in `syncEngine.ts` wird an `diffManifests()` übergeben
- **Server-Tombstone-Retention**: 90 Tage (v0.3.2+).
- **Activation-Codes atomar claimen** (v0.5.17): Validierung + Claim in einem `UPDATE` mit Bedingung. Vorher zwei parallele Connects konnten denselben Code beanspruchen.
- **Sync-Speicherlimit bei Updates** (v0.5.17): Limit-Vergleich subtrahiert jetzt die alte Größe (`currentSize - oldSize + neueGröße`); legitime Updates nahe am 5-GB-Limit schlagen nicht mehr fehl.
- **Was NICHT in den Sync wandert**: `.mindgraph/backups/` (Auto-Backups), `.mindgraph/embeddings-*.json`, `.mindgraph/notes-cache.json`, `.mindgraph/workflow-runs/` (Laufprotokolle des Workflow Canvas, seit 29.11.2026), die feste Liste `EXCLUDE_PATTERNS` in `fileTracker.ts` und die vom Nutzer gewählten Ausschlüsse (`ExcludeConfig`: Ordner und Dateiendungen, `shouldInclude`).
