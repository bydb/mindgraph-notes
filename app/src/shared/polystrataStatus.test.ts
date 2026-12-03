import { describe, it, expect } from 'vitest'
import {
  combinePolystrataStatus, contextMismatch, healthFromResponse, needsSmiFallback, parsePolystrataHealth, parsePolystrataStatus, safeLabel, safePort
} from './polystrataStatus'

const MIB = 1024 ** 2
const GIB = 1024 ** 3

// Aufbau laut PolyStrata v0.2.20-poly.9 (terminal/serve/server.py), siehe docs/codex-collab/polystrata-agent-karten.md.
const health = { status: 'ok', max_context: 32768, model: 'inkling-2-mini-iq3_s', images: false, api_key: false, loaded: true, service: 'strata' }
const status = {
  service: 'strata', model: 'inkling-2-mini-iq3_s', loaded: true, cache_max_tokens: 32768,
  context: { native: 32768, max_positions: 32768 }, vram: { elastic: false },
  machine: { gpu: { name: 'NVIDIA GeForce RTX 4080', used_mib: 14123, total_mib: 16376 }, ram: { used_gib: 10.4, total_gib: 15.8 } }
}

describe('parsePolystrataHealth', () => {
  it('liest Dienst, Ladezustand, Fenster und Schlüssel', () => {
    expect(parsePolystrataHealth(health)).toEqual({ isStrata: true, loaded: true, context: 32768, apiKey: false, model: 'inkling-2-mini-iq3_s' })
  })
  it('erkennt fremde Dienste auf dem Port', () => {
    expect(parsePolystrataHealth({ status: 'ok' })?.isStrata).toBe(false)
    expect(parsePolystrataHealth('ok')).toBeNull()
    expect(parsePolystrataHealth([1])).toBeNull()
  })
  it('wertet Fenster 0 (vor dem ersten Laden) nicht als 0 Token', () => {
    expect(parsePolystrataHealth({ ...health, max_context: 0, loaded: false })?.context).toBeNull()
  })
})

describe('parsePolystrataStatus', () => {
  it('liest Speicher der Karte und Arbeitsspeicher', () => {
    const s = parsePolystrataStatus(status)!
    expect(s.gpu).toEqual({ usedBytes: 14123 * MIB, totalBytes: 16376 * MIB })
    expect(s.ram?.totalBytes).toBe(Math.round(15.8 * GIB))
    expect(s.context).toBe(32768)
    expect(s.gpuName).toBe('NVIDIA GeForce RTX 4080')
  })
  it('lässt fehlende oder unsinnige Speicherwerte weg (erste Sekunde nach dem Start)', () => {
    const s = parsePolystrataStatus({ ...status, machine: { gpu: { name: 'x', used_mib: null, total_mib: null }, ram: { used_gib: 1, total_gib: 0 } } })!
    expect(s.gpu).toBeNull()
    expect(s.ram).toBeNull()
  })
  it('begrenzt Belegung auf die Gesamtgröße', () => {
    const s = parsePolystrataStatus({ ...status, machine: { gpu: { used_mib: 20000, total_mib: 16376 } } })!
    expect(s.gpu?.usedBytes).toBe(16376 * MIB)
  })
  it('nimmt nichts von fremden Diensten an', () => {
    expect(parsePolystrataStatus({ ...status, service: 'other' })).toBeNull()
  })
})

describe('safeLabel', () => {
  it('entfernt Steuerzeichen und kürzt', () => {
    expect(safeLabel('a\u0000b\nc')).toBe('a b c')
    expect(safeLabel('x'.repeat(100), 10)).toHaveLength(10)
    expect(safeLabel(5)).toBeNull()
    expect(safeLabel('   ')).toBeNull()
  })
})

describe('combinePolystrataStatus', () => {
  const h = parsePolystrataHealth(health)
  const s = parsePolystrataStatus(status)
  it('offline ohne /health', () => {
    expect(combinePolystrataStatus({ port: 8080, health: null, status: null, smi: null, osRam: null }).state).toBe('offline')
  })
  it('fremder Dienst', () => {
    expect(combinePolystrataStatus({ port: 8080, health: { ...h!, isStrata: false }, status: null, smi: null, osRam: null }).state).toBe('foreign')
  })
  it('bereit mit Serverwerten; nvidia-smi bleibt ungenutzt', () => {
    const r = combinePolystrataStatus({ port: 8081, health: h, status: s, smi: { usedBytes: 1, totalBytes: 2, gpus: 2 }, osRam: null })
    expect(r).toMatchObject({ state: 'ready', port: 8081, context: 32768, gpuSource: 'server', gpuCount: null, needsKey: false })
  })
  it('lädt noch: loaded false', () => {
    const r = combinePolystrataStatus({ port: 8080, health: { ...h!, loaded: false, context: null }, status: null, smi: null, osRam: null })
    expect(r.state).toBe('loading')
  })
  it('mit Schlüssel: Fenster aus /health, Speicher aus nvidia-smi', () => {
    const r = combinePolystrataStatus({ port: 8080, health: { ...h!, apiKey: true }, status: null, smi: { usedBytes: 5, totalBytes: 10, gpus: 1 }, osRam: null })
    expect(r).toMatchObject({ state: 'ready', needsKey: true, context: 32768, gpuSource: 'nvidia-smi', gpuCount: 1 })
  })
})

describe('needsSmiFallback', () => {
  it('nur bei PolyStrata ohne eigenen Grafikspeicherwert', () => {
    const h = parsePolystrataHealth(health)
    expect(needsSmiFallback(h, parsePolystrataStatus(status))).toBe(false)
    expect(needsSmiFallback(h, null)).toBe(true)
    expect(needsSmiFallback(null, null)).toBe(false)
    expect(needsSmiFallback({ ...h!, isStrata: false }, null)).toBe(false)
  })
  it('nicht, solange das Modell noch lädt (agy G04)', () => {
    const h = parsePolystrataHealth(health)!
    expect(needsSmiFallback({ ...h, loaded: false }, null)).toBe(false)
    expect(needsSmiFallback({ ...h, loaded: null, context: null }, null)).toBe(false)
  })
})

describe('healthFromResponse (agy G01)', () => {
  it('keine Verbindung heißt offline', () => {
    expect(healthFromResponse({ reached: false })).toBeNull()
  })
  it('404, HTML oder fremdes JSON heißt fremder Dienst', () => {
    expect(healthFromResponse({ reached: true, ok: false, json: null })?.isStrata).toBe(false)
    expect(healthFromResponse({ reached: true, ok: true, json: null })?.isStrata).toBe(false)
    expect(healthFromResponse({ reached: true, ok: true, json: { status: 'ok' } })?.isStrata).toBe(false)
    const r = combinePolystrataStatus({ port: 8080, health: healthFromResponse({ reached: true, ok: false, json: null }), status: null, smi: null, osRam: null })
    expect(r.state).toBe('foreign')
  })
  it('PolyStrata wird erkannt', () => {
    expect(healthFromResponse({ reached: true, ok: true, json: health })?.isStrata).toBe(true)
  })
})

describe('contextMismatch / safePort', () => {
  it('meldet kleineres und größeres Fenster', () => {
    expect(contextMismatch(8192)).toBe('smaller')
    expect(contextMismatch(65536)).toBe('larger')
    expect(contextMismatch(32768)).toBeNull()
    expect(contextMismatch(null)).toBeNull()
  })
  it('lässt nur gültige Ports durch', () => {
    expect(safePort(8081, 8080)).toBe(8081)
    expect(safePort('8081', 8080)).toBe(8080)
    expect(safePort(0, 8080)).toBe(8080)
    expect(safePort(70000, 8080)).toBe(8080)
    expect(safePort(80.5, 8080)).toBe(8080)
  })
})
