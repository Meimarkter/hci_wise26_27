import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  DAY_HEIGHT_PX,
  HOUR_PX,
  MAX_DAY_ENTRIES,
  dayBlock,
  entriesOn,
  proposalBlock,
} from '../src/overlays/day-view.js';
import { cafeScenario } from '../src/scenario/cafe.js';

describe('day view', () => {
  it('places hours from 8:00 downwards', () => {
    expect(dayBlock(10, 11.5)).toEqual({ top: 2 * HOUR_PX, height: 1.5 * HOUR_PX });
    expect(DAY_HEIGHT_PX).toBe(252);
  });

  it('clips to the visible hours', () => {
    expect(dayBlock(7, 16)).toEqual({ top: 0, height: 8 * HOUR_PX });
    expect(dayBlock(21, 23)).toEqual({ top: 13 * HOUR_PX, height: HOUR_PX });
    expect(dayBlock(5, 7)).toBeNull();
    expect(dayBlock(22, 23)).toBeNull();
  });

  it('shows the counter proposal on a mostly free Saturday', () => {
    const slot = cafeScenario.agentCounter.slot;
    expect(proposalBlock(slot)).toEqual({ top: 5 * HOUR_PX, height: 1.5 * HOUR_PX });
    const sat = entriesOn(cafeScenario.calendar, slot.dayOffset);
    expect(sat.map((e) => e.title.de)).toEqual(['Sport']);
  });

  it('every proposal fits the day view without overlapping an appointment', () => {
    const proposals = [cafeScenario.initialProposal, cafeScenario.agentCounter, ...cafeScenario.alternatives];
    for (const p of proposals) {
      const block = proposalBlock(p.slot);
      expect(block, p.id).not.toBeNull();
      for (const e of entriesOn(cafeScenario.calendar, p.slot.dayOffset)) {
        const busy = dayBlock(e.from, e.to);
        if (busy == null || block == null) continue;
        const overlaps = block.top < busy.top + busy.height && busy.top < block.top + block.height;
        expect(overlaps, `${p.id} vs ${e.title.de}`).toBe(false);
      }
    }
  });

  it('the card has a block for every appointment of a day', () => {
    const markup = readFileSync('public/ui/card-think.uikitml', 'utf8');
    for (let i = 0; i < MAX_DAY_ENTRIES; i++) expect(markup).toContain(`id="day-ev-${i}"`);
    expect(markup).toContain('id="day-prop"');
    const perDay = new Map<number, number>();
    for (const e of cafeScenario.calendar) perDay.set(e.dayOffset, (perDay.get(e.dayOffset) ?? 0) + 1);
    expect(Math.max(...perDay.values())).toBeLessThanOrEqual(MAX_DAY_ENTRIES);
  });
});
