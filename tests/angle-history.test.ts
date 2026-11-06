import { describe, expect, it } from 'vitest';
import { AngleHistory } from '../src/gestures/angle-history';

describe('angle history', () => {
  it('returns the angle at the start of a gesture, not at its end', () => {
    const h = new AngleHistory();
    // looking at Tom (15 deg off the card), then nodding down towards it
    for (let t = 0; t <= 1000; t += 14) h.push(t, t < 400 ? 15 : 8);
    expect(h.at(1000 - 700)).toBe(15);
  });

  it('falls back to the oldest sample when asked for older times', () => {
    const h = new AngleHistory();
    h.push(100, 3);
    h.push(200, 9);
    expect(h.at(0)).toBe(3);
    expect(h.at(250)).toBe(9);
  });

  it('is empty-safe', () => {
    expect(new AngleHistory().at(5)).toBe(180);
  });
});
