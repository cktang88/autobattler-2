// Static transparent snapshots of the actual 3D rigs. The visible canvases
// only receive bitmap copies. The offscreen WebGL context is shared by every
// part picker, design card, inspector and deck on the page.
import { MODULE_BY_ID } from '../../shared/parts.ts';
import type { Design, Side } from '../../shared/types.ts';
import { webglAvailable } from './viewfactory.ts';

export const CATEGORY_COLOR: Record<string, string> = {
  machinegun: '#ffd54a', autocannon: '#ffa23a', cannon: '#ff6a3a', precision: '#5ad8ff', rocket: '#ff4a4a', missile: '#ff7ab0',
  artillery: '#c8a060', bomb: '#e07850', energy: '#d070ff', flame: '#ff8a20', disruption: '#80a8ff', antiair: '#a0ff70', melee: '#ff3060',
  support: '#5aff9a', defense: '#7fd8ff', stealth: '#a0a0c8', systems: '#e0e0a0', armor: '#b0b8c0',
};

export function moduleCategoryColor(id: string): string {
  const m = MODULE_BY_ID.get(id);
  return (m && CATEGORY_COLOR[m.category]) || '#b0b8c0';
}

export type PartKind = 'chassis' | 'mobility' | 'module';
export interface PartIconOpts { team?: Side; pad?: number; backdrop?: boolean }
export type Thumbnail = { design: Design; team: Side } | { kind: PartKind; id: string; team: Side };

type Request = { key: string; model: Thumbnail; pad: number };
const requested = new WeakMap<HTMLCanvasElement, Request>();
const cache = new Map<string, HTMLCanvasElement>();
const pending = new Set<HTMLCanvasElement>();
let watching: IntersectionObserver | undefined;
let running = false;

function copy(canvas: HTMLCanvasElement, art: HTMLCanvasElement, pad: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width, h = canvas.height;
  const size = Math.min(w,h) * (1 - 2 * pad);
  ctx.clearRect(0,0,w,h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(art,(w-size)/2,(h-size)/2,size,size);
}

// Pause between fresh meshes, particularly when opening a long parts list.
// Drop work for nodes replaced by a subsequent edit before it reaches WebGL.
function schedule() {
  if (running || !pending.size) return;
  running = true;
  import('../render3d/thumbnails.ts').then(({ snapshot }) => {
    function next() {
      for (const canvas of pending) {
        pending.delete(canvas);
        const job = requested.get(canvas);
        if (!job || !canvas.isConnected) continue;
        const { key, model, pad } = job;
        const hit = cache.get(key);
        if (hit) { copy(canvas, hit, pad); continue; }
        try {
          const art = snapshot(model);
          if (art) {
            // At 192 square, 128 entries cap bitmap storage at 18 MiB.
            if (cache.size >= 128) cache.delete(cache.keys().next().value!);
            cache.set(key, art);
            copy(canvas, art, pad);
          }
        } catch (e) { console.warn('Could not render 3D preview', key, e); }
        break;
      }
      if (pending.size) requestAnimationFrame(next);
      else running = false;
    }
    requestAnimationFrame(next);
  }).catch(e => {
    pending.clear();
    running = false;
    console.warn('Could not load 3D previews', e);
  });
}

function request(canvas: HTMLCanvasElement, key: string, model: Thumbnail, pad: number) {
  const hit = cache.get(key);
  requested.set(canvas, { key, model, pad });
  if (hit) {
    cache.delete(key);
    cache.set(key,hit);
    copy(canvas,hit,pad);
    return;
  }
  if (!webglAvailable()) return;
  canvas.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height);
  if (typeof IntersectionObserver === 'undefined') {
    pending.add(canvas);
    schedule();
    return;
  }
  watching ??= new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting && target.isConnected) continue;
      watching!.unobserve(target);
      if (isIntersecting) pending.add(target as HTMLCanvasElement);
    }
    schedule();
  }, { rootMargin: '80px' });
  watching.observe(canvas);
}

export function drawPartIcon(canvas: HTMLCanvasElement, kind: PartKind, id: string, opts: PartIconOpts = {}) {
  const team = opts.team ?? 0;
  if (opts.backdrop && kind === 'module') {
    canvas.style.backgroundImage = `radial-gradient(circle closest-side, ${moduleCategoryColor(id)}36, transparent)`;
  }
  request(canvas, `${team}:${kind}:${id}`, { kind, id, team }, opts.pad ?? .03);
}

export function drawUnitPreview(canvas: HTMLCanvasElement, design: Design, opts: { side?: Side } = {}) {
  const team = opts.side ?? 0;
  const key = `${team}:unit:${design.chassis}:${design.mobility}:${design.mounts.join(',')}`;
  request(canvas, key, { design, team }, .022);
}
