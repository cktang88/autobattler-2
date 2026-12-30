import * as THREE from 'three';
import { actuatorPaint, mechanismPaint } from '../proto3d/foundry/metal.ts';
import type { Rig } from './units-adapter.ts';
import { uploadPrefix } from './upload.ts';

function stroke(t:Rig['all'][number]):number {
  const first=t.cycle?.stroke, second=t.secondCycle?.stroke;
  const a=first ? Math.abs(t.recoil.position.x/first) : 0;
  return second && t.second ? Math.max(a,Math.abs(t.second.position.x/second)) : a;
}

/** A gun's slide, receiver and rotor share one three-byte stream per instance.
 * Keep mutable attributes local to this batch, even on split near/far ranks. */
export class MechanismBatch {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly drives: THREE.InstancedBufferAttribute[] = [];
  private readonly streams: THREE.InstancedBufferAttribute[] = [];

  add(index: number, src: THREE.Mesh, capacity: number) {
    // Slot zero is the engine, subsequent slots index the live turret array.
    // Legs, vanes and armoured collars need the hull response too. A
    // suffix on a suspension component is not a gun index.
    const id = /^(\d+)(?:receiver|slide|rotary|action|payload)/.exec(src.name)
      ?? /^(?:bearing|receiver|slide|rotary|action|payload)(\d+)/.exec(src.name);
    const slot = id ? Number(id[1])+1 : 0;
    const state = this.streams[slot] ??= new THREE.InstancedBufferAttribute(
      new Uint8Array(capacity * 3), 3, true
    ).setUsage(THREE.DynamicDrawUsage);
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(src.geometry.index);
    for (const [name, a] of Object.entries(src.geometry.attributes)) geometry.setAttribute(name, a);
    geometry.setAttribute('cycleState', state);
    if (src.geometry.userData.actuators) {
      // Sixteen-bit phases keep a fan blade from snapping to a coarse
      // angle. This stream exists only on assemblies with actuators.
      const drive = this.drives[slot] ??= new THREE.InstancedBufferAttribute(
        new Uint16Array(capacity*4),4,true
      ).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('driveState',drive);
    }
    this.parts[index] = geometry;
  }

  bind(index: number, im: THREE.InstancedMesh) {
    const part = this.parts[index];
    if (part) {
      im.geometry = part;
      im.material = part.attributes.driveState ? actuatorPaint : mechanismPaint;
    }
  }

  upload(rigs: Rig[], n: number) {
    for (let slot = 0; slot < this.streams.length; slot++) {
      const state = this.streams[slot];
      if (!state) continue;
      const a = state.array, drive=this.drives[slot];
      let dirty = false, driveDirty=false;
      for (let i = 0; i < n; i++) {
        const rig = rigs[i], mount = rig.all[slot - 1];
        let load=mount?.heat??0, charge=mount?.charge??0, feed=mount?.feed??0;
        let recoil=drive && mount ? stroke(mount) : 0;
        if (!slot) {
          load = Math.min(1, rig.mv * .74);
          for (let j = 0; j < rig.all.length; j++) {
            const t=rig.all[j];
            load=Math.max(load,t.heat??0);
            if(drive) {
              charge=Math.max(charge,t.charge??0);
              feed=Math.max(feed,t.feed??0);
              recoil=Math.max(recoil,stroke(t));
            }
          }
        }
        if(drive){
          const data=drive.array, o=i*4, time=rig.machineTime;
          const phase=time/(.65+.074*rig.S);
          const mv=Math.round(65535*Math.min(1,rig.mv));
          const kick=Math.round(65535*Math.min(1,recoil));
          const idle=Math.round(32767*(1-Math.cos(time*(1.81-.12*rig.S))));
          // A counted feed uses the idle spin channel for its magazine.
          // No extra per-instance attribute or draw for individual rounds.
          const spin=Math.round(65535*(mount?.spent??(phase-Math.floor(phase))));
          if(data[o]!==mv||data[o+1]!==kick||data[o+2]!==idle||data[o+3]!==spin){
            data[o]=mv;data[o+1]=kick;data[o+2]=idle;data[o+3]=spin;
            driveDirty=true;
          }
        }
        const k = 3 * i;
        const h = Math.round(255 * load);
        const c = Math.round(255 * charge);
        const f = Math.round(255 * feed);
        if (a[k] !== h || a[k + 1] !== c || a[k + 2] !== f) {
          a[k] = h; a[k + 1] = c; a[k + 2] = f;
          dirty = true;
        }
      }
      if (dirty) uploadPrefix(state, n);
      if (driveDirty) uploadPrefix(drive,n);
    }
  }

  clear() {
    this.parts.forEach(g => g.dispose());
    this.parts.length = this.drives.length = this.streams.length = 0;
  }
}
