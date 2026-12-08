import type { AnswerVia, Phase } from '../flow/flow-machine.js';
import type { Sensitivity } from '../gestures/head-gesture-detector.js';
import type { Lang } from '../i18n/strings.js';
import type { Slot } from '../scenario/types.js';

/**
 * Messages between headset, moderator page and the dev-server relay.
 * They travel as custom events over Vite's HMR WebSocket.
 */
export const EV_COMMAND = 'termini:command';
export const EV_STATE = 'termini:state';
export const EV_LOG = 'termini:log';
export const EV_HELLO = 'termini:hello';
export const EV_EXPORT = 'termini:export';
export const EV_SUMMARY = 'termini:summary';

export type Command =
  | { type: 'startSession'; participantId: string; lang: Lang }
  | { type: 'setLang'; lang: Lang }
  | { type: 'triggerProposal' }
  | { type: 'submitAlternative'; presetId: string }
  | { type: 'submitFreeText'; text: string; slot: Slot }
  | { type: 'timeSkip' }
  | { type: 'forceNext' }
  | { type: 'setSensitivity'; level: Sensitivity }
  | { type: 'reset' };

export type CommandType = Command['type'];

export interface StateMsg {
  sessionId: string | null;
  participantId: string | null;
  phase: Phase;
  proposalLabel: string | null;
  lang: Lang;
  sensitivity: Sensitivity;
  xrActive: boolean;
  lastGesture: { kind: string; amplitudeDeg: number; atMs: number } | null;
  /** Added by the relay: how many headset pages are live and whether this one receives commands. */
  headsets?: { count: number; controlled: boolean };
}

export type LogType =
  | 'session_start'
  | 'session_end'
  | 'xr_start'
  | 'xr_end'
  | 'phase_enter'
  | 'phase_exit'
  | 'gesture_detected'
  | 'gesture_ignored'
  | 'button'
  | 'view_toggle'
  | 'decision'
  | 'moderator'
  | 'command_rejected'
  | 'lang_change'
  | 'sensitivity_change'
  | 'tts_unavailable'
  | 'disconnect'
  | 'reconnect';

export interface LogEvent {
  /** Milliseconds since session start. */
  t: number;
  iso: string;
  session: string;
  participant: string;
  lang: Lang;
  phase: Phase;
  type: LogType;
  data: Record<string, unknown>;
}

export interface SessionSummary {
  totalMs: number;
  msToFirstDecision: number | null;
  rejections: number;
  decisionsByVia: Record<AnswerVia, number>;
  ignoredGestures: number;
  forcedSteps: number;
}

export interface SummaryMsg {
  session: string;
  path: string;
  summary: SessionSummary;
  /** Shown instead of the log path, e.g. in static mode where logs are downloads. */
  note?: string;
}
