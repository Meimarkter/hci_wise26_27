import { Types, createComponent } from '@iwsdk/core';

/** Keeps a panel in front of the head, following only head yaw with a dead zone. */
export const LazyFollow = createComponent('LazyFollow', {
  distance: { type: Types.Float32, default: 1.1, label: 'Distance (m)' },
  elevationDeg: { type: Types.Float32, default: -15, label: 'Elevation (deg)' },
  deadzoneDeg: { type: Types.Float32, default: 12, label: 'Dead zone (deg)' },
  speed: { type: Types.Float32, default: 4, label: 'Smoothing speed' },
  targetYawDeg: { type: Types.Float32, default: 0 },
  snap: { type: Types.Boolean, default: true, help: 'Jump to the target on the next frame' },
});
