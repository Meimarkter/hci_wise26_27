import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AIM_OFFSET_M,
  MAX_PITCH,
  type Quat,
  type Vec3,
  aimPose,
  cursorDirection,
  installEmulatorMouse,
  look,
  quatFromForward,
} from '../src/dev/emulator-mouse';

/** v' = q v q⁻¹ */
function rotate([qx, qy, qz, qw]: Quat, [vx, vy, vz]: Vec3): Vec3 {
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  return [
    vx + qw * tx + (qy * tz - qz * ty),
    vy + qw * ty + (qz * tx - qx * tz),
    vz + qw * tz + (qx * ty - qy * tx),
  ];
}
const close = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6));
const norm = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};

const RECT = { left: 100, top: 50, width: 800, height: 800 };
const FOV_90 = Math.PI / 2;

describe('emulator mouse math', () => {
  it('cursor_in_the_centre_looks_straight_ahead', () => {
    close(cursorDirection(500, 450, RECT, false, FOV_90), [0, 0, -1]);
  });

  it('cursor_at_the_edges_follows_the_field_of_view', () => {
    close(cursorDirection(900, 450, RECT, false, FOV_90), norm([1, 0, -1])); // right edge, tan(45°) = 1
    close(cursorDirection(500, 50, RECT, false, FOV_90), norm([0, 1, -1])); // top edge looks up
  });

  it('stereo_maps_both_halves_like_one_eye', () => {
    const left = cursorDirection(300, 450, RECT, true, FOV_90);
    const right = cursorDirection(700, 450, RECT, true, FOV_90);
    close(left, right);
    close(left, [0, 0, -1]);
  });

  it('quaternion_turns_forward_onto_the_direction', () => {
    const dirs: Vec3[] = [[0, 0, -1], norm([1, 0, -1]), norm([0, 1, -1]), norm([-0.3, -0.4, -1]), norm([1, 1, 0.2]), [0, 0, 1]];
    for (const dir of dirs) close(rotate(quatFromForward(dir), [0, 0, -1]), dir);
  });

  it('aim_pose_ray_passes_through_the_eye_along_the_cursor', () => {
    const dir = norm([0.2, -0.3, -1]);
    const { position, quaternion } = aimPose(dir);
    const rayDir = rotate(quaternion, [0, 0, -1]);
    close(rayDir, dir);
    // origin + offset * dir lands on the eye (0, 0, 0)
    close(position.map((p, i) => p + AIM_OFFSET_M * rayDir[i]), [0, 0, 0]);
  });

  it('look_turns_with_the_mouse_and_clamps_pitch', () => {
    const r = look(0, 0, 100, 100); // mouse right and down
    expect(r.yaw).toBeLessThan(0); // turn right
    expect(r.pitch).toBeLessThan(0); // look down
    expect(look(0, 0, 0, -100000).pitch).toBe(MAX_PITCH);
    expect(look(0, 0, 0, 100000).pitch).toBe(-MAX_PITCH);
  });
});

/** Fake IWER device + DevUI rig, recording what the controls do. */
function fakeEmulator() {
  const vec = () => ({ v: [0, 0, 0] as number[], set(...a: number[]) { this.v = a; } });
  const rig = () => ({ position: vec(), quaternion: vec(), rotation: { x: 0, y: 0 } });
  const canvas = { getBoundingClientRect: () => RECT };
  const trigger: number[] = [];
  const handle = rig();
  const layer = { playerRig: rig(), cameraRig: rig(), transformHandles: new Map([['right', handle]]), isInProgrammaticMode: false };
  const device = {
    activeSession: {},
    stereoEnabled: false,
    fovy: FOV_90,
    primaryInputMode: 'controller',
    controllers: { right: { connected: true, updateButtonValue: (_id: string, v: number) => trigger.push(v) } },
    devui: { devUICanvas: canvas, inputLayer: layer },
  };
  const handlers = new Map<string, (e: unknown) => void>();
  const win = { IWER_DEVICE: device, addEventListener: (t: string, cb: (e: unknown) => void) => handlers.set(t, cb) };
  /** Fires an event; returns whether the controls stopped it from reaching DevUI. */
  const fire = (type: string, e: Record<string, unknown>) => {
    let stopped = false;
    const stopPropagation = () => (stopped = true);
    handlers.get(type)?.({ shiftKey: false, altKey: false, movementX: 0, movementY: 0, button: 0, target: canvas, stopPropagation, ...e });
    return stopped;
  };
  return { win: win as unknown as Window, device, layer, handle, trigger, fire };
}

describe('emulator mouse controls', () => {
  afterEach(() => vi.useRealTimers());

  it('does_nothing_without_the_emulator', () => {
    const win = { addEventListener: vi.fn() } as unknown as Window;
    expect(installEmulatorMouse(win)).toBe(false);
    expect(win.addEventListener).not.toHaveBeenCalled();
  });

  it('shift_and_mouse_move_turn_the_head', () => {
    const { win, layer, fire } = fakeEmulator();
    installEmulatorMouse(win);
    fire('pointermove', { clientX: 500, clientY: 450, movementX: 40, movementY: 0 });
    expect(layer.playerRig.rotation.y).toBe(0); // no Shift: head stays
    fire('pointermove', { clientX: 500, clientY: 450, shiftKey: true, movementX: 40, movementY: -20 });
    expect(layer.playerRig.rotation.y).toBeCloseTo(-40 * 0.0025);
    expect(layer.cameraRig.rotation.x).toBeCloseTo(20 * 0.0025);
  });

  it('right_controller_follows_the_cursor', () => {
    const { win, handle, fire } = fakeEmulator();
    installEmulatorMouse(win);
    fire('pointermove', { clientX: 900, clientY: 450 });
    close(handle.quaternion.v, quatFromForward(norm([1, 0, -1])));
    close(handle.position.v, norm([1, 0, -1]).map((d) => -d * AIM_OFFSET_M));
  });

  it('click_on_the_canvas_pulls_and_releases_the_trigger', () => {
    vi.useFakeTimers();
    const { win, trigger, fire } = fakeEmulator();
    installEmulatorMouse(win);
    expect(fire('pointerdown', { clientX: 500, clientY: 450 })).toBe(true); // DevUI does not see it
    expect(trigger).toEqual([1]);
    expect(fire('pointerup', {})).toBe(true);
    expect(trigger).toEqual([1]); // short click is held until the next frames
    vi.advanceTimersByTime(200);
    expect(trigger).toEqual([1, 0]);
  });

  it('alt_click_is_left_to_devui', () => {
    const { win, trigger, fire } = fakeEmulator();
    installEmulatorMouse(win);
    expect(fire('pointerdown', { clientX: 500, clientY: 450, altKey: true })).toBe(false);
    expect(fire('pointerup', { altKey: true })).toBe(false);
    expect(trigger).toEqual([]);
  });

  it('ignores_clicks_off_the_canvas_and_outside_an_xr_session', () => {
    const { win, device, trigger, fire } = fakeEmulator();
    installEmulatorMouse(win);
    fire('pointerdown', { clientX: 500, clientY: 450, target: {} }); // e.g. a DevUI panel
    device.activeSession = undefined as unknown as object;
    fire('pointerdown', { clientX: 500, clientY: 450 });
    expect(trigger).toEqual([]);
  });
});
