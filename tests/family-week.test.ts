import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dayOfMonth } from '../src/i18n/format';
import {
  MAX_DAY_ENTRIES,
  WEEK_COL_GAP_PX,
  WEEK_COL_PX,
  WEEK_DAYS,
  entriesOn,
  familyConflicts,
  overlapsProposal,
} from '../src/overlays/day-view';
import {
  CARD_AZIMUTH_DEG,
  CARD_WIDTH_DEG,
  FAMILY_AZIMUTH_DEG,
  FAMILY_WIDTH_PX,
  FREE_ZONE_DEG,
  SIDE_GAP_DEG,
  WEEK_AZIMUTH_DEG,
  WEEK_WIDTH_PX,
  panelWidthDeg,
} from '../src/overlays/view-layout';
import { cafeScenario } from '../src/scenario/cafe';

const s = cafeScenario;

describe('family tile', () => {
  it('has exactly the two columns the panel provides', () => {
    expect(s.family).toHaveLength(2);
    for (const m of s.family) {
      for (let d = 0; d < WEEK_DAYS; d++) {
        expect(m.calendar.filter((e) => e.dayOffset === d).length, `${m.name} day ${d}`).toBeLessThanOrEqual(
          MAX_DAY_ENTRIES,
        );
      }
    }
  });

  it('the counter proposal (Sat 13:00) suits partner and child', () => {
    expect(familyConflicts(s.family, s.agentCounter.slot)).toEqual([]);
  });

  it('Thursday 17:00 clashes with work and swimming, Sunday noon with brunch', () => {
    const thu = familyConflicts(s.family, s.initialProposal.slot);
    expect(thu.map((c) => `${c.name}: ${c.entry.title.de}`)).toEqual(['Jonas: Arbeit', 'Lia: Schwimmen']);
    const sun = s.alternatives.find((a) => a.id === 'sun-12');
    expect(sun).toBeDefined();
    expect(familyConflicts(s.family, sun!.slot).map((c) => c.name)).toEqual(['Jonas', 'Lia']);
  });

  it('touching appointments do not overlap', () => {
    const slot = { dayOffset: 2, hour: 15, minute: 0 };
    expect(overlapsProposal({ dayOffset: 2, from: 9, to: 15, title: { de: '', en: '' } }, slot)).toBe(false);
    expect(overlapsProposal({ dayOffset: 2, from: 16.5, to: 18, title: { de: '', en: '' } }, slot)).toBe(false);
    expect(overlapsProposal({ dayOffset: 2, from: 16, to: 18, title: { de: '', en: '' } }, slot)).toBe(true);
    expect(overlapsProposal({ dayOffset: 3, from: 15, to: 16, title: { de: '', en: '' } }, slot)).toBe(false);
  });

  it('the panel has a block for every family appointment of a day', () => {
    const markup = readFileSync('public/ui/family-day.uikitml', 'utf8');
    for (let m = 0; m < 2; m++) {
      for (let i = 0; i < MAX_DAY_ENTRIES; i++) expect(markup).toContain(`id="fam-${m}-ev-${i}"`);
    }
    expect(markup).toContain('width: 300;');
    expect(FAMILY_WIDTH_PX).toBe(300);
  });

  it('sits right of the proposal card with a small gap, never in the free middle', () => {
    const half = panelWidthDeg(FAMILY_WIDTH_PX) / 2;
    expect(FAMILY_AZIMUTH_DEG - half).toBeCloseTo(CARD_AZIMUTH_DEG + CARD_WIDTH_DEG / 2 + SIDE_GAP_DEG, 6);
    // Within the 55 degree maximum head turn (Chu 2014).
    expect(FAMILY_AZIMUTH_DEG).toBeLessThanOrEqual(55);
  });

  it('the plus sits on the proposal card', () => {
    const markup = readFileSync('public/ui/card-think.uikitml', 'utf8');
    expect(markup).toContain('id="fam-toggle"');
    expect(markup).toMatch(/<Plus id="fam-plus"/);
  });
});

describe('calendar texts', () => {
  it('use only characters the headset font has (ASCII and German umlauts)', () => {
    const titles = [
      s.title,
      s.shortTitle,
      ...s.calendar.map((e) => e.title),
      ...s.family.flatMap((m) => [m.role, ...m.calendar.map((e) => e.title)]),
    ];
    for (const t of titles) {
      for (const text of [t.de, t.en]) expect(text, text).toMatch(/^[ -~äöüÄÖÜß]*$/u);
    }
  });
});

describe('week overview', () => {
  it('shows today and the next four days, Wednesday 4 to Sunday 8 November', () => {
    expect(WEEK_DAYS).toBe(5);
    expect([0, 1, 2, 3, 4].map(dayOfMonth)).toEqual([4, 5, 6, 7, 8]);
  });

  it('five day columns fill the panel next to the hour labels', () => {
    const inner = WEEK_WIDTH_PX - 2 * 28;
    expect(38 + WEEK_DAYS * WEEK_COL_PX + (WEEK_DAYS - 1) * WEEK_COL_GAP_PX).toBe(inner);
    const markup = readFileSync('public/ui/calendar-week.uikitml', 'utf8');
    expect(markup).toContain(`width: ${WEEK_WIDTH_PX};`);
    for (let d = 0; d < WEEK_DAYS; d++) {
      expect(markup).toContain(`.col-${d} { position-left: ${38 + d * (WEEK_COL_PX + WEEK_COL_GAP_PX)}; }`);
      expect(markup).toContain(`id="wk-${d}-own"`);
      for (let i = 0; i < MAX_DAY_ENTRIES; i++) expect(markup).toContain(`id="wk-${d}-ev-${i}"`);
    }
  });

  it('every day of the week fits the day columns', () => {
    for (let d = 0; d < WEEK_DAYS; d++) {
      expect(s.calendar.filter((e) => e.dayOffset === d).length).toBeLessThanOrEqual(MAX_DAY_ENTRIES);
      expect(entriesOn(s.calendar, d).length).toBeLessThanOrEqual(MAX_DAY_ENTRIES);
    }
  });

  it('mirrors the cards on the left of the partner and keeps the middle free', () => {
    expect(WEEK_AZIMUTH_DEG).toBeLessThan(0);
    expect(-WEEK_AZIMUTH_DEG - panelWidthDeg(WEEK_WIDTH_PX) / 2).toBeCloseTo(FREE_ZONE_DEG, 6);
  });
});
