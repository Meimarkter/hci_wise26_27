import { type Command, EV_COMMAND, EV_HELLO, EV_LOG, EV_STATE, type LogEvent, type StateMsg } from './messages.js';

/** The part of `import.meta.hot` the bridge needs; faked in tests. */
export interface HotLike {
  send(event: string, data?: unknown): void;
  on(event: string, cb: (data: any) => void): void;
}

const MAX_BUFFERED_LOGS = 200;

/** Headset side of the headset <-> moderator connection. */
export class Bridge {
  private isConnected = true;
  private lastState: StateMsg | null = null;
  private readonly pendingLogs: LogEvent[] = [];
  private readonly commandListeners = new Set<(c: Command) => void>();

  constructor(private readonly hot: HotLike) {
    hot.on(EV_COMMAND, (c: Command) => {
      for (const cb of this.commandListeners) cb(c);
    });
    hot.on(EV_HELLO, () => this.resendState());
    hot.on('vite:ws:disconnect', () => {
      this.isConnected = false;
    });
    hot.on('vite:ws:connect', () => {
      this.isConnected = true;
      for (const e of this.pendingLogs.splice(0)) hot.send(EV_LOG, e);
      this.resendState();
    });
  }

  get connected(): boolean {
    return this.isConnected;
  }

  onCommand(cb: (c: Command) => void): () => void {
    this.commandListeners.add(cb);
    return () => this.commandListeners.delete(cb);
  }

  sendState(state: StateMsg): void {
    this.lastState = state;
    if (this.isConnected) this.hot.send(EV_STATE, state);
  }

  log(event: LogEvent): void {
    if (this.isConnected) {
      this.hot.send(EV_LOG, event);
      return;
    }
    this.pendingLogs.push(event);
    if (this.pendingLogs.length > MAX_BUFFERED_LOGS) this.pendingLogs.shift();
  }

  private resendState(): void {
    if (this.lastState != null && this.isConnected) this.hot.send(EV_STATE, this.lastState);
  }
}
