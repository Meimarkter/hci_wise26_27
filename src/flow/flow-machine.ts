import type { Proposal, Scenario } from '../scenario/types.js';

/**
 * Pure state machine of the café flow (spec section 5). No 3D, no DOM:
 * the FlowSystem feeds it inputs and reacts to phase changes.
 */
export type Phase =
  | 'idle'
  | 'listening'
  | 'detect'
  | 'think'
  | 'listenAgain'
  | 'negotiate'
  | 'negotiateConfirm'
  | 'summary'
  | 'waitDay'
  | 'reminder'
  | 'done';

export type AnswerVia = 'gesture' | 'button' | 'moderator';

export type FlowInput =
  | { type: 'startSession' }
  | { type: 'triggerProposal' }
  | { type: 'submitAlternative'; proposal: Proposal }
  | { type: 'answer'; answer: 'yes' | 'no'; via: AnswerVia }
  | { type: 'timerElapsed' }
  | { type: 'timeSkip' }
  | { type: 'forceNext' }
  | { type: 'reset' };

export interface FlowState {
  phase: Phase;
  proposal: Proposal | null;
  confirmed: Proposal | null;
  rejections: number;
  /** Increments whenever a phase with an open question is entered. */
  questionSeq: number;
}

export const initialFlowState: FlowState = {
  phase: 'idle',
  proposal: null,
  confirmed: null,
  rejections: 0,
  questionSeq: 0,
};

export const PHASE_TIMERS: Partial<Record<Phase, number>> = {
  detect: 2500,
  negotiate: 3000,
  summary: 15000,
};

export function questionKind(phase: Phase): 'yesno' | 'ackOnly' | null {
  switch (phase) {
    case 'think':
    case 'negotiateConfirm':
      return 'yesno';
    case 'summary':
    case 'reminder':
      return 'ackOnly';
    default:
      return null;
  }
}

function enter(state: FlowState, phase: Phase, patch: Partial<FlowState> = {}): FlowState {
  const next = { ...state, ...patch, phase };
  return questionKind(phase) == null ? next : { ...next, questionSeq: state.questionSeq + 1 };
}

const isYes = (input: FlowInput): boolean =>
  input.type === 'forceNext' || (input.type === 'answer' && input.answer === 'yes');
const isNo = (input: FlowInput): boolean => input.type === 'answer' && input.answer === 'no';

/** Returns the next state, or null when the input is not allowed in the current phase. */
export function transition(
  state: FlowState,
  input: FlowInput,
  scenario: Scenario,
): FlowState | null {
  if (input.type === 'reset') {
    return initialFlowState;
  }

  switch (state.phase) {
    case 'idle':
      return input.type === 'startSession' ? enter(initialFlowState, 'listening') : null;

    case 'listening':
      return input.type === 'triggerProposal' || input.type === 'forceNext'
        ? enter(state, 'detect', { proposal: scenario.initialProposal })
        : null;

    case 'detect':
      return input.type === 'timerElapsed' || input.type === 'forceNext'
        ? enter(state, 'think', { proposal: scenario.agentCounter })
        : null;

    case 'think':
      if (isYes(input)) return enter(state, 'negotiate', { confirmed: state.proposal });
      if (isNo(input)) return enter(state, 'listenAgain', { rejections: state.rejections + 1 });
      return null;

    case 'listenAgain':
      if (input.type === 'submitAlternative') {
        return enter(state, 'think', { proposal: input.proposal });
      }
      return input.type === 'forceNext'
        ? enter(state, 'think', { proposal: scenario.agentCounter })
        : null;

    case 'negotiate':
      return input.type === 'timerElapsed' || input.type === 'forceNext'
        ? enter(state, 'negotiateConfirm')
        : null;

    case 'negotiateConfirm':
      if (isYes(input)) return enter(state, 'summary');
      if (isNo(input)) {
        return enter(state, 'listenAgain', { rejections: state.rejections + 1, confirmed: null });
      }
      return null;

    case 'summary':
      return isYes(input) || input.type === 'timerElapsed' ? enter(state, 'waitDay') : null;

    case 'waitDay':
      return input.type === 'timeSkip' || input.type === 'forceNext'
        ? enter(state, 'reminder')
        : null;

    case 'reminder':
      return isYes(input) ? enter(state, 'done') : null;

    case 'done':
      return null;
  }
}
