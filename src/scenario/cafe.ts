import type { Proposal, Scenario, Slot } from './types.js';

/**
 * Storyboard scenario: Tom suggests dinner in the café ("Morgen 17 Uhr essen?").
 * Reference "today" is a Wednesday, so dayOffset 1 = Thursday ... 4 = Sunday.
 */
export const cafeScenario: Scenario = {
  id: 'cafe',
  source: 'gespraech',
  title: { de: 'Essen mit Tom', en: 'Dinner with Tom' },
  shortTitle: { de: 'Essen', en: 'Dinner' },
  partner: 'Tom',
  initialProposal: {
    id: 'initial',
    slot: { dayOffset: 1, hour: 17, minute: 0 },
    comment: { de: 'Kalender frei', en: 'Calendar free' },
  },
  calendar: [
    { dayOffset: 0, from: 9, to: 13, title: { de: 'Uni', en: 'Uni' } },
    { dayOffset: 0, from: 15, to: 16.5, title: { de: 'Kaffee', en: 'Coffee' } },
    { dayOffset: 1, from: 7, to: 16, title: { de: 'Uni, Arbeit', en: 'Uni, work' } },
    { dayOffset: 2, from: 10, to: 16, title: { de: 'Uni', en: 'Uni' } },
    { dayOffset: 3, from: 10, to: 11.5, title: { de: 'Sport', en: 'Sports' } },
  ],
  // Shared family calendars: the counter proposal (Sat 13:00) suits everyone,
  // Thursday 17:00 clashes with Jonas' work and Lia's swimming, Sunday with brunch.
  family: [
    {
      name: 'Jonas',
      role: { de: 'Partner', en: 'Partner' },
      color: '#5856d6',
      calendar: [
        { dayOffset: 0, from: 8, to: 17, title: { de: 'Arbeit', en: 'Work' } },
        { dayOffset: 1, from: 8, to: 17.5, title: { de: 'Arbeit', en: 'Work' } },
        { dayOffset: 2, from: 9, to: 15, title: { de: 'Arbeit', en: 'Work' } },
        { dayOffset: 3, from: 10, to: 12, title: { de: 'Fußball', en: 'Football' } },
        { dayOffset: 4, from: 11, to: 14, title: { de: 'Brunch Oma', en: 'Brunch Gran' } },
      ],
    },
    {
      name: 'Lia',
      role: { de: 'Tochter', en: 'Daughter' },
      color: '#ff2d55',
      calendar: [
        { dayOffset: 0, from: 8, to: 15, title: { de: 'Kita', en: 'Nursery' } },
        { dayOffset: 1, from: 8, to: 16, title: { de: 'Kita', en: 'Nursery' } },
        { dayOffset: 1, from: 16.5, to: 17.5, title: { de: 'Schwimmen', en: 'Swimming' } },
        { dayOffset: 2, from: 8, to: 15, title: { de: 'Kita', en: 'Nursery' } },
        { dayOffset: 3, from: 15, to: 18, title: { de: 'Geburtstag', en: 'Party' } },
        { dayOffset: 4, from: 11, to: 14, title: { de: 'Brunch Oma', en: 'Brunch Gran' } },
      ],
    },
  ],
  agentCounter: {
    id: 'counter',
    slot: { dayOffset: 3, hour: 13, minute: 0 },
    comment: {
      de: 'Morgen 9 h Termine am Stück.',
      en: 'Tomorrow 9 h of back-to-back appointments.',
    },
  },
  alternatives: [
    {
      id: 'original',
      slot: { dayOffset: 1, hour: 17, minute: 0 },
      comment: { de: 'Geht, aber langer Tag davor', en: 'Possible, but a long day before' },
    },
    {
      id: 'sun-12',
      slot: { dayOffset: 4, hour: 12, minute: 0 },
      comment: { de: 'Frei, entspannter Tag', en: 'Free, a relaxed day' },
    },
    {
      id: 'fri-19',
      slot: { dayOffset: 2, hour: 19, minute: 0 },
      comment: { de: 'Frei, nach der Uni', en: 'Free, after uni' },
    },
  ],
  freeTextComment: { de: 'Kalender frei', en: 'Calendar free' },
  negotiation: {
    candidates: ['Pizza Roma', 'Sushi Go', 'Thai Lotus'],
    result: {
      place: 'Thai Lotus',
      food: { de: 'Thai, veggie', en: 'Thai, veggie' },
      budget: { de: 'ca. 15 EUR', en: 'approx. 15 EUR' },
    },
  },
  route: { from: { de: 'Uni', en: 'Uni' }, to: 'Thai Lotus', walkMinutes: 12, bufferMinutes: 3 },
};

export function freeTextProposal(text: string, slot: Slot, scenario: Scenario): Proposal {
  return {
    id: 'free',
    slot,
    label: { de: text, en: text },
    comment: scenario.freeTextComment,
  };
}
