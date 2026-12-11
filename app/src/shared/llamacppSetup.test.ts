import { describe, it, expect } from 'vitest'
import { execFileSync } from 'child_process'
import { recommendLocalSetup, llamacppServeArgs, llamacppStartScript, llamacppSetupStep, classifyLlamaCppProbe, shellQuote, LLAMACPP_MODEL_ALIAS } from './llamacppSetup'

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

describe('Startskript (agy F01/F02)', () => {
  const script = llamacppStartScript({ variant: 'UD-IQ4_XS', downloadGb: 32, measured: true })

  it('nimmt nur die festen Homebrew-Orte, nicht den ganzen Suchpfad', () => {
    expect(script).not.toContain('command -v llama-server')
    expect(script).toContain('for P in /opt/homebrew/bin/llama-server /usr/local/bin/llama-server; do')
  })

  it('entpackt je Stand in einen eigenen Ordner, über einen Zwischenordner', () => {
    expect(script).toContain('LOCAL="$HERE/llama/b12977"')
    expect(script).toContain('mv "$TMP" "$LOCAL"')
    expect(script).not.toContain('-C "$HERE/llama"')
  })

  it.skipIf(process.platform === 'win32')('ist gültiges Bash', () => {
    expect(() => execFileSync('/bin/bash', ['-n'], { input: script })).not.toThrow()
  })

  it('setzt verdächtige Angaben in Anführungszeichen', () => {
    expect(shellQuote('--port')).toBe('--port')
    expect(shellQuote('unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS')).toBe('unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS')
    expect(shellQuote('a b')).toBe("'a b'")
    expect(shellQuote('*')).toBe("'*'")
    expect(shellQuote("it's; rm -rf ~")).toBe("'it'\\''s; rm -rf ~'")
  })
})

describe('llamacppSetupStep', () => {
  it('startet nur, wenn auf dem Port nichts antwortet', () => {
    expect(llamacppSetupStep({ reachable: false, models: [] })).toBe('start')
    expect(llamacppSetupStep({ reachable: false, models: [], loading: true })).toBe('loading')
    expect(llamacppSetupStep({ reachable: true, models: [LLAMACPP_MODEL_ALIAS] })).toBe('connected')
  })
  it('hält ein fremdes Programm auf dem Port nicht für den eigenen Server', () => {
    expect(llamacppSetupStep({ reachable: true, models: ['inkling-2-mini'] })).toBe('foreign')
    expect(llamacppSetupStep({ reachable: true, models: [] })).toBe('foreign')
  })
})

describe('classifyLlamaCppProbe (agy F18)', () => {
  it('erkennt den ladenden und den bereiten llama.cpp-Server', () => {
    expect(classifyLlamaCppProbe(503, '{"error":{"message":"Loading model","type":"unavailable_error","code":503}}')).toEqual({ reachable: false, models: [], loading: true })
    expect(classifyLlamaCppProbe(200, JSON.stringify({ data: [{ id: LLAMACPP_MODEL_ALIAS }] }))).toEqual({ reachable: true, models: [LLAMACPP_MODEL_ALIAS] })
  })
  it('hält ein fremdes Programm auf dem Port nicht für den ladenden Server', () => {
    for (const [status, text] of [[503, '<html>Wartung</html>'], [200, '<html>hallo</html>'], [200, '{"ok":true}'], [404, 'not found'], [401, '']] as const) {
      const server = classifyLlamaCppProbe(status, text)
      expect(server).toEqual({ reachable: false, models: [], foreign: true })
      expect(llamacppSetupStep(server)).toBe('foreign')
    }
  })
})

describe('Startskript: Altbestand und Paketprüfung (agy F20)', () => {
  const script = llamacppStartScript({ variant: 'UD-IQ4_XS', downloadGb: 32, measured: true })
  it('verwendet den Altbestand aus 1.4.26 weiter, solange der Stand derselbe ist', () => {
    expect(script).toContain('Altbestand aus 1.4.26')
    expect(script).toContain('find "$HERE/llama" -name llama-server')
  })
  it('legt ein Paket ohne Programm nicht ab', () => {
    expect(script.indexOf('find "$TMP" -name llama-server')).toBeGreaterThan(0)
    expect(script.indexOf('find "$TMP" -name llama-server')).toBeLessThan(script.indexOf('mv "$TMP" "$LOCAL"'))
  })
})
