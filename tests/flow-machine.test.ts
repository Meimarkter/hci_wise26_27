import { describe, expect, it } from 'vitest';
import {
  type FlowInput,
  type FlowState,
  type Phase,
  initialFlowState,
  questionKind,
  transition,
} from '../src/flow/flow-machine';
import { cafeScenario as cafe } from '../src/scenario/cafe';

const alt = (id: string) => cafe.alternatives.find((a) => a.id === id)!;

function run(inputs: FlowInput[], from: FlowState = initialFlowState) {
  const phases: Phase[] = [];
  let state = from;
  for (const input of inputs) {
    const next = transition(state, input, cafe);
    if (next == null) throw new Error(`rejected ${input.type} in ${state.phase}`);
    state = next;
    phases.push(state.phase);
  }
  return { state, phases };
}

const yes: FlowInput = { type: 'answer', answer: 'yes', via: 'button' };
const no: FlowInput = { type: 'answer', answer: 'no', via: 'gesture' };
const timer: FlowInput = { type: 'timerElapsed' };
const toThink: FlowInput[] = [{ type: 'startSession' }, { type: 'triggerProposal' }, timer];

describe('flow machine', () => {
  it('happy_path_reaches_done', () => {
    const { state, phases } = run([...toThink, yes, timer, yes, timer, { type: 'timeSkip' }, yes]);
    expect(phases).toEqual([
      'listening', 'detect', 'think', 'negotiate', 'negotiateConfirm', 'summary', 'waitDay', 'reminder', 'done',
    ]);
    expect(state.confirmed?.id).toBe('counter');
  });

  it('detect_sets_agent_counter_as_proposal', () => {
    const { state } = run(toThink);
    expect(state.proposal?.id).toBe('counter');
  });

  it('no_then_alternative_loops_back_to_think', () => {
    let { state } = run([...toThink, no, { type: 'submitAlternative', proposal: alt('sun-12') }]);
    expect(state.phase).toBe('think');
    expect(state.proposal?.id).toBe('sun-12');
    expect(state.rejections).toBe(1);
    ({ state } = run([no, { type: 'submitAlternative', proposal: alt('fri-19') }], state));
    expect(state.rejections).toBe(2);
  });

  it('negotiate_confirm_no_goes_to_listen_again', () => {
    const { state } = run([...toThink, yes, timer, no]);
    expect(state.phase).toBe('listenAgain');
  });

  it('answer_is_accepted_once_per_question', () => {
    const { state } = run([...toThink, yes]);
    expect(state.phase).toBe('negotiate');
    expect(transition(state, yes, cafe)).toBeNull();
  });

  it('question_seq_increments_per_question', () => {
    const a = run(toThink).state;
    const b = run([no, { type: 'submitAlternative', proposal: alt('sun-12') }], a).state;
    expect(b.questionSeq).toBeGreaterThan(a.questionSeq);
  });

  it('ack_phases_reject_no', () => {
    const { state } = run([...toThink, yes, timer, yes]);
    expect(state.phase).toBe('summary');
    expect(transition(state, no, cafe)).toBeNull();
  });

  it('rejects_commands_not_allowed_in_phase', () => {
    const { state } = run(toThink);
    expect(transition(state, { type: 'timeSkip' }, cafe)).toBeNull();
    expect(transition(state, { type: 'triggerProposal' }, cafe)).toBeNull();
    expect(transition(state, { type: 'submitAlternative', proposal: alt('sun-12') }, cafe)).toBeNull();
    expect(transition(initialFlowState, yes, cafe)).toBeNull();
  });

  it('force_next_from_every_phase', () => {
    let state = run([{ type: 'startSession' }]).state;
    const seen: Phase[] = [state.phase];
    while (state.phase !== 'done') {
      const next = transition(state, { type: 'forceNext' }, cafe);
      expect(next, `forceNext in ${state.phase}`).not.toBeNull();
      expect(next!.phase).not.toBe(state.phase);
      state = next!;
      seen.push(state.phase);
    }
    expect(seen).toEqual([
      'listening', 'detect', 'think', 'negotiate', 'negotiateConfirm', 'summary', 'waitDay', 'reminder', 'done',
    ]);
    expect(transition(initialFlowState, { type: 'forceNext' }, cafe)).toBeNull();
  });

  it('force_next_from_listen_again_uses_agent_counter', () => {
    const { state } = run([...toThink, no, { type: 'forceNext' }]);
    expect(state.phase).toBe('think');
    expect(state.proposal?.id).toBe('counter');
  });

  it('reset_from_any_phase_returns_initial', () => {
    const { state } = run([...toThink, yes]);
    expect(transition(state, { type: 'reset' }, cafe)).toEqual(initialFlowState);
  });

  it('confirmed_follows_last_accepted_proposal', () => {
    const { state } = run([...toThink, no, { type: 'submitAlternative', proposal: alt('fri-19') }, yes]);
    expect(state.confirmed?.id).toBe('fri-19');
  });

  it('question_kind_per_phase', () => {
    expect(questionKind('think')).toBe('yesno');
    expect(questionKind('negotiateConfirm')).toBe('yesno');
    expect(questionKind('summary')).toBe('ackOnly');
    expect(questionKind('reminder')).toBe('ackOnly');
    expect(questionKind('listening')).toBeNull();
  });
});
