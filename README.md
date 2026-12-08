# OnTime – Café-MVP

<p align="center">
  <img src="docs/img/ontime-hero.jpg" width="720" alt="OnTime in der Brille: Die Mitte bleibt frei für das Gegenüber, rechts daneben die Mitdenken-Karte aus hellem Milchglas, darüber der Status-Chip, links oben der Kalender-Knopf">
</p>

XR-Prototyp für Usertests auf der **Meta Quest 3** (Passthrough-AR), gebaut mit
dem [Immersive Web SDK](https://iwsdk.dev). **OnTime** ist ein Agent auf einer
Smart Glass, der aus „Lass uns mal …“ einen echten Termin macht. Er hört im
Gespräch mit, denkt mit (passt der Termin in meinen Tag?), spricht sich mit dem
Agenten des Gegenübers ab und erinnert rechtzeitig ans Losgehen.

Umgesetzt ist das Café-Szenario aus dem Storyboard: Die Testperson („Mia“)
spricht mit der Testleitung („Tom“), die den Ablauf per Laptop steuert
(Wizard of Oz). Die Oberfläche sieht aus wie bei der **Apple Vision Pro**
(helles Milchglas, siehe [Vision-Pro-Look](#vision-pro-look)) und lässt die
**Mitte des Sichtfelds frei** für das Gegenüber. Wo und wie groß die Fenster
erscheinen, ist mit Fitts' Law und Sehwinkeln gerechnet, siehe
[Anordnung im Sichtfeld](#anordnung-im-sichtfeld).

> OnTime hieß früher **Termini**. Ein paar interne Namen heißen noch so (siehe
> [Entwicklung](#entwicklung)).

- Design: [docs/superpowers/specs/2026-10-30-termini-cafe-mvp-design.md](docs/superpowers/specs/2026-10-30-termini-cafe-mvp-design.md)
- Umsetzungsplan: [docs/superpowers/plans/2026-10-30-termini-cafe-mvp.md](docs/superpowers/plans/2026-10-30-termini-cafe-mvp.md)

**Inhalt:**
[Ablauf in der Brille](#ablauf-in-der-brille) ·
[Anordnung im Sichtfeld](#anordnung-im-sichtfeld) ·
[Vision-Pro-Look](#vision-pro-look) ·
[Online-Version](#online-version-github-pages) ·
[Testen und Steuern](#testen-und-steuern) ·
[Logs](#logs) ·
[Entwicklung](#entwicklung)

## Ablauf in der Brille

Die Karten erscheinen rechts neben Tom, 1 m entfernt, etwas unter Augenhöhe.
Die Mitte bleibt frei, so sieht die Testperson Tom im Gespräch ungestört. Zum
Antworten dreht sie den Kopf zur Karte (die Fotos unten zeigen diesen Blick).
Über den Karten zeigt ein Status-Chip, dass OnTime zuhört und Tom zugestimmt hat.

<table>
  <tr>
    <td width="50%"><img src="docs/img/ontime-detect.jpg" alt="Erkennen-Karte"></td>
    <td width="50%"><img src="docs/img/ontime-think.jpg" alt="Mitdenken-Karte"></td>
  </tr>
  <tr>
    <td><b>1. Erkennen.</b> OnTime erkennt im Gespräch „Essen mit Tom, morgen 17:00“ und prüft den Kalender: frei.</td>
    <td><b>2. Mitdenken.</b> Warm getöntes Glas mit Bernstein-Rand heißt „Hinweis“: Morgen sind schon 9 h Termine am Stück, lieber Samstag 13:00? Darunter steht der vorgeschlagene Tag senkrecht von 8 bis 22 Uhr: eigene Termine bernsteinfarben, der Vorschlag blau. Antwort per Nicken/Kopfschütteln oder Ja/Nein. Das Plus rechts neben dem Vorschlag öffnet die Familienkachel (siehe unten).</td>
  </tr>
  <tr>
    <td><img src="docs/img/ontime-listen.jpg" alt="Zuhören nach Nein"></td>
    <td><img src="docs/img/ontime-negotiate.jpg" alt="Agents stimmen ab"></td>
  </tr>
  <tr>
    <td><b>Nach „Nein“.</b> OnTime hört weiter zu, das Mikrofon pulsiert. Die Testleitung wählt den Gegenvorschlag, den Tom laut macht.</td>
    <td><b>3. Absprechen.</b> Mias Agent (M) und Toms Agent (T) stimmen sich ab. In der Mitte wechseln die Kandidaten, bis ein Ort feststeht.</td>
  </tr>
  <tr>
    <td><img src="docs/img/ontime-confirm.jpg" alt="Ergebnis bestätigen"></td>
    <td><img src="docs/img/ontime-summary.jpg" alt="Endübersicht mit Karte"></td>
  </tr>
  <tr>
    <td><b>3. Bestätigen.</b> Was geteilt wird (Zeit, Essen, Budget) und was privat bleibt (Termininhalte, Orte). Antwort per Nicken oder Ja/Nein.</td>
    <td><b>4. Endübersicht.</b> In beiden Kalendern eingetragen, mit Foto vom Ort und Fußweg von der Uni zum Thai Lotus.</td>
  </tr>
  <tr>
    <td><img src="docs/img/ontime-reminder.jpg" alt="Erinnerung am Termintag"></td>
    <td><img src="docs/img/ontime-layout-photo.jpg" alt="Gesamtbild: Zeit-Banner über Tom, Status-Chip und Erinnerung rechts daneben, Mitte frei"></td>
  </tr>
  <tr>
    <td><b>5. Erinnerung.</b> Nach dem Zeitsprung („Donnerstag, 16:30“) zeigt OnTime, wann man losgehen muss.</td>
    <td><b>Gesamtbild.</b> Blick auf Tom am Tisch: Das Zeit-Banner erscheint kurz über seinem Kopf, Status-Chip und Karte stehen rechts daneben, die Mitte bleibt frei.</td>
  </tr>
</table>

### Auf Abruf: Familie und Woche

Zwei Ansichten erscheinen nur, wenn die Testperson sie öffnet. Beide bedient sie
per Klick mit dem Strahl (Quest) oder der Maus (Emulator), Nicken und
Kopfschütteln bleiben für die Fragen auf der Karte.

<table>
  <tr>
    <td width="50%"><img src="docs/img/ontime-family.jpg" alt="Mitdenken-Karte mit geöffneter Familienkachel: Samstag von Jonas und Lia, beide frei"></td>
    <td width="50%"><img src="docs/img/ontime-family-clash.jpg" alt="Familienkachel beim Vorschlag Donnerstag 17:00 mit Überschneidung"></td>
  </tr>
  <tr>
    <td><b>Plus neben dem Vorschlag.</b> Das runde Plus rechts neben dem blauen Vorschlag öffnet die Familienkachel direkt daneben: derselbe Tag für Partner Jonas und Tochter Lia, der Vorschlag als blaues Band quer darüber. Unten steht grün, dass beide frei sind. Das Plus wird zum Minus und schließt die Kachel wieder. Wechselt die Karte, geht sie von selbst zu.</td>
    <td><b>Überschneidung.</b> Beim Gegenvorschlag Donnerstag 17:00 arbeitet Jonas noch und Lia hat Schwimmen. Die Zeile wird orange: „Überschneidung bei Jonas und Lia“.</td>
  </tr>
  <tr>
    <td><img src="docs/img/ontime-week.jpg" alt="Wochenübersicht links neben Tom, Samstag mit umrandetem Vorschlag"></td>
    <td><img src="docs/img/ontime-week-overview.jpg" alt="Gesamtbild: links die Wochenübersicht, in der Mitte Tom, rechts die Mitdenken-Karte"></td>
  </tr>
  <tr>
    <td><b>Kalender-Knopf.</b> Oben links, gegenüber vom Status-Chip, sitzt der Knopf „Kalender“. Er öffnet direkt darunter „Deine Woche“: heute und die nächsten vier Tage, eigene Termine bernsteinfarben, OnTimes Termin blau. Umrandet heißt vorgeschlagen, gefüllt heißt eingetragen. Schließen mit dem X oder dem Knopf.</td>
    <td><b>Links neben Tom.</b> Die Woche ist das Spiegelbild der Karten. Sie liegt links neben der freien Mitte und verdeckt weder Tom noch die offene Frage. Nicken beim Lesen der Woche beantwortet nichts, weil Gesten nur beim Blick auf die Karte zählen.</td>
  </tr>
</table>

Die Fotos stammen aus dem Quest-Emulator am Laptop. Dort sitzt man in einem
virtuellen Raum an einem kleinen Tisch, Tom sitzt als Figur gegenüber (siehe
[Gesprächsraum im Emulator](#gesprächsraum-im-emulator)). Auf der Quest scheint
stattdessen die echte Umgebung durch das Glas.

## Anordnung im Sichtfeld

<p align="center">
  <img src="docs/img/ontime-layout.svg" width="760" alt="Skizze des Sichtfelds: Mitte ±14° frei für Tom, Karte 28° breit rechts daneben, Status-Chip und Zeit-Banner oben, links die Woche und rechts außen die Familienkachel auf Abruf">
</p>

Die Mitte des Sichtfelds gehört dem Gegenüber, OnTime legt alles daneben und
darüber. Größen und Abstände sind in **Sehwinkeln** gerechnet, nicht in Pixeln:
In der Brille zählt nur, wie groß etwas im Blickfeld erscheint. Die Zahlen stehen
an einer Stelle, [`src/overlays/view-layout.ts`](src/overlays/view-layout.ts).

| Was | Wert | Warum |
|---|---|---|
| Freie Mitte | ±14° | Kopf und Schultern von Tom (~45 cm) sind bei Café-Abstand (~1 m) etwa ±13° breit. |
| Abstand der Karten | 1,0 m | Vor Tom statt hinter ihm: Passthrough verdeckt nichts, eine Karte „hinter“ Tom würde trotzdem über ihn gezeichnet. Meta rät für Strahl-Bedienung zu mindestens 1 m und von 0,5 bis 0,8 m ab. |
| Kartenbreite W | 28°, also 0,5 m bei 1 m | So breit wie möglich (Fitts, siehe unten), begrenzt durch die bequeme Kopfdrehung. |
| Kartenmitte A | 28° rechts von Tom | Die innere Kante liegt genau am Rand der freien Mitte: A = 14° + W/2. |
| Höhe der Karten | Mitte 8° unter dem Horizont | Im Sitzen ruht der Blick leicht unterhalb. Den Kopf senken ist bequemer als heben (bequem: 12° runter, 20° hoch). |
| Status-Chip, Zeit-Banner | 18° über dem Horizont | Chip über den Karten, Banner über Toms Kopf (der reicht etwa ±7°). |
| Schrift | kleinste 14 px, Versalhöhe ≈ 0,7° | Microsoft nennt 0,65° bis 0,8° als gut lesbar. Vorher lag die kleinste Schrift bei 0,47°. |
| Familienkachel | 21° breit, Mitte 54° rechts | Direkt neben der Karte (1,5° Abstand), dort wo das Plus hinzeigt. Das liegt über der bequemen Kopfdrehung von 30°, aber unter dem Maximum von 55° und erscheint nur auf Abruf. |
| Wochenübersicht | 33° breit, Mitte 30° links | Spiegelbild der Karte: Die innere Kante liegt am linken Rand der freien Mitte. Der Kalender-Knopf sitzt darüber auf +18°, gegenüber vom Status-Chip. |

**Fitts' Law** sagt, wie schwer ein Ziel zu treffen ist:
ID = log₂(A / W + 1) Bit, mit A als Abstand zum Ziel und W als Zielbreite. Beim
Drehen des Kopfes zählen beide als Winkel. Weil die Karte nicht in die freie
Mitte darf, gilt A = 14° + W/2 und damit ID = log₂(14° / W + 1,5): Je breiter die
Karte, desto leichter das Ziel. Mit W = 28° ist ID = 1 Bit, die Kartenmitte liegt
bei 28° und damit noch in der bequemen Kopfdrehung von 30°. Vorher (Karte 15°
unter der Blickachse, 21° breit) war ID ≈ 0,8 Bit, aber die Karte lag mitten
vor Toms Oberkörper.

**Gesten zählen nur beim Blick auf die Karte:** Der Kopf zeigt höchstens W/2 =
14° neben die Kartenmitte, also auf das Ziel im Sinne von Fitts. Schaut die
Person Tom an, sind es 28°, zustimmendes Nicken im Gespräch löst also nichts
aus. Vorher lagen zwischen beiden Fällen nur 3° (15° gegen 12°).

**Mitgehen:** Alle Panels hängen an einer gemeinsamen Richtung, der zu Tom. Der
Blick zur Karte, zur Familienkachel oder zur Woche schiebt nichts weg. Erst wenn
der Kopf 15° über das äußerste sichtbare Panel hinaus dreht, wandern alle Panels
weich mit. Links zählt dabei der Kalender-Knopf mit, der während der Session
immer sichtbar ist.

[`tests/view-layout.test.ts`](tests/view-layout.test.ts) prüft die Rechnung und
dass keine Schrift in den Panels unter 0,65° fällt.

Quellen:
[Fitts' Law](https://en.wikipedia.org/wiki/Fitts%27s_law) (Shannon-Form nach MacKenzie),
[Microsoft Mixed Reality: Typografie](https://learn.microsoft.com/en-us/windows/mixed-reality/design/typography),
[Meta Horizon: Hand-Interaktion](https://developers.meta.com/vr/design/hands-3d-best-practices/),
bequeme Kopfdrehung nach Alex Chu (Samsung, 2014), zusammengefasst bei
[Dummies](https://www.dummies.com/article/virtual-reality-design-principles-starting-up-user-attention-and-comfort-zones-256440).

## Vision-Pro-Look

Die Fenster sehen aus wie bei der Apple Vision Pro: helles Milchglas mit dunkler
Schrift, hellem Rand, großen Rundungen und dem typischen Fenstergriff darunter.
Farbe taucht nur als Akzent auf.

**Grenze von WebXR:** Den echten Weichzeichner hinter dem Glas (wie bei Apple)
gibt es nicht. Die Quest blendet das Kamerabild erst nach der App ein, die App
kommt an die Pixel hinter der Karte nicht heran. Das Glas ist deshalb zu etwa
78 % deckend: Der Raum scheint durch, lenkt aber nicht vom Text ab.

### Bausteine

| Baustein | Umsetzung |
|---|---|
| Glasfläche | helles Milchglas, 78 % deckend: `background-color: #eef0f3c7` |
| Glasrand | 1,5 dick, weiß mit 85 % (`border-color: #ffffffd9`), `border-bend: 0.6` wölbt die Kante |
| Lichtreflex | `<img class="sheen">` füllt als erstes Kind die ganze Karte (`position-type: absolute`, `width/height: 100%`), Text und Buttons liegen darüber |
| Ecken | Radius 40 bei Karten wie bei visionOS-Fenstern; Chip, Banner und Pillen ganz rund |
| Fenstergriff | kleiner weißer Balken unter jeder Karte (`.bar`), nur Optik |
| Schrift | Titel `#1c1c1e`, Text `#3a3a3c`, Nebentext `#636366` (Apple-Grautöne) |
| Buttons | Horizon-Kit im hellen Farbschema (`"preferredColorScheme": "light"` in `iwsdk.config.json`): `variant="primary"` ist die dunkle Pille für Ja/OK, `variant="secondary"` die helle für Nein |
| Akzentfarben | **Bernstein** = OnTime gibt einen Hinweis (Mitdenken-Karte: warm getönt, Bernstein-Rand). **Blau** (`#007aff`, Apple-Systemblau) = Agent, Absprache, Route. **Grün** = frei, erledigt. |
| App-Icon | runde Glasscheibe mit Uhr und Kalender, im Status-Chip links und groß im Start-Panel; auch als Favicon der Browserseiten |
| Bilder | Glaskugeln für die Agents M und T, Foto vom Restaurant, helle Stadtkarte mit Route |
| Browserseite vor AR | sanfter grauer Verlauf hinter dem Start-Panel (`index.html`), damit das helle Glas nicht auf Weiß verschwindet |

Alle Panels liegen in [`public/ui/*.uikitml`](public/ui), die Texturen in
[`public/ui/img/`](public/ui/img).

**Deckkraft anpassen:** Die letzten zwei Stellen der Farbe sind die Deckkraft
(`c7` = 78 %, `d1` = 82 %, `e6` = 90 %, `ff` = deckend). Mehr Deckkraft liest
sich besser, weniger wirkt gläserner.

### Texturen

| Datei | Wofür |
|---|---|
| `glass-sheen-card.webp` | Lichtreflex auf allen Karten |
| `glass-sheen-wide.webp` | Lichtreflex auf Status-Chip und Zeit-Banner |
| `ontime-icon.webp` | App-Icon im Status-Chip und im Start-Panel |
| `orb-m.webp`, `orb-t.webp` | Glaskugeln der Agents beim Absprechen |
| `map-route.webp` | helle Karte in der Endübersicht, Route Uni → Thai Lotus eingezeichnet und auf den Ausschnitt um die Route zugeschnitten |
| `place-thai-lotus.webp` | Foto vom Restaurant in der Endübersicht |

Dazu kommt `public/favicon.png` (64 px, aus dem App-Icon) für `index.html` und
`moderator.html`.

Die Rohbilder sind mit einer Bild-KI erzeugt und liegen in
[`design/glass-src/`](design/glass-src) (Prompts siehe dortige README). Daraus
baut ein Skript die Texturen: Helligkeit wird zu Transparenz, Kugeln und App-Icon
werden freigestellt, die Route wird entlang echter Straßen der Karte gezeichnet.

```sh
pip install pillow numpy
python tools/glass-textures.py
```

Oben im Skript lassen sich die Stärke des Lichtreflexes (`SHEEN_CARD`,
`SHEEN_WIDE`) und der Verlauf der Route (`ROUTE`) ändern.

### Stolperfallen in UIKitML

- `background-opacity` und `border-opacity` lehnt die Prüfung beim Build ab.
  Transparenz deshalb immer in die Farbe schreiben: `#rrggbbaa`.
- `object-fit="cover"` geht nur als Attribut am `<img>`, nicht in einer Klasse.
- `opacity` auf einem `<img>` dunkelt ab, statt den Reflex schwächer zu machen.
  Die Stärke steckt deshalb in der Textur.
- Verlustbehaftetes WebP setzt die Farbe unter durchsichtigen Pixeln auf
  Schwarz, das gibt dunkle Säume. Das Skript speichert deshalb mit `exact`.
- Bildpfade ohne `/` am Anfang schreiben (`src="ui/img/…"`), sonst findet die
  Online-Version unter `/hci_wise26_27/` die Bilder nicht.

## Online-Version (GitHub Pages)

Jeder Push auf `main` baut die App und stellt sie online, ganz ohne Brille und
ohne `npm run dev`:

- **Moderator-Seite:** <https://meimarkter.github.io/hci_wise26_27/moderator.html>
- **App:** <https://meimarkter.github.io/hci_wise26_27/> (über den Link im gelben Hinweis der Moderator-Seite öffnen)

So probierst du den Ablauf aus:

1. Moderator-Seite öffnen und im gelben Hinweis auf **„App in neuem Tab öffnen“** klicken.
2. Im App-Tab **„AR starten“** klicken. Am Laptop läuft dort der Quest-Emulator
   (IWER, die Browser-Nachbildung einer Quest) mit virtuellem Raum. Bedienung mit
   der Maus siehe [Emulator mit der Maus bedienen](#emulator-mit-der-maus-bedienen).
3. Zurück im Moderator-Tab steuern wie unten in Abschnitt 4 beschrieben.

Unterschiede zum Labortest mit `npm run dev`:

- Moderator und App müssen im **selben Browser** offen sein (sie sprechen über
  `BroadcastChannel` statt über den Dev-Server). Quest und Laptop lassen sich
  online also nicht koppeln; dafür weiter `npm run dev` nutzen.
- Das Log liegt nur im Moderator-Tab. **„CSV erzeugen“** lädt CSV und JSONL
  herunter; nach einem Neuladen des Tabs ist es weg.
- Auf der Quest selbst läuft die Online-Version mit echtem Passthrough, aber ohne
  Steuerung durch die Testleitung.

Den Stand eines Pull Requests prüft der Workflow (Typecheck, Tests, Build),
online geht erst, was auf `main` landet. Lokal lässt sich die Online-Version mit
`npm run build` und `npm run preview` nachstellen. Nach einem neuen Stand im
Browser einmal mit `Strg + F5` (Mac: `Cmd + Shift + R`) neu laden.

**Einmalig einrichten** (nur Repo-Admin): Settings → Pages → Build and deployment
→ Source: **GitHub Actions**. Workflow: [.github/workflows/pages.yml](.github/workflows/pages.yml).

## Testen und Steuern

Für einen Test laufen drei Teile auf dem Laptop bzw. der Brille zusammen:

| Teil | Wo | Adresse |
|---|---|---|
| Dev-Server (Relay, Logs) | Laptop, Terminal | `npm run dev` |
| **Moderator-Seite** (Steuerung durch die Testleitung) | Laptop, normaler Browser | **`https://localhost:8081/moderator.html`** |
| App (Brillenansicht) | Quest 3 **oder** Emulator-Fenster auf dem Laptop | Quest: `https://<Laptop-IP>:8081/`; Emulator öffnet sich selbst |

Die Moderator-Seite steuert die Quest **nur, solange `npm run dev` läuft**: Sie
spricht über den WebSocket des Dev-Servers mit der Brille. Mit `npm run build`,
`npm run preview` oder online steuert sie nur eine App im selben Browser (siehe
„Online-Version“).

### 1. Dev-Server starten

Einmalig `npm install`, dann im Projektordner:

```sh
npm run dev
```

Das Terminal offen lassen. Es öffnet sich automatisch ein Chromium-Fenster mit
der App im Quest-Emulator.

### 2. Moderator-Seite auf localhost öffnen

1. In Chrome, Safari oder Firefox auf dem **Laptop, auf dem `npm run dev` läuft**, öffnen:

   ```
   https://localhost:8081/moderator.html
   ```

   Wichtig: `https://`, nicht `http://`. Der Dev-Server läuft nur mit HTTPS.

2. Beim ersten Aufruf warnt der Browser vor dem Zertifikat. Das ist erwartet, weil
   der Dev-Server ein selbst erzeugtes Zertifikat nutzt. Einmal bestätigen:
   - **Chrome / Edge:** „Erweitert“, dann „Weiter zu localhost (unsicher)“
   - **Safari:** „Details einblenden“, dann „diese Website besuchen“, dann mit dem Mac-Passwort bestätigen
   - **Firefox:** „Erweitert…“, dann „Risiko akzeptieren und fortfahren“

3. Prüfen, dass die Verbindung steht: Oben rechts steht **„Brille verbunden“** in Grün.
   Die Brille meldet sich alle 2 Sekunden. Steht dort „Brille getrennt“, ist
   noch keine App-Seite offen (Emulator-Fenster oder Quest) oder der Server läuft nicht.

**Port belegt?** Ist 8081 schon belegt, nimmt Vite automatisch einen anderen
Port. Die tatsächliche Adresse zeigt:

```sh
npm run dev:status
```

Unter `runtimeUrls.local` steht sie, z. B. `https://localhost:8082/`. Dahinter
`moderator.html` anhängen.

### 3a. Nur am Laptop testen (Emulator)

Gut zum Ausprobieren oder Vorbereiten:

1. Im Emulator-Fenster auf **„AR starten“** bzw. „Enter XR“ klicken.
2. Auf der Moderator-Seite die Testpersonen-ID eintragen, DE/EN wählen und **Session starten** klicken.
3. Den Ablauf steuern (siehe Abschnitt 4). Ja/Nein klickst du direkt mit der Maus (siehe unten).

#### Emulator mit der Maus bedienen

Gilt nur am Laptop (Dev-Server und Online-Version), solange AR läuft. Auf der Quest ändert sich nichts.

| Aktion | So geht's |
| --- | --- |
| Ja/Nein, Plus, Kalender drücken | Mit der Maus auf den Button klicken. Der rechte Controller zeigt immer genau auf den Mauszeiger. Liegt die Karte am Rand, vorher mit Shift + Maus hindrehen. |
| Kopf drehen | **Shift** gedrückt halten und die Maus bewegen (ohne Klick). |
| Nicken / Kopfschütteln | Mit Shift + Maus zuerst nach rechts auf die Karte schauen, etwa 200 Pixel (sie liegt 28° rechts, gezählt wird bis 14° neben ihrer Mitte). Dann mit Shift zügig ein kurzes Stück (etwa 80 Pixel) runter und wieder hoch (Nicken) oder rechts-links-rechts (Schütteln). |
| Controller-Gizmos der DevUI verschieben | **Alt** + Klicken/Ziehen, wie bisher ohne Alt. |

#### Gesprächsraum im Emulator

Im Emulator gibt es kein Kamerabild. Damit das Gespräch trotzdem echt wirkt,
lädt die App einen eigenen virtuellen Raum: Man sitzt an einem kleinen Tisch
(Augenhöhe 1,2 m), und gegenüber sitzt Tom als Figur, etwa 1,2 m entfernt, genau
in der freien Mitte des Sichtfelds. Er atmet, bewegt leicht den Kopf und
blinzelt. Dahinter stehen ein Bücherregal, links Fenster und Schreibtisch, rechts
hinter den Karten ein Sofa. Der Raum ist nur nach „AR starten“ zu sehen und
betrifft die Quest nicht; dort sitzt der echte Tom.

- **So funktioniert es:** `iwsdk.config.json` lädt zuerst den Standardraum
  `home_office` (`dev.emulator.environment`). Gleich danach ersetzt
  [`src/dev/emulator-room.ts`](src/dev/emulator-room.ts) ihn durch den
  Gesprächsraum und setzt den Kopf auf Sitzhöhe, auch bei jedem neuen AR-Start.
  Klappt das nicht, bleibt der Standardraum (Warnung in der Konsole).
- **Raum ändern:** Möbel und Figur stehen in
  [`tools/emulator-room/ontime-table.room.ts`](tools/emulator-room/ontime-table.room.ts).
  Danach `node tools/emulator-room.mjs` ausführen. Das Skript setzt den Raum mit
  den Bausteinen des Emulators (IWER-Raumkit) zu
  `public/emulator/ontime-table.glts` zusammen. Nach einem IWSDK-Update das
  Skript ebenfalls einmal laufen lassen.
- **Anderen Raum ansehen:** In der Leiste oben im Emulator-Fenster auf
  **„Select emulated environment“** klicken und einen Standardraum wählen oder
  **„None“**. Beim Neuladen kommt der Gesprächsraum zurück. Ganz abschalten:
  den Aufruf `installEmulatorRoom()` in `src/index.ts` entfernen.

### 3b. Mit der Quest 3 testen

1. Quest und Laptop im **selben WLAN**.
2. Die Netzwerkadresse des Laptops mit `npm run dev:status` anzeigen, unter `runtimeUrls.network`, z. B. `https://192.168.0.69:8081/`.
3. Die Adresse im **Quest-Browser** öffnen, die Zertifikatswarnung bestätigen und im Panel **„AR starten“** antippen. WebXR verlangt diesen einen Tipp in der Brille. Danach steuert die Testleitung alles vom Laptop.
4. **AR nur auf der Quest starten, nicht zusätzlich im Emulator-Fenster.** Gesteuert wird immer genau die eine App-Seite, die in AR ist. Sind beide oder keine in AR, sperrt die Moderator-Seite ihre Knöpfe und zeigt „App-Seiten offen: AR in genau einer starten“.

### 4. Ablauf auf der Moderator-Seite

1. **Session starten:** mit Testpersonen-ID und Sprache (DE/EN; die Sprache lässt sich jederzeit umschalten).
2. **„Tom schlägt vor“:** Die Testleitung sagt „Morgen 17 Uhr essen?“ laut und drückt den Knopf. In der Brille erscheint die Erkennen-Karte, nach ca. 2,5 s die Mitdenken-Karte.
3. Die Testperson antwortet mit **Nicken (ja)** oder **Kopfschütteln (nein)**, oder mit den sichtbaren Ja/Nein-Buttons (Controller-Strahl oder Hand-Pinch).
4. Nach einem **Nein:** einen Gegenvorschlag wählen, entweder eine Vorlage oder Freitext mit Tag und Uhrzeit. Danach fragt der Agent erneut.
5. Ist die Endübersicht bestätigt: **„Zeitsprung zum Termintag“**, dann folgt die Erinnerung.
6. **„Notfall: weiter“** schaltet einen Schritt im Ja-Pfad weiter, z. B. wenn eine Geste nicht erkannt wird.
7. **„Reset / neue Testperson“** beendet die Session. Dabei wird die CSV geschrieben und die Zusammenfassung angezeigt.

Auf der Moderator-Seite sind immer nur die Knöpfe aktiv, die zur aktuellen
Phase passen. Die Live-Anzeige zeigt Phase, aktuellen Vorschlag, die zuletzt
erkannte Geste (mit Ausschlag in Grad) und die Laufzeit.

**Gesten:** Sie zählen nur, wenn eine Frage offen ist und die Person auf die
Karte rechts neben Tom schaut. Zustimmendes Nicken im Gespräch mit Tom löst
nichts aus (siehe [Anordnung im Sichtfeld](#anordnung-im-sichtfeld)). Werden
Gesten zu selten oder zu leicht erkannt, auf der Moderator-Seite die
**Gesten-Empfindlichkeit** auf „hoch“ bzw. „niedrig“ stellen.

### 5. Server beenden

Nach dem Test den Dev-Server wieder stoppen:

1. **Session sauber abschließen:** Auf der Moderator-Seite **„Reset / neue Testperson“**
   klicken, falls noch eine Session läuft. So wird die CSV geschrieben.
   Die `.jsonl`-Datei ist ohnehin schon vollständig.
2. **Im Terminal, in dem `npm run dev` läuft,** `Ctrl + C` drücken.
3. **Prüfen, ob er wirklich aus ist:**

   ```sh
   npm run dev:status
   ```

   Dort muss `"running": false` stehen.
4. **Läuft er noch** (z. B. weil das Terminal geschlossen wurde oder `Ctrl + C`
   nicht gegriffen hat), über den Projektbefehl beenden. Er stoppt den
   Dev-Server samt verwaltetem Emulator-Fenster:

   ```sh
   npm run dev:down
   ```

5. **Letzter Ausweg,** falls Port 8081 danach noch belegt ist: den Prozess finden und beenden.

   macOS / Linux (die `<PID>` steht in der zweiten Spalte):

   ```sh
   lsof -i :8081
   kill <PID>
   ```

   Windows (PowerShell; die `<PID>` steht in der letzten Spalte):

   ```powershell
   netstat -ano | findstr :8081
   taskkill /PID <PID> /F
   ```

Nach dem Beenden verlieren Moderator-Seite und Brille ihre Verbindung. Das ist
erwartet. Beim nächsten Test einfach wieder mit Schritt 1 (`npm run dev`) beginnen.

### Wenn etwas hakt

| Problem | Lösung |
|---|---|
| Moderator-Seite lädt nicht | Läuft `npm run dev`? Adresse mit `https://` und richtigem Port (`npm run dev:status`). |
| Gelber Hinweis „Online-Version ohne Dev-Server“ auf der Moderator-Seite, obwohl mit der Quest getestet werden soll | Seite wurde nicht über `npm run dev` geöffnet (z. B. online, über `preview` oder als Datei). Neu über `https://localhost:8081/moderator.html` öffnen. |
| „Brille getrennt“ | App-Seite (Quest oder Emulator) neu laden; Quest im selben WLAN? |
| Knöpfe grau | Passt nicht zur aktuellen Phase. Sonst siehe oben: AR in genau einer App-Seite starten. |
| Quest zeigt keine Seite | Netzwerkadresse statt `localhost` verwenden; die Firewall des Laptops darf Port 8081 nicht blockieren. |
| `npm run dev` meldet, der Port sei belegt, oder ein alter Server läuft noch | `npm run dev:down`, siehe „Server beenden“. |
| Online noch die alte Version (z. B. „Termini“ statt „OnTime“) | Seite mit `Strg + F5` neu laden; der Build auf GitHub braucht nach einem Push ein bis zwei Minuten. |
| Karten zu durchsichtig, Text schlecht lesbar | Deckkraft in `public/ui/*.uikitml` erhöhen, siehe [Bausteine](#bausteine). |
| Im Emulator werden Nicken/Kopfschütteln nicht erkannt | Das Emulator-Fenster muss sichtbar sein. Im Hintergrund (verdeckt oder minimiert) läuft es mit wenigen Bildern pro Sekunde, dann sind die Kopfbewegungen zu grob abgetastet. Und vorher zur Karte schauen. |
| Build bricht mit „Invalid UIKitML“ ab | Die Meldung nennt Datei, Zeile und Eigenschaft. Häufig: siehe [Stolperfallen in UIKitML](#stolperfallen-in-uikitml). |

## Logs

Jedes Ereignis landet sofort in `logs/<ID>-<Datum>.jsonl` auf dem Laptop. Am Ende
jeder Session (oder per „CSV erzeugen“) kommt eine `.csv` dazu, und die
Moderator-Seite zeigt eine Zusammenfassung:
- Gesamtdauer
- Zeit bis zur ersten Entscheidung
- Ablehnungen
- Anteil Geste / Button / Moderator
- ignorierte Gesten
- Notfall-Eingriffe

Öffnen und Schließen von Familienkachel und Woche steht als `view_toggle` im Log
(`{"view": "family" | "week", "open": true | false}`).

`logs/` ist nicht im Git. In der Online-Version gibt es keinen Ordner, dort lädt
„CSV erzeugen“ die Dateien herunter.

## Entwicklung

```sh
npm run typecheck   # TypeScript prüfen
npm test            # Unit-Tests (Vitest): Ablauf, Gesten, Anordnung, Texte, Logs, Maussteuerung
npm run build       # Produktions-Build wie online (mit Quest-Emulator, Steuerung nur im selben Browser)
npm run preview     # den Build lokal ansehen
```

| Bereich | Dateien |
|---|---|
| Szenario-Daten (zweisprachig) | `src/scenario/cafe.ts` |
| Texte DE/EN (auch App-Name im Chip) | `src/i18n/strings.ts` |
| Ablauf (Zustandsautomat) | `src/flow/flow-machine.ts`, `src/flow/flow-controller.ts` |
| Kopfgesten | `src/gestures/` |
| Overlays (Glas-Panels) | `public/ui/*.uikitml`, `src/overlays/` |
| Anordnung (Winkel, Größen, Abstand) | `src/overlays/view-layout.ts`, Mitgehen: `src/overlays/lazy-follow-system.ts` |
| Glas-Texturen | `public/ui/img/`, Rohbilder `design/glass-src/`, Skript `tools/glass-textures.py` |
| Fotos für diese README | `docs/img/` |
| Laptop ↔ Brille, Logging | `src/net/`, `server/termini-relay-plugin.ts`, `moderator/` |
| Online-Version (ohne Dev-Server) | `src/net/channel.ts`, `moderator/static-relay.ts`, `.github/workflows/pages.yml` |
| Maussteuerung im Emulator | `src/dev/emulator-mouse.ts` |
| Tagesansicht auf der Vorschlagskarte | `src/overlays/day-view.ts`, Termine der Testperson in `src/scenario/cafe.ts` (`calendar`) |
| Gesprächsraum im Emulator (Tisch, Tom) | `src/dev/emulator-room.ts`, `tools/emulator-room/`, `tools/emulator-room.mjs` |

**Alter Name im Code:** Sichtbar heißt alles OnTime. Intern heißen noch der
Relay (`server/termini-relay-plugin.ts`), die Nachrichten zwischen Laptop und
Brille (`termini:command`, `termini:state` …), der `BroadcastChannel` und die
Design-Dokumente „termini“. Das ist Absicht, damit Dev-Server, Moderator-Seite
und Brille sicher zusammenpassen; umbenennen ginge, nur alles auf einmal.

Vorgemerkt für später: Plakat-Szenario (`source: 'plakat'` als weitere
Szenario-Datei), weitere Kanäle (E-Mail, WhatsApp), Gruppen ab drei Personen.
