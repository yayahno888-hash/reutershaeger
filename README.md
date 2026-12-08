# Reutershäger Tagespflege – neue Website

**Live-Demo: [yayahno888-hash.github.io/reutershaeger](https://yayahno888-hash.github.io/reutershaeger/)**

Neuaufbau von [reutershaeger-tagespflege.de](https://www.reutershaeger-tagespflege.de/) (bisher Jimdo Creator).
Eine Seite zum Durchscrollen mit 3D-Schwan, Raum-Durchflug und Tagesablauf, dazu Impressum und Datenschutz.
Zielgruppe sind ältere Menschen und ihre Angehörigen, oft mit älteren Handys: große Schrift, hoher Kontrast, schneller Start auch ohne starkes Gerät.

<p>
  <img src="docs/preview-desktop.jpg" alt="Startseite am Desktop: 3D-Schwan auf dem Teich, Überschrift Tagsüber in guten Händen" width="72%">
  <img src="docs/preview-mobile.jpg" alt="Startseite am Handy" width="24%">
</p>

**Technik:** HTML, CSS und JavaScript ohne Framework und ohne Build-Schritt · three.js (eigener Wasser-Shader mit Spiegelung) · GSAP ScrollTrigger · Lenis · alle Schriften und Bibliotheken lokal.

## Was die Seite zeigt

| Bereich | Inhalt |
|---|---|
| Hero | Schwan aus dem Logo in Echtzeit-3D (three.js) auf einem Teich mit echter Spiegelung, Wellen, Seerosen und Schilf. Beim Scrollen schwenkt die Kamera um den Schwan. Ein Klick oder Tipp aufs Wasser zieht Kreise, ab und zu springt ein Fisch. |
| Willkommen | Leitsatz, Wort für Wort eingeblendet, und die drei Werte aus dem alten Text (Respekt, Akzeptanz & Toleranz, Wertschätzung). |
| Räume | Sechs Räume im Vollbild: Jedes neue Foto schiebt sich wie eine Karte von unten herein, das vorherige tritt verkleinert und abgedunkelt zurück. Nur `transform`/`opacity`, damit es auch auf schwachen Handys flüssig bleibt. |
| Ein Tag bei uns | Horizontale Zeitleiste 08:00–16:00, eine Sonne wandert mit Uhrzeit über den Bogen. |
| Leistungen | Die neun Leistungen der alten Seite in drei Gruppen, Strichzeichnung des Hauses. |
| Kosten | Rechner: Pflegegrad wählen → Budget nach § 41 SGB XI (Stand 2026), Hinweis Entlastungsbetrag 131 €. |
| So geht es los | Drei Schritte zum ersten Tag (Anrufen, Kennenlernen, Der erste Tag), Verbindungslinie zeichnet sich beim Scrollen. |
| Team, Ausflüge, FAQ, Kontakt | Fotos und Funktionen des Teams, Ausflüge, sieben Fragen von Angehörigen, große Telefonnummer. |

## Barrierefreiheit (Zielgruppe 60+ und Angehörige)

- Schrift Atkinson Hyperlegible (für Menschen mit Sehschwäche entwickelt), Grundgröße 18 px, Knopf **A+** vergrößert alles um ca. 17 %.
- Hoher Kontrast (Fließtext > 7:1), große Klickflächen, sichtbarer Tastaturfokus, „Zum Inhalt springen“.
- `prefers-reduced-motion` wird respektiert: dann keine gepinnten Szenen, Räume und Tagesablauf stehen untereinander. Ein Hinweis oben unter der Kopfzeile bietet „Einschalten“ an; im Footer lässt sich die Wahl jederzeit ändern.
- Ohne JavaScript bleibt alles lesbar.
- Knopf „Nach oben“ unten rechts, FAQ klappen weich auf (bei reduzierter Bewegung sofort).
- Druckansicht: Beim Drucken erscheinen nur Willkommen, Leistungen, Kosten, Schritte, alle FAQ-Antworten und Kontakt, schwarz auf weiß. Gedacht für Angehörige, die sich die Infos ausdrucken.

## Auch auf älteren Handys

- Der 3D-Schwan passt sich dem Gerät an: Schwache Geräte (wenig Arbeitsspeicher, wenige Prozessorkerne) starten in einem sparsamen Modus (geringere Auflösung, 30 Bilder/s). Ruckelt es trotzdem, schaltet die Seite selbst eine Stufe herunter, zuletzt auf ein ruhiges Standbild.
- Bei Datensparmodus, sehr langsamem Netz (2G) oder ohne Grafikkarte (Software-Rendering, z. B. alte PCs ohne Treiber oder virtuelle Maschinen) wird kein 3D geladen, stattdessen erscheint der Schwan aus dem Logo.
- Der Inhalt erscheint, ohne auf das 3D-Modell zu warten (gemessen mit Kompression, 390 px Breite: 4G ca. 1,5 s, langsames 4G mit schwacher CPU ca. 2,7 s, 3G ca. 4,4 s). Der Schwan blendet weich ein, sobald er fertig ist.
- Auf Handys im Querformat stehen Hero und Tagesablauf so, dass nichts unter dem Bildrand verschwindet.
- Der Start blockiert das Handy nicht: Shader werden im Hintergrund kompiliert (`compileAsync`), die Scroll-Szenen unterhalb des ersten Bildschirms werden nacheinander mit Pausen eingerichtet. Bei vierfach gedrosselter CPU sank die Blockierzeit dadurch von ca. 4,9 s auf unter 1 s.
- PageSpeed Insights (Lighthouse 13, 08.12.2026, Live-Demo): Handy 98 / 100 / 100 / 100, Desktop 99 / 100 / 100 / 100 (Leistung / Barrierefreiheit / Best Practices / SEO). Hinweis: Die Testserver von PageSpeed haben keine Grafikkarte und bekommen deshalb den Logo-Schwan; auf Geräten mit Grafikkarte läuft das 3D.
- Zum Testen lässt sich die Stufe erzwingen: `?gfx=0` (voll), `?gfx=1` (sparsam), `?gfx=2` (Standbild).

## Datenschutz-Technik

- Keine Cookies, kein Tracking, keine Einbettungen von Drittanbietern.
- Schriften (`fonts/`) und Bibliotheken (`js/vendor/`) liegen lokal, es gibt keine Anfragen an Google Fonts oder CDNs.
- Google Maps, Instagram und Facebook sind nur verlinkt.
- `localStorage` speichert nur die Einstellungen „Schrift groß“ und „Animationen an/aus“.

## Technik

| | |
|---|---|
| Aufbau | HTML, CSS, JavaScript ohne Build-Schritt |
| 3D | three.js r160, Schwan vollständig im Code modelliert (`js/swan.js`), eigene Wasser-Spiegelung |
| Scroll | GSAP 3.12 + ScrollTrigger, Lenis |
| Bilder | `tools/images.py` (Pillow): Originale aus `_raw/` → WebP in zwei Größen, Teamfotos ohne eingebrannte Namen zugeschnitten |
| Schriften | Fraunces (Überschriften), Atkinson Hyperlegible (Text), lokal als WOFF2 |

```
index.html          Startseite
impressum.html      Impressum
datenschutz.html    Datenschutzerklärung
404.html            Fehlerseite
.htaccess           Apache-Hoster: 404-Seite, Kompression, Caching, Sicherheits-Header
css/style.css       Gestaltung (12 Abschnitte)
js/main.js          Scroll-Szenen, Menü, Rechner, Einstellungen
js/swan.js          3D-Schwan und Teich
tools/images.py     Bildpipeline
```

Lokal starten:

```powershell
py -m http.server 5517
```

Dann http://localhost:5517 öffnen. (Der einfache Python-Server zeigt keine eigene 404-Seite; bei Apache-Hostern erledigt das die `.htaccess`, sonst `404.html` im Kundenmenü als Fehlerseite eintragen. HTTPS-/www-Weiterleitung ist in der `.htaccess` vorbereitet, aber auskommentiert.)

## Vor der Veröffentlichung mit Frau Reske klären

1. **Hosting**: Anbieter wählen (Jimdo kann diese Seite nicht hosten). Den Namen des Anbieters und die Speicherdauer der Server-Logfiles in `datenschutz.html` (Abschnitt 3) eintragen; Vertrag zur Auftragsverarbeitung abschließen.
2. **Steuernummer / USt-IdNr.**: Die alte Seite nennt „Umsatzsteuer ID-Nr.: 079/261/02898“. Das Format ist eine Steuernummer, und die gehört nicht ins Impressum. Sie wurde deshalb weggelassen. Falls es eine echte USt-IdNr. (DE…) gibt, im Impressum ergänzen.
3. **Fotos**: Einwilligung aller abgebildeten Mitarbeitenden und Gäste zur Veröffentlichung bestätigen lassen (Gäste-Fotos: Park, Strand).
4. **Dana (Betreuungskraft)**: Auf der alten Seite gibt es nur ein Platzhalterbild, deshalb zeigt die Karte jetzt den Schwan. Gern ein Foto nachliefern.
5. **Inhalte bestätigen**, die neu formuliert wurden und nicht auf der alten Seite standen:
   - Tagesablauf (Uhrzeiten sind ein Beispiel und als solches gekennzeichnet),
   - FAQ: Kennenlern-Termin, einzelne Wochentage möglich, Frühstück und Kaffee am Nachmittag,
   - Raumnamen (Wohnstube, Wohlfühlecke) und kurze Raumtexte,
     besonders die Details, die nur aus den Fotos abgeleitet sind: Eingang „ebenerdig“, Betten im Ruheraum, Aquarium in der Wohlfühlecke, Mithelfen in der Küche,
   - „Hilfe beim Ein- und Aussteigen“ beim Fahrdienst.
6. **Domain**: `canonical` und `sitemap.xml` zeigen schon auf `https://www.reutershaeger-tagespflege.de/`. `og:image` und `og:url` zeigen für die Vorschau beim Teilen noch auf die Demo bei GitHub Pages. Beim Umzug auf die Domain umstellen.
7. **FAQ ändern**: Die Fragen stehen zusätzlich als strukturierte Daten (`FAQPage`, JSON-LD) im `<head>` von `index.html`. Bei Änderungen beide Stellen anpassen.
8. **Öffnungsstatus**: Im Kontakt steht live „Jetzt geöffnet“ / „Geschlossen“ (Mo–Fr 8–16 Uhr, Ortszeit Rostock, gesetzliche Feiertage M-V inkl. Frauentag). Betriebsferien oder Brückentage kennt die Seite nicht. Wenn es solche gibt, Funktion `updateOpen` in `js/main.js` ergänzen oder den Status ausblenden.
9. **Pflegekassen-Beträge**: Stand 2026 (gültig seit 01.01.2025, nächste Anpassung voraussichtlich 2028). Bei Gesetzesänderungen `BUDGET` in `js/main.js` und den Text im Abschnitt Kosten anpassen.
10. **Beim Hochladen weglassen**: In `img/` liegen große Zwischenstufen der Bildpipeline, die die Seite nicht benutzt (`bad.webp`, `bad-960.webp`, `bus.webp`, `lounge-2.webp`, `lounge-2-960.webp`, `park.webp`, `ruhesessel.webp`, `spaziergang.webp`, `spaziergang-2.webp`, `strand.webp`, zusammen ca. 3,4 MB). Ebenso `_raw/` und `tools/` nicht auf den Server laden.
11. **Rechtstexte prüfen lassen**: Impressum und Datenschutzerklärung sind sorgfältig erstellte Entwürfe, aber keine Rechtsberatung. Vor dem Livegang einmal fachlich prüfen lassen (z. B. Berufsverband, Kammer oder Anwalt). Dabei auch klären, ob im Impressum eine zuständige Aufsichtsbehörde (z. B. Heimaufsicht) oder Angaben zum Versorgungsvertrag mit den Pflegekassen stehen sollen.
