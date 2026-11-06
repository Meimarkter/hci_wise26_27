# Termini – Café-MVP für Usertests (Design-Spec)

- **Datum:** 2026-10-30
- **Projekt:** HCI WS26/27, Gruppe E (Jorswieck, Kopf, Farhang)
- **Grundlage:** Konzept-PDF „Termini – Der Agent, der aus ‚Lass uns mal …' einen echten Termin macht“ (Konzeptseite + Storyboard)
- **Zielgerät:** Meta Quest 3, Passthrough-AR
- **Technik:** Immersive Web SDK (IWSDK 1.1.0-rc.2), Vite, TypeScript, UIKitML (Horizon-Kit)

## 1. Ziel

Ein durchspielbarer Prototyp des Café-Szenarios aus dem Storyboard, mit dem
Usertests im Labor durchgeführt werden können. Die Testperson trägt die Quest 3
im Passthrough-Modus und spricht mit der Testleitung („Tom“), die im selben Raum
sitzt und den Ablauf per Laptop steuert (Wizard of Oz).

### Kernfragen, die der Prototyp beantwortbar machen soll

1. Verstehen Testpersonen die Agent-Overlays (Erkennen, Mitdenken, Absprechen, Endübersicht, Erinnerung)?
2. Funktionieren Nicken und Kopfschütteln als Ja/Nein, und wie oft wird stattdessen der Button genutzt?
3. Vertrauen Testpersonen der Agent-zu-Agent-Abstimmung, und ist klar, was geteilt wird und was privat bleibt?
4. Wirkt die Erinnerung am Tag hilfreich oder störend?

### Erfolgskriterien

- Ein vollständiger Durchlauf (Phasen 1–5, inklusive mindestens einer Nein-Schleife) ist ohne Code-Eingriff wiederholbar durchführbar.
- Die Testleitung kann jeden Schritt vom Laptop auslösen und jederzeit per Notfall-Weiter oder Reset eingreifen.
- Jede Session erzeugt eine vollständige Log-Datei (JSONL + CSV) auf dem Laptop.
- Die UI ist auf Deutsch und Englisch verfügbar und per Laptop umschaltbar.

## 2. Umfang

### Im Umfang

- Café-Szenario (Toms Vorschlag „Morgen 17 Uhr essen?“) mit allen fünf Storyboard-Phasen.
- Nein-Schleife: Der Agent hört weiter zu, Tom gibt eine Alternative ein, danach wieder Phase 2.
- Kopfgesten-Erkennung (Nicken/Kopfschütteln) plus sichtbare Ja/Nein-Buttons.
- Moderator-Seite auf dem Laptop.
- Logging auf dem Laptop.
- Umschaltbare UI-Sprache Deutsch/Englisch.

### Ausdrücklich nicht im Umfang (später)

- **Plakate einlesen** (vorgemerkt als nächstes Szenario), außerdem E-Mail- und WhatsApp-Erkennung.
- Echte Spracherkennung, echte Kalender, echte Kartendienste, echte Agent-Kommunikation.
- Mehrere Personen/Gruppen ab drei Personen.
- Produktions-Hosting (der Prototyp läuft nur über den Dev-Server).

Die Architektur hält Erweiterungen offen: Ein Szenario ist eine Datendatei, die
Erkennungs-Quelle (`source`) ist ein Feld darin (siehe Abschnitt 4.5).

## 3. Testaufbau

- Ein Laptop führt `npm run dev` aus (IWSDK-Dev-Server, Port 8081, HTTPS mit lokalem Zertifikat).
- **Brille:** öffnet die Netzwerk-URL aus `npx @iwsdk/cli dev status` im selben WLAN (oder per USB über `iwsdk-native-xr-test`). Die Zertifikatswarnung wird einmal bestätigt.
- **Laptop:** öffnet `https://localhost:8081/moderator.html`.
- **Ablauf vor dem Test:** Tom trägt die Testpersonen-ID ein, wählt die Sprache und drückt „Session starten“. In der Brille wird einmal „AR starten“ angetippt, weil WebXR eine Nutzeraktion im Gerät verlangt. Danach steuert Tom alles vom Laptop.

## 4. Architektur

### 4.1 Überblick

```
┌──────────── Quest 3 (Brille) ────────────┐         ┌──── Laptop ────┐
│ IWSDK-App (AR)                            │         │ moderator.html │
│  Flow-Automat ◄── Gesten / Buttons        │         │  Steuerung     │
│      │                                    │         │  Live-Status   │
│      ▼                                    │         └───────┬────────┘
│  Overlay-System ── UIKitML-Panels         │                 │
│      │                                    │                 │
│  Net-Brücke ◄────── Vite-HMR-WebSocket ───┼──── Dev-Server ─┘
└───────────────────────────────────────────┘     │ Relay-Plugin
                                                   └─► logs/*.jsonl, *.csv
```

- **Brille = führt den Ablauf.** Der Flow-Automat läuft in der Brille, verarbeitet Gesten und Buttons sofort (ohne Netzwerk-Latenz) und meldet jeden Zustandswechsel an den Server.
- **Laptop = gibt Anstöße.** Die Moderator-Seite sendet Befehle und zeigt den gemeldeten Zustand an. Sie hält keinen eigenen Ablaufzustand.
- **Dev-Server = Relay und Log.** Ein kleines Vite-Plugin leitet Nachrichten weiter, merkt sich den letzten Zustand (für Wiederverbindungen) und schreibt das Log.

### 4.2 Kommunikation

- **Kanal:** Vites ohnehin offener HMR-WebSocket. Clients senden mit `import.meta.hot.send(event, data)` und empfangen mit `import.meta.hot.on(event, cb)`. Der Server nutzt `server.ws.on` und `server.ws.send` im Plugin-Hook `configureServer`. Es kommen keine neuen Abhängigkeiten dazu.
- **Einschränkung:** Das funktioniert nur im Dev-Modus. Das ist für Labortests ausreichend.
- **Nachrichten:** Alle Nachrichtentypen sind an einer Stelle definiert (`src/net/messages.ts`) und werden von Brille, Moderator-Seite und Plugin gemeinsam importiert.
  - **Laptop → Brille (`termini:command`):**
    - `startSession {participantId, lang}`
    - `setLang {lang}`
    - `triggerProposal`
    - `submitAlternative {presetId} | {freeText}`
    - `timeSkip`
    - `forceNext`
    - `setSensitivity {level}`
    - `reset`
  - **Brille → Laptop (`termini:state`):** `{phase, proposal, lang, sensitivity, lastGesture, sessionId}`
  - **Brille → Server (`termini:log`):** Log-Ereignis (siehe Abschnitt 7)
- **Wiederverbindung:** Beim Verbinden fordert die Moderator-Seite den letzten bekannten Zustand an (`termini:hello`). Bricht die Verbindung ab, zeigt die Moderator-Seite „Brille getrennt“ und protokolliert das. Befehle werden nicht zwischengespeichert und nicht wiederholt.

### 4.3 Dateistruktur

```
src/
  index.ts                 World.create, Systeme registrieren (Starter-Demo entfernt)
  components.ts            defineComponents([...]) – Overlay-Komponenten
  assets.ts                Manifest: UIKitML-Panels, Chime-Audio (Studio-Deko entfernt)
  flow/
    flow-machine.ts        reiner Zustandsautomat (kein 3D, kein DOM)
    flow-system.ts         ECS-System: verbindet Automat, Gesten, Buttons, Net, Overlays
  gestures/
    head-gesture-detector.ts   reine Erkennung aus Pitch/Yaw-Samples (kein 3D)
    head-gesture-system.ts     ECS-System: liest player.head, füttert Detector
  overlays/
    overlay-components.ts  Komponenten-Deklarationen (system-frei)
    overlay-system.ts      Panels zeigen/verstecken, Texte setzen, kopffolgend platzieren
    status-chip.ts         „Termini hört mit · Tom ✓“
  net/
    messages.ts            gemeinsame Nachrichtentypen
    bridge.ts              Brillen-Seite der Kommunikation
  i18n/
    strings.ts             de/en-Texte, gleiche Schlüssel (typgeprüft)
    format.ts              Datums-/Zeitformat via Intl
  scenario/
    types.ts               Szenario-Datentyp (inkl. source: 'gespraech' | 'plakat' | …)
    cafe.ts                Café-Szenario: Kalender, Vorschläge, Vorlagen, Restaurant, Route
  audio/
    speech.ts              Sprachausgabe mit Fallback (nur Chime)
moderator/
  moderator.html, moderator.ts, moderator.css
server/
  termini-relay-plugin.ts  Vite-Plugin: Relay + Logging
public/ui/
  status-chip.uikitml, card-detect.uikitml, card-think.uikitml, card-listen.uikitml,
  card-negotiate.uikitml, card-summary.uikitml, card-reminder.uikitml,
  gesture-feedback.uikitml, time-banner.uikitml, start.uikitml
logs/                      (gitignored) Session-Logs
```

Die Starter-Inhalte (Roboter, Würfel, Sockel, Studio-Boden, Galerie- und
Sideboard-Deko, Stationslabels, Welcome-Panel) werden entfernt. Das betrifft die
Szenen-Knoten, die Manifest-Einträge, die Systeme und die nicht mehr genutzten
Dateien.

### 4.4 Konfiguration

In `iwsdk.config.json`:

- `world.xr.mode: "ar"` (Passthrough), Hand-Tracking bleibt an.
- `locomotion` und `grabbing` werden deaktiviert, weil sie nicht gebraucht werden.
- `spatialUI` bleibt bei Horizon im Dark Mode.
- Die Szene bekommt keinen Boden, keinen `DomeGradient` und keine Studio-Deko, damit der Passthrough sichtbar bleibt.

**Erster Umsetzungsschritt:** prüfen, dass `mode: "ar"` in dieser IWSDK-Version im
Emulator und auf der Quest Passthrough liefert.

### 4.5 Szenario als Daten

`src/scenario/cafe.ts` enthält alles Inhaltliche, zweisprachig:

- **`source`:** `'gespraech'` (später `'plakat'`, `'email'`, `'whatsapp'`)
- **`initialProposal`:** „Essen mit Tom / Dinner with Tom“, morgen 17:00, Status „frei“
- **`calendarTomorrow`:** belegte Blöcke 7:00–16:00 (9 h am Stück), für die Belastungsleiste
- **`agentCounter`:** Samstag 13:00 mit Begründungstext
- **`alternatives`** (Vorlagen für den Laptop), jeweils mit eigenem Agent-Kommentar:
  - `original`: morgen 17:00 – „Geht, aber langer Tag davor“
  - `sun-12`: Sonntag 12:00 – „Frei, entspannter Tag“
  - `fri-19`: Freitag 19:00 – „Frei, nach der Uni“
- **`freeTextComment`:** neutraler Kommentar für Freitext („Kalender frei“)
- **`negotiation`:**
  - Kandidaten, die durchlaufen: Pizza Roma, Sushi Go, Thai Lotus
  - Ergebnis: Thai Lotus, veggie, ca. 15 €
  - geteilte Felder: Zeit, Essen, Budget
  - private Felder: Termininhalte, Orte
- **`route`:** Uni → Thai Lotus, 12 min zu Fuß, Losgehzeit = Termin − Wegzeit − 3 min Puffer
- **`reminder`:** Zeitsprung auf Samstag 12:30, „Los in 15 min“

Ein späteres Plakat-Szenario wird eine weitere Datei dieses Typs. Gemeint ist
damit die Datenstruktur, kein Plugin-System.

## 5. Ablauf (Flow-Automat)

### 5.1 Zustände

| Zustand | Bedeutung | Anzeige in der Brille |
|---|---|---|
| `idle` | vor Session-Start | Start-Panel „AR starten“ (nur außerhalb von XR) |
| `listening` | Agent hört mit | nur Statuschip |
| `detect` | Phase 1 Erkennen | Agent-Karte (blau) |
| `think` | Phase 2 Mitdenken, Frage offen | Hinweiskarte (orange) + Belastungsleiste + Ja/Nein |
| `listenAgain` | nach Nein, Agent hört weiter zu | Karte „Okay, ich höre weiter zu …“ mit pulsierendem Mikrofon |
| `negotiate` | Phase 3 Agenten stimmen ab (Animation) | Abstimmungs-Karte |
| `negotiateConfirm` | Phase 3 Ergebnis, Frage offen | Geteilt/Privat + Ja/Nein |
| `summary` | Phase 4 Endübersicht | Endübersicht mit Karte + Chime |
| `waitDay` | Termin steht, warten auf Zeitsprung | nur Statuschip |
| `reminder` | Phase 5 Erinnerung | Uhrzeit-Banner, Erinnerungskarte, Chime + Sprache |
| `done` | Durchlauf beendet | nur Statuschip (grau) |

### 5.2 Übergänge

| Von | Auslöser | Nach |
|---|---|---|
| `idle` | Laptop `startSession` | `listening` |
| `listening` | Laptop `triggerProposal` | `detect` |
| `detect` | 2,5 s Timer | `think` (Vorschlag = `agentCounter`) |
| `think` | Ja (Nicken/Button) | `negotiate` |
| `think` | Nein (Kopfschütteln/Button) | `listenAgain` |
| `listenAgain` | Laptop `submitAlternative` | `think` (Vorschlag = Alternative) |
| `negotiate` | Animation fertig (ca. 3 s) | `negotiateConfirm` |
| `negotiateConfirm` | Ja | `summary` |
| `negotiateConfirm` | Nein | `listenAgain` |
| `summary` | OK-Button / Nicken / 15 s Timer | `waitDay` |
| `waitDay` | Laptop `timeSkip` | `reminder` |
| `reminder` | „Verstanden“-Button / Nicken | `done` |
| jeder Zustand außer `idle`/`done` | Laptop `forceNext` | nächster Zustand im Ja-Pfad |
| jeder | Laptop `reset` | `idle` (neue Session nötig) |

**Regeln:**

- Befehle, die im aktuellen Zustand nicht erlaubt sind, werden ignoriert und als `command_rejected` geloggt.
- Ja/Nein wird pro Frage nur einmal angenommen. Was zuerst kommt (Geste oder Button), gilt.
- Nach einer Entscheidung folgt 0,5 s Gesten-Feedback (✓ grün / ✕ rot), dann der Übergang.
- `setLang` und `setSensitivity` sind in jedem Zustand erlaubt und wirken sofort.

### 5.3 Inhalt der Karten

- **Phase 2 (Mitdenken), Erstvorschlag:**
  - Titel „Agent denkt mit“
  - Text „Morgen ab 7 Uhr unterwegs, 9 h Termine am Stück. Lieber Sa, 13 Uhr?“
  - Belastungsleiste 7–22 Uhr mit belegten Blöcken
  - Hinweis „Nicken = ja · Kopfschütteln = nein“, Buttons „Ja“ / „Nein“
- **Phase 2 nach einer Alternative:** Titel „Neuer Vorschlag“, Text „\<Alternative\> – \<Agent-Kommentar\>. Passt das?“. Bei Freitext steht dort der eingegebene Text.

Spätere Phasen übernehmen den zuletzt bestätigten Vorschlag (Zeit/Tag) anstelle
der festen Werte aus dem Storyboard. Fester Bestandteil der Demo bleiben
Restaurant, Route und Wegzeit. Die Losgehzeit wird aus dem bestätigten Termin
berechnet. Der Zeitsprung springt immer auf „Tag des Termins, Terminzeit − 30
min“.

## 6. Overlays

### 6.1 Platzierung und Darstellung

- **Kopffolgend mit Verzögerung:** etwa 1,1 m vor dem Kopf, etwa 15° unter der Blickachse. Die Karte folgt der Kopfdrehung mit Glättung und bleibt bei kleinen Bewegungen ruhig, mit einer Totzone von etwa 10°. Die Blickmitte bleibt frei, damit Toms Gesicht sichtbar bleibt.
- **Statuschip:** klein am oberen Rand des Sichtfelds, gleiche Folgelogik.
- **Panels:** dunkel und nahezu deckend für die Lesbarkeit vor wechselndem Passthrough-Hintergrund.
- **Farbcodes aus dem Storyboard:**
  - Agent-Overlay: blauer Rand
  - Hinweis: orange
  - Privat: gestrichelt grau mit Schloss-Icon

### 6.2 Panels

| Panel | Inhalt |
|---|---|
| `status-chip` | Mikrofon-Icon, „Termini hört mit · Tom ✓“ (aktiv) bzw. grau (inaktiv) |
| `card-detect` | „Essen mit Tom“, „morgen, 17:00 · frei“, Häkchen |
| `card-think` | Titel, Begründung, Belastungsleiste, Gestenhinweis, Ja/Nein |
| `card-listen` | „Okay, ich höre weiter zu …“, pulsierendes Mikrofon |
| `card-negotiate` | Kreise M und T, „stimmen ab“, wechselnde Restaurant-Pille; danach Geteilt/Privat + Ja/Nein |
| `card-summary` | „✓ Eingetragen in Mias und Toms Kalender“, Termin, stilisierte Karte mit Route, „12 min zu Fuß · los um 12:45“, OK |
| `time-banner` | „Samstag, 12:30“ (kurz eingeblendet beim Zeitsprung) |
| `card-reminder` | „Heute 13:00“, „Essen mit Tom · Thai Lotus“, „Los in 15 min“ + Fortschrittsbalken, „Verstanden“ |
| `gesture-feedback` | ✓ / ✕, 0,5 s |
| `start` | „AR starten“ (nur außerhalb von XR) |

Die stilisierte Karte ist eine schlichte Grafik (Raster aus Straßen, Linie
Uni → Thai Lotus, Fahne) im Panel bzw. als einfache Fläche. Es gibt keinen
Kartendienst.

### 6.3 Mehrsprachigkeit

- Alle Texte stehen in `src/i18n/strings.ts` als `de`- und `en`-Objekte mit identischen Schlüsseln. Der Typ von `en` wird aus `de` abgeleitet, sodass ein fehlender Schlüssel ein Typfehler ist.
- **UIKitML-Panels:** Die Textelemente tragen IDs. Das Overlay-System setzt die Texte zur Laufzeit per `setProperties({ text })`. Es gibt keine doppelten Panel-Dateien.
- **Datum/Zeit:** über `Intl.DateTimeFormat` mit `de-DE` bzw. `en-GB`.
- **Sprachausgabe:** Sie nutzt die gewählte Sprache.
- **Sprachwechsel:** wirkt sofort auf alle sichtbaren Panels und wird geloggt.

### 6.4 Audio

- **Chime** (`public/audio/chime.mp3`) bei der Endübersicht und bei der Erinnerung.
- **Sprachausgabe** „In 15 Minuten los!“ / „Leave in 15 minutes!“ per `speechSynthesis`. Ist sie nicht verfügbar oder fehlt eine passende Stimme, bleibt es beim Chime. Das wird geloggt (`tts_unavailable`).

## 7. Gestenerkennung

### 7.1 Verfahren

- **Eingabe:** Jeden Frame die Kopfausrichtung aus `player.head`, umgerechnet in Pitch (Neigung) und Yaw (Drehung) relativ zur Haltung beim Scharfschalten.
- **Nicken:** Pitch-Ausschlag nach unten von mindestens `nodMinDeg`, danach Rückkehr um mindestens die Hälfte davon, innerhalb von `nodWindowMs`. Gleichzeitig bleibt der Yaw-Ausschlag unter `crossAxisMaxDeg`.
- **Kopfschütteln:** mindestens zwei Yaw-Richtungswechsel mit je mindestens `shakeMinDeg` Ausschlag innerhalb von `shakeWindowMs`. Gleichzeitig bleibt der Pitch-Ausschlag unter `crossAxisMaxDeg`.

**Startwerte** (Stufe „mittel“; danach am Gerät und im Piloten justieren):

| Parameter | niedrig | mittel | hoch |
|---|---|---|---|
| `nodMinDeg` | 12° | 8° | 5° |
| `shakeMinDeg` | 14° | 10° | 7° |
| `nodWindowMs` | 1200 | 1200 | 1400 |
| `shakeWindowMs` | 1500 | 1500 | 1800 |
| `crossAxisMaxDeg` | 5° | 6° | 8° |

### 7.2 Schutz vor Mitnicken im Gespräch

Die Erkennung ist nur aktiv, wenn

1. eine Ja/Nein-Frage offen ist (`think`, `negotiateConfirm`; bei `summary` und `reminder` zählt nur Nicken),
2. die Karte mindestens 0,6 s sichtbar ist, und
3. die Kopfrichtung innerhalb von etwa 25° zur Karte liegt.

Gesten, die außerhalb dieser Bedingungen erkannt werden, lösen nichts aus. Sie
werden aber als `gesture_ignored` mit Grund geloggt, weil das für die Auswertung
interessant ist.

### 7.3 Aufbau

- `head-gesture-detector.ts` ist rein: Es bekommt Samples `(timeMs, pitchDeg, yawDeg)` und gibt `nod`, `shake` oder nichts zurück, plus Messwerte (Ausschlag, Dauer). Es hat keine 3D-Abhängigkeit und wird per Unit-Test geprüft.
- `head-gesture-system.ts` liest den Kopf, berechnet die Winkel ohne Allokation pro Frame, prüft die Bedingungen aus 7.2 und meldet erkannte Gesten an das Flow-System.

## 8. Moderator-Seite

- **Kopfzeile:** Testpersonen-ID (Textfeld), Sprache DE/EN (Umschalter), Empfindlichkeit (niedrig/mittel/hoch), Verbindungsstatus (Brille verbunden/getrennt, AR aktiv ja/nein).
- **Live-Status:** aktuelle Phase (Klartext), aktueller Vorschlag, zuletzt erkannte Geste (Art, Ausschlag, Zeit), Laufzeit der Session.
- **Aktionen** (nur aktiv, wenn im aktuellen Zustand erlaubt):
  - „Session starten“
  - „Tom schlägt vor“
  - Alternativen-Buttons (aus `cafe.ts`) und Freitextfeld mit „Senden“
  - „Zeitsprung“
  - „Notfall: weiter“
  - „Reset / neue Testperson“
- **Log:** die letzten 15 Ereignisse, Pfad der Log-Datei, Button „CSV erzeugen“.
- **Session-Zusammenfassung** nach `done`: Kennzahlen aus Abschnitt 9.3.
- **Technik:** Die Seite ist ein eigener Vite-Einstiegspunkt (`moderator.html`) mit schlichtem HTML/CSS/TS, ohne Framework. Sie importiert `src/net/messages.ts` und `src/scenario/cafe.ts`.

## 9. Logging

### 9.1 Speicherung

- **JSONL:** Das Relay-Plugin hängt jedes Ereignis sofort als eine Zeile an `logs/<participantId>-<YYYYMMDD-HHmm>.jsonl` an. Ein Absturz der Brille verliert nichts, was bereits gesendet wurde.
- **CSV:** wird beim Übergang nach `done` und auf Knopfdruck aus dem JSONL erzeugt (gleicher Name, `.csv`).
- **Git:** `logs/` wird in `.gitignore` aufgenommen.

### 9.2 Ereignisformat

```json
{"t": 12345, "iso": "2026-11-03T14:20:05.123Z", "session": "P01-20261103-1420",
 "participant": "P01", "lang": "de", "phase": "think", "type": "decision",
 "data": {"answer": "no", "via": "gesture"}}
```

| `type` | `data` |
|---|---|
| `session_start` / `session_end` | `{}` |
| `xr_start` / `xr_end` | `{}` |
| `phase_enter` | `{phase}` |
| `phase_exit` | `{phase, durationMs}` |
| `gesture_detected` | `{kind, amplitudeDeg, durationMs, cardInView}` |
| `gesture_ignored` | `{kind, reason}` |
| `button` | `{id}` |
| `decision` | `{answer: yes/no, via: gesture/button/moderator}` |
| `moderator` | `{action, payload}` |
| `command_rejected` | `{action, phase}` |
| `lang_change` / `sensitivity_change` | `{value}` |
| `tts_unavailable` | `{}` |
| `disconnect` / `reconnect` | `{}` |

### 9.3 Zusammenfassung pro Session

- Gesamtdauer
- Zeit von `detect` bis zur ersten Entscheidung
- Anzahl der Nein-Entscheidungen
- Anteil der Entscheidungen per Geste, per Button und per Moderator
- Anzahl ignorierter Gesten
- Anzahl der Notfall-Eingriffe

## 10. Fehlerfälle

| Fall | Verhalten |
|---|---|
| Brille getrennt | Moderator zeigt „Brille getrennt“; die Brille läuft lokal weiter. Nach Wiederverbindung sendet sie den aktuellen Zustand. |
| Laptop getrennt | Die Brille läuft weiter; Gesten und Buttons funktionieren. Log-Ereignisse gehen ohne Server-Verbindung verloren (die Brille hält bis zu 200 Ereignisse und sendet sie nach Wiederverbindung nach). |
| Geste nicht erkannt | Die Buttons sind sichtbar; Tom kann außerdem „Notfall: weiter“ nutzen. |
| Falsche Geste erkannt | Tom kann per Reset neu starten. Ein „Zurück“-Befehl ist bewusst nicht im MVP. |
| AR-Session beendet (Quest-Menü) | `xr_end` wird geloggt, die Moderator-Seite zeigt „AR inaktiv“. Nach erneutem „AR starten“ geht es im selben Zustand weiter. |
| Sprachausgabe fehlt | Nur Chime, `tts_unavailable` wird geloggt. |

## 11. Tests und Verifikation

1. **Unit-Tests (Vitest, neu als devDependency):**
   - `flow-machine`: alle Übergänge aus 5.2, Nein-Schleife (mehrfach), Freitext-Alternative, `forceNext` aus jedem Zustand, `reset`, ignorierte Befehle, Ja/Nein nur einmal pro Frage.
   - `head-gesture-detector`: synthetische Kurven für klares Nicken, klares Schütteln, zu kleinen Ausschlag, Umschauen (eine Drehung ohne Rückkehr), Zittern, diagonale Bewegung, alle drei Empfindlichkeitsstufen.
   - `strings`: `de` und `en` haben dieselben Schlüssel (zusätzlich zur Typprüfung).
2. **Typecheck** (`npm run typecheck`) vor jedem Lauf im Browser.
3. **Emulator (IWER im verwalteten Browser):** kompletter Durchlauf über die Moderator-Seite inklusive Nein-Schleife und DE/EN-Wechsel, Runtime-Screenshot jeder Phase, Kontrolle des Log-Inhalts.
4. **Quest 3:** Passthrough aktiv, Lesbarkeit, Platzierung (Gesicht des Gegenübers frei), Chime und Sprachausgabe, Gesten an echten Köpfen, Stabilität über drei Durchläufe am Stück.
5. **Pilot:** 1–2 Durchläufe mit Personen aus der Gruppe vor den eigentlichen Usertests; danach die Gesten-Schwellwerte anhand der geloggten Ausschläge anpassen.

## 12. Risiken

| Risiko | Gegenmaßnahme |
|---|---|
| `mode: "ar"` liefert in IWSDK 1.1.0-rc.2 keinen Passthrough | Als allererster Schritt prüfen; bei Problemen Rückfrage, bevor weitergebaut wird. |
| HMR-WebSocket der Quest über WLAN instabil | Wiederverbindung + Zustandsabgleich (Abschnitt 10); alternativ USB mit ADB-Reverse. |
| Gestenschwellwerte passen nicht | Einstellbare Empfindlichkeit, Logging der Ausschläge, Pilot. |
| Sprachausgabe im Quest-Browser fehlt | Chime-Fallback. |
| Lesbarkeit im Passthrough | Deckende dunkle Panels, große Schrift; Prüfung am Gerät. |

## 13. Später (vorgemerkt)

- **Plakat-Szenario:** Die Testperson schaut auf ein echtes Plakat („Konzert, Fr 20 Uhr“), Tom löst die Erkennung aus. Das wird eine neue Szenario-Datei mit `source: 'plakat'`; Phasen 2–5 werden wiederverwendet.
- Weitere Kanäle (E-Mail, WhatsApp) als Einblendung in der Brille.
- Gruppen ab drei Personen in der Agent-Abstimmung.
- Optionaler Fragebogen in der Brille (z. B. SUS).
