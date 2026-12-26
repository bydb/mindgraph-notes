import { describe, expect, it } from 'vitest'
import { splitMailBody } from './emailQuote'

describe('splitMailBody', () => {
  it('trennt „Am … schrieb …“ samt Zitat ab', () => {
    const r = splitMailBody('Danke, passt!\n\nAm 03.05.2026 um 10:12 schrieb Erika Muster <e@example.org>:\n> Bitte Liste bis 10.05. schicken\n> Gruß', 'Re: Liste')
    expect(r.fresh).toBe('Danke, passt!')
    expect(r.quoted).toContain('Bitte Liste')
  })
  it('erkennt den umbrochenen Zitatkopf und Englisch', () => {
    expect(splitMailBody('Ok.\nAm Mo., 3. Mai 2026 um 10:12 Uhr schrieb Erika Muster\n<erika@example.org>:\nalter Text').fresh).toBe('Ok.')
    expect(splitMailBody('Fine.\nOn Mon, May 3, 2026 at 10:12 AM Erika <e@example.org> wrote:\n> old').fresh).toBe('Fine.')
  })
  it('behält Antworten zwischen und unter den Zitatzeilen', () => {
    const r = splitMailBody('Am 03.05.2026 10:12 schrieb E:\n> Raum?\nRaum 3 bitte buchen.\n> Zeit?\nUm 14 Uhr.')
    expect(r.fresh).toContain('Raum 3 bitte buchen.')
    expect(r.fresh).toContain('Um 14 Uhr.')
    expect(r.fresh).not.toContain('Zeit?')
  })
  it('erkennt den Outlook-Kopf', () => {
    const r = splitMailBody('Bitte noch die Rechnung prüfen.\n\nVon: Erika <e@example.org>\nGesendet: Montag, 3. Mai 2026 10:12\nAn: Max\nBetreff: Raum\n\nBitte Raum buchen.', 'AW: Raum')
    expect(r.fresh).toBe('Bitte noch die Rechnung prüfen.')
    expect(r.quoted).toContain('Bitte Raum buchen.')
    expect(splitMailBody('Neu\n-----Ursprüngliche Nachricht-----\nalt').fresh).toBe('Neu')
  })
  it('lässt Weiterleitungen ganz', () => {
    const outlook = 'zur Info\n\nVon: E\nGesendet: Montag\nAn: M\nBetreff: Raum\n\nBitte Raum buchen.'
    expect(splitMailBody(outlook, 'WG: Raum').quoted).toBe('')
    expect(splitMailBody(outlook, '[EXTERN] Fwd: Raum').fresh).toContain('Raum buchen')
    expect(splitMailBody('fyi\n---------- Forwarded message ---------\nVon: E\nDatum: heute\nAn: M\nBetreff: x\nBitte tun').fresh).toContain('Bitte tun')
    // Antwort auf eine Weiterleitung ist eine Antwort
    expect(splitMailBody(outlook, 'AW: WG: Raum').fresh).toBe('zur Info')
  })
  it('gibt den ganzen Text zurück, wenn vor dem Zitat nichts steht', () => {
    expect(splitMailBody('Von: E\nGesendet: Montag\nAn: M\nBetreff: x\n\nBitte tun').fresh).toContain('Bitte tun')
  })
  it('schneidet nicht an gewöhnlichen Sätzen', () => {
    for (const s of ['Am Montag schrieb ich:\nbitte Raum buchen', 'Von: Bahnhof\nzum Hotel laufen wir', 'Am 3. Mai treffen wir uns.\nBitte zusagen.', 'Programm\n-----\nPunkt 1']) {
      expect(splitMailBody(s)).toEqual({ fresh: s, quoted: '' })
    }
  })
  it('kommt mit leerem Text zurecht', () => {
    expect(splitMailBody('')).toEqual({ fresh: '', quoted: '' })
  })
})

describe('Gegenbeispiele aus der zweiten Prüfung', () => {
  const fresh = (body: string, subject = 'Frage', isReply = false): string => splitMailBody(body, subject, isReply).fresh
  it('überspringt zitierte Zeilen blockweise, auch mit Kopf oder Weiterleitungsmarker darin', () => {
    expect(fresh('A\n> Von: x\n> An: y\n> Datum: z\n> B\nC', 'AW: x')).toBe('A\nC')
    expect(fresh('A\n> ---------- Forwarded message ----------\n> B', 'AW: x')).toBe('A')
  })
  it('lässt kopfartige Angaben und Berichtssätze stehen', () => {
    const angaben = 'Bitte eine Einladung:\nVon: Fachbereich 3\nDatum: 15.05.2026\nBetreff: Treffen\n\nBitte Raum buchen.'
    for (const subject of ['Einladung', 'AW: Einladung']) expect(fresh(angaben, subject)).toBe(angaben)
    const stand = 'Stand:\nAm 12.05. schrieb die Leitung:\nBitte Raum 4 reservieren.'
    for (const subject of ['Stand', 'AW: Stand']) expect(fresh(stand, subject)).toBe(stand)
  })
  it('hält > ohne Antwort und ohne Zitatkopf für eine Hervorhebung', () => {
    expect(fresh('Hallo,\n> WICHTIG: Liste senden.\nGruß')).toContain('Liste senden')
    expect(fresh('Ja.\n> Liste senden?\nGruß', 'AW: Liste')).not.toContain('Liste senden')
  })
  it('lässt eine eingefügte Fremdmail ganz, wenn nichts auf eine Antwort hindeutet', () => {
    const body = 'Bitte ansehen.\n\nVon: A <a@example.org>\nGesendet: Montag, 4. Mai 2026 09:00\nAn: B\nBetreff: Raum\n\nTreffen am 12.05.2026.'
    expect(fresh(body)).toContain('Treffen am')
    expect(fresh(body, 'Raum', true)).toBe('Bitte ansehen.')
  })
  it('übersteht sehr lange Zitate', () => {
    expect(fresh('A\n-----Ursprüngliche Nachricht-----\n' + 'x\n'.repeat(150000), 'AW: x')).toBe('A')
  })
})
