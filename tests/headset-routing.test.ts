import { describe, expect, it } from 'vitest';
import type { StateMsg } from '../src/net/messages';
import { HEADSET_STALE_MS, chooseHeadset } from '../server/headset-routing';

const state = (xrActive: boolean): StateMsg => ({
  sessionId: null, participantId: null, phase: 'idle', proposalLabel: null, lang: 'de',
  sensitivity: 'medium', xrActive, lastGesture: null,
});

describe('headset routing', () => {
  const now = 100_000;

  it('routes to the only connected headset page', () => {
    expect(chooseHeadset([{ key: 'a', state: state(false), seenAt: now }], now)).toEqual({ target: 'a', count: 1 });
  });

  it('prefers the single page that is in AR (Quest) over the emulator window', () => {
    const entries = [
      { key: 'emulator', state: state(false), seenAt: now },
      { key: 'quest', state: state(true), seenAt: now - 1000 },
    ];
    expect(chooseHeadset(entries, now)).toEqual({ target: 'quest', count: 2 });
  });

  it('refuses to guess between several pages without exactly one in AR', () => {
    const entries = [
      { key: 'a', state: state(false), seenAt: now },
      { key: 'b', state: state(false), seenAt: now },
    ];
    expect(chooseHeadset(entries, now)).toEqual({ target: null, count: 2 });
    const both = entries.map((e) => ({ ...e, state: state(true) }));
    expect(chooseHeadset(both, now)).toEqual({ target: null, count: 2 });
  });

  it('ignores pages whose heartbeat is stale', () => {
    const entries = [
      { key: 'gone', state: state(true), seenAt: now - HEADSET_STALE_MS - 1 },
      { key: 'live', state: state(false), seenAt: now },
    ];
    expect(chooseHeadset(entries, now)).toEqual({ target: 'live', count: 1 });
    expect(chooseHeadset([], now)).toEqual({ target: null, count: 0 });
  });
});
