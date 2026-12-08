import { VisibilityState, type World } from '@iwsdk/core';
import { appState } from '../app-state.js';
import { speak } from '../audio/speech.js';
import { gestureGate } from '../gestures/gate.js';
import { type DetectedGesture, gestureHub } from '../gestures/head-gesture-system.js';
import { t } from '../i18n/strings.js';
import type { Bridge } from '../net/bridge.js';
import { sessionId } from '../net/log-tools.js';
import type { Command, LogEvent, LogType, StateMsg } from '../net/messages.js';
import type { ButtonId, OverlayManager } from '../overlays/overlay-manager.js';
import { freeTextProposal } from '../scenario/cafe.js';
import { departureTime, minutesBetween, timeSkipTime } from '../scenario/time.js';
import type { Scenario } from '../scenario/types.js';
import {
  type AnswerVia,
  type FlowInput,
  type FlowState,
  PHASE_TIMERS,
  initialFlowState,
  questionKind,
  transition,
} from './flow-machine.js';
import { proposalLabel } from './labels.js';

const HEARTBEAT_MS = 2000;

/**
 * Drives the café flow on the headset: feeds gestures, buttons and moderator
 * commands into the pure flow machine and reacts to phase changes with
 * overlays, timers, audio, state messages and log events.
 */
export class FlowController {
  private state: FlowState = initialFlowState;
  private phaseEnteredAt = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private answering = false;
  private lastGesture: StateMsg['lastGesture'] = null;

  constructor(
    private readonly world: World,
    private readonly overlay: OverlayManager,
    private readonly bridge: Bridge,
    private readonly scenario: Scenario,
  ) {}

  start(): void {
    this.bridge.onCommand((c) => this.onCommand(c));
    this.overlay.onButton((id) => this.onButton(id));
    this.overlay.onView((view, open) => this.log('view_toggle', { view, open }));
    gestureHub.activeCard = () => this.overlay.activeCardObject();
    gestureHub.listeners.add((g) => this.onGesture(g));
    this.world.visibilityState.subscribe((v) => {
      const xrActive = v !== VisibilityState.NonImmersive;
      if (xrActive !== appState.xrActive) {
        appState.xrActive = xrActive;
        this.log(xrActive ? 'xr_start' : 'xr_end');
      }
      this.overlay.setChrome(xrActive, appState.sessionId != null);
      this.publish();
    });
    setInterval(() => this.publish(), HEARTBEAT_MS);
    this.overlay.show(this.state.phase, this.state);
    this.overlay.setChrome(appState.xrActive, false);
    this.publish();
  }

  private onCommand(c: Command): void {
    if (c.type === 'setLang') {
      appState.lang = c.lang;
      this.overlay.relocalize();
      this.log('lang_change', { value: c.lang });
      this.publish();
      return;
    }
    if (c.type === 'setSensitivity') {
      appState.sensitivity = c.level;
      this.log('sensitivity_change', { value: c.level });
      this.publish();
      return;
    }

    if (c.type === 'startSession' && this.state.phase === 'idle') {
      appState.participantId = c.participantId;
      appState.lang = c.lang;
      appState.sessionId = sessionId(c.participantId, new Date());
      appState.sessionStartMs = Date.now();
      this.log('session_start', { scenario: this.scenario.id, source: this.scenario.source });
      this.overlay.setChrome(appState.xrActive, true);
    }
    this.log('moderator', { action: c.type, payload: c });

    const input = this.toInput(c);
    if (input == null) return;
    const kind = questionKind(this.state.phase);
    const wasQuestion = kind != null && c.type === 'forceNext';
    if (!this.apply(input)) {
      this.log('command_rejected', { action: c.type, phase: this.state.phase });
      return;
    }
    if (wasQuestion) this.log('decision', { answer: 'yes', via: 'moderator' satisfies AnswerVia });
  }

  private toInput(c: Command): FlowInput | null {
    switch (c.type) {
      case 'startSession':
      case 'triggerProposal':
      case 'timeSkip':
      case 'forceNext':
        return { type: c.type };
      case 'submitAlternative': {
        const proposal = this.scenario.alternatives.find((a) => a.id === c.presetId);
        if (proposal == null) {
          this.log('command_rejected', { action: c.type, reason: 'unknownPreset', presetId: c.presetId });
          return null;
        }
        return { type: 'submitAlternative', proposal };
      }
      case 'submitFreeText':
        return { type: 'submitAlternative', proposal: freeTextProposal(c.text, c.slot, this.scenario) };
      case 'reset':
        if (appState.sessionId != null) this.log('session_end', { reason: 'reset' });
        appState.sessionId = null;
        appState.participantId = null;
        this.overlay.setChrome(appState.xrActive, false);
        return { type: 'reset' };
      default:
        return null;
    }
  }

  private onButton(id: ButtonId): void {
    if (id === 'start') {
      this.log('button', { id });
      void this.world.launchXR();
      return;
    }
    this.log('button', { id });
    this.answer(id === 'no' ? 'no' : 'yes', 'button');
  }

  private onGesture(g: DetectedGesture): void {
    this.lastGesture = { kind: g.kind, amplitudeDeg: Math.round(g.amplitudeDeg * 10) / 10, atMs: Date.now() };
    const card = this.overlay.activeCard();
    const verdict = gestureGate({
      kind: g.kind,
      question: questionKind(this.state.phase),
      msSinceShown: card == null ? 0 : performance.now() - card.shownAtMs,
      angleDeg: g.angleDeg,
    });
    const data = {
      kind: g.kind,
      amplitudeDeg: this.lastGesture.amplitudeDeg,
      durationMs: Math.round(g.durationMs),
      angleDeg: Math.round(g.angleDeg),
      cardInView: verdict.ok || verdict.reason !== 'notLooking',
    };
    if (!verdict.ok) {
      this.log('gesture_ignored', { ...data, reason: verdict.reason });
      this.publish();
      return;
    }
    this.log('gesture_detected', data);
    this.answer(g.kind === 'nod' ? 'yes' : 'no', 'gesture');
  }

  /** Accepts one answer per question, shows 0.5 s feedback, then transitions. */
  private answer(answer: 'yes' | 'no', via: AnswerVia): void {
    const kind = questionKind(this.state.phase);
    if (this.answering || kind == null || (kind === 'ackOnly' && answer === 'no')) return;
    this.answering = true;
    const seq = this.state.questionSeq;
    this.log('decision', { answer, via });
    void this.overlay.showFeedback(answer).then(() => {
      this.answering = false;
      if (this.state.questionSeq !== seq) return; // moderator moved on meanwhile
      this.apply({ type: 'answer', answer, via });
    });
  }

  private apply(input: FlowInput): boolean {
    const next = transition(this.state, input, this.scenario);
    if (next == null) return false;
    const prev = this.state;
    this.state = next;
    if (prev.phase !== next.phase || prev.questionSeq !== next.questionSeq) this.enterPhase(prev);
    return true;
  }

  private enterPhase(prev: FlowState): void {
    const now = Date.now();
    if (prev.phase !== 'idle') {
      this.log('phase_exit', { phase: prev.phase, durationMs: now - this.phaseEnteredAt }, prev.phase);
    }
    this.phaseEnteredAt = now;
    const phase = this.state.phase;
    if (phase !== 'idle') this.log('phase_enter', { phase });

    if (this.timer != null) clearTimeout(this.timer);
    this.timer = null;
    const ms = PHASE_TIMERS[phase];
    if (ms != null) {
      const seq = this.state.questionSeq;
      this.timer = setTimeout(() => {
        this.timer = null;
        if (this.state.phase === phase && this.state.questionSeq === seq) this.apply({ type: 'timerElapsed' });
      }, ms);
    }

    gestureHub.resetRequested = true;
    this.answering = false;
    this.overlay.show(phase, this.state);

    if (phase === 'summary') this.overlay.playChime();
    if (phase === 'reminder') {
      this.overlay.playChime();
      const slot = this.state.confirmed?.slot ?? this.scenario.agentCounter.slot;
      const minutes = minutesBetween(timeSkipTime(slot), departureTime(this.scenario, slot));
      if (!speak(t(appState.lang, 'reminderSpeech', { minutes: String(minutes) }), appState.lang)) {
        this.log('tts_unavailable');
      }
    }
    if (phase === 'done') {
      this.log('session_end', { reason: 'done' });
      this.overlay.setChrome(appState.xrActive, true);
    }
    this.publish();
  }

  private publish(): void {
    const p = this.state.proposal;
    this.bridge.sendState({
      sessionId: appState.sessionId,
      participantId: appState.participantId,
      phase: this.state.phase,
      proposalLabel: p == null ? null : proposalLabel(p, appState.lang),
      lang: appState.lang,
      sensitivity: appState.sensitivity,
      xrActive: appState.xrActive,
      lastGesture: this.lastGesture,
    });
  }

  private log(type: LogType, data: Record<string, unknown> = {}, phase = this.state.phase): void {
    if (appState.sessionId == null || appState.participantId == null) return;
    const now = Date.now();
    const event: LogEvent = {
      t: now - appState.sessionStartMs,
      iso: new Date(now).toISOString(),
      session: appState.sessionId,
      participant: appState.participantId,
      lang: appState.lang,
      phase,
      type,
      data,
    };
    this.bridge.log(event);
  }
}
