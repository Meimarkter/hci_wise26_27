# Termini Café-MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Den Starter durch einen durchspielbaren Passthrough-AR-Prototyp des Café-Szenarios ersetzen, den die Testleitung per Laptop steuert und der jede Session loggt.

**Architecture:** Reine, getestete Kerne (Flow-Automat, Gesten-Detector, Follow-Mathe, i18n, Log-Auswertung) ohne 3D-Abhängigkeit. Dünne ECS-Systeme verbinden sie mit Kopfpose, UIKitML-Panels und Audio. Brille, Moderator-Seite und ein Vite-Relay-Plugin sprechen über den HMR-WebSocket von Vite.

**Tech Stack:** IWSDK 1.1.0-rc.2 (`@iwsdk/core`), Vite 7, TypeScript 5 strict, UIKitML (Horizon, dark), Vitest (neu).

**Spec:** `docs/superpowers/specs/2026-10-30-termini-cafe-mvp-design.md`

## Global Constraints

- Three.js nur aus `@iwsdk/core` importieren, nie aus `three`.
- Keine Allokation in `update()`; Subscriptions in `this.cleanupFuncs`.
- `src/assets.ts` deterministisch und seiteneffektfrei.
- Komponenten in system-freien Modulen, registriert in `src/components.ts`.
- UIKitML: Maße in cm; Kurzschreibweisen ausschreiben; Runtime-Texte nur ASCII-Interpunktion (kein Gedankenstrich, keine typografischen Anführungszeichen, kein "…", kein "✓/✕" – stattdessen Lucide-Icons `Check`, `X`, `Mic`, `Lock`, `Clock`, `MapPin`). Umlaute und "€" müssen im Preview sichtbar gerendert werden, sonst lokale Schrift einbinden oder "EUR" schreiben.
- Alle sichtbaren Texte kommen aus `src/i18n/strings.ts` (`de`, `en`); Szenario-Texte als `Localized`.
- Szenario-Referenz-"heute": Mittwoch 2026-11-04 (dann: morgen = Do, Fr 19:00, Sa 13:00, So 12:00 sind alle eindeutig).
- Losgehzeit = Termin − Wegzeit (12 min) − 3 min Puffer; Zeitsprung = Termin − 30 min.
- Timer: `detect` 2500 ms, `negotiate` 3000 ms, `summary` 15000 ms; Gesten-Feedback 500 ms; Gesten scharf ab 600 ms nach Karten-Einblendung.
- `npm run typecheck` und `npx vitest run` vor jeder Browser-Verifikation.

**Präzisierungen gegenüber der Spec (bei Umsetzung so entschieden):**
- **Freitext-Alternative:** Der Moderator gibt Text **plus** Tag (Auswahl Do/Fr/Sa/So) und Uhrzeit ein, damit Endübersicht, Losgehzeit und Zeitsprung berechenbar bleiben.
- **„Karte im Blick“:** Die Karte sitzt 15° unter der Horizontalen. Der Schwellwert ist deshalb 12° statt ca. 25°, sonst zählt jedes Nicken zu Tom (geradeaus) als „im Blick“. Der gemessene Winkel wird geloggt.
- **Kopffolgen:** über ein eigenes `LazyFollowSystem` nur um die Hochachse (Yaw), nicht über `Follower`. Kopfneigung soll die Karte nicht verschieben, sonst „flieht“ sie beim Nicken.

## Review Focus

1. **Doppelte Entscheidung:** Geste und Button fast gleichzeitig, oder zwei Nicken direkt hintereinander, erzeugen genau eine Entscheidung → Flow-Test `answer_is_accepted_once_per_question`.
2. **Mitnicken im Gespräch:** Nicken, während keine Frage offen ist oder der Blick auf Tom liegt, löst nichts aus und wird als `gesture_ignored` geloggt → Test in Task 5 und `gate.test.ts` in Task 7.
3. **Befehl in falscher Phase:** z. B. `timeSkip` während `think` wird abgelehnt, ohne den Zustand zu ändern → Flow-Test `rejects_commands_not_allowed_in_phase`.
4. **Wiederverbindung mitten im Ablauf:** Eine neu geöffnete Moderator-Seite bekommt sofort den aktuellen Zustand; die Brille puffert Logs (max. 200) → Bridge-Test `buffers_logs_while_disconnected`.
5. **Sprachwechsel bei offener Karte:** Alle sichtbaren Texte wechseln sofort, ohne Phasenwechsel → `strings.test.ts`-Schlüsselgleichheit plus Browser-Verifikation in Task 10.

---

### Task 1: Projektbasis – AR, Starter entfernen, Vitest

**Files:**
- Modify: `iwsdk.config.json` (`world.xr.mode: "ar"`, `features.locomotion: false`, `features.grabbing: false`, Kamera-`lookAt` bleibt)
- Modify: `public/scenes/main.iwsdk.scene.json` → nur `components.IBLGradient` + `environment` + `fill-light`; alle anderen Knoten raus; `DomeGradient` raus
- Modify: `src/index.ts` (Würfel, RobotSystem, PanelSystem raus), `src/assets.ts` (nur noch neue Einträge, siehe Task 8), `src/components.ts`
- Delete: `src/robot.ts`, `src/robot-component.ts`, `src/panel.ts`, `src/scene-assets/*`, `public/ui/label-*.uikitml`, `public/ui/welcome.uikitml`
- Modify: `package.json` (devDependency `vitest`, Script `"test": "vitest run"`), `tsconfig.json` (`include` um `server/**/*.ts`, `moderator/**/*.ts`, `tests/**/*.ts`; `types` um `vite/client`), `.gitignore` (`logs/`, `artifacts/`)
- Create: `vitest.config.ts` (`test.include: ['tests/**/*.test.ts']`, `environment: 'node'`)

- [ ] **Step 1:** `npm i -D vitest` und die Änderungen oben vornehmen.
- [ ] **Step 2:** `npm run typecheck` → keine Fehler; `npx vitest run --passWithNoTests` → exit 0.
- [ ] **Step 3:** Commit `chore: Starter entfernen, AR-Modus, Vitest`.

### Task 2: i18n

**Files:** Create `src/i18n/strings.ts`, `src/i18n/format.ts`; Test `tests/strings.test.ts`, `tests/format.test.ts`

**Interfaces – Produces:**
- `type Lang = 'de' | 'en'`
- `const strings: { de: Strings; en: Strings }` mit `type Strings = typeof de` (der Typ von `en` wird aus `de` abgeleitet)
- `function t(lang: Lang, key: keyof Strings, vars?: Record<string, string>): string` (ersetzt `{name}`)
- `function formatTime(lang: Lang, slot: Slot): string` → `"17:00"`
- `function formatDay(lang: Lang, slot: Slot, todayOffset?: number): string` → `"morgen"/"tomorrow"` bei `dayOffset === 1`, sonst Wochentag lang (`"Samstag"/"Saturday"`); `todayOffset` = Offset, der als „heute“ gilt (für die Erinnerung)
- `function formatDayShort(lang, slot): string` → `"Sa"/"Sat"`

- [ ] **Step 1: Failing tests**
  - `de_and_en_have_identical_keys`: `Object.keys(strings.de).sort()` equals `Object.keys(strings.en).sort()`, und kein Wert ist leer
  - `no_typographic_punctuation`: kein Wert enthält `– — … “ ” „ ✓ ✕`
  - `t_replaces_vars`: `t('de','thinkAltBody',{label:'So 12:00',comment:'Frei'})` enthält `So 12:00`
  - `formatDay`: `{dayOffset:1,hour:17,minute:0}` → de `"morgen"`, en `"tomorrow"`; `{dayOffset:3,...}` → `"Samstag"` / `"Saturday"`; mit `todayOffset:3` → `"heute"` / `"today"`
  - `formatTime`: `{dayOffset:3,hour:13,minute:0}` → `"13:00"` (beide Sprachen, 24-h-Format)
- [ ] **Step 2:** `npx vitest run tests/strings.test.ts tests/format.test.ts` → FAIL (Modul fehlt)
- [ ] **Step 3: Implementieren**
  - Wochentage über `Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-GB', { weekday })` auf `REFERENCE_DATE` (2026-11-04 UTC) + `dayOffset`, mit `timeZone: 'UTC'`.
  - Die Texte decken alle Panels aus Spec 6.2, die Statuschip-Varianten, den Gestenhinweis, die Buttons (Ja/Nein, OK, Verstanden, AR starten) und die Sprachausgabe ab.
- [ ] **Step 4:** Tests PASS
- [ ] **Step 5:** Commit `feat: DE/EN-Texte und Zeitformatierung`

### Task 3: Szenario-Daten

**Files:** Create `src/scenario/types.ts`, `src/scenario/cafe.ts`, `src/scenario/time.ts`; Test `tests/scenario.test.ts`

**Interfaces – Produces:**
- `type Localized = Record<Lang, string>`
- `interface Slot { dayOffset: number; hour: number; minute: number }`
- `interface Proposal { id: string; slot: Slot; label?: Localized; comment: Localized }`. `label` fehlt bei Vorlagen (wird aus `slot` formatiert); Freitext setzt `label` in beiden Sprachen auf den eingegebenen Text.
- `interface Scenario { id: 'cafe'; source: 'gespraech' | 'plakat' | 'email' | 'whatsapp'; title: Localized; partner: string; initialProposal: Proposal; busyTomorrow: Array<[number, number]>; agentCounter: Proposal; alternatives: Proposal[]; freeTextComment: Localized; negotiation: { candidates: string[]; result: { place: string; food: Localized; budget: Localized }; }; route: { from: Localized; to: string; walkMinutes: number; bufferMinutes: number } }`
- `const cafeScenario: Scenario`, Werte exakt aus Spec 4.5:
  - `initialProposal`: dayOffset 1, 17:00
  - `busyTomorrow`: `[[7,16]]`
  - `agentCounter`: dayOffset 3, 13:00
  - Alternativen: `original` d1 17:00, `sun-12` d4 12:00, `fri-19` d2 19:00
  - Restaurant-Kandidaten: `['Pizza Roma','Sushi Go','Thai Lotus']`
  - Route: Wegzeit 12 min, Puffer 3 min
- `function departureTime(s: Scenario, slot: Slot): Slot`, `function timeSkipTime(slot: Slot): Slot`, `function minutesBetween(a: Slot, b: Slot): number`
- `function freeTextProposal(text: string, slot: Slot, s: Scenario): Proposal` (id `free`)

- [ ] **Step 1: Failing tests**
  - `departureTime(cafe, {3,13,0})` → `{3,12,45}`
  - `timeSkipTime({3,13,0})` → `{3,12,30}`
  - `minutesBetween(timeSkipTime(x), departureTime(cafe,x)) === 15` für alle Alternativen und den Gegenvorschlag
  - `timeSkipTime({4,0,15})` → `{3,23,45}` (Tageswechsel)
  - `freeTextProposal('Kino?', {2,20,0}, cafe).label.de === 'Kino?'`
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS. **Step 5:** Commit `feat: Café-Szenario als Daten`

### Task 4: Flow-Automat

**Files:** Create `src/flow/flow-machine.ts`; Test `tests/flow-machine.test.ts`

**Interfaces:**
- Consumes: `Proposal`, `Scenario`, `Lang`
- Produces:
  - `type Phase = 'idle'|'listening'|'detect'|'think'|'listenAgain'|'negotiate'|'negotiateConfirm'|'summary'|'waitDay'|'reminder'|'done'`
  - `type AnswerVia = 'gesture'|'button'|'moderator'`
  - `type FlowInput = {type:'startSession'} | {type:'triggerProposal'} | {type:'submitAlternative'; proposal: Proposal} | {type:'answer'; answer:'yes'|'no'; via: AnswerVia} | {type:'timerElapsed'} | {type:'timeSkip'} | {type:'forceNext'} | {type:'reset'}`
  - `interface FlowState { phase: Phase; proposal: Proposal | null; confirmed: Proposal | null; rejections: number; questionSeq: number }`. `questionSeq` steigt bei jedem Betreten einer Phase mit offener Frage.
  - `const initialFlowState: FlowState`
  - `function transition(state: FlowState, input: FlowInput, scenario: Scenario): FlowState | null` (`null` = abgelehnt, Zustand unverändert)
  - `function questionKind(phase: Phase): 'yesno' | 'ackOnly' | null` (`think`/`negotiateConfirm` → `'yesno'`, `summary`/`reminder` → `'ackOnly'`)
  - `const PHASE_TIMERS: Partial<Record<Phase, number>> = { detect: 2500, negotiate: 3000, summary: 15000 }`

Übergänge exakt wie Spec 5.2:
- `detect` → `think` setzt `proposal = scenario.agentCounter`.
- `think` + yes → `negotiate`, `confirmed = proposal`.
- `submitAlternative` → `think` mit neuem `proposal`.
- `answer no` → `listenAgain`, `rejections++`.
- `ackOnly`-Phasen akzeptieren nur `yes`.
- `forceNext` = Ja-Pfad (`think` → `negotiate`, `listenAgain` → `think` mit `agentCounter`, `listening` → `detect`, `waitDay` → `reminder`, Timer-Phasen → Folgephase).
- `reset` ist aus jeder Phase erlaubt → `initialFlowState`.

- [ ] **Step 1: Failing tests** (Namen = Assertions):
  - `happy_path_reaches_done`: Sequenz start, trigger, timer, yes, timer, yes, timer, timeSkip, yes → Phasen in Spec-Reihenfolge, Endphase `done`, `confirmed.id === 'counter'`
  - `no_then_alternative_loops_back_to_think`: no, submit(`sun-12`) → `think`, `proposal.id === 'sun-12'`, `rejections === 1`; zweimal hintereinander → `rejections === 2`
  - `negotiate_confirm_no_goes_to_listen_again`
  - `answer_is_accepted_once_per_question`: nach `yes` in `think` liefert ein zweites `yes` `null` (Phase ist bereits `negotiate`)
  - `ack_phases_reject_no`: `summary` + no → `null`
  - `rejects_commands_not_allowed_in_phase`: `timeSkip` in `think` → `null`; `triggerProposal` in `think` → `null`; `submitAlternative` in `think` → `null`
  - `force_next_from_every_phase`: aus jeder Phase außer `idle`/`done` liefert `forceNext` eine Folgephase ungleich der aktuellen
  - `reset_from_any_phase_returns_initial`
  - `confirmed_follows_last_accepted_proposal`: no → `fri-19` → yes → `confirmed.id === 'fri-19'`
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren (`switch` über `state.phase`, darin über `input.type`). **Step 4:** PASS. **Step 5:** Commit `feat: Flow-Automat`

### Task 5: Kopfgesten-Detector

**Files:** Create `src/gestures/head-gesture-detector.ts`; Test `tests/head-gesture-detector.test.ts`

**Interfaces – Produces:**
- `type Sensitivity = 'low'|'medium'|'high'`
- `interface Thresholds { nodMinDeg: number; shakeMinDeg: number; nodWindowMs: number; shakeWindowMs: number; crossAxisMaxDeg: number }`
- `const THRESHOLDS: Record<Sensitivity, Thresholds>` (Werte exakt Spec 7.1)
- `interface GestureResult { kind: 'nod'|'shake'; amplitudeDeg: number; durationMs: number }`
- `class HeadGestureDetector { constructor(t: Thresholds); setThresholds(t: Thresholds): void; reset(): void; push(timeMs: number, pitchDeg: number, yawDeg: number): GestureResult | null }`
- Konvention: `pitchDeg` positiv = Blick nach oben; `yawDeg` positiv = nach links.

**Algorithmus** (vorallokierte Ringpuffer mit 256 Einträgen, Samples älter als `max(window)` verwerfen):
- **Nicken:** Im Fenster `nodWindowMs` ist `p0` das älteste Sample und `pMin` das Minimum. Treffer, wenn `p0 − pMin ≥ nodMinDeg`, das Minimum zeitlich vor dem neuesten Sample liegt, `pLatest − pMin ≥ nodMinDeg/2` und `yawRange < crossAxisMaxDeg`. Amplitude = `p0 − pMin`.
- **Kopfschütteln:** Yaw-Segmente mit Hysterese `shakeMinDeg` zählen. Ein neues Extremum gilt, wenn sich der Yaw um mindestens `shakeMinDeg` vom letzten Extremum in Gegenrichtung entfernt. Treffer bei ≥ 3 Segmenten (also 2 Richtungswechsel) innerhalb von `shakeWindowMs` und `pitchRange < crossAxisMaxDeg`.
- Nach einem Treffer `reset()`.

- [ ] **Step 1: Failing tests.** Hilfsfunktion `feed(det, fn, ms, hz=72)`.
  - `detects_clear_nod`: Pitch 0 → −12 → 0 in 600 ms, Yaw 0 → `kind 'nod'`, `amplitudeDeg ≈ 12 (±1)`
  - `detects_clear_shake`: Yaw-Sinus ±15°, 2 Halbperioden à 350 ms → `'shake'`
  - `ignores_small_nod_on_medium`: Pitch −5° → `null`; mit `high` → `'nod'`
  - `ignores_single_look_around`: Yaw 0 → 40° → bleibt → `null`
  - `ignores_jitter`: Rauschen ±2° für 3 s → `null`
  - `ignores_diagonal`: Pitch −12° und Yaw ±12° gleichzeitig → `null`
  - `ignores_slow_nod_outside_window`: Pitch-Kurve über 2500 ms → `null`
  - `low_requires_bigger_nod`: −10° mit `low` → `null`
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS. **Step 5:** Commit `feat: Kopfgesten-Erkennung`

### Task 6: Nachrichten, Log-Auswertung, Relay-Plugin, Bridge

**Files:**
- Create: `src/net/messages.ts`, `src/net/log-tools.ts`, `src/net/bridge.ts`, `server/termini-relay-plugin.ts`
- Modify: `vite.config.ts` (Plugin `terminiRelay()` nach `iwsdkDev()`; `build.rollupOptions.input` um `moderator: './moderator.html'`)
- Test: `tests/log-tools.test.ts`, `tests/bridge.test.ts`

**Interfaces – Produces:**
- `messages.ts`:
  - `type Command = {type:'startSession'; participantId: string; lang: Lang} | {type:'setLang'; lang: Lang} | {type:'triggerProposal'} | {type:'submitAlternative'; presetId: string} | {type:'submitFreeText'; text: string; slot: Slot} | {type:'timeSkip'} | {type:'forceNext'} | {type:'setSensitivity'; level: Sensitivity} | {type:'reset'}`
  - `interface StateMsg { sessionId: string | null; participantId: string | null; phase: Phase; proposalLabel: string | null; lang: Lang; sensitivity: Sensitivity; xrActive: boolean; lastGesture: { kind: string; amplitudeDeg: number; atMs: number } | null }`
  - `interface LogEvent { t: number; iso: string; session: string; participant: string; lang: Lang; phase: Phase; type: LogType; data: Record<string, unknown> }` mit `LogType` als Union aus Spec 9.2
  - Event-Namen: `EV_COMMAND = 'termini:command'`, `EV_STATE = 'termini:state'`, `EV_LOG = 'termini:log'`, `EV_HELLO = 'termini:hello'`, `EV_EXPORT = 'termini:export'`, `EV_SUMMARY = 'termini:summary'`
- `log-tools.ts`:
  - `toCsv(events: LogEvent[]): string`. Spalten: `t,iso,session,participant,lang,phase,type,data`. `data` als JSON, CSV-quoted mit verdoppelten `"`.
  - `summarize(events: LogEvent[]): SessionSummary`, mit `SessionSummary = { totalMs: number; msToFirstDecision: number | null; rejections: number; decisionsByVia: Record<AnswerVia, number>; ignoredGestures: number; forcedSteps: number }`
  - `sessionId(participantId: string, d: Date): string` → `"P01-20261103-1420"`, ID auf `[A-Za-z0-9_-]` bereinigt
- `bridge.ts`:
  - `class Bridge { constructor(hot: HotLike); onCommand(cb: (c: Command) => void): () => void; sendState(s: StateMsg): void; log(e: LogEvent): void; readonly connected: boolean }`
  - `HotLike = { send(ev: string, data?: unknown): void; on(ev: string, cb: (d: any) => void): void }`
  - Zustandsverwaltung: `'vite:ws:disconnect'` → `connected = false`, Logs puffern (max. 200, älteste verwerfen). `'vite:ws:connect'` → Puffer senden, letzten State erneut senden. `EV_HELLO` von anderer Seite → letzten State erneut senden.
- Plugin `terminiRelay(opts?: { logDir?: string }): Plugin` (Vite):
  - In `configureServer`: `server.ws.on(EV_COMMAND)` → an alle weiterleiten; `EV_STATE` → speichern und weiterleiten; `EV_HELLO` → weiterleiten und gespeicherten State an den Absender schicken.
  - `EV_LOG` → per `appendFile` an `logs/<session>.jsonl` anhängen, im Speicher pro Session sammeln, weiterleiten. Bei `type === 'session_end'` oder `EV_EXPORT`: CSV schreiben und `EV_SUMMARY {session, path, summary}` senden.

- [ ] **Step 1: Failing tests**
  - `csv_escapes_quotes_and_commas`
  - `summarize_counts`: 2× `decision no`, 1× `decision yes via gesture`, 1× `gesture_ignored`, 1× `moderator forceNext` → `rejections 2`, `decisionsByVia.gesture 1`, `ignoredGestures 1`, `forcedSteps 1`
  - `summarize_first_decision_from_detect`: `msToFirstDecision` = t(erste `decision`) − t(`phase_enter detect`)
  - `session_id_format`
  - `buffers_logs_while_disconnected`: Fake-Hot, disconnect, 205 Logs, connect → genau 200 gesendet, das erste mit Index 5
  - `resends_state_on_hello`
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5:** Typecheck PASS; Commit `feat: Relay-Plugin, Bridge, Log-Auswertung`

### Task 7: Overlay-Infrastruktur (Follow, Blick-Gate, Audio)

**Files:**
- Create: `src/overlays/follow-math.ts`, `src/overlays/overlay-components.ts`, `src/overlays/lazy-follow-system.ts`, `src/gestures/gate.ts`, `src/audio/speech.ts`
- Modify: `src/components.ts`
- Test: `tests/follow-math.test.ts`, `tests/gate.test.ts`

**Interfaces – Produces:**
- `follow-math.ts`:
  - `function followTarget(headPos: {x,y,z}, headYawRad: number, distance: number, elevationDeg: number, out: {x,y,z}): void` (Position vor dem Kopf, nur Yaw berücksichtigt)
  - `function yawDeltaDeg(a: number, b: number): number` (kürzester Winkel, −180..180)
- `overlay-components.ts`: `LazyFollow = createComponent('LazyFollow', { distance: Float32 = 1.1, elevationDeg: Float32 = -15, deadzoneDeg: Float32 = 12, speed: Float32 = 4 })`
- `lazy-follow-system.ts`: `LazyFollowSystem`. Liest `player.head` (Weltposition und Yaw), hält pro Entität einen Ziel-Yaw. Nur wenn `|yawDelta| > deadzoneDeg`, wandert der Ziel-Yaw zum Kopf-Yaw. Position und Rotation werden geglättet (`1 − exp(−speed·dt)`), das Panel schaut zum Kopf (`rotation.y = atan2(dx, dz)`). Vektoren als Klassenfelder.
- `gate.ts`:
  - `function angleToCardDeg(headPos, headForward, cardPos): number`
  - `const CARD_VIEW_MAX_DEG = 12`
  - `function gestureGate(p: { kind: 'nod'|'shake'; question: 'yesno'|'ackOnly'|null; msSinceShown: number; angleDeg: number }): { ok: true } | { ok: false; reason: 'noQuestion'|'tooEarly'|'notLooking'|'shakeNotAllowed' }`
- `speech.ts`: `function speak(text: string, lang: Lang): boolean` (`false`, wenn `speechSynthesis` fehlt oder keine Stimme mit passendem `lang`-Präfix vorhanden ist)

- [ ] **Step 1: Failing tests**
  - `followTarget`: Kopf bei (0, 1.6, 0), Yaw 0 → Ziel (0, 1.6 − 1.1·sin15°, −1.1·cos15°) ±0.001; Yaw 90° → x < 0
  - `yawDeltaDeg(170, −170) === −20`
  - `gestureGate`: `question null` → `noQuestion`; `msSinceShown 300` → `tooEarly`; Winkel 15 → `notLooking`; `shake` bei `ackOnly` → `shakeNotAllowed`; Nicken bei Winkel 5, 800 ms, `yesno` → `ok`
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS. **Step 5:** Commit `feat: Kopffolgen, Blick-Gate, Sprachausgabe`

### Task 8: UIKitML-Panels

Vor dem Authoring `.claude/skills/iwsdk-ui/SKILL.md` (Verify-Loop) befolgen.

**Files:**
- Create in `public/ui/`: `status-chip`, `card-detect`, `card-think`, `card-listen`, `card-negotiate`, `card-summary`, `card-reminder`, `time-banner`, `gesture-feedback`, `start` (jeweils `.uikitml`)
- Modify: `src/assets.ts` (je Panel ein `AssetType.UIKitML`-Eintrag, Manifest-ID = Dateiname ohne Endung; `chime` als `AssetType.Audio`)

**Element-IDs (von Task 9 benutzt; jede Textstelle trägt eine ID, die Texte setzt der Code):**
- `status-chip`: `chip-root`, `chip-text`
- `card-detect`: `detect-title`, `detect-time`, `detect-status`
- `card-think`: `think-eyebrow`, `think-title`, `think-body`, `load-label`, `load-h7` … `load-h21` (15 Zellen), `think-hint`, `btn-yes`, `btn-yes-label`, `btn-no`, `btn-no-label`
- `card-listen`: `listen-title`, `listen-body`, `listen-mic`
- `card-negotiate`: `neg-label`, `neg-pill`, `neg-agent-m`, `neg-agent-t`, `neg-result` (Container), `shared-title`, `shared-time`, `shared-food`, `shared-budget`, `private-title`, `private-body`, `neg-buttons` (Container), `btn-yes`, `btn-yes-label`, `btn-no`, `btn-no-label`
- `card-summary`: `sum-done`, `sum-title`, `sum-when`, `map-r0c0` … `map-r4c6` (7×5-Raster), `map-from`, `map-to`, `sum-route`, `btn-ok`, `btn-ok-label`
- `card-reminder`: `rem-when`, `rem-title`, `rem-go`, `rem-bar-fill`, `btn-ack`, `btn-ack-label`
- `time-banner`: `banner-text`
- `gesture-feedback`: `fb-yes`, `fb-no` (Lucide `Check` / `X`)
- `start`: `start-title`, `btn-start`, `btn-start-label`

**Gestaltung:**
- Kartenbreite 40 cm, Statuschip 18 cm.
- Dunkle Fläche `#16181d`; Agent-Rand blau `#3b82f6`; Hinweis-Rand und Eyebrow orange `#f59e0b`; Privat-Bereich gestrichelt → ersatzweise Rand `#6b7280` plus Lucide `Lock` (gestrichelte Ränder sind in UIKit nicht verifiziert).
- Schrift: Titel 3.2, Text 2.4, Hinweis 2.

- [ ] **Step 1:** Alle Panels schreiben und registrieren.
- [ ] **Step 2:** `npx @iwsdk/cli ui assets --raw` listet alle 10. Je ein `ui render-preview` nach `artifacts/`; zu einem Kontaktbogen `artifacts/ui-runtime-review.jpg` zusammenfassen und einmal ansehen. Umlaute (`ä ö ü ß`) und `€` müssen sichtbar sein, sonst `EUR` verwenden.
- [ ] **Step 3:** Commit `feat: UIKitML-Overlays`

### Task 9: Laufzeit-Verdrahtung (Overlay-, Gesten-, Flow-System)

**Files:**
- Create: `src/overlays/overlay-system.ts`, `src/gestures/head-gesture-system.ts`, `src/flow/flow-system.ts`, `src/app-state.ts`
- Modify: `src/index.ts`

**Interfaces:**
- `app-state.ts`: `interface AppState { lang: Lang; sensitivity: Sensitivity; participantId: string | null; sessionId: string | null; sessionStartMs: number }` und `const appState: AppState` (Modul-Singleton, nur Brille)
- `OverlaySystem` (createSystem):
  - `show(phase: Phase, flow: FlowState): void`
  - `showFeedback(answer: 'yes'|'no'): Promise<void>` (500 ms)
  - `relocalize(): void` (Texte der sichtbaren Karte neu setzen)
  - `activeCard(): { object3D: Object3D; shownAtMs: number } | null`
  - `onButton(cb: (id: 'yes'|'no'|'ok'|'ack'|'start') => void): () => void`
  - Instanziert in `init` (async) alle Panels über `world.assets.instantiate<UIKitMLAsset>(id)` → `createTransformEntity` mit `LazyFollow` (Karten: 1.1 m, −15°; Chip: 1.3 m, +18°; Banner: 1.2 m, +8°) und `RayInteractable`.
  - Unsichtbare Panels: `object3D.visible = false` und `RayInteractable` entfernt.
  - Steuert die `negotiate`-Animation: Pille wechselt alle 700 ms, nach 3000 ms Ergebnis einblenden und Buttons zeigen, wenn die Phase `negotiateConfirm` ist.
- `HeadGestureSystem`:
  - `onGesture(cb: (g: GestureResult & { angleDeg: number }) => void): () => void`
  - Liest `player.head`, Euler in Reihenfolge `'YXZ'` (Pitch = `x`, Yaw = `y`, in Grad) und speist den Detector. Der Detector wird bei jedem neuen `questionSeq` zurückgesetzt.
- `FlowSystem`:
  - Hält `FlowState` und wendet `transition` an.
  - Phase betreten: `PHASE_TIMERS` starten; Chime bei `summary` und `reminder`; `speak(t(lang,'reminderSpeech'))` bei `reminder` (sonst Log `tts_unavailable`); `phase_exit` / `phase_enter` loggen; `bridge.sendState`; `overlay.show`.
  - Gesten laufen durch `gestureGate`: bei `ok` → `answer` mit `via: 'gesture'` + Feedback, sonst `gesture_ignored` loggen.
  - Buttons → `answer` mit `via: 'button'`.
  - Befehle aus der Bridge → `FlowInput`. `setLang` / `setSensitivity` direkt in `appState`, mit Log; abgelehnte Befehle → `command_rejected`.
  - `xr_start` / `xr_end` über `world.visibilityState`.
- `index.ts`: nach `World.create` `Bridge` mit `import.meta.hot` erzeugen (ohne `hot`: Warnung in der Konsole, Offline-Modus) und die Systeme in der Reihenfolge LazyFollow, Overlay, HeadGesture, Flow registrieren.

- [ ] **Step 1:** Implementieren. **Step 2:** `npm run typecheck` und `npx vitest run` → PASS. **Step 3:** Commit `feat: Laufzeit-Verdrahtung`

### Task 10: Moderator-Seite und End-to-End-Verifikation

**Files:** Create `moderator.html`, `moderator/moderator.ts`, `moderator/moderator.css`

**Interfaces:**
- Consumes: `Command`, `StateMsg`, `EV_*`, `cafeScenario.alternatives`, `formatDayShort`, `formatTime`, `SessionSummary`
- Seite nach Spec 8:
  - **Kopfzeile:** ID, DE/EN, Empfindlichkeit, Verbindungsstatus. Verbindung gilt als „getrennt“, wenn seit 5 s kein `EV_STATE` kam; die Brille sendet alle 2 s einen Heartbeat-State.
  - **Live-Status**
  - **Aktions-Buttons**, nach `phase` aktiviert über eine Tabelle `ENABLED: Record<Phase, CommandType[]>`
  - **Freitext:** Text, Tag (Do/Fr/Sa/So = dayOffset 1–4), Uhrzeit
  - **Log-Liste:** letzte 15 Ereignisse
  - **Zusammenfassung:** nach `EV_SUMMARY`
- UI-Sprache der Moderator-Seite: Deutsch (nur für die Testleitung).

- [ ] **Step 1:** Implementieren; `npm run typecheck` PASS.
- [ ] **Step 2:** `npm run dev` (verwaltetes Browserfenster, headed wie vom Projekt vorgesehen). `https://localhost:8081/moderator.html` im Browser-Pane öffnen.
- [ ] **Step 3: Szenario A (Happy Path, DE)** im Emulator: XR betreten (`npx @iwsdk/cli xr enter` o. ä.), Session starten, Tom schlägt vor, Ja per Button-Klick (`xr look-at` + `xr select`), Absprechen Ja, OK, Zeitsprung, Verstanden. Erwartet: Phase pro Schritt wie Spec 5.2, Runtime-Screenshot je Phase in `artifacts/`, `logs/*.jsonl` enthält `session_start` … `session_end`, CSV existiert.
- [ ] **Step 4: Szenario B (Nein-Schleife, EN):** Sprache EN, Nein, Freitext „Cinema?“ Fr 20:00, Ja … Erwartet: englische Texte sichtbar, `confirmed` = Freitext, die Endübersicht zeigt „Friday“ bzw. „20:00“, Losgehzeit 19:45.
- [ ] **Step 5: Szenario C (Guards):** `timeSkip` in `think` → `command_rejected` im Log; Reset aus `negotiate` → `idle`; Moderator-Reload mitten im Ablauf → Status wird sofort angezeigt.
- [ ] **Step 6:** Kopfgesten im Emulator: Kopfpose per CLI in einer Nick-Kurve setzen, falls die CLI das hergibt; sonst als „nur am Gerät prüfbar“ vermerken.
- [ ] **Step 7:** `npm run build` PASS (moderator.html im `dist/`).
- [ ] **Step 8:** README-Abschnitt „Testaufbau“ (Spec 3 + Zertifikat) ersetzen.
- [ ] **Step 9:** Commit `feat: Moderator-Seite`; `git push` auf `Bastian_Test`.
