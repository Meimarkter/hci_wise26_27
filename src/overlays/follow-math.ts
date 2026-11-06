export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

/**
 * Where a lazily following card should sit: `distance` metres in front of the
 * head along its yaw only (head pitch is ignored so nodding never moves the
 * card), `elevationDeg` above (+) or below (-) the horizon.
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
