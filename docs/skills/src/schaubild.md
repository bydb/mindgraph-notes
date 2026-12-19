---
name: Schaubild
description: Ein Thema als Schaubild erklären, auf EINER großen Excalidraw-Fläche und zugleich als Präsentation mit Sprungknöpfen. Zwei Formen: Stationen (Abläufe, Vergleiche, Kernaussagen als Folien nacheinander) oder Gesamtbild (ein zusammenhängendes Bild mit Bereichen und Pfeilen, wenn etwas von A nach B fließt oder ein Kreislauf gezeigt wird).
---

# Schaubild erstellen

## Was entsteht

Eine Excalidraw-Zeichnung (`.excalidraw`), die ein Thema Schritt für Schritt
erklärt. Auf einer großen Fläche liegen eine Startfolie und danach die
**Stationen** — jede ein Rahmen im Format 16:9 mit Überschrift und zwei bis
drei Bausteinen (Ablauf, Vergleich, Kernaussage …). Pfeile zwischen den Rahmen
zeigen den Weg.

Dieselbe Datei ist Übersichtsblatt **und** Präsentation: Unten in jeder Station
stehen die Knöpfe „Zurück“, „Übersicht“ und „Weiter“, die Startfolie hat eine
Karte je Station. Ein Klick zoomt auf die Station oder zurück auf die ganze
Fläche. Alles bleibt in Excalidraw bearbeitbar.

Erzeugt wird die Datei **ausschließlich** mit dem Werkzeug `write_excalidraw`
und `diagram: "schaubild"`. Schreibe nie selbst JSON und nie eine
`.excalidraw`-Datei mit `write_note`. Anordnung, Umbruch, Schrift, Farben,
Startfolie, Knöpfe und Pfeile setzt die App — du lieferst nur den Inhalt.

## Wann anwenden

Wenn etwas **erklärt oder vorgetragen** werden soll und dabei mehrere Schritte
aufeinander aufbauen: wie etwas funktioniert, wie ein Verfahren abläuft, warum
man sich für A statt B entscheidet, eine Einführung für Kollegium, Gremium oder
Klasse.

Nicht für eine reine Gliederung (dafür die Mindmap), nicht für ein einzelnes
Flussdiagramm in einer Notiz (dafür das Ablaufdiagramm) und nicht für
PowerPoint-Folien im Hausstil (dafür die Präsentation nach Vorlage).

## Zuerst: welche Form?

Das Schaubild hat zwei Formen. Entscheide **vor** dem Planen:

- **Hängen die Teile zusammen?** Etwas fließt von A nach B, Beteiligte haben
  Rollen, am Ende schließt sich ein Kreis („woher kommt es, wer macht was
  daraus, wohin geht es“). Dann das **Gesamtbild**: `layout: "gesamtbild"`,
  weiter im Abschnitt „Gesamtbild“ unten. Die Schritte 2 bis 4 beschreiben
  die Stationen und gelten dafür nicht.
- **Stehen die Teile nebeneinander?** Kapitel eines Themas, eine Checkliste,
  ein Vergleich, eine Schrittfolge je Thema. Dann **Stationen** (Standard):
  weiter mit Schritt 2.

Im Zweifel Stationen. Verlangt der Auftrag Bilder, immer Stationen.

## Schritt 1: Inhalt beschaffen

- Geht es um eine Notiz, einen Text oder einen Ordner, lies zuerst die Quelle.
  Das Schaubild zeigt, was dort steht — keine erfundenen Schritte, Zahlen oder
  Zuständigkeiten.
- Kommt der Inhalt aus dem Auftrag selbst, arbeite damit.
- Ergänze auch keine Ratschläge, Ziele oder Begründungen, die nicht in der
  Quelle stehen. Lieber eine Station weniger als eine erfundene Aussage.
- Fehlt etwas Wesentliches, lass es weg und nenne die Lücke in der
  Abschlussnachricht.

## Schritt 2: Stationen planen

- **3 bis 6 Stationen** sind gut (erlaubt: 2 bis 8). Jede Station beantwortet
  **eine** Frage: „Was ist das?“, „Wie entsteht es?“, „Was spricht dafür?“.
- Reihenfolge wie im Vortrag: erst das Problem oder der Überblick, dann der
  Ablauf, dann der Vergleich oder die Folgen, am Schluss das Fazit.
- `title`: eine Zeile, höchstens 70 Zeichen. Ist er länger als etwa 40 Zeichen,
  gib zusätzlich `short` an (Kurztitel für Startfolie und Rahmen, höchstens 40).
- Die Startfolie baust du nicht selbst: Sie entsteht aus `title`, `subtitle`
  und den Stationstiteln.

## Schritt 3: Bausteine wählen

Jede Station hat 1 bis 4 Bausteine untereinander (`blocks`), meist zwei: einen
Hauptbaustein und darunter einen Hinweis oder eine Kernaussage.

| `type` | Wofür | Felder |
|---|---|---|
| `ablauf` | Schritte in fester Reihenfolge, mit Pfeilen | `steps`: 2–8 Schritte mit `title`, optional `text`; beim Ergebnis `highlight: true` |
| `karten` | gleichrangige Punkte ohne Reihenfolge | `cards`: 2–8 Karten mit `title`, optional `text`, optional `link` |
| `vergleich` | zwei oder drei Dinge nach denselben Merkmalen | `columns`: 2–3 Spalten mit `title`, optional `sub`, optional `kind`; `rows`: bis 8 Zeilen mit `label` und `cells` |
| `hinweis` | Randbemerkung, Beispiel, Einschränkung | `text` — oder `items` für bis zu 3 Hinweise nebeneinander |
| `kernaussage` | der eine Satz, der hängen bleiben soll | `text` |
| `text` | kurzer Fließtext zur Überleitung | `text` |

Regeln:

- **Kurze ganze Sätze sind erlaubt**, aber knapp: Überschriften (`title`,
  `label`) höchstens 50 Zeichen, Erläuterungen und Zellen höchstens 160.
- `vergleich`: Jede Zeile braucht in `cells` **genau eine Zelle je Spalte**, in
  der Reihenfolge der Spalten. `kind` färbt eine Spalte: `problem` (rot),
  `solution` (grün), `info` (blau) — nur setzen, wenn eine Seite wirklich die
  schlechtere oder bessere ist.
- `ablauf`: Ab fünf Schritten setzt die App zwei Reihen. Höchstens ein Schritt
  mit `highlight`.
- Eine `kernaussage` je Station ist genug, im ganzen Schaubild zwei bis drei.
- `link` an einer Karte: nur `[[Ordner/Notiz]]` ohne `.md`, nur Notizen, die du
  in diesem Lauf gelesen oder gefunden hast. Keine URLs.
- Nur lateinische Schrift — keine Emojis, kein Markdown, keine Pfeilzeichen.

## Schritt 4: Erzeugen

Rufe `write_excalidraw` auf mit `file_name` (sprechend, Endung `.excalidraw`),
`diagram: "schaubild"`, `title`, optional `subtitle` und `stations`.
`style: "skizze"` nur, wenn eine Handzeichnungs-Optik gewünscht ist.

Übergib `stations` als Liste, nicht als Text in Anführungszeichen. Die Liste
ist tief verschachtelt (Stationen, Bausteine, Schritte): Achte darauf, dass
jede geöffnete Klammer genau einmal geschlossen wird.

Eine Station hat eine feste Größe. Meldet die App „Station … ist zu voll“,
kürze dort die Texte, nimm einen Baustein heraus oder teile die Station in
zwei — und rufe das Werkzeug erneut mit dem **vollständigen** Schaubild auf.
Dasselbe gilt für jede andere Ablehnung: Im Fehler steht, was zu ändern ist.

## Gesamtbild

Ein einziges Bild, das man im Vortrag Bereich für Bereich heranzoomt. Die App
ordnet die Bereiche nach den Pfeilen von links nach rechts, setzt Farben nach
Rolle, führt die Pfeile und baut die Sprungknöpfe.

- `areas`: **4 bis 6 Bereiche** sind gut (erlaubt: 2 bis 8), in der
  Reihenfolge, in der du sie vorträgst. Jeder Bereich hat
  - `title`: eindeutig, höchstens 40 Zeichen. Ist er länger als 14 Zeichen,
    ist zusätzlich `short` Pflicht: der Kurzname für die Sprungleiste, ein
    vollständiger Begriff, kein abgeschnittener Titel.
  - `role`: genau eines von `quelle` (Ausgangsmaterial), `werkzeug`
    (Hilfsmittel), `mensch` (wer handelt oder entscheidet), `kern` (der
    Hauptakteur, höchstens einmal), `aussen` (kommt von außen), `ergebnis`
    (was entsteht).
  - `boxes`: 1 bis 6 Kästen. **Je Kasten ein Begriff** als `title` und
    höchstens eine kurze Zeile als `text`. `highlight: true` für den einen
    Kasten, auf den es ankommt.
  - optional `note`: ein Merksatz, höchstens 90 Zeichen.
- `links`: die Pfeile. `from` und `to` sind **genau der `title`** eines
  Bereichs. `label` nur, wenn der Pfeil sonst unklar ist, höchstens 40
  Zeichen. Jeder Bereich braucht mindestens einen Pfeil. Ein Pfeil zurück zum
  Anfang (Kreislauf) ist erlaubt, höchstens zwei. `dashed: true` nur für
  Rückwege und für Optionales — der Hauptweg bleibt durchgezogen.
- `attached`: Gehört etwas nur zu **einem** Bereich (ein Zulieferer, ein
  Folgeschritt), hänge es dort an statt einen eigenen Bereich zu machen:
  `title`, `role`, 1 bis 3 `boxes`, `arrow` (`in` = zum Bereich, `out` = vom
  Bereich, `none` = ohne Pfeil), optional `label` am Pfeil und `dashed: true`.
  Ein Anhängsel bekommt keine eigenen `links`.
- `closing`: optional eine Schlussreihe unter dem Bild, etwa Nutzen und Preis:
  `title` und 2 bis 4 `boxes`; `muted: true` für einen grauen Kasten.

Rufe `write_excalidraw` auf mit `file_name` (Endung `.excalidraw`),
`diagram: "schaubild"`, `layout: "gesamtbild"`, `title`, optional `subtitle`,
`areas`, `links` und optional `closing` — ohne `stations` und ohne `image`.
Übergib `areas` und `links` als Listen, nicht als Text in Anführungszeichen.
Nur lateinische Schrift, keine Emojis, kein Markdown. `style: "skizze"` nur,
wenn eine Handzeichnungs-Optik gewünscht ist.

Höchstens drei Bereiche stehen untereinander (Anhängsel mitgezählt), höchstens
zwei Pfeile überspringen eine Spalte. Lehnt die App ab, nennt sie den Bereich
oder den Pfeil: dann kürzen, zusammenfassen oder anhängen und das **ganze**
Bild erneut liefern.

Beispiel:

```json
{
  "file_name": "Vom Antrag zur Ausleihe.excalidraw",
  "diagram": "schaubild",
  "layout": "gesamtbild",
  "title": "Vom Antrag zur Ausleihe",
  "subtitle": "Wer macht was, und wohin geht es zurück?",
  "areas": [
    { "title": "Schule", "role": "quelle", "boxes": [
      { "title": "Anfrage", "text": "über das Formular" },
      { "title": "Termin" } ] },
    { "title": "Medienzentrum", "role": "kern", "boxes": [
      { "title": "Prüft Verfügbarkeit" },
      { "title": "Stellt bereit", "highlight": true } ],
      "attached": { "title": "Katalog", "role": "werkzeug", "arrow": "in",
        "boxes": [ { "title": "Bestand und Leihfristen" } ] } },
    { "title": "Lehrkraft im Unterricht", "short": "Unterricht", "role": "mensch", "boxes": [
      { "title": "Holt ab" },
      { "title": "Setzt im Unterricht ein" } ] },
    { "title": "Rückgabe", "role": "ergebnis", "boxes": [
      { "title": "Gerät geprüft zurück" } ] }
  ],
  "links": [
    { "from": "Schule", "to": "Medienzentrum", "label": "Anfrage" },
    { "from": "Medienzentrum", "to": "Lehrkraft im Unterricht", "label": "Leihschein" },
    { "from": "Lehrkraft im Unterricht", "to": "Rückgabe" },
    { "from": "Rückgabe", "to": "Medienzentrum", "label": "wieder verfügbar" }
  ],
  "closing": { "title": "Worauf es ankommt", "boxes": [
    { "title": "Früh anfragen" },
    { "title": "Leihfrist einhalten" } ] }
}
```

## Bilder (nur auf Wunsch)

Ein Schaubild kommt ohne Bilder aus. Setze eines nur ein, wenn der Auftrag
Bilder verlangt **und** das Werkzeug `generate_image` in diesem Lauf vorhanden
ist. Fehlt das Werkzeug, erzeuge das Schaubild ohne Bild und sage das in der
Abschlussnachricht.

- Höchstens ein Titelbild (`image` neben `title`) und ein bis zwei Bilder in
  Stationen (`image` an der Station). Nicht jede Station bebildern.
- **Zuerst** das Bild mit `generate_image` erzeugen, **danach** `write_excalidraw`
  aufrufen und in `image` genau den Dateinamen aus dem Ergebnis angeben.
- Format `4:3` oder `1:1`, Modus `illustration`: ein ruhiges Motiv ohne Text im
  Bild. Die Aussage steht in den Bausteinen, nicht im Bild.
- Das Bild steht rechts, der Inhalt wird schmaler. Eine Station mit Bild
  verträgt deshalb weniger: höchstens zwei Bausteine, `karten` mit höchstens
  zwei Karten, ein `ablauf` mit höchstens vier Schritten, kein `vergleich` mit
  drei Spalten. Drei Karten neben einem Bild werden schmal und schwer lesbar.
- Meldet die App, eine Station sei zu voll, nimm dort zuerst das Bild heraus.

Schreibe **keine** Begleitnotiz mit Einbettung. Die Zeile zum Einbetten zeigt
die Ergebniskarte nach dem Übernehmen.

## Abschlussnachricht

Kurz: Thema, wie viele Stationen oder Bereiche, was du bewusst weggelassen
hast. Dazu der Hinweis zum Vortragen: In Excalidraw den Ansichtsmodus
einschalten, dann springen die Knöpfe (bei Stationen auch die Karten der
Startfolie, beim Gesamtbild die Leiste oben links) per Klick zum Ziel; im
Bearbeiten-Modus klickt man dafür auf das kleine Link-Symbol am Knopf.

## Beispiel (nur die Form)

```json
{
  "file_name": "Leihgeräte Ablauf Schaubild.excalidraw",
  "diagram": "schaubild",
  "title": "Leihgeräte im Medienzentrum",
  "subtitle": "Vom Antrag bis zur Rückgabe",
  "stations": [
    {
      "title": "So läuft eine Ausleihe ab",
      "short": "Ablauf",
      "blocks": [
        { "type": "ablauf", "steps": [
          { "title": "Anfrage stellen", "text": "über das Formular der Schule" },
          { "title": "Verfügbarkeit prüfen", "text": "das Medienzentrum antwortet schriftlich" },
          { "title": "Abholen", "text": "mit Leihschein", "highlight": true }
        ] },
        { "type": "hinweis", "text": "Die Leihfrist steht auf dem Leihschein." }
      ]
    },
    {
      "title": "Leihen oder selbst anschaffen?",
      "short": "Leihen oder kaufen",
      "blocks": [
        { "type": "vergleich",
          "columns": [ { "title": "Leihen" }, { "title": "Anschaffen" } ],
          "rows": [
            { "label": "Kosten", "cells": ["keine Anschaffungskosten", "einmalig hoch"] },
            { "label": "Verfügbarkeit", "cells": ["nach Anmeldung", "jederzeit"] }
          ] },
        { "type": "kernaussage", "text": "Was selten gebraucht wird, leiht man." }
      ]
    }
  ]
}
```
