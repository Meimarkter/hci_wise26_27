/// <reference types="node" />
import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Plugin, WebSocketClient } from 'vite';
import { type HeadsetEntry, chooseHeadset } from './headset-routing.js';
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

/**
 * Dev-server relay between the headset and the moderator page (spec 4.2).
 * Forwards commands and state over Vite's HMR WebSocket and appends every
 * log event to logs/<session>.jsonl; writes a CSV at session end or on export.
 */
export function terminiRelay(opts: { logDir?: string } = {}): Plugin {
  return {
    name: 'termini-relay',
    apply: 'serve',
    configureServer(server) {
      const logDir = resolve(server.config.root, opts.logDir ?? 'logs');
      const sessions = new Map<string, LogEvent[]>();
      let lastState: StateMsg | null = null;
      // Every app page (emulator window, Quest) sends state; commands go to one of them.
      const headsets = new Map<WebSocketClient, HeadsetEntry>();
      const keys = new WeakMap<WebSocketClient, string>();
      let nextKey = 0;
      const keyOf = (client: WebSocketClient): string => {
        let key = keys.get(client);
        if (key == null) {
          key = `headset-${++nextKey}`;
          keys.set(client, key);
        }
        return key;
      };
      const route = () => chooseHeadset([...headsets.values()], Date.now());
      let writeQueue: Promise<void> = mkdir(logDir, { recursive: true }).then(() => undefined);

      const safe = (session: string): string => session.replace(/[^A-Za-z0-9_-]/gu, '_') || 'anon';
      const enqueue = (job: () => Promise<void>): void => {
        writeQueue = writeQueue.then(job).catch((err: unknown) => {
          server.config.logger.error(`[termini] log write failed: ${String(err)}`);
        });
      };

      const exportSession = (session: string): void => {
        const events = sessions.get(session) ?? [];
        const base = join(logDir, safe(session));
        enqueue(async () => {
          await writeFile(`${base}.csv`, toCsv(events));
          const msg: SummaryMsg = { session, path: `${base}.jsonl`, summary: summarize(events) };
          server.ws.send(EV_SUMMARY, msg);
        });
      };

      server.ws.on(EV_COMMAND, (data) => {
        const { target, count } = route();
        const client = [...headsets.keys()].find((c) => keyOf(c) === target);
        if (client == null) {
          server.config.logger.warn(`[termini] command dropped: ${count} headset pages live, none uniquely in AR`);
          return;
        }
        client.send(EV_COMMAND, data);
      });

      server.ws.on(EV_STATE, (data: StateMsg, client) => {
        const key = keyOf(client);
        headsets.set(client, { key, state: data, seenAt: Date.now() });
        const { target, count } = route();
        if (target != null && target !== key) return; // another page is the controlled one
        lastState = { ...data, headsets: { count, controlled: target === key } };
        server.ws.send(EV_STATE, lastState);
      });

      server.ws.on(EV_HELLO, (_data, client) => {
        if (lastState != null) client.send(EV_STATE, lastState);
        server.ws.send(EV_HELLO, {});
      });

      server.ws.on(EV_LOG, (event: LogEvent) => {
        const list = sessions.get(event.session) ?? [];
        list.push(event);
        sessions.set(event.session, list);
        const file = join(logDir, `${safe(event.session)}.jsonl`);
        enqueue(() => appendFile(file, `${JSON.stringify(event)}\n`));
        server.ws.send(EV_LOG, event);
        if (event.type === 'session_end') exportSession(event.session);
      });

      server.ws.on(EV_EXPORT, (data: { session?: string }) => {
        const session = data.session ?? lastState?.sessionId;
        if (session != null) exportSession(session);
      });
    },
  };
}
