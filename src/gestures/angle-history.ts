const CAPACITY = 256;

/**
 * Recent gaze-to-card angles, so a gesture is judged by where the user was
 * looking when it started (the nod itself tilts the head towards the card).
 */
export class AngleHistory {
  private readonly times = new Float64Array(CAPACITY);
  private readonly angles = new Float64Array(CAPACITY);
  private next = 0;
  private count = 0;

  push(timeMs: number, angleDeg: number): void {
    this.times[this.next] = timeMs;
    this.angles[this.next] = angleDeg;
    this.next = (this.next + 1) % CAPACITY;
    if (this.count < CAPACITY) this.count++;
  }

  /** Angle of the latest sample at or before `timeMs`; 180 when empty. */
  at(timeMs: number): number {
    if (this.count === 0) return 180;
    let best = -1;
    for (let i = 1; i <= this.count; i++) {
      const k = (this.next - i + CAPACITY) % CAPACITY;
      best = k;
      if (this.times[k] <= timeMs) return this.angles[k];
    }
    return this.angles[best];
  }
}
