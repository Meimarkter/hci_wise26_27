import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BANNER_ELEVATION_DEG,
  CARD_AZIMUTH_DEG,
  CARD_DISTANCE_M,
  CARD_SCALE,
  CARD_WIDTH_DEG,
  CARD_WIDTH_PX,
  COMFORT_YAW_DEG,
  FREE_ZONE_DEG,
  MIN_TEXT_DEG,
  UIKIT_PIXEL_M,
  angularSizeDeg,
  capHeightDeg,
  cardAzimuthDeg,
  fittsId,
  sizeForAngleM,
} from '../src/overlays/view-layout';

describe('view layout', () => {
  it('a 400 px card appears 28 degrees wide, about half a metre at 1 m', () => {
    const widthM = CARD_WIDTH_PX * UIKIT_PIXEL_M * CARD_SCALE;
    expect(angularSizeDeg(widthM, CARD_DISTANCE_M)).toBeCloseTo(CARD_WIDTH_DEG, 6);
    expect(widthM).toBeCloseTo(0.5, 2);
    expect(sizeForAngleM(angularSizeDeg(0.3, 2), 2)).toBeCloseTo(0.3, 9);
  });

  it('keeps the middle free: the inner card edge sits at the free zone', () => {
    expect(CARD_AZIMUTH_DEG - CARD_WIDTH_DEG / 2).toBe(FREE_ZONE_DEG);
    expect(cardAzimuthDeg(CARD_WIDTH_PX)).toBeCloseTo(CARD_AZIMUTH_DEG, 6);
    // A narrower card moves in, its inner edge stays put.
    expect(cardAzimuthDeg(360)).toBeLessThan(CARD_AZIMUTH_DEG);
    expect(cardAzimuthDeg(360)).toBeGreaterThan(FREE_ZONE_DEG);
  });

  it('the card centre is within a comfortable head turn', () => {
    expect(CARD_AZIMUTH_DEG).toBeLessThanOrEqual(COMFORT_YAW_DEG);
  });

  it("turning to the card is an easy target by Fitts' law (1 bit)", () => {
    expect(fittsId(CARD_AZIMUTH_DEG, CARD_WIDTH_DEG)).toBeCloseTo(1, 6);
    expect(fittsId(10, 10)).toBe(1);
    expect(fittsId(30, 10)).toBe(2);
  });

  it('the time banner clears the partner head', () => {
    expect(BANNER_ELEVATION_DEG).toBeGreaterThan(7 + 5);
  });

  it('every font size in the panels is comfortably legible at card size', () => {
    const dir = join(__dirname, '..', 'public', 'ui');
    const sizes = new Map<string, number>();
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.uikitml'))) {
      const text = readFileSync(join(dir, file), 'utf8');
      for (const m of text.matchAll(/font-size:\s*([\d.]+)/g)) {
        const px = Number(m[1]);
        if (!sizes.has(file) || px < (sizes.get(file) ?? Infinity)) sizes.set(file, px);
      }
    }
    expect(sizes.size).toBeGreaterThan(5);
    for (const [file, px] of sizes) {
      if (file === 'start.uikitml') continue; // browser page before AR, not in the headset view
      expect(capHeightDeg(px, CARD_SCALE, CARD_DISTANCE_M), `${file}: ${px}px`).toBeGreaterThanOrEqual(MIN_TEXT_DEG);
    }
  });
});
