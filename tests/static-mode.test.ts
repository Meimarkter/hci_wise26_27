import { describe, expect, it } from 'vitest';
import { type Download, staticRelayHot } from '../moderator/static-relay';
import { Bridge } from '../src/net/bridge';
import { type Envelope, type PortLike, headsetHot } from '../src/net/channel';
import {
  type Command,
  EV_COMMAND,
  EV_EXPORT,
  EV_HELLO,
  EV_LOG,
  EV_STATE,
  EV_SUMMARY,
  type LogEvent,
  type StateMsg,
  type SummaryMsg,
} from '../src/net/messages';

/** In-memory BroadcastChannel: delivers to every other port, never back to the sender. */
function bus() {
  const listeners: Array<(m: Envelope) => void> = [];
  return (): PortLike => {
    let own: ((m: Envelope) => void) | null = null;
    return {
      post: (m) => {
        for (const l of listeners) if (l !== own) l(structuredClone(m));
      },
      listen: (cb) => {
        own = cb;
        listeners.push(cb);
      },
    };
  };
}

const last = <T>(items: T[]): T | undefined => items[items.length - 1];
const state = (patch: Partial<StateMsg> = {}): StateMsg => ({
  sessionId: null, participantId: null, phase: 'idle', proposalLabel: null, lang: 'de',
  sensitivity: 'medium', xrActive: false, lastGesture: null, ...patch,
});
const log = (type: LogEvent['type'], t: number, data: Record<string, unknown> = {}): LogEvent => ({
  t, iso: '', session: 'P01-20261202-1800', participant: 'P01', lang: 'de', phase: 'think', type, data,
});

function setup() {
  const port = bus();
  const downloads: Array<[string, string]> = [];
  const download: Download = (name, content) => downloads.push([name, content]);
  let clock = 1000;
  const deferred: Array<() => void> = [];
  const moderator = staticRelayHot(port(), download, () => clock, (fn) => deferred.push(fn));
  const flush = () => deferred.splice(0).forEach((fn) => fn());
  const states: StateMsg[] = [];
  const logs: LogEvent[] = [];
  const summaries: SummaryMsg[] = [];
  moderator.on(EV_STATE, (s: StateMsg) => states.push(s));
  moderator.on(EV_LOG, (e: LogEvent) => logs.push(e));
  moderator.on(EV_SUMMARY, (m: SummaryMsg) => summaries.push(m));
  const app = () => {
    const bridge = new Bridge(headsetHot(port()));
    const commands: Command[] = [];
    bridge.onCommand((c) => commands.push(c));
    return { bridge, commands };
  };
  return { moderator, app, states, logs, summaries, downloads, flush, tick: (ms: number) => (clock += ms) };
}

describe('static mode (BroadcastChannel)', () => {
  it('routes_commands_to_the_only_app_page_and_forwards_its_state', () => {
    const { moderator, app, states } = setup();
    const a = app();
    a.bridge.sendState(state({ phase: 'listening' }));
    expect(last(states)).toMatchObject({ phase: 'listening', headsets: { count: 1, controlled: true } });

    moderator.send(EV_COMMAND, { type: 'triggerProposal' });
    expect(a.commands).toEqual([{ type: 'triggerProposal' }]);
  });

  it('with_two_app_pages_controls_only_the_one_in_ar', () => {
    const { moderator, app, states } = setup();
    const desk = app();
    const ar = app();
    desk.bridge.sendState(state());
    ar.bridge.sendState(state({ xrActive: true }));
    desk.bridge.sendState(state({ phase: 'done' })); // not controlled: not forwarded
    expect(last(states)).toMatchObject({ xrActive: true, headsets: { count: 2, controlled: true } });

    moderator.send(EV_COMMAND, { type: 'timeSkip' });
    expect(ar.commands).toEqual([{ type: 'timeSkip' }]);
    expect(desk.commands).toEqual([]);
  });

  it('drops_commands_when_no_page_is_uniquely_in_ar', () => {
    const { moderator, app, states } = setup();
    const a = app();
    const b = app();
    a.bridge.sendState(state());
    b.bridge.sendState(state());
    expect(last(states)?.headsets).toEqual({ count: 2, controlled: false });

    moderator.send(EV_COMMAND, { type: 'forceNext' });
    expect([...a.commands, ...b.commands]).toEqual([]);
  });

  it('forgets_closed_app_pages_after_the_stale_timeout', () => {
    const { moderator, app, tick } = setup();
    const closed = app();
    const open = app();
    closed.bridge.sendState(state());
    tick(6000);
    open.bridge.sendState(state());

    moderator.send(EV_COMMAND, { type: 'reset' });
    expect(open.commands).toEqual([{ type: 'reset' }]);
  });

  it('hello_returns_the_last_state_and_asks_apps_to_resend', () => {
    const { moderator, app, states } = setup();
    const a = app();
    a.bridge.sendState(state({ phase: 'waitDay' }));
    states.length = 0;

    moderator.send(EV_HELLO, {});
    // once from the relay's cache, once because the app resent on hello
    expect(states.map((s) => s.phase)).toEqual(['waitDay', 'waitDay']);
  });

  it('collects_logs_summarizes_on_session_end_and_downloads_on_export', () => {
    const { moderator, app, logs, summaries, downloads, flush } = setup();
    const a = app();
    a.bridge.sendState(state({ sessionId: 'P01-20261202-1800' }));
    a.bridge.log(log('phase_enter', 0, { phase: 'detect' }));
    a.bridge.log(log('decision', 1500, { answer: 'no', via: 'gesture' }));
    a.bridge.log(log('session_end', 4000, { reason: 'reset' }));
    flush();

    expect(logs).toHaveLength(3);
    expect(summaries).toHaveLength(1);
    expect(summaries[0].summary).toMatchObject({ totalMs: 4000, msToFirstDecision: 1500, rejections: 1 });
    expect(downloads).toEqual([]); // session end alone does not download

    moderator.send(EV_EXPORT, {});
    expect(downloads.map(([name]) => name)).toEqual(['P01-20261202-1800.csv', 'P01-20261202-1800.jsonl']);
    expect(downloads[0][1].split('\n')[0]).toBe('t,iso,session,participant,lang,phase,type,data');
    expect(downloads[1][1].trim().split('\n').map((l) => JSON.parse(l).type)).toEqual([
      'phase_enter', 'decision', 'session_end',
    ]);
    expect(last(summaries)?.note).toContain('Heruntergeladen');
  });

  it('summary_counts_the_decision_logged_right_after_session_end', () => {
    // FlowController logs a moderator "decision" after the transition to done
    // has already logged session_end.
    const { app, summaries, flush } = setup();
    const a = app();
    a.bridge.log(log('session_end', 4000, { reason: 'done' }));
    a.bridge.log(log('decision', 4000, { answer: 'yes', via: 'moderator' }));
    expect(summaries).toEqual([]);

    flush();
    expect(summaries[0].summary.decisionsByVia.moderator).toBe(1);
  });
});
