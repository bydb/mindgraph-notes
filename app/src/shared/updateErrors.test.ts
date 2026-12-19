import { describe, expect, it } from 'vitest'
import { classifyUpdateError } from './updateErrors'

const err = (message: string, code?: string) => Object.assign(new Error(message), code ? { code } : {})

describe('classifyUpdateError', () => {
  it('erkennt fehlendes Netz', () => {
    expect(classifyUpdateError(err('net::ERR_INTERNET_DISCONNECTED'))).toBe('offline')
    expect(classifyUpdateError(err('getaddrinfo ENOTFOUND github.com', 'ENOTFOUND'))).toBe('offline')
    expect(classifyUpdateError(new TypeError('fetch failed'))).toBe('offline')
  })
  it('erkennt ein fehlendes Paket für diesen Rechner (Intel-Mac ohne x64)', () => {
    expect(classifyUpdateError(err('ZIP file not provided', 'ERR_UPDATER_ZIP_FILE_NOT_FOUND'))).toBe('no-artifact')
    expect(
      classifyUpdateError(err('Cannot find latest-mac.yml in the latest release artifacts: HttpError: 404', 'ERR_UPDATER_CHANNEL_FILE_NOT_FOUND'))
    ).toBe('no-artifact')
  })
  it('erkennt eine gescheiterte Signatur- oder Prüfsummenprüfung', () => {
    expect(classifyUpdateError(err('sha512 checksum mismatch, expected a, got b', 'ERR_CHECKSUM_MISMATCH'))).toBe('signature')
    expect(classifyUpdateError(err('New version 1.4.42 is not signed by the application owner'))).toBe('signature')
  })
  it('ordnet Antworten von GitHub zu', () => {
    expect(classifyUpdateError(err('HttpError: 403 rate limit exceeded\n<html>…</html>'))).toBe('github')
    expect(classifyUpdateError(err('No published versions on GitHub', 'ERR_UPDATER_NO_PUBLISHED_VERSIONS'))).toBe('github')
  })
  it('bleibt sonst bei „unbekannt“', () => {
    expect(classifyUpdateError(err('Please check update first'))).toBe('unknown')
    expect(classifyUpdateError(null)).toBe('unknown')
    expect(classifyUpdateError('')).toBe('unknown')
  })
})
