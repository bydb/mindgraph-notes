import { describe, it, expect } from 'vitest'
import { canReplyAll, collectOwnAddresses, collectReplyAllRecipients, currentReplyMode, replyAllAddedAddresses, resolveReplyAccountId, resolveReplyTarget, switchReplyRecipients } from './emailReply'

const me = { name: 'Ich', address: 'ich@example.org' }
const alice = { name: 'Alice', address: 'alice@example.org' }
const bob = { name: 'Bob', address: 'bob@example.org' }
const carol = { name: '', address: 'carol@example.org' }

describe('collectOwnAddresses', () => {
  it('sammelt user- und fromAddress aller Accounts lowercase', () => {
    const own = collectOwnAddresses([
      { user: 'Ich@Example.org', fromAddress: 'alias@example.org' },
      { user: 'zweit@example.org' }
    ])
    expect(own).toEqual(new Set(['ich@example.org', 'alias@example.org', 'zweit@example.org']))
  })

  it('ignoriert user ohne @ (reiner IMAP-Username)', () => {
    const own = collectOwnAddresses([{ user: 'jleeder', fromAddress: 'ich@example.org' }])
    expect(own).toEqual(new Set(['ich@example.org']))
  })
})

describe('collectReplyAllRecipients', () => {
  const own = new Set(['ich@example.org'])

  it('An = Absender + übrige An-Empfänger ohne mich, CC bleibt CC', () => {
    const { to, cc } = collectReplyAllRecipients(
      { from: alice, to: [me, bob], cc: [carol] },
      own
    )
    expect(to.map(r => r.address)).toEqual(['alice@example.org', 'bob@example.org'])
    expect(cc.map(r => r.address)).toEqual(['carol@example.org'])
  })

  it('dedupliziert über An und CC hinweg (case-insensitiv)', () => {
    const { to, cc } = collectReplyAllRecipients(
      { from: alice, to: [{ name: '', address: 'ALICE@example.org' }, bob], cc: [bob, carol] },
      own
    )
    expect(to.map(r => r.address)).toEqual(['alice@example.org', 'bob@example.org'])
    expect(cc.map(r => r.address)).toEqual(['carol@example.org'])
  })

  it('normale 1:1-Mail: nur der Absender bleibt übrig', () => {
    const { to, cc } = collectReplyAllRecipients({ from: alice, to: [me] }, own)
    expect(to).toEqual([alice])
    expect(cc).toEqual([])
  })

  it('Antwort auf eigene Mail: fällt auf den Absender zurück statt leer zu sein', () => {
    const { to, cc } = collectReplyAllRecipients(
      { from: { name: '', address: 'ich@example.org' }, to: [] },
      own
    )
    expect(to).toEqual([{ name: '', address: 'ich@example.org' }])
    expect(cc).toEqual([])
  })

  it('fehlendes cc-Feld (Legacy-Mails) wird wie leer behandelt', () => {
    const { cc } = collectReplyAllRecipients({ from: alice, to: [me, bob] }, own)
    expect(cc).toEqual([])
  })
})

describe('resolveReplyAccountId', () => {
  const accounts = [{ id: 'a' }, { id: 'b' }]

  it('nimmt das Konto, auf dem die Mail ankam — nicht das erste', () => {
    expect(resolveReplyAccountId({ accountId: 'b' }, accounts)).toBe('b')
  })

  it('fällt auf das erste Konto zurück, wenn das Ursprungskonto gelöscht wurde', () => {
    expect(resolveReplyAccountId({ accountId: 'weg' }, accounts)).toBe('a')
    expect(resolveReplyAccountId({}, accounts)).toBe('a')
  })

  it('ohne Konten: leer', () => {
    expect(resolveReplyAccountId({ accountId: 'a' }, [])).toBe('')
  })
})

describe('resolveReplyTarget', () => {
  const list = { name: 'Formular', address: 'noreply@example.org' }
  const person = { name: 'Person', address: 'person@example.org' }

  it('ohne Reply-To: Absender, keine Umleitung', () => {
    expect(resolveReplyTarget({ from: alice })).toEqual({ to: [alice] })
    expect(resolveReplyTarget({ from: alice, replyTo: [] })).toEqual({ to: [alice] })
  })

  it('Reply-To vor From, Umleitung wird gemeldet', () => {
    const r = resolveReplyTarget({ from: list, replyTo: [person] })
    expect(r.to).toEqual([person])
    expect(r.redirect).toEqual({ replyTo: 'person@example.org', from: 'noreply@example.org' })
  })

  it('Reply-To gleich From (nur andere Schreibweise): keine Umleitung', () => {
    const r = resolveReplyTarget({ from: alice, replyTo: [{ name: '', address: 'ALICE@example.org ' }] })
    expect(r).toEqual({ to: [alice] })
  })

  it('Reply-To ohne Adresse zählt nicht', () => {
    expect(resolveReplyTarget({ from: alice, replyTo: [{ name: 'leer', address: '' }] })).toEqual({ to: [alice] })
  })

  it('mehrere Reply-To-Adressen bleiben alle erhalten', () => {
    const r = resolveReplyTarget({ from: list, replyTo: [person, bob] })
    expect(r.to).toEqual([person, bob])
    expect(r.redirect?.replyTo).toBe('person@example.org, bob@example.org')
  })
})

describe('collectReplyAllRecipients mit Reply-To', () => {
  const own = new Set(['ich@example.org'])
  const list = { name: 'Formular', address: 'noreply@example.org' }

  it('An = Reply-To statt Absender, übrige An-Empfänger bleiben', () => {
    const { to, cc } = collectReplyAllRecipients({ from: list, replyTo: [alice], to: [me, bob], cc: [carol] }, own)
    expect(to.map(r => r.address)).toEqual(['alice@example.org', 'bob@example.org'])
    expect(cc.map(r => r.address)).toEqual(['carol@example.org'])
  })

  it('Reply-To auf mich selbst: fällt auf das Antwortziel zurück, nicht leer', () => {
    const { to } = collectReplyAllRecipients({ from: list, replyTo: [me], to: [] }, own)
    expect(to).toEqual([me])
  })
})

describe('Antworten ↔ Allen antworten umschalten', () => {
  const own = new Set(['ich@example.org'])
  const mail = { from: alice, to: [me, bob], cc: [carol] }
  const dave = { name: 'Dave', address: 'dave@example.org' }

  it('canReplyAll nur bei mehr als dem Antwortziel', () => {
    expect(canReplyAll(mail, own)).toBe(true)
    expect(canReplyAll({ from: alice, to: [me] }, own)).toBe(false)
  })

  it('reply → all ergänzt An und CC wie „Allen antworten“', () => {
    const r = switchReplyRecipients({ to: [alice] }, mail, own, 'all')
    expect(r.to.map(x => x.address)).toEqual(['alice@example.org', 'bob@example.org'])
    expect(r.cc.map(x => x.address)).toEqual(['carol@example.org'])
    expect(currentReplyMode(r, mail, own)).toBe('all')
  })

  it('all → reply entfernt nur die Zusätze, nie das Antwortziel', () => {
    const r = switchReplyRecipients({ to: [alice, bob], cc: [carol] }, mail, own, 'reply')
    expect(r.to.map(x => x.address)).toEqual(['alice@example.org'])
    expect(r.cc).toEqual([])
    expect(currentReplyMode(r, mail, own)).toBe('reply')
  })

  it('von Hand ergänzte Empfänger bleiben in beiden Richtungen stehen', () => {
    const all = switchReplyRecipients({ to: [alice], cc: [dave] }, mail, own, 'all')
    expect(all.cc.map(x => x.address)).toEqual(['dave@example.org', 'carol@example.org'])
    const back = switchReplyRecipients(all, mail, own, 'reply')
    expect(back.to.map(x => x.address)).toEqual(['alice@example.org'])
    expect(back.cc.map(x => x.address)).toEqual(['dave@example.org'])
  })

  it('verdoppelt nichts, wenn ein Zusatz schon von Hand im anderen Feld steht (Groß/Klein egal)', () => {
    const r = switchReplyRecipients({ to: [alice], cc: [{ name: '', address: 'BOB@example.org' }] }, mail, own, 'all')
    expect(r.to.map(x => x.address)).toEqual(['alice@example.org'])
    expect(r.cc.map(x => x.address)).toEqual(['BOB@example.org', 'carol@example.org'])
  })

  it('Reply-To: Antwortziel bleibt beim Zurückschalten erhalten', () => {
    const form = { from: alice, replyTo: [bob], to: [me, carol] }
    const all = switchReplyRecipients({ to: [bob] }, form, own, 'all')
    expect(all.to.map(x => x.address)).toEqual(['bob@example.org', 'carol@example.org'])
    const back = switchReplyRecipients(all, form, own, 'reply')
    expect(back.to.map(x => x.address)).toEqual(['bob@example.org'])
  })
})

describe('Umschalter merkt sich, was er selbst eingefügt hat (Codex F01/F02)', () => {
  const own = new Set(['ich@example.org'])
  const mail = { from: alice, to: [me, bob], cc: [carol] }

  it('von Hand eingetragene Adresse, die auch in der Originalmail stand, bleibt beim Zurückschalten', () => {
    const all = switchReplyRecipients({ to: [alice], cc: [bob] }, mail, own, 'all')
    expect(all.added).toEqual(['carol@example.org'])
    const back = switchReplyRecipients(all, mail, own, 'reply', all.added)
    expect(back.to.map(x => x.address)).toEqual(['alice@example.org'])
    expect(back.cc.map(x => x.address)).toEqual(['bob@example.org'])
    expect(back.added).toEqual([])
  })

  it('„Absender“ stellt ein gelöschtes Antwortziel wieder her', () => {
    const back = switchReplyRecipients({ to: [bob], cc: [carol] }, mail, own, 'reply', ['bob@example.org', 'carol@example.org'])
    expect(back.to.map(x => x.address)).toEqual(['alice@example.org'])
    expect(back.cc).toEqual([])
  })

  it('„Absender“ stellt bei Reply-To die Reply-To-Adresse wieder her, nicht den Absender', () => {
    const form = { from: alice, replyTo: [bob], to: [me, carol] }
    const back = switchReplyRecipients({ to: [carol] }, form, own, 'reply', ['carol@example.org'])
    expect(back.to.map(x => x.address)).toEqual(['bob@example.org'])
  })

  it('Antwortziel wird nicht verdoppelt, wenn es in CC steht', () => {
    const back = switchReplyRecipients({ to: [], cc: [{ name: '', address: 'ALICE@example.org' }] }, mail, own, 'reply', [])
    expect(back.to).toEqual([])
    expect(back.cc.map(x => x.address)).toEqual(['ALICE@example.org'])
  })

  it('replyAllAddedAddresses = Zusätze von „Allen antworten“ ohne Antwortziel und ohne mich', () => {
    expect(replyAllAddedAddresses(mail, own).sort()).toEqual(['bob@example.org', 'carol@example.org'])
  })
})
