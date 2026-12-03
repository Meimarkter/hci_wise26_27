/**
 * Mouse controls for the XR emulator (IWER), so the flow can be tested on a
 * laptop without a headset:
 * - Shift + mouse move turns the emulated head (yaw/pitch). That also drives
 *   the nod/shake detector.
 * - The right controller always points through the mouse cursor, and a left
 *   click pulls its trigger, so Yes/No buttons on the cards can be clicked.
 * - Alt + click/drag still goes to DevUI, to move the controller gizmos by hand.
 *
 * Only active when the emulator is injected (dev server, static build in a
 * desktop browser). The Quest browser gets no emulator, so nothing changes there.
 *
 * The emulator's DevUI writes head and controller poses to the device every
 * frame from its own rig, so this module moves that rig (as DevUI's own
 * pointer-lock "play mode" does) instead of the device. Those fields are not
 * public API; every access is guarded and the controls switch off if they move.
 */

/** Radians of head turn per pixel of mouse movement. */
export const LOOK_SPEED = 0.0025;
/** Pitch limit so the head cannot flip over. */
export const MAX_PITCH = (80 * Math.PI) / 180;
/**
 * The controller sits this far behind the eye on the cursor ray: its ray then
 * passes through the eye exactly under the cursor, and its model stays out of view.
 */
export const AIM_OFFSET_M = 0.3;
/** A click shorter than this is stretched, so press and release land in different frames. */
const MIN_PRESS_MS = 120;

export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];
export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Viewer-space direction (x right, y up, -z forward) through a cursor position on the XR canvas. */
export function cursorDirection(clientX: number, clientY: number, rect: Rect, stereo: boolean, fovy: number): Vec3 {
  if (rect.width <= 0 || rect.height <= 0) return [0, 0, -1];
  const viewWidth = stereo ? rect.width / 2 : rect.width;
  const localX = clientX - rect.left;
  const viewX = stereo && localX >= viewWidth ? localX - viewWidth : localX;
  const ndcX = (viewX / viewWidth) * 2 - 1;
  const ndcY = 1 - ((clientY - rect.top) / rect.height) * 2;
  const tanHalf = Math.tan(fovy / 2);
  const x = ndcX * (viewWidth / rect.height) * tanHalf;
  const y = ndcY * tanHalf;
  const len = Math.hypot(x, y, 1);
  return [x / len, y / len, -1 / len];
}

/** Rotation that turns the forward axis (0, 0, -1) onto the unit vector `dir`. */
export function quatFromForward(dir: Vec3): Quat {
  // setFromUnitVectors((0, 0, -1), dir): axis = forward × dir, w = 1 + forward · dir
  const [x, y, z] = dir;
  const w = 1 - z;
  if (w < 1e-6) return [0, 1, 0, 0]; // dir points backwards: half turn around y
  const qx = y;
  const qy = -x;
  const len = Math.hypot(qx, qy, w);
  return [qx / len, qy / len, 0, w / len];
}

/** Controller pose (relative to the head) whose ray passes through the eye along `dir`. */
export function aimPose(dir: Vec3, offset = AIM_OFFSET_M): { position: Vec3; quaternion: Quat } {
  return {
    position: [-dir[0] * offset, -dir[1] * offset, -dir[2] * offset],
    quaternion: quatFromForward(dir),
  };
}

/** New yaw/pitch after a mouse movement; pitch is clamped. */
export function look(yaw: number, pitch: number, dx: number, dy: number): { yaw: number; pitch: number } {
  return {
    yaw: yaw - dx * LOOK_SPEED,
    pitch: Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch - dy * LOOK_SPEED)),
  };
}

// --- emulator objects (structural types for the parts used here) ---

interface Rig {
  position: { set(x: number, y: number, z: number): unknown };
  quaternion: { set(x: number, y: number, z: number, w: number): unknown };
  rotation: { x: number; y: number };
}

interface InputLayer {
  playerRig: Rig;
  cameraRig: Rig;
  transformHandles: Map<string, Rig>;
  isInProgrammaticMode: boolean;
}

interface EmulatedDevice {
  activeSession?: unknown;
  stereoEnabled: boolean;
  fovy: number;
  primaryInputMode: 'controller' | 'hand';
  controllers: { right?: { connected: boolean; updateButtonValue(id: string, value: number): void } };
  devui?: { devUICanvas?: HTMLCanvasElement; inputLayer?: InputLayer };
}

function isRig(value: unknown): value is Rig {
  const r = value as Rig | undefined;
  return typeof r?.position?.set === 'function' && typeof r.quaternion?.set === 'function' && typeof r.rotation?.x === 'number';
}

function inputLayerOf(device: EmulatedDevice): InputLayer | null {
  const layer = device.devui?.inputLayer;
  if (layer == null || !isRig(layer.playerRig) || !isRig(layer.cameraRig) || !(layer.transformHandles instanceof Map)) {
    return null;
  }
  return layer;
}

/** Installs the controls if the emulator is present; returns whether it did. */
export function installEmulatorMouse(win: Window = window): boolean {
  const device = (win as unknown as { IWER_DEVICE?: EmulatedDevice }).IWER_DEVICE;
  if (device == null) return false;

  let warned = false;
  let pressedAt: number | null = null;

  /** Canvas, rig and controller, only while an emulated XR session runs and DevUI is not remote-controlled. */
  const active = () => {
    if (device.activeSession == null || device.primaryInputMode !== 'controller') return null;
    const canvas = device.devui?.devUICanvas;
    const layer = inputLayerOf(device);
    const controller = device.controllers.right;
    if (canvas == null || layer == null || controller?.connected !== true) {
      if (!warned && device.devui != null) {
        warned = true;
        console.warn('[termini] emulator mouse controls unavailable: unexpected IWER DevUI structure');
      }
      return null;
    }
    return layer.isInProgrammaticMode ? null : { canvas, layer, controller };
  };

  const aimAt = (canvas: HTMLCanvasElement, layer: InputLayer, e: PointerEvent): boolean => {
    const rect = canvas.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left && e.clientX <= rect.left + rect.width && e.clientY >= rect.top && e.clientY <= rect.top + rect.height;
    const hand = layer.transformHandles.get('right');
    if (!inside || hand == null) return false;
    const { position, quaternion } = aimPose(cursorDirection(e.clientX, e.clientY, rect, device.stereoEnabled, device.fovy));
    hand.position.set(...position);
    hand.quaternion.set(...quaternion);
    return true;
  };

  win.addEventListener('pointermove', (e) => {
    const ctx = active();
    if (ctx == null) return;
    if (e.shiftKey && (e.movementX !== 0 || e.movementY !== 0)) {
      const next = look(ctx.layer.playerRig.rotation.y, ctx.layer.cameraRig.rotation.x, e.movementX, e.movementY);
      ctx.layer.playerRig.rotation.y = next.yaw;
      ctx.layer.cameraRig.rotation.x = next.pitch;
    }
    aimAt(ctx.canvas, ctx.layer, e);
  });

  // Capture phase on the window, before DevUI's own listeners on its canvas: a
  // consumed click stops there. Otherwise DevUI's pointer raycast hits an
  // invisible line of the left controller gizmo from anywhere and toggles it
  // between move arrows and big rotate rings on every click.
  // Alt + click/drag is left to DevUI, to move the controller gizmos by hand.
  win.addEventListener(
    'pointerdown',
    (e) => {
      const ctx = active();
      if (ctx == null || e.button !== 0 || e.altKey || e.target !== ctx.canvas) return;
      if (!aimAt(ctx.canvas, ctx.layer, e)) return;
      e.stopPropagation();
      ctx.controller.updateButtonValue('trigger', 1);
      pressedAt = performance.now();
    },
    { capture: true },
  );

  win.addEventListener(
    'pointerup',
    (e) => {
      if (pressedAt == null || e.button !== 0) return;
      e.stopPropagation();
      const wait = Math.max(0, MIN_PRESS_MS - (performance.now() - pressedAt));
      pressedAt = null;
      setTimeout(() => device.controllers.right?.updateButtonValue('trigger', 0), wait);
    },
    { capture: true },
  );

  console.info(
    '[termini] emulator: Shift + mouse turns the head, click presses buttons (right controller follows the cursor), Alt + click/drag moves the DevUI gizmos',
  );
  return true;
}
