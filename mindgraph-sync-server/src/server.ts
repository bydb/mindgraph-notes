import http from 'http'
import crypto from 'crypto'
import { WebSocketServer, WebSocket } from 'ws'
import { initDatabase, registerVault, getManifest,
  getUnreadable,
  reportUnreadable, getDeletedManifest, storeFile, getFile, deleteFile, getDeletedFiles, restoreFile, purgeDeletedFiles, closeDatabase, vaultExists, claimActivationKey, addActivationKey, listActivationKeys, deactivateActivationKey, deleteVault, listVaults } from './storage'
import { checkRateLimit } from './rateLimit'

const PORT = parseInt(process.env.PORT || '8080', 10)
const HOST = process.env.HOST || '0.0.0.0'
const REQUIRE_ACTIVATION = process.env.REQUIRE_ACTIVATION !== 'false'
const ADMIN_SECRET = process.env.ADMIN_SECRET || ''

// Track connected clients by vault ID
const vaultClients = new Map<string, Set<WebSocket>>()

interface ClientMessage {
  type: string
  vaultId?: string
  activationCode?: string
  path?: string
  originalPath?: string
  iv?: string
  tag?: string
  data?: string
  hash?: string
  size?: number
  modifiedAt?: number
}

function getClientIp(req: http.IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for']
  if (typeof forwarded === 'string') return forwarded.split(',')[0].trim()
  return req.socket.remoteAddress || 'unknown'
}

function sendJson(ws: WebSocket, data: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data))
  }
}

function notifyOtherClients(vaultId: string, sender: WebSocket, event: string, filePath: string): void {
  const clients = vaultClients.get(vaultId)
  if (!clients) return
  for (const client of clients) {
    if (client !== sender && client.readyState === WebSocket.OPEN) {
      sendJson(client, { type: 'notify', event, path: filePath })
    }
  }
}

/**
 * Welche Fassung kennt welche Verbindung? Nur im Speicher: Nach einem Serverstart verbinden sich
 * alle Geräte neu und holen ein Manifest. Lädt ein Gerät hoch, ohne die aktive Fassung gesehen zu
 * haben (erst offline, dann sofort ein Einzelupload, oder zwei Geräte exakt gleichzeitig), hebt
 * storeFile die ersetzte Fassung auf.
 */
interface Knowledge { manifestAt: number; paths: Map<string, number> }
const knowledge = new WeakMap<WebSocket, Knowledge>()
const lastChange = new Map<string, Map<string, number>>()
let changeCounter = 0

function knowledgeOf(ws: WebSocket): Knowledge {
  let known = knowledge.get(ws)
  if (!known) knowledge.set(ws, known = { manifestAt: -1, paths: new Map() })
  return known
}

function changedAt(vaultId: string, filePath: string): number {
  return lastChange.get(vaultId)?.get(filePath) ?? 0
}

function noteChange(vaultId: string, filePath: string): void {
  let changes = lastChange.get(vaultId)
  if (!changes) lastChange.set(vaultId, changes = new Map())
  changes.set(filePath, ++changeCounter)
}

function hasSeenCurrent(ws: WebSocket, vaultId: string, filePath: string): boolean {
  const known = knowledgeOf(ws)
  return Math.max(known.manifestAt, known.paths.get(filePath) ?? -1) >= changedAt(vaultId, filePath)
}

const TEXT_FIELDS = ['type', 'vaultId', 'path', 'originalPath', 'iv', 'tag', 'data', 'hash', 'activationCode'] as const
const NUMBER_FIELDS = ['size', 'modifiedAt'] as const
const MAX_PATH_BYTES = 4096

function invalidMessage(msg: unknown): string | null {
  if (typeof msg !== 'object' || msg === null || Array.isArray(msg)) return 'Invalid message'
  const fields = msg as Record<string, unknown>
  for (const name of TEXT_FIELDS) {
    if (fields[name] != null && typeof fields[name] !== 'string') return `Invalid field: ${name}`
  }
  for (const name of NUMBER_FIELDS) {
    // Änderungszeiten vor 1970 sind negativ und gültig, Größen nicht.
    if (fields[name] != null && !(Number.isFinite(fields[name]) && (name !== 'size' || (fields[name] as number) >= 0))) return `Invalid field: ${name}`
  }
  for (const name of ['path', 'originalPath']) {
    if (typeof fields[name] === 'string' && Buffer.byteLength(fields[name] as string) > MAX_PATH_BYTES) return `Field too long: ${name}`
  }
  return null
}

function handleMessage(ws: WebSocket, ip: string, raw: string): void {
  let msg: ClientMessage
  try {
    msg = JSON.parse(raw)
  } catch {
    sendJson(ws, { type: 'error', message: 'Invalid JSON' })
    return
  }

  // Alles hier kommt ungeprüft aus dem Netz, auch vor der Anmeldung. Ein falscher Typ warf
  // vorher tief im Handler und beendete den Prozess für alle Vaults.
  const problem = invalidMessage(msg)
  if (problem) {
    sendJson(ws, { type: 'error', message: problem })
    return
  }

  if (!msg.type) {
    sendJson(ws, { type: 'error', message: 'Missing message type' })
    return
  }

  // Rate limiting
  if (!checkRateLimit(ip, msg.vaultId)) {
    sendJson(ws, { type: 'error', message: 'Rate limit exceeded' })
    return
  }

  switch (msg.type) {
    case 'register': {
      if (!msg.vaultId) {
        sendJson(ws, { type: 'error', message: 'Missing vaultId' })
        return
      }

      // Activation code check (skip for already registered vaults)
      if (REQUIRE_ACTIVATION && !vaultExists(msg.vaultId)) {
        if (!msg.activationCode || !claimActivationKey(msg.activationCode, msg.vaultId)) {
          sendJson(ws, { type: 'error', code: 'INVALID_ACTIVATION_KEY', message: 'Invalid activation code' })
          console.log(`[Server] Rejected vault ${msg.vaultId.slice(0, 12)}... — invalid activation code`)
          return
        }
        console.log(`[Server] Activation code used for vault ${msg.vaultId.slice(0, 12)}...`)
      }

      registerVault(msg.vaultId)

      // Track client
      if (!vaultClients.has(msg.vaultId)) {
        vaultClients.set(msg.vaultId, new Set())
      }
      vaultClients.get(msg.vaultId)!.add(ws)

      // Store vaultId on the socket for cleanup
      ;(ws as WebSocket & { vaultId?: string }).vaultId = msg.vaultId

      sendJson(ws, { type: 'registered', vaultId: msg.vaultId })
      console.log(`[Server] Vault registered: ${msg.vaultId.slice(0, 12)}...`)
      break
    }

    case 'get-manifest': {
      const registeredVaultId = (ws as WebSocket & { vaultId?: string }).vaultId
      if (!registeredVaultId || registeredVaultId !== msg.vaultId) {
        sendJson(ws, { type: 'error', message: 'Not registered' })
        return
      }
      const files = getManifest(msg.vaultId)
      const deletedFiles = getDeletedManifest(msg.vaultId)
      // `unreadable` ist zugleich die Fähigkeitsanzeige: Ein Client schickt
      // `report-unreadable` nur, wenn das Manifest dieses Feld trägt.
      const unreadable = getUnreadable(msg.vaultId)
      knowledgeOf(ws).manifestAt = changeCounter
      sendJson(ws, { type: 'manifest', files, deletedFiles, unreadable })
      break
    }

    case 'report-unreadable': {
      const registeredForReport = (ws as WebSocket & { vaultId?: string }).vaultId
      if (!registeredForReport || registeredForReport !== msg.vaultId) {
        sendJson(ws, { type: 'error', message: 'Not registered' })
        return
      }
      if (!msg.path || !msg.hash) {
        sendJson(ws, { type: 'error', message: 'Missing report fields' })
        return
      }
      const outcome = reportUnreadable(msg.vaultId, msg.path, msg.hash)
      // Eigener Antworttyp MIT Pfad — nie `error`: pfadlose Fehler treffen im Client
      // jeden wartenden Upload/Download (s. waitForAck/requestFile).
      sendJson(ws, { type: 'unreadable-noted', path: msg.path, outcome })
      break
    }

    case 'upload': {
      const registeredForUpload = (ws as WebSocket & { vaultId?: string }).vaultId
      if (!registeredForUpload || registeredForUpload !== msg.vaultId) {
        sendJson(ws, { type: 'error', message: 'Not registered' })
        return
      }
      if (!msg.vaultId || !msg.path || msg.iv === undefined || msg.tag === undefined || msg.data === undefined) {
        sendJson(ws, { type: 'error', message: 'Missing upload fields' })
        return
      }

      try {
        const iv = Buffer.from(msg.iv, 'base64')
        const tag = Buffer.from(msg.tag, 'base64')
        const data = Buffer.from(msg.data, 'base64')

        // Integrity check: verify plaintext size matches declared size
        // The client sends the plaintext size — encrypted data is slightly larger due to AES padding,
        // but if data was truncated during transport, the encrypted size will be much smaller.
        if (msg.size && msg.hash) {
          // AES-256-GCM ciphertext is same length as plaintext (no padding in GCM mode)
          if (data.length !== msg.size) {
            console.error(`[Server] INTEGRITY FAIL: ${msg.originalPath || msg.path} — expected ${msg.size} bytes encrypted, got ${data.length}`)
            sendJson(ws, {
              type: 'error',
              message: `Upload integrity check failed: expected ${msg.size} bytes, received ${data.length} bytes. File may have been truncated during transport.`
            })
            return
          }
        }

        storeFile(
          msg.vaultId,
          msg.path,
          iv,
          tag,
          data,
          msg.hash || '',
          // Die gemessene Größe, nicht die gemeldete: Grenzen und Summen rechnen damit.
          data.length,
          msg.modifiedAt || Math.floor(Date.now() / 1000),
          msg.originalPath || msg.path,
          !hasSeenCurrent(ws, msg.vaultId, msg.path)
        )
        noteChange(msg.vaultId, msg.path)
        knowledgeOf(ws).paths.set(msg.path, changeCounter)

        sendJson(ws, { type: 'ack', path: msg.path })
        notifyOtherClients(msg.vaultId, ws, 'file-changed', msg.path)
      } catch (err) {
        sendJson(ws, {
          type: 'error',
          message: err instanceof Error ? err.message : 'Upload failed'
        })
      }
      break
    }

    case 'download': {
      const registeredForDownload = (ws as WebSocket & { vaultId?: string }).vaultId
      if (!registeredForDownload || registeredForDownload !== msg.vaultId) {
        sendJson(ws, { type: 'error', message: 'Not registered' })
        return
      }
      if (!msg.vaultId || !msg.path) {
        sendJson(ws, { type: 'error', message: 'Missing download fields' })
        return
      }

      const file = getFile(msg.vaultId, msg.path)
      if (!file) {
        sendJson(ws, { type: 'error', message: 'File not found' })
        return
      }

      knowledgeOf(ws).paths.set(msg.path, changedAt(msg.vaultId, msg.path))
      sendJson(ws, {
        type: 'file-data',
        path: msg.path,
        iv: file.iv.toString('base64'),
        tag: file.authTag.toString('base64'),
        data: file.encryptedData.toString('base64'),
        hash: file.fileHash,
        size: file.fileSize
      })
      break
    }

    case 'delete': {
      const registeredForDelete = (ws as WebSocket & { vaultId?: string }).vaultId
      if (!registeredForDelete || registeredForDelete !== msg.vaultId) {
        sendJson(ws, { type: 'error', message: 'Not registered' })
        return
      }
      if (!msg.vaultId || !msg.path) {
        sendJson(ws, { type: 'error', message: 'Missing delete fields' })
        return
      }
      deleteFile(msg.vaultId, msg.path)
      sendJson(ws, { type: 'ack', path: msg.path })
      notifyOtherClients(msg.vaultId, ws, 'file-deleted', msg.path)
      break
    }

    case 'get-deleted-files': {
      const registeredForDeleted = (ws as WebSocket & { vaultId?: string }).vaultId
      if (!registeredForDeleted || registeredForDeleted !== msg.vaultId) {
        sendJson(ws, { type: 'error', message: 'Not registered' })
        return
      }
      const deletedFiles = getDeletedFiles(msg.vaultId)
      sendJson(ws, { type: 'deleted-files', files: deletedFiles })
      break
    }

    case 'restore-file': {
      const registeredForRestore = (ws as WebSocket & { vaultId?: string }).vaultId
      if (!registeredForRestore || registeredForRestore !== msg.vaultId) {
        sendJson(ws, { type: 'error', message: 'Not registered' })
        return
      }
      if (!msg.vaultId || !msg.path) {
        sendJson(ws, { type: 'error', message: 'Missing restore fields' })
        return
      }
      let restored: boolean
      try {
        restored = restoreFile(msg.vaultId, msg.path)
      } catch (err) {
        sendJson(ws, { type: 'error', message: err instanceof Error ? err.message : 'Restore failed' })
        return
      }
      if (restored) {
        noteChange(msg.vaultId, msg.path)
        sendJson(ws, { type: 'file-restored', path: msg.path })
        notifyOtherClients(msg.vaultId, ws, 'file-changed', msg.path)
      } else {
        sendJson(ws, { type: 'error', message: 'File not found or not deleted' })
      }
      break
    }

    default:
      sendJson(ws, { type: 'error', message: `Unknown message type: ${msg.type}` })
  }
}

// Initialize
initDatabase()

// HTTP server for health check + admin API
const httpServer = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }))
    return
  }

  // Admin API — protected by ADMIN_SECRET
  if (req.url?.startsWith('/admin/')) {
    const authHeader = req.headers.authorization
    if (!ADMIN_SECRET || authHeader !== `Bearer ${ADMIN_SECRET}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Unauthorized' }))
      return
    }

    // GET /admin/keys — list all keys
    if (req.method === 'GET' && req.url === '/admin/keys') {
      const keys = listActivationKeys()
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(keys))
      return
    }

    // POST /admin/keys — create key
    if (req.method === 'POST' && req.url === '/admin/keys') {
      let body = ''
      req.on('data', chunk => body += chunk)
      req.on('end', () => {
        try {
          const { key, note } = JSON.parse(body)
          if (!key) {
            res.writeHead(400, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Missing key' }))
            return
          }
          addActivationKey(key, note || '')
          res.writeHead(201, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: true, key }))
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Invalid JSON' }))
        }
      })
      return
    }

    // DELETE /admin/keys/:key — deactivate key
    if (req.method === 'DELETE' && req.url?.startsWith('/admin/keys/')) {
      const key = decodeURIComponent(req.url.slice('/admin/keys/'.length))
      deactivateActivationKey(key)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: true, key, active: false }))
      return
    }

    // GET /admin/vaults — list all vaults
    if (req.method === 'GET' && req.url === '/admin/vaults') {
      const vaults = listVaults()
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(vaults))
      return
    }

    // DELETE /admin/vaults/:vaultId — delete vault and all its files
    if (req.method === 'DELETE' && req.url?.startsWith('/admin/vaults/')) {
      const vaultId = decodeURIComponent(req.url.slice('/admin/vaults/'.length))
      const result = deleteVault(vaultId)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: true, vaultId, filesDeleted: result.filesDeleted }))
      return
    }
  }

  res.writeHead(404)
  res.end()
})

// WebSocket server
const wss = new WebSocketServer({ server: httpServer })

wss.on('connection', (ws, req) => {
  const ip = getClientIp(req)
  console.log(`[Server] Client connected from ${ip}`)

  ws.on('message', (data) => {
    try {
      handleMessage(ws, ip, data.toString())
    } catch (err) {
      console.error('[Server] Message failed:', err)
      sendJson(ws, { type: 'error', message: 'Internal error' })
    }
  })

  ws.on('close', () => {
    // Remove from vault client tracking
    const vaultId = (ws as WebSocket & { vaultId?: string }).vaultId
    if (vaultId) {
      const clients = vaultClients.get(vaultId)
      if (clients) {
        clients.delete(ws)
        if (clients.size === 0) {
          vaultClients.delete(vaultId)
        }
      }
    }
    console.log(`[Server] Client disconnected from ${ip}`)
  })

  ws.on('error', (err) => {
    console.error(`[Server] WebSocket error from ${ip}:`, err.message)
  })
})

httpServer.listen(PORT, HOST, () => {
  console.log(`[Server] MindGraph Sync Relay running on ${HOST}:${PORT}`)
})

// Purge soft-deleted files older than 7 days — runs hourly
setInterval(() => {
  try {
    purgeDeletedFiles()
  } catch (err) {
    console.error('[Server] Purge failed:', err)
  }
}, 3600000)

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('[Server] Shutting down...')
  wss.close()
  httpServer.close()
  closeDatabase()
  process.exit(0)
})

process.on('SIGINT', () => {
  console.log('[Server] Shutting down...')
  wss.close()
  httpServer.close()
  closeDatabase()
  process.exit(0)
})
