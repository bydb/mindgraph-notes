---
name: Cheat-Sheet
description: Ein Cheat-Sheet (Spickzettel, Kurzreferenz, Teilnehmer-Handout) zu einem Thema, Werkzeug oder Kurs als druckfertige A4-Seite erstellen — nummerierte Karten mit Schritten, Befehlen zum Abtippen, Checklisten und Ampel. Ergebnis ist eine HTML-Seite mit ein bis zwei A4-Seiten zum Ausdrucken oder als PDF.
---

# Cheat-Sheet (A4-Handout)

## Was entsteht

Ein Blatt, das man neben die Tastatur legt: Wer es in der Hand hat, findet in Sekunden den nächsten
Schritt, den genauen Befehl oder die Prüffrage. Kein Lesetext, keine Herleitung. Ausgabe: EINE
HTML-Datei mit `write_html`, jede Seite exakt A4 hoch, in der Regel zwei Seiten (Vorder- und Rückseite).

## Schritt 1: Quelle auswerten

Lies die Quelle vollständig (Notiz, Skript, Folien, Anhang). Sammle:

- Thema, Anlass, Zielgruppe, Veranstalter, Datum, Kontakt — für Kopf und Fußzeile.
- Den Kern in einem Satz: Was ist das, wozu dient es?
- Abläufe in Schritten, wörtliche Befehle, Tastenkürzel, Muster-Aufträge, Prüfpunkte, häufige Fehler
  mit Abhilfe, Grenzen („das dürfen Sie selbst, das nicht“).

Befehle, Versionsnummern, Adressen, Namen und Zahlen stehen nur im Blatt, wenn sie in der Quelle
stehen — nie ergänzen, nie aus dem Gedächtnis. Fehlt etwas Nötiges, bleibt ein Platzhalter in
eckigen Klammern stehen (`[Datum]`, `[Kontakt]`), und der Abschluss nennt die Lücke.

## Schritt 2: Auswählen und ordnen

Ein Cheat-Sheet ist eine Auswahl. Nimm nur auf, was jemand während der Arbeit nachschlägt:

1. Seite 1 beginnt mit dem Merksatz (dunkle Karte): „X heißt: …“ in ein bis zwei Sätzen.
2. Danach nummerierte Karten in der Reihenfolge, in der man sie braucht: erst der Ablauf, dann die
   Werkzeuge, dann Prüfen und Grenzen. Insgesamt 6 bis 12 Karten.
3. Seite 1 trägt den Einstieg (Ablauf, Zutaten, erster Versuch), Seite 2 das Nachschlagen
   (Befehle, Installation, Prüfliste, Ampel). Jede Seite hat einen eigenen Kopf mit eigenem Titel.
4. Passt der Stoff auf eine Seite, bleibt es bei einer. Höchstens vier Seiten.

Wähle je Karte den Baustein nach dem Inhalt:

| Inhalt | Baustein |
|---|---|
| Ablauf mit 3 bis 5 Schritten | Schritt-Raster |
| gleichrangige Merkpunkte, Zutaten | Kachel-Raster |
| Befehl, Auftrag, Vorlage zum Abtippen | Code-Feld |
| Anleitung und Beispiel nebeneinander | zwei Spalten |
| „vor dem Einsatz prüfen“ | Checkliste |
| Tastenkürzel, Begriff und Bedeutung | Kurztabelle |
| erlaubt / erst klären / nicht allein | Ampel |

## Schritt 3: HTML schreiben

`write_html` genau einmal: `file_name` = `cheat-sheet-<kurzname>.html`, `title` = Titel des Blatts,
`body_html` = zuerst die Zeile `[[skill-block:cheatsheet]]`, danach alle Seiten. **Den Block unten
nicht abschreiben** — die App setzt seinen Wortlaut an die Stelle des Platzhalters. Er steht hier
nur, damit du die Klassen kennst. Ohne diese erste Zeile hat die Seite kein Layout. `body_html`
beginnt also immer so:

```html
[[skill-block:cheatsheet]]
<section class="blatt">
```

Nur die Bausteine unten verwenden, keine eigenen Stile, keine
`style`-Attribute, keine Skripte, keine Bilder.

Der Block erledigt von selbst: Nummern der Karten (jedes `h2` zählt weiter, über alle Seiten),
Nummern im Schritt-Raster, Logo oben rechts und Akzentfarbe (wenn ein Hausdesign aktiv ist),
und er verkleinert die Schrift einer zu vollen Seite um bis zu 20 Prozent. Was danach noch nicht
passt, wird abgeschnitten. Richtwert je Seite: Kopf plus 5 bis 7 Karten, zusammen 300 bis 400
Wörter; ein Code-Feld höchstens 8 Zeilen, eine Liste höchstens 6 Punkte. Eine Seite soll gefüllt
sein: Bleibt mehr als ein Viertel leer, nimm weiteren Stoff aus der Quelle auf oder lege alles auf
eine Seite — zwei halb leere Seiten sind ein Fehler.

### Fester Block (fügt die App ein: `[[skill-block:cheatsheet]]`)

```html skill-block=cheatsheet
<style>
@page{size:A4;margin:0}
:root{color-scheme:light}
html,body{background:#e9ecef!important;margin:0}
article{max-width:none!important;padding:0 0 14mm!important;counter-reset:karte}
header.paper,.ai-provenance{display:none!important}
.blatt{--f:#0b5254;--h:#f3f4f6;--d:#4f565d;--g:#5b636d;--k:1;width:210mm;height:297mm;box-sizing:border-box;padding:13mm 14mm 16mm;margin:6mm auto;background:#fff;color:#1c2024;font:calc(9.6pt*var(--k))/1.35 Arial,Helvetica,sans-serif;position:relative;overflow:hidden;break-after:page;box-shadow:0 1mm 4mm rgba(0,0,0,.12);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.blatt *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
@media print{html,body{background:#fff!important}article{padding:0!important}.blatt{margin:0;box-shadow:none}.cs-leiste{display:none!important}}
.blatt p{margin:0 0 .45em}
.kopf{display:flex;justify-content:space-between;align-items:flex-start;gap:1.5em;margin:0 0 1.4em}
.kopf img{height:15mm;width:auto;max-width:55mm;object-fit:contain;flex:none}
.kick{color:var(--f);font-size:.78em;font-weight:700;letter-spacing:.12em;text-transform:uppercase;margin:0 0 .5em!important}
.blatt h1{font:700 2.2em/1.1 Arial,Helvetica,sans-serif;margin:0;letter-spacing:0}
.sub{color:var(--g);font-size:1.04em;margin:.45em 0 0!important}
.karte{background:var(--h);border-radius:3mm;padding:1.1em 1.3em;margin:0 0 1.1em}
.karte>:last-child,.kachel>:last-child{margin-bottom:0}
.blatt h2{font:700 1.2em/1.2 Arial,Helvetica,sans-serif;margin:0 0 .6em;display:flex;align-items:center;gap:.5em;counter-increment:karte;letter-spacing:0}
.blatt h2::before{content:counter(karte);background:var(--f);color:#fff;border-radius:50%;width:1.7em;height:1.7em;display:inline-flex;align-items:center;justify-content:center;font-size:.74em;flex:none}
.blatt h2.ohne{counter-increment:none}
.blatt h2.ohne::before{display:none}
.dunkel{background:var(--d);color:#fff}
.leise{color:var(--g)}
.dunkel .leise{color:#dfe2e5}
.zwei{display:grid;grid-template-columns:1fr 1fr;gap:1.1em;margin:0 0 1.1em}
.zwei>.karte,.karte .zwei{margin:0}
.raster{display:grid;gap:.75em;grid-template-columns:repeat(var(--n,3),1fr)}
.r2{--n:2}.r3{--n:3}.r4{--n:4}.r5{--n:5}
.kachel{background:#fff;border-radius:2mm;padding:.75em .9em;font-size:.9em}
.kachel b{display:block;margin-bottom:.25em;font-size:1.1em}
.kachel span{color:var(--g);display:block}
.schritte{counter-reset:schritt}
.schritte .kachel::before{counter-increment:schritt;content:counter(schritt);display:flex;width:1.8em;height:1.8em;border-radius:50%;background:var(--f);color:#fff;align-items:center;justify-content:center;font-weight:700;font-size:.9em;margin-bottom:.4em}
.blatt pre{font:.875em/1.4 "Courier New",monospace;background:#fff;color:#1c2024;border:.3mm solid #d5d9de;border-radius:2mm;padding:.75em .9em;margin:.45em 0 0;white-space:pre-wrap;overflow:visible}
.blatt pre+p,.karte .raster+*,.karte .zwei+*{margin-top:.6em}
.blatt pre i{color:#7a828c;font-style:normal}
.blatt ul{margin:0;padding-left:1.4em}
.blatt li{margin-bottom:.27em}
.blatt ul.haken{list-style:none;padding:0}
ul.haken li{padding-left:1.8em;position:relative}
ul.haken li::before{content:"";position:absolute;left:0;top:.15em;width:.95em;height:.95em;border:.35mm solid var(--f);border-radius:.6mm;background:#fff}
.punkt{display:inline-block!important;width:.9em;height:.9em;border-radius:50%;margin-right:.45em;vertical-align:-.08em}
.punkt.gruen{background:#2e9e5b}.punkt.gelb{background:#f0b429}.punkt.rot{background:#d80a16}
.kachel .punkt+b{display:inline}
.blatt table.kurz{width:100%;border-collapse:collapse;font-size:.92em}
.blatt table.kurz th{white-space:nowrap;text-align:left;font-weight:700;padding:.3em 1em .3em 0;vertical-align:top;border:0}
.blatt table.kurz td{padding:.3em 0;vertical-align:top;border:0}
.blatt table.kurz tr+tr>*{border-top:.3mm solid #d5d9de}
.blatt kbd{font:700 .9em Arial,Helvetica,sans-serif;background:#fff;border:.3mm solid #c5cad1;border-radius:1mm;padding:.05em .4em}
.fuss{position:absolute;left:14mm;right:14mm;bottom:7mm;font-size:.78em;color:var(--g);display:flex;justify-content:space-between;gap:1em}
.cs-leiste{position:fixed;left:0;right:0;bottom:0;z-index:9;padding:2.2mm 4mm;text-align:center;background:#0b5254;color:#fff;font:9pt Arial,Helvetica,sans-serif}
.cs-leiste.voll{background:#a3260d}
</style>
<div class="cs-leiste" id="cs-leiste">Druck: A4, Ränder „Keine“, Hintergrundgrafiken an</div>
<script>
document.addEventListener('DOMContentLoaded',function(){
  var st=document.getElementById('mg-hausdesign'),m=st&&/--accent:\s*(#[0-9a-fA-F]{6})/.exec(st.textContent);
  var logo=document.querySelector('header.paper .brand-logo'),voll=[];
  function passt(s){
    var u=s.getBoundingClientRect().bottom-parseFloat(getComputedStyle(s).paddingBottom)+1;
    return [].every.call(s.children,function(c){return c.classList.contains('fuss')||c.getBoundingClientRect().bottom<=u});
  }
  [].forEach.call(document.querySelectorAll('.blatt'),function(s,i){
    if(m)s.style.setProperty('--f',m[1]);
    var k=s.querySelector('.kopf');
    if(logo&&k&&!k.querySelector('img')){var l=logo.cloneNode(true);l.removeAttribute('class');l.removeAttribute('width');l.removeAttribute('height');k.appendChild(l)}
    var z=1;
    while(!passt(s)&&z>.805){z-=.02;s.style.setProperty('--k',z.toFixed(2))}
    if(!passt(s))voll.push(i+1);
  });
  var b=document.getElementById('cs-leiste');if(m)b.style.background=m[1];
  if(voll.length){
    b.style.background='';b.className='cs-leiste voll';
    b.textContent='Seite '+voll.join(' und ')+' ist zu voll, der untere Teil wird abgeschnitten. Text kürzen oder eine Karte auf eine weitere Seite legen.';
  }
});
</script>
```

### Bausteine (Muster — immer mit echtem Inhalt füllen, nie `…` stehen lassen)

**Seite mit Kopf und Fußzeile** (jede Seite genau so; Fußzeile links Veranstalter · Anlass · Datum, rechts Kontakt):
```html
<section class="blatt">
<header class="kopf"><div><p class="kick">Teilnehmer-Handout</p><h1>Thema – Cheat-Sheet</h1><p class="sub">Ein Satz, wozu das Blatt dient</p></div></header>
<!-- Karten -->
<footer class="fuss"><span>Veranstalter · Anlass · Datum</span><span>Kontakt</span></footer>
</section>
```
Auf Seite 2 lautet die Dachzeile `Teilnehmer-Handout · Seite 2`, der Titel nennt den Inhalt der Seite.

**Merksatz** (nur einmal, oben auf Seite 1):
`<div class="karte dunkel"><p><b>X heißt:</b> Erklärung in einem Satz.</p><p class="leise">Ein Satz zur Einordnung.</p></div>`

**Karte** (die Nummer setzt der Block; `<h2 class="ohne">` für eine Karte ohne Nummer):
`<div class="karte"><h2>Titel der Karte</h2><!-- Inhalt --></div>`

**Schritt-Raster** (Ablauf; `r3`, `r4` oder `r5` = Zahl der Spalten, die Ziffern setzt der Block):
```html
<div class="raster r4 schritte">
<div class="kachel"><b>Beschreiben</b><span>Ziel in Alltagssprache formulieren.</span></div>
<div class="kachel"><b>Testen</b><span>Öffnen und ausprobieren.</span></div>
</div>
```

**Kachel-Raster** (gleichrangige Punkte, ohne `schritte`): gleiche Form, `<div class="raster r5">`.

**Code-Feld** (Befehle und Aufträge wörtlich; Kommentar in `<i>`, Platzhalter in eckigen Klammern;
`<`, `>` und `&` als `&lt;`, `&gt;`, `&amp;` schreiben):
```html
<pre>mkdir projekt   <i># Ordner anlegen</i>
cd projekt      <i># hineinwechseln</i></pre>
<p class="leise">Ein Hinweis darunter, wenn nötig.</p>
```

**Zwei Spalten** — zwei Karten nebeneinander: `<div class="zwei"><div class="karte">…</div><div class="karte">…</div></div>`;
in einer Karte Anleitung links, Beispiel rechts: `<div class="karte"><h2>Titel</h2><div class="zwei"><div><ul>…</ul></div><div><b>Beispiel</b><pre>…</pre></div></div></div>`

**Liste** (Stichwort fett voran): `<ul><li><b>Anmelden:</b> kurzer Satz.</li></ul>`
**Checkliste** (Kästchen zum Abhaken): `<ul class="haken"><li><b>Fachlich richtig?</b> Wie man es prüft.</li></ul>`
**Kurztabelle** (Kürzel, Begriffe): `<table class="kurz"><tr><th><kbd>Strg</kbd> + <kbd>C</kbd></th><td>beenden</td></tr></table>`

**Ampel** (immer alle drei Stufen):
```html
<div class="raster r3">
<div class="kachel"><span class="punkt gruen"></span><b>Grün – selbst verantworten</b><span>Was darunter fällt.</span></div>
<div class="kachel"><span class="punkt gelb"></span><b>Gelb – erst klären</b><span>Mit wem.</span></div>
<div class="kachel"><span class="punkt rot"></span><b>Rot – nicht allein</b><span>Was Fachprüfung braucht.</span></div>
</div>
```

## Regeln

- Sie-Form, Alltagssprache, keine Emojis. Kartentitel höchstens sechs Wörter, Kacheltext höchstens
  zwölf Wörter, Listenpunkt höchstens zwei Zeilen.
- Jede Karte beantwortet eine Frage („Wie fange ich an?“, „Was tippe ich?“, „Woran erkenne ich
  einen Fehler?“). Karten ohne Handlung oder Prüfung streichen.
- Häufige Fehler als Paar aus Anzeichen und Abhilfe, in einer Zeile: „command not found? Dann …“.
- Alles, was sich mit einer Programmversion ändert, bekommt im Kartentitel den Stand der Quelle
  („Stand November 2026“). Ohne Stand in der Quelle entfällt der Zusatz; der Abschluss nennt die
  Lücke. Platzhalter in eckigen Klammern stehen nur in der Fußzeile, nie im Fließtext.
- Keine Personennamen von Teilnehmenden. Kein Logo einbauen — ist ein Hausdesign aktiv, setzt die
  App es von selbst in den Kopf.
- Kein Fließtext über drei Zeilen, keine Fußnoten, keine Quellenliste im Blatt.

## Abschluss an den Nutzer

Nenne Seitenzahl und Karten je Seite, alle stehen gebliebenen Platzhalter und jede Angabe, die du
nicht in der Quelle gefunden hast. Druckhinweis in einem Satz: „Datei im Browser öffnen und drucken:
A4, Ränder ‚Keine‘, Hintergrundgrafiken an, bei zwei Seiten beidseitig. Meldet die Leiste am
unteren Rand eine zu volle Seite, bitte kürzen lassen.“
