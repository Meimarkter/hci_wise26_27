import { describe, expect, it } from 'vitest';
import { followTarget, yawDeltaDeg } from '../src/overlays/follow-math';

const deg = Math.PI / 180;

describe('follow math', () => {
  it('places the card 15 degrees below the horizon in front of the head', () => {
    const out = { x: 0, y: 0, z: 0 };
    followTarget({ x: 0, y: 1.6, z: 0 }, 0, 1.1, -15, out);
    expect(out.x).toBeCloseTo(0, 3);
    expect(out.y).toBeCloseTo(1.6 - 1.1 * Math.sin(15 * deg), 3);
    expect(out.z).toBeCloseTo(-1.1 * Math.cos(15 * deg), 3);
  });

  it('turning left (positive yaw) moves the card to negative x', () => {
    const out = { x: 0, y: 0, z: 0 };
    followTarget({ x: 0, y: 1.6, z: 0 }, 90 * deg, 1.1, -15, out);
    expect(out.x).toBeLessThan(-1);
    expect(out.z).toBeCloseTo(0, 3);
  });

  it('yaw delta takes the short way round', () => {
    expect(yawDeltaDeg(170, -170)).toBeCloseTo(20);
    expect(yawDeltaDeg(-170, 170)).toBeCloseTo(-20);
    expect(yawDeltaDeg(10, 30)).toBeCloseTo(20);
  });
});
