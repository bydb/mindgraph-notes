import { describe, it, expect } from 'vitest'
import { polystrataHardwareBlocked,
  assessPolystrata, driverMajor, installedPolystrataTag, parseNvidiaSmiGpus, parsePolystrataMarker, planFor, planForVram,
  plannedModelInstalled, polystrataCommandLine, polystrataSetupArgs, POLYSTRATA_LEGACY_TAG, POLYSTRATA_TAG,
  type PolystrataFacts
} from './polystrataSetup'

const GIB = 1024 ** 3
const MIB = 1024 ** 2

// Der Rechner aus dem Auftrag: RTX 4080 (16 GB), 16 GB Arbeitsspeicher, Windows.
const rtx4080: PolystrataFacts = {
  platform: 'win32',
  gpus: [{ name: 'NVIDIA GeForce RTX 4080', vramBytes: 16376 * MIB, driverVersion: '581.29' }],
  ramBytes: 15.8 * GIB,
  freeDiskBytes: 200 * GIB
}

const statusOf = (facts: PolystrataFacts, id: string) => assessPolystrata(facts).checks.find(c => c.id === id)

describe('polystrataHardwareBlocked', () => {
  const check = (code: string, status: 'ok' | 'warn' | 'fail' = 'fail') => ({ id: 'gpu' as const, status, code, values: {} })
  it('nur fehlende oder zu kleine Karte zählt', () => {
    expect(polystrataHardwareBlocked({ checks: [check('gpu.none')], plan: null, gpu: null })).toBe(true)
    expect(polystrataHardwareBlocked({ checks: [check('vram.small')], plan: null, gpu: null })).toBe(true)
    expect(polystrataHardwareBlocked({ checks: [check('disk.low')], plan: null, gpu: null })).toBe(false)
    expect(polystrataHardwareBlocked({ checks: [check('driver.old')], plan: null, gpu: null })).toBe(false)
    expect(polystrataHardwareBlocked({ checks: [check('gpu.found', 'ok')], plan: null, gpu: null })).toBe(false)
  })
})

describe('parseNvidiaSmiGpus', () => {
  it('liest Name, Grafikspeicher und Treiber je Karte', () => {
    expect(parseNvidiaSmiGpus('NVIDIA GeForce RTX 4080, 16376, 581.29\r\n')).toEqual([
      { name: 'NVIDIA GeForce RTX 4080', vramBytes: 16376 * MIB, driverVersion: '581.29' }
    ])
  })

  it('liest mehrere Karten und überspringt unlesbare Zeilen', () => {
    const out = 'NVIDIA GeForce RTX 4080, 16376, 581.29\nUnsinn\nNVIDIA RTX A2000, 12282, 581.29\n'
    expect(parseNvidiaSmiGpus(out)?.map(g => g.name)).toEqual(['NVIDIA GeForce RTX 4080', 'NVIDIA RTX A2000'])
  })

  it('gibt null zurück, wenn nichts Lesbares da ist', () => {
    expect(parseNvidiaSmiGpus(null)).toBeNull()
    expect(parseNvidiaSmiGpus('')).toBeNull()
    expect(parseNvidiaSmiGpus('NVIDIA-SMI has failed because it could not communicate')).toBeNull()
    expect(parseNvidiaSmiGpus('Karte, [N/A], 581.29')).toBeNull()
  })
})

describe('driverMajor', () => {
  it('nimmt die Hauptnummer', () => {
    expect(driverMajor('581.29')).toBe(581)
    expect(driverMajor('560.94')).toBe(560)
    expect(driverMajor('32.0.15.8129')).toBeNull() // Windows-Schreibweise, nicht die von nvidia-smi
    expect(driverMajor('')).toBeNull()
  })
})

describe('planForVram', () => {
  it('wählt nach Grafikspeicher', () => {
    expect(planForVram(8188 * MIB)).toBeNull()
    expect(planForVram(12282 * MIB)?.size).toBe('IQ3_S')
    expect(planForVram(16376 * MIB)?.size).toBe('IQ3_S')
    expect(planForVram(24564 * MIB)?.size).toBe('UD-Q4_K_XL')
  })
})

describe('assessPolystrata', () => {
  it('RTX 4080 mit 16 GB Arbeitsspeicher: alles in Ordnung, Inkling IQ3_S', () => {
    const a = assessPolystrata(rtx4080)
    expect(a.checks.every(c => c.status === 'ok')).toBe(true)
    expect(a.plan?.size).toBe('IQ3_S')
    expect(a.gpu?.name).toBe('NVIDIA GeForce RTX 4080')
  })

  it('sperrt außerhalb von Windows, ohne weitere Punkte zu prüfen', () => {
    const a = assessPolystrata({ ...rtx4080, platform: 'darwin' })
    expect(a.checks).toEqual([{ id: 'platform', status: 'fail', code: 'platform.unsupported', values: {} }])
    expect(a.plan).toBeNull()
  })

  it('ohne NVIDIA-Karte kein Plan', () => {
    const a = assessPolystrata({ ...rtx4080, gpus: null })
    expect(statusOf({ ...rtx4080, gpus: null }, 'gpu')?.code).toBe('gpu.none')
    expect(a.plan).toBeNull()
  })

  it('zu alter Treiber sperrt und nennt beide Nummern', () => {
    const facts = { ...rtx4080, gpus: [{ ...rtx4080.gpus![0], driverVersion: '560.94' }] }
    expect(statusOf(facts, 'driver')).toMatchObject({ status: 'fail', code: 'driver.old', values: { version: '560.94', min: 580 } })
    expect(assessPolystrata(facts).plan).toBeNull()
  })

  it('unlesbarer Treiber warnt nur', () => {
    const facts = { ...rtx4080, gpus: [{ ...rtx4080.gpus![0], driverVersion: '' }] }
    expect(statusOf(facts, 'driver')?.status).toBe('warn')
    expect(assessPolystrata(facts).plan?.size).toBe('IQ3_S')
  })

  it('zu kleine Karte sperrt', () => {
    const facts = { ...rtx4080, gpus: [{ ...rtx4080.gpus![0], vramBytes: 8188 * MIB }] }
    expect(statusOf(facts, 'vram')?.status).toBe('fail')
    expect(assessPolystrata(facts).plan).toBeNull()
  })

  it('wenig Arbeitsspeicher warnt, sperrt aber nicht', () => {
    const facts = { ...rtx4080, ramBytes: 7.9 * GIB }
    expect(statusOf(facts, 'ram')?.status).toBe('warn')
    expect(assessPolystrata(facts).plan).not.toBeNull()
  })

  it('zu wenig Plattenplatz sperrt, unbekannter Platz warnt', () => {
    expect(statusOf({ ...rtx4080, freeDiskBytes: 10 * GIB }, 'disk')).toMatchObject({ status: 'fail', values: { free: 10, need: 20 } })
    expect(assessPolystrata({ ...rtx4080, freeDiskBytes: 10 * GIB }).plan).toBeNull()
    expect(statusOf({ ...rtx4080, freeDiskBytes: null }, 'disk')?.status).toBe('warn')
  })

  it('nimmt bei mehreren Karten die mit dem meisten Grafikspeicher', () => {
    const facts = { ...rtx4080, gpus: [{ name: 'Klein', vramBytes: 8188 * MIB, driverVersion: '581.29' }, ...rtx4080.gpus!] }
    expect(assessPolystrata(facts).gpu?.name).toBe('NVIDIA GeForce RTX 4080')
  })
})

describe('Setup-Aufruf', () => {
  it('läuft ohne Rückfragen mit festen Angaben', () => {
    const plan = planForVram(16376 * MIB)!
    expect(polystrataSetupArgs(plan)).toEqual(['--setup', '--family', 'inkling', '--model', 'IQ3_S', '--context', '32768', '--vision', 'no', '--yes'])
    expect(polystrataCommandLine(plan)).toBe('START-HERE.bat --setup --family inkling --model IQ3_S --context 32768 --vision no --yes')
  })
})

// Die Schulungsrechner: RTX 3090 (24 GB), 64 GB Arbeitsspeicher, Windows.
const rtx3090: PolystrataFacts = {
  platform: 'win32',
  gpus: [{ name: 'NVIDIA GeForce RTX 3090', vramBytes: 24576 * MIB, driverVersion: '591.44' }],
  ramBytes: 63.7 * GIB,
  freeDiskBytes: 800 * GIB
}

describe('Qwen 4', () => {
  it('RTX 3090 mit 64 GB: Qwen 4 UD-IQ4_XS, ganz auf der Karte, alles in Ordnung', () => {
    const a = assessPolystrata(rtx3090)
    expect(a.plan).toMatchObject({ family: 'qwen4', size: 'UD-IQ4_XS', context: 32768 })
    expect(a.checks.every(c => c.status === 'ok')).toBe(true)
    expect(statusOf(rtx3090, 'vram')?.code).toBe('vram.ok')
    expect(statusOf(rtx3090, 'ram')?.code).toBe('ram.okQwen4')
  })

  it('RTX 4080 mit 32 GB: Qwen 4, aber nur teilweise auf der Karte', () => {
    const facts = { ...rtx4080, ramBytes: 31.8 * GIB }
    expect(assessPolystrata(facts).plan?.family).toBe('qwen4')
    expect(statusOf(facts, 'vram')?.code).toBe('vram.okPartial')
  })

  it('RTX 4080 mit 16 GB Arbeitsspeicher bleibt bei Inkling und sagt, warum', () => {
    expect(assessPolystrata(rtx4080).plan?.family).toBe('inkling')
    expect(statusOf(rtx4080, 'ram')).toMatchObject({ status: 'ok', code: 'ram.okNoQwen4' })
  })

  it('eine 12-GB-Karte bekommt auch mit viel Arbeitsspeicher kein Qwen 4', () => {
    expect(planFor(12282 * MIB, 64 * GIB)?.family).toBe('inkling')
    expect(planFor(8188 * MIB, 64 * GIB)).toBeNull()
  })

  it('zu wenig Plattenplatz für 40 GB sperrt', () => {
    expect(statusOf({ ...rtx3090, freeDiskBytes: 30 * GIB }, 'disk')).toMatchObject({ status: 'fail', values: { need: 40 } })
  })

  it('Setup-Aufruf ohne Rückfragen', () => {
    expect(polystrataCommandLine(assessPolystrata(rtx3090).plan!))
      .toBe('START-HERE.bat --setup --family qwen4 --model UD-IQ4_XS --context 32768 --vision no --yes')
  })
})

describe('Vermerk über die letzte Einrichtung', () => {
  const qwen = assessPolystrata(rtx3090).plan!
  const inkling = planForVram(16376 * MIB)!

  it('liest nur vollständige Vermerke', () => {
    expect(parsePolystrataMarker('{"tag":"v1","family":"qwen4","size":"UD-IQ4_XS"}')).toEqual({ tag: 'v1', family: 'qwen4', size: 'UD-IQ4_XS' })
    expect(parsePolystrataMarker('{"tag":"v1"}')).toBeNull()
    expect(parsePolystrataMarker('kaputt')).toBeNull()
    expect(parsePolystrataMarker('null')).toBeNull()
    expect(parsePolystrataMarker(null)).toBeNull()
  })

  it('ohne Vermerk gilt der Stand älterer App-Versionen', () => {
    expect(installedPolystrataTag(null)).toBe(POLYSTRATA_LEGACY_TAG)
    expect(installedPolystrataTag({ tag: POLYSTRATA_TAG, family: 'qwen4', size: 'UD-IQ4_XS' })).toBe(POLYSTRATA_TAG)
    expect(POLYSTRATA_LEGACY_TAG).not.toBe(POLYSTRATA_TAG)
  })

  it('ein Ordner ohne Vermerk zählt als Inkling-Einrichtung, nicht als Qwen 4', () => {
    expect(plannedModelInstalled(true, null, inkling)).toBe(true)
    expect(plannedModelInstalled(true, null, qwen)).toBe(false)
  })

  it('mit Vermerk zählt nur genau das geplante Modell', () => {
    const marker = { tag: POLYSTRATA_TAG, family: 'qwen4', size: 'UD-IQ4_XS' }
    expect(plannedModelInstalled(true, marker, qwen)).toBe(true)
    expect(plannedModelInstalled(true, marker, inkling)).toBe(false)
    expect(plannedModelInstalled(false, marker, qwen)).toBe(false)
    expect(plannedModelInstalled(true, marker, null)).toBe(false)
  })
})
