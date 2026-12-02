import type { HotLike } from './bridge.js';

/**
 * Transport for static hosting (GitHub Pages, `npm run build`), where there is
 * no dev server and no HMR WebSocket: the app and the moderator page talk over
 * a BroadcastChannel instead. It only reaches tabs of the same browser on the
 * same origin, which is enough for trying the flow on one laptop. Lab tests
 * with the Quest keep using the dev-server relay.
 */
export const CHANNEL_NAME = 'termini';

export interface Envelope {
  event: string;
  data?: unknown;
  /** Page id of the sender. */
  from: string;
  /** Page id of the recipient; omitted = every page. */
  to?: string;
}

/** The part of a BroadcastChannel the transport needs; faked in tests. */
export interface PortLike {
  post(msg: Envelope): void;
  listen(cb: (msg: Envelope) => void): void;
}

/** Null where the browser has no BroadcastChannel. */
export function openPort(name = CHANNEL_NAME): PortLike | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  const channel = new BroadcastChannel(name);
  return {
    post: (msg) => channel.postMessage(msg),
    listen: (cb) => channel.addEventListener('message', (e: MessageEvent<Envelope>) => cb(e.data)),
  };
}

export const newPageId = (): string => Math.random().toString(36).slice(2, 10);

/** Event name -> callbacks, the `on` half of a HotLike. */
export class Listeners {
  private readonly map = new Map<string, Set<(data: any) => void>>();

  on(event: string, cb: (data: any) => void): void {
    const set = this.map.get(event) ?? new Set();
    set.add(cb);
    this.map.set(event, set);
  }

  emit(event: string, data?: unknown): void {
    for (const cb of this.map.get(event) ?? []) cb(data);
  }
}

/**
 * App (headset) side: looks like `import.meta.hot`, so the Bridge works
 * unchanged. Hears broadcasts and messages addressed to this page.
 */
export function headsetHot(port: PortLike, id = newPageId()): HotLike {
  const listeners = new Listeners();
  port.listen((msg) => {
    if (msg.from === id || (msg.to != null && msg.to !== id)) return;
    listeners.emit(msg.event, msg.data);
  });
  return {
    send: (event, data) => port.post({ event, data, from: id }),
    on: (event, cb) => listeners.on(event, cb),
  };
}
