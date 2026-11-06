import type { Sensitivity } from './gestures/head-gesture-detector.js';
import type { Lang } from './i18n/strings.js';

/** Headset-side session settings shared by the overlay, gesture and flow code. */
export interface AppState {
  lang: Lang;
  sensitivity: Sensitivity;
  participantId: string | null;
  sessionId: string | null;
  sessionStartMs: number;
  xrActive: boolean;
}

export const appState: AppState = {
  lang: 'de',
  sensitivity: 'medium',
  participantId: null,
  sessionId: null,
  sessionStartMs: 0,
  xrActive: false,
};
