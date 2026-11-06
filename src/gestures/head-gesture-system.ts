import { Euler, type Object3D, Quaternion, Vector3, createSystem } from '@iwsdk/core';
import { appState } from '../app-state.js';
import { yawDeltaDeg } from '../overlays/follow-math.js';
import { AngleHistory } from './angle-history.js';
import { angleToCardDeg } from './gate.js';
import { type GestureResult, HeadGestureDetector, THRESHOLDS } from './head-gesture-detector.js';

export type DetectedGesture = GestureResult & { angleDeg: number };

/** Connects the per-frame gesture system with the (non-ECS) flow controller. */
export const gestureHub = {
  listeners: new Set<(g: DetectedGesture) => void>(),
  /** The card the user should be looking at, used for the in-view gate. */
  activeCard: null as (() => Object3D | null) | null,
  resetRequested: false,
};

const RAD_TO_DEG = 180 / Math.PI;

export class HeadGestureSystem extends createSystem({}) {
  private detector = new HeadGestureDetector(THRESHOLDS.medium);
  private sensitivity = appState.sensitivity;
  private headQuat = new Quaternion();
  private headEuler = new Euler(0, 0, 0, 'YXZ');
  private headPos = new Vector3();
  private forward = new Vector3();
  private cardPos = new Vector3();
  private angles = new AngleHistory();
  private lastRawYaw = 0;
  private yaw = 0;

  update(): void {
    if (this.sensitivity !== appState.sensitivity) {
      this.sensitivity = appState.sensitivity;
      this.detector.setThresholds(THRESHOLDS[this.sensitivity]);
    }
    if (gestureHub.resetRequested) {
      gestureHub.resetRequested = false;
      this.detector.reset();
    }

    const head = this.player.head;
    head.updateWorldMatrix(true, false);
    head.getWorldQuaternion(this.headQuat);
    this.headEuler.setFromQuaternion(this.headQuat, 'YXZ');
    const rawYaw = this.headEuler.y * RAD_TO_DEG;
    // Unwrap yaw so turning past +-180 degrees does not look like a shake.
    this.yaw += yawDeltaDeg(this.lastRawYaw, rawYaw);
    this.lastRawYaw = rawYaw;

    const now = performance.now();
    let angleDeg = 180;
    const card = gestureHub.activeCard?.();
    if (card != null) {
      head.getWorldPosition(this.headPos);
      this.forward.set(0, 0, -1).applyQuaternion(this.headQuat);
      card.getWorldPosition(this.cardPos);
      angleDeg = angleToCardDeg(this.headPos, this.forward, this.cardPos);
    }
    this.angles.push(now, angleDeg);

    const result = this.detector.push(now, this.headEuler.x * RAD_TO_DEG, this.yaw);
    if (result == null) return;

    // Judge "looking at the card" by the gaze when the gesture started.
    angleDeg = this.angles.at(now - result.durationMs);
    const detected: DetectedGesture = { ...result, angleDeg };
    for (const cb of gestureHub.listeners) cb(detected);
  }
}
