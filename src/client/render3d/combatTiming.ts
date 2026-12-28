import { MAX_FIELD_H, MAX_FIELD_W } from '../../shared/grid.ts';

// Events are queued before the frame's integration. A new flash must reach
// its attack even on a frame longer than its entire lifetime.
export function particleStep(age: number, life: number, dt: number): number {
  return age < 0 ? Math.min(dt, life * 0.1) : dt;
}

// Limit glare within a cluster of detonations. The grid is small enough
// to decay in place, with no per-hit allocations or persistent history.
const CELL = 6;
const COLS = Math.ceil(MAX_FIELD_W / CELL);
const ROWS = Math.ceil(MAX_FIELD_H / CELL);
function index(x: number, z: number): number {
  return Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL)))
    + COLS * Math.max(0, Math.min(ROWS - 1, Math.floor(z / CELL)));
}

export class BlastExposure {
  private readonly cells = new Float32Array(COLS * ROWS);
  at(x: number, z: number): number { return this.cells[index(x, z)]; }
  add(x: number, z: number, amount: number): void {
    const i = index(x, z);
    this.cells[i] = Math.min(4, this.cells[i] + amount);
  }
  decay(dt: number): void {
    const factor = 2 ** (-dt / 0.18);
    for (let i = 0; i < this.cells.length; i++) this.cells[i] *= factor;
  }
  clear(): void { this.cells.fill(0); }
}
