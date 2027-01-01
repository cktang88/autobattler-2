// Static transparent snapshots of the actual 3D rigs. The visible canvases
// only receive bitmap copies. The offscreen WebGL context is shared by every
// part picker, design card, inspector and deck on the page.
import { MODULE_BY_ID } from '../../shared/parts.ts';
import type { Design, Side } from '../../shared/types.ts';
import { webglAvailable } from './viewfactory.ts';
import * as starters from './portraits.generated.ts';
import * as equipment from './equipment.generated.ts';
import * as weapons from './weapons.generated.ts';
import * as chassis from './chassis.generated.ts';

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

// The entire opening collection can arrive in one decode, without
// compiling materials or holding up the next frame for each WebGL readback.
const sheets = new Map<string,Promise<HTMLImageElement | undefined>>();
function loadSheet(url:string) {
  const hit=sheets.get(url);
  if (hit) return hit;
  const pending = new Promise<HTMLImageElement | undefined>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(undefined);
    img.src = url;
  });
  sheets.set(url,pending);
  return pending;
}

function copy(canvas: HTMLCanvasElement, art: HTMLCanvasElement | HTMLImageElement, pad: number,
    frame?: readonly [number, number, number, number]) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width, h = canvas.height;
  const [x,y,sw,sh] = frame ?? [0,0,art.width,art.height];
  const scale = Math.min(w/sw,h/sh) * (1 - 2 * pad);
  const dw = sw*scale, dh = sh*scale;
  ctx.clearRect(0,0,w,h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(art,x,y,sw,sh,(w-dw)/2,(h-dh)/2,dw,dh);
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
  const job = {key, model, pad};
  requested.set(canvas, job);
  const book = 'design' in model ? starters : model.kind === 'chassis' ? chassis
    : weapons.portraits[key] ? weapons : equipment;
  const frame = book.portraits[key];
  if (!frame) return live(canvas, job);
  pending.delete(canvas);
  watching?.unobserve(canvas);
  loadSheet(book.sheetURL).then(art => {
    if (requested.get(canvas) !== job) return;
    if (art) copy(canvas, art, pad, frame);
    else live(canvas, job);
  });
}

// The full loadout is part of the key. Refits and other liveries still
// use a live rig, as does a card whose baked artwork failed to load.
function live(canvas: HTMLCanvasElement, {key, pad}: Request) {
  const hit = cache.get(key);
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
