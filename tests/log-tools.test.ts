import { describe, expect, it } from 'vitest';
import type { LogEvent, LogType } from '../src/net/messages';
import { sessionId, summarize, toCsv } from '../src/net/log-tools';

let clock = 0;
function ev(type: LogType, data: Record<string, unknown> = {}, t = (clock += 100)): LogEvent {
  return { t, iso: new Date(t).toISOString(), session: 'P01-20261103-1420', participant: 'P01', lang: 'de', phase: 'think', type, data };
}

describe('log tools', () => {
  it('csv_escapes_quotes_and_commas', () => {
    const csv = toCsv([ev('moderator', { action: 'submitFreeText', text: 'Kino, "spät"?' }, 5)]);
    const [header, row] = csv.trim().split('\n');
    expect(header).toBe('t,iso,session,participant,lang,phase,type,data');
    expect(row.startsWith('5,')).toBe(true);
    expect(row).toContain('"{""action"":""submitFreeText"",""text"":""Kino, \\""spät\\""?""}"');
  });

  it('summarize_counts', () => {
    clock = 0;
    const events = [
      ev('session_start'),
      ev('phase_enter', { phase: 'detect' }),
      ev('decision', { answer: 'no', via: 'button' }),
      ev('decision', { answer: 'no', via: 'button' }),
      ev('decision', { answer: 'yes', via: 'gesture' }),
      ev('gesture_ignored', { kind: 'nod', reason: 'notLooking' }),
      ev('moderator', { action: 'forceNext' }),
      ev('session_end'),
    ];
    const s = summarize(events);
    expect(s.rejections).toBe(2);
    expect(s.decisionsByVia).toEqual({ gesture: 1, button: 2, moderator: 0 });
    expect(s.ignoredGestures).toBe(1);
    expect(s.forcedSteps).toBe(1);
    expect(s.totalMs).toBe(700);
  });

  it('summarize_first_decision_from_detect', () => {
    const events = [
      ev('phase_enter', { phase: 'detect' }, 1000),
      ev('decision', { answer: 'yes', via: 'gesture' }, 4500),
      ev('decision', { answer: 'yes', via: 'gesture' }, 9000),
    ];
    expect(summarize(events).msToFirstDecision).toBe(3500);
    expect(summarize([]).msToFirstDecision).toBeNull();
  });

  it('session_id_format', () => {
    const d = new Date(2026, 10, 3, 14, 20);
    expect(sessionId('P01', d)).toBe('P01-20261103-1420');
    expect(sessionId('../evil name', d)).toBe('evil_name-20261103-1420');
    expect(sessionId('', d)).toBe('anon-20261103-1420');
  });
});
