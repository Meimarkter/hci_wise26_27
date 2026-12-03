import { Euler, Quaternion, Vector3, createSystem } from '@iwsdk/core';
import { followAnchorYaw, followTarget } from './follow-math.js';
import { LazyFollow } from './overlay-components.js';

const RAD_TO_DEG = 180 / Math.PI;
/** Head turns this far past the outermost visible panel (or the partner) before the panels follow. */
export const FOLLOW_DEADZONE_DEG = 15;

/**
 * Places every LazyFollow panel relative to one shared anchor: the yaw the
 * person looks at when talking. Looking at a card beside it keeps the anchor;
 * turning further away moves all panels along, smoothed.
 */
export class LazyFollowSystem extends createSystem({
  followers: { required: [LazyFollow] },
}) {
  private headPos = new Vector3();
  private headQuat = new Quaternion();
  private headEuler = new Euler(0, 0, 0, 'YXZ');
  private target = new Vector3();
  private anchorYawDeg: number | null = null;

  update(delta: number): void {
    // In AR the headset pose; on the browser page before AR the page camera.
    const head = this.world.session == null ? this.world.camera : this.player.head;
    head.updateWorldMatrix(true, false);
    head.getWorldPosition(this.headPos);
    head.getWorldQuaternion(this.headQuat);
    this.headEuler.setFromQuaternion(this.headQuat, 'YXZ');
    const headYawDeg = this.headEuler.y * RAD_TO_DEG;

    // Range the visible panels span, so looking at any of them keeps the anchor.
    let minAz = 0;
    let maxAz = 0;
    for (const entity of this.queries.followers.entities) {
      if (entity.object3D?.visible !== true) continue;
      const az = entity.getValue(LazyFollow, 'azimuthDeg') ?? 0;
      if (az < minAz) minAz = az;
      if (az > maxAz) maxAz = az;
    }
    const anchor =
      this.anchorYawDeg == null
        ? headYawDeg
        : followAnchorYaw(this.anchorYawDeg, headYawDeg, minAz, maxAz, FOLLOW_DEADZONE_DEG);
    this.anchorYawDeg = anchor;

    for (const entity of this.queries.followers.entities) {
      const obj = entity.object3D;
      if (obj == null) continue;

      const azimuth = entity.getValue(LazyFollow, 'azimuthDeg') ?? 0;
      followTarget(
        this.headPos,
        (anchor - azimuth) / RAD_TO_DEG, // positive yaw is to the left
        entity.getValue(LazyFollow, 'distance') ?? 1.0,
        entity.getValue(LazyFollow, 'elevationDeg') ?? -8,
        this.target,
      );
      if (entity.getValue(LazyFollow, 'snap') ?? false) {
        obj.position.copy(this.target);
        entity.setValue(LazyFollow, 'snap', false);
      } else {
        const speed = entity.getValue(LazyFollow, 'speed') ?? 4;
        obj.position.lerp(this.target, 1 - Math.exp(-speed * delta));
      }

      // Face the eye: yaw toward the head, tilt so a card below eye level looks up.
      const dx = this.headPos.x - obj.position.x;
      const dy = this.headPos.y - obj.position.y;
      const dz = this.headPos.z - obj.position.z;
      obj.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, 'YXZ');
    }
  }
}
