# OnTime – Café-MVP

<p align="center">
  <img src="docs/img/ontime-hero.jpg" width="440" alt="OnTime in der Brille: Status-Chip oben, darunter die Mitdenken-Karte aus Glas mit Ja/Nein">
</p>

XR-Prototyp für Usertests auf der **Meta Quest 3** (Passthrough-AR), gebaut mit
dem [Immersive Web SDK](https://iwsdk.dev). **OnTime** ist ein Agent auf einer
Smart Glass, der aus „Lass uns mal …“ einen echten Termin macht. Er hört im
Gespräch mit, denkt mit (passt der Termin in meinen Tag?), spricht sich mit dem
Agenten des Gegenübers ab und erinnert rechtzeitig ans Losgehen.

Umgesetzt ist das Café-Szenario aus dem Storyboard: Die Testperson („Mia“)
spricht mit der Testleitung („Tom“), die den Ablauf per Laptop steuert
(Wizard of Oz). Die Oberfläche ist im **Glas-Look** gestaltet, siehe
[Glas-Look](#glas-look).

> OnTime hieß früher **Termini**. Ein paar interne Namen heißen noch so (siehe
> [Entwicklung](#entwicklung)).

- Design: [docs/superpowers/specs/2026-10-30-termini-cafe-mvp-design.md](docs/superpowers/specs/2026-10-30-termini-cafe-mvp-design.md)
- Umsetzungsplan: [docs/superpowers/plans/2026-10-30-termini-cafe-mvp.md](docs/superpowers/plans/2026-10-30-termini-cafe-mvp.md)

**Inhalt:**
[Ablauf in der Brille](#ablauf-in-der-brille) ·
[Glas-Look](#glas-look) ·
[Online-Version](#online-version-github-pages) ·
[Testen und Steuern](#testen-und-steuern) ·
[Logs](#logs) ·
[Entwicklung](#entwicklung)

## Ablauf in der Brille

Die Karten erscheinen etwa 1,1 m vor der Person, leicht unter der Blickachse,
damit Toms Gesicht frei bleibt. Sie folgen dem Kopf mit etwas Verzögerung. Oben
im Blickfeld zeigt ein Status-Chip, dass OnTime zuhört und Tom zugestimmt hat.

<table>
  <tr>
    <td width="50%"><img src="docs/img/ontime-detect.jpg" alt="Erkennen-Karte"></td>
    <td width="50%"><img src="docs/img/ontime-think.jpg" alt="Mitdenken-Karte"></td>
  </tr>
  <tr>
    <td><b>1. Erkennen.</b> OnTime erkennt im Gespräch „Essen mit Tom, morgen 17:00“ und prüft den Kalender: frei.</td>
    <td><b>2. Mitdenken.</b> Bernsteinfarbenes Glas heißt „Hinweis“: Morgen sind schon 9 h Termine am Stück, lieber Samstag 13:00? Antwort per Nicken/Kopfschütteln oder Ja/Nein.</td>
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
    <td><b>3. Bestätigen.</b> Was geteilt wird (Zeit, Essen, Budget) und was privat bleibt (Termininhalte, Orte). „Passt das so?“</td>
    <td><b>4. Endübersicht.</b> In beiden Kalendern eingetragen, mit Foto vom Ort und Fußweg von der Uni zum Thai Lotus.</td>
  </tr>
  <tr>
    <td><img src="docs/img/ontime-reminder.jpg" alt="Erinnerung am Termintag"></td>
    <td></td>
  </tr>
  <tr>
    <td><b>5. Erinnerung.</b> Nach dem Zeitsprung („Sonntag, 11:30“) zeigt OnTime, wann man losgehen muss.</td>
    <td></td>
  </tr>
</table>

Die Fotos stammen aus dem Quest-Emulator am Laptop. Dort steht ein virtueller
Raum hinter den Karten; auf der Quest scheint stattdessen die echte Umgebung
durch das Glas.

## Glas-Look

Die Karten sehen aus wie getöntes Milchglas, das im Raum schwebt: durchscheinend,
mit hellem, leicht gewölbtem Rand und einem weichen Lichtreflex. Die Farbe der
Phase taucht nur als Akzent auf.

**Grenze von WebXR:** Echter Weichzeichner hinter dem Glas (wie bei Apple) geht
nicht. Die Quest blendet das Kamerabild erst nach der App ein, die App kommt an
die Pixel hinter der Karte nicht heran. Deshalb ist die Fläche dunkel getönt und
nur etwa zu einem Viertel durchsichtig: So bleibt der Text auch vor einem hellen
Fenster lesbar.

### Bausteine

| Baustein | Umsetzung |
|---|---|
| Glasfläche | dunkel getönt, 74 % deckend: `background-color: #0c111bbd` |
| Glasrand | 1,5 dick, weiß mit 32 % (`border-color: #ffffff52`), `border-bend: 0.5` wölbt die Kante |
| Lichtreflex | `<img class="sheen">` füllt als erstes Kind die ganze Karte (`position-type: absolute`, `width/height: 100%`), Text und Buttons liegen darüber |
| Ecken | Radius 32 bei Karten; Chip, Banner und Pillen ganz rund |
| Buttons | Horizon-Kit: `variant="primary"` für Ja/OK (helle Pille), `variant="secondary"` für Nein (Glas) |
| Akzentfarben | **Bernstein** = OnTime gibt einen Hinweis (Mitdenken-Karte: warm getöntes Glas, Bernstein-Rand). **Blau** = Agent, Absprache, Route. **Grün** = erledigt. |
| Bilder | Glaskugeln für die Agents M und T, Foto vom Restaurant, dunkle Stadtkarte mit Route |

Alle Panels liegen in [`public/ui/*.uikitml`](public/ui), die Texturen in
[`public/ui/img/`](public/ui/img).

**Deckkraft anpassen:** Die letzten zwei Stellen der Farbe sind die Deckkraft
(`bd` = 74 %, `cc` = 80 %, `e6` = 90 %, `ff` = deckend). Mehr Deckkraft liest
sich besser, weniger wirkt gläserner.

### Texturen

| Datei | Wofür |
|---|---|
| `glass-sheen-card.webp` | Lichtreflex auf allen Karten |
| `glass-sheen-wide.webp` | Lichtreflex auf Status-Chip und Zeit-Banner |
| `orb-m.webp`, `orb-t.webp` | Glaskugeln der Agents beim Absprechen |
| `map-route.webp` | Karte in der Endübersicht, Route Uni → Thai Lotus eingezeichnet |
| `place-thai-lotus.webp` | Foto vom Restaurant in der Endübersicht |

Die Rohbilder sind mit einer Bild-KI erzeugt und liegen in
[`design/glass-src/`](design/glass-src) (Prompts siehe dortige README). Daraus
baut ein Skript die Texturen: Helligkeit wird zu Transparenz, die Kugeln werden
freigestellt, die Route wird entlang echter Straßen der Karte gezeichnet.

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
| Ja/Nein drücken | Mit der Maus auf den Button klicken. Der rechte Controller zeigt immer genau auf den Mauszeiger. |
| Kopf drehen | **Shift** gedrückt halten und die Maus bewegen (ohne Klick). |
| Nicken / Kopfschütteln | Mit Shift + Maus zuerst nach unten auf die Karte schauen (sie liegt 15° unter der Blickachse, gezählt wird nur bis 12°). Dann mit Shift zügig ein kurzes Stück (etwa 80 Pixel) runter und wieder hoch (Nicken) oder rechts-links-rechts (Schütteln). |
| Controller-Gizmos der DevUI verschieben | **Alt** + Klicken/Ziehen, wie bisher ohne Alt. |

**Beispielraum statt Passthrough:** Im Emulator gibt es kein Kamerabild. Damit
der Hintergrund in AR nicht leer ist, lädt der Emulator einen virtuellen Raum
(`home_office`, eingestellt in `iwsdk.config.json` unter `dev.emulator.environment`).
Der Raum ist nur nach „AR starten“ zu sehen und betrifft die Quest nicht. Er ist
auch gut, um den Glas-Look zu prüfen: Das helle Fenster hinter den Karten ist
der schwierigste Fall für die Lesbarkeit.

- **Umschalten oder ausschalten:** In der Leiste oben im Emulator-Fenster auf
  den Knopf **„Select emulated environment“** klicken (der Name erscheint
  beim Darüberfahren mit der Maus). Dort einen anderen Raum wählen
  oder ganz unten **„None“** zum Ausschalten. Der Emulator merkt sich die Wahl.
- **Dauerhaft ändern:** In `iwsdk.config.json` den Wert von `environment` ändern
  (z. B. `open_office`, `conference_room`, `kitchen`, `sunlit_living_room`) oder
  die Zeile löschen. Ohne die Zeile gibt es auch den Knopf nicht. Der Dev-Server
  lädt die Änderung von selbst neu.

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
Karte schaut. Zustimmendes Nicken im Gespräch mit Tom löst nichts aus. Werden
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
| Karten zu durchsichtig, Text schlecht lesbar | Deckkraft in `public/ui/*.uikitml` erhöhen, siehe [Glas-Look](#bausteine). |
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

`logs/` ist nicht im Git. In der Online-Version gibt es keinen Ordner, dort lädt
„CSV erzeugen“ die Dateien herunter.

## Entwicklung

```sh
npm run typecheck   # TypeScript prüfen
npm test            # Unit-Tests (Vitest): Ablauf, Gesten, Texte, Logs, Maussteuerung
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
| Glas-Texturen | `public/ui/img/`, Rohbilder `design/glass-src/`, Skript `tools/glass-textures.py` |
| Fotos für diese README | `docs/img/` |
| Laptop ↔ Brille, Logging | `src/net/`, `server/termini-relay-plugin.ts`, `moderator/` |
| Online-Version (ohne Dev-Server) | `src/net/channel.ts`, `moderator/static-relay.ts`, `.github/workflows/pages.yml` |
| Maussteuerung im Emulator | `src/dev/emulator-mouse.ts` |

**Alter Name im Code:** Sichtbar heißt alles OnTime. Intern heißen noch der
Relay (`server/termini-relay-plugin.ts`), die Nachrichten zwischen Laptop und
Brille (`termini:command`, `termini:state` …), der `BroadcastChannel` und die
Design-Dokumente „termini“. Das ist Absicht, damit Dev-Server, Moderator-Seite
und Brille sicher zusammenpassen; umbenennen ginge, nur alles auf einmal.

Vorgemerkt für später: Plakat-Szenario (`source: 'plakat'` als weitere
Szenario-Datei), weitere Kanäle (E-Mail, WhatsApp), Gruppen ab drei Personen.
