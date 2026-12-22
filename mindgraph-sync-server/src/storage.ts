import Database from 'better-sqlite3'
import path from 'path'
import crypto from 'crypto'

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'data', 'sync.db')

let db: Database.Database

export function initDatabase(): void {
  const dir = path.dirname(DB_PATH)
  const fs = require('fs')
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }

  db = new Database(DB_PATH)
  db.pragma('journal_mode = WAL')
  db.pragma('synchronous = NORMAL')
  // busy_timeout: bei Lock-Kollision (z.B. scripts/*.js Admin-Tools via `docker exec`
  // oder WAL-Checkpoint) bis zu 5 s warten statt sofort SQLITE_BUSY zu werfen.
  db.pragma('busy_timeout = 5000')

  db.exec(`
    CREATE TABLE IF NOT EXISTS files (
      vault_id TEXT NOT NULL,
      file_path TEXT NOT NULL,
      iv BLOB NOT NULL,
      auth_tag BLOB NOT NULL,
      encrypted_data BLOB NOT NULL,
      file_hash TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      modified_at INTEGER NOT NULL,
      original_path TEXT NOT NULL DEFAULT '',
      uploaded_at INTEGER DEFAULT (unixepoch()),
      deleted_at INTEGER DEFAULT NULL,
      PRIMARY KEY (vault_id, file_path)
    );

    -- Gelöschte Fassungen, deren Pfad wieder belegt wurde. Eigene Tabelle: Manifest,
    -- Download und Löschvermerke lesen nur files und bleiben unverändert.
    CREATE TABLE IF NOT EXISTS deleted_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vault_id TEXT NOT NULL,
      file_path TEXT NOT NULL,
      original_path TEXT NOT NULL,
      file_hash TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      modified_at INTEGER NOT NULL,
      deleted_at INTEGER NOT NULL,
      -- Wohin sie zuletzt wiederhergestellt wurde. Die Fassung selbst bleibt bis zum Fristende.
      restored_path TEXT DEFAULT NULL,
      iv BLOB NOT NULL,
      auth_tag BLOB NOT NULL,
      -- Zuletzt, damit Listen und Summen nicht durch den Inhalt lesen müssen.
      encrypted_data BLOB NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_deleted_versions ON deleted_versions (vault_id, file_path);

    CREATE TABLE IF NOT EXISTS vault_meta (
      vault_id TEXT PRIMARY KEY,
      created_at INTEGER DEFAULT (unixepoch()),
      last_activity INTEGER DEFAULT (unixepoch()),
      total_size INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS activation_keys (
      key TEXT PRIMARY KEY,
      note TEXT DEFAULT '',
      active INTEGER DEFAULT 1,
      created_at INTEGER DEFAULT (unixepoch()),
      used_by_vault TEXT DEFAULT NULL
    );
  `)

  // Selbstheilung unlesbarer Kopien (09/2026): Ein Gerät, das einen Blob nicht
  // entschlüsseln kann, meldet ihn; ein Gerät mit intakter Kopie gleicher Prüfsumme
  // lädt ihn neu hoch. Spalten nachrüsten, ohne bestehende Datenbanken anzufassen.
  for (const spalte of ['unreadable_reported_at INTEGER DEFAULT NULL', 'repair_attempts INTEGER DEFAULT 0']) {
    try {
      db.exec(`ALTER TABLE files ADD COLUMN ${spalte}`)
    } catch {
      // Spalte existiert bereits
    }
  }

  // Als Trigger in der Datenbank, damit er auch greift, wenn nach einem Rückwechsel ein Server
  // ohne diese Tabelle den Vault löscht. Bewusst kein Aufräumen anhand von Uhrzeiten (Codex F44).
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS vault_deleted_versions AFTER DELETE ON vault_meta BEGIN
      DELETE FROM deleted_versions WHERE vault_id = OLD.vault_id;
    END
  `)

  // Migration: add deleted_at column if missing (for existing databases)
  try {
    db.exec(`ALTER TABLE files ADD COLUMN deleted_at INTEGER DEFAULT NULL`)
  } catch {
    // Column already exists — ignore
  }
}

export function registerVault(vaultId: string): void {
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO vault_meta (vault_id) VALUES (?)
  `)
  stmt.run(vaultId)

  db.prepare(`
    UPDATE vault_meta SET last_activity = unixepoch() WHERE vault_id = ?
  `).run(vaultId)
}

/** Höchstzahl vergeblicher Reparaturen je Datei — danach bleibt die Markierung stehen. */
export const MAX_REPAIR_ATTEMPTS = 3

/**
 * Kopien, die ein Gerät nicht entschlüsseln konnte — Schlüssel ist der Klartextpfad wie
 * im Manifest. Jedes Gerät mit intakter Kopie gleicher Prüfsumme lädt sie neu hoch.
 */
export function getUnreadable(vaultId: string): Record<string, { reportedAt: number; attempts: number }> {
  const rows = db.prepare(`
    SELECT file_path, original_path, unreadable_reported_at, repair_attempts
    FROM files WHERE vault_id = ? AND deleted_at IS NULL AND unreadable_reported_at IS NOT NULL
  `).all(vaultId) as Array<{ file_path: string; original_path: string; unreadable_reported_at: number; repair_attempts: number }>
  const out: Record<string, { reportedAt: number; attempts: number }> = {}
  for (const r of rows) out[r.original_path || r.file_path] = { reportedAt: r.unreadable_reported_at, attempts: r.repair_attempts }
  return out
}

/**
 * Meldung „diese Kopie ist unlesbar". Greift nur, wenn die gemeldete Prüfsumme noch die
 * gespeicherte ist — eine verspätete Meldung über eine inzwischen ersetzte Kopie wird
 * ignoriert. Nach MAX_REPAIR_ATTEMPTS vergeblichen Reparaturen wird nicht mehr markiert:
 * sonst kreisen zwei Geräte mit unbrauchbaren Kopien ewig.
 */
export function reportUnreadable(vaultId: string, filePath: string, reportedHash: string): 'noted' | 'stale' | 'given-up' | 'unknown' {
  const row = db.prepare(
    'SELECT file_hash, repair_attempts, deleted_at FROM files WHERE vault_id = ? AND file_path = ?'
  ).get(vaultId, filePath) as { file_hash: string; repair_attempts: number; deleted_at: number | null } | undefined
  if (!row || row.deleted_at) return 'unknown'
  if (row.file_hash !== reportedHash) return 'stale'
  if (row.repair_attempts >= MAX_REPAIR_ATTEMPTS) return 'given-up'
  db.prepare(
    'UPDATE files SET unreadable_reported_at = COALESCE(unreadable_reported_at, unixepoch()) WHERE vault_id = ? AND file_path = ?'
  ).run(vaultId, filePath)
  return 'noted'
}

export function getManifest(
  vaultId: string
): Record<string, { hash: string; size: number; modifiedAt: number }> {
  const rows = db.prepare(`
    SELECT file_path, file_hash, file_size, modified_at, original_path
    FROM files WHERE vault_id = ? AND deleted_at IS NULL
  `).all(vaultId) as Array<{
    file_path: string
    file_hash: string
    file_size: number
    modified_at: number
    original_path: string
  }>

  const manifest: Record<string, { hash: string; size: number; modifiedAt: number }> = {}
  for (const row of rows) {
    const key = row.original_path || row.file_path
    manifest[key] = {
      hash: row.file_hash,
      size: row.file_size,
      modifiedAt: row.modified_at
    }
  }
  return manifest
}

export function storeFile(
  vaultId: string,
  filePath: string,
  iv: Buffer,
  authTag: Buffer,
  encryptedData: Buffer,
  fileHash: string,
  fileSize: number,
  modifiedAt: number,
  originalPath: string,
  /** Der Absender hat die aktive Fassung nie gesehen: aufheben statt überschreiben. */
  replacesUnseen = false
): void {
  // Check single file size limit (100 MB)
  if (encryptedData.length > 100 * 1024 * 1024) {
    throw new Error('File size limit exceeded (100 MB)')
  }

  // Get old file size for delta calculation (including soft-deleted files)
  const oldFile = db.prepare(
    'SELECT file_size, file_hash, deleted_at, unreadable_reported_at, repair_attempts FROM files WHERE vault_id = ? AND file_path = ?'
  ).get(vaultId, filePath) as { file_size: number; file_hash: string; deleted_at: number | null; unreadable_reported_at: number | null; repair_attempts: number | null } | undefined
  const oldSize = oldFile ? (oldFile.deleted_at ? 0 : oldFile.file_size) : 0
  // Ein Upload auf eine als unlesbar gemeldete Kopie ist eine Reparatur: zählen, Markierung weg.
  const attempts = (oldFile?.repair_attempts ?? 0) + (oldFile?.unreadable_reported_at ? 1 : 0)

  // Check vault size limit (5 GB) — subtract old size first so updates near the limit don't fail
  const meta = db.prepare('SELECT total_size FROM vault_meta WHERE vault_id = ?').get(vaultId) as
    | { total_size: number }
    | undefined

  const currentSize = meta?.total_size || 0
  if (currentSize - oldSize + encryptedData.length > 5 * 1024 * 1024 * 1024) {
    throw new Error('Vault storage limit exceeded (5 GB)')
  }

  db.transaction(() => {
    // Eine gelöschte Fassung bleibt ihre 90 Tage wiederherstellbar, auch wenn der Pfad neu
    // belegt wird. Vorher löschte jeder Upload sie endgültig (Codex F32–F38, 12/2026).
    if (oldFile?.deleted_at) {
      archiveDeletedVersion(vaultId, filePath)
    } else if (oldFile && replacesUnseen && oldFile.file_hash !== fileHash && !originalPath.startsWith('.mindgraph/')) {
      // Nicht für App-Daten unter .mindgraph/: die App vereinigt sie selbst, und die Mailliste
      // (über 30 MB) füllte die Ablage. Höchstens die halbe Ablage; ist sie voll, gilt wie bisher
      // „letzter Upload gewinnt", damit gelöschte Fassungen immer Platz finden.
      if (deletedVersionBytes(vaultId) + oldFile.file_size <= MAX_DELETED_VERSION_BYTES / 2) {
        db.prepare('UPDATE files SET deleted_at = unixepoch() WHERE vault_id = ? AND file_path = ?').run(vaultId, filePath)
        archiveDeletedVersion(vaultId, filePath)
      }
    }

    db.prepare(`
      INSERT OR REPLACE INTO files (vault_id, file_path, iv, auth_tag, encrypted_data, file_hash, file_size, modified_at, original_path, deleted_at, unreadable_reported_at, repair_attempts)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)
    `).run(vaultId, filePath, iv, authTag, encryptedData, fileHash, fileSize, modifiedAt, originalPath, attempts)

    db.prepare(`
      UPDATE vault_meta SET total_size = total_size - ? + ?, last_activity = unixepoch() WHERE vault_id = ?
    `).run(oldSize, encryptedData.length, vaultId)
  })()
}

/** Obergrenze für aufgehobene Fassungen je Vault; sie zählen nicht zum Limit der aktiven Dateien. */
export const MAX_DELETED_VERSION_BYTES = 5 * 1024 * 1024 * 1024

function deletedVersionBytes(vaultId: string): number {
  const { bytes } = db.prepare(
    'SELECT COALESCE(SUM(file_size), 0) AS bytes FROM deleted_versions WHERE vault_id = ?'
  ).get(vaultId) as { bytes: number }
  return bytes
}

/**
 * Verschiebt die gelöschte Fassung eines Pfads nach `deleted_versions` und macht ihn frei.
 * Gleicher Inhalt am selben Pfad wird höchstens zweimal aufgehoben, als älteste und als jüngste
 * Kopie: der Server kann nicht prüfen, welche davon sich entschlüsseln lässt (Codex F45).
 * Nur innerhalb einer Transaktion aufrufen. Wirft vor dem ersten Schreiben, wenn kein Platz ist.
 */
function archiveDeletedVersion(vaultId: string, filePath: string): void {
  const row = db.prepare(
    'SELECT file_hash, file_size, deleted_at FROM files WHERE vault_id = ? AND file_path = ? AND deleted_at IS NOT NULL'
  ).get(vaultId, filePath) as { file_hash: string; file_size: number; deleted_at: number } | undefined
  if (!row) return
  const same = db.prepare(
    'SELECT id, file_size FROM deleted_versions WHERE vault_id = ? AND file_path = ? AND file_hash = ? ORDER BY id'
  ).all(vaultId, filePath, row.file_hash) as Array<{ id: number; file_size: number }>
  const replaced = same.length > 1 ? same[same.length - 1] : undefined

  // Lieber den Upload ablehnen als eine Fassung verlieren: sie liegt noch unverändert in files.
  if (deletedVersionBytes(vaultId) - (replaced?.file_size ?? 0) + row.file_size > MAX_DELETED_VERSION_BYTES) {
    throw new Error('Storage limit for deleted versions exceeded (5 GB)')
  }

  if (replaced) db.prepare('DELETE FROM deleted_versions WHERE id = ?').run(replaced.id)
  db.prepare(
    'UPDATE deleted_versions SET deleted_at = MAX(deleted_at, ?) WHERE vault_id = ? AND file_path = ? AND file_hash = ?'
  ).run(row.deleted_at, vaultId, filePath, row.file_hash)
  db.prepare(`
    INSERT INTO deleted_versions (vault_id, file_path, original_path, file_hash, file_size, modified_at, deleted_at, iv, auth_tag, encrypted_data)
    SELECT vault_id, file_path, original_path, file_hash, file_size, modified_at, deleted_at, iv, auth_tag, encrypted_data
    FROM files WHERE vault_id = ? AND file_path = ?
  `).run(vaultId, filePath)
  db.prepare('DELETE FROM files WHERE vault_id = ? AND file_path = ? AND deleted_at IS NOT NULL').run(vaultId, filePath)
}

export function getFile(
  vaultId: string,
  filePath: string
): { iv: Buffer; authTag: Buffer; encryptedData: Buffer; fileHash: string; fileSize: number } | null {
  const row = db.prepare(`
    SELECT iv, auth_tag, encrypted_data, file_hash, file_size FROM files WHERE vault_id = ? AND file_path = ? AND deleted_at IS NULL
  `).get(vaultId, filePath) as
    | { iv: Buffer; auth_tag: Buffer; encrypted_data: Buffer; file_hash: string; file_size: number }
    | undefined

  if (!row) return null
  return {
    iv: row.iv,
    authTag: row.auth_tag,
    encryptedData: row.encrypted_data,
    fileHash: row.file_hash,
    fileSize: row.file_size
  }
}

export function deleteFile(vaultId: string, filePath: string): void {
  const oldFile = db.prepare(
    'SELECT file_size FROM files WHERE vault_id = ? AND file_path = ? AND deleted_at IS NULL'
  ).get(vaultId, filePath) as { file_size: number } | undefined

  // Soft-delete: set deleted_at timestamp instead of removing
  db.prepare(
    'UPDATE files SET deleted_at = unixepoch() WHERE vault_id = ? AND file_path = ? AND deleted_at IS NULL'
  ).run(vaultId, filePath)

  if (oldFile) {
    db.prepare(`
      UPDATE vault_meta SET total_size = MAX(0, total_size - ?), last_activity = unixepoch() WHERE vault_id = ?
    `).run(oldFile.file_size, vaultId)
  }
}

/** Kennung einer aufgehobenen Fassung im Feld `path`; ältere Apps reichen sie unverändert zurück. */
const VERSION_PREFIX = 'version:'

export function getDeletedFiles(vaultId: string): Array<{ path: string; originalPath: string; size: number; deletedAt: number }> {
  const rows = db.prepare(`
    SELECT file_path, original_path, file_size, deleted_at
    FROM files WHERE vault_id = ? AND deleted_at IS NOT NULL
    UNION ALL
    -- Liegt derselbe Inhalt an seinem Ort oder am Ort der Wiederherstellung, ist er schon da
    -- (oder steht oben als gelöscht). Wird er dort ersetzt, erscheint die Fassung wieder.
    SELECT '${VERSION_PREFIX}' || v.id, v.original_path, v.file_size, v.deleted_at
    FROM deleted_versions v WHERE v.vault_id = ? AND NOT EXISTS (
      SELECT 1 FROM files f WHERE f.vault_id = v.vault_id AND f.file_path IN (v.file_path, v.restored_path)
        AND f.file_hash = v.file_hash AND f.unreadable_reported_at IS NULL)
    ORDER BY deleted_at DESC
  `).all(vaultId, vaultId) as Array<{
    file_path: string
    original_path: string
    file_size: number
    deleted_at: number
  }>

  return rows.map(r => ({
    path: r.file_path,
    originalPath: r.original_path || r.file_path,
    size: r.file_size,
    deletedAt: r.deleted_at
  }))
}

/** `Name.restored-JJJJ-MM-TT.md`; kürzt den Namen, damit er in die 255 Bytes eines Dateinamens passt. */
function restoredName(originalPath: string, n: number): string {
  let { dir, name, ext } = path.posix.parse(originalPath)
  // Eine überlange „Endung" gehört zum Namen, sonst bliebe nichts zum Kürzen.
  if (Buffer.byteLength(ext) > 100) [name, ext] = [name + ext, '']
  const suffix = `.restored-${new Date().toISOString().slice(0, 10)}${n > 1 ? `-${n}` : ''}${ext}`
  // Mehr als 255 Zeichen passen nie; ohne den Schnitt kostete ein langer Name quadratisch Zeit.
  const chars = [...name.slice(0, 255)]
  while (chars.length > 1 && Buffer.byteLength(chars.join('') + suffix) > 255) chars.pop()
  return `${dir ? `${dir}/` : ''}${chars.join('')}${suffix}`
}

/**
 * Stellt eine aufgehobene Fassung wieder her, ohne eine aktive Datei zu ersetzen: Ist ihr Pfad
 * belegt, kommt sie unter `restoredName` daneben. Die Fassung selbst bleibt aufgehoben, denn ein
 * Gerät kann die wiederhergestellte Datei ersetzen, bevor ein anderes sie geladen hat.
 */
function restoreVersion(vaultId: string, id: number): boolean {
  return db.transaction((): boolean => {
    const version = db.prepare(
      'SELECT file_path, original_path, file_hash, file_size, restored_path FROM deleted_versions WHERE id = ? AND vault_id = ?'
    ).get(id, vaultId) as { file_path: string; original_path: string; file_hash: string; file_size: number; restored_path: string | null } | undefined
    if (!version) return false

    // Schon da (wiederholte Anfrage): bestätigen, keine weitere Kopie.
    const present = db.prepare(`
      SELECT 1 FROM files WHERE vault_id = ? AND file_path IN (?, ?) AND file_hash = ?
        AND deleted_at IS NULL AND unreadable_reported_at IS NULL
    `).get(vaultId, version.file_path, version.restored_path, version.file_hash)
    if (present) return true

    const meta = db.prepare('SELECT total_size FROM vault_meta WHERE vault_id = ?').get(vaultId) as { total_size: number } | undefined
    if ((meta?.total_size ?? 0) + version.file_size > 5 * 1024 * 1024 * 1024) {
      throw new Error('Vault storage limit exceeded (5 GB)')
    }

    const rowAt = db.prepare('SELECT deleted_at FROM files WHERE vault_id = ? AND file_path = ?')
    let filePath = version.file_path
    let originalPath = version.original_path
    // Gleicher Inhalt auch dort gelöscht: nicht archivieren, das könnte DIESE Fassung ersetzen.
    const current = db.prepare('SELECT deleted_at, file_hash FROM files WHERE vault_id = ? AND file_path = ?')
      .get(vaultId, filePath) as { deleted_at: number | null; file_hash: string } | undefined
    if (current?.deleted_at && current.file_hash !== version.file_hash) {
      try {
        archiveDeletedVersion(vaultId, filePath)
      } catch {
        // Ablage voll: die gelöschte Datei bleibt, wo sie ist, und diese kommt daneben.
      }
    }
    for (let n = 1; rowAt.get(vaultId, filePath); n++) {
      originalPath = restoredName(version.original_path || version.file_path, n)
      // Dieselbe Ableitung wie hashPath in der App (sync/crypto.ts).
      filePath = crypto.createHash('sha256').update(originalPath).digest('hex')
    }

    db.prepare(`
      INSERT INTO files (vault_id, file_path, iv, auth_tag, encrypted_data, file_hash, file_size, modified_at, original_path)
      SELECT vault_id, ?, iv, auth_tag, encrypted_data, file_hash, file_size, modified_at, ? FROM deleted_versions WHERE id = ?
    `).run(filePath, originalPath, id)
    db.prepare('UPDATE deleted_versions SET restored_path = ? WHERE id = ?').run(filePath, id)
    db.prepare(
      'UPDATE vault_meta SET total_size = total_size + ?, last_activity = unixepoch() WHERE vault_id = ?'
    ).run(version.file_size, vaultId)
    return true
  })()
}

export function restoreFile(vaultId: string, filePath: string): boolean {
  // Kommt ungeprüft aus der Nachricht: nur Text, und als Kennung nur eine schlichte Zahl.
  if (typeof filePath !== 'string') return false
  if (filePath.startsWith(VERSION_PREFIX)) {
    const id = /^[1-9]\d{0,14}$/.exec(filePath.slice(VERSION_PREFIX.length))
    return id ? restoreVersion(vaultId, Number(id[0])) : false
  }

  const result = db.prepare(
    'UPDATE files SET deleted_at = NULL WHERE vault_id = ? AND file_path = ? AND deleted_at IS NOT NULL'
  ).run(vaultId, filePath)

  if (result.changes > 0) {
    // Re-add file size to vault total
    const file = db.prepare(
      'SELECT file_size FROM files WHERE vault_id = ? AND file_path = ?'
    ).get(vaultId, filePath) as { file_size: number } | undefined

    if (file) {
      db.prepare(
        'UPDATE vault_meta SET total_size = total_size + ?, last_activity = unixepoch() WHERE vault_id = ?'
      ).run(file.file_size, vaultId)
    }
    return true
  }
  return false
}

export function getDeletedManifest(
  vaultId: string
): Record<string, { deletedAt: number }> {
  const rows = db.prepare(`
    SELECT file_path, original_path, deleted_at
    FROM files WHERE vault_id = ? AND deleted_at IS NOT NULL
  `).all(vaultId) as Array<{
    file_path: string
    original_path: string
    deleted_at: number
  }>

  const manifest: Record<string, { deletedAt: number }> = {}
  for (const row of rows) {
    const key = row.original_path || row.file_path
    manifest[key] = { deletedAt: row.deleted_at }
  }
  return manifest
}

export function purgeDeletedFiles(): number {
  // Hard-delete files that were soft-deleted more than 90 days ago (7776000 seconds)
  // Long retention ensures clients that sync infrequently still see tombstones
  const result = db.prepare(
    'DELETE FROM files WHERE deleted_at IS NOT NULL AND deleted_at < unixepoch() - 7776000'
  ).run()
  const versions = db.prepare('DELETE FROM deleted_versions WHERE deleted_at < unixepoch() - 7776000').run()
  const purged = result.changes + versions.changes
  if (purged > 0) {
    console.log(`[Storage] Purged ${purged} soft-deleted files older than 90 days`)
  }
  return purged
}

export function vaultExists(vaultId: string): boolean {
  const row = db.prepare('SELECT 1 FROM vault_meta WHERE vault_id = ?').get(vaultId)
  return !!row
}

export function validateActivationKey(key: string): boolean {
  const row = db.prepare(
    'SELECT 1 FROM activation_keys WHERE key = ? AND active = 1 AND used_by_vault IS NULL'
  ).get(key)
  return !!row
}

export function claimActivationKey(key: string, vaultId: string): boolean {
  const result = db.prepare(`
    UPDATE activation_keys
    SET used_by_vault = ?, active = 0
    WHERE key = ? AND active = 1 AND used_by_vault IS NULL
  `).run(vaultId, key)
  return result.changes === 1
}

export function addActivationKey(key: string, note: string): void {
  db.prepare('INSERT OR IGNORE INTO activation_keys (key, note) VALUES (?, ?)').run(key, note)
}

export function listActivationKeys(): Array<{ key: string; note: string; active: number; created_at: number; used_by_vault: string | null }> {
  return db.prepare('SELECT key, note, active, created_at, used_by_vault FROM activation_keys ORDER BY created_at DESC').all() as Array<{ key: string; note: string; active: number; created_at: number; used_by_vault: string | null }>
}

export function deactivateActivationKey(key: string): void {
  db.prepare('UPDATE activation_keys SET active = 0 WHERE key = ?').run(key)
}

export function deleteVault(vaultId: string): { filesDeleted: number } {
  return db.transaction(() => {
    const del = db.prepare('DELETE FROM files WHERE vault_id = ?').run(vaultId)
    db.prepare('DELETE FROM deleted_versions WHERE vault_id = ?').run(vaultId)
    db.prepare('DELETE FROM vault_meta WHERE vault_id = ?').run(vaultId)
    return { filesDeleted: del.changes }
  })()
}

export function listVaults(): Array<{ vault_id: string; created_at: number; last_activity: number; total_size: number; file_count: number }> {
  return db.prepare(`
    SELECT vm.vault_id, vm.created_at, vm.last_activity, vm.total_size,
           (SELECT COUNT(*) FROM files f WHERE f.vault_id = vm.vault_id) as file_count
    FROM vault_meta vm ORDER BY vm.last_activity DESC
  `).all() as Array<{ vault_id: string; created_at: number; last_activity: number; total_size: number; file_count: number }>
}

export function closeDatabase(): void {
  if (db) db.close()
}
