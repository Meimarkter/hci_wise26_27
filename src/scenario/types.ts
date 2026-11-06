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

export type ScenarioSource = 'gespraech' | 'plakat' | 'email' | 'whatsapp';

export interface Scenario {
  id: string;
  source: ScenarioSource;
  title: Localized;
  partner: string;
  initialProposal: Proposal;
  /** Busy hour ranges [from, to) on the initially proposed day. */
  busyTomorrow: Array<[number, number]>;
  agentCounter: Proposal;
  alternatives: Proposal[];
  freeTextComment: Localized;
  negotiation: {
    candidates: string[];
    result: { place: string; food: Localized; budget: Localized };
  };
  route: { from: Localized; to: string; walkMinutes: number; bufferMinutes: number };
}
