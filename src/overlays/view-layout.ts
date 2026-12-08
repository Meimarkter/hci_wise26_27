/**
 * Where the panels sit and how big they are, worked out in viewing angles
 * (README, section "Anordnung im Sichtfeld"). Pure numbers, shared by the
 * overlay manager, the gesture gate and the tests.
 *
 * - The middle of the view belongs to the conversation partner: head and
 *   shoulders (~0.45 m) at café distance (~1 m) span about ±13°.
 * - Cards sit right next to that free zone. Fitts' law for turning the head to a
 *   card: index of difficulty ID = log2(A / W + 1), with A the angle from the
 *   partner to the card centre and W the card width, both in degrees.
 * - Text size is checked as visual angle (Microsoft Mixed Reality typography:
 *   comfortably legible from about 0.65°).
 */

/** Metres per UIKit pixel at scale 1 (uikit's default pixelSize). */
export const UIKIT_PIXEL_M = 0.01;
/** Cap height of the UI font (Inter) as a share of the font size. */
export const CAP_HEIGHT_EM = 0.7;

/** Half-angle around the line of sight that stays free for the conversation partner. */
export const FREE_ZONE_DEG = 14;
/** In front of the partner (passthrough has no occlusion) and at Meta's 1 m minimum for ray-operated UI. */
export const CARD_DISTANCE_M = 1.0;
/** Width of a card in the view. Larger is faster to hit (Fitts), limited by comfortable head turn. */
export const CARD_WIDTH_DEG = 28;
/** Width of a card in public/ui (UIKit pixels). */
export const CARD_WIDTH_PX = 400;
/** Card centre, right of the partner: the inner edge touches the free zone. */
export const CARD_AZIMUTH_DEG = FREE_ZONE_DEG + CARD_WIDTH_DEG / 2;
/** Slightly below the horizon, where the eyes rest when seated. */
export const CARD_ELEVATION_DEG = -8;
/** Status chip: above the cards, out of the way, glanced at now and then. */
export const CHIP_ELEVATION_DEG = 18;
/** Time banner: above the partner's head (head ~0.25 m at ~1 m is about ±7°). */
export const BANNER_ELEVATION_DEG = 18;
/** Comfortable head turn to the side (Alex Chu, Samsung 2014: 30°, maximum 55°). */
export const COMFORT_YAW_DEG = 30;
/** Comfortable reading size (Microsoft Mixed Reality typography: 0.65° to 0.8°). */
export const MIN_TEXT_DEG = 0.65;

/** Visual angle in degrees of something `sizeM` metres big at `distanceM`. */
export function angularSizeDeg(sizeM: number, distanceM: number): number {
  return (2 * Math.atan(sizeM / (2 * distanceM)) * 180) / Math.PI;
}

/** Size in metres that appears `deg` degrees big at `distanceM`. */
export function sizeForAngleM(deg: number, distanceM: number): number {
  return 2 * distanceM * Math.tan((deg * Math.PI) / 360);
}

/** Object scale that makes a panel `widthPx` UIKit pixels wide appear `widthDeg` wide at `distanceM`. */
export function scaleForWidth(widthPx: number, distanceM: number, widthDeg: number): number {
  return sizeForAngleM(widthDeg, distanceM) / (widthPx * UIKIT_PIXEL_M);
}

/** Fitts' index of difficulty (Shannon formulation) in bits. */
export function fittsId(amplitudeDeg: number, widthDeg: number): number {
  return Math.log2(amplitudeDeg / widthDeg + 1);
}

/** Visual angle of the cap height of text with `fontPx` font size. */
export function capHeightDeg(fontPx: number, scale: number, distanceM: number): number {
  return angularSizeDeg(fontPx * CAP_HEIGHT_EM * UIKIT_PIXEL_M * scale, distanceM);
}

/** All cards share this scale, so the same font size looks the same on every card. */
export const CARD_SCALE = scaleForWidth(CARD_WIDTH_PX, CARD_DISTANCE_M, CARD_WIDTH_DEG);

/** Centre azimuth for a card `widthPx` wide, so its inner edge stays at the free zone. */
export function cardAzimuthDeg(widthPx: number): number {
  const widthDeg = angularSizeDeg(widthPx * UIKIT_PIXEL_M * CARD_SCALE, CARD_DISTANCE_M);
  return FREE_ZONE_DEG + widthDeg / 2;
}

/** Gap between the proposal card and the family tile beside it. */
export const SIDE_GAP_DEG = 1.5;
/** Width of the family tile in public/ui/family-day.uikitml. */
export const FAMILY_WIDTH_PX = 300;
/** Width of the week overview in public/ui/calendar-week.uikitml. */
export const WEEK_WIDTH_PX = 470;

/** Visual angle of a panel `widthPx` UIKit pixels wide at card scale and distance. */
export function panelWidthDeg(widthPx: number): number {
  return angularSizeDeg(widthPx * UIKIT_PIXEL_M * CARD_SCALE, CARD_DISTANCE_M);
}

/**
 * Family tile: right of the proposal card, where the plus points. It lies
 * beyond the comfortable head turn, which is acceptable because it only
 * appears when asked for and closes with the card.
 */
export const FAMILY_AZIMUTH_DEG = FREE_ZONE_DEG + CARD_WIDTH_DEG + SIDE_GAP_DEG + panelWidthDeg(FAMILY_WIDTH_PX) / 2;

/**
 * Week overview: the mirror image of the cards, left of the partner. The left
 * side is otherwise empty, so the week never covers the open question and
 * nodding while reading it cannot answer the card.
 */
export const WEEK_AZIMUTH_DEG = -cardAzimuthDeg(WEEK_WIDTH_PX);
