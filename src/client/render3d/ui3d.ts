// Screen-constant overlays for the 3D view: a batched quad/triangle painter for health bars, paralysis meters and level pips
// (drawn after post-processing so colours stay exact), with shield domes handled separately in shields.ts.

import * as THREE from 'three';
import { uploadPrefix } from './upload.ts';

type RGB = readonly [number, number, number];
export const rgb = (hex: string): RGB => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

export class Overlay {
  readonly scene = new THREE.Scene();
  private pos: Float32Array;
  private col: Float32Array;
  private geo = new THREE.BufferGeometry();
  private n = 0;
  private right = new THREE.Vector3();
  private upv = new THREE.Vector3();
  private inv = 1;
  // Automatic meters occupy a small screen-space mask each frame. Reuse
  // the storage at steady zoom so a full volley creates no label garbage.
  private meters = new Uint8Array(0);
  private metersUsed = false;
  readonly mesh: THREE.Mesh;

  private cap: number;
  constructor(cap = 14000) {
    this.cap = cap;
    this.pos = new Float32Array(cap * 12);
    this.col = new Float32Array(cap * 16);
    const idx = new Uint32Array(cap * 6);
    for (let i = 0; i < cap; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    const pa = new THREE.BufferAttribute(this.pos, 3); pa.setUsage(THREE.DynamicDrawUsage);
    const ca = new THREE.BufferAttribute(this.col, 4); ca.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', pa);
    this.geo.setAttribute('color', ca);
    this.geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.geo.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 100;
    this.scene.add(this.mesh);
  }

  /** start a frame: k = CSS px per world unit; offsets below are in CSS px along the camera's right / up axes */
  begin(camera: THREE.Camera, k: number): void {
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    this.right.set(e[0], e[1], e[2]);
    this.upv.set(e[4], e[5], e[6]);
    this.inv = 1 / k;
    this.n = 0;
    if (this.metersUsed) this.meters.fill(0);
    this.metersUsed = false;
  }
  /** Reserve a projected rectangle for an automatic meter. Stable unit
   * order keeps the same winner when two ranks overlap. The explicit Alt
   * overlay bypasses this entirely, including viewport clipping. */
  reserveMeter(w: number, h: number, left: number, bottom: number, right: number, top: number): boolean {
    if (left < 0 || bottom < 0 || right > w || top > h) return false;
    const stride = Math.ceil(w / 6), size = stride * Math.ceil(h / 4);
    if (size > this.meters.length) this.meters = new Uint8Array(size);
    const x0 = Math.floor(left / 6), x1 = Math.ceil(right / 6);
    const y0 = Math.floor(bottom / 4), y1 = Math.ceil(top / 4);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) if (this.meters[y * stride + x]) return false;
    }
    for (let y = y0; y < y1; y++) this.meters.fill(1, y * stride + x0, y * stride + x1);
    this.metersUsed = true;
    return true;
  }
  private v(i: number, ax: number, ay: number, az: number, ox: number, oy: number): void {
    const o = (this.n * 4 + i) * 3, s = this.inv;
    this.pos[o] = ax + (this.right.x * ox + this.upv.x * oy) * s;
    this.pos[o + 1] = ay + (this.right.y * ox + this.upv.y * oy) * s;
    this.pos[o + 2] = az + (this.right.z * ox + this.upv.z * oy) * s;
  }
  private c(i: number, c: RGB, a: number): void {
    const o = (this.n * 4 + i) * 4;
    this.col[o] = c[0]; this.col[o + 1] = c[1]; this.col[o + 2] = c[2]; this.col[o + 3] = a;
  }
  /** rectangle with its lower-left corner at (ox, oy) px from the world anchor */
  rect(ax: number, ay: number, az: number, ox: number, oy: number, w: number, h: number, c: RGB, a = 1): void {
    if (this.n >= this.cap || a <= 0.005 || w <= 0) return;
    this.v(0, ax, ay, az, ox, oy); this.v(1, ax, ay, az, ox + w, oy); this.v(2, ax, ay, az, ox + w, oy + h); this.v(3, ax, ay, az, ox, oy + h);
    for (let i = 0; i < 4; i++) this.c(i, c, a);
    this.n++;
  }
  tri(ax: number, ay: number, az: number, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB, a = 1): void {
    if (this.n >= this.cap || a <= 0.005) return;
    this.v(0, ax, ay, az, x0, y0); this.v(1, ax, ay, az, x1, y1); this.v(2, ax, ay, az, x2, y2); this.v(3, ax, ay, az, x2, y2);
    for (let i = 0; i < 4; i++) this.c(i, c, a);
    this.n++;
  }
  quad(ax: number, ay: number, az: number, p: readonly number[], c: RGB, a = 1): void {
    if (this.n >= this.cap || a <= 0.005) return;
    for (let i = 0; i < 4; i++) { this.v(i, ax, ay, az, p[i * 2], p[i * 2 + 1]); this.c(i, c, a); }
    this.n++;
  }
  end(): void {
    this.geo.setDrawRange(0, this.n * 6);
    // 4 vertices a quad
    uploadPrefix(this.geo.attributes.position as THREE.BufferAttribute, this.n * 4);
    uploadPrefix(this.geo.attributes.color as THREE.BufferAttribute, this.n * 4);
    this.mesh.visible = this.n > 0;
  }
  get quads(): number { return this.n; }
}
