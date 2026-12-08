import { describe, expect, it } from 'vitest';
import { cafeScenario, freeTextProposal } from '../src/scenario/cafe';
import { departureTime, minutesBetween, timeSkipTime } from '../src/scenario/time';

describe('scenario time', () => {
  it('departure is slot minus walk minus buffer', () => {
    expect(departureTime(cafeScenario, { dayOffset: 3, hour: 13, minute: 0 })).toEqual({
      dayOffset: 3,
      hour: 12,
      minute: 45,
    });
  });

  it('time skip lands 30 minutes before the slot', () => {
    expect(timeSkipTime({ dayOffset: 3, hour: 13, minute: 0 })).toEqual({
      dayOffset: 3,
      hour: 12,
      minute: 30,
    });
  });

  it('time skip crosses midnight', () => {
    expect(timeSkipTime({ dayOffset: 4, hour: 0, minute: 15 })).toEqual({
      dayOffset: 3,
      hour: 23,
      minute: 45,
    });
  });

  it('leave-in is 15 minutes for every proposal', () => {
    const proposals = [cafeScenario.agentCounter, ...cafeScenario.alternatives];
    for (const p of proposals) {
      expect(minutesBetween(timeSkipTime(p.slot), departureTime(cafeScenario, p.slot)), p.id).toBe(15);
    }
  });
});

describe('cafe scenario', () => {
  it('matches the storyboard values', () => {
    expect(cafeScenario.source).toBe('gespraech');
    expect(cafeScenario.initialProposal.slot).toEqual({ dayOffset: 1, hour: 17, minute: 0 });
    expect(cafeScenario.agentCounter.slot).toEqual({ dayOffset: 3, hour: 13, minute: 0 });
    const tomorrow = cafeScenario.calendar.filter((e) => e.dayOffset === 1);
    expect(tomorrow.map((e) => [e.from, e.to])).toEqual([[7, 16]]);
    expect(cafeScenario.alternatives.map((a) => a.id)).toEqual(['original', 'sun-12', 'fri-19']);
    expect(cafeScenario.negotiation.candidates).toEqual(['Pizza Roma', 'Sushi Go', 'Thai Lotus']);
    expect(cafeScenario.negotiation.result.place).toBe('Thai Lotus');
    expect(cafeScenario.route.walkMinutes).toBe(12);
    expect(cafeScenario.route.bufferMinutes).toBe(3);
  });

  it('free text proposal keeps the typed label in both languages', () => {
    const p = freeTextProposal('Kino?', { dayOffset: 2, hour: 20, minute: 0 }, cafeScenario);
    expect(p.id).toBe('free');
    expect(p.label).toEqual({ de: 'Kino?', en: 'Kino?' });
    expect(p.comment).toEqual(cafeScenario.freeTextComment);
  });
});

describe('cafe scenario copy', () => {
  it('uses only glyphs the runtime font renders', () => {
    const json = JSON.stringify(cafeScenario);
    expect(/[–—…“”„✓✕·€]/u.test(json)).toBe(false);
  });
});
