// Bilder für das Schaubild (`write_excalidraw`, `diagram: "schaubild"`): ein im Lauf erzeugtes
// Bild wird verkleinert, neu als JPEG gepackt und als dataURL in die Zeichnung gelegt.
//
// Verkleinert wird, weil das Bild in der Zeichnung höchstens 540 px breit steht und die Bytes
// in jeder Kopie der Datei mitreisen (Sync, Backups): ein 2K-Bild brächte mehrere Megabyte in
// eine Datei, die sonst 200 KB hat. 1200 px lange Kante reichen auch beim Hineinzoomen.
//
// Die Ergebniskarte des Bildes bleibt daneben bestehen — das Schaubild liest nur. Verschwände
// die Karte beim Einbetten, fehlte das Bild, sobald das Modell das Schaubild im selben Lauf
// noch einmal korrigiert (Nutzerentscheidung offen, siehe .claude/rules/note-agent-outputs.md).

import { createHash } from 'node:crypto'
import fs from 'node:fs/promises'
import type { SchaubildImage } from '../../shared/excalidrawSchaubild'
import type { AgentRun } from './runRegistry'

export const SCHAUBILD_IMAGE = {
  /** Lange Kante nach dem Verkleinern. */
  maxEdge: 1200,
  jpegQuality: 82,
  /** Ungelesen abgewiesen: so groß liefert der Bilddienst nichts. */
  maxSourceBytes: 12 * 1024 * 1024,
  /** Startfolie plus acht Stationen. */
  maxImages: 9
} as const

/** Zielgröße: lange Kante höchstens `maxEdge`, nie vergrößern. */
export function schaubildImageSize(width: number, height: number, maxEdge: number = SCHAUBILD_IMAGE.maxEdge): { width: number; height: number } {
  const k = Math.min(1, maxEdge / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) }
}

/** Bildnamen des Aufrufs: Startfolie zuerst, dann je Station — jeder Name einmal. */
export function schaubildImageNames(cover: unknown, stations: unknown[]): string[] {
  const names: string[] = []
  for (const raw of [cover, ...stations.map(st => (st as { image?: unknown } | null)?.image)]) {
    const name = typeof raw === 'string' ? raw.trim() : ''
    if (name && !names.includes(name)) names.push(name)
  }
  return names
}

/**
 * Bild dieses Laufs zum Namen finden. Der Namensstamm genügt: das Modell schreibt gern `.png`,
 * geliefert wird `.jpg`. Bei mehreren Fassungen gleichen Namens zählt die jüngste.
 */
export function findRunImage(run: AgentRun, name: string): { stagingPath: string; suggestedName: string } | null {
  const stem = (n: string): string => n.replace(/\.[^./]+$/, '').toLowerCase()
  const images = Array.from(run.results.values()).filter(r => r.kind === 'png' || r.kind === 'jpg')
  return images.reverse().find(r => r.suggestedName === name) ?? images.find(r => stem(r.suggestedName) === stem(name)) ?? null
}

/** Verkleinern und als JPEG packen. Electrons nativeImage öffnet JPEG und PNG verlässlich. */
export async function encodeSchaubildImage(bytes: Buffer): Promise<SchaubildImage | { error: string }> {
  const { nativeImage } = await import('electron')
  const source = nativeImage.createFromBuffer(bytes)
  if (source.isEmpty()) return { error: 'lässt sich nicht als Bild lesen (nur JPEG und PNG)' }
  const { width, height } = source.getSize()
  const target = schaubildImageSize(width, height)
  const sized = target.width === width && target.height === height ? source : source.resize({ ...target, quality: 'best' })
  const jpeg = sized.toJPEG(SCHAUBILD_IMAGE.jpegQuality)
  if (jpeg.length === 0) return { error: 'ließ sich nicht verkleinern' }
  return {
    id: createHash('sha1').update(jpeg).digest('hex'),
    mimeType: 'image/jpeg',
    dataURL: `data:image/jpeg;base64,${jpeg.toString('base64')}`,
    width: target.width,
    height: target.height
  }
}

/**
 * Alle genannten Bilder laden. Gibt die Bilder nach Namen zurück — oder EINE Fehlermeldung für
 * das Modell, die nennt, welche Bilder es in diesem Lauf gibt.
 */
export async function loadSchaubildImages(
  run: AgentRun,
  names: string[],
  encode: (bytes: Buffer) => Promise<SchaubildImage | { error: string }> = encodeSchaubildImage
): Promise<Record<string, SchaubildImage> | string> {
  if (names.length > SCHAUBILD_IMAGE.maxImages) return `${names.length} verschiedene Bilder — höchstens ${SCHAUBILD_IMAGE.maxImages}.`
  const out: Record<string, SchaubildImage> = {}
  for (const name of names) {
    const staged = findRunImage(run, name)
    if (!staged) {
      const have = Array.from(run.results.values()).filter(r => r.kind === 'png' || r.kind === 'jpg').map(r => `"${r.suggestedName}"`)
      return `Bild "${name}" gibt es in diesem Lauf nicht. ${have.length > 0 ? `Vorhanden: ${have.join(', ')}.` : 'In diesem Lauf wurde noch kein Bild erzeugt.'} Erzeuge es zuerst mit generate_image und gib dann genau den Dateinamen an — oder lass "image" weg.`
    }
    try {
      const fh = await fs.open(staged.stagingPath, 'r')
      let bytes: Buffer
      try {
        const st = await fh.stat()
        if (st.size > SCHAUBILD_IMAGE.maxSourceBytes) return `Bild "${name}" ist zu groß (höchstens ${SCHAUBILD_IMAGE.maxSourceBytes / 1024 / 1024} MB).`
        bytes = await fh.readFile()
      } finally {
        await fh.close()
      }
      const img = await encode(bytes)
      if ('error' in img) return `Bild "${name}" ${img.error}. Lass "image" dort weg.`
      out[name] = img
    } catch (e) {
      return `Bild "${name}" konnte nicht gelesen werden: ${e instanceof Error ? e.message : String(e)}. Lass "image" dort weg.`
    }
  }
  return out
}
