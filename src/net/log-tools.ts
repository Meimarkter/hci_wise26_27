import type { LogEvent, SessionSummary } from './messages.js';

const CSV_COLUMNS = ['t', 'iso', 'session', 'participant', 'lang', 'phase', 'type', 'data'] as const;

function csvCell(value: string): string {
  return /[",\n]/u.test(value) ? `"${value.replace(/"/gu, '""')}"` : value;
}

export function toCsv(events: LogEvent[]): string {
  const rows = events.map((e) =>
    CSV_COLUMNS.map((c) => csvCell(c === 'data' ? JSON.stringify(e.data) : String(e[c]))).join(','),
  );
  return `${CSV_COLUMNS.join(',')}\n${rows.join('\n')}\n`;
}

export function summarize(events: LogEvent[]): SessionSummary {
  const summary: SessionSummary = {
    totalMs: 0,
    msToFirstDecision: null,
    rejections: 0,
    decisionsByVia: { gesture: 0, button: 0, moderator: 0 },
    ignoredGestures: 0,
    forcedSteps: 0,
  };
  if (events.length === 0) return summary;

  summary.totalMs = events[events.length - 1].t - events[0].t;
  let detectAt: number | null = null;
  for (const e of events) {
    switch (e.type) {
      case 'phase_enter':
        if (e.data.phase === 'detect' && detectAt == null) detectAt = e.t;
        break;
      case 'decision': {
        if (e.data.answer === 'no') summary.rejections++;
        const via = e.data.via as keyof SessionSummary['decisionsByVia'];
        if (via in summary.decisionsByVia) summary.decisionsByVia[via]++;
        if (summary.msToFirstDecision == null && detectAt != null) {
          summary.msToFirstDecision = e.t - detectAt;
        }
        break;
      }
      case 'gesture_ignored':
        summary.ignoredGestures++;
        break;
      case 'moderator':
        if (e.data.action === 'forceNext') summary.forcedSteps++;
        break;
      default:
        break;
    }
  }
  return summary;
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** File-safe session id, e.g. "P01-20261103-1420". */
export function sessionId(participantId: string, d: Date): string {
  const clean = participantId
    .replace(/[^A-Za-z0-9_-]+/gu, '_')
    .replace(/^[_-]+|[_-]+$/gu, '');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  return `${clean || 'anon'}-${stamp}`;
}
