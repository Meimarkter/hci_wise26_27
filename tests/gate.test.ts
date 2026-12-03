import { describe, expect, it } from 'vitest';
import { CARD_VIEW_MAX_DEG, angleToCardDeg, gestureGate } from '../src/gestures/gate';

describe('gesture gate', () => {
  const ok = { kind: 'nod' as const, question: 'yesno' as const, msSinceShown: 800, angleDeg: 5 };

  it('accepts a nod at the card with an open question', () => {
    expect(gestureGate(ok)).toEqual({ ok: true });
  });

  it('rejects without open question', () => {
    expect(gestureGate({ ...ok, question: null })).toEqual({ ok: false, reason: 'noQuestion' });
  });

  it('rejects right after the card appeared', () => {
    expect(gestureGate({ ...ok, msSinceShown: 300 })).toEqual({ ok: false, reason: 'tooEarly' });
  });

  it('rejects when looking at the conversation partner instead of the card', () => {
    expect(CARD_VIEW_MAX_DEG).toBe(14); // half the card width
    // Looking at the partner is the full card azimuth (28 degrees) off the card centre.
    expect(gestureGate({ ...ok, angleDeg: 28 })).toEqual({ ok: false, reason: 'notLooking' });
    expect(gestureGate({ ...ok, angleDeg: 13 })).toEqual({ ok: true });
  });

  it('rejects a shake when only acknowledging', () => {
    expect(gestureGate({ ...ok, kind: 'shake', question: 'ackOnly' })).toEqual({ ok: false, reason: 'shakeNotAllowed' });
    expect(gestureGate({ ...ok, question: 'ackOnly' })).toEqual({ ok: true });
  });

  it('measures the angle between gaze and card', () => {
    const head = { x: 0, y: 1.6, z: 0 };
    const forward = { x: 0, y: 0, z: -1 };
    expect(angleToCardDeg(head, forward, { x: 0, y: 1.6, z: -1 })).toBeCloseTo(0);
    const below = { x: 0, y: 1.6 - Math.tan((15 * Math.PI) / 180), z: -1 };
    expect(angleToCardDeg(head, forward, below)).toBeCloseTo(15);
  });
});
