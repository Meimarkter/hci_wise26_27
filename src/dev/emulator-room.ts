/**
 * Emulator room for the conversation: instead of the stock home office (the
 * view onto a desk), the test person sits at a small table and Tom sits
 * opposite, in the free middle of the view. The room is a script for IWER's
 * room system (SEM), built by tools/emulator-room.mjs into
 * public/emulator/ontime-table.glts.
 *
 * Only active when the emulator is injected (dev server, static build in a
 * desktop browser). On the Quest the real room and the real Tom are seen
 * through passthrough, so nothing changes there.
 *
 * `sem` is not public IWSDK API; every access is guarded and the stock room
 * from iwsdk.config.json stays if anything is missing.
 */

export const ROOM_ID = 'ontime_table';
export const ROOM_FILE = 'emulator/ontime-table.glts';
/** Eye height when seated at the table (the emulator starts standing at 1.6 m). */
export const SEATED_EYE_HEIGHT_M = 1.2;
/** How often to check for a new XR session, to seat the head again. */
const SESSION_POLL_MS = 500;

interface Sem {
  addEnvironment(id: string, url: string): void;
  loadDefaultEnvironment(id: string): Promise<unknown> | undefined;
}

interface EmulatedDevice {
  sem?: Partial<Sem>;
  activeSession?: unknown;
  position?: { y: number };
  devui?: { inputLayer?: { syncFromDevice?: () => void } };
}

/**
 * Puts the emulated head at seated eye height. DevUI drives the device from its
 * own rig every frame, so the rig is synced from the device afterwards.
 */
function seat(device: EmulatedDevice): void {
  if (device.position == null) return;
  device.position.y = SEATED_EYE_HEIGHT_M;
  device.devui?.inputLayer?.syncFromDevice?.();
}

function semOf(device: EmulatedDevice | undefined): Sem | null {
  const sem = device?.sem;
  if (typeof sem?.addEnvironment !== 'function' || typeof sem.loadDefaultEnvironment !== 'function') return null;
  return sem as Sem;
}

/** Loads the table room into the emulator; returns whether it started loading. */
export function installEmulatorRoom(win: Window = window, base: string = import.meta.env.BASE_URL): boolean {
  const device = (win as unknown as { IWER_DEVICE?: EmulatedDevice }).IWER_DEVICE;
  const sem = semOf(device);
  if (sem == null) {
    if (device != null) console.warn('[ontime] emulator room unavailable: no IWER SEM, keeping the stock room');
    return false;
  }
  const url = new URL(`${base}${ROOM_FILE}`, win.location.href).href;
  try {
    sem.addEnvironment(ROOM_ID, url);
  } catch {
    // Already added (hot reload): loading it again is enough.
  }
  sem.loadDefaultEnvironment(ROOM_ID)?.catch((error: unknown) => {
    console.warn('[ontime] emulator room failed to load, keeping the stock room', error);
  });

  // Seated at the start and again at every XR session start.
  const emulated = device as EmulatedDevice;
  seat(emulated);
  let inSession = emulated.activeSession != null;
  win.setInterval(() => {
    const now = emulated.activeSession != null;
    if (now && !inSession) seat(emulated);
    inSession = now;
  }, SESSION_POLL_MS);
  return true;
}
