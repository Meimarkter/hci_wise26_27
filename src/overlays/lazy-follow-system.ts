import { Euler, Quaternion, Vector3, createSystem } from '@iwsdk/core';
import { followTarget, yawDeltaDeg } from './follow-math.js';
import { LazyFollow } from './overlay-components.js';

const RAD_TO_DEG = 180 / Math.PI;

export class LazyFollowSystem extends createSystem({
  followers: { required: [LazyFollow] },
}) {
  private headPos = new Vector3();
  private headQuat = new Quaternion();
  private headEuler = new Euler(0, 0, 0, 'YXZ');
  private target = new Vector3();

  update(delta: number): void {
    const head = this.player.head;
    head.updateWorldMatrix(true, false);
    head.getWorldPosition(this.headPos);
    head.getWorldQuaternion(this.headQuat);
    this.headEuler.setFromQuaternion(this.headQuat, 'YXZ');
    const headYawDeg = this.headEuler.y * RAD_TO_DEG;

    for (const entity of this.queries.followers.entities) {
      const obj = entity.object3D;
      if (obj == null) continue;

      const snap = entity.getValue(LazyFollow, 'snap') ?? false;
      let targetYaw = entity.getValue(LazyFollow, 'targetYawDeg') ?? 0;
      const deadzone = entity.getValue(LazyFollow, 'deadzoneDeg') ?? 12;
      if (snap || Math.abs(yawDeltaDeg(targetYaw, headYawDeg)) > deadzone) {
        targetYaw = headYawDeg;
        entity.setValue(LazyFollow, 'targetYawDeg', targetYaw);
      }

      followTarget(
        this.headPos,
        targetYaw / RAD_TO_DEG,
        entity.getValue(LazyFollow, 'distance') ?? 1.1,
        entity.getValue(LazyFollow, 'elevationDeg') ?? -15,
        this.target,
      );
      if (snap) {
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
