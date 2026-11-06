/**
 * Detects nods and head shakes from a stream of head angles (spec section 7).
 * Pure and allocation-free per sample so it can run every frame.
 * Convention: pitchDeg > 0 looks up, yawDeg > 0 turns left.
 */
export type Sensitivity = 'low' | 'medium' | 'high';

export interface Thresholds {
  nodMinDeg: number;
  shakeMinDeg: number;
  nodWindowMs: number;
  shakeWindowMs: number;
  crossAxisMaxDeg: number;
}

export const THRESHOLDS: Record<Sensitivity, Thresholds> = {
  low: { nodMinDeg: 12, shakeMinDeg: 14, nodWindowMs: 1200, shakeWindowMs: 1500, crossAxisMaxDeg: 5 },
  medium: { nodMinDeg: 8, shakeMinDeg: 10, nodWindowMs: 1200, shakeWindowMs: 1500, crossAxisMaxDeg: 6 },
  high: { nodMinDeg: 5, shakeMinDeg: 7, nodWindowMs: 1400, shakeWindowMs: 1800, crossAxisMaxDeg: 8 },
};

export interface GestureResult {
  kind: 'nod' | 'shake';
  amplitudeDeg: number;
  durationMs: number;
}

const CAPACITY = 256;

export class HeadGestureDetector {
  private readonly times = new Float64Array(CAPACITY);
  private readonly pitches = new Float64Array(CAPACITY);
  private readonly yaws = new Float64Array(CAPACITY);
  private head = 0; // index of the oldest sample
  private count = 0;

  constructor(private thresholds: Thresholds) {}

  setThresholds(thresholds: Thresholds): void {
    this.thresholds = thresholds;
    this.reset();
  }

  reset(): void {
    this.head = 0;
    this.count = 0;
  }

  push(timeMs: number, pitchDeg: number, yawDeg: number): GestureResult | null {
    const th = this.thresholds;
    const keepMs = Math.max(th.nodWindowMs, th.shakeWindowMs);
    while (this.count > 0 && timeMs - this.times[this.head] > keepMs) {
      this.head = (this.head + 1) % CAPACITY;
      this.count--;
    }
    if (this.count === CAPACITY) {
      this.head = (this.head + 1) % CAPACITY;
      this.count--;
    }
    const tail = (this.head + this.count) % CAPACITY;
    this.times[tail] = timeMs;
    this.pitches[tail] = pitchDeg;
    this.yaws[tail] = yawDeg;
    this.count++;

    const result = this.detectNod(timeMs) ?? this.detectShake(timeMs);
    if (result != null) {
      this.reset();
    }
    return result;
  }

  /** Index of the oldest sample not older than `windowMs`. */
  private windowStart(nowMs: number, windowMs: number): number {
    let i = 0;
    while (i < this.count && nowMs - this.times[(this.head + i) % CAPACITY] > windowMs) {
      i++;
    }
    return i;
  }

  private detectNod(nowMs: number): GestureResult | null {
    const th = this.thresholds;
    const start = this.windowStart(nowMs, th.nodWindowMs);
    if (this.count - start < 3) return null;

    const first = (this.head + start) % CAPACITY;
    const p0 = this.pitches[first];
    let pMin = p0;
    let minAt = start;
    let yawLo = this.yaws[first];
    let yawHi = yawLo;
    for (let i = start; i < this.count; i++) {
      const k = (this.head + i) % CAPACITY;
      if (this.pitches[k] < pMin) {
        pMin = this.pitches[k];
        minAt = i;
      }
      if (this.yaws[k] < yawLo) yawLo = this.yaws[k];
      if (this.yaws[k] > yawHi) yawHi = this.yaws[k];
    }
    const latest = this.pitches[(this.head + this.count - 1) % CAPACITY];
    const drop = p0 - pMin;
    if (
      drop >= th.nodMinDeg &&
      minAt < this.count - 1 &&
      latest - pMin >= th.nodMinDeg / 2 &&
      yawHi - yawLo < th.crossAxisMaxDeg
    ) {
      return { kind: 'nod', amplitudeDeg: drop, durationMs: nowMs - this.times[first] };
    }
    return null;
  }

  private detectShake(nowMs: number): GestureResult | null {
    const th = this.thresholds;
    const start = this.windowStart(nowMs, th.shakeWindowMs);
    if (this.count - start < 3) return null;

    const first = (this.head + start) % CAPACITY;
    let lo = this.yaws[first];
    let hi = lo;
    let pitchLo = this.pitches[first];
    let pitchHi = pitchLo;
    let dir = 0;
    let extreme = lo;
    let segments = 0;
    for (let i = start; i < this.count; i++) {
      const k = (this.head + i) % CAPACITY;
      const y = this.yaws[k];
      if (y < lo) lo = y;
      if (y > hi) hi = y;
      if (this.pitches[k] < pitchLo) pitchLo = this.pitches[k];
      if (this.pitches[k] > pitchHi) pitchHi = this.pitches[k];

      if (dir === 0) {
        if (y - lo >= th.shakeMinDeg) {
          dir = 1;
          extreme = y;
          segments = 1;
        } else if (hi - y >= th.shakeMinDeg) {
          dir = -1;
          extreme = y;
          segments = 1;
        }
      } else if (dir > 0) {
        if (y > extreme) extreme = y;
        else if (extreme - y >= th.shakeMinDeg) {
          dir = -1;
          extreme = y;
          segments++;
        }
      } else {
        if (y < extreme) extreme = y;
        else if (y - extreme >= th.shakeMinDeg) {
          dir = 1;
          extreme = y;
          segments++;
        }
      }
    }
    if (segments >= 3 && pitchHi - pitchLo < th.crossAxisMaxDeg) {
      return { kind: 'shake', amplitudeDeg: hi - lo, durationMs: nowMs - this.times[first] };
    }
    return null;
  }
}
