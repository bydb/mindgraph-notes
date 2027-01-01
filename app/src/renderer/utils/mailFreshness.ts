/** Wie aktuell die Mails im Morgenbriefing sind. Es erscheint meist vor dem ersten Abruf des Tages. */
export type MailFreshness = { kind: 'fetching' | 'failed' | 'never' } | { kind: 'asOf'; at: Date }

export function mailFreshness(input: {
  accountIds: string[]
  isFetching: boolean
  hasErrors: boolean
  /** Erfolgreiche Abrufe seit dem Start, sonst der gespeicherte Merker dieses Geräts. */
  sinceStart: Record<string, string>
  stored: Record<string, string>
}): MailFreshness | null {
  if (input.accountIds.length === 0) return null
  if (input.isFetching) return { kind: 'fetching' }
  if (input.hasErrors) return { kind: 'failed' }
  const times = input.accountIds.map(id => new Date(input.sinceStart[id] || input.stored[id] || '').getTime())
  // Das älteste Konto bestimmt den Stand, sonst wirkte ein liegen gebliebenes aktuell.
  return times.some(Number.isNaN) ? { kind: 'never' } : { kind: 'asOf', at: new Date(Math.min(...times)) }
}
