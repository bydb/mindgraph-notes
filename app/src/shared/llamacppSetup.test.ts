import { describe, it, expect } from 'vitest'
import { execFileSync } from 'child_process'
import { recommendLocalSetup, llamacppServeArgs, llamacppStartScript, llamacppSetupStep, classifyLlamaCppProbe, shellQuote, LLAMACPP_MODEL_ALIAS, LLAMACPP_CONTEXT_MAX, llamacppContextFor, llamacppContextSteps, llamacppCommandLine, isOwnLlamaCppProcess, isOwnLlamaCppScript, llamacppLinuxStartScript, llamacppLinuxBuildFor, linuxQwen4Fits, llamacppSetupSupported, ollamaModelsToRelease, llamacppChosenState, LLAMACPP_LINUX_PACKAGES, LLAMACPP_TAG, LINUX_TERMINALS } from './llamacppSetup'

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

describe('ollamaModelsToRelease', () => {
  it('gibt Textmodelle frei, lässt Einbettungs- und Bewertungsmodelle geladen', () => {
    expect(ollamaModelsToRelease(['qwen3.8:27b-mlx', 'bge-m3:latest', 'nomic-embed-text', 'qwen3.5:4b']))
      .toEqual(['qwen3.8:27b-mlx', 'qwen3.5:4b'])
  })
  it('nichts geladen, leere Namen und Doppelte', () => {
    expect(ollamaModelsToRelease([])).toEqual([])
    expect(ollamaModelsToRelease(['', 'qwen3.5:4b', 'qwen3.5:4b'])).toEqual(['qwen3.5:4b'])
  })
  it('das eingestellte Suchmodell bleibt, auch wenn sein Name nichts verrät', () => {
    expect(ollamaModelsToRelease(['mein-suchmodell:latest', 'qwen3.8:27b-mlx'], ['mein-suchmodell'])).toEqual(['qwen3.8:27b-mlx'])
    expect(ollamaModelsToRelease(['multilingual-e5-large', 'snowflake-arctic-embed2', 'bge-reranker-v2-m3', 'paraphrase-multilingual', 'dengcao/Qwen3-Reranker-0.6B:Q8_0', 'qwen3_reranker'])).toEqual([])
  })
  it('Textmodelle mit zufällig passenden Buchstaben werden freigegeben', () => {
    const text = ['longterm:7b', 'ragtest', 'bigtext', 'nomic-gpt4all', 'glm-ocr:latest']
    expect(ollamaModelsToRelease(text)).toEqual(text)
  })
})

describe('llamacppChosenState', () => {
  it('nur unser Modell gilt als verbunden', () => {
    expect(llamacppChosenState({ reachable: true, models: [LLAMACPP_MODEL_ALIAS] })).toBe('up')
    expect(llamacppChosenState({ reachable: true, models: ['anderes-modell'] })).toBe('other-model')
    expect(llamacppChosenState({ reachable: true, models: [] })).toBe('other-model')
  })
  it('laden, fremdes Programm und aus sind drei verschiedene Zustände', () => {
    expect(llamacppChosenState({ reachable: false, models: [], loading: true })).toBe('loading')
    expect(llamacppChosenState({ reachable: false, models: [], foreign: true })).toBe('port-busy')
    expect(llamacppChosenState({ reachable: false, models: [] })).toBe('down')
    expect(llamacppChosenState(classifyLlamaCppProbe(503, '{"error":{"message":"Loading model"}}'))).toBe('loading')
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

// Kontextfenster über den Regler (13.12.2026): feste Stufen, gemessene Obergrenze, nur der eigene Server.
describe('Kontextfenster des llama.cpp-Servers', () => {
  const plan = { variant: 'UD-IQ4_XS' as const, downloadGb: 32, measured: true }
  const ctxOf = (args: string[]) => args[args.indexOf('-c') + 1]

  it('ohne Angabe bleibt es beim Standard von 32 768', () => {
    expect(ctxOf(llamacppServeArgs(plan))).toBe('32768')
    expect(llamacppStartScript(plan)).toContain(' -c 32768 ')
  })

  it('die Einstellung landet als feste Stufe im Start', () => {
    expect(ctxOf(llamacppServeArgs(plan, 65_536))).toBe('65536')
    expect(llamacppStartScript(plan, 65_536)).toContain(' -c 65536 ')
    expect(llamacppCommandLine(plan, 49_152)).toContain(' -c 49152 ')
    // Zwischenwerte rasten auf die Stufe darunter.
    expect(llamacppContextFor(60_000)).toBe(49_152)
  })

  it('nie über der gemessenen Obergrenze — 131 072 scheiterte an jeder Anfrage', () => {
    expect(LLAMACPP_CONTEXT_MAX).toBe(65_536)
    expect(llamacppContextFor(131_072)).toBe(65_536)
    expect(llamacppContextFor(262_144)).toBe(65_536)
    expect(llamacppContextSteps()).toEqual([32_768, 49_152, 65_536])
  })

  it('Unbrauchbares wird zum Standard, nichts davon erreicht die Befehlszeile', () => {
    for (const bad of [undefined, null, 'viel', -5, 0, NaN, Infinity, '65536; rm -rf ~', { n: 1 }]) {
      expect(llamacppContextFor(bad)).toBe(32_768)
      expect(ctxOf(llamacppServeArgs(plan, bad))).toBe('32768')
    }
  })
})

describe('nur der eigene Server wird für einen Neustart beendet', () => {
  it('erkennt den von der App gestarteten Server', () => {
    expect(isOwnLlamaCppProcess('/opt/homebrew/bin/llama-server -hf unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS --alias qwen4-35b-a3b --load-mode mmap -c 32768 --port 8080')).toBe(true)
    expect(isOwnLlamaCppProcess('/Users/x/Library/Application Support/MindGraph Notes/llamacpp/llama/b12977/bin/llama-server -hf a:b --alias qwen4-35b-a3b')).toBe(true) // von der App geladenes Programm, Pfad mit Leerzeichen
    expect(isOwnLlamaCppProcess('llama-server --alias qwen4-35b-a3b')).toBe(true)
  })

  it('lässt fremde Programme und fremde llama-server in Ruhe', () => {
    expect(isOwnLlamaCppProcess('/opt/homebrew/bin/llama-server -m /models/anderes.gguf --port 8080')).toBe(false)
    expect(isOwnLlamaCppProcess('/opt/homebrew/bin/llama-server --alias anderes-modell')).toBe(false)
    expect(isOwnLlamaCppProcess('python -m polystrata serve --alias qwen4-35b-a3b')).toBe(false)
    expect(isOwnLlamaCppProcess('/usr/bin/nicht-llama-server-x --alias qwen4-35b-a3b')).toBe(false)
    expect(isOwnLlamaCppProcess('')).toBe(false)
  })

  it('erkennt das eigene Startskript, das den Server sonst neu startet', () => {
    expect(isOwnLlamaCppScript('/bin/bash /Users/x/Library/Application Support/MindGraph Notes/llamacpp/MindGraph-llama-cpp-starten.command')).toBe(true)
    expect(isOwnLlamaCppScript('/bin/bash /Users/x/anderes.command')).toBe(false)
    expect(isOwnLlamaCppScript('-zsh')).toBe(false)
  })
})

describe('Linux mit NVIDIA-Karte', () => {
  const MIB = 1024 ** 2
  const linux = (vramMib: number, ramGb: number, driverVersion = '580.95.05') =>
    recommendLocalSetup({ platform: 'linux', arch: 'x64', totalRamBytes: ramGb * GB, gpu: { name: 'NVIDIA GeForce RTX', vramBytes: vramMib * MIB, driverVersion } })

  it('empfiehlt Qwen 4 über llama.cpp ab 12 GB Karte mit 32 GB Arbeitsspeicher, als nicht gemessen', () => {
    const rec = linux(16376, 31.2)
    expect(rec).toMatchObject({ runtime: 'llamacpp', plan: { variant: 'UD-IQ4_XS', measured: false, linuxBuild: 'cuda-13.5' } })
  })

  it('24-GB-Karte genügt auch mit 16 GB Arbeitsspeicher; 16-GB-Karte dann nicht', () => {
    expect(linux(24564, 15.5).runtime).toBe('llamacpp')
    expect(linux(16376, 15.5)).toMatchObject({ runtime: 'ollama', reason: 'linux-small' })
    // RTX 3500 Ada (12 GB): mit 32 GB Arbeitsspeicher ja, mit 16 GB nicht.
    expect(linux(12282, 31.2).runtime).toBe('llamacpp')
    expect(linux(12282, 15.5)).toMatchObject({ runtime: 'ollama', reason: 'linux-small' })
    expect(linux(8188, 64)).toMatchObject({ runtime: 'ollama', reason: 'linux-small' })
    expect(linuxQwen4Fits(8 * 1024 * MIB, 64 * GB)).toBe(false)
  })

  it('wählt das Paket nach dem Treiber und lehnt alte oder unlesbare Treiber ab', () => {
    expect(llamacppLinuxBuildFor('580.65.06')).toBe('cuda-13.5')
    expect(llamacppLinuxBuildFor('570.133')).toBe('cuda-12.8')
    expect(llamacppLinuxBuildFor('535.183.01')).toBe('cuda-12.8')
    expect(llamacppLinuxBuildFor('470.256')).toBe(null)
    expect(llamacppLinuxBuildFor('')).toBe(null)
    expect(linux(24564, 64, '470.256')).toMatchObject({ runtime: 'ollama', reason: 'linux-driver' })
  })

  it('ohne Karte, auf ARM und ohne Angabe bleibt es bei Ollama', () => {
    expect(recommendLocalSetup({ platform: 'linux', arch: 'x64', totalRamBytes: 64 * GB, gpu: null })).toMatchObject({ runtime: 'ollama', reason: 'other' })
    expect(recommendLocalSetup({ platform: 'linux', arch: 'arm64', totalRamBytes: 64 * GB, gpu: { name: 'x', vramBytes: 24564 * MIB, driverVersion: '580.1' } })).toMatchObject({ runtime: 'ollama', reason: 'other' })
  })

  it('das Skript lädt beide Pakete des festen Stands mit Prüfsumme und nimmt nie ein Programm aus dem Suchpfad', () => {
    for (const build of ['cuda-13.5', 'cuda-12.8'] as const) {
      const script = llamacppLinuxStartScript({ variant: 'UD-IQ4_XS', downloadGb: 32, measured: false, linuxBuild: build }, 65_536)
      const pkg = LLAMACPP_LINUX_PACKAGES[build]
      for (const part of [pkg.program, pkg.runtime]) {
        expect(part.file).toContain(LLAMACPP_TAG)
        expect(part.file).toContain(`ubuntu-${build}-x64`)
        expect(part.sha256).toMatch(/^[0-9a-f]{64}$/)
        expect(script).toContain(`load "${part.file}" "${part.sha256}"`)
      }
      expect(script).toContain(`llama/${LLAMACPP_TAG}-${build}`)
      expect(script).toContain('sha256sum -c')
      // In der Vorlage muss der Rückstrich doppelt stehen, sonst endet `find -exec` nicht (Syntaxfehler im Skript).
      expect(script).toContain(String.raw`-exec dirname {} \; |`)
      expect(script).toContain(' -c 65536 ')
      expect(script).toContain('--host 127.0.0.1')
      expect(script).not.toContain('/opt/homebrew')
      expect(script).not.toContain('command -v llama-server')
    }
  })

  it('ohne Linux-Paket im Plan gibt es kein Skript', () => {
    expect(() => llamacppLinuxStartScript({ variant: 'UD-IQ4_XS', downloadGb: 32, measured: true })).toThrow()
  })

  it('erkennt das Linux-Startskript als eigenes und kennt die Plattformen', () => {
    expect(isOwnLlamaCppScript('/bin/bash /home/x/.config/MindGraph Notes/llamacpp/MindGraph-llama-cpp-starten.sh')).toBe(true)
    expect(isOwnLlamaCppScript('/usr/bin/bash /home/x/.config/MindGraph Notes/llamacpp/MindGraph-llama-cpp-starten.sh')).toBe(true)
    expect(isOwnLlamaCppProcess(`/home/x/.config/MindGraph Notes/llamacpp/llama/${LLAMACPP_TAG}-cuda-13.5/llama-${LLAMACPP_TAG}/llama-server -hf a:b --alias ${LLAMACPP_MODEL_ALIAS} -c 32768`)).toBe(true)
    expect(llamacppSetupSupported('linux')).toBe(true)
    expect(llamacppSetupSupported('win32')).toBe(false)
    expect(LINUX_TERMINALS[0].args('/a b/s.sh')).toEqual(['-e', '/bin/bash', '/a b/s.sh'])
  })
})
