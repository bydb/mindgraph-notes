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
  /** So viele Dateien würde ein erzwungener Lauf zusätzlich in der Gegenrichtung löschen. */
  alsoOther: number
}

export function buildGuardMessage(input: GuardMessageInput, language: SyncLanguage): string {
  const { scope, unmatched, total, reason, renames, preserved, intentional, recordedOnServer, alsoOther } = input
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
        'Sieh dir zuerst die Liste „Betroffene Dateien“ an. Nur wenn alle weg sollen, wähle „Sync erzwingen“.'
      : 'This usually points to a stale local manifest or an incomplete vault copy. ' +
        'Check the list "Affected files" first. Only if all of them should go, use Force Sync.')
  } else if (count > 0 && recordedOnServer === count) {
    parts.push(de
      ? 'Der Server führt jede davon als gelöscht, meist wurden sie auf einem anderen Gerät gelöscht. ' +
        'Hier wurde noch nichts gelöscht. Sieh dir zuerst die Liste „Betroffene Dateien“ unter dieser Meldung an. ' +
        'Nur wenn alle weg sollen, wähle „Sync erzwingen“: Die Dateien kommen in den Ordner .sync-trash. ' +
        'Im Zweifel erzwinge nichts und stelle sie unter „Gelöschte Dateien“ wieder her.'
      : 'The server lists each one as deleted; usually they were deleted on another device. ' +
        'Nothing was deleted here yet. Check the list "Affected files" below this message first. ' +
        'Only if all of them should go, use Force Sync: the files move to the .sync-trash folder. ' +
        'If in doubt, do not force it and restore them under "Deleted files".')
  } else {
    if (recordedOnServer > 0) {
      parts.push(de
        ? `Nur ${recordedOnServer} davon führt der Server als gelöscht, die übrigen fehlen dort ohne Vermerk.`
        : `Only ${recordedOnServer} of them are listed as deleted on the server; the others are missing without a record.`)
    }
    parts.push(de
      ? 'Auf diesem Gerät wurde nichts gelöscht. Dahinter kann ein Server- oder Verbindungsproblem stecken, oder das Gerät war länger als 90 Tage nicht verbunden. ' +
        'Prüfe die Verbindung und synchronisiere erneut.'
      : 'Nothing was deleted locally. This can be a server or connection problem, or this device was offline for more than 90 days. ' +
        'Check the connection and sync again.')
  }

  // „Erzwingen" überspringt die Bremse in BEIDE Richtungen.
  if (alsoOther > 0) {
    parts.push(de
      ? `Achtung: „Sync erzwingen“ löscht zusätzlich ${alsoOther} Datei(en) ${scope === 'local' ? 'auf dem Server, die auf diesem Gerät fehlen' : 'auf diesem Gerät, die auf dem Server fehlen'}.`
      : `Note: Force Sync also deletes ${alsoOther} file(s) ${scope === 'local' ? 'on the server that are missing on this device' : 'on this device that are missing on the server'}.`)
  }

  parts.push(`${de ? 'Zum Beispiel' : 'First'}: ${examples}`)
  return parts.join(' ')
}
