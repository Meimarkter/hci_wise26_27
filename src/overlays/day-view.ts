/**
 * Vertical day view on the proposal card (option A of the three drafts: the
 * whole day). Shows the proposed day from 8:00 to 22:00: the test person's
 * appointments in amber, the proposal in blue, hour lines every two hours.
 * Pure layout numbers, shared by the overlay manager and the tests.
 */
import type { CalendarEntry, FamilyMember, Slot } from '../scenario/types.js';

export const DAY_START_H = 8;
export const DAY_END_H = 22;
/** UIKit pixels per hour; card-think.uikitml has rows of 2 h = 36 px. */
export const HOUR_PX = 18;
export const DAY_HEIGHT_PX = (DAY_END_H - DAY_START_H) * HOUR_PX;
/** Assumed length of the proposed meeting, for the size of the blue block. */
export const PROPOSAL_DURATION_H = 1.5;
/** Appointment blocks card-think.uikitml has room for (day-ev-0, day-ev-1, ...). */
export const MAX_DAY_ENTRIES = 3;

export interface Block {
  top: number;
  height: number;
}

/** Position of the hours [fromH, toH) on the day view, clipped to the visible hours; null if outside. */
export function dayBlock(fromH: number, toH: number): Block | null {
  const from = Math.max(fromH, DAY_START_H);
  const to = Math.min(toH, DAY_END_H);
  if (to <= from) return null;
  return { top: (from - DAY_START_H) * HOUR_PX, height: (to - from) * HOUR_PX };
}

/** Block for a proposal starting at `slot`. */
export function proposalBlock(slot: Slot): Block | null {
  const start = slot.hour + slot.minute / 60;
  return dayBlock(start, start + PROPOSAL_DURATION_H);
}

/** The appointments on one day, in time order, at most MAX_DAY_ENTRIES. */
export function entriesOn(calendar: CalendarEntry[], dayOffset: number): CalendarEntry[] {
  return calendar
    .filter((e) => e.dayOffset === dayOffset)
    .sort((a, b) => a.from - b.from)
    .slice(0, MAX_DAY_ENTRIES);
}

/** Start and end of a proposal in decimal hours. */
function proposalHours(slot: Slot): [number, number] {
  const start = slot.hour + slot.minute / 60;
  return [start, start + PROPOSAL_DURATION_H];
}

/** True if the appointment overlaps the proposed meeting on the proposal's day. */
export function overlapsProposal(entry: CalendarEntry, slot: Slot): boolean {
  const [start, end] = proposalHours(slot);
  return entry.dayOffset === slot.dayOffset && entry.from < end && start < entry.to;
}

export interface FamilyConflict {
  name: string;
  entry: CalendarEntry;
}

/** Family appointments the proposed meeting would clash with, in member order. */
export function familyConflicts(family: FamilyMember[], slot: Slot): FamilyConflict[] {
  return family.flatMap((m) =>
    m.calendar.filter((e) => overlapsProposal(e, slot)).map((entry) => ({ name: m.name, entry })),
  );
}

/** Days in the week overview: today (offset 0) and the next four, Wednesday to Sunday. */
export const WEEK_DAYS = 5;
/** Width of one day column in calendar-week.uikitml (UIKit pixels) and the gap between columns. */
export const WEEK_COL_PX = 72;
export const WEEK_COL_GAP_PX = 4;
