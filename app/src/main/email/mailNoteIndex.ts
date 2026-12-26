// Findet die Notiz, die es zu einer Mail schon gibt — im ganzen Vault, nicht nur im
// eingestellten Mail-Ordner.
//
// Warum: Zwei Geräte mit verschiedenen Ordnernamen legten zu 436 Mails je zwei Notizen an, jede mit
// eigenen Aufgaben (26.12.2026). Auch eine in einen Projektordner verschobene Notiz blieb unerkannt.
import * as fs from 'fs/promises'
import * as path from 'path'

const HEAD_BYTES = 4096
/** Innerhalb eines Schwungs neuer Mails nicht jedes Mal den ganzen Vault ablaufen. */
const RESCAN_AFTER_MS = 15_000

interface VaultIndex {
  scannedAt: number
  /** relativer Pfad → Stand und Mail-Kennung */
  files: Map<string, { stamp: string; id: string | null }>
}

const indexes = new Map<string, VaultIndex>()
/** Laufende Durchläufe: gleichzeitige Anfragen warten auf denselben. */
const scans = new Map<string, Promise<VaultIndex>>()
/** Laufende Anlagen je Vault und Mail. */
const locks = new Map<string, Promise<unknown>>()

/** Suche und Anlage gehören zusammen: sonst finden zwei Anfragen nichts und legen beide an. */
export async function withMailNoteLock<T>(vaultPath: string, emailId: string, run: () => Promise<T>): Promise<T> {
  const key = `${vaultPath}\0${emailId}`
  const previous = locks.get(key) ?? Promise.resolve()
  const current = previous.catch(() => undefined).then(run)
  locks.set(key, current)
  try {
    return await current
  } finally {
    if (locks.get(key) === current) locks.delete(key)
  }
}

/** Kennung aus dem Frontmatter. Ein Treffer im Fließtext zählt nicht. */
export function readEmailId(content: string): string | null {
  const text = content.replace(/^\uFEFF/, '')
  // `(?:…\r?\n)??` lässt auch den leeren Kopf zu; ohne schließendes „---“ ist es keiner.
  const block = text.match(/^---\r?\n((?:[\s\S]*?\r?\n)??)---(?:\r?\n|$)/)
  const line = block?.[1].match(/^email-id:[ \t]*(.+?)[ \t]*\r?$/m)?.[1]
  if (!line) return null
  return line.replace(/^(["'])([\s\S]*)\1$/, '$2') || null
}

async function readHead(file: string): Promise<string> {
  const handle = await fs.open(file, 'r')
  try {
    const { bytesRead, buffer } = await handle.read(Buffer.alloc(HEAD_BYTES), 0, HEAD_BYTES, 0)
    const head = buffer.subarray(0, bytesRead).toString('utf-8')
    // Selten: Der Kopf ist länger als das gelesene Stück — dann die ganze Datei.
    return bytesRead === HEAD_BYTES && /^\uFEFF?---\r?\n/.test(head) && !/\n---(?:\r?\n|$)/.test(head)
      ? await fs.readFile(file, 'utf-8') : head
  } finally {
    await handle.close()
  }
}

async function readEntry(vaultPath: string, rel: string, known?: { stamp: string; id: string | null }) {
  const full = path.join(vaultPath, rel)
  const stat = await fs.stat(full)
  const stamp = `${stat.mtimeMs}:${stat.size}`
  return known?.stamp === stamp ? known : { stamp, id: readEmailId(await readHead(full)) }
}

async function scan(vaultPath: string, previous?: VaultIndex): Promise<VaultIndex> {
  const files: VaultIndex['files'] = new Map()
  const walk = async (relDir: string): Promise<void> => {
    let entries
    try {
      entries = await fs.readdir(path.join(vaultPath, relDir), { withFileTypes: true })
    } catch { return }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      const rel = path.join(relDir, entry.name)
      // Symlinks bewusst nicht verfolgen (weder Verzeichnis noch Datei laut Dirent).
      if (entry.isDirectory()) await walk(rel)
      else if (entry.isFile() && entry.name.endsWith('.md') && !entry.name.includes('.sync-conflict-')) {
        try {
          files.set(rel, await readEntry(vaultPath, rel, previous?.files.get(rel)))
        } catch { /* nicht lesbar oder gerade verschwunden */ }
      }
    }
  }
  await walk('')
  return { scannedAt: Date.now(), files }
}

async function refresh(vaultPath: string): Promise<VaultIndex> {
  let running = scans.get(vaultPath)
  if (!running) {
    running = scan(vaultPath, indexes.get(vaultPath)).finally(() => scans.delete(vaultPath))
    scans.set(vaultPath, running)
  }
  const index = await running
  indexes.set(vaultPath, index)
  return index
}

async function lookup(vaultPath: string, index: VaultIndex, emailId: string, preferredFolder: string): Promise<{ rel: string | null; stale: boolean }> {
  const hits = [...index.files].filter(([, v]) => v.id === emailId).map(([rel]) => rel)
    .sort((a, b) => Number(path.dirname(b) === preferredFolder) - Number(path.dirname(a) === preferredFolder) || a.localeCompare(b))
  for (const rel of hits) {
    // Der Index kann ein paar Sekunden alt sein: vor der Antwort nachsehen.
    try {
      const entry = await readEntry(vaultPath, rel, index.files.get(rel))
      index.files.set(rel, entry)
      if (entry.id === emailId) return { rel, stale: false }
    } catch { index.files.delete(rel) }
  }
  return { rel: null, stale: hits.length > 0 }
}

/** Relativer Pfad der vorhandenen Notiz oder null. Bei mehreren gewinnt die im Mail-Ordner. */
export async function findNoteForEmail(vaultPath: string, emailId: string, preferredFolder: string): Promise<string | null> {
  if (!emailId) return null
  let index = indexes.get(vaultPath)
  const isFresh = !!index && Date.now() - index.scannedAt <= RESCAN_AFTER_MS
  if (!index || !isFresh) index = await refresh(vaultPath)
  const first = await lookup(vaultPath, index, emailId, preferredFolder)
  // Der Index kannte die Notiz, aber dort liegt sie nicht mehr: verschoben oder gelöscht? Nachsehen.
  if (!first.rel && first.stale) return (await lookup(vaultPath, await refresh(vaultPath), emailId, preferredFolder)).rel
  return first.rel
}

/** Neu angelegte Notiz sofort bekannt machen, ohne neuen Durchlauf. */
export function rememberMailNote(vaultPath: string, rel: string, emailId: string): void {
  const entry = { stamp: '', id: emailId }
  indexes.get(vaultPath)?.files.set(rel, entry)
  // Ein schon laufender Durchlauf hat die Datei vielleicht noch nicht gesehen.
  scans.get(vaultPath)?.then(index => { if (!index.files.has(rel)) index.files.set(rel, entry) }, () => undefined)
}

/** Nur für Tests. */
export function resetMailNoteIndex(): void {
  indexes.clear()
}
