import type { Proposal, Scenario, Slot } from './types.js';

/**
 * Storyboard scenario: Tom suggests dinner in the café ("Morgen 17 Uhr essen?").
 * Reference "today" is a Wednesday, so dayOffset 1 = Thursday ... 4 = Sunday.
 */
export const cafeScenario: Scenario = {
  id: 'cafe',
  source: 'gespraech',
  title: { de: 'Essen mit Tom', en: 'Dinner with Tom' },
  partner: 'Tom',
  initialProposal: {
    id: 'initial',
    slot: { dayOffset: 1, hour: 17, minute: 0 },
    comment: { de: 'Kalender frei', en: 'Calendar free' },
  },
  calendar: [
    { dayOffset: 1, from: 7, to: 16, title: { de: 'Uni, Arbeit', en: 'Uni, work' } },
    { dayOffset: 2, from: 10, to: 16, title: { de: 'Uni', en: 'Uni' } },
    { dayOffset: 3, from: 10, to: 11.5, title: { de: 'Sport', en: 'Sports' } },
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
