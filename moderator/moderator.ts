import type { Phase } from '../src/flow/flow-machine.js';
import { proposalLabel } from '../src/flow/labels.js';
import type { Lang } from '../src/i18n/strings.js';
import {
  type Command,
  type CommandType,
  EV_COMMAND,
  EV_EXPORT,
  EV_HELLO,
  EV_LOG,
  EV_STATE,
  EV_SUMMARY,
  type LogEvent,
  type StateMsg,
  type SummaryMsg,
} from '../src/net/messages.js';
import type { HotLike } from '../src/net/bridge.js';
import { openPort } from '../src/net/channel.js';
import { enabledCommands } from '../src/net/moderator-rules.js';
import { cafeScenario } from '../src/scenario/cafe.js';
import { downloadFile, staticRelayHot } from './static-relay.js';

const PHASE_LABELS: Record<Phase, string> = {
  idle: 'Bereit (keine Session)',
  listening: 'Agent hört mit',
  detect: '1 Erkennen',
  think: '2 Mitdenken (Frage offen)',
  listenAgain: 'Nein: hört weiter zu, Gegenvorschlag wählen',
  negotiate: '3 Agents stimmen ab',
  negotiateConfirm: '3 Absprechen (Frage offen)',
  summary: '4 Endübersicht',
  waitDay: 'Termin steht, warten auf Zeitsprung',
  reminder: '5 Erinnerung',
  done: 'Durchlauf beendet',
};
const STALE_MS = 5000;
const MAX_LOG_LINES = 15;

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (el == null) throw new Error(`#${id} missing`);
  return el as T;
};

/** Dev server relay, or (static build, e.g. GitHub Pages) the in-browser relay over BroadcastChannel. */
const staticPort = import.meta.hot == null ? openPort() : null;
const hot: HotLike | undefined = import.meta.hot ?? (staticPort == null ? undefined : staticRelayHot(staticPort, downloadFile));
let lang: Lang = 'de';
let state: StateMsg | null = null;
let lastStateAt = 0;
let sessionStartedAt: number | null = null;

function send(cmd: Command): void {
  hot?.send(EV_COMMAND, cmd);
}

function setLang(next: Lang): void {
  lang = next;
  $('lang-de').classList.toggle('on', lang === 'de');
  $('lang-en').classList.toggle('on', lang === 'en');
}

function commandFor(type: CommandType): Command | null {
  switch (type) {
    case 'startSession':
      return { type, participantId: $<HTMLInputElement>('pid').value.trim() || 'anon', lang };
    case 'submitFreeText': {
      const text = $<HTMLInputElement>('ft-text').value.trim();
      const [hour, minute] = $<HTMLInputElement>('ft-time').value.split(':').map(Number);
      if (text === '' || Number.isNaN(hour)) return null;
      return { type, text, slot: { dayOffset: Number($<HTMLSelectElement>('ft-day').value), hour, minute: minute || 0 } };
    }
    case 'reset':
      return window.confirm('Session beenden und zurücksetzen?') ? { type } : null;
    case 'triggerProposal':
    case 'timeSkip':
    case 'forceNext':
      return { type };
    default:
      return null;
  }
}

function render(): void {
  const connected = state != null && Date.now() - lastStateAt < STALE_MS;
  const pages = state?.headsets?.count ?? 1;
  const controlled = state?.headsets?.controlled ?? true;
  const conn = $('conn');
  conn.textContent = !connected
    ? 'Brille getrennt'
    : controlled
      ? pages > 1 ? `Brille in AR gesteuert (${pages} App-Seiten offen)` : 'Brille verbunden'
      : `${pages} App-Seiten offen: AR in genau einer starten`;
  conn.className = `badge ${connected && controlled ? 'on' : 'off'}`;
  const xr = $('xr');
  xr.textContent = state?.xrActive ? 'AR aktiv' : 'AR inaktiv';
  xr.className = `badge ${state?.xrActive ? 'on' : 'off'}`;

  const phase = state?.phase ?? 'idle';
  $('phase').textContent = state == null ? '-' : PHASE_LABELS[phase];
  $('proposal').textContent = state?.proposalLabel ?? '-';
  const g = state?.lastGesture;
  $('gesture').textContent =
    g == null ? '-' : `${g.kind === 'nod' ? 'Nicken' : 'Kopfschütteln'} (${g.amplitudeDeg}°, ${new Date(g.atMs).toLocaleTimeString('de-DE')})`;
  $('session').textContent = state?.sessionId ?? '-';
  $('elapsed').textContent =
    sessionStartedAt == null ? '-' : `${Math.floor((Date.now() - sessionStartedAt) / 1000)} s`;

  const enabled = new Set(connected && controlled ? enabledCommands(phase) : []);
  for (const btn of document.querySelectorAll<HTMLButtonElement>('button[data-cmd]')) {
    btn.disabled = !enabled.has(btn.dataset.cmd as CommandType);
  }
}

function addLogLine(e: LogEvent): void {
  const li = document.createElement('li');
  const time = new Date(e.iso).toLocaleTimeString('de-DE');
  li.textContent = `${time}  ${e.phase.padEnd(16)} ${e.type}  ${JSON.stringify(e.data)}`;
  const list = $('log');
  list.prepend(li);
  while (list.children.length > MAX_LOG_LINES) list.lastElementChild?.remove();
}

function showSummary(msg: SummaryMsg): void {
  const s = msg.summary;
  const box = $('summary');
  box.hidden = false;
  box.innerHTML = '';
  const rows: Array<[string, string]> = [
    ['Gesamtdauer', `${Math.round(s.totalMs / 1000)} s`],
    ['Bis zur ersten Entscheidung', s.msToFirstDecision == null ? '-' : `${(s.msToFirstDecision / 1000).toFixed(1)} s`],
    ['Ablehnungen', String(s.rejections)],
    ['Entscheidungen Geste / Button / Moderator', `${s.decisionsByVia.gesture} / ${s.decisionsByVia.button} / ${s.decisionsByVia.moderator}`],
    ['Ignorierte Gesten', String(s.ignoredGestures)],
    ['Notfall-Eingriffe', String(s.forcedSteps)],
  ];
  const dl = document.createElement('dl');
  for (const [k, v] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    dl.append(dt, dd);
  }
  box.append(dl);
  $('logpath').textContent = msg.note ?? `${msg.path} (+ .csv)`;
}

function init(): void {
  for (const alt of cafeScenario.alternatives) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.cmd = 'submitAlternative';
    btn.textContent = `${proposalLabel(alt, 'de')} - ${alt.comment.de}`;
    btn.addEventListener('click', () => send({ type: 'submitAlternative', presetId: alt.id }));
    $('alternatives').append(btn);
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('button[data-cmd]')) {
    const type = btn.dataset.cmd as CommandType;
    if (type === 'submitAlternative') continue;
    btn.addEventListener('click', () => {
      const cmd = commandFor(type);
      if (cmd != null) send(cmd);
    });
  }
  $('lang-de').addEventListener('click', () => {
    setLang('de');
    send({ type: 'setLang', lang: 'de' });
  });
  $('lang-en').addEventListener('click', () => {
    setLang('en');
    send({ type: 'setLang', lang: 'en' });
  });
  $<HTMLSelectElement>('sens').addEventListener('change', (e) => {
    send({ type: 'setSensitivity', level: (e.target as HTMLSelectElement).value as 'low' | 'medium' | 'high' });
  });
  $('export').addEventListener('click', () => hot?.send(EV_EXPORT, { session: state?.sessionId ?? undefined }));

  if (hot == null) {
    $('phase').textContent = 'Keine Verbindung zum Dev-Server (npm run dev)';
    return;
  }
  if (staticPort != null) $('static-hint').hidden = false;
  hot.on(EV_STATE, (s: StateMsg) => {
    if (s.sessionId !== state?.sessionId) sessionStartedAt = s.sessionId == null ? null : Date.now();
    state = s;
    lastStateAt = Date.now();
    setLang(s.lang);
    $<HTMLSelectElement>('sens').value = s.sensitivity;
    render();
  });
  hot.on(EV_LOG, (e: LogEvent) => {
    if (e.type === 'session_start') sessionStartedAt = Date.now() - e.t;
    addLogLine(e);
  });
  hot.on(EV_SUMMARY, (msg: SummaryMsg) => showSummary(msg));
  hot.send(EV_HELLO, {});
  setInterval(render, 1000);
  render();
}

init();
