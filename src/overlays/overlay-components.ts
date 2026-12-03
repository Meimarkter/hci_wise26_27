import { Types, createComponent } from '@iwsdk/core';

/**
 * Keeps a panel beside the line of sight, following only head yaw with a dead
 * zone (LazyFollowSystem). All panels share one anchor, the direction of the
 * conversation partner; this panel sits `azimuthDeg` to the right of it.
 */
export const LazyFollow = createComponent('LazyFollow', {
  distance: { type: Types.Float32, default: 1.0, label: 'Distance (m)' },
  azimuthDeg: { type: Types.Float32, default: 0, label: 'Right of the partner (deg)' },
  elevationDeg: { type: Types.Float32, default: -8, label: 'Elevation (deg)' },
  speed: { type: Types.Float32, default: 4, label: 'Smoothing speed' },
  snap: { type: Types.Boolean, default: true, help: 'Jump to the target on the next frame' },
});
