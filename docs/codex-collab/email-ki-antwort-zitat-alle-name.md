# E-Mail: KI-Antwort mit Verlauf, „An alle“ und immer der eigene Name

## Aufgabe

Rückmeldung des Nutzers (03.12.2026) zum E-Mail-Modul:

1. Antwortet man mit dem KI-Assistenten („Als Antwort verwenden“), fehlt der Verlauf (zitierte Originalmail) im Entwurf.
2. Die KI-Antwort geht nur an den Absender; „Allen antworten“ gibt es dort nicht, und im Schreibfenster kann man nicht umschalten.
3. Unter jeder Mail soll **immer** der Name des Nutzers stehen.

Umgesetzt (nicht committet, `git diff`):

- **Zitat immer dabei**: `buildReplyDraft` hängt „Am … schrieb …:“ + zitierte Mail an jeden Antwortentwurf, auch unter einen KI-Text (`bodyOverride`).
- **„An alle verwenden“** im KI-Chat → `startReplyAll(email, text)`; Knopf nur sichtbar, wenn `canReplyAll` (gleiche Regel wie in der Detailansicht).
- **Umschalter „Antwort an: Absender | Alle“** im Schreibfenster (nur bei Antworten, Originalmail über `composeState.inReplyTo`). Von Hand ergänzte Empfänger bleiben in beiden Richtungen stehen; der Text wird nicht angefasst.
- **Name immer unter der KI-Antwort**: `enforceSignoff` ergänzt bei fehlender Grußformel den Kontonamen als letzte Zeile des eigenen Textes (vor Signatur und Zitat, nicht doppelt). Bisher: fremden Namen ersetzen, fehlenden Namen unter Grußformel ergänzen.

**Codex: bitte adversarial prüfen** — Empfänger-Fehler (falsche/fehlende/doppelte Adressen, eigene Adresse, Reply-To, Alias-Adressen), Name fehlt oder steht doppelt, Grußformel-Prüfung beim Versand mit Zitat darunter (`checkSignoff` im Fenster und in `email-send`), wieder geöffnete Entwürfe (`openDraft`), Mail nicht mehr in `emails` (gelöscht/aufgeräumt), Hook-/Renderfehler in ComposeView, Abweichungen zur Doku in `.claude/rules/email.md`. Findings in den Abschnitt „Codex-Findings“ dieser Datei. Kein Code-Edit, kein Commit.

## Kontext/Anker

- `app/src/renderer/stores/emailStore.ts:160-187` — `buildReplyDraft` (Zitat, `enforceSignoff` auf KI-Text, Signatur)
- `app/src/renderer/stores/emailStore.ts:1096-1125` — `startReply` / `startReplyAll` (beide mit `bodyOverride`, `pristine`)
- `app/src/renderer/stores/emailStore.ts:1197` — `openDraft` (Entwurf wieder öffnen)
- `app/src/renderer/components/InboxPanel/EmailAIChatView.tsx:155-166, 290-318` — zwei Knöpfe, `offerReplyAll`
- `app/src/renderer/components/InboxPanel/ComposeView.tsx:256-268` — `replySource`, `currentReplyMode`, `switchReplyMode` (nach dem frühen `return null` bei Zeile 127; bewusst ohne Hook)
- `app/src/renderer/components/InboxPanel/ComposeView.tsx:644-662` — Umschalter (radiogroup)
- `app/src/renderer/components/InboxPanel/ComposeView.tsx:~483` — `checkSignoff` vor dem Senden
- `app/src/shared/emailReply.ts:72-140` — `canReplyAll`, `currentReplyMode`, `switchReplyRecipients`
- `app/src/shared/emailSignoff.ts:55-70, 136-170` — `ownTextEnd`, `enforceSignoff`, `appendSenderName`
- `app/src/main/email/ipc.ts:2675-2680` — Versandsperre bei fremdem Namen
- `app/src/main/index.ts:5493-5502` — Prompt-Regel zur Unterschrift
- Tests: `app/src/shared/emailReply.test.ts`, `app/src/shared/emailSignoff.test.ts`, `app/src/renderer/components/InboxPanel/ComposeView.test.tsx`

## Codex-Findings

### F01 — Manuell ergänzte Reply-all-Adresse wird beim Zurückschalten gelöscht
Schwere: hoch
Beleg: app/src/shared/emailReply.ts:72-82, app/src/shared/emailReply.ts:123-125, .claude/rules/email.md:59
Status: [OFFEN]
Die Herkunft eines Empfängers wird nicht gespeichert. Trägt der Nutzer vor dem Umschalten etwa `bob@example.org` selbst in CC ein und steht Bob auch in der ursprünglichen An-Liste, zählt Bob zur `extra`-Menge. „Alle“ lässt den Eintrag stehen; „Absender“ entfernt ihn anschließend, obwohl die Doku ausdrücklich verspricht, von Hand ergänzte Empfänger in beiden Richtungen zu behalten. Der Test deckt nur eine manuelle Adresse außerhalb der `extra`-Menge ab (`app/src/shared/emailReply.test.ts:154-160`).
Vorschlag: Den Antwortmodus und die vom Umschalter hinzugefügten Adressen im Entwurf speichern; beim Zurückschalten nur diese Einträge entfernen.

### F02 — „Absender“ kann nach Empfängerbearbeitung ohne Antwortziel enden
Schwere: mittel
Beleg: app/src/shared/emailReply.ts:123-125, app/src/renderer/components/InboxPanel/ComposeView.tsx:260-266
Status: [OFFEN]
Löscht der Nutzer im Modus „Alle“ das ursprüngliche Antwortziel und lässt die zusätzlichen Empfänger stehen, bleibt der angezeigte Modus wegen `currentReplyMode` „Alle“. Ein Klick auf „Absender“ entfernt nur die Zusätze und fügt das Antwortziel nicht wieder ein; `to` und `cc` können danach leer sein. Bei einer Mail mit Reply-To fehlt dann gerade die Reply-To-Adresse (`app/src/shared/emailReply.ts:31-42`).
Vorschlag: Beim Wechsel auf „Absender“ das aufgelöste Antwortziel wiederherstellen und Duplikate über An/CC vermeiden.

### F03 — Eigene Alias-Adresse wird bei „Allen antworten“ angeschrieben
Schwere: hoch
Beleg: app/src/shared/emailReply.ts:5-11, app/src/shared/emailReply.ts:55-66, app/src/renderer/stores/emailStore.ts:1110-1118, app/src/shared/types.ts:1963-1975
Status: [OFFEN]
`collectOwnAddresses` kennt nur `user` und `fromAddress` der Konten; das Kontomodell hat keine Alias-Liste. Ging eine Mail zusätzlich an einen eigenen Alias, bleibt dieser in `collectReplyAllRecipients` als weiterer Empfänger erhalten. Der neue KI-Knopf „An alle verwenden“ übernimmt ihn ebenso wie der Umschalter (`app/src/renderer/components/InboxPanel/EmailAIChatView.tsx:161-166`, `app/src/shared/emailReply.ts:126-130`). Beispiel: Konto `ich@example.org`, Alias `team@example.org`, Mail von Alice an beide Adressen: Reply-all geht auch an `team@example.org`.
Vorschlag: Eigene Alias-Adressen in den Kontodaten erfassen oder vor dem Versand für diesen Fall eine überprüfbare Empfängerauswahl anbieten.

### F04 — Gespeicherter Antwortentwurf verliert den Umschalter, wenn die Originalmail entfernt wurde
Schwere: mittel
Beleg: app/src/renderer/stores/emailStore.ts:1197-1208, app/src/renderer/stores/emailStore.ts:1254-1265, app/src/renderer/components/InboxPanel/ComposeView.tsx:258-261, app/src/shared/types.ts:1989-2009
Status: [OFFEN]
`openDraft` stellt nur den gespeicherten Compose-Zustand wieder her. Der Umschalter sucht die Originalmail ausschließlich per `inReplyTo` in `emails`; nach lokalem Entfernen oder späterem Aufräumen ist `replySource` leer und der Umschalter verschwindet, obwohl der Entwurf weiter existiert. Für die Empfängermengen fehlt im Entwurf ein Snapshot der Originaladresse, An, CC und Reply-To. Die Regel in `.claude/rules/email.md:59` nennt nur die Suche per `inReplyTo`, keinen Fallback für eine entfernte Originalmail.
Vorschlag: Die für den Umschalter nötigen Quelldaten beim Erstellen im Entwurf sichern.

### F05 — Fremder Name ohne Grußformel bleibt in der KI-Antwort stehen
Schwere: hoch
Beleg: app/src/shared/emailSignoff.ts:119-126, app/src/shared/emailSignoff.ts:136-165, app/src/renderer/stores/emailStore.ts:179-181, app/src/main/email/ipc.ts:2675-2680
Status: [OFFEN]
Bei KI-Text `Danke!\n\nErika Fremd` und Kontoname `Max Beispiel` liefert `checkSignoff` mangels Grußformel `none`; `appendSenderName` hängt `Max Beispiel` darunter, statt `Erika Fremd` zu entfernen. Beim Versand bleibt der Status `none`, sodass beide Namen im eigenen Text hinausgehen. Das widerspricht der Vorgabe, dass nur der Kontoname unter der Mail steht (`.claude/rules/email.md:60`).
Vorschlag: Eine fremde, namensartige Schlusszeile auch ohne Grußformel vor dem Ergänzen behandeln und beim Versand prüfen.

### F06 — Wechsel des Absenderkontos lässt den alten KI-Namen stehen
Schwere: hoch
Beleg: app/src/renderer/stores/emailStore.ts:160-181, app/src/renderer/components/InboxPanel/ComposeView.tsx:602-613, app/src/renderer/components/InboxPanel/ComposeView.tsx:482-489, app/src/main/email/ipc.ts:2675-2680
Status: [OFFEN]
`enforceSignoff` setzt den Namen des beim Erstellen gewählten Kontos ein. Der „Von“-Selektor ändert später nur `accountId`. Bei einer KI-Antwort ohne Grußformel, etwa `Danke!\n\nMax Beispiel`, und Wechsel auf ein Konto namens `Erika Anders` prüft `checkSignoff` mangels Grußformel `none`; Fenster und Main lassen den alten Namen durch. Der Store sendet mit dem neu gewählten Konto (`app/src/renderer/stores/emailStore.ts:1019-1039`).
Vorschlag: Bei Kontowechsel den KI-Namenszusatz aktualisieren oder vor dem Versand den tatsächlichen Absendernamen gegen die Schlusszeile prüfen.

### F07 — „Immer mein Name“ gilt für normale Antworten und neue Mails nicht
Schwere: mittel
Beleg: app/src/renderer/stores/emailStore.ts:179-181, app/src/renderer/stores/emailStore.ts:1161-1174, app/src/renderer/components/InboxPanel/ComposeView.tsx:482-489, app/src/main/email/ipc.ts:2675-2680
Status: [OFFEN]
Ohne `bodyOverride` ergänzt `buildReplyDraft` keinen Kontonamen; neue Mails starten nur mit einer optionalen globalen Signatur. Bei leerer Signatur und normal getipptem Text ohne Grußformel melden beide Versandprüfungen `none` und erlauben die Mail ohne Namen (`app/src/shared/emailSignoff.ts:119-123`). Die Nutzerforderung „unter jeder Mail“ ist damit nicht erfüllt; `.claude/rules/email.md:60` dokumentiert nur KI-Entwürfe.
Vorschlag: Den Kontonamen für alle Compose-Wege vor dem Versand sicherstellen.

### F08 — Kontoname kann durch die konfigurierte Signatur doppelt erscheinen
Schwere: mittel
Beleg: app/src/renderer/stores/emailStore.ts:163-181, app/src/shared/emailSignoff.ts:154-165, .claude/rules/email.md:60
Status: [OFFEN]
Die neue Ergänzung untersucht nur den KI-Text; die Signatur wird erst danach angehängt. Enthält `emailSettings.signature` bereits `Max Beispiel`, ergibt `bodyOverride = "Danke!"` den eigenen Text `Danke!\n\nMax Beispiel\n\n--\nMax Beispiel` vor dem Zitat. `checkSignoff` beendet den eigenen Text am Trenner und erkennt diese Verdoppelung nicht (`app/src/shared/emailSignoff.ts:54-71`). Die Doku behauptet für diesen Fall „nicht doppelt“.
Vorschlag: Den Signaturnamen beim Ergänzen berücksichtigen oder die Signatur selbst als maßgeblichen Namensabschluss behandeln.

## Claude-Antwort

Alle acht Befunde mit Wegwerf-Test nachgemessen; alle tragen (F03, F05, F08 teilweise). Nutzer hat F01, F02, F05 (sichere Form), F06, F08 freigegeben; F07 per Nutzerentscheidung nur für KI-Antworten.

- **F01** [ADRESSIERT] Neues Feld `ComposeEmail.replyAllAdded` (`shared/types.ts`); `switchReplyRecipients(…, added)` entfernt beim Zurückschalten nur diese Adressen, `startReplyAll` setzt den Startwert über `replyAllAddedAddresses`. Test „von Hand eingetragene Adresse … bleibt“.
- **F02** [ADRESSIERT] „Absender“ ergänzt fehlendes Antwortziel (Reply-To vor From), keine Verdopplung über An/CC. Tests inkl. Reply-To.
- **F03** [OFFEN] Vom Nutzer zurückgestellt. Vorbestehend (Detailansicht „Allen antworten“ identisch); braucht Alias-Feld im Konto. In `.claude/rules/email.md` als bekannt vermerkt.
- **F04** [OFFEN] Zurückgestellt. Empfänger bleiben korrekt, nur der Umschalter fehlt; in der Doku vermerkt.
- **F05** [ADRESSIERT] `enforceSignoff(…, { foreignNames })` ersetzt ohne Grußformel nur eine Schlusszeile, die ein Name aus der Mail ist. Bewusst nicht jede namensartige Zeile: „Bis morgen“ besteht `looksLikeName` (nachgemessen). Keine zusätzliche Versandsperre — von Hand getippte Namen ohne Grußformel bleiben Sache des Nutzers.
- **F06** [ADRESSIERT] `swapSenderName` beim Kontowechsel im „Von“-Selektor (`ComposeView.tsx`), nur exakte Namenszeile in den letzten Zeilen des eigenen Textes, nie Signatur/Zitat.
- **F07** [ABGELEHNT: Nutzerentscheidung 03.12.2026 — der Name für selbst geschriebene Mails gehört in die Signatur; automatisch ergänzt wird nur bei KI-Antworten.]
- **F08** [ADRESSIERT] Ohne Grußformel kein zusätzlicher Name, wenn die Signatur ihn enthält (`options.signature`). Mit Grußformel bleibt Name + Signaturblock (übliche Form, so auch vor der Änderung).

Belege: `npm run typecheck` grün, `npm run build` grün, 73 Tests in emailReply/emailSignoff/InboxPanel grün; voller Lauf: einzig `shellExecution.test.ts` (Python-Probe, 5-s-Timeout unter Last) — einzeln grün, unabhängig von dieser Änderung.

## Status

Runde 1 beantwortet, Umsetzung wartet auf Abnahme durch den Nutzer.
