import { describe, expect, it } from 'vitest'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { findRunImage, loadSchaubildImages, schaubildImageNames, schaubildImageSize, SCHAUBILD_IMAGE } from './schaubildImages'
import type { AgentRun } from './runRegistry'
import type { SchaubildImage } from '../../shared/excalidrawSchaubild'

type Entry = { kind: string; suggestedName: string; stagingPath: string }
const runWith = (entries: Entry[]): AgentRun => ({ results: new Map(entries.map((e, i) => [`r${i}`, e])) }) as unknown as AgentRun
const fake = async (bytes: Buffer): Promise<SchaubildImage> => ({ id: `id-${bytes.toString()}`, mimeType: 'image/jpeg', dataURL: 'data:image/jpeg;base64,x', width: 4, height: 3 })

describe('Schaubild-Bilder', () => {
  it('verkleinert auf die lange Kante und vergrößert nie', () => {
    expect(schaubildImageSize(2400, 1350)).toEqual({ width: 1200, height: 675 })
    expect(schaubildImageSize(1536, 2048)).toEqual({ width: 900, height: 1200 })
    expect(schaubildImageSize(800, 600)).toEqual({ width: 800, height: 600 })
  })

  it('sammelt die Bildnamen: Startfolie zuerst, jeder Name einmal, Unbrauchbares bleibt für die Prüfung der Zeichnung', () => {
    expect(schaubildImageNames(' titel.jpg ', [{ image: 'a.jpg' }, {}, { image: 'a.jpg' }, { image: 7 }, null, { image: '' }])).toEqual(['titel.jpg', 'a.jpg'])
    expect(schaubildImageNames(undefined, [])).toEqual([])
  })

  it('findet ein Bild am Namensstamm (das Modell schreibt .png, geliefert wird .jpg), die jüngste Fassung zuerst', () => {
    const run = runWith([
      { kind: 'jpg', suggestedName: 'Waage.jpg', stagingPath: '/alt' },
      { kind: 'md', suggestedName: 'waage.md', stagingPath: '/notiz' },
      { kind: 'jpg', suggestedName: 'Waage.jpg', stagingPath: '/neu' }
    ])
    expect(findRunImage(run, 'Waage.jpg')?.stagingPath).toBe('/neu')
    expect(findRunImage(run, 'waage.png')?.stagingPath).toBe('/neu')
    expect(findRunImage(run, 'tonne.jpg')).toBeNull()
  })

  it('lädt die genannten Bilder und meldet ein fehlendes mit dem, was vorhanden ist', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'schaubild-img-'))
    try {
      const file = path.join(dir, 'res-1.jpg')
      await fs.writeFile(file, 'A')
      const run = runWith([{ kind: 'jpg', suggestedName: 'waage.jpg', stagingPath: file }])
      const ok = await loadSchaubildImages(run, ['waage.png'], fake)
      expect(ok).toEqual({ 'waage.png': expect.objectContaining({ id: 'id-A', width: 4, height: 3 }) })

      const missing = await loadSchaubildImages(run, ['tonne.jpg'], fake)
      expect(missing).toMatch(/Bild "tonne\.jpg" gibt es in diesem Lauf nicht\. Vorhanden: "waage\.jpg"\..*generate_image/)
      expect(await loadSchaubildImages(runWith([]), ['tonne.jpg'], fake)).toMatch(/noch kein Bild erzeugt/)

      const broken = await loadSchaubildImages(run, ['waage.jpg'], async () => ({ error: 'lässt sich nicht als Bild lesen (nur JPEG und PNG)' }))
      expect(broken).toMatch(/Bild "waage\.jpg" lässt sich nicht als Bild lesen/)

      const many = Array.from({ length: SCHAUBILD_IMAGE.maxImages + 1 }, (_v, i) => `b${i}.jpg`)
      expect(await loadSchaubildImages(run, many, fake)).toMatch(/höchstens 9/)
    } finally {
      await fs.rm(dir, { recursive: true, force: true })
    }
  })
})
