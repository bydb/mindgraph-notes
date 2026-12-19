// Plugin-Artefakt-Verifier (A0/3) — der Sicherheitskern. Reine Funktion:
//   verify(archive, { keyring, appVersion, quarantineDir }) → VerifiedPluginPackage
// Entpackt in die Quarantäne, prüft Signatur → Limits/Hashes → Manifest + Kompat-Gates (A0/2) →
// entrypoint-Existenz und gibt das verifizierte Paket zurück. **Installiert NICHT** (atomar erst
// A1/A2). Siehe docs/plugin-artifact-format-plan.md.

import { createHash, verify as cryptoVerify, type KeyObject } from 'node:crypto'
import { createGunzip } from 'node:zlib'
import { Readable, Writable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { mkdirSync, writeFileSync, readFileSync, readdirSync, lstatSync } from 'node:fs'
import { dirname, resolve, sep, join, relative } from 'node:path'
import {
  validateManifest,
  validateManifestSemantics,
  isApiCompatible,
  isAppCompatible,
} from '@mindgraph/plugin-api/validation'
import type { PluginManifest } from '@mindgraph/plugin-api'
import { ARTIFACT_LIMITS, ArtifactError, type ArtifactLimits } from './limits'
import {
  artifactPathError,
  parseUtf8Json,
  validateIntegrityDoc,
  validateSigEnvelope,
  MANIFEST_FILE,
  INTEGRITY_FILE,
  SIG_FILE,
  type IntegrityEntry,
} from './format'

/** Liefert den Public Key (Ed25519, KeyObject) zu einer keyId oder undefined. Per DI injiziert. */
export interface Keyring {
  get(keyId: string): KeyObject | undefined
}

export interface VerifyOptions {
  keyring: Keyring
  /** Laufende App-Version für das App-Kompat-Gate (A0/2). */
  appVersion: string
  /** Zielordner für die verifizierten Dateien (Quarantäne). Wird angelegt. */
  quarantineDir: string
  limits?: ArtifactLimits
}

/** Ergebnis einer erfolgreichen Verifikation — verifiziertes Paket in der Quarantäne (KEIN Install). */
export interface VerifiedPluginPackage {
  id: string
  version: string
  manifest: PluginManifest
  quarantineDir: string
  files: IntegrityEntry[]
}

function perFileCap(path: string, limits: ArtifactLimits): number {
  if (path === SIG_FILE) return limits.maxSigBytes
  if (path === INTEGRITY_FILE) return limits.maxIntegrityBytes
  if (path === MANIFEST_FILE) return limits.maxManifestBytes
  return limits.maxFileBytes
}

/** Streaming-Gunzip mit hartem Byte-Cap (Archive-Bomb-Schutz vor dem tar-Parsen). */
async function gunzipCapped(archive: Buffer, maxOut: number): Promise<Buffer> {
  const chunks: Buffer[] = []
  let total = 0
  const sink = new Writable({
    write(chunk: Buffer, _enc, cb) {
      total += chunk.length
      if (total > maxOut) {
        cb(new ArtifactError('limit-total-size', `Dekomprimierter Inhalt überschreitet ${maxOut} Bytes`))
        return
      }
      chunks.push(chunk)
      cb()
    },
  })
  await pipeline(Readable.from(archive), createGunzip(), sink)
  return Buffer.concat(chunks)
}

/**
 * Parst das (entpackte) Tar in eine Map path→Bytes; nur reguläre Files, alle Limits/Pfadregeln.
 *
 * tar 8 (seit 16.12.2026): Einträge kommen über `entries()` statt über Parser-Ereignisse. Die
 * Grenzen greifen jetzt WÄHREND des Lesens — ein zu großer Eintrag wird nicht erst ganz in den
 * Speicher gelesen. Der erste Verstoß beendet das Lesen (vorher: merken, Rest durchlaufen lassen;
 * das Ergebnis ist dasselbe, gemeldet wird der erste Verstoß).
 */
async function extractEntries(plainTar: Buffer, limits: ArtifactLimits): Promise<Map<string, Buffer>> {
  const tar = await import('tar')
  const files = new Map<string, Buffer>()
  let count = 0
  let contentTotal = 0

  try {
    for await (const entry of tar.entries(plainTar)) {
      if (entry.type !== 'File') {
        throw new ArtifactError('entry-type', `Eintrag '${entry.path}' ist kein reguläres File (${entry.type})`)
      }
      const pErr = artifactPathError(entry.path, limits)
      if (pErr) throw new ArtifactError('path-invalid', `Eintrag '${entry.path}': ${pErr}`)
      if (files.has(entry.path)) throw new ArtifactError('duplicate-path', `Doppelter Eintrag '${entry.path}'`)
      if (++count > limits.maxFiles) throw new ArtifactError('limit-files', `Mehr als ${limits.maxFiles} Dateien`)

      const cap = perFileCap(entry.path, limits)
      const chunks: Buffer[] = []
      let n = 0
      for await (const chunk of entry.body) {
        n += chunk.length
        contentTotal += chunk.length
        if (n > cap) throw new ArtifactError('limit-file-size', `'${entry.path}' überschreitet ${cap} Bytes`)
        if (contentTotal > limits.maxTotalUnpackedBytes) {
          throw new ArtifactError('limit-total-size', `Gesamtinhalt überschreitet ${limits.maxTotalUnpackedBytes} Bytes`)
        }
        // Kopie: ein Stück von `entry.body` ist eine Sicht auf die Eingabe, kein eigener Speicher.
        chunks.push(Buffer.from(chunk))
      }
      files.set(entry.path, Buffer.concat(chunks))
    }
  } catch (error) {
    if (error instanceof ArtifactError) throw error
    // Fehler des tar-Lesers (beschädigtes oder nicht lesbares Archiv) nie als nackter Error.
    const reason = error instanceof Error ? error.message : String(error)
    throw new ArtifactError('fileset-mismatch', `Archiv ist nicht lesbar: ${reason}`)
  }
  return files
}

function readManifest(files: Map<string, Buffer>): PluginManifest {
  const buf = files.get(MANIFEST_FILE)
  if (!buf) throw new ArtifactError('fileset-mismatch', `'${MANIFEST_FILE}' fehlt im Archiv`)
  const value = parseUtf8Json(buf, 'manifest-invalid', MANIFEST_FILE)
  const shape = validateManifest(value)
  if (!shape.valid) throw new ArtifactError('manifest-invalid', `Ungültiges Manifest: ${shape.errors.join('; ')}`)
  const semantics = validateManifestSemantics(value as PluginManifest)
  if (!semantics.valid) throw new ArtifactError('manifest-invalid', `Ungültiges Manifest: ${semantics.errors.join('; ')}`)
  return value as PluginManifest
}

function assertCompatible(manifest: PluginManifest, appVersion: string): void {
  const api = isApiCompatible(manifest.apiVersion)
  if (!api.compatible) {
    throw new ArtifactError(api.kind === 'incompatible-api' ? 'incompatible-api' : 'manifest-invalid', api.reason ?? 'API inkompatibel')
  }
  const app = isAppCompatible(manifest.minAppVersion, appVersion)
  if (!app.compatible) {
    throw new ArtifactError(app.kind === 'incompatible-app' ? 'incompatible-app' : 'manifest-invalid', app.reason ?? 'App inkompatibel')
  }
}

export function assertEntrypointsPresent(manifest: PluginManifest, payload: Set<string>): void {
  for (const key of ['main', 'renderer', 'styles'] as const) {
    const ep = manifest.entrypoints?.[key]
    if (ep && !payload.has(ep)) {
      throw new ArtifactError('entrypoint-missing', `entrypoints.${key} '${ep}' fehlt im Paket`)
    }
  }
}

function writeQuarantine(quarantineDir: string, files: Map<string, Buffer>, entries: IntegrityEntry[]): void {
  const root = resolve(quarantineDir)
  mkdirSync(root, { recursive: true })
  // Payload + integrity.json + .sig schreiben → die Quarantäne ist ein vollständiges, später
  // RE-verifizierbares Verzeichnis (A1 persistiert genau das als Install-Stand).
  const write = (rel: string, buf: Buffer): void => {
    const abs = resolve(root, rel)
    if (abs !== root && !abs.startsWith(root + sep)) {
      throw new ArtifactError('path-invalid', `Pfad verlässt die Quarantäne: '${rel}'`)
    }
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, buf)
  }
  for (const e of entries) write(e.path, files.get(e.path)!)
  write(INTEGRITY_FILE, files.get(INTEGRITY_FILE)!)
  write(SIG_FILE, files.get(SIG_FILE)!)
}

/** Ergebnis der reinen Kern-Prüfungen (ohne I/O-Ziel). */
export interface VerifiedFiles {
  manifest: PluginManifest
  files: IntegrityEntry[]
}

/**
 * Kern-Prüfungen über eine bereits eingelesene Datei-Map (path→Bytes): Signatur über die EXAKTEN
 * integrity.json-Bytes → Dateimenge/Größe/Hash → Manifest (validate + Gates) → entrypoint-Existenz.
 * Geteilt von Archiv-Verifikation (A0/3) UND Re-Verifikation eines installierten Verzeichnisses
 * (A1). Wirft `ArtifactError` bei jedem Verstoß; serialisiert nichts neu.
 */
export function verifyFileMap(
  files: Map<string, Buffer>,
  opts: { keyring: Keyring; appVersion: string; limits?: ArtifactLimits }
): VerifiedFiles {
  const limits = opts.limits ?? ARTIFACT_LIMITS

  const integrityBytes = files.get(INTEGRITY_FILE)
  const sigBytes = files.get(SIG_FILE)
  if (!integrityBytes) throw new ArtifactError('fileset-mismatch', `'${INTEGRITY_FILE}' fehlt`)
  if (!sigBytes) throw new ArtifactError('fileset-mismatch', `'${SIG_FILE}' fehlt`)

  const sigValue = parseUtf8Json(sigBytes, 'sig-invalid', SIG_FILE)
  const { envelope, signature } = validateSigEnvelope(sigValue)
  const publicKey = opts.keyring.get(envelope.keyId)
  if (!publicKey) throw new ArtifactError('sig-unknown-key', `Unbekannte keyId '${envelope.keyId}'`)
  if (!cryptoVerify(null, integrityBytes, publicKey, signature)) {
    throw new ArtifactError('sig-mismatch', 'Signatur passt nicht zu integrity.json')
  }

  const doc = validateIntegrityDoc(parseUtf8Json(integrityBytes, 'integrity-invalid', INTEGRITY_FILE), limits)
  const payloadPaths = new Set([...files.keys()].filter((p) => p !== INTEGRITY_FILE && p !== SIG_FILE))
  const listed = new Set(doc.files.map((f) => f.path))
  for (const p of payloadPaths) {
    if (!listed.has(p)) throw new ArtifactError('fileset-mismatch', `Datei '${p}' nicht in integrity.json gelistet`)
  }
  for (const e of doc.files) {
    const buf = files.get(e.path)
    if (!buf) throw new ArtifactError('fileset-mismatch', `In integrity.json gelistete Datei '${e.path}' fehlt`)
    if (buf.length !== e.size) throw new ArtifactError('size-mismatch', `Größe von '${e.path}' weicht ab`)
    if (createHash('sha256').update(buf).digest('hex') !== e.sha256) {
      throw new ArtifactError('hash-mismatch', `Hash von '${e.path}' weicht ab`)
    }
  }

  const manifest = readManifest(files)
  assertCompatible(manifest, opts.appVersion)
  assertEntrypointsPresent(manifest, payloadPaths)
  return { manifest, files: doc.files }
}

/**
 * Verifiziert ein `.mgxplugin`-Archiv vollständig und gibt ein `VerifiedPluginPackage` zurück.
 * Wirft `ArtifactError(code)` bei jedem Verstoß. **Kein Install** — das Verschieben aus der
 * Quarantäne ist A1.
 */
export async function verifyPluginArtifact(archive: Buffer, opts: VerifyOptions): Promise<VerifiedPluginPackage> {
  const limits = opts.limits ?? ARTIFACT_LIMITS
  if (archive.length > limits.maxArchiveBytes) {
    throw new ArtifactError('archive-too-large', `Archiv überschreitet ${limits.maxArchiveBytes} Bytes`)
  }
  // Entpacken (bomb-sicher) → Einträge mit Limits/Pfadregeln → Kern-Prüfungen → Quarantäne.
  const headroom = limits.maxFiles * 1024 + 2 * 512
  const plainTar = await gunzipCapped(archive, limits.maxTotalUnpackedBytes + headroom)
  const files = await extractEntries(plainTar, limits)
  const { manifest, files: entries } = verifyFileMap(files, opts)
  writeQuarantine(opts.quarantineDir, files, entries)
  return {
    id: manifest.id,
    version: manifest.version,
    manifest,
    quarantineDir: resolve(opts.quarantineDir),
    files: entries,
  }
}

/**
 * Liest ein Verzeichnis mit Plugin-Dateien rekursiv in eine Datei-Map (POSIX-relative Schlüssel) —
 * gleiche Pfad-/Limit-Regeln wie beim Entpacken; reguläre Dateien only (Symlinks via lstat abgelehnt
 * → kein Ausbruch); **lstat-Größencheck VOR `readFileSync`** (kein OOM auf eine zu große Datei).
 * Geteilt vom Re-Verify eines installierten Verzeichnisses (A1) UND vom offiziellen Signierer, damit
 * der privilegierte Signierjob exakt dieselben Limits anwendet wie der Verifier — vor Pack/Sign.
 */
export function readPluginDirFiles(dir: string, limits: ArtifactLimits = ARTIFACT_LIMITS): Map<string, Buffer> {
  const root = resolve(dir)
  const files = new Map<string, Buffer>()
  let count = 0
  let total = 0
  const walk = (abs: string): void => {
    for (const name of readdirSync(abs)) {
      const childAbs = join(abs, name)
      const st = lstatSync(childAbs)
      if (st.isSymbolicLink()) throw new ArtifactError('entry-type', `Symlink nicht erlaubt: '${relative(root, childAbs).split(sep).join('/')}'`)
      if (st.isDirectory()) {
        walk(childAbs)
        continue
      }
      if (!st.isFile()) throw new ArtifactError('entry-type', `Kein reguläres File: '${name}'`)
      const rel = relative(root, childAbs).split(sep).join('/')
      const pErr = artifactPathError(rel, limits)
      if (pErr) throw new ArtifactError('path-invalid', `'${rel}': ${pErr}`)
      if (++count > limits.maxFiles) throw new ArtifactError('limit-files', `Mehr als ${limits.maxFiles} Dateien`)
      const cap =
        rel === SIG_FILE ? limits.maxSigBytes
        : rel === INTEGRITY_FILE ? limits.maxIntegrityBytes
        : rel === MANIFEST_FILE ? limits.maxManifestBytes
        : limits.maxFileBytes
      if (st.size > cap) throw new ArtifactError('limit-file-size', `'${rel}' überschreitet ${cap} Bytes`)
      total += st.size
      if (total > limits.maxTotalUnpackedBytes) {
        throw new ArtifactError('limit-total-size', `Gesamtinhalt überschreitet ${limits.maxTotalUnpackedBytes} Bytes`)
      }
      files.set(rel, readFileSync(childAbs))
    }
  }
  walk(root)
  return files
}

/**
 * Re-Verifiziert ein bereits installiertes Verzeichnis (A1, Load-Pfad) gegen das dort persistierte
 * integrity.json + .sig — **fail-closed**, liest nichts aus einem Archiv, schreibt nichts.
 */
export function verifyInstalledDir(
  dir: string,
  opts: { keyring: Keyring; appVersion: string; limits?: ArtifactLimits }
): VerifiedFiles {
  const limits = opts.limits ?? ARTIFACT_LIMITS
  return verifyFileMap(readPluginDirFiles(dir, limits), { ...opts, limits })
}

/** Die bei der Re-Verifikation gewonnenen, verifizierten Renderer-Bytes eines Plugins
 *  (ADR plugin-renderer-host §5.3). Gehalten in der RendererRuntime; der Serve gibt EXAKT diese
 *  In-Memory-Bytes aus (kein zweiter Platten-Read → kein TOCTOU; I-L1/I-L5). */
export interface VerifiedRendererPayload {
  code: Buffer
  styles?: Buffer
  /** sha256 der `code`-Bytes (Identität/Generation-Debug). */
  hash: string
}

/**
 * Re-verifiziert ein installiertes Verzeichnis **fail-closed** (Hash/Signatur über ALLE Dateien,
 * inkl. `renderer.js`) und extrahiert den verifizierten Renderer-Payload — denselben Buffer, der
 * gerade gegen `integrity.json` geprüft wurde (read-once). Plugins ohne `entrypoints.renderer`
 * liefern `payload: undefined` (z.B. main-only).
 */
export function verifyInstalledRendererPayload(
  dir: string,
  opts: { keyring: Keyring; appVersion: string; limits?: ArtifactLimits }
): { manifest: VerifiedFiles['manifest']; payload?: VerifiedRendererPayload } {
  const limits = opts.limits ?? ARTIFACT_LIMITS
  const bytes = readPluginDirFiles(dir, limits)
  const { manifest } = verifyFileMap(bytes, { ...opts, limits })
  const rendererRel = manifest.entrypoints?.renderer
  if (!rendererRel) return { manifest }
  const code = bytes.get(rendererRel)
  // assertEntrypointsPresent (in verifyFileMap) garantiert die Existenz; defensiv dennoch prüfen.
  if (!code) throw new ArtifactError('entrypoint-missing', `entrypoints.renderer '${rendererRel}' fehlt im Verzeichnis`)
  const stylesRel = manifest.entrypoints?.styles
  const styles = stylesRel ? bytes.get(stylesRel) : undefined
  if (stylesRel && !styles) throw new ArtifactError('entrypoint-missing', `entrypoints.styles '${stylesRel}' fehlt im Verzeichnis`)
  const hash = createHash('sha256').update(code).digest('hex')
  return { manifest, payload: { code, styles, hash } }
}
