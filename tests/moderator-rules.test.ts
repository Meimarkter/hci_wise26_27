import { describe, expect, it } from 'vitest';
import { type FlowInput, type FlowState, type Phase, initialFlowState, transition } from '../src/flow/flow-machine';
import { enabledCommands } from '../src/net/moderator-rules';
import { cafeScenario as cafe } from '../src/scenario/cafe';

/** Reach every phase once via the yes path plus one rejection. */
function statesByPhase(): Map<Phase, FlowState> {
  const out = new Map<Phase, FlowState>();
  let s = initialFlowState;
  out.set(s.phase, s);
  const steps: FlowInput[] = [
    { type: 'startSession' }, { type: 'triggerProposal' }, { type: 'timerElapsed' },
    { type: 'answer', answer: 'no', via: 'button' }, { type: 'forceNext' }, { type: 'forceNext' },
    { type: 'timerElapsed' }, { type: 'forceNext' }, { type: 'forceNext' }, { type: 'timeSkip' }, { type: 'forceNext' },
  ];
  for (const step of steps) {
    s = transition(s, step, cafe)!;
    out.set(s.phase, s);
  }
  return out;
}

const asInput = (type: string): FlowInput =>
  type === 'submitAlternative' || type === 'submitFreeText'
    ? { type: 'submitAlternative', proposal: cafe.alternatives[0] }
    : ({ type } as FlowInput);

describe('moderator rules', () => {
  it('every enabled flow command is accepted by the flow machine', () => {
    const states = statesByPhase();
    expect(states.size).toBe(11);
    for (const [phase, state] of states) {
      for (const type of enabledCommands(phase)) {
        if (type === 'setLang' || type === 'setSensitivity' || type === 'reset') continue;
        expect(transition(state, asInput(type), cafe), `${type} in ${phase}`).not.toBeNull();
      }
    }
  });

  it('alternatives only while listening again, time skip only while waiting', () => {
    expect(enabledCommands('listenAgain')).toContain('submitFreeText');
    expect(enabledCommands('think')).not.toContain('submitAlternative');
    expect(enabledCommands('waitDay')).toContain('timeSkip');
    expect(enabledCommands('summary')).not.toContain('timeSkip');
    expect(enabledCommands('idle')).toContain('startSession');
    expect(enabledCommands('done')).not.toContain('forceNext');
  });
});
