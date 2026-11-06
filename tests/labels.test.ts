import { describe, expect, it } from 'vitest';
import { proposalLabel } from '../src/flow/labels';
import { cafeScenario, freeTextProposal } from '../src/scenario/cafe';

describe('proposal labels', () => {
  it('labels template proposals with short day and time', () => {
    expect(proposalLabel(cafeScenario.agentCounter, 'de')).toBe('Sa 13:00');
    expect(proposalLabel(cafeScenario.agentCounter, 'en')).toBe('Sat 13:00');
  });

  it('labels free text with the typed text plus time', () => {
    const p = freeTextProposal('Kino?', { dayOffset: 2, hour: 20, minute: 0 }, cafeScenario);
    expect(proposalLabel(p, 'de')).toBe('Kino? (Fr 20:00)');
  });
});
