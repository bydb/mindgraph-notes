/**
 * Text der Löschbremse, getrennt vom Ablauf in syncEngine.ts und ohne Electron testbar.
 *
 * Realer Anlass (22.12.2026): Ein Gerät war drei Wochen aus, derweil wurden auf einem anderen
 * 81 Mails gelöscht. Die Bremse hielt richtig an, vermutete aber ein Server- oder
 * Verbindungsproblem. Führt der Server die Löschungen einzeln, ist diese Vermutung falsch.
 * Dass angehalten wird, ändert sich nicht: eine vermerkte Löschung kann ein Versehen sein.
 *
 * `SAFETY` muss in jeder Fassung stehen: daran hängt der Knopf „Sync erzwingen".
 */
export type SyncLanguage = 'de' | 'en'

export interface GuardMessageInput {
  scope: 'local' | 'remote'
  unmatched: string[]
  total: number
  reason: 'absolute' | 'ratio' | null
  renames: number
  preserved: number
  intentional: number
  /** Wie viele der unerklärten Löschungen der Server einzeln als gelöscht führt (nur `local`). */
  recordedOnServer: number
  /** So viele Dateien würde ein erzwungener Lauf zusätzlich auf dem Server löschen. */
  alsoRemote: number
}

export function buildGuardMessage(input: GuardMessageInput, language: SyncLanguage): string {
  const { scope, unmatched, total, reason, renames, preserved, intentional, recordedOnServer, alsoRemote } = input
  const de = language === 'de'
  const count = unmatched.length
  const share = total > 0 ? Math.round((count / total) * 100) : 0
  const examples = `${unmatched.slice(0, 3).join(', ')}${count > 3 ? ', …' : ''}`

  const notCounted: string[] = []
  if (renames > 0) notCounted.push(de ? `${renames} umbenannt oder verschoben` : `${renames} rename(s)/move(s)`)
  if (preserved > 0) {
    notCounted.push(de ? `${preserved} mit Inhalt an anderer Stelle` : `${preserved} whose content still exists under another path`)
  }
  if (intentional > 0) notCounted.push(de ? `${intentional} in der App bestätigt` : `${intentional} confirmed in-app deletion(s)`)

  const parts: string[] = []
  if (de) {
    parts.push(
      `SAFETY: Sync angehalten. ${count} von ${total} Dateien würden ` +
      `${scope === 'local' ? 'auf diesem Gerät' : 'auf dem Server'} gelöscht (${share} %).`
    )
    if (notCounted.length > 0) parts.push(`Nicht mitgezählt: ${notCounted.join(', ')}.`)
  } else {
    parts.push(
      `SAFETY: Refusing to delete ${count}/${total} ${scope} files (${share}%, ` +
      `triggered by ${reason === 'absolute' ? 'absolute count' : 'share'}).`
    )
    if (notCounted.length > 0) parts.push(`Not counted: ${notCounted.join(', ')}.`)
  }

  if (scope === 'remote') {
    parts.push(de
      ? 'Meist ist die Vault-Kopie auf diesem Gerät unvollständig oder ihr Sync-Stand veraltet. ' +
        'Hast du die Dateien selbst gelöscht, lass die Löschung mit „Sync erzwingen“ durch.'
      : 'This usually points to a stale local manifest or an incomplete vault copy. ' +
        'If you deleted these files on purpose, use Force Sync to let the deletion through.')
  } else if (count > 0 && recordedOnServer === count) {
    parts.push(de
      ? 'Sie wurden auf einem anderen Gerät gelöscht, der Server führt jede einzeln als gelöscht. ' +
        'Hier wurde noch nichts gelöscht. War das Absicht, wähle „Sync erzwingen“: Die Dateien kommen in den Ordner .sync-trash. ' +
        'War es ein Versehen, stelle sie zuerst unter „Gelöschte Dateien“ wieder her.'
      : 'They were deleted on another device; the server lists each one as deleted. ' +
        'Nothing was deleted here yet. If that was intended, use Force Sync: the files move to the .sync-trash folder. ' +
        'If it was a mistake, restore them under "Deleted files" first.')
  } else {
    if (recordedOnServer > 0) {
      parts.push(de
        ? `Nur ${recordedOnServer} davon führt der Server als gelöscht, die übrigen fehlen dort ohne Vermerk.`
        : `Only ${recordedOnServer} of them are listed as deleted on the server; the others are missing without a record.`)
    }
    parts.push(de
      ? 'Auf diesem Gerät wurde nichts gelöscht. Meist steckt ein Server- oder Verbindungsproblem dahinter. ' +
        'Prüfe die Verbindung und synchronisiere erneut.'
      : 'Nothing was deleted locally. This usually points to a server or connection problem — ' +
        'the remote side looked emptier than it is. Check the connection and sync again.')
  }

  // „Erzwingen" überspringt die Bremse in BEIDE Richtungen.
  if (scope === 'local' && alsoRemote > 0) {
    parts.push(de
      ? `Achtung: „Sync erzwingen“ löscht zusätzlich ${alsoRemote} Datei(en) auf dem Server, die auf diesem Gerät fehlen.`
      : `Note: Force Sync also deletes ${alsoRemote} file(s) on the server that are missing on this device.`)
  }

  parts.push(`${de ? 'Zum Beispiel' : 'First'}: ${examples}`)
  return parts.join(' ')
}
