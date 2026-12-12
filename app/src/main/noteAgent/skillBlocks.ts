// Feste Blöcke eines Skills (seit 23.11.2026).
//
// Manche Skills verlangen lange, unveränderliche HTML-Teile — beim Veranstaltungsjournal ein
// Stil-Block und ein Broschüren-Block, zusammen gut 8 000 Zeichen. Bisher musste das Modell
// sie wörtlich abschreiben. Ein lokales Modell brauchte dafür länger als die Zeitgrenze eines
// Aufrufs (qwen3.8:27b-mlx, 23 Token/s: Abbruch nach 10 Minuten, keine Datei), und jeder
// Abschreibfehler bricht das Layout ohne Fehlermeldung.
//
// Jetzt markiert der Skill solche Teile in der SKILL.md als benannten Block:
//
//   ```html skill-block=journal-stil
//   <style>…</style>
//   ```
//
// Das Modell schreibt an die Stelle nur [[skill-block:journal-stil]], write_html setzt den
// Wortlaut aus der SKILL.md ein. Der Block bleibt in der einen Datei — das trägt auch der
// Katalog, der keine Zusatzdateien kennt.

const BLOCK_RE = /^```[a-z]*[ \t]+skill-block=([a-z0-9][a-z0-9-]{0,59})[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/gm
// Backticks um den Platzhalter mitnehmen: Die SKILL.md zeigt ihn als Code, Modelle kopieren das mit.
const TOKEN_RE = /`?\[\[\s*skill-block\s*:\s*([^\]\s]+)\s*\]\]`?/gi

/** Benannte Blöcke aus dem UNGEKÜRZTEN Anleitungstext eines Skills. */
export function parseSkillBlocks(body: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const m of body.matchAll(BLOCK_RE)) {
    if (!out.has(m[1])) out.set(m[1], m[2])
  }
  return out
}

export interface SkillBlockResult {
  html: string
  /** Eingesetzte Blöcke, je Name einmal. */
  used: string[]
  /** Platzhalter, zu denen es keinen Block gibt. */
  unknown: string[]
}

/** Ersetzt [[skill-block:name]] durch den Wortlaut des Blocks. */
export function applySkillBlocks(html: string, blocks: Map<string, string> | undefined): SkillBlockResult {
  const used = new Set<string>()
  const unknown = new Set<string>()
  const out = html.replace(TOKEN_RE, (whole, rawName: string) => {
    const name = rawName.toLowerCase()
    const block = blocks?.get(name)
    if (block === undefined) { unknown.add(rawName); return whole }
    used.add(name)
    return block
  })
  return { html: out, used: [...used], unknown: [...unknown] }
}

// Mindestzahl verschiedener Klassen des Blocks, die die Seite benutzen muss, damit der Block
// als „gehört zu dieser Seite“ gilt. Eine einzelne Allerweltsklasse (`box`, `zwei`) reicht nicht.
const MIN_SHARED_CLASSES = 3

// Nur Klassen aus den Stilregeln des Blocks. Der ganze Blocktext enthielte auch Skript-Zugriffe
// (`.length`, `.forEach`), die wie Klassen aussehen (agy F08).
function classesDefinedIn(block: string): Set<string> {
  const out = new Set<string>()
  for (const style of block.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    for (const m of style[1].matchAll(/\.([a-zA-Z][\w-]*)/g)) out.add(m[1])
  }
  return out
}

function classesUsedIn(html: string): Set<string> {
  const out = new Set<string>()
  for (const m of html.matchAll(/\bclass\s*=\s*["']([^"']*)["']/gi)) {
    for (const c of m[1].split(/\s+/)) if (c) out.add(c)
  }
  return out
}

export interface MissingBlockResult {
  html: string
  /** Blöcke, die die App ohne Platzhalter ergänzt hat. */
  added: string[]
}

/**
 * Ergänzt einen festen Block, dessen Platzhalter das Modell weggelassen hat (seit 11.12.2026).
 *
 * Anlass: Beim ersten echten Lauf des Skills „Cheat-Sheet“ schrieb das Modell alle Seiten mit den
 * richtigen Klassen, aber ohne die Zeile `[[skill-block:cheatsheet]]`. Die Seite kam als nackter
 * Fließtext heraus, und niemand meldete etwas — ein fehlender Platzhalter ist kein Fehler.
 *
 * Ergänzt wird nur, was erkennbar zur Seite gehört: der Block wurde in diesem Lauf gelesen, die
 * Seite gestaltet dessen Klassen nicht selbst (sonst hat das Modell abgeschrieben, und der Block
 * stünde doppelt da), und sie benutzt mindestens drei Klassen, die der Block gestaltet. Ein Block, der
 * mit `<style` beginnt, kommt an den Anfang, jeder andere ans Ende.
 */
export function addMissingSkillBlocks(
  original: string,
  applied: SkillBlockResult,
  blocks: Map<string, string> | undefined
): MissingBlockResult {
  if (!blocks || blocks.size === 0) return { html: applied.html, added: [] }
  const used = classesUsedIn(original)
  // Bringt die Seite einen eigenen Stil mit, zählt nur, ob er den Block ersetzt: eine einzelne
  // Hilfsregel des Modells darf die Ergänzung nicht verhindern (agy F08).
  const ownStyle = classesDefinedIn(original)
  const head: string[] = []
  const tail: string[] = []
  const added: string[] = []
  for (const [name, block] of blocks) {
    if (applied.used.includes(name)) continue
    let shared = 0
    let copied = 0
    for (const c of classesDefinedIn(block)) {
      if (used.has(c)) shared++
      if (ownStyle.has(c)) copied++
    }
    if (shared < MIN_SHARED_CLASSES || copied >= MIN_SHARED_CLASSES) continue
    ;(/^\s*<style[\s>]/i.test(block) ? head : tail).push(block)
    added.push(name)
  }
  if (added.length === 0) return { html: applied.html, added }
  return { html: [...head, applied.html, ...tail].join('\n'), added }
}
