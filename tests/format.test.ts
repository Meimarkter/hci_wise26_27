import { describe, expect, it } from 'vitest';
import { formatDay, formatDayShort, formatTime, formatWeekday } from '../src/i18n/format';

describe('format', () => {
  it('formats tomorrow', () => {
    const slot = { dayOffset: 1, hour: 17, minute: 0 };
    expect(formatDay('de', slot)).toBe('morgen');
    expect(formatDay('en', slot)).toBe('tomorrow');
  });

  it('formats weekday', () => {
    const slot = { dayOffset: 3, hour: 13, minute: 0 };
    expect(formatDay('de', slot)).toBe('Samstag');
    expect(formatDay('en', slot)).toBe('Saturday');
    expect(formatDayShort('de', slot)).toBe('Sa');
    expect(formatDayShort('en', slot)).toBe('Sat');
  });

  it('formats today relative to todayOffset', () => {
    const slot = { dayOffset: 3, hour: 13, minute: 0 };
    expect(formatDay('de', slot, 3)).toBe('heute');
    expect(formatDay('en', slot, 3)).toBe('today');
  });

  it('formats 24h time', () => {
    const slot = { dayOffset: 3, hour: 13, minute: 0 };
    expect(formatTime('de', slot)).toBe('13:00');
    expect(formatTime('en', slot)).toBe('13:00');
    expect(formatTime('en', { dayOffset: 2, hour: 9, minute: 5 })).toBe('09:05');
  });

  it('formats weekday even for tomorrow', () => {
    expect(formatWeekday('de', { dayOffset: 1, hour: 0, minute: 0 })).toBe('Donnerstag');
    expect(formatWeekday('en', { dayOffset: 3, hour: 0, minute: 0 })).toBe('Saturday');
  });
});
