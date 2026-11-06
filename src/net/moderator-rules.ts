import type { Phase } from '../flow/flow-machine.js';
import type { CommandType } from './messages.js';

const ALWAYS: CommandType[] = ['setLang', 'setSensitivity', 'reset'];

const BY_PHASE: Record<Phase, CommandType[]> = {
  idle: ['startSession'],
  listening: ['triggerProposal', 'forceNext'],
  detect: ['forceNext'],
  think: ['forceNext'],
  listenAgain: ['submitAlternative', 'submitFreeText', 'forceNext'],
  negotiate: ['forceNext'],
  negotiateConfirm: ['forceNext'],
  summary: ['forceNext'],
  waitDay: ['timeSkip', 'forceNext'],
  reminder: ['forceNext'],
  done: [],
};

/** Which moderator buttons are active in a phase (spec section 8). */
export function enabledCommands(phase: Phase): CommandType[] {
  return [...BY_PHASE[phase], ...ALWAYS];
}
