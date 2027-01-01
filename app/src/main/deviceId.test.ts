import * as fs from 'fs/promises'
import * as os from 'os'
import * as path from 'path'
import { expect, it, vi } from 'vitest'

const dir = vi.hoisted(() => ({ path: '' }))
vi.mock('electron', () => ({ app: { getPath: () => dir.path } }))
import { getDeviceId } from './deviceId'

it('zwei gleichzeitige erste Aufrufe erhalten dieselbe Kennung wie die Datei', async () => {
  dir.path = await fs.mkdtemp(path.join(os.tmpdir(), 'mg-device-'))
  try {
    const [a, b] = await Promise.all([getDeviceId(), getDeviceId()])
    expect(a).toBe(b)
    expect(await fs.readFile(path.join(dir.path, 'device-id'), 'utf8')).toBe(a)
  } finally { await fs.rm(dir.path, { recursive: true, force: true }) }
})
