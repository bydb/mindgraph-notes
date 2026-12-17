# KI-Einstellungen: eine Logik, die Einsteiger verstehen

## Aufgabe

Der Nutzer (16.12.2026): Der Punkt „KI & Modelle“ in den Einstellungen sei „mittlerweile extrem
unübersichtlich und unlogisch“. Gesucht ist **eine Ordnungslogik**, die auch jemand ohne
Technik-Hintergrund versteht — zuerst als Konzept, noch kein Code.

Der Prüfer soll den Vorschlag unten **angreifen**: Wo bricht die Ordnung an echten Fällen? Welche
Abhängigkeiten im Code übersieht sie? Was verliert ein Einsteiger, was ein Fortgeschrittener? Gibt
es eine einfachere Ordnung, die dasselbe leistet?

Kein Code-Edit, kein Commit. Befunde in den Abschnitt „Codex-Findings“.

## Kontext/Anker

### Vorgeschichte

- Bedientest 12/2026: `docs/codex-collab/bedientest-2026-12.md`, B2 und F10 („stark überladene
  Einzelseite, ~8500 px“). Umgesetzt wurde nur die Sprungleiste; die Aufteilung blieb offen als
  „größerer Umbau“ (dort Zeile 455).
- Regeln für die Seite: `.claude/rules/settings-ui.md` (nur Bausteine aus `SettingsUI`,
  Auto-Save, `MODULE_CONFIG_TABS`), `.claude/rules/local-servers.md` (Laufzeiten, „Gewählte
  Laufzeit macht alles“).
- Nutzerregeln, die hier gelten: Einrichtungsschritte nummeriert und offen statt zugeklappt;
  scheinbar Doppeltes erst auf Absicht prüfen (Transparenz vor Entfernung); Einstellungen nicht
  ohne Ursache umbauen; deutsche Oberfläche mit „du“, „Gehirn“, „Vault“; keine Emojis.
- In den nächsten Wochen steigen drei Einrichtungen mit PolyStrata unter Windows ein. Ein
  Umbau darf deren Einrichtungsweg nicht verschlechtern.

### Was heute auf der Seite steht (am Bildschirm gesehen, installierte App 1.4.36, Laufzeit llama.cpp)

Code: `app/src/renderer/components/Settings/Settings.tsx:1635-2010` (Zweig `activeTab === 'ai'`).
Reihenfolge von oben nach unten, rund 15 Bildschirmhöhen:

1. **Kopf** (`:1671`): „llama.cpp läuft lokal“, vier Knöpfe Ollama / LM Studio / PolyStrata /
   llama.cpp, „Aktualisieren“, Hauptschalter.
2. **Sprungleiste** (`:1710`): Modelle · Cloud-Anbieter (Opt-in) · Agent-Fähigkeiten · Websuche ·
   Smart Connections. Darunter ein Satz zum Gehirn und der Aufklapper „Mehr zu Datenschutz“.
3. **Empfehlung für diesen Rechner** (`LocalSetupCard`, `:1739`): empfohlenes Modell, Messhinweis,
   „Verbunden“, Schalter „Modellserver mit MindGraph starten“, Hinweis, Aufklapper.
4. **Modelle** (`:1744`): Port + „Verbinden“, Standardmodell mit sechs Eignungs-Chips, Erklärtext,
   „Suchmodell für ähnliche Notizen“, **Standard-Übersetzungssprache**, Aufklapper
   „Modell-Kompatibilität pro Modul“ (`:1810`), bei Ollama zusätzlich „Modelle laden“ (`:1815`).
5. **Vault-Index** (`:1890`): Schalter, „Embedding-Modell“ (Verweis nach oben), Index-Stand,
   Aufbau, Ordner ausschließen.
6. **Chat-Verlauf** (`:1905`): Aufbewahrungsdauer.
7. **Cloud-Anbieter (Opt-in)** (`:1922-1927`): Schalter „KI nur auf diesem Rechner“,
   Bild-Generierung (Google), OpenRouter (Schlüssel, Modell, Test, „Standardweg“, sieben
   Funktionsschalter), LLMBase (dasselbe noch einmal), „Notiz-Agent: Cloud-Läufe mit Vault-Zugriff“.
8. **Agent-Fähigkeiten** (`:1930-1957`): Kontextfenster, Kostengrenze je Cloud-Lauf, Speicherbild
   (nur Ollama/PolyStrata), Gedächtnis, Webrecherche samt Chat-Recherche-Schleife, Quellenkritik
   und Abrufstatistik, Agent-Shell, Rechner-Steuerung, externe Dienste (MCP).
9. **Smart Connections** (`:1968`): fünf Gewichte, Reranker.
10. Aufklapper „Wie nutze ich KI-Funktionen?“ (`:2004`).

Sprünge von außen auf Anker dieser Seite (müssen jeden Umbau überleben):
`Settings.tsx:268-273` (`MODULE_CONFIG_TABS`), Suchindex `Settings.tsx:1065-1104`,
`renderer/utils/memoryPictureClient.ts:95`, `Agent/PetrolChat.tsx:868,1018,1271,1335`,
`Agent/AgentView.tsx:687,1048-1078,1134,1206`, `Editor/AiActionBar.tsx:387`,
`Agent/PetrolChatHistory.tsx:248`.

### Diagnose (Claude)

- **D1 — Eine Seite, fünf Aufgaben.** Einrichten, Modell wählen, Datenwege freigeben, dem Agenten
  Rechte geben, Feinjustieren und Messwerte lesen stehen untereinander ohne Rangfolge.
- **D2 — Die Reihenfolge folgt der Entstehung, nicht den Fragen eines Einsteigers.** Vault-Index
  und Chat-Verlauf stehen zwischen „Modelle“ und „Cloud“. Die Übersetzungssprache steht unter
  „Modelle“. Die Websuche steht unter „Agent-Fähigkeiten“, obwohl auch der Chat sie nutzt. Die
  Kostengrenze für Cloud-Läufe steht beim Agenten, die Zustimmung zu Cloud-Läufen des Agenten
  bei den Anbietern.
- **D3 — Die erste Entscheidung ist die schwerste.** Ganz oben stehen vier Produktnamen ohne
  Erklärung. Die Empfehlung für diesen Rechner, die die Wahl abnehmen würde, steht darunter.
- **D4 — Zwei Namen für eine Sache, Fachwörter ohne Übersetzung.** „Suchmodell für ähnliche
  Notizen“ und „Embedding-Modell“ meinen dasselbe. Dazu „Opt-in“, „MCP“, „Kontextfenster“,
  „Reranker“, „Sandbox“, „Standardweg“.
- **D5 — Dieselbe Frage zweimal.** „Welche Funktion darf ins Netz?“ wird je Anbieter mit sieben
  Schaltern beantwortet (OpenRouter und LLMBase), dazu je ein „Standardweg“. Der Schalter „KI nur
  auf diesem Rechner“ steht mitten darin.
- **D6 — Schalter, Zustandsmeldung und Lesetext sind gleich laut.** Messhinweise, die
  Abrufstatistik und die Listen „Fest, nicht einstellbar“ stehen zwischen den Schaltern.
- **D7 — Die Sprungleiste ist ein Symptom.** Sie hilft dem, der die Abschnittsnamen schon kennt.

### Vorschlag (Claude) — Ordnung nach vier Fragen

Ein Einsteiger hat der Reihe nach vier Fragen. Jede bekommt **eine eigene Seite** in der
Navigationsgruppe „KI & Module“ (`navGroups`, `Settings.tsx:1419-1460`); die heutige Seite
entfällt als Sammelbecken.

**Seite 1 — „KI einrichten“** (Frage: Läuft die KI, und wo?)
- Oben ein Satz Zustand in Alltagssprache („Die KI läuft auf diesem Rechner mit dem Modell …“).
- Eine Weiche mit zwei Wegen, dieselbe wie im Onboarding (`Onboarding/steps/AIStep.tsx`):
  „Auf diesem Rechner“ oder „Über einen Anbieter im Netz“.
- Unter „Auf diesem Rechner“ zuerst die Empfehlung für diesen Rechner (heute `LocalSetupCard`),
  als nummerierte, offene Schritte. Die vier Programme (Ollama, LM Studio, PolyStrata, llama.cpp)
  erst darunter als „Anderes Programm verwenden“, je mit einem Satz, wofür es gut ist.
- Standardmodell mit einem Klartext-Urteil statt sechs Chips; die Chips und die Tabelle je Modul
  wandern auf Seite 5.

**Seite 2 — „Datenschutz und Anbieter“** (Frage: Was verlässt meinen Rechner?)
- Ganz oben der Schalter „KI nur auf diesem Rechner“.
- Anbieter nur mit Schlüssel, Modell und Test (OpenRouter, LLMBase, Bild-Generierung).
- **Eine** Tabelle „Welche Funktion darf ins Netz, und über wen“ statt zweimal sieben Schalter.
- Zustimmung zu Cloud-Läufen des Agenten, Kostengrenze je Cloud-Lauf, Aufbewahrung des
  Chat-Verlaufs.

**Seite 3 — „Was der Agent darf“** (Frage: Was darf die KI auf meinem Rechner tun?)
- Websuche (mit Hinweis, dass auch der Chat sie nutzt), Agent-Shell, Rechner-Steuerung, externe
  Dienste, Gedächtnis.
- Je Karte derselbe Aufbau: was es ist, ob man es braucht, was passiert, wenn man es einschaltet.
  Die Listen „Fest, nicht einstellbar“ in einen Aufklapper.

**Seite 4 — „Notizen durchsuchen“** (Frage: Wie findet die KI meine Notizen?)
- Vault-Index, Suchmodell (ein Name, nicht zwei), ähnliche Notizen (Smart Connections) mit
  Gewichten und Reranker im Aufklapper.

**Seite 5 — „Modelle und Leistung“** (für Fortgeschrittene)
- Eignung je Modul, Modell je Modul, Modelle laden, Port, Kontextfenster, Speicherbild,
  Abrufstatistik.

Die Standard-Übersetzungssprache zieht zu „Editor“ oder „Allgemein“.

**Regeln für jede Seite**
1. Ein Begriff je Sache, Fachwort höchstens in Klammern dahinter.
2. Zustand oben, Schalter in der Mitte, Erklärung und Messwerte im Aufklapper.
3. Jede Karte beantwortet: Was ist das? Brauche ich das? Was passiert beim Einschalten?
4. Alle heutigen Anker (`ai-…`) bleiben erreichbar; Sprünge von außen landen auf der neuen Seite.

**Stufen**
- Stufe A (klein, vor dem Einstieg der drei Einrichtungen möglich): innerhalb der heutigen Seite
  umsortieren und umbenennen — Empfehlung vor die Programmwahl, Vault-Index und Smart Connections
  zusammen, Kostengrenze und Agent-Zustimmung zusammen, Übersetzungssprache weg, ein Name fürs
  Suchmodell.
- Stufe B (größer): Aufteilung in die fünf Seiten samt Ankern, Suchindex und `MODULE_CONFIG_TABS`.
- Stufe C (eigene Entscheidung): die eine Freigabetabelle statt der Schalter je Anbieter.

### Offene Punkte, die Claude selbst nicht geprüft hat

- Gesehen wurde nur die Fassung mit llama.cpp. Die Fassungen mit Ollama, LM Studio, PolyStrata
  und ohne erreichbare Laufzeit kenne ich nur aus dem Code.
- Ob die Freigabetabelle (Stufe C) zum Datenmodell passt (Freigaben je Anbieter,
  `ollama.defaultCloudProvider`, `shared/llmBackend.ts`), ist ungeprüft.
- Ob das Kontextfenster zu „Agent“ oder zu „Modelle“ gehört: bei llama.cpp gilt es für alle
  KI-Funktionen, bei Ollama nur für den Agenten.

## Codex-Findings

Prüfstand 16.12.2026: Konzeptreview gegen den Arbeitsbaum, einschließlich der eingebundenen
Komponenten, Zustandsverwaltung und maßgeblichen Verbraucher im Main. Keine GUI-Prüfung auf
Windows, kein Laufzeittest, keine Codeänderung. Die folgenden Risiken des Vorschlags sind von
bereits bestehenden Unstimmigkeiten ausdrücklich unterschieden. Die Zeilenangaben zur
Aufgabendatei beziehen sich auf den unveränderten Vorschlag oberhalb dieses Abschnitts.

Zur Diagnose D1–D7:

| Diagnose | Gegenprüfung |
|---|---|
| D1 | Die Mischung ist im Code belegt: Modelle, Index, Verlauf, Anbieter und Agent-Karten folgen tatsächlich aufeinander (`app/src/renderer/components/Settings/Settings.tsx:1744`, `:1888`, `:1905`, `:1922`, `:1930`). Daraus folgt noch keine Notwendigkeit für fünf Seiten; F16. |
| D2 | Die genannten Positionen stimmen, einschließlich Übersetzungssprache und getrennter Agent-Zustimmung/Kostengrenze (`app/src/renderer/components/Settings/Settings.tsx:1800`, `:1927`, `:1932`). Die vorgeschlagene Agent-Seite wiederholt aber die beanstandete Einordnung der Websuche; F10. |
| D3 | Die vier Namen stehen vor der Empfehlung (`app/src/renderer/components/Settings/Settings.tsx:1684`, `:1739`). Die Empfehlung nimmt die Entscheidung jedoch nicht auf jedem Rechner ab; F02–F04. |
| D4 | Die zwei Beschriftungen im KI-Tab betreffen tatsächlich die Projekt-/Vault-Vorgabe. Der Name „für ähnliche Notizen“ beschreibt deren Verbraucher aber falsch; Smart Connections besitzt eine andere Auswahl. Eine bloße Vereinheitlichung verdeckt das; F05. |
| D5 | Zwei Anbieter-Karten sind belegt, zwei identische Entscheidungen nicht: Freigaben gelten je Empfänger, der Standardweg ist dagegen ein gemeinsamer Einzelwert (`app/src/shared/llmBackend.ts:84`, `app/src/renderer/components/Settings/CloudProviderSection.tsx:264`). F07–F08. |
| D6 | „Gleich laut“ ist eine visuelle Bewertung, hier nicht am Bildschirm nachgeprüft. Der Code unterscheidet bereits Hinweisstufen und blendet abgeschaltete Anbieter-Inhalte aus (`app/src/renderer/components/Settings/LocalSetupCard.tsx:124`, `:126`, `app/src/renderer/components/Settings/CloudProviderSection.tsx:214`). Nicht alle Erklärungen sind entbehrlicher Lesetext; F13. |
| D7 | Die Sprungleiste adressiert Abschnittsnamen (`app/src/renderer/components/Settings/Settings.tsx:1709`). Dass fünf zusätzliche Ziele leichter zu verstehen wären, ist damit nicht belegt; die Aufgaben werden dabei teilweise zerschnitten. F10 und F16. |

### F01 — „Die KI läuft“ verwechselt Erreichbarkeit, Nutzbarkeit und tatsächlichen Weg
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:91  
Status: [OFFEN]

Beschreibung: Der vorgeschlagene einzige Zustandssatz hat keine definierte Bedeutung. Heute
leitet der Kopf „läuft“ allein aus dem Verbindungszustand der lokalen Laufzeit ab
(`app/src/renderer/components/Settings/Settings.tsx:1638`, `:1650`, `:1674`). Bei den lokalen
Servern genügt dafür HTTP-Erfolg auf `/v1/models`, auch mit leerer Modellliste
(`app/src/main/index.ts:7063`). Umgekehrt kann ein reiner Anbieter-Nutzer ohne laufendes Ollama
Chat benutzen: `hasAiRouteFor` berücksichtigt freigegebene Anbieter, und Petrol-Chat ermittelt
seinen Weg pro Funktion und Tab (`app/src/shared/llmBackend.ts:246`,
`app/src/renderer/components/Agent/PetrolChat.tsx:291`). Ein lokal laufender Server kann zudem
neben einem Cloud-Standardweg bestehen; gerade deshalb zeigt `LocalSetupCard` dafür schon
eine eigene Warnung (`app/src/renderer/components/Settings/LocalSetupCard.tsx:29`, `:133`).
Auch ein Ollama-Prozess auf localhost beweist kein lokal rechnendes Modell: die Einstufung
unterscheidet lokale Modelle, Ollama-Cloud und ungeprüfte Wege
(`app/src/shared/agentRoute.ts:62`). Der vorgeschlagene Satz würde diese bestehenden
Unterscheidungen ohne Ersatz zusammenziehen.

Vorschlag: Zustand nach Aufgabe ausdrücken, etwa „Neue Chats nutzen …“, darunter „Lokale
Laufzeit …“ und gegebenenfalls „Notizensuche braucht noch …“. Für Einrichtung mindestens
„ausgeschaltet“, „nicht erreichbar“, „lädt“, „erreichbar ohne Textmodell“ und „Modell gewählt“
unterscheiden. Nicht aus einem gespeicherten Modellnamen oder HTTP-Erfolg „KI einsatzbereit“
ableiten. Der Hauptschalter braucht ebenfalls einen ausdrücklich benannten Platz: Er ist
heute `ollama.enabled`, und auch die Anbieter-Nutzbarkeit hängt daran
(`app/src/renderer/components/Settings/Settings.tsx:1703`, `app/src/shared/llmBackend.ts:250`).

### F02 — Der Anbieter-Einstieg wird auf mehrere Seiten verteilt; die Weiche ist kein Betriebsmodus
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:92  
Status: [OFFEN]

Beschreibung: Seite 1 bietet „Über einen Anbieter“ an, Schlüssel/Modell/Test und Freigabe liegen
aber auf Seite 2, die zugehörige Websuche auf Seite 3. Es fehlt ein vollständiger erster Weg
für jemanden ohne lokales Modell. Der Verweis auf das Onboarding löst das nicht automatisch:
Dessen Weiche ändert nur den Komponenten-Zustand `path`; sie setzt weder eine Datenschutzregel
noch einen globalen Laufzeitmodus (`app/src/renderer/components/Onboarding/steps/AIStep.tsx:143`).
Die eigentliche Einrichtung erfolgt in `CloudSetup`: Testanfrage, Anbieterfreigaben,
KI-Hauptschalter, Standardweg und bestätigtes Speichern gehören zusammen
(`app/src/renderer/components/Onboarding/CloudSetup.tsx:108`). Die Freigabe umfasst bewusst nur
vier Funktionen, weder Mail-Assistent noch die eigene Agent-Zustimmung
(`app/src/shared/cloudOnboarding.ts:12`).

Der 8-GB-Fall ist besonders deutlich: Das Onboarding schlägt unter 16 GB ohne lokales Modell
den Anbieter-Weg vor und respektiert eine ausdrückliche Wahl sowie „nur lokal“
(`app/src/shared/cloudOnboarding.ts:27`,
`app/src/renderer/components/Onboarding/steps/AIStep.tsx:134`). `LocalSetupCard` empfiehlt auf
kleinen Macs dagegen ein Ollama-Modell, auf Windows grundsätzlich zunächst PolyStrata
(`app/src/shared/llamacppSetup.ts:61`). „Empfehlung nach oben“ allein übernimmt also nicht die
beabsichtigte Einsteigerlogik.

Vorschlag: Auf „KI einrichten“ beide vollständigen, nummerierten Wege anbieten, einschließlich
Test, erklärter erster Freigabe und Erfolgsmeldung. Vorhandenes `CloudSetup` als Ausgangspunkt
verwenden. Anbieter-Verwaltung darf später anderswo liegen, der Erstabschluss nicht.
Explizit festlegen, dass die Weiche die Einrichtung auswählt und bestehende lokale Modelle,
Anbieterfreigaben und Tab-Wahlen nicht löscht. Einen 8-GB-Rechner ohne Modell, ein bestehendes
Anbieter-Profil und ein Profil mit „KI nur auf diesem Rechner“ separat beschreiben.

### F03 — Modelle laden und Verbindung herstellen sind auch Erstschritte
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:117  
Status: [OFFEN]

Beschreibung: „Modelle laden“ und „Port“ ausschließlich unter „für Fortgeschrittene“ abzulegen,
unterbricht normale Einrichtungen. Bei laufendem Ollama ohne Textmodell liefert die Empfehlung
keinen Ein-Klick-Download, sondern nur einen Hinweis
(`app/src/renderer/components/Settings/LocalSetupCard.tsx:158`); der tatsächliche Download liegt
in `Settings.tsx:1814`. Bei nicht erreichbarer Laufzeit gibt es laufzeitspezifische
Installations-/Starthinweise (`app/src/renderer/components/Settings/Settings.tsx:1722`).
Für LM Studio bzw. einen Server auf abweichendem Port bilden Port und „Verbinden“ einen
gemeinsamen Schritt (`app/src/renderer/components/Settings/Settings.tsx:1746`). Die
Standardmodellauswahl ist ohne Verbindung gesperrt (`:1758`). Auf Seite 1 bliebe damit ein
leerer oder gesperrter Picker, dessen Lösung auf Seite 5 liegt. Der Entwurf nennt auch keinen
Ort für Downloadfortschritt, Fehler und Modell-Löschen, die heute mit dem Laden zusammenstehen
(`app/src/renderer/components/Settings/Settings.tsx:1856`, `:1874`, `:1880`).

Vorschlag: Den ersten notwendigen Download und Verbindungsreparaturen beim jeweiligen
Einrichtungsweg offen anbieten. Port nur dann als Detail reduzieren, wenn die Vorgabe
funktioniert; bei Verbindungsfehler direkt erreichbar machen. Erst zusätzliche Modelle,
freie Modellnamen und Verwaltung gehören in „Weitere Einstellungen“. Die Zustände „kein
Programm“, „Programm läuft ohne Modell“ und „Modell lädt“ brauchen jeweils einen nächsten
Schritt, keinen bloßen Link auf eine Expertenseite.

### F04 — Die Windows-Einrichtung fehlt als eigener Bestand und lässt sich nicht durch LocalSetupCard ersetzen
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:40  
Status: [OFFEN]

Beschreibung: Zwischen Empfehlung und Modellen steht unter Windows zusätzlich die vollständige
`PolystrataSetupCard`, unabhängig davon, welche Laufzeit gerade gewählt ist
(`app/src/renderer/components/Settings/Settings.tsx:1741`). Die Bestandsliste überspringt sie.
`LocalSetupCard` enthält für Windows nur den Verweis, keine drei Einrichtungsschritte
(`app/src/renderer/components/Settings/LocalSetupCard.tsx:155`). Die allgemeine Empfehlung
liefert schon bei `platform === 'win32'` PolyStrata; erst die zweite Prüfung berücksichtigt
NVIDIA-Karte, Treiber, Speicher und freien Platz und kann den Plan ablehnen
(`app/src/shared/llamacppSetup.ts:63`, `app/src/shared/polystrataSetup.ts:180`).

Die eigentliche Karte hat automatisches Prüfen, Ein-Klick-Ablauf, Mitstarten und drei weiterhin
offene Schritte mit Warte-, Fehler- und „kein Modell“-Zuständen
(`app/src/renderer/components/Settings/PolystrataSetupCard.tsx:33`, `:87`, `:141`, `:148`,
`:160`, `:189`). Würde man die vier Programme pauschal hinter „Anderes Programm verwenden“
einsortieren und nur die allgemeine Empfehlung prominent lassen, verlören gerade die drei
Einrichtungen ihren funktionalen Einstieg. Für einen Windows-Rechner ohne geeignete Karte
ist „empfohlen“ außerdem noch keine erfüllbare Empfehlung.

Vorschlag: Die Windows-Karte ausdrücklich in Inventar und Zielbild aufnehmen und mit der
Empfehlung als zusammenhängenden Block verschieben. Offene Schritte, Hardwarebefund,
Fortschritt, erneutes Starten/Verbinden, Abbruch des Wartens und Mitstarten erhalten.
Bei fehlender Eignung einen sichtbaren alternativen Einrichtungsweg nennen. Das erfüllt die
Nutzerregel „nummeriert und offen“; ein generischer Experten-Aufklapper tut es nicht.

### F05 — „Ein Suchmodell“ würde zwei unabhängige Auswahlen verschleiern
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:74  
Status: [OFFEN]

Beschreibung: D4 trifft nur auf das Beschriftungspaar innerhalb des KI-Tabs zu. Die dortige
Auswahl „Suchmodell für ähnliche Notizen“ schreibt `ollama.projectRagEmbeddingModel`
(`app/src/renderer/components/Settings/Settings.tsx:1784`). Genau daraus liest der
Vault-Index sein Modell (`app/src/main/index.ts:896`), und die Index-Karte zeigt den vom Main
gemeldeten Wert nur an (`app/src/renderer/components/Settings/VaultIndexSection.tsx:147`).
Smart Connections verwendet dagegen einen eigenen Komponenten-Zustand `selectedModel`, wählt
aus seiner Modellliste selbst vor und hat im Panel einen eigenen Picker
(`app/src/renderer/components/SmartConnectionsPanel/SmartConnectionsPanel.tsx:351`, `:414`,
`:859`). Seine Einbettungsaufrufe und sein Cache nutzen diesen Wert (`:441`, `:524`).
„Für ähnliche Notizen“ ist am zentralen Picker damit bereits eine irreführende Beschriftung.
Ein gemeinsamer Bereich auf Seite 4 macht daraus noch keinen gemeinsamen Modellregler.

Vorschlag: Für Stufe A den tatsächlichen Geltungsbereich benennen, etwa „Suchmodell für
Vault- und Projektsuche“, und die eigene Auswahl bei „Ähnliche Notizen“ erklären/verlinken.
Nicht suggerieren, dass die Änderung des ersten Felds auch Smart Connections umstellt.
Soll es künftig wirklich eine gemeinsame Vorgabe geben, ist das eine gesonderte
Verhaltensänderung mit Umgang mit bestehenden Auswahlen und Indizes. Bei einem Modellwechsel
meldet der Vault-Index heute gegebenenfalls nötigen Neuaufbau
(`app/src/renderer/components/Settings/VaultIndexSection.tsx:179`); das ist kein reines Umbenennen.

### F06 — Die Notizensuche braucht einen zweiten lokalen Dienst, auch nach erfolgreicher KI-Einrichtung
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:113  
Status: [OFFEN]

Beschreibung: „Vault-Index, Suchmodell, ähnliche Notizen“ benennt Inhalte, aber noch keinen
vollständigen Einrichtungsweg. Der Vault-Index baut und sucht über Ollama mit lokaler
Modellprüfung (`app/src/main/rag/vaultIndexer.ts:392`,
`app/src/main/rag/vaultRetrieve.ts:397`, `app/src/main/rag/embed.ts:57`). Das gilt auch bei
PolyStrata, llama.cpp, LM Studio oder einem Anbieter als Chat-Weg. Smart Connections kann
dagegen bei echtem LM Studio dessen Einbettungen verwenden
(`app/src/shared/localServer.ts:113`,
`app/src/renderer/components/SmartConnectionsPanel/SmartConnectionsPanel.tsx:398`).

Zwei bestehende Hindernisse dürfen nicht als fachliche Voraussetzungen übernommen werden:
Die Index-Karte wird bei LM Studio wegen `embedOllama` ganz verborgen; der Modellpicker
erscheint zusätzlich erst bei erreichbarem Ollama und aktivem `project-rag`
(`app/src/renderer/components/Settings/Settings.tsx:1888`, `:1774`). Der benötigte
Ollama-Download ist unter PolyStrata/llama.cpp nicht sichtbar (`:1814`). Ein simples
Wiederverwenden von `handlePullModel` auf der Suchseite wäre ebenfalls falsch: Nach dem
Download setzt dieser Handler das geladene Modell als Standardmodell und die Laufzeit auf
Ollama (`app/src/renderer/components/Settings/Settings.tsx:1219`). Ein zusätzlich geladenes
Einbettungsmodell darf die funktionierende Text-KI nicht ersetzen.

Vorschlag: Auf der Suchseite offen erklären und prüfen: Modul an → Ollama erreichbar →
lokales Einbettungsmodell vorhanden → Index für diesen Vault einschalten/aufbauen → Frage
stellen. Textmodell und Einbettungsmodell als zwei Aufgaben zeigen, mit getrenntem Zustand.
Den Download für die Suche ohne Wechsel von Textmodell/Laufzeit planen. LM Studio nicht als
Grund zum Verbergen des Vault-Index verwenden. Auch der fehlende Vault braucht einen
sichtbaren nächsten Schritt: `VaultIndexSection` liefert ohne Vault oder Status derzeit
`null` (`app/src/renderer/components/Settings/VaultIndexSection.tsx:117`).

### F07 — Anbieterfreigabe und Standardweg sind zwei verschiedene Entscheidungen
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:103  
Status: [OFFEN]

Beschreibung: D5 nennt dieselbe Frage zweimal, obwohl „an OpenRouter senden dürfen“ und „an
LLMBase senden dürfen“ unterschiedliche Empfänger freigeben. Beide können für dieselbe
Funktion gleichzeitig erlaubt sein; `cloudRoutesForFeature` liefert dann beide Wege
(`app/src/shared/llmBackend.ts:196`). Ein einzelnes Auswahlfeld „lokal/OpenRouter/LLMBase“
pro Zeile könnte diesen bestehenden Zustand nicht verlustfrei darstellen. Umgekehrt sind
die zwei sichtbaren Standardweg-Schalter keine unabhängigen Werte: Beide schreiben denselben
`ollama.defaultCloudProvider` (`app/src/renderer/components/Settings/CloudProviderSection.tsx:264`,
`app/src/renderer/stores/uiStore.ts:292`).

Die tatsächliche Auswahl bleibt nochmals etwas anderes: Eine lokale Tab-Wahl gewinnt; sonst
wirkt der bevorzugte freigegebene Anbieter, ohne lokales Modell ersatzweise der erste erlaubte
Anbieter (`app/src/shared/llmBackend.ts:235`). Bei eingerichtetem lokalem Modell und
`defaultCloudProvider: null` darf eine Freigabetabelle deshalb nicht behaupten, das Aktivieren
eines Anbieters schalte alle betreffenden Funktionen auf ihn um.

Vorschlag: Stufe C als verlustfreie Darstellung definieren: Funktionen als Zeilen, unabhängige
Anbieterfreigaben als Spalten; separat genau eine Wahl „Standard für neue Chats/Aufträge“ mit
klarer Erklärung der Tab-Ausnahmen. Bestehende Mehrfachfreigaben und ruhende Einstellungen
erhalten. „Gespeichert erlaubt“, „wegen fehlendem Schlüssel/Modell nicht nutzbar“ und „durch
nur lokal gesperrt“ unterscheiden (`app/src/shared/llmBackend.ts:117`, `:200`). Die Tabelle
kann das vorhandene Datenmodell darstellen; eine exklusive Route je Funktion wäre ein neues
Modell und braucht eine eigene Entscheidung.

### F08 — Die sieben Schalter bilden keine einheitliche Freigabeliste
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:102  
Status: [OFFEN]

Beschreibung: Die Bestandszählung verdeckt verschiedene Datenarten und Speicherregeln:

- Sechs Schalter kommen aus `cloudFeatures`, darunter getrennt normaler Chat, Fragen an
  Vault-Notizen und Mail-Assistent (`app/src/shared/llmBackend.ts:78`). Der siebte ist eine
  versionierte Zustimmung für Chat-Bilder je Anbieter, abhängig von der Chat-Freigabe
  (`app/src/renderer/components/Settings/CloudProviderSection.tsx:283`). Er ist kein siebter
  `CloudFeatureId`.
- Die E-Mail-Analyse gehört nicht zu diesen sechs Freigaben. Sie wird über
  `email.analysisModel` und Anbieter-Sentinels gewählt; `cloudModules` merkt nur die frühere
  Bestätigung. Zusätzlich kann ein eigenes Anbieter-Modell für die Analyse existieren
  (`app/src/renderer/components/Settings/EmailSettingsTab.tsx:241`,
  `app/src/renderer/stores/emailStore.ts:553`, `:565`). Eine Tabelle „alle Funktionen“ ohne
  diese Zeile wäre unvollständig; eine Zeile, die nur `cloudModules` ändert, wäre wirkungslos.
- Die Agent-Zustimmung ist ein eigener, anbieterübergreifender Versionswert. Der Main prüft
  bei Cloud-Läufen sowohl Anbieter-Opt-in als auch diese Zustimmung
  (`app/src/shared/agentRoute.ts:95`). Die Bild-Generierung verwendet wiederum den
  Modulschalter und einen eigenen Google-Schlüssel, nicht `CloudProviderSettings`
  (`app/src/renderer/components/Settings/ImageGenerationSection.tsx:70`). Die Karte hat heute
  auch nicht die Modell-/Testfelder der beiden Textanbieter (`:76`).

Für Bilder und Vault-Freigaben existieren bewusst sofortiges Speichern, Sperre während des
Schreibens und Rücknahme bei Fehlern (`app/src/renderer/stores/uiStore.ts:2160`, `:2203`).
`CloudProviderSection` besitzt zudem funktionsspezifische Bestätigungstexte
(`app/src/renderer/components/Settings/CloudProviderSection.tsx:165`). Ein
generischer Tabellen-Setter wäre keine reine Darstellungsänderung.

Vorschlag: Vor Stufe C je Zeile Quelle, Empfänger, Voraussetzung, tatsächliche Wirkung,
Bestätigungsdialog und Speicherweg festhalten. Chat, Vault-Auszüge, Mail-Inhalte und Bilder
nicht zu einem allgemeinen „Chat darf ins Netz“ zusammenziehen. E-Mail-Analyse und
Bild-Generierung entweder korrekt abbilden oder mit eindeutigem Status auf ihre eigene
Einrichtung verweisen. Die Agent-Zustimmung samt Kostengrenze ausdrücklich als Agent-Einstellung
belassen; die Kostengrenze ist kein allgemeines Anbieterbudget
(`app/src/renderer/stores/uiStore.ts:863`).

### F09 — „Was verlässt meinen Rechner?“ wird auf Seite 2 nicht vollständig beantwortet
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:100  
Status: [OFFEN]

Beschreibung: Die Überschrift verspricht einen Überblick über Datenwege, die Liste nennt aber
nur Textanbieter, Bild-Generierung, Agent-Cloud und Verlauf. Websuche und externe Dienste
werden auf Seite 3 verlagert. „KI nur auf diesem Rechner“ ist kein allgemeiner Netzschalter:
Die bestehende Oberfläche nennt Websuche und Sprachausgabe ausdrücklich als eigene Schalter
(`app/src/renderer/components/Settings/LocalOnlySection.tsx:40`,
`app/src/renderer/utils/translations.ts:89`). Die Websuche hat eigene Empfänger und Schlüssel
(`app/src/renderer/components/Settings/WebResearchSection.tsx:178`, `:222`); die Shell hat eine
eigene Netzwerkfreigabe (`app/src/renderer/components/Settings/AgentShellSection.tsx:61`).
MCP verbindet Dienste unabhängig von den zwei Textanbieter-Karten
(`app/src/renderer/components/Settings/McpSection.tsx:369`, `:417`). Ebenso existieren
Ollama-Cloud-Wege außerhalb der Anbieterfreigabetabelle (`app/src/shared/agentRoute.ts:69`).
Ein Einsteiger könnte auf Seite 2 alles für lokal halten und auf Seite 3 dennoch Datenwege
einrichten, ohne die Wirkung auf seine erste Antwort zu sehen.

Vorschlag: Entweder den Bereich enger „KI-Anbieter und ihre Freigaben“ nennen oder die übrigen
Datenwege als kurze, sichtbare Statuszeilen mit direkten Sprüngen aufnehmen. Den Geltungsbereich
von „nur auf diesem Rechner“ direkt am Schalter erklären, auch nach einer Umbenennung.
Keine neue Aussage „kein Internetverkehr“ und keine pauschale Gleichsetzung „Ollama = lokal“.
Die Aufbewahrung darf hier liegen, muss aber als Aufbewahrung des gespeicherten Chat-Verlaufs
erkennbar bleiben, nicht als Löschregel des Cloud-Anbieters
(`app/src/renderer/components/Settings/Settings.tsx:1905`).

### F10 — Websuche unter „Was der Agent darf“ reproduziert D2
Schwere: mittel  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:107  
Status: [OFFEN]

Beschreibung: Ein Nutzer, der nur im Chat recherchieren will, muss weiter wissen, dass seine
Einrichtung unter „Agent“ liegt. Der erklärende Satz hilft erst nach dem Auffinden. Der Chat
springt aus seinem Globus gerade direkt zu `ai-webresearch`
(`app/src/renderer/components/Agent/PetrolChat.tsx:1271`); der Agent besitzt einen eigenen
Schalter je Lauf (`app/src/renderer/components/Agent/AgentView.tsx:1042`). Auch
Recherche-Schleife und Quellenmarkierungen sind Chat-Einstellungen, die heute direkt unter
der gemeinsamen Suchanbieter-Einrichtung stehen
(`app/src/renderer/components/Settings/Settings.tsx:1939`).

Die Verschiebung der Abrufstatistik zu „Modelle und Leistung“ schafft eine zweite falsche
Zuordnung: Sie zählt Webabrufe getrennt für Chat und Agent, mit Ursachen wie HTTP-Fehler,
Zeitüberschreitung und browserpflichtiger Seite; sie misst keine Modellleistung
(`app/src/renderer/components/Settings/WebFetchStatsSection.tsx:10`, `:39`, `:54`).

Vorschlag: Websuche als gemeinsame Einrichtung für Chat und Agent benennen und erreichbar
halten. Chat-Optionen dort klar als solche gruppieren; Agent-Freigabe je Lauf im Agenten
lassen. Abrufstatistik als Detail der Websuche behalten. Den offenen nummerierten
Websuchschritt des Anbieter-Onboardings erhalten
(`app/src/renderer/components/Onboarding/CloudSetup.tsx:149`, `:253`), statt ihn als
fortgeschrittene Agent-Fähigkeit verschwinden zu lassen.

### F11 — Ein Gesamturteil verliert Modul-Eignung und die wirksame Modellwahl
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:97  
Status: [OFFEN]

Beschreibung: Ein einziges Klartext-Urteil benötigt eine Regel, die der Vorschlag nicht nennt.
Schon Qwen 4 ist für das Gehirn gelb, für Aufgaben aus E-Mails grün und für den Notiz-Agenten
gelb (`app/src/shared/modelCompatibility.ts:330`, `:389`, `:644`). Warnung und tatsächliche
Sperre sind verschieden (`app/src/shared/modelCompatibility.ts:1054`). „Geeignet“ für das
Modell insgesamt wäre damit zu stark, ein pauschales „mit Vorbehalt“ wenig hilfreich.

Hinzu kommen bestehende Vorgaben: Unter Ollama kann das E-Mail-Feld eine Modul-Vorgabe und
diese wiederum das Standardmodell überstimmen; bei lokalem Server verwendet
`effectiveModuleModel` dessen Standardmodell (`app/src/shared/localServer.ts:207`). Die
Matrix zeigt diese Priorität und sperrt ruhende Vorgaben bei Server-Laufzeiten
(`app/src/renderer/components/Settings/ModelCompatibilitySection.tsx:75`, `:109`, `:483`).
Der interaktive Agent hat zusätzlich seinen eigenen Resolver für Tab-Wahl und verfügbare
Servermodelle (`app/src/renderer/components/Agent/AgentView.tsx:237`). „Ein Modell für alles“
darf daher nicht als neue, ungeprüfte Anzeigeformel eingeführt werden. Wer nur das
Standardmodell wechselt, muss erkennen, welche wirksamen Vorgaben davon unberührt bleiben.

Vorschlag: Kurze funktionsbezogene Aussagen und aktive Sperren direkt bei der Auswahl
erhalten, etwa „Für E-Mail geeignet; beim Gehirn und Agenten Vorbehalte“ mit Link zu den
Gründen. „Abweichende Modelle aktiv“ bzw. „Vorgaben ruhen bei dieser Laufzeit“ sichtbar lassen.
Die ausführliche Tabelle kann einklappbar sein; aktuelle Warnungen, Vorrang anderer Felder
und die Möglichkeit, eine nicht wirksame Vorgabe zu verstehen, dürfen nicht ausschließlich
auf einer Expertenseite liegen. Fortgeschrittene brauchen weiterhin den gespeicherten und
den tatsächlich verwendeten Wert samt Herkunft.

### F12 — „Kontextfenster“ bezeichnet je Laufzeit eine andere Bedienhandlung
Schwere: mittel  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:118  
Status: [OFFEN]

Beschreibung: Der offene Punkt in Zeile 143 ist eine Voraussetzung für die Ordnung.
`AgentContextCard` zeigt drei verschiedene Karten; LM Studio fällt in die deaktivierte
Ollama-Karte (`app/src/renderer/components/Settings/AgentContextCard.tsx:18`, `:157`, `:173`).
Bei Ollama beeinflusst die Einstellung lokale Agentenaufrufe über `numCtx`
(`app/src/main/noteAgent/ipc.ts:587`). Bei llama.cpp schreibt derselbe gespeicherte Wert die
Startoption `-c` des Servers und betrifft damit dessen Anfragen; der Nutzer muss den
Neustart gesondert auslösen und sieht gewolltes und laufendes Fenster getrennt
(`app/src/shared/llamacppSetup.ts:143`,
`app/src/renderer/components/Settings/AgentContextCard.tsx:64`, `:100`). Auch das Agent-Budget
liest dort die Einstellung als Obergrenze (`app/src/main/noteAgent/ipc.ts:602`).

PolyStrata hat hier dagegen keinen Regler, sondern eine Anzeige des Serverfensters samt
Abweichung zur Agent-Annahme (`app/src/renderer/components/Settings/AgentContextCard.tsx:119`).
Ein einheitlicher Regler unter „Leistung“ würde deshalb entweder Wirkung versprechen, die
es nicht gibt, oder den erforderlichen llama.cpp-Neustart verschleiern. Das Verschieben
allein trennt außerdem den gemeinsam gespeicherten Wert nicht nach Laufzeit.

Vorschlag: Im Konzept pro Laufzeit beschreiben: „Agent kann pro Auftrag lesen“ bei Ollama,
„Fenster des Modellservers – gilt nach Neustart“ bei llama.cpp, „Vom Server vorgegeben“ bei
PolyStrata/LM Studio. Laufendes und eingestelltes Fenster, fehlende Erreichbarkeit und nötigen
Neustart offen lassen; Messdetails dürfen in den Aufklapper. Keine Änderung der bestehenden
Obergrenzen oder Einführung neuer Regler als Nebenwirkung der Neuordnung.

### F13 — „Erklärungen in den Aufklapper“ versteckt Voraussetzungen und konkrete Folgen
Schwere: mittel  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:111  
Status: [OFFEN]

Beschreibung: Die Regel ist zu pauschal für D6 und widerspricht ohne Ausnahme der geforderten
Transparenz. Unter „Fest, nicht einstellbar“ stehen auch Bedienfolgen: Rechner-Steuerung
öffnet eine Kopie statt des später übernommenen Ergebnisses, Mail geht an Apple Mail und
Webrecherche ist nicht kombinierbar
(`app/src/renderer/components/Settings/ComputerControlSection.tsx:197`, `:209`). Externe
MCP-Werkzeuge schließen Shell, Websuche, Rechner-Steuerung und Bilderzeugung im selben Lauf
aus (`app/src/renderer/components/Settings/McpSection.tsx:422`). Der Agent schaltet beim
Aktivieren der Websuche Shell/Rechner entsprechend aus
(`app/src/renderer/components/Agent/AgentView.tsx:1047`). Einzelne Karten nach dem Schema
„einschalten und nutzen“ vermitteln diese Wechselwirkungen nicht.

Für Windows nennen Shell und Rechner-Steuerung die fehlende Unterstützung ausdrücklich
(`app/src/renderer/components/Settings/AgentShellSection.tsx:87`,
`app/src/renderer/components/Settings/ComputerControlSection.tsx:215`). Das darf nicht hinter
einer allgemeinen Fähigkeiten-Seite verschwinden. Ebenso sind Speicherwarnungen keine
optionalen Messberichte: Der Picker zeigt einen zu großen Modellbedarf, und die
Ollama-Mischwarnung berücksichtigt zusätzliche Modul-/Mail-Modelle
(`app/src/renderer/components/Shared/ModelRamWarning.tsx:11`,
`app/src/renderer/components/Settings/ModelMixRamNote.tsx:35`). PolyStrata zeigt einen
knappen Grafikspeicher ausdrücklich als Warnung
(`app/src/renderer/components/Settings/PolystrataMemoryCard.tsx:83`).

Vorschlag: Nur Hintergrund und Messherkunft zuklappen. Voraussetzungen, nicht verfügbare
Funktionen, aktive Schutzgrenzen, Ausschlüsse anderer Fähigkeiten und Warnungen bei der
betroffenen Handlung offen zeigen. Für Fortgeschrittene Details nahe beim jeweiligen
Problem anbieten, statt alle Diagnosen auf Seite 5 zu sammeln. Bereits vorhandene offene
Einrichtungsschritte erhalten, insbesondere bei PolyStrata und MCP
(`app/src/renderer/components/Settings/PolystrataSetupCard.tsx:148`,
`app/src/renderer/components/Settings/McpSection.tsx:390`).

### F14 — Anker erhalten reicht nicht: Zielseite, Zustand und Öffnen gehören zusammen
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:127  
Status: [OFFEN]

Beschreibung: Der bestehende Sprung setzt zuerst einen Tab und sucht anschließend nach
90 ms ein DOM-Element; ein Anker bestimmt heute nicht selbst seine Seite
(`app/src/renderer/components/Settings/Settings.tsx:958`, `:972`). `App` übernimmt externe
Tab-/Anker-Paare unverändert (`app/src/renderer/App.tsx:378`). Nur alte Ankernamen auf neuen
Seiten weiterzuverwenden würde Aufrufe mit `tab: 'ai'` daher nicht reparieren.

Die Bestandsliste fehlt außerdem an folgenden entscheidenden Stellen:

- Die Zugangsdaten-Seite springt für den Google-Schlüssel nur auf `ai`, ohne Anker
  (`app/src/renderer/components/Settings/CredentialsSettings.tsx:88`, `:138`). Eine reine
  Anker-Weiterleitung erreicht diesen Fall nicht. Auch die Typen der Tabs und der externen
  Hilfsfunktionen sind festgelegt (`app/src/renderer/components/Settings/settingsTypes.ts:7`,
  `app/src/renderer/components/Agent/PetrolChat.tsx:98`).
- Suche und Modul-Sprünge haben eigene Sichtbarkeitsregeln. Websuche führt bei abgeschaltetem
  Modul zum Modul-Tab; Shell/Rechner werden aus der Suche ausgefiltert. MCP und Smart
  Connections besitzen dagegen `ModuleOffCard` am Konfigurationsanker
  (`app/src/renderer/components/Settings/Settings.tsx:1098`, `:1129`, `:1956`, `:1969`).
  Die beiden Suchziele für Einbettung/Index hängen zusätzlich an Laufzeit und `project-rag`
  (`:1136`), der tatsächliche Einbettungs-Picker sogar an der Ollama-Verbindung (`:1774`).
- Ein Ziel in einem geschlossenen `Details` ist nicht im DOM. `Details` übernimmt
  `defaultOpen` nur bei seiner Initialisierung; die Matrix verwendet dafür bisher
  `initialAnchor`, während die interne Suche diesen Prop nicht setzt
  (`app/src/renderer/components/Settings/SettingsUI.tsx:270`, `:282`,
  `app/src/renderer/components/Settings/Settings.tsx:1810`).

Vorschlag: Für Stufe B eine zentrale Zuordnung „Ziel → Seite + Abschnitt + nötiger offener
Aufklapper + Ersatzanzeige bei deaktiviertem Modul“ verlangen. Externe Altpaare, interne
Suche, `MODULE_CONFIG_TABS` und ankerlose Aufrufe gemeinsam behandeln; die vorhandenen
Begriffe als Suchsynonyme erhalten. Bei ausgeschaltetem Modul auf dem Ziel eine
`ModuleOffCard` oder einen eindeutigen Aktivierungsweg zeigen, nicht still ins Leere
scrollen. Die Sprünge auch bei schon geöffneten Einstellungen und bereits gemounteten
Aufklappern prüfen. Das ist mehr als ein Umbenennen der fünf Navigationsziele.

### F15 — Die Aufteilung verändert Datenladen und komponentenübergreifende Übergaben
Schwere: mittel  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:134  
Status: [OFFEN]

Beschreibung: Stufe B nennt Navigation, Anker und Suche, nicht den Lebenszyklus der Inhalte.
Die Modell-/Verbindungsprüfung wird derzeit nur für eine feste Liste aktiver Tabs ausgelöst,
darunter `ai` (`app/src/renderer/components/Settings/Settings.tsx:1162`). Neue Einstellungsseiten
ohne diese Anbindung bekämen keine gleichwertige Prüfung. Die gespeicherten Modelllisten und
die Verbindungszustände liegen weiterhin in der Shell (`:986`); nach einem fehlgeschlagenen
Servercheck wird der Zustand geändert, die Liste aber in diesem Zweig nicht neu gesetzt
(`:1265`). Eine neu entworfene Statusanzeige darf diese Daten nicht pauschal als aktuellen
Beleg für Nutzbarkeit übernehmen.

Der Speicherbild-Sprung transportiert zusätzlich zum Anker das konkrete Modell, dessen
Messwert und das gewählte Fenster. Eine gemountete Karte erhält ein Ereignis, eine später
eingehängte Karte holt die wartende Anfrage ab
(`app/src/renderer/utils/memoryPictureClient.ts:91`,
`app/src/renderer/components/Settings/MemoryPictureCard.tsx:33`). Wird der Aufklapper oder
die Seite anders eingehängt, muss genau diese Übergabe erhalten bleiben. Das automatische
Verbinden während langer Downloads ist dagegen absichtlich auf App-Ebene angesiedelt
(`app/src/renderer/utils/useLocalSetupAutoConnect.ts:78`, `:93`); ein manuell gewählter
Laufzeitwechsel beendet das Warten (`app/src/renderer/components/Settings/Settings.tsx:1687`).

Vorschlag: Stufe B um Zustandsbesitz, Laden/Aktualisieren, verzögerte Antworten,
Mounten/Aushängen und die Speicherbild-Übergabe ergänzen. Autoverbinden nicht in eine neue
Einrichtungsseite ziehen. Bei Navigation während eines Downloads, Schließen der Einstellungen
und Wiederöffnen muss der Vorgang weiterlaufen und derselbe Zustand erscheinen. Die
Tab-Aufteilung ohne diese Festlegung ist keine rein optische Änderung.

### F16 — Fünf Seiten sind noch keine einfachere Ordnung; vor Windows nur eine begrenzte Stufe A
Schwere: mittel  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:86  
Status: [OFFEN]

Beschreibung: Der Entwurf macht aus vier Fragen fünf gleichrangige Seiten, verteilt aber
zusammenhängende Handlungen: Anbieter-Einrichtung über 1/2/3, lokales Erstmodell über 1/5,
Recherche und ihre Fehlerdiagnose über 3/5. Die vorhandene Navigationsgruppe enthält bereits
Module, Integrationen und bedingte Modul-/Plugin-Seiten
(`app/src/renderer/components/Settings/Settings.tsx:1442`). Vier weitere Einträge ersetzen
Scrollstrecke durch Navigationsentscheidungen. Die Bestandsaufnahme einer llama.cpp-Sitzung
liefert keinen Nachweis, dass diese Entscheidungen für Einsteiger leichter werden; die
aufgelisteten Gegenfälle sprechen zunächst dagegen.

Vorschlag: Zuerst eine Ordnung mit drei Bereichen innerhalb des bestehenden Einstiegs
„KI & Modelle“ konkretisieren:

1. **KI einrichten und nutzen:** vollständiger lokaler oder Anbieter-Weg, zutreffender Zustand,
   Standard für neue Chats/Aufträge, sichtbare Datenfreigaben. Modell- und Verbindungsdetails
   unmittelbar am jeweiligen Weg, mit direkt erreichbaren Warnungen und Modul-Ausnahmen.
2. **Notizen und Web durchsuchen:** Vault-/Projektsuche, ähnliche Notizen und gemeinsame
   Websuche als unterscheidbare Karten. Jeweils Voraussetzungen und erster Schritt offen,
   Gewichte, Reranker und Abrufstatistik als Details an Ort und Stelle.
3. **Werkzeuge des Agenten:** Gedächtnis, Shell, Rechner-Steuerung und externe Dienste mit
   Plattformgrenzen und gegenseitigen Ausschlüssen. Cloud-Zustimmung/Kostengrenze von hier
   direkt erreichbar, ohne zweite unabhängige Kopie derselben Einstellung.

Das ist eine prüfbare Alternative, keine bereits bewiesene bessere Oberfläche. Sie bewahrt
den einen Einstieg und ordnet nach vollständigen Handlungen; eine eigene Expertenseite ist
dafür nicht erforderlich. Erst mit konkreten Einsteiger-Aufgaben prüfen, ob überhaupt
getrennte Seiten nötig sind.

Vor dem Einstieg der drei Windows-Einrichtungen ist **nur eine begrenzte Stufe A vertretbar**:
bestehende Karten samt Verhalten erhalten, Windows-Empfehlung und offene PolyStrata-Schritte
zusammen vor die manuelle Programmwahl stellen, echte Beschriftungsfehler berichtigen,
Suchkarten benachbart anordnen und Agent-Zustimmung/Kostengrenze zusammenführen.
Keine Freigaben zusammenlegen, kein neues Betriebsmodus-Feld, kein Umzug notwendiger
Einrichtungsschritte auf eine Expertenseite. Stufe B und C zurückstellen.

Auch Stufe A ist vor Auslieferung am Windows-Einrichtungsweg zu prüfen: frisches und
vorhandenes Profil, geeignete/ungeeignete Hardware, Server aus/ladend/ohne Modell, Download
bei geschlossenen Einstellungen, Wiederverbinden und Mitstarten. Dazu Gegenproben mit
reinem Anbieter-Nutzer auf 8 GB und mit Ollama-/LM-Studio-Einrichtung. Die Prüfgrenze ist
real: Der dokumentierte Windows-Nachweis betrifft nur die dreischrittige Einrichtung mit
Inkling; Ein-Klick-Weg, Warten und Mitstarten sind dort ausdrücklich noch nicht gelaufen
(`.claude/rules/local-servers.md:30`). Dieses Review ersetzt diesen Nachweis nicht.

Runde 2 (agy, 16.12.2026)

Prüfstand: Commit `8601d515` plus uncommittete Änderungen der Stufe A in `Settings.tsx`,
`translations.ts` und `i18n/settingsPages.ts` (ohne `memoryPicture.ts`). Geprüft gegen den
echten Code, ohne GUI-Lauf auf Windows.

Kurzantworten auf die fünf Fragen zu Zielbild v2 und Stufe A (Belege in F17–F25):

| Frage | Kurzbefund |
|---|---|
| 1. Kontextfenster & Speicherbild | Zwei Prämissen der Frage stimmen im Code nicht: Für llama.cpp und LM Studio existiert kein Speicherbild (`MemoryPictureCard.tsx:99` liefert `null`), und LM Studio zeigt kein Serverfenster, sondern die deaktivierte Ollama-Karte (`AgentContextCard.tsx:157`). Auch unter Ollama deckt das Speicherbild alle genutzten Modelle ab, nicht nur den Agenten (`MemoryPictureCard.tsx:50`). F20. |
| 2. „Was den Rechner verlässt“ in Bereich 1 | Nein — Bereich 1 versammelt rund 12–15 Karten (~70 % der alten 8500-px-Seite) und verdoppelt die Anbieter-Oberfläche (`CloudSetup` + `OpenRouterSection`/`LLMBaseSection` + doppelte `WebSearchSetup`). Außerdem löst `CloudSetup` beim Einhängen ohne `localOnly`-Prüfung einen Netzabruf an LLMBase aus (`CloudSetup.tsx:63`, `main/index.ts:10752`). F21. |
| 3. Notizensuche-Zustände & Download ohne Seiteneffekt | Neun reale Zustände plus getrennte Antwort-Route nötig; `petrolVaultFollowUp` läuft auf lokalen Servern (`main/index.ts:6520`), ist in den Einstellungen aber noch falsch ausgeblendet (`Settings.tsx:1899`). Ein eigener Suchmodell-Download ohne `handlePullModel`-Seiteneffekt ist über `ollama-pull-model` möglich, bricht aber an `onOllamaPullProgress` (`main/preload.ts:427`: `removeAllListeners`, kein Unsubscribe, kein Modell-Tag) und beim Bereichswechsel. F23. |
| 4. Seitenzustand für den Bereich | Reicht nicht: bricht bei schon geöffneten Einstellungen mit identischem `(tab, anchor)` (`App.tsx:382`, `Settings.tsx:972`), kollidiert mit Tab-Wechsel (`Settings.tsx:1482`, `:2144`) und Scroll-Reset (`:1417`), öffnet gemountete `Details` nicht (`SettingsUI.tsx:270`) und vernichtet beim Bereichswechsel laufenden lokalen Zustand (`PolystrataSetupCard`, `LlamaCppContextCard`, `CloudProviderSection`). F24. |
| 5. Ist Stufe A fehlerfrei? | Nein. Vier konkrete Mängel: gestrecktes `.sui-seg` in `<Row stacked>` + `disabled`-Lücke + falscher `runtimeHint` (F17); tote Verweise auf `ai-embedding` bei getrenntem Ollama + Sprung „Modelle“ überspringt `ai-runtime` + `Embedding-Modell`-Rest + falsche Such-Keywords (F18); zu enger Verbraucher-Hinweis und `0 von 3 aktiv`-Verzerrung (F19). |

### F17 — Stufe A: Verschobener Laufzeit-Umschalter streckt `.sui-seg`, trennt `disabled` vom Hauptschalter und behauptet eine Automatik, die es für Ollama/Windows ohne GPU nicht gibt
Schwere: mittel  
ADR-Stelle: app/src/renderer/components/Settings/Settings.tsx:1732  
Status: [OFFEN]

Beschreibung: Das Verhalten von `onChange` des verschobenen Laufzeit-Umschalters ist unverändert
übernommen (`app/src/renderer/components/Settings/Settings.tsx:1736-1745`), und ein Klick auf die
bereits aktive Option löscht `selectedModel` nicht, weil `Segmented` dagegen schützt
(`app/src/renderer/components/Settings/SettingsUI.tsx:311`). Drei konkrete Mängel hat der Umzug
dennoch:

1. **Kaputtes Layout durch `stacked` + `Segmented`:** `Settings.tsx:1732` ist die einzige Stelle
   in den gesamten Einstellungen, die `<Segmented>` in `<Row stacked>` setzt. `.sui-row.is-stacked
   .sui-row-control` setzt `flex-direction: column; align-items: stretch;`
   (`app/src/renderer/components/Settings/SettingsUI.css:200-203`). `.sui-seg` ist `display:
   inline-flex` mit Rahmen (`:339-343`), seine Buttons haben aber kein `flex: 1` (`:348-357`).
   Dadurch zieht sich der Rahmen von `.sui-seg` über die volle Kartenbreite, während die vier
   Knöpfe links stehen bleiben und rechts eine leere Fläche im Rahmen entsteht.
2. **Unverständlicher und inkonsistenter `disabled`-Zustand:** Vorher stand der Umschalter direkt
   neben dem Hauptschalter im Kopf (`Settings.tsx:1687`). Jetzt liegt er — unter Windows hinter
   `LocalSetupCard` und der kompletten `PolystrataSetupCard` (`:1723-1725`) — mehrere
   Bildschirmhöhen darunter. Bei `!ollama.enabled` ist `<Segmented>` gesperrt (`:1746`), `<Row>`
   erhält aber kein `disabled`-Prop (`:1732`), es gibt keinen Hinweis auf den Hauptschalter ganz
   oben, und Port-Feld samt „Verbinden“-Knopf direkt darunter (`:1750-1755`) bleiben im Gegensatz
   zu Laufzeit und Modellpicker (`:1762`) bedienbar.
3. **Falscher Hinweistext für Ollama und Windows ohne geeignete Karte:** `settings.aiTab.runtimeHint`
   behauptet pauschal „Die Empfehlung für diesen Rechner stellt es selbst ein“ / „The
   recommendation for this computer sets it up itself“
   (`app/src/renderer/utils/i18n/settingsPages.ts:13`, `:459`). Für Macs unter 30 GB, Intel-Macs
   und Linux ohne geeignete NVIDIA-Karte empfiehlt `LocalSetupCard` Ollama ohne jeden Knopf und
   stellt nichts ein (`app/src/shared/llamacppSetup.ts:67-77`,
   `app/src/renderer/components/Settings/LocalSetupCard.tsx:158-166`). Auf Windows ohne geeignete
   NVIDIA-Karte widersprechen sich drei Karten in Folge: `LocalSetupCard` nennt PolyStrata als
   Empfehlung (`app/src/renderer/utils/i18n/localSetup.ts:38`), `PolystrataSetupCard` sperrt den
   Ein-Klick-Knopf und verweist auf Ollama (`app/src/renderer/components/Settings/PolystrataSetupCard.tsx:132`,
   `app/src/renderer/utils/i18n/polystrata.ts:11`), und direkt darunter behauptet `runtimeHint`
   erneut, die Empfehlung stelle es selbst ein.

Vorschlag: Für `.sui-row.is-stacked .sui-seg` entweder `align-self: flex-start` setzen oder die
Zeile ohne `stacked` belassen. `disabled={!ollama.enabled}` konsistent an `<Row>` (mit kurzem
Hinweis auf den Hauptschalter) und an Port/Verbinden reichen. `runtimeHint` einschränken („Wo eine
Ein-Klick-Einrichtung verfügbar ist, stellt sie das Programm selbst ein; …“).

### F18 — Stufe A: Neue Verweise auf `ai-embedding` laufen bei getrenntem Ollama ins Leere; Sprungleiste und Suchindex sind ungenau
Schwere: hoch  
ADR-Stelle: app/src/renderer/utils/i18n/settingsPages.ts:345  
Status: [OFFEN]

Beschreibung: Stufe A hat Beschriftungen und Anker verschoben, dabei aber bestehende
Sichtbarkeitsbedingungen nicht nachgezogen:

1. **Toter Querverweis im Vault-Index und in der Suche:** Der neue Hinweis im Vault-Index sagt
   „Wird oben unter Modelle als ‚Suchmodell für Vault-Index und Projekte‘ gewählt.“ / „Chosen
   above under Models as ‚Search model for vault index and projects‘.“
   (`app/src/renderer/utils/i18n/settingsPages.ts:345`, `:770`). Die Vault-Index-Karte erscheint
   sobald `embedOllama && projectRagOn` gilt (`app/src/renderer/components/Settings/Settings.tsx:1892`),
   und der Suchindex bietet `ai-embedding` unter genau derselben Bedingung an (`:1091`, `:1137`).
   Die eigentliche Zeile `anchor="ai-embedding"` wird aber zusätzlich hinter
   `ollamaStatus === 'connected'` versteckt (`:1778`). Läuft llama.cpp, PolyStrata oder nur ein
   Cloud-Anbieter ohne laufendes Ollama, verweist der neue Satz im Vault-Index auf eine Zeile, die
   es oben nicht gibt, und der Suchtreffer „Suchmodell für Vault-Index und Projekte“ tut beim Klick
   nichts.
2. **Alte Such-Keywords überholen Smart Connections:** Der Eintrag `ai-embedding` in
   `Settings.tsx:1091` trägt weiter die Keywords `'suchmodell ähnliche notizen ... smart
   connections ähnlichkeit'` und steht vor `ai-smart-connections` (`:1113`). Wer nach „ähnliche
   Notizen“ oder „Smart Connections“ sucht, bekommt genau wieder den falschen Treffer zuerst —
   obwohl F05 belegt hat, dass dieses Feld Smart Connections gar nicht steuert.
3. **Sprungknopf „Modelle“ überspringt die neue erste Zeile:** `Settings.tsx:1695` springt weiter
   auf `ai-default-model` statt auf den Anfang der Karte (`ai-runtime` bzw. die Sektion). Weil
   `navigateToSetting` mit `block: 'center'` scrollt (`:964`), schiebt ein Klick auf „Modelle“ die
   Überschrift „Modelle“ samt neuer Zeile „Programm für lokale Modelle“ (`:1732`) und Port (`:1751`)
   aus dem Blickfeld nach oben weg. Zudem fehlt `Vault-Index` in der Sprungleiste (`:1695-1699`).
4. **Übrig gebliebener alter Begriff & fehlende Suchziele:** In derselben Vault-Index-Karte heißt
   es bei `settings.vaultIndex.reconcile.needs-rebuild` weiter „Embedding-Modell“ / „embedding
   model“ (`app/src/renderer/utils/i18n/settingsPages.ts:7`, `:453`). `PolystrataSetupCard` trägt
   `anchor="ai-polystrata"` (`app/src/renderer/components/Settings/PolystrataSetupCard.tsx:122`),
   taucht im Suchindex aber nicht auf — eine Suche nach „PolyStrata“ landet auf `ai-runtime`
   (`Settings.tsx:1088`), nicht auf der Windows-Einrichtungskarte. Der externe Sprung
   `AgentView.tsx:687` (`openSettingsAt('ai', 'ai-backend')`) landet weiter auf dem `<Hero>`
   (`Settings.tsx:1671`), der den Laufzeit-Umschalter nicht mehr enthält (nicht defekt, aber
   inkonsistent zur Suche `ai-backend` → `ai-runtime`). Und `ai-memory-picture` (`:1105`) wird bei
   llama.cpp und LM Studio nicht ausgefiltert, obwohl die Karte dort `null` liefert
   (`app/src/renderer/components/Settings/MemoryPictureCard.tsx:99`).

Vorschlag: Für Stufe A zumindest (a) im Vault-Index-Hinweis bei getrenntem Ollama keinen Verweis
auf eine unsichtbare Zeile drucken (oder die Zeile bei `!connected` als Hinweis anzeigen), (b)
`'ähnliche notizen'` und `'smart connections'` aus den Keywords von `ai-embedding` entfernen, (c)
`settings.vaultIndex.reconcile.needs-rebuild` in DE und EN auf „Suchmodell“ / „search model“
angleichen und (d) den Sprungknopf „Modelle“ auf `ai-runtime` (bzw. Kartenanfang) richten.

### F19 — Stufe A: Verbraucher von `projectRagEmbeddingModel` und Abschnittsreihenfolge mit Lücken
Schwere: mittel  
ADR-Stelle: app/src/renderer/utils/translations.ts:131  
Status: [OFFEN]

Beschreibung: Die Gegenprüfung aller Code-Verbraucher von `ollama.projectRagEmbeddingModel` zeigt
sieben Stellen — alle gehören zu Vault-Index oder Projekt-RAG, keine zu Smart Connections:

- Vault-Index (`app/src/main/index.ts:898-899`, gegatet auf `projectRagEnabled`, `:904`),
- Projekt-Status-Aufbereitung (`app/src/main/index.ts:5021-5022`, gegatet auf `projectRagEnabled`),
- Projekt-Fragen im Widget (`app/src/renderer/components/ProjectStatusPanel/ProjectStatusWidget.tsx:86`, `:398`),
- Projekt-Fragen im Notiz-Chat (`app/src/renderer/components/NotesChat/NotesChat.tsx:888`),
- E-Mail-Projektzuordnung bei mehrdeutigen Kandidaten (`app/src/renderer/components/InboxPanel/InboxPanel.tsx:172`, `:474`, gegatet auf `projectRagEnabled`),
- Workflow-Projektkontext und `ragRetrieve` (`app/src/main/workflows/ipc.ts:331`, `:359-360` —
  **ohne Prüfung auf `projectRagEnabled`**),
- Telegram-Werkzeug `project_ask` (`app/src/renderer/components/Settings/TelegramSettings.tsx:25`,
  `:129`, `app/src/main/index.ts:12279`, `app/src/main/telegram/agent/tools/project.ts:78`).

Der Titel „Suchmodell für Vault-Index und Projekte“ (`translations.ts:131`, `:3753`) deckt den
Oberbegriff damit zutreffend ab. Zwei Punkte stimmen trotzdem nicht ganz:

1. Der Hinweistext („für den Vault-Index und für Fragen an ein Projekt“, `translations.ts:132`,
   `:3754`) verengt den Projekt-Teil auf Fragen und verschweigt Projekt-Status, E-Mail-Zuordnung
   und Workflows; außerdem bleibt die Auswahl in `Settings.tsx:1778` bei ausgeschaltetem
   `project-rag` verborgen, obwohl Workflows den Wert trotzdem lesen (`main/workflows/ipc.ts:331`).
2. Bei der Abschnittsreihenfolge ist die im Konzept für Stufe A angekündigte Auslagerung der
   Standard-Übersetzungssprache (`docs/codex-collab/ki-einstellungen-logik.md:132`) ohne Hinweis in
   `Modelle` verblieben (`Settings.tsx:1804-1812`). Und der Umzug von `AgentCostLimitCard` unter
   `Cloud-Anbieter (Opt-in)` (`Settings.tsx:1957-1964`) platziert zwei reine Agent-Karten unter
   einer Überschrift mit dem Zähler `0 von 3 aktiv` (`cloudActiveCount`, `:1651` zählt nur
   Bild-Generierung, OpenRouter und LLMBase). Wer unter „Agent-Fähigkeiten“ nach der Kostengrenze
   des Agenten sucht, findet sie dort nicht mehr.

Vorschlag: Im Hinweistext knapp „für Vault-Index und Projekt-Funktionen (Fragen, Projekt-Status,
Zuordnung, Workflows)“ schreiben. Bei `Cloud-Anbieter (Opt-in)` die Agent-Karten optisch trennen
oder in Zielbild v2 aus dem „n von 3“-Kopf herauslösen. Offen benennen, wohin die
Übersetzungssprache zieht (Editor oder Allgemein).

### F20 — Zielbild v2 (Frage 1): Kontextfenster und Speicherbild beruhen auf zwei falschen Code-Annahmen
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:771  
Status: [OFFEN]

Beschreibung: Frage 1 unterstellt, Kontextfenster und Speicherbild würden „bei llama.cpp für alle
Funktionen gelten, bei Ollama nur für den Agenten und bei PolyStrata/LM Studio nur angezeigt“. Der
Code verhält sich anders:

1. **Speicherbild existiert nur für Ollama und PolyStrata — nicht für llama.cpp und nicht für
   LM Studio:** `Settings.tsx:1969` rendert `{isPoly ? <PolystrataMemoryCard /> :
   <MemoryPictureCard />}`. `MemoryPictureCard` prüft `const isLmStudio = useUIStore(s =>
   s.ollama.backend === 'lm-studio')` (`app/src/renderer/components/Settings/MemoryPictureCard.tsx:52`)
   und gibt bei `isLmStudio` sofort `null` zurück (`:99`). Weil llama.cpp und LM Studio beide über
   `backend: 'lm-studio'` laufen (`Settings.tsx:1636`), gibt es dort gar kein Speicherbild.
2. **Das Ollama-Speicherbild ist nicht nur für den Agenten:** Standardmodell der Karte ist
   `selectedModel`, und ihr Picker bietet alle genutzten Modelle inklusive Modul-Vorgaben und
   `email.analysisModel` an (`MemoryPictureCard.tsx:27-30`, `:50-51`). Nur die Ziel-Fenstergröße
   nimmt beim Agent-Modell `noteAgentLocalContextTokens` (`:123`). Der einzige Deep-Link darauf
   kommt allerdings aus dem Modell-Menü der Auftragskarte (`app/src/renderer/components/Agent/ContextWindowRow.tsx:53`,
   `app/src/renderer/utils/memoryPictureClient.ts:91-96`).
3. **Kontextfenster bei LM Studio ist keine Server-Anzeige:** `AgentContextCard.tsx:18-22` zweigt
   nur `isPoly` (`PolystrataContextCard`, echte `/v1/status`-Anzeige, `:119-144`) und `isLlamaCpp`
   (`LlamaCppContextCard`, Regler 32k/49k/64k + Server-Neustart für alle Funktionen, `:27-114`) ab.
   LM Studio landet in `OllamaContextCard` (`:146`), setzt dort `state: 'not-local'` (`:157`),
   sperrt den Regler (`:173`) und zeigt nur den statischen Satz „LM Studio stellt seines selbst ein“
   (`:204`, `settingsPages.ts:472`).

Vorschlag (Antwort auf Frage 1): Kontextfenster und Speicherbild **nicht** in den Bereich „Agent“
sperren, weil sie bei llama.cpp alle Funktionen steuern, bei PolyStrata den Serverzustand zeigen
und bei Ollama alle lokalen Modelle messen. Beide Karten als festen, laufzeitabhängigen
**Leistungs-/Speicher-Block direkt beim lokalen Modellweg** (unterhalb der Modellwahl, ggf. als
eigener Abschnitt „Speicher und Kontextfenster“ — oder, falls Bereich 1 entschlackt wird, im
Bereich „Modelle & Leistung“) verankern und vom Bereich „Agent“ per Direktlink erreichbar machen.
Eine Karte wechselt dann nie den Bereich; unter LM Studio die tote `ai-memory-picture`-Suche und
unter llama.cpp den leeren Anker sauber ausblenden (`Settings.tsx:1105`, `:1969`).

### F21 — Zielbild v2 (Frage 2): Bereich 1 ist wieder eine überladene Einzelseite und `CloudSetup` bricht bei reinen Anbietern und `localOnly`
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:734  
Status: [OFFEN]

Beschreibung: Antwort auf Frage 2: **Nein, „Was den Rechner verlässt“ trägt nicht innerhalb von
Bereich 1.** Zielbild v2 packt 12–15 Karten in Bereich 1 (`ki-einstellungen-logik.md:734-747`):
beide Einrichtungswege (inkl. `LocalSetupCard`, `PolystrataSetupCard`, `CloudSetup`),
Standardmodell + Eignung + Modul-Matrix, Programmwahl + Port + Modell-Download/-Löschen,
`LocalOnlySection`, `OpenRouterSection` (bis zu 13 Zeilen), `LLMBaseSection` (bis zu 12 Zeilen),
Standardweg, `AgentCloudConsentCard`, `AgentCostLimitCard`, `ImageGenerationSection`, drei
Statuszeilen und Chat-Verlauf. Das sind rund **70 % der heutigen 8500-px-Seite**
(`Settings.tsx:1722-1965`) plus `CloudSetup` obendrauf — D1 wird unter neuem Namen wiederholt.

An konkreten Fällen bricht diese Bündelung direkt am Code:

1. **Datenschutzbruch bei `localOnly` durch `CloudSetup`:** `CloudSetup` startet fest mit
   `provider = 'llmbase'` (`app/src/renderer/components/Onboarding/CloudSetup.tsx:37`) und ruft im
   Mount-Effekt sofort `meta.listModels()` auf (`:58-69`). Der Main-Handler
   `${provider}-list-models` (`app/src/main/index.ts:10752-10760`) ruft `listCloudModels`
   (`app/src/main/llm/chatClient.ts:1613-1622`) **ohne `localOnlyGuard`-Prüfung** auf. Wird
   `CloudSetup` in Bereich 1 eingehängt (oder bei „KI nur auf diesem Rechner“ angewählt), sendet
   die App ungefragt eine HTTPS-Anfrage an `llmbase.ai`.
2. **Doppelte Oberfläche für reine Anbieter-Nutzer:** Ein bestehender OpenRouter-Nutzer sieht in
   Bereich 1 oben `CloudSetup` (startet wieder auf `llmbase`, `done = null`, `consent = false`,
   `CloudSetup.tsx:37, 51, 54`) und unten erneut `OpenRouterSection` und `LLMBaseSection`
   (`CloudProviderSection.tsx:203-303`) für dieselben Schlüssel, Modelle und Freigaben.
3. **Doppelte Websuche gegen F10:** `CloudSetup` rendert bereits `<WebSearchSetup numbered />`
   (`CloudSetup.tsx:150`, `:254`), was Tavily-Schlüssel und `webResearchEnabled` direkt schreibt
   (`app/src/renderer/components/Onboarding/WebSearchSetup.tsx:79-92`). Damit läge Websuche sowohl
   in Bereich 1 als auch in Bereich 2.
4. **Fehlende Datenwege und verlorene Einstellung:** Unter „Was den Rechner verlässt“ fehlen weiter
   die E-Mail-Analyse (`app/src/renderer/components/Settings/EmailSettingsTab.tsx:241`),
   Ollama-Cloud-Modelle (`app/src/shared/agentRoute.ts:69`) und Sprachausgabe über ElevenLabs
   (`app/src/renderer/components/Settings/SpeechSettingsTab.tsx:191`, explizit genannt in
   `LocalOnlySection`). Die Übersetzungssprache (`Settings.tsx:1804`) hat in Zielbild v2 gar keinen
   Ort mehr. Und der „einmal gezeigte Standardweg“ (`ki-einstellungen-logik.md:743`) klärt nicht,
   wie die Auswahl reagiert, wenn kein Anbieter bereit ist, `localOnly` aktiv ist oder ein fehlendes
   lokales Modell auf den ersten freigegebenen Anbieter zurückfällt (`app/src/shared/llmBackend.ts:235`).

Vorschlag: „Was den Rechner verlässt“ (Datenschutz, Anbieter, Standardweg, Statuszeilen aller
externen Wege inkl. E-Mail-Analyse/ElevenLabs/Ollama-Cloud, Chat-Verlauf) als eigenen Bereich
führen — entweder 4 umschaltbare Bereiche unter `ai` (**Einrichten & Modelle · Datenschutz &
Anbieter · Suchen · Agent**) oder `CloudSetup` nur als Modal/Assistent starten, wenn noch kein
Anbieter eingerichtet ist, statt es dauerhaft über `OpenRouterSection`/`LLMBaseSection` zu stapeln.
In jedem Fall `listCloudModels` hinter `localOnlyGuard` prüfen bzw. den Anbieter-Weg bei
`localOnly === true` sperren (wie `AIStep.tsx:36, 134`) und `WebSearchSetup` nicht doppelt
einbetten.

### F22 — Zielbild v2: Drei Realfälle brechen (8-GB-Rechner, Windows ohne NVIDIA-Karte, reiner Anbieter-Nutzer)
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:729  
Status: [OFFEN]

Beschreibung: Zielbild v2 nennt die Weiche „Auf diesem Rechner“ / „Über einen Anbieter“, klärt aber
drei entscheidende Realfälle gegen den bestehenden Code nicht:

1. **8-GB-Rechner:** Das Onboarding schlägt unter 16 GB ohne lokales Modell den Anbieter-Weg vor
   (`app/src/shared/cloudOnboarding.ts:21, 27-29`, `app/src/renderer/components/Onboarding/steps/AIStep.tsx:135`).
   `LocalSetupCard` empfiehlt dagegen auf kleinen Macs/Linux Ollama `qwen3.5:4b` ohne Download-Knopf
   (`app/src/shared/llamacppSetup.ts:67`, `LocalSetupCard.tsx:158-166`). Zielbild v2 legt nicht
   fest, welcher Weg auf 8 GB vorausgewählt ist, wie `localOnly` die Vorauswahl überstimmt
   (`AIStep.tsx:134`) und wie der Nutzer auf 8 GB überhaupt zum ersten Ollama-Modell kommt.
2. **Reiner Anbieter-Nutzer:** Der Kopf von Zielbild v2 zeigt immer „Lokales Programm: … (aus /
   nicht erreichbar / …)“ (`ki-einstellungen-logik.md:730`). Ein Nutzer mit OpenRouter/LLMBase ohne
   Ollama sieht dauerhaft eine Offline-Warnung (`Settings.tsx:1674`, `:1706-1720`), obwohl Chat und
   Agent über `hasAiRouteFor` vollständig funktionieren (`app/src/shared/llmBackend.ts:246`).
   Zudem schaltet der Hauptschalter `ollama.enabled` im Kopf auch alle Cloud-Wege ab
   (`llmBackend.ts:250`, `Settings.tsx:1687`) — der Kopf nennt ihn aber nicht als gemeinsamen
   KI-Hauptschalter.
3. **PolyStrata unter Windows (mit und ohne geeignete Karte):** Mit geeigneter NVIDIA-Karte sind
   `LocalSetupCard` + `PolystrataSetupCard` sehr hoch; ein zusätzlicher Umschalter darüber und zehn
   Anbieter-/Datenschutzkarten darunter vergraben den manuellen Wechsel und die Modellliste. Ohne
   geeignete NVIDIA-Karte (oder zu altem Treiber) empfiehlt `LocalSetupCard` weiter pauschal
   PolyStrata (`localSetup.ts:38`, `shared/llamacppSetup.ts:63`), während `PolystrataSetupCard`
   den Ein-Klick-Knopf sperrt (`PolystrataSetupCard.tsx:132`) und nur textuell auf Ollama verweist
   — ohne direkt erreichbaren nächsten Schritt.

Vorschlag: Für den Kopf explizit definieren: Ist ein Cloud-Anbieter Standardweg und keine lokale
Laufzeit eingerichtet, bleibt „Lokales Programm: nicht eingerichtet“ neutral (kein roter Alarm),
und der Hauptschalter trägt die klare Beschriftung „KI-Funktionen (lokal und Anbieter)“. Auf 8 GB
dieselbe Regel wie in `AIStep.tsx:134-138` anwenden (`shouldSuggestCloud`, außer bei `localOnly`).
Auf Windows die Karte bei `plan === null` mit direkter Handlung Richtung Ollama oder Anbieter
abschließen.

### F23 — Zielbild v2 (Frage 3): Notizensuche-Zustände, falsch verstecktes `petrolVaultFollowUp` und `ollama-pull-progress`-Kollision
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:749  
Status: [OFFEN]

Beschreibung: Antwort auf Frage 3 gegen `VaultRagManager`, `localModel.ts` und `ollama-pull-model`:

1. **Welche Zustände die Notizensuche wirklich braucht:** Die fünf Punkte in Zielbild v2 (`:749`)
   reichen nicht. Der Code hat neun reale Zustände plus eine getrennte Voraussetzung für Antworten:
   (1) kein Vault offen (`VaultIndexSection.tsx:117` liefert heute `null`), (2) Modul `project-rag`
   aus (`Settings.tsx:1892` versteckt heute alles statt `ModuleOffCard`), (3) Ollama nicht
   erreichbar — unabhängig vom gewählten Chat-Server, also auch unter LM Studio, wo `embedOllama`
   die Karte heute fälschlich ausblendet (`Settings.tsx:1892`), (4) Suchmodell fehlt, ist ein
   Cloud-/Remote-Modell oder hat keinen Digest (`app/src/main/rag/localModel.ts:21-29`, `:96-119`;
   `VaultRagManager.getStatus` prüft das heute gar nicht, `app/src/main/rag/vaultRagManager.ts:281-318`),
   (5) Einwilligung pro Vault aus (`VaultIndexSection.tsx:141`), (6) kein Index vorhanden (`:164`),
   (7) Aufbau läuft / pausiert (Nutzer oder Vordergrund-Aktivität) / Fehler / Abbruch (`:124-136`,
   `:218-225`), (8) Index vorhanden, aber `modelMismatch`, `excludeMismatch`, `policyOutdated`,
   `pendingChanges > 0` oder `lastReconcile` fehlgeschlagen (`:167-183`, `:231-242`), (9) Index
   bereit — wobei das **Antworten** im Chat zusätzlich ein nutzbares Chat-Modell verlangt
   (`app/src/renderer/components/Agent/PetrolChat.tsx:1335`).
2. **Veraltete Ausblendung von `petrolVaultFollowUp` bei lokalen Servern:** Seit 13.12.2026 laufen
   Notiz-Fragen im Petrol-Chat samt Folgefragen-Umformulierung auch über llama.cpp, PolyStrata und
   LM Studio (`app/src/main/index.ts:6520`, `.claude/rules/local-servers.md:60`). `Settings.tsx:1899`
   und die Suche (`:1136`) blenden den Schalter `petrolVaultFollowUp` bei `isLm` aber weiter aus
   (Kommentar „den gibt es beim lokalen Server nicht“). War er unter Ollama an, bleibt er im Main
   aktiv, lässt sich in den Einstellungen aber nicht mehr abschalten.
3. **Suchmodell-Download ohne `handlePullModel`-Seiteneffekt — machbar, aber mit zwei Fallen:**
   Der IPC-Handler `ollama-pull-model` (`app/src/main/index.ts:4098-4180`) ändert keine
   Einstellungen; den Seiteneffekt (`selectedModel`, `enabled`, `backend: 'ollama'`) löst allein
   `Settings.tsx:1228-1229` aus. Ein eigener Handler, der nur `projectRagEmbeddingModel` setzt (und
   `ollamaModels` neu lädt; `VaultIndexJob` prüft ohnehin mit `{ fresh: true }`,
   `app/src/main/rag/vaultIndexer.ts:392`), ist daher sauber trennbar. **Aber:**
   `onOllamaPullProgress` ruft `ipcRenderer.removeAllListeners('ollama-pull-progress')` auf, gibt
   keine Abmelde-Funktion zurück (`app/src/main/preload.ts:427-430`), und der Main-Handler schickt
   weder `modelName` noch eine Lauf-Sperre mit (`main/index.ts:4138`). Zwei Download-Flächen in
   Bereich 1 und Bereich 2 würden sich gegenseitig den Fortschritts-Listener abklemmen, und ein
   Bereichswechsel während des Downloads verlöre den lokalen Fortschrittszustand.

Vorschlag: `VaultRagManager.getStatus` (oder eine eigene kleine Status-Abfrage) um
Ollama-Erreichbarkeit und `resolveLocalModel`-Befund ergänzen; `petrolVaultFollowUp` nicht mehr an
`!isLm` koppeln (`Settings.tsx:1136, 1899`); `onOllamaPullProgress` auf sauberes Unsubscribe +
`modelName` umstellen und den laufenden Pull-Zustand oberhalb der umschaltbaren Bereiche halten.

### F24 — Zielbild v2 (Frage 4 & F15): Ein einfacher Seitenzustand für den Bereich bricht bei schon geöffneten Einstellungen, Suche, Tab-Wechsel, `Details` und laufenden Aktionen
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:762  
Status: [OFFEN]

Beschreibung: Antwort auf Frage 4: **Nein — ein schlichtes `useState` für den Bereich reicht nicht
und bricht an fünf konkreten Stellen im heutigen Code:**

1. **Sprünge bei schon geöffneten Einstellungen mit demselben Ziel:** `App.tsx:380-385` schreibt
   nur `setSettingsInitialTab(detail.tab)`, `setSettingsInitialAnchor(detail.anchor)` und
   `setSettingsOpen(true)`. Sind die Einstellungen bereits offen (`isOpen === true`) und war
   dasselbe `(tab, anchor)`-Paar schon gesetzt (z. B. Nutzer öffnete `ai-webresearch`, wechselte
   innen in Bereich 1 oder einen anderen Tab, und klickt erneut auf ein Ziel mit `ai-webresearch`
   oder auf ein zweites Modell via `openMemoryPictureFor`), ändern sich die Props nicht —
   `useEffect(..., [isOpen, initialTab, initialAnchor])` (`Settings.tsx:953`, `:972`) **feuert
   gar nicht**. Der Bereich schaltet nicht um, es wird nicht gescrollt.
2. **Konflikt zwischen Seitenwechsel und `navigateToSetting`:** Klicks in der Seitenleiste rufen
   `setActiveTab(item.id)` direkt auf (`Settings.tsx:1482`), ebenso `CredentialsSettings` für den
   Google-AI-Studio-Schlüssel (`CredentialsSettings.tsx:88, 138`, `Settings.tsx:2144`: ankerlos
   `tab: 'ai'`). Bleibt der letzte Bereich beim Verlassen von `ai` erhalten, landet der Nutzer aus
   „Zugangsdaten → Google AI Studio“ womöglich im Bereich „Agent“ statt bei der Bild-Generierung.
   Setzt dagegen ein `useEffect([activeTab])` den Bereich beim Betreten von `ai` auf Bereich 1
   zurück, überschreibt er nach dem Render den Bereich, den `navigateToSetting('ai', 'ai-webresearch')`
   im selben Klick gesetzt hat.
3. **Scroll-Reset und unkontrollierte `Details`:** `contentRef.current.scrollTop = 0` hängt nur an
   `[activeTab]` (`Settings.tsx:1417`) — beim Umschalten zwischen Bereich 1/2/3 bleibt die alte
   Scroll-Position stehen. Und `Details` hält `useState(!!defaultOpen)` (`SettingsUI.tsx:270`):
   ist der Zielbereich bereits gemountet, ignoriert `Details` eine neue Anker-Anforderung (etwa
   Suche nach `ai-matrix` aus Bereich 1 heraus).
4. **Speicherbild-Übergabe bei schon offenen Einstellungen:** `openMemoryPictureFor` feuert erst
   `mindgraph:memoryPictureModel` und dann `mindgraph:openSettings` (`memoryPictureClient.ts:94-95`).
   Wenn `Settings` bereits mit `initialAnchor === 'ai-memory-picture'` offen war, der Nutzer aber
   in Bereich 1 gewechselt ist, verpufft Event 1 (Karte ist ausgehängt) und Event 2 ist wegen
   identischer Props ein No-op — die Anfrage bleibt als Altlast im Modul-Zustand liegen, bis der
   Nutzer irgendwann von Hand den Bereich öffnet.
5. **Widerspruch zu F15 — Aushängen laufender Karten:** Claude folgert zu F15, das Bleiben im Tab
   `ai` löse den Lebenszyklus (`ki-einstellungen-logik.md:701`, `:766`). Das stimmt nur für den
   Verbindungs-Effekt auf Shell-Ebene (`Settings.tsx:1164`). Weil in Zielbild v2 „immer nur ein
   Bereich sichtbar“ ist (`:727`), hängt jeder Bereichswechsel die Karten der anderen Bereiche aus:
   `PolystrataSetupCard` verliert `busy`/`progress`/`windowOpen`/`connect` (`PolystrataSetupCard.tsx:26-30`,
   `:49-65`), `LlamaCppContextCard` bricht sein 5-s-Neustart-Polling ab (`AgentContextCard.tsx:33`,
   `:49-62`), `CloudProviderSection` verliert geladenen Modellkatalog und Testergebnis
   (`CloudProviderSection.tsx:101-105`), und `checkLmstudioConnection` leert bei fehlgeschlagenem
   Check weiter nicht die veraltete Modellliste (`Settings.tsx:1270-1287`).

Vorschlag: Externe und interne Sprünge über ein gemeinsames Navigations-Kommando mit monotonem
Zähler `{ tab, anchor?, seq }` führen (statt nackter Strings in `App.tsx:168-169`);
`CredentialsSettings` direkt mit `anchor: 'ai-imagegen'` anbinden; `Details` um ein kontrolliertes
oder getriggertes Öffnen erweitern; beim Bereichswechsel `scrollTop = 0` nur ohne aktiven Anker
ausführen; und entweder inaktive Bereiche per CSS verstecken (statt aushängen) oder laufende
Vorgänge (`polystrataInstall`, `llamacppRestart`, `ollamaPull`) aus dem Karten-State heben.

### F25 — Nachprüfung Runde 1: Welche Befunde aus F01–F16 durch die Antworten nicht erledigt sind
Schwere: mittel  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:673  
Status: [OFFEN]

Beschreibung: Gegenprüfung von Claudes Statusmarkierungen in Runde 1 (`:673-702`):

- **Als `[ADRESSIERT]` markiert, aber sachlich noch offen bzw. nur teilweise gelöst:**
  - **F04** (Windows/PolyStrata): Karten bleiben in Stufe A zusammen, aber `runtimeHint` widerspricht
    dem Nicht-GPU-Fall (F17), Windows ohne geeignete Karte hat keinen sichtbaren Alternativweg
    (F22), und der Windows-Lauf steht weiter aus.
  - **F05** (Suchmodell): Beschriftung weitgehend korrigiert, aber toter Verweis bei getrenntem
    Ollama, alter Begriff `Embedding-Modell` in `reconcile.needs-rebuild`, falsche Such-Keywords
    (F18) und zu enger Verbraucher-Hinweis (F19).
  - **F07** (Freigabe vs. Standardweg): Stufe C ist weg, aber der einmalige Standardweg in Zielbild
    v2 spezifiziert weder `localOnly` noch fehlende Anbieter oder Tab-Vorrang (F21).
  - **F08** (Sieben Schalter / Agent-Grenze): Abweichung offengelegt, aber `AgentCostLimitCard`
    verfälscht den „0 von 3 aktiv“-Kopf (F19), steht in Zielbild v2 getrennt vom Bereich „Agent“,
    und E-Mail-Analyse fehlt in „Was den Rechner verlässt“ weiter ganz (F21).
  - **F16** (Überladene Seite / drei Bereiche): Formell übernommen, inhaltlich aber in Bereich 1
    zurückgenommen — 12–15 Karten bleiben zusammen (F21).
- **Als `[DISKUSSION]` oder `[OFFEN]` weiterhin unerledigt:**
  - **F01** (Zustandsanzeige + gemeinsamer Hauptschalter, s. F22), **F02** (Anbieter-Erstweg +
    8 GB + `localOnly`, s. F21/F22), **F03** (Ollama-Ersteinstieg ohne Download-Knopf +
    Pull-Lebenszyklus, s. F22/F23), **F06** (Notizensuche-Zustände + `petrolVaultFollowUp`, s. F23),
    **F09** (unvollständige Datenwege: E-Mail-Analyse, Ollama-Cloud, ElevenLabs, s. F21), **F10**
    (Websuche durch `CloudSetup` wieder doppelt in Bereich 1 und 2, s. F21), **F11** (keine Regel
    für Gesamturteil / Sperren / `AgentView`-Resolver in Zielbild v2), **F12** (falsche Prämissen
    in Frage 1, s. F20), **F13** (keine Festlegung pro Karte, was offen bleibt), **F14** (Anker,
    schon geöffnete Einstellungen, `Details`, s. F18/F24), **F15** (durch Bleiben auf `tab: 'ai'`
    nicht gelöst, weil Bereichswechsel Karten aushängt, s. F24).

Vorschlag: Vor einer Umsetzung von Zielbild v2 zuerst die Stufe-A-Mängel (F17–F19) bereinigen und
für Zielbild v2 Bereich 1 auftrennen (F21), den Navigations-/Mount-Lebenszyklus sauber definieren
(F24) sowie die drei Realfälle 8 GB, reiner Anbieter und Windows ohne GPU konkret ausbuchstabieren
(F22).

Runde 3 (agy, 16.12.2026) — Zielbild v3

Konzeptprüfung von Zielbild v3 („Unterpunkte in der Seitenleiste“) gegen den echten Code (kein
Code-Review der korrigierten Stufe A, keine Codeänderung).

**Wo v3 besser ist als v2:** v3 löst die Überladung von Bereich 1 aus v2 (F21) strukturell auf,
indem „Anbieter & Datenschutz“ eine eigene Seite bekommt; es verzichtet auf eine zweite quer
liegende Umschaltleiste im Seiteninhalt; es ordnet Kontextfenster/Speicherbild bei „Modelle“ (F20)
und Cloud-Zustimmung/Kostengrenze wieder gemeinsam bei „Agent“ (F08) ein.

**Wo v3 neue Probleme schafft:** Fünf eigene Tab-Werte in einer aufklappbaren Unterstruktur der
Seitenleiste bauen eine dritte Navigations-Ebene in `navGroups` (`Settings.tsx:1442`), verschärfen
das Aushängen laufender Vorgänge gegenüber v2 (F24 Punkt 5), verdoppeln Verbindungsprüfungen je
Unterseiten-Klick (`Settings.tsx:1164`), lassen den KI-Hauptschalter (`Settings.tsx:1687`) von den
Seiten 2–5 verschwinden und zerreißen den lokalen Weg künstlich zwischen „Einrichten“ und „Modelle“.

Kurzantworten auf die fünf Fragen (Belege in F26–F30):

| Frage | Kurzbefund |
|---|---|
| 1. Löst Seitenleiste F21 und F24? | F21 teilweise (Bereich 1 entlastet, aber `CloudSetup`/`localOnly` und fehlende Datenwege bleiben offen). F24 **nein** — gleiche `(tab, anchor)`-Sprünge bei geöffneten Einstellungen bleiben kaputt (`App.tsx:382`, `Settings.tsx:972`), ankerloses `tab: 'ai'` bricht `CredentialsSettings` (`:2144`), Verbindungs-Checks feuern bei jedem Unterseiten-Wechsel (`:1164`), und echte Tab-Werte erzwingen das Aushängen laufender Vorgänge (`PolystrataSetupCard`, `LlamaCppContextCard`). F26. |
| 2. Trägt „Einrichten“ mit genau einer Empfehlung? | Nein — bricht an allen fünf Realfällen: 8 GB (Ollama ohne Knopf vs. `shouldSuggestCloud`), reiner Anbieter (> 16 GB ausgeschlossen, Sprung zu Seite 3 verliert `CloudSetup`), Windows mit GPU (offene PolyStrata-Schritte passen nicht in Einzeiler), Windows ohne GPU (`llamacppSetup.ts:63` vs. `polystrataSetup.ts:180`), schon eingerichteter Nutzer („Mitstarten“/„Server starten“ verschwinden von „Modelle“). F27. |
| 3. Passt „Abweichende Modelle“ zu unserer Logik? | Nur mit deutlicher Anpassung: kollidiert sonst mit ruhenden Server-Vorgaben (`localServer.ts:214`, `ModelCompatibilitySection.tsx:500`), Hard-Locks (`modelCompatibility.ts:1056`), dem höher priorisierten `email.analysisModel` (`EmailSettingsTab.tsx:241`) und Tab-Auswahlen (`AgentView.tsx:237`). F28. |
| 4. Fünf Unterseiten zu viele? Kleinste Fassung vor Windows? | Ja, 5 sind zu viele — 4 Unterpunkte (**Modelle & Einrichtung · Anbieter & Datenschutz · Notizen & Web durchsuchen · Agent**) reichen und spalten den lokalen Weg nicht. **Vor dem Windows-Start:** weder v2 noch v3 bauen; nur die korrigierte Stufe A plus drei kleine, isolierte Rest-Fixes (Suchindex `ai-embedding`/`ai-memory-picture`/`ai-polystrata` und Windows-Hinweis ohne GPU) + echter Windows-Durchlauf. F29. |
| 5. Was ausdrücklich NICHT aus Hermes übernehmen? | Sechs Muster: ungeprüfte Anbieter/Modell-Paarung ohne Ampel/Hard-Lock, nacktes Kontext-Zahlenfeld, zugeklappte Ein-Satz-Empfehlung, blinder „Alle zurücksetzen“-Knopf, pauschales „nichts verlässt diesen Computer“, pauschales „Gilt für neue Sessions“. F30. |

### F26 — Zielbild v3 (Frage 1): Fünf eigene Tab-Werte lösen F24 nicht und verschärfen Lebenszyklus, Verbindungsprüfung und ankerlose Sprünge
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:1231  
Status: [OFFEN]

Beschreibung: Die Seitenleisten-Gliederung löst zwar die Überladung von Bereich 1 aus v2 (F21
teilweise), löst F24 aber **nicht** und erzeugt am bestehenden Code sechs konkrete Brüche:

1. **Dritte Navigations-Ebene in flacher Seitenleiste:** `navGroups` kennt heute nur Gruppe →
   flache Einträge (`app/src/renderer/components/Settings/Settings.tsx:1418-1470`, `settingsTypes.ts:7`).
   Ein aufklappbarer Eintrag „KI & Modelle“ innerhalb der bereits aufklappbaren Gruppe „KI & Module“
   (`:1442-1461`) schafft eine dritte Ebene. `activeGroupId` (`:1473`) und `openNavGroups` (`:1413`)
   müssten Gruppe und Unterbaum synchron aufklappen; zudem bleibt unklar, ob ein Klick auf „KI &
   Modelle“ selbst nur aufklappt oder navigiert.
2. **Sprünge bei schon geöffneten Einstellungen bleiben kaputt (F24 Punkt 1):** `App.tsx:380-385`
   speichert weiter bloß `settingsInitialTab` und `settingsInitialAnchor` ohne Sequenz-Zähler. Kommt
   bei offenen Einstellungen erneut derselbe Deep-Link (`tab: 'ai', anchor: 'ai-webresearch'` oder
   `openMemoryPictureFor` für ein zweites Modell, `memoryPictureClient.ts:95`), ändern sich die Props
   nicht — `useEffect([isOpen, initialTab, initialAnchor])` (`Settings.tsx:953`, `:972`) feuert
   weiterhin nicht. Auch unkontrollierte `Details` (`SettingsUI.tsx:270`) öffnen bei schon
   gemounteter Unterseite weiterhin nicht.
3. **Ankerloses `tab: 'ai'` schickt reale Aufrufer falsch:** v3 leitet `tab: 'ai'` ohne Anker auf
   „Modelle“ (wenn eingerichtet) oder „Einrichten“ (`ki-einstellungen-logik.md:1251`).
   `CredentialsSettings.tsx:88, 138` (`Settings.tsx:2144`: `onNavigateToTab={tab => setActiveTab(tab
   as Tab)}`) springt aber für den **Google AI Studio API-Key** ankerlos auf `'ai'` — und landet
   damit auf „Modelle“ oder „Einrichten“ statt auf Seite 3 („Anbieter & Datenschutz“). Außerdem
   definiert v3 nicht, wann KI als „eingerichtet“ gilt (reiner Anbieter-Nutzer hat `selectedModel ===
   ''`, aber `hasAiRouteFor(...) === true`, `shared/llmBackend.ts:246`).
4. **Verbindungsprüfungen feuern bei jedem Unterseiten-Wechsel:** `Settings.tsx:1163-1168` prüft
   `checkOllamaConnection()` und `checkLmstudioConnection()` bei jeder Änderung von `activeTab`. Mit
   fünf eigenen `Tab`-Werten löst jeder Wechsel zwischen den KI-Unterseiten erneut beide
   Netzwerk-Checks aus (Zustand springt kurz auf `'checking'`, Buttons werden kurz gesperrt, `:1684`)
   — oder eine vergessene Unterseite (z. B. „Notizen & Web durchsuchen“, die `ollamaStatus` braucht)
   prüft gar nicht.
5. **Rückschritt bei laufenden Vorgängen (F24 Punkt 5 & F15):** In v2 konnten inaktive Bereiche
   unter `activeTab === 'ai'` per CSS versteckt bleiben (`ki-einstellungen-logik.md:1211`). Fünf
   echte Tabs hängen bei jedem Klick die Komponenten aus: `PolystrataSetupCard` verliert
   Installations-Fortschritt und `busy`/`windowOpen`/`connect` (`PolystrataSetupCard.tsx:26-30`,
   `:49-65`), `LlamaCppContextCard` bricht sein 5-s-Neustart-Polling ab (`AgentContextCard.tsx:33`,
   `:49-62`), `CloudProviderSection` verliert Katalog und Testergebnis (`CloudProviderSection.tsx:101-105`),
   `MemoryPictureCard` verliert seinen Listener (`MemoryPictureCard.tsx:47`).
6. **Gemeinsamer Hauptschalter verschwindet von Seiten 2–5:** v3 nennt den Statuskopf nur noch unter
   Punkt 1 („Einrichten“, `:1238`). Der Hauptschalter `ollama.enabled` (`Settings.tsx:1687`) sperrt
   aber auch alle Cloud-Wege (`shared/llmBackend.ts:250`), Modelle (`:1732`, `:1762`) und Port
   (`:1751`). Auf den Seiten 2–5 stehen Nutzer vor gesperrten Feldern ohne Schalter. Zusätzlich
   bleibt der ungeschützte `listCloudModels`-Abruf bei `localOnly` (`CloudSetup.tsx:63`,
   `main/index.ts:10752`) in v3 ungelöst.

Vorschlag: Das Sprungkommando mit monotonem Zähler `{ tab, anchor?, seq }` in `App.tsx` und
`Settings.tsx` ist unabhängig von v2/v3 Pflicht. `CredentialsSettings.tsx:88` braucht direkt
`anchor: 'ai-imagegen'`. `MODULE_CONFIG_TABS` (`Settings.tsx:268-273`) und `searchIndex`
(`:1088-1113`) über eine einzige zentrale Zuordnung auflösen; KI-Unterseiten über einen gemeinsamen
KI-Rahmen rendern (ein Verbindungs-Check beim Betreten der KI-Gruppe, gemeinsamer kompakter Kopf
mit Hauptschalter, inaktive Unterseiten per CSS verstecken oder laufende Vorgänge in den Store
heben).

### F27 — Zielbild v3 (Frage 2): Eine eigene Seite „Einrichten“ mit genau einer Empfehlung bricht an allen fünf Realfällen
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:1234  
Status: [OFFEN]

Beschreibung: Die Hermes-Vorlage („genau eine Empfehlung, ein Satz, zwei Knöpfe“, `:1225-1226`)
trägt in keinem der fünf echten Fälle von MindGraph Notes:

1. **8-GB-Rechner:** `recommendLocalSetup` liefert auf 8-GB-Macs/Linux `{ runtime: 'ollama', model:
   'qwen3.5:4b', reason: 'small-mac' }` (`app/src/shared/llamacppSetup.ts:67-77`), während
   `shouldSuggestCloud` unter 16 GB ohne lokales Modell den **Anbieter-Weg** vorschlägt
   (`app/src/shared/cloudOnboarding.ts:21, 27-29`, `Onboarding/steps/AIStep.tsx:135`). Für Ollama
   hat `LocalSetupCard.tsx:158-166` heute gar keinen Ein-Klick-Knopf, sondern nur den Satz
   `ollama pull qwen3.5:4b` (`app/src/renderer/utils/i18n/localSetup.ts:46`). Ein Knopf „Für mich
   einrichten“ hätte auf 8 GB keine Funktion — und bei `localOnly === true` entfällt auch der
   Anbieter-Weg (`AIStep.tsx:36, 134`).
2. **Reiner Anbieter-Nutzer:** v3 zeigt „Über einen Anbieter“ auf Seite 1 nur für kleine Rechner
   oder „kein lokales Modell möglich“ (`ki-einstellungen-logik.md:1236-1237`). Wer auf einem 16-
   oder 32-GB-Rechner bewusst keinen 32-GB-Download will, findet dort keinen Anbieter-Einstieg.
   Zudem führt „führt zu 3“ auf die allgemeine Anbieter-&-Datenschutz-Seite (`OpenRouterSection` /
   `LLMBaseSection`) statt in den geführten Erstweg (`CloudSetup.tsx:108-129`, Test vor Speichern,
   Sammelfreigabe) — genau der Mangel aus F02.
3. **Windows mit geeigneter NVIDIA-Karte (PolyStrata):** `LocalSetupCard` kennt die GPU nicht
   (`llamacppSetup.ts:63`); erst `PolystrataSetupCard` prüft Karte, Treiber, VRAM, RAM und
   Plattenplatz (`shared/polystrataSetup.ts:180-220`) und bietet Ein-Klick plus **drei offene
   nummerierte Schritte** (`PolystrataSetupCard.tsx:125-199`, Nutzerregel „nummeriert und offen“,
   `ki-einstellungen-logik.md:25`). Das ist eine mehrteilige Prüfkarte, kein Einzeiler mit zwei
   Knöpfen.
4. **Windows ohne geeignete NVIDIA-Karte (oder alter Treiber / < 12 GB VRAM):** Heute liefert
   `recommendLocalSetup` pauschal `polystrata` (`llamacppSetup.ts:63`), während `assessPolystrata`
   `plan: null` ergibt (`polystrataSetup.ts:196, 206`) und `PolystrataSetupCard` den Ein-Klick-Knopf
   sperrt (`PolystrataSetupCard.tsx:132`). Eine „genau eine Empfehlung“-Seite dürfte unter Windows
   nicht zuerst PolyStrata empfehlen, bevor `polystrataProbe()` gelaufen ist, und braucht bei
   `plan === null` eine klare Weiterleitung zu Ollama oder Anbieter statt eines toten Knopfs.
5. **Schon eingerichteter Nutzer:** In unserem Code liegen Alltags-Steuerungen genau in den
   Setup-Karten — „Modellserver mit MindGraph starten“ (`LocalSetupCard.tsx:145`,
   `PolystrataSetupCard.tsx:141`), „Server starten“ (`LocalSetupCard.tsx:122`,
   `PolystrataSetupCard.tsx:179`), „Warten beenden“ (`LocalSetupCard.tsx:128`,
   `PolystrataSetupCard.tsx:137`) und die Warnung „Cloud-Standardweg gewinnt“ (`LocalSetupCard.tsx:133`).
   Landet ein eingerichteter Nutzer per `tab: 'ai'` direkt auf Seite 2 („Modelle“, `:1251`), fehlen
   ihm genau diese Bedienelemente auf seiner Startseite.

Vorschlag: „Einrichten“ nicht als isolierte Ein-Satz-Seite von „Modelle“ abtrennen. Den
Einrichtungsblock (Empfehlung + unter Windows `PolystrataSetupCard` nach GPU-Befund + immer
sichtbare Alternative „Über einen Anbieter“, außer bei `localOnly`) oben auf „Modelle & Einrichtung“
halten: vor der ersten Einrichtung offen und führend, nach erfolgreicher Einrichtung kompakt
(Statuszeile + „Server starten“ + „Mitstarten“ bleiben sichtbar; Neukonfiguration aufklappbar).

### F28 — Zielbild v3 (Frage 3): „Abweichende Modelle“ kollidiert mit ruhenden Server-Vorgaben, Hard-Locks, `email.analysisModel` und Tab-Auswahlen
Schwere: hoch  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:1240  
Status: [OFFEN]

Beschreibung: Eine kompakte Liste „Abweichende Modelle“ nach Hermes-Art (`automatisch ·
Standardmodell verwenden`, „Ändern“, „Alle zurücksetzen“) ist mit MindGraphs Modell-Logik nur
vereinbar, wenn vier reale Code-Regeln nicht verloren gehen:

1. **Ruhende Vorgaben bei lokalem Server (`llama.cpp`, `PolyStrata`, `LM Studio`):**
   `effectiveModuleModel` gibt bei `isLocalServerBackend(backend)` immer `selected` zurück
   (`app/src/shared/localServer.ts:207-216`); gespeicherte `ollama.moduleModelOverrides` ruhen
   bewusst, damit sie bei Rückkehr zu Ollama wieder greifen (`.claude/rules/local-servers.md:62`,
   `ModelCompatibilitySection.tsx:69, 108-112, 485, 500-504`). Ein „Alle zurücksetzen“-Knopf darf
   bei aktivem Server ruhende Ollama-Vorgaben **nicht** still löschen (entweder sperren oder klar als
   „Ruhende Ollama-Vorgaben zurücksetzen“ kennzeichnen). Außerdem darf das Entfernen der
   Eignungs-Chips (`ki-einstellungen-logik.md:1241`) bei einem lokalen Server nicht die
   Modul-Bewertungen des Servermodells unsichtbar machen — sonst sieht ein llama.cpp-Nutzer nicht
   mehr, dass `qwen4-35b-a3b` für Gehirn und Notiz-Agent gelb ist (`shared/modelCompatibility.ts:9-11`).
2. **Hard-Lock für schadensrelevante Module:** `task-extraction` und `dashboard-snapshot` tragen
   `damageRelevant: true` (`shared/modelCompatibility.ts:254, 259`); bei `verdict === 'red'` sperrt
   `isModelHardLocked` (`:1056`) die Funktion hart — auch für Plugins (`.claude/rules/local-servers.md:57`).
   `ModelCompatibilitySection.tsx:78, 161-194` zeigt diese Sperre samt grünen Ausweichmodellen
   (`greenModelsForModule`, `:80`) direkt in der Zeile. Eine reine Override-Liste „Standardmodell
   verwenden / Ändern“ ohne sichtbare Ampel und Sperrbanner verletzt F11.
3. **`email.analysisModel` im E-Mail-Tab hat höchste Priorität:** Für `task-extraction` überstimmt
   `email.analysisModel` sowohl `selectedModel` als auch `moduleModelOverrides['task-extraction']`
   und kann zusätzlich einen Cloud-Sentinel (`openrouter`/`llmbase`) speichern
   (`app/src/renderer/components/Settings/EmailSettingsTab.tsx:233, 241-255`,
   `ModelCompatibilitySection.tsx:72-75, 143-159, 469-474`). Ein Knopf „Alle zurücksetzen“ hat hier
   ein Dilemma: Löscht er `email.analysisModel` nicht mit, bleibt eine abweichende E-Mail-Vorgabe
   still aktiv (genau der historische `v0.6.41`-Vorfall, `ModelCompatibilitySection.tsx:74`); löscht
   er es mit, ändert ein Knopf unter „Modelle“ still die E-Mail-Cloud-Auswahl in einem anderen Tab.
4. **Tab-Auswahlen und Standardweg überstimmen „Gilt ab …“:** Im Notiz-Agenten (`AgentView.tsx:237-252`,
   `shared/localServer.ts:126-141`) und Petrol-Chat (`shared/llmBackend.ts:235`) gewinnen eine
   Tab-Wahl und ein Cloud-Standardweg vor dem lokalen Standardmodell. Der Hermes-Satz „gilt ab …“
   (`ki-einstellungen-logik.md:1239`) stimmt deshalb nur mit sichtbarem Hinweis, wenn ein
   Cloud-Standardweg aktiv ist (`LocalSetupCard.tsx:29, 133`) oder Tab-Auswahlen greifen.

Vorschlag: Die Liste „Abweichende Modelle“ als **vereinfachte Darstellung derselben
`ModelCompatibilitySection`-Logik** bauen — jede Zeile zeigt Modulname + kompakte Ampel
(grün/gelb/rot/Sperre) + wirksames Modell samt Herkunft („Standard“ / „Abweichend“ / „Ruht wegen
{Server}“ / „Aus E-Mail-Einstellungen →“); Messwerte und Begründungen in einen Zeilen-Aufklapper.
„Alle zurücksetzen“ wirkt nur unter Ollama auf `moduleModelOverrides`, nennt eine aktive
`email.analysisModel`-Ausnahme ausdrücklich und bleibt bei ruhenden Server-Vorgaben deaktiviert.

### F29 — Zielbild v3 (Frage 4): Fünf Unterseiten sind zu viele; bessere 4-Punkte-Gliederung und kleinste vertretbare Fassung vor dem Windows-Start
Schwere: mittel  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:1234  
Status: [OFFEN]

Beschreibung: Die Navigationsgruppe „KI & Module“ (`Settings.tsx:1442-1461`) umfasst bei aktiven
Modulen/Plugins heute schon bis zu 9 Einträge (insgesamt ~22 Seiten im Dialog). Fünf zusätzliche
KI-Unterseiten blähen die Seitenleiste auf bis zu 27 Einträge auf und spalten mit „Einrichten“ vs.
„Modelle“ zwei eng gekoppelte Schritte (F27).

**Bessere Gliederung für das Zielbild (4 statt 5 Unterpunkte unter „KI & Modelle“):**

1. **Modelle & Einrichtung** — gemeinsamer Statuskopf (je Aufgabe) + Hauptschalter; oben
   Einrichtung/Empfehlung (unter Windows `PolystrataSetupCard` nach GPU-Befund, bei laufender
   Einrichtung kompakt mit „Server starten“ + „Mitstarten“ sichtbar, immer mit Ausweg „Über einen
   Anbieter“ außer bei `localOnly`); darunter Programmwahl, Port, Standardmodell (mit Ampel &
   Cloud-Standardweg-Hinweis), Liste „Abweichende Modelle“ (F28), Kontextfenster & Speicherbild
   (F20), Modelle laden/löschen.
2. **Anbieter & Datenschutz** — „KI nur auf diesem Rechner“ mit Geltungsbereich, einmaliger
   Standardweg, geführter Anbieter-Assistent (`CloudSetup` ohne `WebSearchSetup`, mit
   `localOnlyGuard` im `list-models`-Handler) nur auf Abruf / solange kein Anbieter bereit ist,
   `OpenRouterSection`, `LLMBaseSection`, `ImageGenerationSection`, vollständige Statuszeilen aller
   externen Datenwege (Websuche, MCP, Agent-Shell-Netz, **E-Mail-Analyse**, **Ollama-Cloud**,
   **ElevenLabs**), Chat-Verlauf-Aufbewahrung.
3. **Notizen & Web durchsuchen** — Suchmodell + eigener Download ohne Seiteneffekt (F23),
   Vault-Index mit allen neun Zuständen + `petrolVaultFollowUp`, Ähnliche Notizen (mit Hinweis auf
   eigene Modellwahl, Gewichte/Reranker als Details), gemeinsame Websuche + Chat-Optionen +
   Abrufstatistik.
4. **Agent** — Cloud-Zustimmung, Kostengrenze, Gedächtnis, Shell, Rechner-Steuerung, externe
   Dienste (Plattformgrenzen und Ausschlüsse offen) + Direktlink zu Kontextfenster/Speicherbild.

*(Die Standard-Übersetzungssprache `Settings.tsx:1804` zieht aus „KI & Modelle“ heraus nach „Editor“
oder „Allgemein“.)*

**Kleinste vertretbare Fassung VOR dem Windows-Start der drei Einrichtungen (PolyStrata):**
**Kein Zielbild v2 und kein Zielbild v3 vor dem Windows-Start.** Ein Navigations-, Tab-, Anker- und
Lifecycle-Umbau bringt vor einem bisher ungetesteten Windows-Rollout (`.claude/rules/local-servers.md:30`)
hohes Regressionsrisiko bei null Vorteil für den eigentlichen PolyStrata-Ablauf. Vertretbar und
ohne Risiko für `PolystrataSetupCard` ist allein die **bereits korrigierte Stufe A plus drei kleine,
isolierte Nachbesserungen**:

1. **Suchindex bereinigen (`Settings.tsx:1105, 1137`):** `ai-embedding` bei getrenntem Ollama nicht
   ins Leere springen lassen (entweder auf `ollamaStatus === 'connected'` prüfen oder am Anker einen
   Hinweis zeigen), `ai-memory-picture` bei llama.cpp/LM Studio ausfiltern, und unter Windows
   `ai-polystrata` in `searchIndex` aufnehmen (damit die Suche nach „PolyStrata“ zur Windows-Karte
   springt statt zur manuellen Programmwahl).
2. **Windows-Hinweis ohne GPU entschärfen (`LocalSetupCard.tsx:155-157`, `i18n/localSetup.ts:38`):**
   Den pauschalen Satz „Empfohlen: PolyStrata mit NVIDIA-Grafikkarte“ neutraler formulieren („Prüfung
   für PolyStrata darunter; ohne geeignete NVIDIA-Karte bleibt Ollama der Weg“), ohne
   `PolystrataSetupCard.tsx` selbst anzufassen.
3. **Echter Windows-Durchlauf vor Auslieferung** (geeignete und ungeeignete GPU, Ein-Klick, Warten
   bei geschlossenen Einstellungen, Mitstarten).

Vorschlag: Genau diese Minimalfassung vor dem Windows-Start abschließen und das 4-Punkte-Zielbild
erst nach dem ersten echten Windows-Feedback umsetzen.

### F30 — Zielbild v3 (Frage 5): Sechs Hermes-Muster, die MindGraph ausdrücklich NICHT übernehmen darf
Schwere: mittel  
ADR-Stelle: docs/codex-collab/ki-einstellungen-logik.md:1220  
Status: [OFFEN]

Beschreibung: Aus dem Vergleich mit Hermes (`:1220-1228`) sollten sechs Muster ausdrücklich
**nicht** in MindGraph Notes übernommen werden:

1. **Ungeprüfte Anbieter-/Modell-Kombination und Weglassen von Ampel/Hard-Lock:** Anders als
   Hermes schützt MindGraph schadensrelevante Module (`task-extraction`, `dashboard-snapshot`) über
   gemessene Verdicts und Hard-Locks (`shared/modelCompatibility.ts:254, 259, 1056`) sowie
   `chatModelsOnly` (`Settings.tsx:1642`). Ampel, Sperrgrund und grüne Alternativen dürfen nicht
   für eine leerere Optik geopfert werden.
2. **Nacktes Zahlenfeld für das Kontextfenster:** In MindGraph führt ein zu großes Fenster bei
   llama.cpp reproduzierbar zu Metal-„Insufficient Memory“ bei jeder Anfrage
   (`shared/llamacppSetup.ts:122-128`, feste Grenze `LLAMACPP_CONTEXT_MAX = 65_536`), und bei Ollama
   begrenzt das Modellmaximum (`AgentContextCard.tsx:170`). Die gestuften Regler mit Neustart-Knopf
   und Server-Anzeige sind zwingend zu behalten.
3. **Zugeklappte Ein-Satz-Empfehlung („Für mich einrichten / Konfigurieren…“):** Versteckte
   Prüfschritte widersprechen der Nutzerregel „nummeriert und offen“ (`ki-einstellungen-logik.md:25`)
   und verdecken bei `PolystrataSetupCard` (`:148-199`) und `LocalSetupCard` (`:124-126`) genau die
   Hardware- und Messgründe, die ein Nutzer vor einem 32-GB-Download braucht.
4. **Blinder „Alle auf Hauptmodell zurücksetzen“-Knopf:** In MindGraph existieren ruhende
   Ollama-Vorgaben bei aktivem lokalem Server (`shared/localServer.ts:214`,
   `ModelCompatibilitySection.tsx:500`) und das höher priorisierte Feld `email.analysisModel`
   (`EmailSettingsTab.tsx:241`). Ein pauschaler Reset nach Hermes-Art würde entweder ruhende
   Einstellungen vernichten oder eine aktive E-Mail-Ausnahme verdecken (F28).
5. **Pauschaler Satz „nichts verlässt diesen Computer“:** Stimmt in MindGraph nicht, sobald
   Ollama-Cloud-Modelle (`shared/agentRoute.ts:69`), Websuche (`WebResearchSection.tsx`), MCP
   (`McpSection.tsx`), ElevenLabs (`SpeechSettingsTab.tsx:191`) oder ein Cloud-Standardweg
   (`LocalSetupCard.tsx:133`) aktiv sind. Datenschutz-Aussagen dürfen sich nur auf den konkret
   geprüften Weg beziehen (F01, F09).
6. **Pauschales „Gilt für neue Sessions“ am Standardmodell:** Tab-Auswahlen (`AgentView.tsx:237`),
   `defaultCloudProvider` (`shared/llmBackend.ts:235`), Modul-Vorgaben und `email.analysisModel`
   überstimmen das Standardmodell. Ohne sichtbare Ausnahmen erzeugt der Satz falsches Vertrauen.

Vorschlag: Aus Hermes nur das Gute übernehmen — kurze Ein-Bildschirm-Seiten, klare Pfadzeile und
kompakte Zeilen in der Modell-Ausnahmeliste — und die sechs genannten MindGraph-Schutzmechanismen
unverändert bewahren.

Runde 4 (agy, 16.12.2026) — Ollama-Freigabe

Code-Review gegen die uncommitteten Änderungen in `shared/llamacppSetup.ts`,
`shared/llamacppSetup.test.ts`, `main/llamacpp/ipc.ts` und `renderer/utils/i18n/localSetup.ts`.

**In Ordnung (ohne Befund):**
- **Sicherheit (Punkt 4):** Feste Adresse `http://127.0.0.1:11434` (`app/src/main/llamacpp/ipc.ts:163`),
  `redirect: 'error'` (`:176`), `isTrustedSender` (`:264`, `:280`), keine Eingaben oder Nutzdaten
  aus dem Renderer (`:192`) — entspricht `.claude/rules/local-servers.md` und der Gehirn-Regel.
- **`:latest`-Abgleich und Vision/OCR-Entscheidung (Teile von 1 & 2):** Der `:latest`- und
  Kleinschreibungs-Abgleich in `ollamaModelsToRelease` (`app/src/shared/llamacppSetup.ts:20-26`)
  passt; Vision/OCR- und Ollama-Bildmodelle (teils 6–12 GB, z. B. `qwen2.5-vl`, `gemma4`) vor dem
  Serverstart ebenfalls freizugeben ist auf 32 GB grundsätzlich richtig, weil Ollama sie beim
  nächsten OCR-Aufruf selbst wieder lädt.
- **LM Studio (Teil von 5):** MindGraph startet LM Studio nicht selbst; ein Entladen ohne
  Start-Hook (etwa beim bloßen Umschalten in den Einstellungen) wäre nicht angebracht.
- **`lastStartAt` nach `openPath` (`ipc.ts:232`):** Dass die 20-s-Sperre erst nach erfolgreichem
  Öffnen gesetzt wird, ist korrekt.

### F31 — Aktive Ollama-Läufe, fremde Programme, neutral benannte Cloud-Modelle und fehlendes `stream: false`
Schwere: mittel  
ADR-Stelle: app/src/main/llamacpp/ipc.ts:170  
Status: [OFFEN]

Beschreibung: `releaseOllamaModels` (`app/src/main/llamacpp/ipc.ts:170-200`) entlädt pauschal jedes
von `/api/ps` gemeldete Nicht-Embedding-Modell, ohne laufende Nutzung oder Modellmetadaten zu
prüfen:

1. **Laufende Ollama-Aufgaben in MindGraph:** MindGraph führt mit `ollamaForegroundCount()` bereits
   einen Vordergrund-Zähler für Chat, Agentenlauf, Gehirn, Mail-Analyse und Vault-Abfragen
   (`app/src/main/rag/ollamaActivity.ts:43-45`). `releaseOllamaModels` fragt ihn nicht ab. Bei
   mehrstufigen Läufen (Notiz-Agent, Batch-Mail-Analyse mit 8 s Abkühlpause zwischen Mails,
   `ollamaActivity.ts:109`, oder mehrseitiger OCR) trifft `keep_alive: 0` eine Pause zwischen zwei
   Anfragen, entlädt das Modell — und der nächste Schritt lädt die ~17 GB sofort wieder, während
   llama.cpp bereits ~20 GB lädt. Bei einer laufenden langen Antwort hängt `/api/generate` bis zum
   8-s-Timeout (`ipc.ts:192`).
2. **Modelle anderer Programme (besonders beim App-Mitstart):** `/api/ps` liefert alle im
   systemweiten Ollama geladenen Modelle ohne Herkunft. Beim App-Mitstart ruft
   `useLocalSetupAutoConnect.ts:118` still `llamacppSetup()` → `openStartScript()` auf und entlädt
   ohne Rückfrage auch Modelle, die gerade von einem anderen Programm auf dem Rechner genutzt
   werden (oder ein laufendes `ollama-generate-image` aus `app/src/main/index.ts:6934`).
3. **Neutral benannte Ollama-Cloud-Modelle:** `isCloudModel(name)` (`app/src/shared/modelCompatibility.ts:1285-1289`)
   erkennt Cloud-Modelle ohne `:-cloud`-Suffix nur über das In-Memory-Set `remoteOllamaModels`, das
   erst nach einem `/api/tags`-Aufruf gefüllt wird (`:1298`). Beim App-Mitstart ist dieses Set im
   Main leer; `releaseOllamaModels` liest aus `/api/ps` aber nur `m.name` (`ipc.ts:184-185`) und
   ignoriert `size`, `remote_host` und `remote_model`.
4. **Kein `stream: false` bei `/api/generate`:** `ipc.ts:192` sendet `{ model, keep_alive: 0 }` ohne
   `stream: false` und parst mit `res.json()` (`:180`). Standardwert von `/api/generate` ist
   `stream: true` (NDJSON); liefert eine Ollama-Version mehr als eine JSON-Zeile, wirft `res.json()`
   einen `SyntaxError`.

Vorschlag: `{ model, keep_alive: 0, stream: false }` senden; `/api/ps`-Einträge mit `size === 0`
oder `remote_host`/`remote_model` vorab ausfiltern; bei `ollamaForegroundCount() > 0` das
Entladen überspringen (mit Log-Hinweis), statt eine laufende MindGraph-Schleife zu stören.

### F32 — `EMBEDDING_NAME` hat Fehlertreffer auf Textmodellnamen und verpasst `paraphrase-multilingual`
Schwere: niedrig  
ADR-Stelle: app/src/shared/llamacppSetup.ts:30  
Status: [OFFEN]

Beschreibung: `EMBEDDING_NAME = /embed|minilm|bge|gte|(?:^|[^a-z0-9])e5(?:[^a-z0-9]|$)|nomic/i`
(`app/src/shared/llamacppSetup.ts:30`) übernimmt die Teilstring-Liste aus dem Settings-Picker
(`Settings.tsx:1779`). Dort bedeutet ein Fehlertreffer nur eine extra Auswahlzeile; hier bleibt ein
großes Textmodell im Speicher:

1. **Falsche Treffer bei Textmodellen:** `gte` und `bge` ohne Wortgrenzen treffen normale
   Wortbestandteile (`ragtest`, `longterm`, `bigtext`), `nomic` ohne `-embed` trifft auch
   Nicht-Embedding-Modelle wie `nomic-gpt4all` (`nomic-embed-text` wird ohnehin schon von `embed`
   getroffen), und `e5` trifft Tags wie `:e5` oder `-e5-`.
2. **Fehlende Einbettungsmodelle:** Das offizielle Ollama-Einbettungsmodell `paraphrase-multilingual`
   (sowie ein abweichend im Smart-Connections-Panel gewähltes Modell, weil `keep` in `ipc.ts:228`
   nur `projectRagEmbeddingModel` liest) wird von `EMBEDDING_NAME` und `isNonGenerativeModel`
   (`shared/modelCompatibility.ts:1344`, zudem mit `\b`, was Unterstriche wie `qwen3_reranker`
   verpasst) nicht erkannt und unnötig entladen.

Vorschlag: Trennzeichen-Grenzen für kurze Kürzel setzen (`(?:^|[^a-z0-9])(bge|gte)(?:[^a-z0-9]|$)`),
`nomic` durch `nomic-embed` (oder weglassen, da `embed` schon trifft) ersetzen und
`paraphrase-multilingual` ergänzen.

### F33 — `llamacpp-restart` beendet den Server vor der `START_GUARD_MS`-Prüfung; serielles `N × 8 s`-Entladen blockiert den Start
Schwere: hoch  
ADR-Stelle: app/src/main/llamacpp/ipc.ts:288  
Status: [OFFEN]

Beschreibung: Zwei konkrete Zeit- und Reihenfolgefehler in `app/src/main/llamacpp/ipc.ts`:

1. **`llamacpp-restart` tötet laufenden Server und scheitert danach an `START_GUARD_MS`:**
   `llamacpp-restart` (`:279-302`) prüft weder `starting` noch `START_GUARD_MS` (20 s, `:160`),
   sondern beendet bei `step === 'connected'` sofort Skript und `llama-server` per `SIGTERM`
   (`:292-293`), wartet bis zu 15 s auf den freien Port (`:298`) und ruft erst dann
   `openStartScript` (`:301`) auf. War der Server binnen 10–15 s bereit und der Nutzer stellt das
   Kontextfenster um (oder läuft parallel ein Start in `releaseOllamaModels`), ist
   `Date.now() - lastStartAt < 20_000` noch wahr: der laufende Server wurde bereits beendet,
   `openStartScript` bricht mit Fehler ab (`:216-217`), und kein neuer Server startet.
2. **Serielle 8-s-Timeouts vor dem Öffnen des Fensters:** `releaseOllamaModels` entlädt in einer
   sequentiellen `for`-Schleife mit bis zu 8 s Timeout je Modell plus 2 s für `/api/ps`
   (`ipc.ts:184-197`). Bei zwei blockierten oder trägen Modellen hängt `openStartScript` bis zu
   18 s, bevor `shell.openPath` / `openInLinuxTerminal` (`:230`) überhaupt läuft. Währenddessen ist
   der Knopf in `LocalSetupCard.tsx:71, 122` ohne Fortschrittshinweis gesperrt, und ein paralleler
   Aufruf bekommt die irreführende Meldung „Das Server-Fenster wurde gerade erst geöffnet“
   (`ipc.ts:217`), obwohl noch kein Fenster geöffnet wurde.

Vorschlag: In `llamacpp-restart` vor dem `SIGTERM` gegen `starting` sperren und beim anschließenden
Start `START_GUARD_MS` gezielt übergehen (der Server wurde soeben selbst beendet). Die
Entlade-Aufrufe in `releaseOllamaModels` parallel über `Promise.allSettled` mit kurzem
Gesamt-Timeout (z. B. 4–5 s) laufen lassen.

### F34 — Gleicher Schutz fehlt bei PolyStrata unter Windows; Hinweistext in `localSetup.ts` zu eng
Schwere: mittel  
ADR-Stelle: app/src/main/polystrata/ipc.ts:306  
Status: [OFFEN]

Beschreibung:

1. **PolyStrata (`app/src/main/polystrata/ipc.ts:276-337`):** Weder `polystrata-install` (`:306`)
   noch `polystrata-start` (`:332`, samt App-Mitstart `useLocalSetupAutoConnect.ts:120`) geben vor
   `launchWindow(...)` geladene Ollama-Modelle frei. Auf den Windows-Zielrechnern mit 12–16 GB
   Grafikspeicher liegt ein noch geladenes Ollama-Modell genau in dem knappen VRAM, den PolyStrata
   für Inkling 2 Mini oder Qwen 4 braucht.
2. **Hinweistext in DE und EN (`app/src/renderer/utils/i18n/localSetup.ts:36`, `:82`):** Der Satz
   ist verständlich, aber an zwei Stellen ungenau: (a) Er nennt nur „ein … Textmodell“ / „a text
   model“, tatsächlich gibt MindGraph **alle** geladenen Ollama-Modelle außer Such-/Bewertungs-
   und Cloud-Modellen frei — also auch Vision-/OCR-Modelle, Bildmodelle und Modelle anderer
   Programme. (b) Im Deutschen steht „im Arbeitsspeicher“; derselbe Text erscheint auch unter Linux
   mit NVIDIA-Karte (`LocalSetupCard.tsx:150`), wo es vorrangig um Grafikspeicher geht („im
   Speicher“ trifft wie im Englischen „in memory“ beides).

Vorschlag: `releaseOllamaModels` in einen geteilten Main-Helfer auslagern und vor `launchWindow` in
`polystrata-install` und `polystrata-start` mitnutzen. Den Satz in `localSetup.ts` auf „geladene
Ollama-Modelle (außer Suchmodellen)“ und „im Speicher“ (DE) bzw. „loaded Ollama models (except
search models)“ (EN) anpassen.

Runde 5 (agy, 16.12.2026) — Nachbesserungen

Code-Review der Nachbesserungen zu F31–F34 sowie von Nachtrag 2 („Karte bei gestopptem Server“).

**In Ordnung (ohne Befund):**
- **F31–F32 behoben:** `ollamaForegroundCount() > 0` (`app/src/main/llamacpp/ipc.ts:181`),
  `/api/ps`-Filter auf `size === 0` / `remote_host` / `remote_model` (`:201`), `stream: false`
  (`:207`), `Promise.allSettled` mit 5-s-Zeitgrenze (`:179`, `:207`), striktes `byUser === true` in
  Preload (`app/src/main/preload.ts:565`) und Main (`ipc.ts:281`, `:291`; nur `LocalSetupCard.tsx:101`
  übergibt `true`, `useLocalSetupAutoConnect.ts:118` nicht) sowie die korrigierte `EMBEDDING_NAME`-Regel
  samt Tests (`app/src/shared/llamacppSetup.ts:31`, `llamacppSetup.test.ts:91-98`) sind sauber.
- **`afterOwnStop` bei `step !== 'connected'` (`ipc.ts:321`):** War der Server vor `llamacpp-restart`
  bereits aus, bleibt `afterOwnStop` `false`, sodass `START_GUARD_MS` weiter schützt.
- **Keine Endlosschleife in `LocalSetupCard`:** `wasUp` (`LocalSetupCard.tsx:90-95`) ruft
  `onConnected` nur einmal beim Übergang `false → true` auf. Es entsteht keine Schleife, sondern
  nur je ein zusätzlicher `runProbe()` über `pageState` beim Öffnen und beim Wiederverbinden (und
  beim Ollama-Aktualisieren, weil `pageState={backendState}` dort `ollamaStatus` trägt,
  `Settings.tsx:1638`, `:1728`).
- **`cloudDefault`, `waiting` und `localSetupPendingSince`:** `cloudDefault` wird bei `serverDown`
  ausgeblendet und nach dem Start wieder gezeigt (`LocalSetupCard.tsx:161-167`); beim automatischen
  Verbinden räumt `connectLlamaCpp` `localSetupPendingSince` auf (`useLocalSetupAutoConnect.ts:40`),
  beim manuellen Laufzeitwechsel löscht `clearLocalSetupPending` (`Settings.tsx:1738`).
- **Texte DE/EN (`app/src/renderer/utils/i18n/localSetup.ts:26-27`, `:38`, `:74-75`, `:86`):**
  Verständlich und in DE/EN deckungsgleich (kleine Nuance ohne eigenen Befund: auf unbenutzten
  Rechnern heißt der Knopf „Mit einem Klick einrichten“ statt „Starten“, und die Freigabe gilt
  auch beim Kontextfenster-Neustart).

### F35 — `llamacpp-restart` hält `starting` während der bis zu 15 s dauernden Stop-Phase nicht
Schwere: mittel  
ADR-Stelle: app/src/main/llamacpp/ipc.ts:306  
Status: [OFFEN]

Beschreibung: `llamacpp-restart` prüft in `app/src/main/llamacpp/ipc.ts:306` zwar `if (starting)`,
setzt `starting` aber erst später innerhalb von `openStartScript` (`:235`) auf `true`. Dazwischen
liegen `await wantedContext()`, `await findOwnServer()`, `SIGTERM` (`:312-313`) und bis zu 15 s
Warten in der `portFree()`-Schleife (`:318`).

Zwei parallele `llamacpp-restart`-Aufrufe oder ein paralleler Klick auf „Server starten“ in
`LocalSetupCard` (`llamacpp-setup`) während dieser Stop-Phase laufen beide an `:306` vorbei:
- Ein zweiter Neustart trifft auf dieselbe PID und scheitert mit `ESRCH` im `process.kill` (`:313`).
- Ein paralleles `llamacpp-setup` (oder App-Mitstart) sieht, sobald der Port frei wird,
  `step === 'start'`, zieht `starting = true` an sich und öffnet das Fenster — und der ursprüngliche
  `llamacpp-restart` scheitert unmittelbar danach an `if (starting)` (`:232`) mit einer
  Fehlermeldung, obwohl er den Server selbst gestoppt hat.

Vorschlag: Die Sperre `starting = true` (mit `try/finally`) bereits in `llamacpp-restart` vor dem
`SIGTERM`-Block setzen und einen gemeinsamen internen Starter ohne erneute `starting`-Prüfung
aufrufen.

### F36 — `LocalSetupCard` erkennt bei `usingIt` weder einen fremden Modellserver noch einen belegten Port (`foreign`) sauber
Schwere: hoch  
ADR-Stelle: app/src/renderer/components/Settings/LocalSetupCard.tsx:46  
Status: [OFFEN]

Beschreibung: `serverDown` (`app/src/renderer/components/Settings/LocalSetupCard.tsx:46`) und `up`
(`:89`) prüfen bei `usingIt === true` nur `probe.server.reachable`, nicht ob unser Modell
`LLAMACPP_MODEL_ALIAS` wirklich geladen ist und nicht ob `probe.server.foreign` gilt:

1. **Anderer OpenAI-Server auf Port 8080 (z. B. anderes Modell):** `classifyLlamaCppProbe` liefert
   `{ reachable: true, models: ['anderes-modell'] }` (`app/src/shared/llamacppSetup.ts:474`). Bei
   `usingIt === true` ist `serverDown === false` (`LocalSetupCard.tsx:46`), die Fremdserver-Warnung
   in `:168` greift wegen `!usingIt` nicht, und `:162` zeigt **grün „Verbunden. Qwen4-35B-A3B ist
   jetzt das Standardmodell für Chat und Agent.“**, obwohl `qwen4-35b-a3b` gar nicht geladen ist.
2. **Fremdes Programm auf Port 8080 (`probe.server.foreign === true`):** `reachable` ist `false`,
   also ist bei `usingIt === true` `serverDown === true` (`:46`). Die Karte zeigt gleichzeitig einen
   aktiven Primärknopf „Server starten“ (`:148`), die Warnung `down` (`:161`) **und** die Warnung
   `portBusy` (`:173`), und pollt den fremden Dienst über `:75-77` dauerhaft alle 10 s. Ein Klick auf
   „Server starten“ schlägt sofort an `step === 'foreign'` (`main/llamacpp/ipc.ts:287-288`) fehl und
   stapelt eine dritte Fehlermeldung darunter.

Vorschlag: `ownUp = usingIt && !!probe && probe.server.reachable && probe.server.models.includes(LLAMACPP_MODEL_ALIAS)`
und `portForeign = !!probe && (probe.server.foreign === true || (probe.server.reachable && !probe.server.models.includes(LLAMACPP_MODEL_ALIAS)))`.
Bei `portForeign` kein grünes „Verbunden“, keinen aktiven Startknopf und kein 10-s-Polling, sondern
eine klare Fremdprogramm-Meldung zeigen.

### F37 — `probe.server.loading` wird bei `serverDown` ignoriert (Mitstarten und Schließen/Wiederöffnen zeigen fälschlich „läuft nicht“)
Schwere: mittel  
ADR-Stelle: app/src/renderer/components/Settings/LocalSetupCard.tsx:47  
Status: [OFFEN]

Beschreibung: `classifyLlamaCppProbe` unterscheidet bereits `loading: true` (HTTP 503 „Loading
model“, `app/src/shared/llamacppSetup.ts:465`), aber `LocalSetupCard` wertet `probe.server.loading`
nirgends aus (`app/src/renderer/components/Settings/LocalSetupCard.tsx:46-47, 148, 161`). Das führt
in zwei alltäglichen Fällen zu falscher Anzeige:

1. **Zusammenspiel mit `useLocalSetupAutoConnect` (Mitstarten beim App-Start):** Beim App-Start
   startet `useLocalSetupAutoConnect.ts:118` den Server im Hintergrund. Öffnet der Nutzer während
   der 20–60 s Ladezeit die Einstellungen, meldet die Probe `loading: true`, aber `startedAt` ist
   `null` → die Karte zeigt `localSetup.llamacpp.down` („Der Modellserver läuft gerade nicht“) und
   einen aktiven „Server starten“-Knopf.
2. **Aushängen und Wiederöffnen der Karte:** Klickt der Nutzer auf „Server starten“, merkt sich
   `setup()` den Zustand nur lokal in `startedAt` (`:105`), nicht im Store. Wechselt der Nutzer den
   Einstellungs-Tab oder schließt und öffnet die Einstellungen während des Ladens, ist `startedAt`
   wieder `null` — die Karte springt zurück auf „läuft gerade nicht“ + aktiven Knopf, obwohl der
   Server laut `probe.server.loading === true` bereits lädt.

Vorschlag: `const isStarting = startedAt !== null || probe?.server.loading === true` einführen und
für Button-Sperre (`:148`), Hinweis (`:161`) und 3-s-Polling (`:76`) nutzen.

### F38 — Wettlauf in `setup()` setzt `startedAt` trotz laufendem Server; „32 GB Download“-Warnung bei gestopptem Bestandsserver
Schwere: niedrig  
ADR-Stelle: app/src/renderer/components/Settings/LocalSetupCard.tsx:103  
Status: [OFFEN]

Beschreibung:

1. **Veraltetes `usingIt` und `startedAt` trotz bereits bereitem Server:** In `setup()`
   (`app/src/renderer/components/Settings/LocalSetupCard.tsx:101-106`) schreibt `await runProbe()`
   zuerst `setProbe(result)`, sodass React den Übergang auf `up === true` samt `setStartedAt(null)`
   (`:93`) bereits abarbeiten kann — erst danach setzt `:105` unbedingt `setStartedAt(Date.now())`,
   selbst wenn `now?.server.reachable` schon `true` ist. Beendet der Nutzer den Server innerhalb der
   nächsten 90 s, erscheint der Knopf ohne Grund gesperrt mit „lädt das Modell“. Außerdem liest
   `:105` das gerenderte `usingIt` statt `useUIStore.getState().ollama`; wechselt die Einstellung
   während der bis zu 7 s dauernden Ollama-Freigabe in `llamacppSetup(true)`, läuft der falsche
   Zweig.
2. **Download-Hinweis und Platzwarnung bei bereits installiertem gestopptem Server:** Bei
   `serverDown === true` (llama.cpp und Modell sind längst installiert) zeigen `:143` und `:154-155`
   über `!probe.server.reachable` weiter „Braucht einmalig etwa 32 GB Download“ und bei unter 37 GB
   freiem Restplatz die gelbe `diskLow`-Warnung. (Randfall: Bei manuell geändertem Port
   `lmStudioPort !== 8080` greift `usingIt` in `:19` trotzdem und pollt Port 8080 als `serverDown`.)

Vorschlag: In `setup()` den Store frisch lesen (`useUIStore.getState().ollama`) und `startedAt` nur
setzen, wenn `!now?.server.reachable` (sonst `onConnected?.()` aufrufen). `needs`/`diskLow` bei
`usingIt` bzw. `probe.installed && serverDown` ausblenden.

Runde 6 (agy, 17.12.2026) — fünf kleine Reste

Code-Review der uncommitteten Änderungen aus Nachtrag 4 in `Settings.tsx`, `LocalSetupCard.tsx`,
`PolystrataSetupCard.tsx`, `MemoryPictureCard.tsx`, `localSetup.ts`, `polystrata.ts`,
`settingsPages.ts`, `memoryPictureClient.ts`, `shared/memoryPicture.ts`, `memoryPicture.test.ts`,
`shared/types.ts` und `main/noteAgent/memoryPicture.ts`.

**In Ordnung (ohne Befund):**
- **Kopf ohne Modellzahl bei fehlender Verbindung (`Settings.tsx:1685`):** Verhindert veraltete
  Angaben wie „1 Modelle“ neben „nicht erreichbar“.
- **Keine Endlosschleife in `LocalSetupCard` (`LocalSetupCard.tsx:74-104`):** Beim Übergang
  `up: true → false` wird `onConnected` nur einmal aufgerufen und `wasUp.current = false` gesetzt;
  die Antwort über `pageState` triggert genau einen weiteren `runProbe()`, keine Schleife.
- **IPC-/Typ-/Client-Durchreichen und keine Doppelzählung mit `apps`:** `otherModels` wird sauber
  durchgereicht (`main/noteAgent/ipc.ts:393`, `shared/types.ts:1030`, `memoryPictureClient.ts:25`,
  `:67`); `groupProcesses` (`shared/memoryPicture.ts:174`, `:203-204`) schließt Ollama und
  CLI-Binaries wie `llama-server` aus, sodass nichts doppelt in der Schließliste landet. Ist das
  gefragte Modell selbst nicht geladen (`shared/memoryPicture.ts:403-405`), stecken weitere
  geladene Modelle im einheitlichen Speicher bzw. im RAM tatsächlich in `otherBytes`.
- **`llamaServerBytes`-Muster auf macOS (`shared/memoryPicture.ts:235-243`):** `/(^|\/)llama-server$/`
  trennt sauber gegen `llama-server-helper` ab (`ps -o comm=` liefert auf macOS den vollen Pfad
  ohne Argumente).

### F39 — `LocalSetupCard`: Dauerabfrage bei `chosen === 'up'` erzeugt Fehlalarm/Flackern bei 1,5-s-Zeitüberschreitung und ruft alle 10 s das volle `llamacpp-probe` auf
Schwere: mittel  
ADR-Stelle: app/src/renderer/components/Settings/LocalSetupCard.tsx:82  
Status: [OFFEN]

Beschreibung:

1. **Sofortiger Fehlalarm bei einer einzelnen Zeitüberschreitung unter Last:** `readServer()`
   (`app/src/main/llamacpp/ipc.ts:125-131`) bricht nach 1,5 s ab und liefert bei Zeitüberschreitung
   `{ reachable: false, models: [] }`. Rechnet `llama-server` (`--parallel 1`,
   `shared/llamacppSetup.ts:171`) gerade einen langen Prompt durch (gemessen bis 109 s bei 64k,
   `.claude/rules/local-servers.md:61`), kippt ein einzelner 1,5-s-Hänger `chosen` ohne Hysterese
   von `'up'` auf `'down'`: die Karte springt auf „läuft gerade nicht“ + „Server starten“, ruft
   sofort `onConnected()` (`LocalSetupCard.tsx:102`) und lässt den Seitenkopf über `checking`
   flackern (und 10 s später wieder zurück mit erneutem `onConnected()`).
2. **Hohe Kosten je 10-s-Takt:** `llamacpp-probe` (`main/llamacpp/ipc.ts:209-227`) führt alle 10 s
   nicht nur `/v1/models` aus, sondern auch `freeDisk()` (`statfs`), `wantedContext()` (liest und
   parst `ui-settings.json` von Platte), `fetchLocalServerContext()` (zweiter HTTP-Aufruf `/props`
   an `llama-server`) und `isInstalled()` (rekursives `fs.readdirSync` bis Tiefe 4, `:135-143`).

Vorschlag: Für den Übergang `up → down` mindestens zwei aufeinanderfolgende Fehlschläge verlangen
und für die 10-s-Dauerabfrage einen leichtgewichtigen Liveness-Check (nur `/v1/models`) statt des
vollen `llamacpp-probe` verwenden.

### F40 — `llamacppOfflineStart` verweist auf „Server starten“, obwohl Macs < 30 GB, Intel-Macs und Linux ohne geeignete GPU gar keinen Knopf haben
Schwere: niedrig  
ADR-Stelle: app/src/renderer/components/Settings/Settings.tsx:1719  
Status: [OFFEN]

Beschreibung: `Settings.tsx:1719` wählt `settings.integrations.llamacppOfflineStart` allein nach
`llamacppSetupSupported(window.electronAPI.platform)` (`app/src/shared/llamacppSetup.ts:397`:
`darwin || linux`). Auf Apple-Silicon-Macs unter 30 GB, Intel-Macs und Linux-Rechnern ohne
geeignete NVIDIA-Karte/Treiber empfiehlt `recommendLocalSetup` (`shared/llamacppSetup.ts:83-99`)
aber Ollama — `LocalSetupCard.tsx:208-216` zeigt dort gar keinen Knopf „Server starten“ (und auf
einem 32-GB-Mac vor der Ersteinrichtung heißt der Knopf „Mit einem Klick einrichten“). Wer dort
von Hand `llama.cpp` wählt, bekommt trotzdem den Hinweis auf „Server starten“ in der Empfehlung
(`app/src/renderer/utils/i18n/localSetup.ts:26`, `:77`).

Vorschlag: `llamacppOfflineStart` nur verwenden, wenn `LocalSetupCard` auf diesem Rechner auch
wirklich `llamacpp` empfiehlt (bzw. installiert ist), sonst bei `llamacppOffline` bleiben.

### F41 — `PolystrataSetupCard`: „läuft auf diesem Rechner aber nicht“ erscheint auch bei laufendem PolyStrata, sobald nach der Installation < 40 GB Platte frei sind
Schwere: hoch  
ADR-Stelle: app/src/renderer/components/Settings/PolystrataSetupCard.tsx:139  
Status: [OFFEN]

Beschreibung: `assessPolystrata` setzt `plan` auf `null`, sobald **irgendein** Prüfpunkt `fail`
meldet (`app/src/shared/polystrataSetup.ts:226-227`) — einschließlich `disk.low` (`freeDiskBytes <
plan.diskNeededGb * GIB`, für Qwen 4 also < 40 GB frei, `:222`) und `driver.old` (`:202`).

Ist PolyStrata samt Qwen 4 (~35–40 GB) auf einem Windows-Rechner bereits eingerichtet und **läuft
gerade (`probe.server.reachable === true`)**, bleiben oft weniger als 40 GB auf der Platte frei.
Dann wird `plan === null`, und `PolystrataSetupCard.tsx:139` (`{probe && !plan && usingServer &&
...}`) zeigt fälschlich die Warnung „PolyStrata ist gewählt, läuft auf diesem Rechner aber nicht.
Mit Ollama arbeiten die KI-Funktionen auch ohne passende Grafikkarte“ (`i18n/polystrata.ts:11`,
`:100`) samt aktivem Knopf „Auf Ollama umstellen“ — selbst während `busy` oder `checking` aktiv
sind (`:140`).

Vorschlag: Den Hinweis nur zeigen, wenn `!checking && !busy && !probe.server.reachable` gilt und
ein echter Hardware-Blocker vorliegt (`gpu.none` oder `vram.small`); bei `driver.old` oder
`disk.low` eines bereits installierten Modells nicht behaupten, PolyStrata laufe auf diesem
Rechner nicht bzw. es fehle die passende Grafikkarte.

### F42 — Speicherbild `kind === 'gpu'`: `otherOllamaModels` zählt Gesamtgröße `size` statt `size_vram` und übergeht `remote_model`
Schwere: hoch  
ADR-Stelle: app/src/shared/memoryPicture.ts:220  
Status: [OFFEN]

Beschreibung: Unter Windows und Linux mit NVIDIA-Karte (`kind === 'gpu'`,
`app/src/main/noteAgent/memoryPicture.ts:200-222`) misst der Balken ausschließlich den
**Grafikspeicher** (`nvidia-smi`), `otherLabel` ist „Andere Programme“ (`i18n/settingsPages.ts:96`).
`otherOllamaModels` (`app/src/shared/memoryPicture.ts:220-232`) liest aber für jedes weitere
Ollama-Modell immer `m.size` (Gesamtgröße aus RAM + VRAM) statt `m.size_vram`.

Läuft ein zweites Ollama-Modell ganz auf dem Prozessor (`size_vram === 0`) oder teilweise ausgelagert
(z. B. `size = 10 GB`, `size_vram = 4 GB`), meldet `MemoryPictureCard.tsx:269-277` dennoch: „Im
Anteil ‚Andere Programme‘ stecken rund 10,0 GB für weitere geladene Modelle“ — obwohl im
Grafikspeicher-Anteil `otherBytes` 0 GB bzw. 4 GB davon liegen und die genannte Zahl den Balken
übersteigen kann. Außerdem filtert `:227` nur `m.remote_host`, nicht `m.remote_model` (anders als
F31 in `ollamaRelease`).

Vorschlag: Für `kind === 'gpu'` in `otherOllamaModels` nach `size_vram` messen (und Modelle mit
`size_vram <= 0` im GPU-Balken nicht als Grafikspeicher-Anteil melden). Zusätzlich `m.remote_model`
wie `m.remote_host` ausschließen.

### F43 — Speicherbild: doppelter `/api/ps`-Abruf auf dem Mac, mögliche Überhöhung von `llamaServerBytes` durch `top` und fehlende Server-Erkennung unter Windows/Linux
Schwere: mittel  
ADR-Stelle: app/src/main/noteAgent/memoryPicture.ts:253  
Status: [OFFEN]

Beschreibung:

1. **Unnötiger zweiter `/api/ps`-Abruf auf dem Mac:** `readMemoryPicture` ruft in `Promise.all`
   parallel `ollamaLoadedModel(model)` (`app/src/main/noteAgent/memoryPicture.ts:253`) **und**
   `ollamaPs(model)` (`:256`) auf. Beide holen `GET /api/ps`; `ollama.loaded` wird berechnet und
   verworfen (und zwei zeitversetzte Abrufe können bei einem Modellwechsel sogar uneinheitliche
   Stände liefern). `readDiscreteMemoryPicture` nutzt bereits nur `ps.loaded` (`:195`).
2. **`llamaServerBytes` gegen `vm_stat`:** `memoryPicture.ts:266` hält selbst fest, dass `top`
   Ausgelagertes mitzählt, das in `usedBytesFromVmStat` nicht steckt. `llamaServerBytes(ps,
   footprints)` (`:269`, `shared/memoryPicture.ts:240`) nimmt dennoch `Math.max(rss, topFootprint)`.
   Bei `mmap`/Auslagerung kann die gemeldete GB-Zahl für `llama.cpp` den Balken-Anteil „System und
   Programme“ (`otherBytes`) übersteigen.
3. **Windows und Linux erkennen `llama-server` nicht:** `readDiscreteMemoryPicture` (`:188-240`)
   ruft `llamaServerBytes` gar nicht auf (und `/(^|\/)llama-server$/` in
   `shared/memoryPicture.ts:239` träfe `llama-server.exe` unter Windows ohnehin nicht). Gerade unter
   Linux mit NVIDIA-Karte (wo MindGraph selbst `llama-server` startet) fehlt dieser Anteil im Bild.

Vorschlag: Auf dem Mac `ollamaLoadedModel(model)` entfernen und `ollama.loaded` nutzen. Die
`llama.cpp`-Zahl im Hinweis entweder auf `otherBytes` begrenzen oder als inkl. Auslagerung
kennzeichnen; Linux/Windows bei Bedarf gesondert nachziehen.

### F44 — Speicherbild-Anzeige: dauerhafte gelbe Warnung wegen `bge-m3` ohne Speichernot und englische Formulierung „own server“
Schwere: niedrig  
ADR-Stelle: app/src/renderer/components/Settings/MemoryPictureCard.tsx:269  
Status: [OFFEN]

Beschreibung:

1. `MemoryPictureCard.tsx:269-277` zeigt bei jedem `otherModels.length > 0` eine gelbe Warnung
   (`tone="warn"`), selbst wenn nur das kleine Suchmodell `bge-m3:latest` (~1,2 GB) geladen ist und
   das gefragte Modell grün mit reichlich Reserve passt. Für jeden Vault-Index-Nutzer entsteht damit
   eine ständige Warnung samt Satz „wenn das Modell entladen … wird“ — obwohl MindGraph `bge-m3` bei
   der nächsten Suche sofort wieder lädt.
2. Im Englischen (`app/src/renderer/utils/i18n/settingsPages.ts:557`) wirkt `'own server'`
   (`llama.cpp (own server, 13.5 GB)`) wie eine wörtliche Übersetzung von „eigener Server“.

Vorschlag: `tone="warn"` nur bei Speichernot oder größeren Modellen (z. B. `tone !== 'ok'` oder
Summe ≥ 2 GB), sonst `tone="muted"`; im Englischen `'separate server'` statt `'own server'`.

## Claude-Antwort

### Runde 1 (16.12.2026)

Gegengeprüft am Code habe ich F02–F08, F12, F14 und F15; alle stimmen. F01, F09–F11, F13 und F16
habe ich gelesen und halte sie für schlüssig, aber nicht Zeile für Zeile nachgemessen.

Der Nutzer hat nach Vorlage entschieden: die begrenzte Stufe A umsetzen, und als Zielbild drei
umschaltbare Bereiche unter dem einen Einstieg ausarbeiten (statt fünf Seiten). Die
Fünf-Seiten-Ordnung und die Freigabetabelle (Stufe C) sind damit vom Tisch.

- **F01 [DISKUSSION]** Trägt. Der eine Zustandssatz entfällt; Zielbild v2 nennt den Zustand je
  Aufgabe. In Stufe A unverändert.
- **F02 [DISKUSSION]** Trägt. Zielbild v2 hält beide Wege vollständig im Bereich „Einrichten“.
- **F03 [DISKUSSION]** Trägt. Erster Download, Port und Verbindungsreparatur bleiben am Weg.
- **F04 [ADRESSIERT für Stufe A]** Die Windows-Karte fehlte in meiner Bestandsaufnahme. In Stufe A
  bleiben `LocalSetupCard` und `PolystrataSetupCard` unverändert und zusammen; nur die
  Programmwahl von Hand steht jetzt darunter. Der Windows-Weg selbst ist nicht nachgeprüft.
- **F05 [ADRESSIERT]** Beschriftung nach Geltungsbereich: „Suchmodell für Vault-Index und
  Projekte“, im Hinweis der Satz, dass „Ähnliche Notizen“ sein Modell im eigenen Panel wählt.
  Keine gemeinsame Vorgabe eingeführt.
- **F06 [OFFEN]** Trägt, ist aber ein bestehender Fehler und nicht Teil von Stufe A: Notizensuche
  unter PolyStrata/llama.cpp ohne sichtbaren Weg zum Einbettungsmodell, Vault-Index unter
  LM Studio verborgen. Dem Nutzer als eigener Punkt gemeldet.
- **F07 [ADRESSIERT]** Freigaben je Anbieter bleiben, wie sie sind. D5 war in diesem Punkt falsch.
  Der doppelt sichtbare Standardweg-Schalter bleibt in Stufe A unverändert; Zielbild v2 zeigt
  ihn einmal.
- **F08 [ADRESSIERT]** Keine Tabelle. Zustimmung und Kostengrenze des Agenten stehen jetzt
  nebeneinander und heißen weiter „Notiz-Agent: …“. Abweichung vom Wortlaut des Befunds: Sie
  stehen am Ende des Anbieter-Abschnitts (bei den Freigaben, zu denen die Zustimmung gehört),
  nicht im Agent-Abschnitt.
- **F09 [DISKUSSION]** Trägt. Zielbild v2 nimmt die übrigen Datenwege als Statuszeilen auf.
- **F10 [DISKUSSION]** Trägt. Zielbild v2: Websuche als gemeinsame Einrichtung im Bereich „Suchen“.
- **F11 [DISKUSSION]** Trägt. Chips und Tabelle bleiben in Stufe A, wo sie sind.
- **F12 [DISKUSSION]** Trägt; in Zielbild v2 als offene Frage an den Prüfer.
- **F13 [DISKUSSION]** Trägt. Regel 2 des ersten Vorschlags ist gestrichen; zugeklappt wird nur
  Hintergrund und Messherkunft.
- **F14 [OFFEN]** Trägt. In Stufe A sind alle Anker geblieben, einer kam dazu (`ai-runtime`).
  Die Sprünge in zugeklappte Aufklapper sind ein bestehender Fehler, nicht behoben.
- **F15 [DISKUSSION]** Trägt. Zielbild v2 bleibt deshalb beim Tab `ai`.
- **F16 [ADRESSIERT]** Übernommen: ein Einstieg, drei Bereiche, begrenzte Stufe A.

### Umgesetzte Stufe A (uncommittet)

`app/src/renderer/components/Settings/Settings.tsx`, `renderer/utils/translations.ts`,
`renderer/utils/i18n/settingsPages.ts`:

1. Die Programmwahl (Ollama / LM Studio / PolyStrata / llama.cpp) steht nicht mehr im Kopf,
   sondern als erste Zeile der Karte „Modelle“ („Programm für lokale Modelle“, Anker
   `ai-runtime`) — also unter der Empfehlung und unter der Windows-Karte. Verhalten des
   Umschalters unverändert. Der Kopf zeigt nur noch Zustand, „Aktualisieren“ und Hauptschalter.
2. „Suchmodell für ähnliche Notizen“ heißt „Suchmodell für Vault-Index und Projekte“; die
   Zeile im Vault-Index heißt „Suchmodell“ statt „Embedding-Modell“ und verweist darauf.
3. Smart Connections steht direkt unter dem Vault-Index (vorher am Seitenende).
4. Die Kostengrenze je Cloud-Lauf steht direkt unter der Agent-Zustimmung.
5. Sprungleiste in Seitenreihenfolge; Suchindex-Eintrag „Backend“ zeigt auf die neue Zeile.

Belege: `npm run typecheck` ohne Fehler, `npm run test` 5448 bestanden. In der Dev-App mit
Testprofil (Laufzeit Ollama) am Bildschirm gesehen: Reihenfolge der Anker, Kopf einzeilig, neue
Zeile, neue Beschriftung, Kostengrenze unter der Zustimmung. **Nicht geprüft:** Windows,
PolyStrata, LM Studio, llama.cpp, englische Oberfläche, gepackter Build.

### Zielbild v2 — ein Einstieg, drei umschaltbare Bereiche

Der Einstieg „KI & Modelle“ und der Tab `ai` bleiben. Unter dem Kopf steht ein Umschalter mit
drei Bereichen; es ist immer nur einer sichtbar. Die Sprungleiste entfällt.

**Kopf (immer sichtbar):** Zustand je Aufgabe statt eines Satzes — „Neue Chats nutzen: …“,
„Lokales Programm: …“ (aus / nicht erreichbar / lädt / erreichbar ohne Textmodell / Modell
gewählt), bei eingeschalteter Notizensuche „Notizensuche: …“. Dazu „Aktualisieren“ und der
Hauptschalter.

**Bereich 1 — „Einrichten“**
- Zwei vollständige, nummerierte Wege nebeneinander wählbar: „Auf diesem Rechner“ (Empfehlung,
  unter Windows die PolyStrata-Schritte, erster Download, Verbinden; Port nur bei Fehler oder
  auf Wunsch) und „Über einen Anbieter“ (das vorhandene `CloudSetup`: Anbieter, Schlüssel,
  Modell, Freigabe, Websuche). Die Wahl eines Wegs löscht nichts vom anderen.
- Standardmodell mit kurzen Aussagen je Funktion und dem Hinweis „abweichende Modelle aktiv“
  oder „Vorgaben ruhen“; Tabelle je Modul als Aufklapper direkt darunter.
- Programmwahl von Hand, weitere Modelle laden und löschen.
- „Was den Rechner verlässt“: Schalter „KI nur auf diesem Rechner“ mit seinem Geltungsbereich,
  die Anbieter-Karten mit ihren Freigaben wie heute, der Standardweg **einmal** als Auswahl,
  Agent-Zustimmung und Kostengrenze, Bild-Generierung. Darunter Statuszeilen mit Sprung für die
  anderen Datenwege: Websuche, externe Dienste, Netz der Agent-Shell. Aufbewahrung des
  gespeicherten Chat-Verlaufs.

**Bereich 2 — „Suchen“**
- Notizensuche als offene Schritte mit Zustand: Modul an → Ollama erreichbar → Suchmodell
  vorhanden (Download ohne Wechsel von Textmodell und Programm) → Index für diesen Vault →
  fragen. Auch ohne Vault und unter LM Studio sichtbar, mit nächstem Schritt.
- Ähnliche Notizen mit dem Hinweis auf die eigene Modellwahl; Gewichte und Reranker als Details.
- Websuche als gemeinsame Einrichtung für Chat und Agent; die Chat-Optionen als solche
  gruppiert, Abrufstatistik als Detail daran.

**Bereich 3 — „Agent“**
- Gedächtnis, Agent-Shell, Rechner-Steuerung, externe Dienste. Plattformgrenzen und gegenseitige
  Ausschlüsse offen an der Karte.
- Kontextfenster und Speicherbild — siehe Frage 1.

**Technik**
- Der Bereich ist Zustand der Seite, kein neuer `Tab`. `tab: 'ai'` ohne Anker landet in Bereich 1.
- Eine zentrale Zuordnung Anker → Bereich → zu öffnender Aufklapper; `navigateToSetting`, der
  Sprung von außen (`App.tsx:378`), die Suche und `MODULE_CONFIG_TABS` gehen alle darüber.
  Damit wird auch der bestehende Fehler mit zugeklappten Zielen behoben.
- Laden und Prüfen der Verbindung bleibt, wie es ist, weil der Tab derselbe bleibt.
- Speicherbild: die wartende Anfrage wird beim Einhängen der Karte abgeholt (bestehender Weg in
  `MemoryPictureCard.tsx:33`); der Sprung schaltet vorher den Bereich um.

**Fragen an den Prüfer (Runde 2)**
1. Wohin gehören Kontextfenster und Speicherbild, wenn sie bei llama.cpp für alle Funktionen
   gelten, bei Ollama nur für den Agenten und bei PolyStrata/LM Studio nur angezeigt werden?
   Eine Karte, die je Programm den Bereich wechselt, wäre selbst unlogisch.
2. Trägt „Was den Rechner verlässt“ innerhalb von Bereich 1, oder wird Bereich 1 damit wieder zur
   überladenen Seite?
3. Welche Zustände braucht die Notizensuche wirklich, und lässt sich der Download des Suchmodells
   ohne den Seiteneffekt von `handlePullModel` bauen?
4. Reicht ein Zustand der Seite für den Bereich, oder bricht er an Sprüngen bei schon geöffneten
   Einstellungen, an der Einstellungssuche oder am Zurücksetzen beim Seitenwechsel?
5. Ist Stufe A so, wie sie jetzt im Arbeitsbaum steht, fehlerfrei — besonders der verschobene
   Umschalter, die Anker und der Windows-Zweig?

### Runde 2 (agy, 16.12.2026) — Antworten

Stichprobenweise am Code gegengeprüft: F17, F18 (Punkte 1, 2, 4), F19 (Zähler), F20, F21 (Abruf
ohne Prüfung im Handler), F23 (Punkte 2 und 3), F24 (Punkte 1 und 3). Alle stimmen. Der Nutzer hat
freigegeben: Mängel der Stufe A beheben, Kostengrenze zurück zu den Agent-Fähigkeiten,
Folgefragen-Schalter bei lokalen Servern sichtbar machen. Zielbild nur auf dem Papier überarbeiten.

- **F17 [ADRESSIERT]** Rahmen der Programmwahl wird in gestapelten Zeilen nicht mehr gestreckt
  (`SettingsUI.css`). Zeile, Port und „Verbinden“ sind bei ausgeschalteter KI einheitlich gesperrt,
  der Hinweis nennt dann den Hauptschalter oben. Der Satz zur Empfehlung behauptet keine Automatik
  mehr. **Offen:** der Widerspruch der drei Karten unter Windows ohne passende Grafikkarte (gehört
  zu F22, nicht angefasst).
- **F18 [ADRESSIERT, Rest OFFEN]** Vault-Index-Hinweis verweist nicht mehr unbedingt auf die Zeile
  („sobald Ollama läuft“); Suchwörter „ähnliche Notizen / Smart Connections“ beim Suchmodell
  entfernt; „Embedding-Modell“ im Abgleich-Text ersetzt; Sprung „Modelle“ zeigt auf die erste
  Zeile. **Offen:** Suchtreffer `ai-embedding` ohne laufendes Ollama, fehlender Suchtreffer für die
  PolyStrata-Karte, `ai-memory-picture` bei llama.cpp/LM Studio, „Vault-Index“ in der Sprungleiste.
- **F19 [ADRESSIERT, Rest OFFEN]** Hinweis nennt alle Projekt-Verbraucher. Kostengrenze steht
  wieder unter „Agent-Fähigkeiten“, direkt nach dem Kontextfenster; die Zustimmung bleibt bei den
  Anbietern wie vor Stufe A. **Offen:** Auswahl bleibt bei ausgeschaltetem Modul verborgen, obwohl
  Workflows den Wert lesen; Ort der Übersetzungssprache.
- **F20 [DISKUSSION]** Trägt, meine Frage hatte falsche Annahmen. Für das Zielbild übernommen:
  Kontextfenster und Speicherbild gehören zum lokalen Modellweg.
- **F21 [DISKUSSION]** Trägt. Zielbild wird auf vier Bereiche umgestellt; `CloudSetup` nicht
  dauerhaft einhängen. Der Abruf ohne Prüfung von „KI nur auf diesem Rechner“ ist nicht behoben.
- **F22 [OFFEN]** Trägt. Die drei Fälle sind im Zielbild auszuschreiben; nichts umgesetzt.
- **F23 [TEILWEISE ADRESSIERT]** Punkt 2: Schalter für Folgefragen ist bei lokalen Servern wieder
  sichtbar (Zeile und Suchtreffer). Punkte 1 und 3 offen.
- **F24 [DISKUSSION]** Trägt. Für das Zielbild übernommen: Sprungkommando mit Zähler, Bereiche
  verstecken statt aushängen.
- **F25 [DISKUSSION]** Zur Kenntnis; die Einzelpunkte stehen oben.

Belege: `npm run typecheck` ohne Fehler, `npm run test` 5448 bestanden; in der Dev-App
(Testprofil, Ollama) Reihenfolge und Programmwahl gesehen (Rahmen 328 px statt Kartenbreite).
**Nicht geprüft:** ausgeschaltete KI am Bildschirm, lokale Server, Windows, englische Oberfläche.

### Zielbild v3 — Unterpunkte in der Seitenleiste (16.12.2026, zur Besprechung mit agy)

Anlass: Der Nutzer hat Hermes (Desktop-App) als Vergleich gezeigt. Am Bildschirm gesehen:
„Modell“ klappt in der Seitenleiste in Unterseiten auf (Hauptmodell, Fallback, Hilfsmodelle …),
jede passt auf einen Bildschirm, oben eine Pfadzeile. „Hauptmodell“ hat vier Zeilen und den Satz
„Gilt für neue Sessions“. „Hilfsmodelle“ ist eine Liste, jede Zeile „automatisch · Hauptmodell
verwenden“ mit „Ändern“, oben „Alle auf Hauptmodell zurücksetzen“. „Lokale Modelle“ zeigt genau
eine Empfehlung, einen Satz (Engine, Modell, Downloadgröße, Voreinstellung, „nichts verlässt
diesen Computer“) und zwei Knöpfe: „Für mich einrichten“ / „Konfigurieren…“. Schwächen dort:
Anbieter und Modell passen ungeprüft nicht zusammen, Kontextfenster als nacktes Zahlenfeld.

Vorschlag (ersetzt die umschaltbaren Bereiche aus v2; nichts davon umgesetzt):

„KI & Modelle“ wird in der Seitenleiste der Einstellungen zum aufklappbaren Eintrag mit
Unterseiten. Jede Unterseite ist ein eigener Tab-Wert (kein Zustand innerhalb einer Seite).

1. **Einrichten** — nur die Empfehlung für diesen Rechner: ein Satz mit Programm, Modell,
   Downloadgröße und „bleibt auf diesem Rechner“, Knopf „Für mich einrichten“, Knopf „Selbst
   einstellen“ (führt zu 2). Unter Windows die PolyStrata-Schritte. Für kleine Rechner und
   bei „kein lokales Modell möglich“ der zweite Weg „Über einen Anbieter“ (führt zu 3).
   Zustand je Aufgabe oben (F01).
2. **Modelle** — Programmwahl, Port, Standardmodell mit „gilt ab …“, Kontextfenster und
   Speicherbild (F20), Liste „Abweichende Modelle“ je Funktion mit „Standardmodell verwenden“ /
   „Ändern“ und „Alle zurücksetzen“ (ersetzt Chips; Messherkunft als Aufklapper), Modelle laden
   und löschen.
3. **Anbieter & Datenschutz** — „KI nur auf diesem Rechner“, Anbieter-Karten mit Freigaben,
   Standardweg einmal, Bild-Generierung, Statuszeilen aller Wege nach außen, Chat-Verlauf.
4. **Notizen & Web durchsuchen** — Suchmodell, Vault-Index mit offenen Zuständen (F23), Ähnliche
   Notizen, Websuche.
5. **Agent** — Zustimmung zu Cloud-Läufen, Kostengrenze, Gedächtnis, Shell, Rechner-Steuerung,
   externe Dienste.

Technik: alte Sprünge `tab: 'ai'` + Anker laufen über eine zentrale Zuordnung Anker → Unterseite;
`tab: 'ai'` ohne Anker landet auf „Modelle“, solange KI eingerichtet ist, sonst auf „Einrichten“.
Laufende Vorgänge (Installation, Download, Serverneustart) müssen einen Seitenwechsel überleben
(F24 Punkt 5) — offen, wie.

Fragen an agy:
1. Löst die Seitenleisten-Gliederung F21 und F24 wirklich, oder verschiebt sie die Probleme
   (Verbindungsprüfung je Unterseite, `MODULE_CONFIG_TABS`, Suche, Sprünge von außen, laufende
   Vorgänge)? Belege am Code.
2. Trägt eine eigene Seite „Einrichten“ mit genau einer Empfehlung in den Fällen 8-GB-Rechner,
   reiner Anbieter-Nutzer, Windows mit und ohne passende Grafikkarte, schon eingerichteter Nutzer?
3. Ist die Liste „Abweichende Modelle“ mit unserer Logik vereinbar (Vorgaben ruhen bei gewähltem
   Server, Sperre je Modell, `email.analysisModel` in einem anderen Tab)?
4. Fünf Unterseiten — zu viele? Was wäre die kleinste Fassung, die vor dem Windows-Start der drei
   Einrichtungen vertretbar ist, und was davon ist ohne Risiko für den PolyStrata-Weg?
5. Was würdest du aus Hermes ausdrücklich NICHT übernehmen?

### Runde 3 (agy, 16.12.2026) — Antworten und Stand

Nicht einzeln am Code gegengeprüft; die Kernpunkte decken sich mit den in Runde 2 geprüften
Stellen. Der Nutzer hat entschieden: vor dem Windows-Start kein Zielbild bauen, nur die zwei
kleinen Nachbesserungen aus F29.

- **F26 [DISKUSSION]** Übernommen für das Zielbild: gemeinsamer Rahmen für alle KI-Unterseiten
  (ein Kopf mit Hauptschalter, eine Verbindungsprüfung), Sprungkommando mit Zähler.
- **F27 [DISKUSSION]** Übernommen: keine eigene Seite „Einrichten“; die Einrichtung bleibt oben auf
  „Modelle & Einrichtung“, vor der ersten Einrichtung offen, danach kompakt.
- **F28 [DISKUSSION]** Übernommen: Liste „Abweichende Modelle“ nur als vereinfachte Darstellung
  der bestehenden Eignungslogik, mit Ampel, Sperre und Herkunft; kein blindes Zurücksetzen.
- **F29 [ADRESSIERT für die Minimalfassung]** Umgesetzt (uncommittet): (1) Die Zeile „Suchmodell“
  bleibt ohne erreichbares Ollama als Ziel stehen und sagt, warum es nichts zu wählen gibt;
  der Suchtreffer „Speicherbild“ entfällt bei llama.cpp und LM Studio; unter Windows gibt es den
  Suchtreffer „PolyStrata einrichten“. (2) Die Empfehlungskarte nennt PolyStrata unter Windows
  nicht mehr pauschal als Empfehlung und sagt, was bei unpassender Karte zu tun ist
  (`i18n/localSetup.ts`; `PolystrataSetupCard` unberührt). **Offen:** der Windows-Durchlauf.
- **F30 [DISKUSSION]** Übernommen als Liste dessen, was nicht aus Hermes kommt.

**Zielbild, Stand nach Runde 3 (nicht umgesetzt, erst nach den ersten Windows-Rückmeldungen):**
vier Unterseiten unter „KI & Modelle“ in der Seitenleiste — Modelle & Einrichtung · Anbieter &
Datenschutz · Notizen & Web durchsuchen · Agent — in einem gemeinsamen Rahmen. Gliederung im
Einzelnen: F29.

**Bauplan für später (Nutzerfrage nach mehreren Agenten, 16.12.2026):** Vier Vorarbeiten liegen in
getrennten Dateien und lassen sich parallel in eigenen Worktrees bauen: (a) Sprungkommando mit
Zähler und zentrale Zuordnung Anker → Unterseite, (b) laufende Vorgänge (PolyStrata-Installation,
Modell-Download, Serverneustart) aus dem Karten-Zustand heben, (c) Zustände der Notizensuche und
eigener Download des Suchmodells, (d) Liste „Abweichende Modelle“. Der Umbau der Seite selbst
danach von einem Agenten in einem Zug; agy prüft jedes Teilstück.

### Nachtrag 16.12.2026 — Ollama-Modelle vor dem llama.cpp-Start freigeben (zur Prüfung)

Anlass (Nutzerfrage): Läuft alles über Ollama und der Nutzer klickt in der Empfehlung auf
„Server starten“, lag ein noch geladenes Ollama-Textmodell (rund 17 GB) gleichzeitig mit dem
llama.cpp-Modell (rund 20 GB) im Speicher eines 32-GB-Rechners. Die Einrichtung entlud nichts.

Umgesetzt, uncommittet:
- `shared/llamacppSetup.ts`: `ollamaModelsToRelease(loaded, keep)` — Textmodelle ja;
  Einbettungs-/Bewertungsmodelle (Namensregel), das eingestellte Suchmodell und Cloud-Modelle nein.
  Tests in `shared/llamacppSetup.test.ts`.
- `main/llamacpp/ipc.ts`: `releaseOllamaModels` fragt `127.0.0.1:11434/api/ps` und schickt je
  Modell `/api/generate` mit `keep_alive: 0`; läuft in `openStartScript` vor dem Öffnen des
  Skripts (gilt damit für „Server starten“ und den Neustart). Fehler halten den Start nicht auf.
- `i18n/localSetup.ts`: ein Satz im Hinweis der Karte.

Belege: typecheck ohne Fehler, 5451 Tests bestanden. Gegen das echte Ollama mit qwen3.5:4b
geprüft: `keep_alive: 0` antwortet `done_reason: unload`, bge-m3 bleibt geladen. **Nicht geprüft:**
der Weg über den Knopf in der App, Linux, ein Modell, das gerade eine Antwort schreibt.

### Runde 4 (agy, 16.12.2026) — Antworten

Am Code nachgesehen: Vordergrund-Zähler (`ollamaActivity.ts:43`), Mitstart ruft `llamacppSetup()`
(`useLocalSetupAutoConnect.ts:118`), `/api/ps` liefert `size`. Der Nutzer hat entschieden: beim
stillen Mitstarten wird nichts entladen, nur beim Klick; PolyStrata erst am Windows-Rechner.

- **F31 [ADRESSIERT]** Bei `ollamaForegroundCount() > 0` wird nichts freigegeben; `/api/ps`-Einträge
  mit `size === 0` oder `remote_host`/`remote_model` fallen heraus; `stream: false`. Entladen nur
  mit `byUser === true` aus dem Klick in `LocalSetupCard` und beim Neustart, nie beim Mitstarten.
  **Rest:** Ein Modell, das ein fremdes Programm gerade nutzt, wird beim Klick weiter freigegeben
  (steht im Hinweis der Karte).
- **F32 [ADRESSIERT]** Kürzel `bge`/`gte`/`e5` nur als eigener Namensteil, `nomic` entfernt,
  `rerank` und `paraphrase-multilingual` ergänzt; Tests für beide Richtungen. **Rest:** ein im
  Smart-Connections-Panel gewähltes Modell mit nichtssagendem Namen wird nicht erkannt.
- **F33 [ADRESSIERT]** Neustart prüft `starting` vor dem Beenden und übergeht danach die
  20-Sekunden-Sperre (`afterOwnStop`). Entladen gleichzeitig mit 5 s Zeitgrenze. **Nicht behoben:**
  die irreführende Meldung bei parallelem Aufruf während des Entladens.
- **F34 [TEILWEISE]** Hinweissatz berichtigt (DE/EN). PolyStrata bewusst offen.

Belege: typecheck ohne Fehler, 5452 Tests bestanden. **Nicht geprüft:** der Klick in der App mit
einem großen geladenen Modell, der Neustart mit umgestelltem Fenster, Linux.

### Nachtrag 2 (16.12.2026) — Karte bei gestopptem Server (zur Prüfung)

Beim Bildschirmtest der Freigabe gefunden: Ist llama.cpp gewählt und der Server läuft nicht,
zeigte `LocalSetupCard` weiter „Verbunden“ und keinen Startknopf; nach dem Verbinden blieb der
Kopf der Seite auf „nicht erreichbar“, bis jemand „Aktualisieren“ klickte.

Umgesetzt, uncommittet (`LocalSetupCard.tsx`, `Settings.tsx` Prop `pageState`, `i18n/localSetup.ts`):
- `serverDown` (gewählt, nicht erreichbar): Knopf „Server starten“, Hinweis `down`/`starting`,
  kein „Verbunden“. Nach dem Klick `startedAt` (Knopf gesperrt, Abfrage alle 3 s, nach 90 s frei).
- Übergang nicht erreichbar → erreichbar ruft `onConnected` (Seite prüft neu).
- `pageState`: prüft die Seite neu, fragt auch die Karte neu.

Am Bildschirm in der Dev-App geprüft (macOS): Server beendet → Aktualisieren → Knopf und Hinweis
→ Klick → gesperrt mit Ladehinweis → nach rund 20 s „läuft lokal“ und „Verbunden“ ohne weiteren
Klick. Ebenso die Freigabe: qwen3.5:4b war 6 s nach dem Klick aus Ollama entladen, Protokollzeile
vorhanden. **Nicht geprüft:** Linux, fremder Server auf dem Port, Cloud-Standardweg.

### Runde 5 (agy, 16.12.2026) — Antworten

- **F35 [ADRESSIERT]** Merker `restarting` über den ganzen Neustart (try/finally); ein zweiter
  Neustart und `llamacpp-setup` werden währenddessen abgewiesen.
- **F36 [ADRESSIERT]** `llamacppChosenState` (pur, getestet) unterscheidet `up` / `other-model` /
  `port-busy` / `loading` / `down`. „Verbunden“ nur bei `up`; Startknopf und Abfragen nur bei
  `down`/`loading`; bei anderem Modell ein eigener Hinweis, bei belegtem Port nur `portBusy`.
  **Nicht am Bildschirm nachgestellt**, nur per Test.
- **F37 [ADRESSIERT]** `loading` sperrt den Knopf und zeigt den Ladehinweis, auch ohne `startedAt`.
- **F38 [ADRESSIERT, Rest OFFEN]** `setup()` liest den Store frisch und setzt `startedAt` nur bei
  nicht erreichbarem Server; Download-Hinweis und Platzwarnung nur noch, wenn nicht installiert.
  Offen: Randfall mit von Hand geändertem Port.

Belege: typecheck ohne Fehler, 5454 Tests bestanden. In der Dev-App im Sekundentakt abgelesen:
gestoppt → Knopf frei mit „läuft gerade nicht“; nach Klick gesperrt mit Ladehinweis; Einstellungen
geschlossen und wieder geöffnet, während der Server mit 503 lud → weiter gesperrt mit Ladehinweis;
3 s später ohne Klick „läuft lokal“ und „Verbunden“. Mitstarten beim App-Start: Server kam hoch,
Karte „Verbunden“.

### Nachtrag 3 (17.12.2026) — Windows: PolyStrata und Ollama teilen sich den Grafikspeicher

Beobachtung des Nutzers mit 1.4.37 unter Windows: Empfehlung und Einrichtung von PolyStrata
stimmen. Nach dem Umschalten auf Ollama brauchte eine Begrüßung mit qwen3.5:4b 68 s, zurück auf
PolyStrata 15 s. PolyStrata geschlossen und das Modell in Ollama neu geladen: 149 Token/s. Ursache
also der vom jeweils anderen Server belegte Grafikspeicher (F34, dazu die Gegenrichtung).

Umgesetzt: Freigabe in `main/llm/ollamaRelease.ts` (aus `llamacpp/ipc.ts` gezogen), genutzt vor
`polystrata-install`/`polystrata-start` (nur `byUser`), neuer Handler `ollama-release-models` beim
Umschalten der Programmwahl weg von Ollama und beim Verbinden in beiden Karten. Gegenrichtung:
`OtherServerNote` unter der Programmwahl, wenn Ollama gewählt ist und PolyStrata (Windows) bzw. der
eigene llama.cpp-Server noch läuft. Die App beendet den Server nicht selbst.

Geprüft auf dem Mac mit llama.cpp anstelle von PolyStrata (Hinweis erscheint, Modell nach dem
Zurückschalten entladen). **Unter Windows nicht gelaufen.** Kein Prüfdurchgang durch agy.

### Nachtrag 4 (17.12.2026) — fünf kleine Reste (zur Prüfung)

Unter Windows mit 1.4.38 vom Nutzer bestätigt: Freigabe beim Wechsel zu PolyStrata und Hinweis
beim Wechsel zu Ollama. Danach, uncommittet auf `master`:

1. **Alter Terminal-Hinweis** (`Settings.tsx`, Karte bei `disconnected`): wo die App llama.cpp
   einrichten kann, nennt er zuerst „Server starten“ in der Empfehlung (`llamacppOfflineStart`).
2. **Kopf**: die Modellzahl steht nur noch bei bestehender Verbindung (vorher „1 Modelle“ neben
   „nicht erreichbar“).
3. **Geschlossenes Server-Fenster** (`LocalSetupCard.tsx`): die Karte fragt auch bei `chosen === 'up'`
   alle 10 s; beim Übergang erreichbar → nicht erreichbar ruft sie `onConnected` (Seite prüft neu).
4. **F22.3, Windows ohne passende Karte** (`PolystrataSetupCard.tsx`): ist PolyStrata gewählt und
   gibt es keinen Plan, steht ein Hinweis mit Knopf „Auf Ollama umstellen“.
5. **Speicherbild**: `otherOllamaModels` und `llamaServerBytes` (pur, getestet) liefern weitere
   geladene Modelle; die Karte nennt, wie viel davon in „System und Programme“ steckt.

Belege: typecheck ohne Fehler, 5458 Tests. Dev-App (macOS): Port auf 8099 → Kopf ohne Modellzahl,
neuer Hinweistext; Speicherbild für qwen3.8:27b-mlx mit geladenem qwen3.5:4b und laufendem
llama.cpp-Server → „rund 18,7 GB für weitere geladene Modelle: qwen3.5:4b (Ollama, 5,3 GB),
llama.cpp (eigener Server, 13,5 GB)“. **Nicht am Bildschirm geprüft:** Punkt 3 (der laufende
Server wird von der installierten App genutzt und wurde nicht beendet), Punkt 4 (Windows ohne
passende Karte), der Windows-/Linux-Zweig von Punkt 5.

### Runde 6 (agy, 17.12.2026) — Antworten

- **F39 [ADRESSIERT]** Eigener Handler `llamacpp-alive` (nur `/v1/models`); die Dauerabfrage bei
  `chosen === 'up'` nutzt ihn und holt die volle Probe erst nach zwei Fehlschlägen nacheinander.
- **F40 [ADRESSIERT]** `LocalSetupCard` meldet über `onLlamaCppOffered`, ob sie llama.cpp empfiehlt
  UND es eingerichtet ist; nur dann nennt der Hinweis „Server starten“.
- **F41 [ADRESSIERT]** `polystrataHardwareBlocked` (pur, getestet: nur `gpu.none`/`vram.small`);
  Hinweis nur noch, wenn zusätzlich nicht geprüft/gearbeitet wird und der Server nicht antwortet.
- **F42 [ADRESSIERT]** `otherOllamaModels(…, 'vram')` im Grafikspeicher-Zweig; `remote_model`
  ausgeschlossen.
- **F43 [ADRESSIERT, Rest OFFEN]** Mac: ein `/api/ps`-Abruf; llama.cpp-Anteil auf den Rest von
  „System und Programme“ begrenzt. Offen: Windows/Linux erkennen den Server nicht. Die Zahl für
  den Server schwankt (in zwei Messungen 13,5 und 7,5 GB bei rund 20 GB Modell): `ps`/`top` sehen
  den Grafikanteil nicht vollständig. Sie ist eine Untergrenze, kein Messwert.
- **F44 [ADRESSIERT]** Gelb erst ab 2 GB Summe, sonst gedämpft; EN „separate server“.

Belege: typecheck ohne Fehler, 5460 Tests. Dev-App (macOS): `llamacpp-alive` liefert den
Serverzustand; Kopf blieb über 24 s bei laufendem Server unverändert. Nicht am Bildschirm:
geschlossenes Server-Fenster (Server wird von der installierten App genutzt), F41/F42 (Windows).

## Status

Fünf Prüfrunden (Codex F01–F16, agy F17–F38). Stufe A ist gemergt (PR 118). Uncommittet: Freigabe
der Ollama-Modelle vor dem llama.cpp-Start, Neustart-Sperre, Karte bei gestopptem/ladendem/fremdem
Server. Offen: Abnahme durch den Nutzer, PolyStrata-Freigabe und Windows-Durchlauf, Zielbild.
