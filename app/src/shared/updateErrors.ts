// Fehler des Updaters auf feste Gründe abbilden (18.12.2026).
//
// electron-updater wirft Fehler mit Stacktrace, HTTP-Kopfzeilen und XML-Auszügen im Text.
// Davon kommt nichts ins Fenster: der Main ordnet jeden Fehler einem von fünf Gründen zu,
// der Dialog hat für jeden einen eigenen Satz. Der rohe Fehler steht weiter im Protokoll.

import type { UpdateErrorReason } from './updateFlow'

function describe(error: unknown): string {
  if (error === null || error === undefined) return ''
  if (typeof error === 'string') return error
  if (typeof error === 'object') {
    const e = error as { code?: unknown; message?: unknown; statusCode?: unknown }
    return [e.code, e.statusCode, e.message].filter(v => v !== undefined && v !== null).map(String).join(' ')
  }
  return String(error)
}

const OFFLINE = /ERR_INTERNET_DISCONNECTED|ERR_NAME_NOT_RESOLVED|ERR_NETWORK_CHANGED|ERR_CONNECTION_|ERR_ADDRESS_UNREACHABLE|ERR_PROXY_|ERR_TIMED_OUT|ENOTFOUND|ENETUNREACH|EHOSTUNREACH|EAI_AGAIN|ETIMEDOUT|ECONNREFUSED|ECONNRESET|fetch failed/i
const NO_ARTIFACT = /ERR_UPDATER_ZIP_FILE_NOT_FOUND|ERR_UPDATER_ASSET_NOT_FOUND|ERR_UPDATER_CHANNEL_FILE_NOT_FOUND|ERR_UPDATER_NO_FILES_PROVIDED/i
const SIGNATURE = /ERR_UPDATER_INVALID_SIGNATURE|ERR_CHECKSUM_MISMATCH|checksum mismatch|not signed by the application owner|code signature|signature verification/i
const GITHUB = /ERR_UPDATER_LATEST_VERSION_NOT_FOUND|ERR_UPDATER_NO_PUBLISHED_VERSIONS|ERR_UPDATER_INVALID_RELEASE_FEED|ERR_UPDATER_INVALID_UPDATE_INFO|HttpError|\b(403|404|429|500|502|503|504)\b|github/i

export function classifyUpdateError(error: unknown): UpdateErrorReason {
  const text = describe(error)
  if (!text) return 'unknown'
  if (NO_ARTIFACT.test(text)) return 'no-artifact'
  if (SIGNATURE.test(text)) return 'signature'
  if (OFFLINE.test(text)) return 'offline'
  if (GITHUB.test(text)) return 'github'
  return 'unknown'
}
