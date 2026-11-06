import { describe, expect, it } from 'vitest';
import {
  type GestureResult,
  HeadGestureDetector,
  THRESHOLDS,
} from '../src/gestures/head-gesture-detector';

type Curve = (tMs: number) => [pitchDeg: number, yawDeg: number];

/** Feeds a curve at `hz` for `ms` and returns the first detection. */
function feed(det: HeadGestureDetector, curve: Curve, ms: number, hz = 72): GestureResult | null {
  const step = 1000 / hz;
  for (let t = 0; t <= ms; t += step) {
    const [pitch, yaw] = curve(t);
    const result = det.push(1000 + t, pitch, yaw);
    if (result != null) return result;
  }
  return null;
}

/** Down and back up once: 0 -> -amp -> 0 over `durationMs`. */
const nod = (amp: number, durationMs: number): Curve => (t) => {
  const p = Math.min(t / durationMs, 1);
  return [-amp * Math.sin(Math.PI * p), 0];
};

/** Left-right-left: `halfPeriods` half sine waves of `halfMs` each. */
const shake = (amp: number, halfMs: number, halfPeriods: number): Curve => (t) => {
  const p = Math.min(t / (halfMs * halfPeriods), 1);
  return [0, amp * Math.sin(Math.PI * halfPeriods * p)];
};

const medium = () => new HeadGestureDetector(THRESHOLDS.medium);

describe('head gesture detector', () => {
  it('thresholds match the spec', () => {
    expect(THRESHOLDS.low).toEqual({ nodMinDeg: 12, shakeMinDeg: 14, nodWindowMs: 1200, shakeWindowMs: 1500, crossAxisMaxDeg: 5 });
    expect(THRESHOLDS.medium).toEqual({ nodMinDeg: 8, shakeMinDeg: 10, nodWindowMs: 1200, shakeWindowMs: 1500, crossAxisMaxDeg: 6 });
    expect(THRESHOLDS.high).toEqual({ nodMinDeg: 5, shakeMinDeg: 7, nodWindowMs: 1400, shakeWindowMs: 1800, crossAxisMaxDeg: 8 });
  });

  it('detects_clear_nod', () => {
    const result = feed(medium(), nod(12, 600), 800);
    expect(result?.kind).toBe('nod');
    expect(result!.amplitudeDeg).toBeGreaterThan(11);
    expect(result!.amplitudeDeg).toBeLessThan(13);
  });

  it('detects_clear_shake', () => {
    expect(feed(medium(), shake(15, 350, 3), 1200)?.kind).toBe('shake');
  });

  it('ignores_small_nod_on_medium_but_not_on_high', () => {
    expect(feed(medium(), nod(5.5, 600), 1000)).toBeNull();
    expect(feed(new HeadGestureDetector(THRESHOLDS.high), nod(5.5, 600), 1000)?.kind).toBe('nod');
  });

  it('low_requires_bigger_nod', () => {
    expect(feed(new HeadGestureDetector(THRESHOLDS.low), nod(10, 600), 1000)).toBeNull();
  });

  it('ignores_single_look_around', () => {
    const lookLeft: Curve = (t) => [0, Math.min(t / 400, 1) * 40];
    expect(feed(medium(), lookLeft, 2000)).toBeNull();
  });

  it('ignores_single_look_down', () => {
    const lookDown: Curve = (t) => [-Math.min(t / 400, 1) * 25, 0];
    expect(feed(medium(), lookDown, 2000)).toBeNull();
  });

  it('ignores_jitter', () => {
    const jitter: Curve = (t) => [2 * Math.sin(t / 37), 2 * Math.cos(t / 53)];
    expect(feed(medium(), jitter, 3000)).toBeNull();
  });

  it('ignores_diagonal', () => {
    const diag: Curve = (t) => {
      const [p] = nod(12, 600)(t);
      const [, y] = shake(12, 300, 2)(t);
      return [p, y];
    };
    expect(feed(medium(), diag, 1000)).toBeNull();
  });

  it('ignores_slow_nod_outside_window', () => {
    expect(feed(medium(), nod(12, 2500), 3000)).toBeNull();
  });

  it('reset_clears_history', () => {
    const det = medium();
    // half a nod, then reset, then only the way back up: no detection
    feed(det, (t) => [-12 * Math.min(t / 300, 1), 0], 300);
    det.reset();
    expect(feed(det, (t) => [-12 + 12 * Math.min(t / 300, 1), 0], 400)).toBeNull();
  });
});
