#!/usr/bin/env node
// Führt die latest-mac.yml der beiden macOS-Builds (arm64 + x64) zu einer zusammen.
//
// Jeder Build schreibt eine latest-mac.yml, die NUR seine eigenen Dateien nennt.
// Bis 1.4.17 wurde nur die arm64-Fassung hochgeladen; electron-updater filtert auf
// Intel-Macs alle arm64-Dateien heraus → nichts blieb übrig, Intel-Macs bekamen nie
// ein automatisches Update. Diese Datei braucht beide Listen.
//
// Aufruf: node merge-latest-mac.mjs <arm64.yml> <x64.yml> <ziel.yml>
// Bewusst ohne YAML-Bibliothek: das Format von electron-builder ist fest und flach.
import { readFileSync, writeFileSync } from 'node:fs'

const [armPath, x64Path, outPath] = process.argv.slice(2)
if (!armPath || !x64Path || !outPath) {
  console.error('Aufruf: merge-latest-mac.mjs <arm64.yml> <x64.yml> <ziel.yml>')
  process.exit(2)
}

function parse(text, label) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const version = lines.find((l) => l.startsWith('version: '))
  const filesStart = lines.indexOf('files:')
  if (!version || filesStart < 0) throw new Error(`${label}: version oder files fehlt`)
  let end = filesStart + 1
  while (end < lines.length && lines[end].startsWith('  ')) end++
  const entries = lines.slice(filesStart + 1, end)
  if (!entries.some((l) => l.startsWith('  - url: '))) throw new Error(`${label}: keine Dateien`)
  return { lines, version, filesStart, end, entries }
}

const arm = parse(readFileSync(armPath, 'utf8'), 'arm64')
const x64 = parse(readFileSync(x64Path, 'utf8'), 'x64')
if (arm.version !== x64.version) {
  throw new Error(`Versionen weichen ab: ${arm.version} / ${x64.version}`)
}
const urls = (p) => p.entries.filter((l) => l.startsWith('  - url: ')).map((l) => l.slice(9))
if (!urls(arm).every((u) => u.includes('arm64'))) throw new Error('arm64-Liste enthält fremde Dateien')
if (urls(x64).some((u) => u.includes('arm64'))) throw new Error('x64-Liste enthält arm64-Dateien')

// arm64-Datei als Grundlage (path/sha512/releaseDate bleiben), x64-Einträge anhängen.
const merged = [
  ...arm.lines.slice(0, arm.end),
  ...x64.entries,
  ...arm.lines.slice(arm.end),
]
writeFileSync(outPath, merged.join('\n'))
console.log(`latest-mac.yml zusammengeführt: ${[...urls(arm), ...urls(x64)].join(', ')}`)
