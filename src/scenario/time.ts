import type { Scenario, Slot } from './types.js';

const MINUTES_PER_DAY = 24 * 60;

const toMinutes = (slot: Slot): number =>
  slot.dayOffset * MINUTES_PER_DAY + slot.hour * 60 + slot.minute;

function fromMinutes(total: number): Slot {
  const dayOffset = Math.floor(total / MINUTES_PER_DAY);
  const rest = total - dayOffset * MINUTES_PER_DAY;
  return { dayOffset, hour: Math.floor(rest / 60), minute: rest % 60 };
}

export function minutesBetween(from: Slot, to: Slot): number {
  return toMinutes(to) - toMinutes(from);
}

/** When Mia has to leave: appointment minus walking time minus buffer. */
export function departureTime(scenario: Scenario, slot: Slot): Slot {
  return fromMinutes(toMinutes(slot) - scenario.route.walkMinutes - scenario.route.bufferMinutes);
}

/** The moderator's time skip always lands 30 minutes before the appointment. */
export function timeSkipTime(slot: Slot): Slot {
  return fromMinutes(toMinutes(slot) - 30);
}
