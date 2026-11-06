import type { StateMsg } from '../src/net/messages.js';

/** Headset pages send a state heartbeat every 2 s; older entries count as gone. */
export const HEADSET_STALE_MS = 5000;

export interface HeadsetEntry {
  key: string;
  state: StateMsg;
  seenAt: number;
}

/**
 * Which headset page moderator commands go to. `npm run dev` also opens the
 * emulator window, so two app pages can be connected: route to the only live
 * page, or to the only page in AR; otherwise refuse to guess (target null).
 */
export function chooseHeadset(
  entries: HeadsetEntry[],
  now: number,
): { target: string | null; count: number } {
  const live = entries.filter((e) => now - e.seenAt <= HEADSET_STALE_MS);
  if (live.length === 1) return { target: live[0].key, count: 1 };
  const inXr = live.filter((e) => e.state.xrActive);
  return { target: inXr.length === 1 ? inXr[0].key : null, count: live.length };
}
