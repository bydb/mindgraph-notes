/**
 * Eine Stelle für `<vault>/.mindgraph/vault-settings.json`.
 *
 * Bis 09.12.2026 lasen und schrieben vier Stellen die Datei je für sich (Vault-Einstellungen
 * im Renderer-Store, Vault-Index, Skill-Schalter, Workflows lesend). Folgen (Prüfrunden zu
 * docs/codex-collab/agent-regelwerk-ordner.md, F09/F12):
 *  - Der Renderer-Store schrieb die ganze Datei aus einem Stand, den er nur beim Vault-Wechsel
 *    las — ein Schalter löschte eine zwischenzeitlich im Main geänderte Index- oder
 *    Skill-Einstellung.
 *  - Zwei Schreiber ersetzten eine unlesbare Datei still durch eine fast leere.
 *  - Lesen und Schreiben liefen teils ohne Symlink-Prüfung.
 *
 * Regeln hier:
 *  - Jeder Schreiber ändert nur sein eigenes Feld (`updateVaultSettings` mit Patch-Funktion).
 *  - Schreiben läuft je Vault nacheinander und atomar (temporäre Datei, dann umbenennen).
 *  - „Leer“ gilt nur, wenn die Datei fehlt. Ist sie da, aber unlesbar, wird nicht geschrieben.
 *  - Der Pfad darf nicht über einen Symlink aus dem Vault führen.
 *
 * Die Freigabe des Vaults (`assertApprovedVault`) bleibt Sache des Aufrufers.
 */
import { promises as fs } from 'fs'
import * as path from 'path'
import { randomBytes } from 'crypto'
import { resolveInsideBase, canonicalizeAllowingMissingSync } from './safePath'

export type VaultSettingsData = Record<string, unknown>

/** Die Datei ist vorhanden, lässt sich aber nicht als JSON-Objekt lesen. */
export class VaultSettingsUnreadableError extends Error {
  constructor() {
    super('Die Vault-Einstellungen (.mindgraph/vault-settings.json) sind nicht lesbar. Es wurde nichts geändert.')
    this.name = 'VaultSettingsUnreadableError'
  }
}

const SETTINGS_REL = path.join('.mindgraph', 'vault-settings.json')

export function vaultSettingsPath(vaultPath: string): string {
  return resolveInsideBase(vaultPath, SETTINGS_REL)
}

/**
 * Weder `.mindgraph` noch die Datei selbst dürfen ein Symlink sein (F15): resolveInsideBase
 * lässt Symlinks INNERHALB des Vaults und hängende Symlinks durch — die Einstellungen würden
 * dann in eine Notiz geschrieben oder über einen später angelegten Link nach außen.
 * Direkt vor jedem Zugriff aufrufen; ein Tausch in der verbleibenden Lücke bräuchte
 * Schreibrechte im Vault zur selben Millisekunde.
 */
async function assertNoSymlink(file: string): Promise<void> {
  for (const target of [path.dirname(file), file]) {
    try {
      if ((await fs.lstat(target)).isSymbolicLink()) {
        throw new Error('Die Vault-Einstellungen dürfen nicht über einen Symlink laufen')
      }
    } catch (error) {
      if (!isMissing(error)) throw error
    }
  }
}

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException | null)?.code === 'ENOENT'
}

/** Inhalt der Datei; `null`, wenn sie fehlt. Wirft bei unlesbarer Datei oder Pfad nach außen. */
export async function readVaultSettings(vaultPath: string): Promise<VaultSettingsData | null> {
  const file = vaultSettingsPath(vaultPath)
  await assertNoSymlink(file)
  let raw: string
  try {
    raw = await fs.readFile(file, 'utf-8')
  } catch (error) {
    if (isMissing(error)) return null
    throw error
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new VaultSettingsUnreadableError()
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new VaultSettingsUnreadableError()
  return parsed as VaultSettingsData
}

// Je Vault eine Kette: zwei Schreiber lesen nie denselben alten Stand. Schlüssel ist der
// aufgelöste Pfad — `/var/…` und `/private/var/…` oder abweichende Großschreibung auf
// macOS/Windows meinen denselben Vault und müssen in derselben Kette landen (F15).
const queues = new Map<string, Promise<unknown>>()

function queueKey(vaultPath: string): string {
  let key = path.resolve(vaultPath)
  try { key = canonicalizeAllowingMissingSync(key) } catch { /* nicht erreichbar: lexischer Pfad */ }
  key = key.normalize('NFC')
  return process.platform === 'win32' || process.platform === 'darwin' ? key.toLowerCase() : key
}

const RENAME_RETRY_CODES = new Set(['EPERM', 'EBUSY', 'EACCES'])

/** Umbenennen über die bestehende Datei. Unter Windows hält ein Leser (Sync, Virenscanner) sie kurz fest. */
async function renameWithRetry(from: string, to: string): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      await fs.rename(from, to)
      return
    } catch (error) {
      const code = (error as NodeJS.ErrnoException | null)?.code ?? ''
      if (attempt >= 3 || !RENAME_RETRY_CODES.has(code)) throw error
      await new Promise((resolve) => setTimeout(resolve, 40 * (attempt + 1)))
    }
  }
}

/**
 * Liest den aktuellen Stand, lässt `patch` das eigene Feld ändern und schreibt atomar zurück.
 * `patch` bekommt eine Kopie; fehlt die Datei, ein leeres Objekt.
 */
export function updateVaultSettings(
  vaultPath: string,
  patch: (current: VaultSettingsData) => VaultSettingsData
): Promise<VaultSettingsData> {
  const key = queueKey(vaultPath)
  const previous = queues.get(key) ?? Promise.resolve()
  const next = previous.catch(() => undefined).then(async () => {
    const file = vaultSettingsPath(vaultPath)
    const current = (await readVaultSettings(vaultPath)) ?? {}
    const updated = patch({ ...current })
    await fs.mkdir(path.dirname(file), { recursive: true })
    await assertNoSymlink(file)
    // Endung .tmp: der Sync nimmt aus .mindgraph nur .json mit. Zufallsanteil und `wx`:
    // nie in eine vorhandene (oder untergeschobene) Datei schreiben.
    const tmp = `${file}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`
    try {
      await fs.writeFile(tmp, JSON.stringify(updated, null, 2), { encoding: 'utf-8', flag: 'wx' })
      await renameWithRetry(tmp, file)
    } catch (error) {
      await fs.rm(tmp, { force: true }).catch(() => undefined)
      throw error
    }
    return updated
  })
  queues.set(key, next)
  void next.catch(() => undefined).finally(() => {
    if (queues.get(key) === next) queues.delete(key)
  })
  return next
}

/**
 * Speichern aus den Vault-Einstellungen des Renderers: übernimmt NUR `features`
 * (Schalter, nur Wahrheitswerte). Alles andere in der Datei bleibt stehen.
 * `false`, wenn die Eingabe keine Schalter enthält.
 */
export async function saveVaultFeatures(vaultPath: string, settings: unknown): Promise<boolean> {
  const raw = (settings as { features?: unknown } | null)?.features
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  const features: Record<string, boolean> = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'boolean') features[key] = value
  }
  await updateVaultSettings(vaultPath, (current) => {
    const existing = current.features && typeof current.features === 'object' && !Array.isArray(current.features)
      ? current.features as Record<string, unknown>
      : {}
    return { ...current, schemaVersion: 1, features: { ...existing, ...features } }
  })
  return true
}
