import { describe, expect, it } from 'vitest';
import { followAnchorYaw, followTarget, yawDeltaDeg } from '../src/overlays/follow-math';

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

  describe('shared anchor with a card 28 degrees to the right', () => {
    // Head yaw: positive is a turn to the left, so the card is at yaw -28.
    const keep = (head: number) => followAnchorYaw(0, head, 0, 28, 15);

    it('keeps the anchor while looking at the partner or at the card', () => {
      expect(keep(0)).toBe(0);
      expect(keep(-28)).toBe(0);
      expect(keep(-28 - 10)).toBe(0); // shaking the head while at the card
      expect(keep(10)).toBe(0);
    });

    it('re-anchors when turning past the card or away to the left', () => {
      expect(keep(-50)).toBe(-50);
      expect(keep(20)).toBe(20);
    });

    it('without visible panels only the dead zone around the partner counts', () => {
      expect(followAnchorYaw(0, -20, 0, 0, 15)).toBe(-20);
      expect(followAnchorYaw(0, -10, 0, 0, 15)).toBe(0);
    });

    it('works across the +-180 degree seam', () => {
      expect(followAnchorYaw(170, 150, 0, 28, 15)).toBe(170);
      expect(followAnchorYaw(-170, 170, 0, 28, 15)).toBe(-170);
    });
  });
});
