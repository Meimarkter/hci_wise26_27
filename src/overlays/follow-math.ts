export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

/**
 * Where a lazily following card should sit: `distance` metres from the head in
 * the direction `yawRad` (head pitch is ignored so nodding never moves the card),
 * `elevationDeg` above (+) or below (-) the horizon.
 */
export function followTarget(
  head: Vec3Like,
  yawRad: number,
  distance: number,
  elevationDeg: number,
  out: Vec3Like,
): void {
  const elevation = (elevationDeg * Math.PI) / 180;
  const flat = distance * Math.cos(elevation);
  out.x = head.x - Math.sin(yawRad) * flat;
  out.y = head.y + distance * Math.sin(elevation);
  out.z = head.z - Math.cos(yawRad) * flat;
}

/** Signed shortest angle from a to b in degrees (-180..180]. */
export function yawDeltaDeg(a: number, b: number): number {
  let d = (b - a) % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

/**
 * Lazy follow with panels beside the line of sight. The anchor is where the
 * person looks when talking (the conversation partner); panels sit between
 * `minAzimuthDeg` and `maxAzimuthDeg` to the right of it (negative: left).
 * Looking anywhere across that range, plus `deadzoneDeg` on both sides, keeps
 * the anchor, so turning the head to a card does not push the card away.
 * Leaving the range re-anchors on the current head direction.
 */
export function followAnchorYaw(
  anchorDeg: number,
  headDeg: number,
  minAzimuthDeg: number,
  maxAzimuthDeg: number,
  deadzoneDeg: number,
): number {
  const d = -yawDeltaDeg(anchorDeg, headDeg); // positive: head turned right of the anchor
  const lo = Math.min(0, minAzimuthDeg) - deadzoneDeg;
  const hi = Math.max(0, maxAzimuthDeg) + deadzoneDeg;
  return d < lo || d > hi ? headDeg : anchorDeg;
}
