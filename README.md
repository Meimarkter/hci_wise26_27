# Termini – Café-MVP

XR-Prototyp für Usertests auf der **Meta Quest 3** (Passthrough-AR), gebaut mit
dem [Immersive Web SDK](https://iwsdk.dev). Termini ist ein Agent auf einer
Smart Glass, der aus „Lass uns mal …“ einen echten Termin macht. Umgesetzt ist
das Café-Szenario aus dem Storyboard. Die Testperson spricht mit der Testleitung
(„Tom“), die den Ablauf per Laptop steuert (Wizard of Oz).

- Design: [docs/superpowers/specs/2026-10-30-termini-cafe-mvp-design.md](docs/superpowers/specs/2026-10-30-termini-cafe-mvp-design.md)
- Umsetzungsplan: [docs/superpowers/plans/2026-10-30-termini-cafe-mvp.md](docs/superpowers/plans/2026-10-30-termini-cafe-mvp.md)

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
`npm run build` und `npm run preview` nachstellen.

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
Der Raum ist nur nach „AR starten“ zu sehen und betrifft die Quest nicht.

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

   ```sh
   lsof -i :8081
   kill <PID>
   ```

   Die `<PID>` steht in der zweiten Spalte der Ausgabe von `lsof`.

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

`logs/` ist nicht im Git.

## Entwicklung

```sh
npm run typecheck   # TypeScript prüfen
npm test            # Unit-Tests (Vitest): Ablauf, Gesten, Texte, Logs
npm run build       # Produktions-Build wie online (mit Quest-Emulator, Steuerung nur im selben Browser)
npm run preview     # den Build lokal ansehen
```

| Bereich | Dateien |
|---|---|
| Szenario-Daten (zweisprachig) | `src/scenario/cafe.ts` |
| Texte DE/EN | `src/i18n/strings.ts` |
| Ablauf (Zustandsautomat) | `src/flow/flow-machine.ts`, `src/flow/flow-controller.ts` |
| Kopfgesten | `src/gestures/` |
| Overlays | `public/ui/*.uikitml`, `src/overlays/` |
| Laptop ↔ Brille, Logging | `src/net/`, `server/termini-relay-plugin.ts`, `moderator/` |
| Online-Version (ohne Dev-Server) | `src/net/channel.ts`, `moderator/static-relay.ts`, `.github/workflows/pages.yml` |
| Maussteuerung im Emulator | `src/dev/emulator-mouse.ts` |

Vorgemerkt für später: Plakat-Szenario (`source: 'plakat'` als weitere
Szenario-Datei), weitere Kanäle (E-Mail, WhatsApp), Gruppen ab drei Personen.
