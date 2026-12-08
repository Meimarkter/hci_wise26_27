import type { Slot } from '../scenario/types.js';
import type { Lang } from './strings.js';

/** Scenario "today": Wednesday 2026-11-04 (UTC), so offsets 1..4 are Thu..Sun. */
const REFERENCE_DATE_MS = Date.UTC(2026, 10, 4);
const DAY_MS = 24 * 60 * 60 * 1000;

const locale = (lang: Lang): string => (lang === 'de' ? 'de-DE' : 'en-GB');

function weekday(lang: Lang, slot: Slot, style: 'long' | 'short'): string {
  const date = new Date(REFERENCE_DATE_MS + slot.dayOffset * DAY_MS);
  return new Intl.DateTimeFormat(locale(lang), {
    weekday: style,
    timeZone: 'UTC',
  })
    .format(date)
    .replace(/\.$/u, '');
}

export function formatDay(lang: Lang, slot: Slot, todayOffset = 0): string {
  if (slot.dayOffset === todayOffset) {
    return lang === 'de' ? 'heute' : 'today';
  }
  if (slot.dayOffset === todayOffset + 1) {
    return lang === 'de' ? 'morgen' : 'tomorrow';
  }
  return weekday(lang, slot, 'long');
}

export function formatDayShort(lang: Lang, slot: Slot): string {
  return weekday(lang, slot, 'short');
}

export function formatTime(_lang: Lang, slot: Slot): string {
  const hh = String(slot.hour).padStart(2, '0');
  const mm = String(slot.minute).padStart(2, '0');
  return `${hh}:${mm}`;
}

/** Always the weekday name, never "morgen"/"heute" (used by the time-skip banner). */
export function formatWeekday(lang: Lang, slot: Slot): string {
  return weekday(lang, slot, 'long');
}

/** Day of the month of a scenario day, e.g. 5 for Thursday 2026-11-05. */
export function dayOfMonth(dayOffset: number): number {
  return new Date(REFERENCE_DATE_MS + dayOffset * DAY_MS).getUTCDate();
}
