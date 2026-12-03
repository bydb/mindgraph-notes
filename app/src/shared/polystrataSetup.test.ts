import { describe, it, expect } from 'vitest'
import {
  assessPolystrata, driverMajor, parseNvidiaSmiGpus, planForVram, polystrataCommandLine, polystrataSetupArgs,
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
