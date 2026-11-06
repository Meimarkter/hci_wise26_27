import { describe, expect, it } from 'vitest';
import { Bridge, type HotLike } from '../src/net/bridge';
import { EV_COMMAND, EV_HELLO, EV_LOG, EV_STATE, type LogEvent, type StateMsg } from '../src/net/messages';

class FakeHot implements HotLike {
  sent: Array<[string, unknown]> = [];
  private handlers = new Map<string, Array<(d: unknown) => void>>();
  send(ev: string, data?: unknown) {
    this.sent.push([ev, data]);
  }
  on(ev: string, cb: (d: any) => void) {
    this.handlers.set(ev, [...(this.handlers.get(ev) ?? []), cb]);
  }
  emit(ev: string, data?: unknown) {
    for (const cb of this.handlers.get(ev) ?? []) cb(data);
  }
}

const log = (i: number): LogEvent => ({
  t: i, iso: '', session: 's', participant: 'p', lang: 'de', phase: 'idle', type: 'button', data: { i },
});
const state: StateMsg = {
  sessionId: null, participantId: null, phase: 'idle', proposalLabel: null, lang: 'de',
  sensitivity: 'medium', xrActive: false, lastGesture: null,
};

describe('bridge', () => {
  it('buffers_logs_while_disconnected', () => {
    const hot = new FakeHot();
    const bridge = new Bridge(hot);
    hot.emit('vite:ws:disconnect');
    expect(bridge.connected).toBe(false);
    for (let i = 0; i < 205; i++) bridge.log(log(i));
    expect(hot.sent.filter(([e]) => e === EV_LOG)).toHaveLength(0);
    hot.emit('vite:ws:connect');
    const logs = hot.sent.filter(([e]) => e === EV_LOG).map(([, d]) => d as LogEvent);
    expect(logs).toHaveLength(200);
    expect(logs[0].data.i).toBe(5);
  });

  it('sends_logs_directly_when_connected', () => {
    const hot = new FakeHot();
    new Bridge(hot).log(log(1));
    expect(hot.sent).toEqual([[EV_LOG, log(1)]]);
  });

  it('resends_state_on_hello_and_reconnect', () => {
    const hot = new FakeHot();
    const bridge = new Bridge(hot);
    bridge.sendState(state);
    hot.sent = [];
    hot.emit(EV_HELLO);
    expect(hot.sent).toEqual([[EV_STATE, state]]);
    hot.sent = [];
    hot.emit('vite:ws:disconnect');
    hot.emit('vite:ws:connect');
    expect(hot.sent).toEqual([[EV_STATE, state]]);
  });

  it('delivers_commands_and_unsubscribes', () => {
    const hot = new FakeHot();
    const bridge = new Bridge(hot);
    const got: unknown[] = [];
    const off = bridge.onCommand((c) => got.push(c));
    hot.emit(EV_COMMAND, { type: 'timeSkip' });
    off();
    hot.emit(EV_COMMAND, { type: 'reset' });
    expect(got).toEqual([{ type: 'timeSkip' }]);
  });
});
