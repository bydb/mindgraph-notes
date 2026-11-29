// localhost löst zu ::1 und 127.0.0.1 auf; ein Dienst (Container) lauscht oft nur auf einer davon.
// Echte Verbindung statt Attrappe: ohne die Loopback-Regel in egress.ts scheitert dieser Test mit
// „connect ECONNREFUSED ::1:<port>“ (so gesehen am 28.11.2026 gegen n8n in Docker).
import { it, expect, vi } from 'vitest'
import http from 'http'
vi.mock('electron', () => ({ app: { getPath: () => '/tmp', getName: () => 'x', getVersion: () => '0', isPackaged: false }, net: { fetch: vi.fn() }, BrowserWindow: { getAllWindows: () => [] } }))
import { createMcpFetch } from './httpFetch'
it('localhost erreicht einen Dienst, der nur auf 127.0.0.1 lauscht', async () => {
  const srv = http.createServer((_q, r) => { r.writeHead(200, { 'content-type': 'text/plain' }); r.end('hallo') })
  await new Promise<void>(res => srv.listen(0, '127.0.0.1', res))
  const port = (srv.address() as { port: number }).port
  try {
    const origin = `http://localhost:${port}`
    const f = createMcpFetch({ approvedPrivateOrigin: origin })
    const res = await f(`${origin}/x`, { method: 'GET' })
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('hallo')
  } finally { srv.close() }
})
