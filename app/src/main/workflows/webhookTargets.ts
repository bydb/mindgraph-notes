// Ablage der Webhook-Ziele (Plan: docs/codex-collab/workflow-n8n-webhook.md, Teil A).
// Unter userData, nie im Vault. Die Adresse UND eine geheime Kopfzeile liegen verschlüsselt
// (SecretBox = safeStorage im Main) in `webhook-secrets/<id>.enc`; der Klartext-Index kennt nur
// Name, Origin und den Namen der Kopfzeile (Prüfung F05 — bei n8n ist der Pfad oft selbst das
// Geheimnis). Ändern heißt: entfernen und neu anlegen — so kann nichts an eine andere Adresse gehen.
import * as path from 'path'
import * as fs from 'fs/promises'
import { randomBytes } from 'crypto'
import { isValidWebhookTargetId, type WebhookTarget, type WebhookTargetView } from '../../shared/webhookTargets'

export interface SecretBox {
  available: () => boolean
  encrypt: (s: string) => Buffer
  decrypt: (b: Buffer) => string
}

/** Was der Klartext-Index speichert. */
export type WebhookTargetIndexEntry = Omit<WebhookTarget, 'url'>

async function writeAtomic(file: string, data: string | Buffer): Promise<void> {
  const tmp = `${file}.${randomBytes(4).toString('hex')}.tmp`
  try {
    await fs.writeFile(tmp, data, { mode: 0o600 })
    await fs.rename(tmp, file)
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => undefined)
    throw e
  }
}

export function createWebhookTargetStore(dir: string, box: SecretBox) {
  const listFile = path.join(dir, 'webhook-targets.json')
  const secretFile = (id: string) => path.join(dir, 'webhook-secrets', `${id}.enc`)
  let chain: Promise<unknown> = Promise.resolve()
  const serialized = <T>(fn: () => Promise<T>): Promise<T> => {
    const next = chain.catch(() => undefined).then(fn)
    chain = next.catch(() => undefined)
    return next
  }

  async function readAll(): Promise<WebhookTargetIndexEntry[]> {
    try {
      const data = JSON.parse(await fs.readFile(listFile, 'utf-8')) as unknown
      return Array.isArray(data) ? (data as WebhookTargetIndexEntry[]).filter(t => t && isValidWebhookTargetId(t.id) && typeof t.origin === 'string') : []
    } catch { return [] }
  }
  async function writeAll(all: WebhookTargetIndexEntry[]): Promise<void> {
    await fs.mkdir(dir, { recursive: true })
    await writeAtomic(listFile, JSON.stringify(all, null, 2))
  }

  return {
    async list(): Promise<WebhookTargetView[]> {
      return (await readAll()).map(t => ({ id: t.id, name: t.name, origin: t.origin, hasSecret: !!t.secretHeaderName }))
    },
    async get(id: string): Promise<WebhookTargetIndexEntry | null> {
      if (!isValidWebhookTargetId(id)) return null
      return (await readAll()).find(t => t.id === id) ?? null
    },
    /**
     * Adresse und Geheimnis eines Ziels — nur im Main, nur für den Versand. Wirft mit Klartext ohne
     * lokale Pfade, wenn die verschlüsselte Datei fehlt oder nicht lesbar ist.
     */
    async resolve(id: string): Promise<{ entry: WebhookTargetIndexEntry; url: string; secret: { name: string; value: string } | null }> {
      const entry = await this.get(id)
      if (!entry) throw new Error('Das gewählte Webhook-Ziel gibt es nicht mehr (am Baustein ein Ziel wählen).')
      if (!box.available()) throw new Error(`Webhook „${entry.name}“: Der verschlüsselte Speicher ist nicht verfügbar.`)
      let payload: { url?: unknown; headerValue?: unknown }
      try {
        payload = JSON.parse(box.decrypt(await fs.readFile(secretFile(id)))) as { url?: unknown; headerValue?: unknown }
      } catch {
        throw new Error(`Webhook „${entry.name}“: Die gespeicherten Zugangsdaten sind nicht lesbar. Bitte das Ziel entfernen und neu anlegen.`)
      }
      if (typeof payload.url !== 'string') throw new Error(`Webhook „${entry.name}“: Die gespeicherte Adresse fehlt. Bitte das Ziel neu anlegen.`)
      const secret = entry.secretHeaderName && typeof payload.headerValue === 'string' ? { name: entry.secretHeaderName, value: payload.headerValue } : null
      if (entry.secretHeaderName && !secret) throw new Error(`Webhook „${entry.name}“: Der Wert der geheimen Kopfzeile fehlt. Bitte das Ziel neu anlegen.`)
      return { entry, url: payload.url, secret }
    },
    /** Legt ein neues Ziel an. Die Kennung ist je Anlage neu, auch bei gleichem Namen. */
    add(target: Omit<WebhookTarget, 'id' | 'createdAt'> & { idBase: string }, secretValue?: string): Promise<WebhookTargetView> {
      return serialized(async () => {
        if (!box.available()) throw new Error('Verschlüsselter Speicher ist nicht verfügbar — Webhook-Ziele können nicht abgelegt werden.')
        if (target.secretHeaderName && !secretValue) throw new Error('Geheimer Wert fehlt.')
        const all = await readAll()
        // Zufalls-Anhängsel: eine gelöschte Kennung wird nie wieder vergeben — sonst sendeten Abläufe,
        // die auf ein entferntes Ziel zeigten, still an ein neues gleichnamiges (Prüfung F09).
        let id = ''
        do { id = `${target.idBase}-${randomBytes(4).toString('hex')}` } while (all.some(t => t.id === id))
        if (!isValidWebhookTargetId(id)) throw new Error('Ungültige Kennung für das Ziel.')
        await fs.mkdir(path.dirname(secretFile(id)), { recursive: true, mode: 0o700 })
        await writeAtomic(secretFile(id), box.encrypt(JSON.stringify({ url: target.url, ...(target.secretHeaderName ? { headerValue: secretValue } : {}) })))
        const { idBase: _ignore, url: _url, ...rest } = target
        void _ignore; void _url
        const next: WebhookTargetIndexEntry = { ...rest, id, createdAt: new Date().toISOString() }
        try {
          await writeAll([...all, next])
        } catch (e) {
          await fs.rm(secretFile(id), { force: true }).catch(() => undefined)
          throw e
        }
        return { id, name: next.name, origin: next.origin, hasSecret: !!next.secretHeaderName }
      })
    },
    remove(id: string): Promise<void> {
      return serialized(async () => {
        if (!isValidWebhookTargetId(id)) return
        await writeAll((await readAll()).filter(t => t.id !== id))
        await fs.rm(secretFile(id), { force: true })
      })
    }
  }
}

export type WebhookTargetStore = ReturnType<typeof createWebhookTargetStore>
