import type { Vec3Like } from '../overlays/follow-math.js';
import { CARD_WIDTH_DEG } from '../overlays/view-layout.js';

/**
 * "Looking at the card" means the head points at it: within half the card
 * width of its centre (the target width in Fitts' law). The card sits right of
 * the conversation partner, about twice that far from them, so nodding along
 * in the conversation never counts.
 */
export const CARD_VIEW_MAX_DEG = CARD_WIDTH_DEG / 2;
export const ARM_DELAY_MS = 600;

export type GateReason = 'noQuestion' | 'tooEarly' | 'notLooking' | 'shakeNotAllowed';

export function angleToCardDeg(head: Vec3Like, forward: Vec3Like, card: Vec3Like): number {
  const dx = card.x - head.x;
  const dy = card.y - head.y;
  const dz = card.z - head.z;
  const len = Math.hypot(dx, dy, dz) * Math.hypot(forward.x, forward.y, forward.z);
  if (len === 0) return 180;
  const cos = (dx * forward.x + dy * forward.y + dz * forward.z) / len;
  return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
}

export function gestureGate(p: {
  kind: 'nod' | 'shake';
  question: 'yesno' | 'ackOnly' | null;
  msSinceShown: number;
  angleDeg: number;
}): { ok: true } | { ok: false; reason: GateReason } {
  if (p.question == null) return { ok: false, reason: 'noQuestion' };
  if (p.kind === 'shake' && p.question === 'ackOnly') return { ok: false, reason: 'shakeNotAllowed' };
  if (p.msSinceShown < ARM_DELAY_MS) return { ok: false, reason: 'tooEarly' };
  if (p.angleDeg > CARD_VIEW_MAX_DEG) return { ok: false, reason: 'notLooking' };
  return { ok: true };
}
