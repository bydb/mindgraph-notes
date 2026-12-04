/**
 * Zweite Grenze vor jedem Mailversand (Security-Audit 03.12.2026): Vorher las email-send jeden
 * Anhang-Pfad, den der Renderer mitschickte — ein kompromittierter Renderer konnte so beliebige
 * Dateien (~/.ssh/…, .mindgraph-Daten anderer Vaults) an eine selbst gewählte Adresse senden.
 *
 * Jetzt gilt:
 *  - Anhänge nur aus der Anhang-Ablage unter userData. Dorthin schreibt nur der Main
 *    (Dateidialog, Weiterleitung, Einfügen/Ablegen), der Renderer hat keinen Schreibweg.
 *  - Signaturbild aus einem freigegebenen Vault (assertSafePath) ODER genau die Datei, die
 *    email-select-signature-image anlegt: `<Vault>/.mindgraph/signature-image.<Bildendung>`.
 *    Die zweite Regel hält die Signatur auch nach einem Vault-Wechsel benutzbar.
 *    Ein fehlendes oder nicht erlaubtes Signaturbild wird weggelassen (mit Hinweis), es sperrt
 *    den Versand nicht.
 * Fehlende Dateien bleiben stehen — die bestehende Prüfung auf fehlende Anhänge meldet sie.
 */
import * as fs from 'fs/promises'
import * as path from 'path'

export interface SendableAttachment {
  path: string
  filename: string
}

export interface SendableFilesDeps {
  stagingRoot: () => string
  assertSafePath: (requestedPath: string, op: string) => Promise<string>
}

const SIGNATURE_FILE = /^signature-image\.(png|jpe?g|gif|webp)$/i

function isInside(root: string, real: string): boolean {
  return real.startsWith(root + path.sep)
}

export async function checkSendableFiles<A extends SendableAttachment>(
  attachments: A[] | undefined,
  signatureImagePath: string | undefined,
  deps: SendableFilesDeps
): Promise<{ error: string } | { attachments: A[] | undefined; signatureImagePath: string | undefined; signatureNotice?: string }> {
  let checked: A[] | undefined = attachments
  if (attachments !== undefined && attachments !== null) {
    if (!Array.isArray(attachments)) return { error: 'Ungültige Anhänge' }
    const root = await fs.realpath(deps.stagingRoot()).catch(() => null)
    checked = []
    for (const att of attachments) {
      const name = String(att?.filename || 'Anhang')
      if (typeof att?.path !== 'string' || !att.path) return { error: `Anhang „${name}“ hat keinen Dateipfad.` }
      let real: string | null = null
      try { real = await fs.realpath(att.path) } catch { /* fehlt: meldet die Prüfung auf fehlende Anhänge */ }
      if (real === null) { checked.push(att); continue }
      if (!root || !isInside(root, real)) {
        return { error: `Anhang „${name}“ liegt nicht in der Anhang-Ablage. Bitte entfernen und über „Anhang hinzufügen“ neu wählen.` }
      }
      checked.push({ ...att, path: real })
    }
  }

  // Das Signaturbild sperrt den Versand nie: Eine Mail muss auch ohne Bild hinausgehen. Fehlt die
  // gespeicherte Datei (Vault gewechselt, Datei gelöscht, Einstellungen von einem anderen Rechner)
  // oder ist der Pfad nicht erlaubt, wird das Bild weggelassen — die Datei wird dann gar nicht
  // gelesen, die Grenze aus dem Security-Audit bleibt also bestehen. Bis 04.12.2026 gab es hier
  // einen Fehler „Bitte neu wählen“: wer einmal ein Bild gesetzt hatte, dessen Datei fehlte,
  // konnte keine Mail mehr senden, ohne ein Bild hochzuladen.
  let signature: string | undefined
  let signatureNotice: string | undefined
  if (signatureImagePath) {
    const dropped = (reason: 'missing' | 'not-allowed'): void => {
      signature = undefined
      signatureNotice = reason === 'missing'
        ? 'Mail gesendet, aber ohne Signaturbild: die Bilddatei wurde nicht gefunden. In den E-Mail-Einstellungen neu wählen oder entfernen.'
        : 'Mail gesendet, aber ohne Signaturbild: die gespeicherte Bilddatei ist nicht erlaubt. In den E-Mail-Einstellungen neu wählen oder entfernen.'
    }
    if (typeof signatureImagePath !== 'string') {
      dropped('not-allowed')
    } else {
      let real: string | null = null
      try { real = await fs.realpath(signatureImagePath) } catch { /* fehlt */ }
      if (real === null) {
        dropped('missing')
      } else {
        try {
          signature = await deps.assertSafePath(signatureImagePath, 'email-send-signature')
        } catch {
          const ok = SIGNATURE_FILE.test(path.basename(real))
            && path.basename(path.dirname(real)) === '.mindgraph'
            && await fs.stat(real).then(st => st.isFile(), () => false)
          if (ok) signature = real
          else dropped('not-allowed')
        }
      }
    }
  }
  return { attachments: checked, signatureImagePath: signature, signatureNotice }
}
