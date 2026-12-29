import * as THREE from 'three';
import { mechanismPaint } from '../proto3d/foundry/metal.ts';
import type { Rig } from './units-adapter.ts';
import { uploadPrefix } from './upload.ts';

/** A gun's slide, receiver and rotor share one three-byte stream per instance.
 * Keep mutable attributes local to this batch, even on split near/far ranks. */
export class MechanismBatch {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly streams: THREE.InstancedBufferAttribute[] = [];

  add(index: number, src: THREE.Mesh, capacity: number) {
    // Slot zero is the engine, subsequent slots index the live turret array.
    const slot = src.name === 'hull' ? 0 : Number(src.name.match(/\d+/)?.[0] ?? 0) + 1;
    const state = this.streams[slot] ??= new THREE.InstancedBufferAttribute(
      new Uint8Array(capacity * 3), 3, true
    ).setUsage(THREE.DynamicDrawUsage);
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(src.geometry.index);
    for (const [name, a] of Object.entries(src.geometry.attributes)) geometry.setAttribute(name, a);
    geometry.setAttribute('cycleState', state);
    this.parts[index] = geometry;
  }

  bind(index: number, im: THREE.InstancedMesh) {
    const part = this.parts[index];
    if (part) {
      im.geometry = part;
      im.material = mechanismPaint;
    }
  }

  upload(rigs: Rig[], n: number) {
    for (let slot = 0; slot < this.streams.length; slot++) {
      const state = this.streams[slot];
      if (!state) continue;
      const a = state.array;
      let dirty = false;
      for (let i = 0; i < n; i++) {
        const rig = rigs[i], mount = rig.all[slot - 1];
        let load = mount?.heat ?? 0;
        if (!slot) {
          load = Math.min(1, rig.mv * .74);
          for (let j = 0; j < rig.all.length; j++) load = Math.max(load, rig.all[j].heat ?? 0);
        }
        const k = 3 * i;
        const h = Math.round(255 * load);
        const c = Math.round(255 * (mount?.charge ?? 0));
        const f = Math.round(255 * (mount?.feed ?? 0));
        if (a[k] !== h || a[k + 1] !== c || a[k + 2] !== f) {
          a[k] = h; a[k + 1] = c; a[k + 2] = f;
          dirty = true;
        }
      }
      if (dirty) uploadPrefix(state, n);
    }
  }

  clear() {
    this.parts.forEach(g => g.dispose());
    this.parts.length = this.streams.length = 0;
  }
}
