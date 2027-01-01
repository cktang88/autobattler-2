import type { Design, Side } from '../../shared/types.ts';
import { clamp, rgba, type Ctx } from './palette.ts';

export { drawUnitPreview, drawPartIcon, moduleCategoryColor, type PartKind, type PartIconOpts } from './icons.ts';

export interface BoardUnit {
  side: Side;
  design: Design;
  /** The placement owns every visible member of a squad. */
  uid?: number;
  pending?: boolean;
  /** world center (cells) */
  x: number;
  y: number;
  level: number;
  /** semi-transparent placement preview */
  ghost?: boolean;
  /** ghost drawn in red (illegal spot) */
  invalid?: boolean;
  /** selected / highlighted */
  selected?: boolean;
  /** drawn dimmed (e.g. locked units from earlier rounds when that matters) */
  dim?: boolean;
}

export interface BoardOverlay {
  /** tint the viewer's deploy zone */
  showZone?: boolean;
  /** cells to highlight, world cell coords */
  /** footprint highlight; w x h (cells) when given, else size x size */
  hover?: { col: number; row: number; size: number; w?: number; h?: number; valid: boolean } | null;
}

/** Ground-projected brackets for the Tug overlay. Draw in CSS pixels so the keyline stays thin at inspection zoom.
 * A null side means inspection, where hostile red does not mean blocked. */
export function drawDropFrame(
  g: Ctx, project: (x: number, y: number) => { x: number; y: number },
  x: number, y: number, w: number, h: number, side: Side | null, valid: boolean, alpha = 1,
): void {
  const corners = [project(x, y), project(x + w, y), project(x + w, y + h), project(x, y + h)];
  const span = corners.map((p, i) => Math.hypot(corners[(i + 1) % 4].x - p.x, corners[(i + 1) % 4].y - p.y));
  const size = Math.min(...span);
  if (!(size > 0)) return;
  const ink = valid ? side === null ? '#7cd6ff' : '#55ffd9' : '#ff7561';
  g.save();
  g.globalAlpha = alpha;
  g.lineJoin = 'round';
  g.lineCap = 'butt';
  g.setLineDash([]);
  g.beginPath();
  g.moveTo(corners[3].x, corners[3].y);
  for (const p of corners) g.lineTo(p.x, p.y);
  g.closePath();
  if (side !== null) { g.fillStyle = rgba(ink, valid ? 0.065 : 0.13); g.fill(); }
  g.strokeStyle = rgba(ink, 0.45);
  g.lineWidth = 1;
  g.stroke();

  // Stop each bracket before the next occupied cell tick. Skip tiny ticks
  // when perspective compression would merge them into a solid line.
  g.beginPath();
  const center = project(x + w / 2, y + h / 2);
  const arm = (i: number) => Math.min(span[i] * 0.27, 15, Math.max(4, span[i] / (i % 2 ? h : w) * 0.6));
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    const count = i % 2 ? h : w;
    const pitch = span[i] / count;
    const len = arm(i);
    const dx = (b.x - a.x) / span[i], dy = (b.y - a.y) / span[i];
    g.moveTo(a.x + dx * len, a.y + dy * len);
    g.lineTo(a.x, a.y);
    const prev = corners[(i + 3) % 4], back = span[(i + 3) % 4];
    const reach = arm((i + 3) % 4);
    g.lineTo(a.x + (prev.x - a.x) * reach / back, a.y + (prev.y - a.y) * reach / back);
    if (pitch < 8 || size < 12) continue;
    const sign = Math.sign(dx * (center.y - a.y) - dy * (center.x - a.x));
    for (let j = 1; j < count; j++) {
      const t = i > 1 ? count - j : j;
      const p = i % 2 ? project(x + (i === 1 ? w : 0), y + t) : project(x + t, y + (i === 2 ? h : 0));
      const tick = (j % 5 ? 2.6 : 4.6) * sign;
      g.moveTo(p.x, p.y);
      g.lineTo(p.x - dy * tick, p.y + dx * tick);
    }
  }
  if (side !== null) {
    const front = project(x + w / 2, side === 0 ? y : y + h);
    const d = Math.max(0.001, Math.hypot(front.x - center.x, front.y - center.y));
    const dx = (front.x - center.x) / d, dy = (front.y - center.y) / d;
    const radius = clamp(size * 0.16, 4, 9);
    const offset = valid ? 4 : 5 + radius * 0.65;
    const cx = front.x + dx * offset, cy = front.y + dy * offset;
    if (valid) {
      g.moveTo(cx - dy * radius, cy + dx * radius);
      g.lineTo(cx + dx * radius * 0.65, cy + dy * radius * 0.65);
      g.lineTo(cx + dy * radius, cy - dx * radius);
    } else {
      const r = radius * 0.65;
      for (const s of [-1, 1]) {
        g.moveTo(cx - r, cy - s * r);
        g.lineTo(cx + r, cy + s * r);
      }
    }
  }
  const weight = clamp(size / 12, 1.3, 2.3);
  g.strokeStyle = 'rgba(3,13,22,0.88)';
  g.lineWidth = weight + 1.8;
  g.stroke();
  g.strokeStyle = ink;
  g.lineWidth = weight;
  g.stroke();
  g.restore();
}
