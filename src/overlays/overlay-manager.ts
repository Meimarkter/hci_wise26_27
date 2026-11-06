import {
  AudioSource,
  AudioUtils,
  type Entity,
  Object3D,
  RayInteractable,
  type UIKitMLAsset,
  type World,
} from '@iwsdk/core';
import { appState } from '../app-state.js';
import type { FlowState, Phase } from '../flow/flow-machine.js';
import { formatDay, formatTime, formatWeekday } from '../i18n/format.js';
import { type StringKey, t } from '../i18n/strings.js';
import { departureTime, minutesBetween, timeSkipTime } from '../scenario/time.js';
import type { Scenario } from '../scenario/types.js';
import { LazyFollow } from './overlay-components.js';

type PanelId =
  | 'status-chip'
  | 'card-detect'
  | 'card-think'
  | 'card-listen'
  | 'card-negotiate'
  | 'card-summary'
  | 'card-reminder'
  | 'time-banner'
  | 'gesture-feedback'
  | 'start';

export type ButtonId = 'yes' | 'no' | 'ok' | 'ack' | 'start';

/** The part of a UIKit element this module uses. */
interface El {
  setProperties(props: Record<string, unknown>): void;
  addEventListener(type: string, cb: () => void): void;
  removeEventListener(type: string, cb: () => void): void;
}

interface Panel {
  id: PanelId;
  doc: UIKitMLAsset;
  entity: Entity;
  visible: boolean;
  shownAtMs: number;
}

/** Placement per panel: metres in front of the head, degrees above/below the horizon. */
const LAYOUT: Record<PanelId, { distance: number; elevationDeg: number; scale: number; deadzoneDeg: number }> = {
  'status-chip': { distance: 1.3, elevationDeg: 18, scale: 0.1, deadzoneDeg: 20 },
  'card-detect': { distance: 1.1, elevationDeg: -15, scale: 0.1, deadzoneDeg: 12 },
  'card-think': { distance: 1.1, elevationDeg: -15, scale: 0.1, deadzoneDeg: 12 },
  'card-listen': { distance: 1.1, elevationDeg: -15, scale: 0.1, deadzoneDeg: 12 },
  'card-negotiate': { distance: 1.1, elevationDeg: -15, scale: 0.1, deadzoneDeg: 12 },
  'card-summary': { distance: 1.1, elevationDeg: -15, scale: 0.1, deadzoneDeg: 12 },
  'card-reminder': { distance: 1.1, elevationDeg: -15, scale: 0.1, deadzoneDeg: 12 },
  'time-banner': { distance: 1.2, elevationDeg: 8, scale: 0.08, deadzoneDeg: 12 },
  'gesture-feedback': { distance: 1.0, elevationDeg: -15, scale: 0.08, deadzoneDeg: 12 },
  start: { distance: 1.2, elevationDeg: -8, scale: 0.1, deadzoneDeg: 12 },
};

const CARD_FOR_PHASE: Partial<Record<Phase, PanelId>> = {
  detect: 'card-detect',
  think: 'card-think',
  listenAgain: 'card-listen',
  negotiate: 'card-negotiate',
  negotiateConfirm: 'card-negotiate',
  summary: 'card-summary',
  reminder: 'card-reminder',
};

const BUTTONS: Array<[PanelId, string, ButtonId]> = [
  ['card-think', 'btn-yes', 'yes'],
  ['card-think', 'btn-no', 'no'],
  ['card-negotiate', 'btn-yes', 'yes'],
  ['card-negotiate', 'btn-no', 'no'],
  ['card-summary', 'btn-ok', 'ok'],
  ['card-reminder', 'btn-ack', 'ack'],
  ['start', 'btn-start', 'start'],
];

const COLORS = {
  cell: '#2a2d35',
  busy: '#b45309',
  proposed: '#3b82f6',
  mapBlock: '#23262e',
  mapPark: '#14532d',
  mapRoute: '#2563eb',
  mapStart: '#60a5fa',
  mapEnd: '#f59e0b',
  haloA: '#1e3a8a',
  haloB: '#2563eb',
  chipActive: '#3b82f6',
  chipIdle: '#4b5563',
};

/** Stylised route from Uni (bottom left) to Thai Lotus (top right) on the 7x5 map. */
const MAP_ROUTE: Array<[number, number]> = [
  [4, 0], [4, 1], [4, 2], [3, 2], [2, 2], [2, 3], [2, 4], [2, 5], [1, 5], [0, 5], [0, 6],
];
const MAP_PARK: Array<[number, number]> = [[3, 4], [3, 5], [4, 4], [4, 5]];

const FEEDBACK_MS = 500;
const BANNER_MS = 2500;
const PILL_STEP_MS = 700;
const HALO_STEP_MS = 600;

/**
 * Owns all overlay panels: instantiates them, places them with LazyFollow,
 * shows the card for the current phase and fills its texts in the active language.
 */
export class OverlayManager {
  private panels = new Map<PanelId, Panel>();
  private buttonListeners = new Set<(id: ButtonId) => void>();
  private chime: Entity | null = null;
  private phase: Phase = 'idle';
  private flow: FlowState | null = null;
  private pillTimer: ReturnType<typeof setInterval> | null = null;
  private haloTimer: ReturnType<typeof setInterval> | null = null;
  private bannerTimer: ReturnType<typeof setTimeout> | null = null;
  private pillIndex = 0;

  private constructor(
    private readonly world: World,
    private readonly scenario: Scenario,
  ) {}

  static async create(world: World, scenario: Scenario): Promise<OverlayManager> {
    const manager = new OverlayManager(world, scenario);
    await manager.init();
    return manager;
  }

  private async init(): Promise<void> {
    for (const id of Object.keys(LAYOUT) as PanelId[]) {
      const doc = await this.world.assets.instantiate<UIKitMLAsset>(id);
      doc.name = id;
      doc.scale.setScalar(LAYOUT[id].scale);
      doc.visible = false;
      const entity = this.world.createTransformEntity(doc);
      entity.addComponent(LazyFollow, {
        distance: LAYOUT[id].distance,
        elevationDeg: LAYOUT[id].elevationDeg,
        deadzoneDeg: LAYOUT[id].deadzoneDeg,
      });
      this.panels.set(id, { id, doc, entity, visible: false, shownAtMs: 0 });
    }

    for (const [panelId, elementId, buttonId] of BUTTONS) {
      const el = this.el(panelId, elementId);
      el?.addEventListener('click', () => {
        if (this.panels.get(panelId)?.visible) this.emitButton(buttonId);
      });
    }

    const chime = new Object3D();
    chime.name = 'chime';
    this.chime = this.world.createTransformEntity(chime);
    this.chime.addComponent(AudioSource, { src: './audio/chime.mp3', positional: false, volume: 0.6 });
  }

  onButton(cb: (id: ButtonId) => void): () => void {
    this.buttonListeners.add(cb);
    return () => this.buttonListeners.delete(cb);
  }

  /** The visible card the user is asked about, for the gesture gates. */
  activeCard(): { object3D: Object3D; shownAtMs: number } | null {
    const id = CARD_FOR_PHASE[this.phase];
    const panel = id == null ? undefined : this.panels.get(id);
    return panel?.visible ? { object3D: panel.doc, shownAtMs: panel.shownAtMs } : null;
  }

  /** Allocation-free variant of activeCard() for per-frame use. */
  activeCardObject(): Object3D | null {
    const id = CARD_FOR_PHASE[this.phase];
    const panel = id == null ? undefined : this.panels.get(id);
    return panel?.visible ? panel.doc : null;
  }

  playChime(): void {
    if (this.chime != null) AudioUtils.play(this.chime);
  }

  /** Shows the card for `phase` (hiding all others) and fills its texts. */
  show(phase: Phase, flow: FlowState): void {
    const previousCard = CARD_FOR_PHASE[this.phase];
    const questionChanged = this.flow?.questionSeq !== flow.questionSeq;
    this.phase = phase;
    this.flow = flow;
    const card = CARD_FOR_PHASE[phase];
    for (const id of this.panels.keys()) {
      if (id.startsWith('card-')) {
        this.setVisible(id, id === card, id !== previousCard || questionChanged);
      }
    }
    this.setVisible('gesture-feedback', false);
    if (phase === 'reminder') this.showBanner();
    this.updateAnimations();
    this.render();
  }

  /** Shows or hides overlays that depend on immersive mode and session state. */
  setChrome(xrActive: boolean, sessionActive: boolean): void {
    this.setVisible('start', !xrActive);
    this.setVisible('status-chip', sessionActive);
    this.render();
  }

  /** Re-applies all texts, e.g. after a language switch. */
  relocalize(): void {
    this.render();
  }

  async showFeedback(answer: 'yes' | 'no'): Promise<void> {
    this.el('gesture-feedback', 'fb-yes')?.setProperties({ display: answer === 'yes' ? 'flex' : 'none' });
    this.el('gesture-feedback', 'fb-no')?.setProperties({ display: answer === 'no' ? 'flex' : 'none' });
    this.setVisible('gesture-feedback', true);
    await new Promise((resolve) => setTimeout(resolve, FEEDBACK_MS));
    this.setVisible('gesture-feedback', false);
  }

  private emitButton(id: ButtonId): void {
    for (const cb of this.buttonListeners) cb(id);
  }

  private el(panel: PanelId, id: string): El | undefined {
    return this.panels.get(panel)?.doc.getElementById(id) as El | undefined;
  }

  private text(panel: PanelId, id: string, key: StringKey, vars?: Record<string, string>): void {
    this.el(panel, id)?.setProperties({ text: t(appState.lang, key, vars) });
  }

  private raw(panel: PanelId, id: string, text: string): void {
    this.el(panel, id)?.setProperties({ text });
  }

  private setVisible(id: PanelId, visible: boolean, restart = true): void {
    const panel = this.panels.get(id);
    if (panel == null) return;
    if (visible && (!panel.visible || restart)) {
      panel.shownAtMs = performance.now();
      if (!panel.visible) panel.entity.setValue(LazyFollow, 'snap', true);
    }
    if (panel.visible === visible) return;
    panel.visible = visible;
    panel.doc.visible = visible;
    // Hidden panels must not catch rays meant for the visible card.
    if (visible && !panel.entity.hasComponent(RayInteractable)) {
      panel.entity.addComponent(RayInteractable);
    } else if (!visible && panel.entity.hasComponent(RayInteractable)) {
      panel.entity.removeComponent(RayInteractable);
    }
  }

  private showBanner(): void {
    this.setVisible('time-banner', true);
    if (this.bannerTimer != null) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.setVisible('time-banner', false), BANNER_MS);
  }

  private updateAnimations(): void {
    const negotiating = this.phase === 'negotiate';
    if (negotiating && this.pillTimer == null) {
      this.pillIndex = 0;
      this.pillTimer = setInterval(() => {
        this.pillIndex = (this.pillIndex + 1) % this.scenario.negotiation.candidates.length;
        this.render();
      }, PILL_STEP_MS);
    } else if (!negotiating && this.pillTimer != null) {
      clearInterval(this.pillTimer);
      this.pillTimer = null;
    }

    const listening = this.phase === 'listenAgain';
    if (listening && this.haloTimer == null) {
      let on = false;
      this.haloTimer = setInterval(() => {
        on = !on;
        this.el('card-listen', 'listen-mic')?.setProperties({
          backgroundColor: on ? COLORS.haloB : COLORS.haloA,
        });
      }, HALO_STEP_MS);
    } else if (!listening && this.haloTimer != null) {
      clearInterval(this.haloTimer);
      this.haloTimer = null;
    }
  }

  private render(): void {
    const lang = appState.lang;
    const s = this.scenario;
    const flow = this.flow;

    this.text('status-chip', 'chip-text', this.phase === 'done' ? 'chipIdle' : 'chipActive');
    this.el('status-chip', 'chip-root')?.setProperties({
      borderColor: this.phase === 'done' ? COLORS.chipIdle : COLORS.chipActive,
    });
    this.text('start', 'start-body', 'startBody');
    this.text('start', 'btn-start-label', 'startButton');

    const initial = s.initialProposal.slot;
    this.text('card-detect', 'detect-eyebrow', 'detectEyebrow');
    this.raw('card-detect', 'detect-title', s.title[lang]);
    this.text('card-detect', 'detect-time', 'detectWhen', {
      day: formatDay(lang, initial),
      time: formatTime(lang, initial),
    });
    this.text('card-detect', 'detect-status', 'detectFree');

    const proposal = flow?.proposal;
    if (proposal != null) {
      const isCounter = proposal.id === s.agentCounter.id;
      const when = `${formatDay(lang, proposal.slot)}, ${formatTime(lang, proposal.slot)}`;
      const label = proposal.label == null ? when : `${proposal.label[lang]} | ${when}`;
      if (isCounter) {
        this.text('card-think', 'think-eyebrow', 'thinkEyebrow');
        this.text('card-think', 'think-title', 'thinkCounterTitle', {
          day: formatDay(lang, proposal.slot),
          time: formatTime(lang, proposal.slot),
        });
        this.raw('card-think', 'think-body', proposal.comment[lang]);
      } else {
        this.text('card-think', 'think-eyebrow', 'thinkAltEyebrow');
        this.text('card-think', 'think-title', 'thinkAltTitle', { label });
        this.text('card-think', 'think-body', 'thinkAltBody', { label, comment: proposal.comment[lang] });
      }
      this.el('card-think', 'load')?.setProperties({ display: isCounter ? 'flex' : 'none' });
    }
    this.renderLoad();
    this.text('card-think', 'think-hint', 'gestureHint');
    this.text('card-think', 'btn-yes-label', 'btnYes');
    this.text('card-think', 'btn-no-label', 'btnNo');

    this.text('card-listen', 'listen-title', 'listenTitle');
    this.text('card-listen', 'listen-body', 'listenBody');

    const confirmed = flow?.confirmed?.slot ?? s.agentCounter.slot;
    const result = s.negotiation.result;
    const settled = this.phase !== 'negotiate';
    this.text('card-negotiate', 'neg-label', 'negLabel');
    this.text('card-negotiate', 'neg-agent-m', 'negAgentM');
    this.text('card-negotiate', 'neg-agent-t', 'negAgentT');
    this.raw('card-negotiate', 'neg-pill', settled ? result.place : s.negotiation.candidates[this.pillIndex]);
    this.el('card-negotiate', 'neg-result')?.setProperties({ display: settled ? 'flex' : 'none' });
    this.text('card-negotiate', 'shared-title', 'sharedTitle');
    this.text('card-negotiate', 'shared-time', 'sharedTime', {
      day: formatDay(lang, confirmed),
      time: formatTime(lang, confirmed),
    });
    this.text('card-negotiate', 'shared-food', 'sharedFood', { food: result.food[lang] });
    this.text('card-negotiate', 'shared-budget', 'sharedBudget', { budget: result.budget[lang] });
    this.text('card-negotiate', 'private-title', 'privateTitle');
    this.text('card-negotiate', 'private-body', 'privateBody');
    this.text('card-negotiate', 'neg-confirm', 'negConfirm');
    this.text('card-negotiate', 'btn-yes-label', 'btnYes');
    this.text('card-negotiate', 'btn-no-label', 'btnNo');

    const leave = departureTime(s, confirmed);
    this.text('card-summary', 'sum-done', 'sumDone');
    this.raw('card-summary', 'sum-title', s.title[lang]);
    this.text('card-summary', 'sum-when', 'sumWhen', {
      day: formatDay(lang, confirmed),
      time: formatTime(lang, confirmed),
      place: result.place,
    });
    this.raw('card-summary', 'map-from', s.route.from[lang]);
    this.raw('card-summary', 'map-to', s.route.to);
    this.text('card-summary', 'sum-route', 'sumRoute', {
      minutes: String(s.route.walkMinutes),
      time: formatTime(lang, leave),
    });
    this.text('card-summary', 'btn-ok-label', 'btnOk');
    this.renderMap();

    const skip = timeSkipTime(confirmed);
    this.text('card-reminder', 'rem-when', 'remWhen', { time: formatTime(lang, confirmed) });
    this.text('card-reminder', 'rem-title', 'remTitle', { title: s.title[lang], place: result.place });
    this.text('card-reminder', 'rem-go', 'remGo', { minutes: String(minutesBetween(skip, leave)) });
    this.text('card-reminder', 'btn-ack-label', 'btnAck');
    this.text('time-banner', 'banner-text', 'bannerText', {
      day: formatWeekday(lang, skip),
      time: formatTime(lang, skip),
    });
  }

  private renderLoad(): void {
    const s = this.scenario;
    const hours = s.busyTomorrow.reduce((sum, [from, to]) => sum + (to - from), 0);
    this.text('card-think', 'load-label', 'loadLabel', { hours: String(hours) });
    for (let h = 7; h <= 21; h++) {
      const busy = s.busyTomorrow.some(([from, to]) => h >= from && h < to);
      const proposed = h === s.initialProposal.slot.hour;
      this.el('card-think', `load-h${h}`)?.setProperties({
        backgroundColor: proposed ? COLORS.proposed : busy ? COLORS.busy : COLORS.cell,
      });
    }
  }

  private renderMap(): void {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 7; c++) {
        let color = COLORS.mapBlock;
        if (MAP_PARK.some(([pr, pc]) => pr === r && pc === c)) color = COLORS.mapPark;
        const routeIndex = MAP_ROUTE.findIndex(([rr, rc]) => rr === r && rc === c);
        if (routeIndex === 0) color = COLORS.mapStart;
        else if (routeIndex === MAP_ROUTE.length - 1) color = COLORS.mapEnd;
        else if (routeIndex > 0) color = COLORS.mapRoute;
        this.el('card-summary', `map-r${r}c${c}`)?.setProperties({ backgroundColor: color });
      }
    }
  }
}
