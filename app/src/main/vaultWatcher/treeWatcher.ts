// Dateiüberwachung des Vaults unter macOS mit EINEM Dateizeiger (15.12.2026).
//
// chokidar 5 öffnet je überwachter Datei einen eigenen Zeiger. Ein Vault mit rund 10 000 Dateien
// trieb den Main-Prozess damit über die Zeigernummer 10 240 — ab dort kann macOS aus diesem
// Prozess heraus kein Hilfsprogramm mit Datenleitung mehr starten, der Update-Installer stürzte
// bei jedem Start ab (Hintergrund: .claude/rules/release-signing.md).
//
// Hier überwacht `fs.watch(…, { recursive: true })` den ganzen Baum; unter macOS ist das ein
// einziger FSEvents-Strom. Der meldet nur „an diesem Pfad ist etwas passiert“. Was passiert ist,
// ergibt der Vergleich mit dem gemerkten Stand (`classifyChange`) — so entstehen dieselben
// Ereignisse wie bei chokidar: add, change, unlink, addDir, unlinkDir.
//
// Grenze: Inhalte hinter Ordner-Verknüpfungen (Symlinks), die aus dem Vault hinauszeigen, meldet
// FSEvents nicht.
import fs from 'fs'
import path from 'path'

export type VaultWatchEvent = 'add' | 'change' | 'unlink' | 'addDir' | 'unlinkDir'

export interface VaultWatcher {
  close(): void
  /** Erfüllt, sobald der Anfangsstand eingelesen ist (für Tests). */
  ready: Promise<void>
}

/** Gemerkter Stand eines Pfads. */
export type KnownEntry = { dir: true } | { dir: false; mtimeMs: number; size: number }

// Wie bisher bei chokidar: alles, was mit einem Punkt beginnt (.git, .mindgraph, .trash, .DS_Store …).
const IGNORED = /(^|[/\\])\../
export const isIgnoredVaultPath = (relPath: string): boolean => IGNORED.test(relPath)

/**
 * Welche Ereignisse folgen aus „vorher bekannt“ und „jetzt auf der Platte“?
 * `now === null` heißt: der Pfad existiert nicht mehr.
 */
export function classifyChange(known: KnownEntry | undefined, now: KnownEntry | null): VaultWatchEvent[] {
  if (!now) {
    if (!known) return []
    return [known.dir ? 'unlinkDir' : 'unlink']
  }
  if (now.dir) {
    if (!known) return ['addDir']
    return known.dir ? [] : ['unlink', 'addDir']
  }
  if (!known) return ['add']
  if (known.dir) return ['unlinkDir', 'add']
  // FSEvents meldet auch reine Metadaten-Änderungen (Spotlight, erweiterte Attribute).
  // Ohne diesen Vergleich lüde der Editor Notizen grundlos neu und der Sync schöbe sie erneut hoch.
  return known.mtimeMs !== now.mtimeMs || known.size !== now.size ? ['change'] : []
}

const DEBOUNCE_MS = 50

async function statEntry(absPath: string): Promise<KnownEntry | null> {
  try {
    const st = await fs.promises.stat(absPath)
    if (st.isDirectory()) return { dir: true }
    return { dir: false, mtimeMs: st.mtimeMs, size: st.size }
  } catch {
    return null
  }
}

export function watchVaultTree(
  root: string,
  onEvent: (event: VaultWatchEvent, absPath: string) => void
): VaultWatcher {
  const known = new Map<string, KnownEntry>()
  const timers = new Map<string, NodeJS.Timeout>()
  let closed = false
  let scanned = false
  const early = new Set<string>()
  // Alle Änderungen am gemerkten Stand laufen nacheinander — sonst überholen sich zwei Meldungen.
  let chain: Promise<void> = Promise.resolve()

  const abs = (rel: string): string => path.join(root, rel)
  const emit = (event: VaultWatchEvent, rel: string): void => {
    if (closed) return
    try {
      onEvent(event, abs(rel))
    } catch (error) {
      console.error('[vault-watcher] Verarbeitung fehlgeschlagen:', error)
    }
  }

  /** Liest einen Ordner samt Unterordnern ein. `announce`: neue Einträge als Ereignis melden. */
  async function scanDir(relDir: string, announce: boolean): Promise<void> {
    let entries: fs.Dirent[]
    try {
      entries = await fs.promises.readdir(relDir ? abs(relDir) : root, { withFileTypes: true })
    } catch {
      return
    }
    const subDirs: string[] = []
    await Promise.all(entries.map(async (entry) => {
      if (entry.name.startsWith('.')) return
      const rel = relDir ? path.join(relDir, entry.name) : entry.name
      // stat folgt Verknüpfungen: ein Symlink auf eine Datei zählt als Datei, einer auf einen
      // Ordner als Ordner — hinabgestiegen wird aber nur in echte Ordner (keine Schleifen).
      const now = entry.isDirectory() ? { dir: true as const } : await statEntry(abs(rel))
      if (!now || closed) return
      const isNew = !known.has(rel)
      known.set(rel, now)
      if (announce && isNew) emit(now.dir ? 'addDir' : 'add', rel)
      if (entry.isDirectory()) subDirs.push(rel)
    }))
    for (const sub of subDirs) {
      if (closed) return
      await scanDir(sub, announce)
    }
  }

  /** Vergisst einen Ordner samt Inhalt und meldet jedes Verschwinden, das Tiefste zuerst. */
  function forgetDir(rel: string): void {
    const prefix = rel + path.sep
    const children = [...known.keys()].filter((key) => key.startsWith(prefix))
    children.sort((a, b) => b.length - a.length)
    for (const child of children) {
      const entry = known.get(child)
      known.delete(child)
      emit(entry?.dir ? 'unlinkDir' : 'unlink', child)
    }
    known.delete(rel)
    emit('unlinkDir', rel)
  }

  async function handle(rel: string): Promise<void> {
    if (closed) return
    // Meldung für etwas in einem noch unbekannten Ordner (z. B. ein hereingeschobener Ordner):
    // beim obersten unbekannten Ordner ansetzen, dessen Einlesen deckt den Rest ab.
    const parts = rel.split(path.sep)
    for (let i = 1; i < parts.length; i++) {
      const ancestor = parts.slice(0, i).join(path.sep)
      if (!known.has(ancestor)) {
        rel = ancestor
        break
      }
    }
    const now = await statEntry(abs(rel))
    if (closed) return
    const before = known.get(rel)
    for (const event of classifyChange(before, now)) {
      if (event === 'unlinkDir') {
        forgetDir(rel)
      } else if (event === 'unlink') {
        known.delete(rel)
        emit('unlink', rel)
      } else if (event === 'addDir') {
        known.set(rel, { dir: true })
        emit('addDir', rel)
        await scanDir(rel, true)
      } else if (now) {
        known.set(rel, now)
        emit(event, rel)
      }
    }
  }

  const schedule = (rel: string): void => {
    if (closed) return
    const pending = timers.get(rel)
    if (pending) clearTimeout(pending)
    timers.set(rel, setTimeout(() => {
      timers.delete(rel)
      chain = chain.then(() => handle(rel)).catch((error) => {
        console.error('[vault-watcher] Fehler bei', rel, error)
      })
    }, DEBOUNCE_MS))
  }

  // Erst lauschen, dann einlesen: was während des Einlesens passiert, wird danach nachgeholt.
  const watcher = fs.watch(root, { recursive: true, persistent: true }, (_type, filename) => {
    if (closed || !filename) return
    const rel = path.normalize(filename.toString())
    if (!rel || rel === '.' || isIgnoredVaultPath(rel)) return
    if (!scanned) {
      early.add(rel)
      return
    }
    schedule(rel)
  })
  watcher.on('error', (error) => {
    console.error('[vault-watcher] Überwachung meldet Fehler:', error)
  })

  const ready = scanDir('', false).then(() => {
    scanned = true
    for (const rel of early) schedule(rel)
    early.clear()
  })

  return {
    ready,
    close(): void {
      closed = true
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
      early.clear()
      known.clear()
      watcher.close()
    }
  }
}
