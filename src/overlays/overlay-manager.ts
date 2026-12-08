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
import { dayOfMonth, formatDay, formatDayShort, formatTime, formatWeekday } from '../i18n/format.js';
import { type StringKey, t } from '../i18n/strings.js';
import { departureTime, minutesBetween, timeSkipTime } from '../scenario/time.js';
import type { Proposal, Scenario } from '../scenario/types.js';
import {
  type Block,
  MAX_DAY_ENTRIES,
  WEEK_DAYS,
  dayBlock,
  entriesOn,
  familyConflicts,
  proposalBlock,
} from './day-view.js';
import { LazyFollow } from './overlay-components.js';
import {
  BANNER_ELEVATION_DEG,
  CARD_DISTANCE_M,
  CARD_ELEVATION_DEG,
  CARD_SCALE,
  CARD_WIDTH_PX,
  CHIP_ELEVATION_DEG,
  FAMILY_AZIMUTH_DEG,
  WEEK_AZIMUTH_DEG,
  cardAzimuthDeg,
} from './view-layout.js';

type PanelId =
  | 'status-chip'
  | 'card-detect'
  | 'card-think'
  | 'card-listen'
  | 'card-negotiate'
  | 'card-summary'
  | 'card-reminder'
  | 'family-day'
  | 'calendar-button'
  | 'calendar-week'
  | 'time-banner'
  | 'gesture-feedback'
  | 'start';

export type ButtonId = 'yes' | 'no' | 'ok' | 'ack' | 'start';

/** Views the test person opens and closes without answering anything. */
export type ViewId = 'family' | 'week';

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

interface Placement {
  /** Metres from the head. */
  distance: number;
  /** Degrees right (+) or left (-) of the conversation partner. */
  azimuthDeg: number;
  /** Degrees above (+) or below (-) the horizon. */
  elevationDeg: number;
  scale: number;
}

/** A card `widthPx` UIKit pixels wide, right of the free middle (see view-layout.ts). */
const card = (widthPx = CARD_WIDTH_PX): Placement => ({
  distance: CARD_DISTANCE_M,
  azimuthDeg: cardAzimuthDeg(widthPx),
  elevationDeg: CARD_ELEVATION_DEG,
  scale: CARD_SCALE,
});

/**
 * Where each panel appears. The middle of the view stays free for the
 * conversation partner: cards to the right of it, the status chip above the
 * cards, the time banner above the partner's head.
 */
const LAYOUT: Record<PanelId, Placement> = {
  'status-chip': { ...card(), elevationDeg: CHIP_ELEVATION_DEG },
  'card-detect': card(),
  'card-think': card(),
  'card-listen': card(),
  'card-negotiate': card(),
  'card-summary': card(),
  'card-reminder': card(360),
  // Beside the proposal card, where its plus points (opened on demand).
  'family-day': { ...card(), azimuthDeg: FAMILY_AZIMUTH_DEG },
  // Left of the partner, mirroring the cards and the status chip.
  'calendar-button': { ...card(), azimuthDeg: WEEK_AZIMUTH_DEG, elevationDeg: CHIP_ELEVATION_DEG },
  'calendar-week': { ...card(), azimuthDeg: WEEK_AZIMUTH_DEG },
  'time-banner': { ...card(), azimuthDeg: 0, elevationDeg: BANNER_ELEVATION_DEG },
  // In front of the card, same apparent size.
  'gesture-feedback': { ...card(), distance: 0.9, scale: CARD_SCALE * 0.9 },
  // Browser page before AR starts: straight ahead, nobody to keep free.
  start: { distance: 1.2, azimuthDeg: 0, elevationDeg: -10, scale: 0.12 },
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

/**
 * Runtime colours, matching the frosted glass panels in public/ui (light glass,
 * dark text, Apple system blue as accent). The summary map is an image with the
 * route from Uni to Thai Lotus baked in (public/ui/img/map-route.webp).
 */
const COLORS = {
  blue: '#007aff',
  white: '#ffffff',
  text: '#1c1c1e',
  muted: '#3a3a3c',
  clear: '#00000000',
  pillIdle: '#eef0f3cc',
  toggleIdle: '#ffffffd9',
  proposalFill: '#007aff26',
  proposalText: '#0a4fb5',
  ok: '#248a3d',
  okFill: '#34c7591f',
  warn: '#b25000',
  warnFill: '#ff9f0a26',
  haloA: '#007aff',
  haloB: '#5ac8fa',
  // #rrggbbaa: the chip rim stays slightly see-through like the other glass edges.
  chipActive: '#007affb3',
  chipIdle: '#8e8e93b3',
};

/** Phases in which OnTime's appointment is in the calendar (filled) or still open (outlined) in the week view. */
const ENTERED_PHASES: Phase[] = ['summary', 'waitDay', 'reminder', 'done'];
const OPEN_PHASES: Phase[] = ['detect', 'think', 'negotiate', 'negotiateConfirm'];

/** Diameter of the plus beside the proposal (card-think.uikitml, .fam). */
const FAMILY_TOGGLE_PX = 34;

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
  private viewListeners = new Set<(view: ViewId, open: boolean) => void>();
  private familyOpen = false;
  private weekOpen = false;
  private sessionActive = false;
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
        azimuthDeg: LAYOUT[id].azimuthDeg,
        elevationDeg: LAYOUT[id].elevationDeg,
      });
      this.panels.set(id, { id, doc, entity, visible: false, shownAtMs: 0 });
    }

    for (const [panelId, elementId, buttonId] of BUTTONS) {
      const el = this.el(panelId, elementId);
      el?.addEventListener('click', () => {
        if (this.panels.get(panelId)?.visible) this.emitButton(buttonId);
      });
    }

    this.el('card-think', 'fam-toggle')?.addEventListener('click', () => {
      if (this.panels.get('card-think')?.visible) this.setView('family', !this.familyOpen);
    });
    this.el('calendar-button', 'cal-btn')?.addEventListener('click', () => {
      if (this.panels.get('calendar-button')?.visible) this.setView('week', !this.weekOpen);
    });
    this.el('calendar-week', 'wk-close')?.addEventListener('click', () => {
      if (this.panels.get('calendar-week')?.visible) this.setView('week', false);
    });

    const chime = new Object3D();
    chime.name = 'chime';
    this.chime = this.world.createTransformEntity(chime);
    this.chime.addComponent(AudioSource, { src: './audio/chime.mp3', positional: false, volume: 0.6 });
  }

  onButton(cb: (id: ButtonId) => void): () => void {
    this.buttonListeners.add(cb);
    return () => this.buttonListeners.delete(cb);
  }

  /** Family tile or week overview opened or closed by the test person. */
  onView(cb: (view: ViewId, open: boolean) => void): () => void {
    this.viewListeners.add(cb);
    return () => this.viewListeners.delete(cb);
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
    // The family tile belongs to the proposal card and closes with it.
    if (card !== 'card-think') this.familyOpen = false;
    this.updateViews();
    if (phase === 'reminder') this.showBanner();
    this.updateAnimations();
    this.render();
  }

  /** Shows or hides overlays that depend on immersive mode and session state. */
  setChrome(xrActive: boolean, sessionActive: boolean): void {
    this.setVisible('start', !xrActive);
    this.setVisible('status-chip', sessionActive);
    this.setVisible('calendar-button', sessionActive);
    this.sessionActive = sessionActive;
    if (!sessionActive) this.weekOpen = false;
    this.updateViews();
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

  private setView(view: ViewId, open: boolean): void {
    if (view === 'family') this.familyOpen = open;
    else this.weekOpen = open;
    this.updateViews();
    this.render();
    for (const cb of this.viewListeners) cb(view, open);
  }

  private updateViews(): void {
    this.setVisible('family-day', this.familyOpen && this.panels.get('card-think')?.visible === true);
    this.setVisible('calendar-week', this.weekOpen && this.sessionActive);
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
    this.text('start', 'btn-start-label', 'startButton');

    const initial = s.initialProposal.slot;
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
        this.text('card-think', 'think-title', 'thinkCounterTitle', {
          day: formatDay(lang, proposal.slot),
          time: formatTime(lang, proposal.slot),
        });
      } else {
        this.text('card-think', 'think-title', 'thinkAltTitle', { label: label.charAt(0).toUpperCase() + label.slice(1) });
      }
      this.raw('card-think', 'think-body', proposal.comment[lang]);
      this.renderDay(proposal);
      this.renderFamily(proposal);
    }
    this.text('card-think', 'btn-yes-label', 'btnYes');
    this.text('card-think', 'btn-no-label', 'btnNo');

    this.text('card-listen', 'listen-title', 'listenTitle');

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

    const skip = timeSkipTime(confirmed);
    this.text('card-reminder', 'rem-when', 'remWhen', { time: formatTime(lang, confirmed) });
    this.text('card-reminder', 'rem-title', 'remTitle', { title: s.title[lang], place: result.place });
    this.text('card-reminder', 'rem-go', 'remGo', { minutes: String(minutesBetween(skip, leave)) });
    this.text('card-reminder', 'btn-ack-label', 'btnAck');
    this.text('time-banner', 'banner-text', 'bannerText', {
      day: formatWeekday(lang, skip),
      time: formatTime(lang, skip),
    });

    this.renderToggles();
    this.renderWeek();
  }

  /** Plus beside the proposal and the calendar button: blue fill while their view is open. */
  private renderToggles(): void {
    const fam = this.familyOpen;
    this.el('card-think', 'fam-toggle')?.setProperties({ backgroundColor: fam ? COLORS.blue : COLORS.toggleIdle });
    this.el('card-think', 'fam-plus')?.setProperties({ display: fam ? 'none' : 'flex' });
    this.el('card-think', 'fam-minus')?.setProperties({ display: fam ? 'flex' : 'none', color: COLORS.white });

    const week = this.weekOpen;
    this.text('calendar-button', 'cal-btn-text', 'calButton');
    this.el('calendar-button', 'cal-btn')?.setProperties({ backgroundColor: week ? COLORS.blue : COLORS.pillIdle });
    this.el('calendar-button', 'cal-btn-text')?.setProperties({ color: week ? COLORS.white : COLORS.text });
    this.el('calendar-button', 'cal-btn-icon')?.setProperties({ color: week ? COLORS.white : COLORS.blue });
  }

  /** Family tile: the proposed day of partner and child, the proposal as a blue band, and whether it clashes. */
  private renderFamily(proposal: Proposal): void {
    const lang = appState.lang;
    const family = this.scenario.family;
    const slot = proposal.slot;
    this.text('family-day', 'fam-title', 'famTitle', { day: formatDay(lang, slot) });
    const band = proposalBlock(slot);
    this.el('family-day', 'fam-band')?.setProperties(
      band == null ? { display: 'none' } : { display: 'flex', positionTop: band.top, height: band.height },
    );
    family.slice(0, 2).forEach((member, m) => {
      this.raw('family-day', `fam-name-${m}`, member.name);
      this.raw('family-day', `fam-initial-${m}`, member.name.charAt(0));
      this.el('family-day', `fam-avatar-${m}`)?.setProperties({ backgroundColor: member.color });
      const entries = entriesOn(member.calendar, slot.dayOffset);
      for (let i = 0; i < MAX_DAY_ENTRIES; i++) {
        const entry = entries[i];
        const block = entry == null ? null : dayBlock(entry.from, entry.to);
        const id = `fam-${m}-ev-${i}`;
        this.el('family-day', id)?.setProperties(
          block == null
            ? { display: 'none' }
            : { display: 'flex', positionTop: block.top, height: block.height, backgroundColor: `${member.color}33` },
        );
        if (entry != null) this.raw('family-day', `${id}-text`, entry.title[lang]);
      }
    });

    const clashes = familyConflicts(family, slot);
    const names = [...new Set(clashes.map((c) => c.name))];
    const ok = clashes.length === 0;
    if (ok) {
      this.text('family-day', 'fam-status-text', 'famFree', { a: family[0]?.name ?? '', b: family[1]?.name ?? '' });
    } else if (names.length > 1) {
      this.text('family-day', 'fam-status-text', 'famClashBoth', { a: names[0], b: names[1] });
    } else {
      this.text('family-day', 'fam-status-text', 'famClash', { who: clashes[0].name, what: clashes[0].entry.title[lang] });
    }
    this.el('family-day', 'fam-status')?.setProperties({ backgroundColor: ok ? COLORS.okFill : COLORS.warnFill });
    this.el('family-day', 'fam-status-text')?.setProperties({ color: ok ? COLORS.ok : COLORS.warn });
    this.el('family-day', 'fam-ok-icon')?.setProperties({ display: ok ? 'flex' : 'none', color: COLORS.ok });
    this.el('family-day', 'fam-warn-icon')?.setProperties({ display: ok ? 'none' : 'flex', color: COLORS.warn });
  }

  /** Week overview: today and the next four days, own appointments and OnTime's appointment. */
  private renderWeek(): void {
    const lang = appState.lang;
    const s = this.scenario;
    const flow = this.flow;
    this.text('calendar-week', 'wk-title', 'calTitle');
    this.text('calendar-week', 'wk-key-busy', 'calKeyBusy');
    this.text('calendar-week', 'wk-key-prop', 'calKeyProposal');
    this.text('calendar-week', 'wk-key-done', 'calKeyConfirmed');

    // OnTime's appointment: outlined while open, filled once it is in the calendar.
    const entered = ENTERED_PHASES.includes(this.phase);
    const open = OPEN_PHASES.includes(this.phase);
    const own = entered ? flow?.confirmed : open ? (flow?.confirmed ?? flow?.proposal) : null;

    for (let d = 0; d < WEEK_DAYS; d++) {
      const today = d === 0;
      if (today) {
        this.text('calendar-week', `wk-day-${d}`, 'calToday');
      } else {
        this.text('calendar-week', `wk-day-${d}`, 'calDay', {
          weekday: formatDayShort(lang, { dayOffset: d, hour: 0, minute: 0 }),
          date: String(dayOfMonth(d)),
        });
      }
      this.el('calendar-week', `wk-head-${d}`)?.setProperties({ backgroundColor: today ? COLORS.blue : COLORS.clear });
      this.el('calendar-week', `wk-day-${d}`)?.setProperties({ color: today ? COLORS.white : COLORS.muted });

      const entries = entriesOn(s.calendar, d);
      for (let i = 0; i < MAX_DAY_ENTRIES; i++) {
        const entry = entries[i];
        const block = entry == null ? null : dayBlock(entry.from, entry.to);
        this.el('calendar-week', `wk-${d}-ev-${i}`)?.setProperties(
          block == null ? { display: 'none' } : { display: 'flex', positionTop: block.top, height: block.height },
        );
        if (entry != null) this.raw('calendar-week', `wk-${d}-ev-${i}-text`, entry.title[lang]);
      }

      const ownBlock = own != null && own.slot.dayOffset === d ? proposalBlock(own.slot) : null;
      this.el('calendar-week', `wk-${d}-own`)?.setProperties(
        ownBlock == null
          ? { display: 'none' }
          : {
              display: 'flex',
              positionTop: ownBlock.top,
              height: ownBlock.height,
              backgroundColor: entered ? COLORS.blue : COLORS.proposalFill,
            },
      );
      if (own != null && ownBlock != null) {
        this.raw('calendar-week', `wk-${d}-own-text`, own.label?.[lang] ?? s.shortTitle[lang]);
        this.el('calendar-week', `wk-${d}-own-text`)?.setProperties({
          color: entered ? COLORS.white : COLORS.proposalText,
        });
      }
    }
  }

  /** Vertical day view of the proposed day: appointments in amber, the proposal in blue. */
  private renderDay(proposal: Proposal): void {
    const lang = appState.lang;
    const place = (id: string, block: Block | null) =>
      this.el('card-think', id)?.setProperties(
        block == null ? { display: 'none' } : { display: 'flex', positionTop: block.top, height: block.height },
      );
    const entries = entriesOn(this.scenario.calendar, proposal.slot.dayOffset);
    for (let i = 0; i < MAX_DAY_ENTRIES; i++) {
      const entry = entries[i];
      place(`day-ev-${i}`, entry == null ? null : dayBlock(entry.from, entry.to));
      if (entry != null) this.raw('card-think', `day-ev-${i}-text`, entry.title[lang]);
    }
    const prop = proposalBlock(proposal.slot);
    place('day-prop', prop);
    // The plus sits right beside the blue proposal, centred on it.
    this.el('card-think', 'fam-toggle')?.setProperties(
      prop == null
        ? { display: 'none' }
        : { display: 'flex', positionTop: prop.top + prop.height / 2 - FAMILY_TOGGLE_PX / 2 },
    );
    this.raw('card-think', 'day-prop-text', proposal.label?.[lang] ?? this.scenario.title[lang]);
  }
}
