import { describe, it, expect } from 'vitest'
import { recommendLocalSetup, llamacppServeArgs, llamacppStartScript, LLAMACPP_MODEL_ALIAS } from './llamacppSetup'

const GB = 1024 ** 3
const mac = (gb: number) => recommendLocalSetup({ platform: 'darwin', arch: 'arm64', totalRamBytes: gb * GB })

describe('recommendLocalSetup', () => {
  it('empfiehlt auf 32 GB die gemessene kleinere Fassung', () => {
    const r = mac(32)
    expect(r.runtime).toBe('llamacpp')
    if (r.runtime === 'llamacpp') expect(r.plan).toMatchObject({ variant: 'UD-IQ4_XS', measured: true })
  })

  it('kennzeichnet die größere Fassung ab 48 GB als nicht selbst gemessen', () => {
    const r = mac(64)
    if (r.runtime !== 'llamacpp') throw new Error('llama.cpp erwartet')
    expect(r.plan).toMatchObject({ variant: 'UD-Q4_K_XL', measured: false })
  })

  it('bleibt unter 32 GB bei Ollama mit kleinem Modell', () => {
    expect(mac(24)).toMatchObject({ runtime: 'ollama', model: null })
    expect(mac(8)).toMatchObject({ runtime: 'ollama', model: 'qwen3.5:4b' })
  })

  it('schickt Windows zu PolyStrata und Intel-Macs zu Ollama', () => {
    expect(recommendLocalSetup({ platform: 'win32', arch: 'x64', totalRamBytes: 16 * GB }).runtime).toBe('polystrata')
    expect(recommendLocalSetup({ platform: 'darwin', arch: 'x64', totalRamBytes: 64 * GB }).runtime).toBe('ollama')
    expect(recommendLocalSetup({ platform: 'linux', arch: 'x64', totalRamBytes: 32 * GB }).runtime).toBe('ollama')
  })
})

describe('llama.cpp-Start', () => {
  const plan = { variant: 'UD-IQ4_XS', downloadGb: 32, measured: true } as const

  it('lauscht nur lokal und meldet den festen Modellnamen', () => {
    const args = llamacppServeArgs(plan)
    expect(args.slice(args.indexOf('--host'), args.indexOf('--host') + 2)).toEqual(['--host', '127.0.0.1'])
    expect(args).toContain(LLAMACPP_MODEL_ALIAS)
    expect(args).toContain('unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS')
  })

  it('baut ein Skript, das ohne Homebrew auskommt und das Programmpaket prüft', () => {
    const script = llamacppStartScript(plan)
    expect(script.startsWith('#!/bin/bash\n')).toBe(true)
    expect(script).not.toContain('brew install')
    expect(script).toContain('releases/download/b12977/llama-b12977-bin-macos-arm64.tar.gz')
    expect(script).toContain('shasum -a 256 -c')
    expect(script).toContain('3eca6041c3a4e1a42c56136c34b88c55f5dc52028b8947f3e688548de1d7b1c9')
    expect(script).toContain('--port 8080')
  })
})
