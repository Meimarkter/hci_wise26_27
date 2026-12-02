import { type HeadsetEntry, chooseHeadset } from '../server/headset-routing.js';
import type { HotLike } from '../src/net/bridge.js';
import { Listeners, type PortLike, newPageId } from '../src/net/channel.js';
import { summarize, toCsv } from '../src/net/log-tools.js';
import {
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

export type Download = (fileName: string, content: string, mime: string) => void;

/**
 * The app logs the decision that ends a session right after `session_end`, so
 * the end-of-session summary waits briefly, like the dev server's async write.
 */
const SUMMARY_DELAY_MS = 250;

/**
 * Moderator side of static mode (no dev server, see src/net/channel.ts).
 * Does in the browser what server/termini-relay-plugin.ts does on the dev
 * server: routes commands to the one controlled app page, forwards its state
 * and collects the log. Instead of writing logs/ it offers CSV and JSONL as
 * downloads ("CSV erzeugen"). Logs live only in this tab.
 */
export function staticRelayHot(
  port: PortLike,
  download: Download,
  now: () => number = Date.now,
  later: (fn: () => void) => void = (fn) => setTimeout(fn, SUMMARY_DELAY_MS),
): HotLike {
  const id = newPageId();
  const listeners = new Listeners();
  const headsets = new Map<string, HeadsetEntry>();
  const sessions = new Map<string, LogEvent[]>();
  let lastState: StateMsg | null = null;
  const route = () => chooseHeadset([...headsets.values()], now());

  const exportSession = (session: string, save: boolean): void => {
    const events = sessions.get(session) ?? [];
    const base = safe(session);
    if (save) {
      download(`${base}.csv`, toCsv(events), 'text/csv');
      download(`${base}.jsonl`, events.map((e) => `${JSON.stringify(e)}\n`).join(''), 'application/x-ndjson');
    }
    const msg: SummaryMsg = {
      session,
      path: `${base}.jsonl`,
      summary: summarize(events),
      note: save
        ? `Heruntergeladen: ${base}.csv und ${base}.jsonl`
        : 'Log nur in diesem Tab: „CSV erzeugen“ lädt CSV und JSONL herunter',
    };
    listeners.emit(EV_SUMMARY, msg);
  };

  port.listen((msg) => {
    if (msg.event === EV_STATE) {
      const data = msg.data as StateMsg;
      headsets.set(msg.from, { key: msg.from, state: data, seenAt: now() });
      const { target, count } = route();
      if (target != null && target !== msg.from) return; // another page is the controlled one
      lastState = { ...data, headsets: { count, controlled: target === msg.from } };
      listeners.emit(EV_STATE, lastState);
    } else if (msg.event === EV_LOG) {
      const event = msg.data as LogEvent;
      const list = sessions.get(event.session) ?? [];
      list.push(event);
      sessions.set(event.session, list);
      listeners.emit(EV_LOG, event);
      if (event.type === 'session_end') later(() => exportSession(event.session, false));
    }
  });

  return {
    send(event, data) {
      if (event === EV_COMMAND) {
        const { target, count } = route();
        if (target == null) {
          console.warn(`[termini] command dropped: ${count} app pages live, none uniquely in AR`);
          return;
        }
        port.post({ event, data, from: id, to: target });
      } else if (event === EV_HELLO) {
        if (lastState != null) listeners.emit(EV_STATE, lastState);
        port.post({ event, data: {}, from: id });
      } else if (event === EV_EXPORT) {
        const session = (data as { session?: string } | undefined)?.session ?? lastState?.sessionId;
        if (session != null) exportSession(session, true);
      }
    },
    on: (event, cb) => listeners.on(event, cb),
  };
}

const safe = (session: string): string => session.replace(/[^A-Za-z0-9_-]/gu, '_') || 'anon';

/** Saves a text file through the browser's download. */
export const downloadFile: Download = (fileName, content, mime) => {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
