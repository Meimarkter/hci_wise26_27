import type { Lang } from '../i18n/strings.js';

export type Localized = Record<Lang, string>;

/** A point in the scenario week. dayOffset 0 is the reference "today". */
export interface Slot {
  dayOffset: number;
  hour: number;
  minute: number;
}

export interface Proposal {
  id: string;
  slot: Slot;
  /** Set for free-text proposals; template proposals are labelled from their slot. */
  label?: Localized;
  /** The agent's remark shown while thinking along. */
  comment: Localized;
}

/** An appointment already in the test person's calendar (hours as decimals, 11.5 = 11:30). */
export interface CalendarEntry {
  dayOffset: number;
  from: number;
  to: number;
  title: Localized;
}

/** A family member whose calendar is shared with the test person (family tile next to the proposal). */
export interface FamilyMember {
  name: string;
  role: Localized;
  /** Avatar and appointment colour on the family tile (#rrggbb). */
  color: string;
  calendar: CalendarEntry[];
}

export type ScenarioSource = 'gespraech' | 'plakat' | 'email' | 'whatsapp';

export interface Scenario {
  id: string;
  source: ScenarioSource;
  title: Localized;
  /** Short title for the narrow day columns of the week overview. */
  shortTitle: Localized;
  partner: string;
  initialProposal: Proposal;
  /** The test person's appointments in the scenario week, for the day view on the proposal card. */
  calendar: CalendarEntry[];
  /** Partner and child, shown side by side on the family tile (exactly two columns). */
  family: FamilyMember[];
  agentCounter: Proposal;
  alternatives: Proposal[];
  freeTextComment: Localized;
  negotiation: {
    candidates: string[];
    result: { place: string; food: Localized; budget: Localized };
  };
  route: { from: Localized; to: string; walkMinutes: number; bufferMinutes: number };
}
