import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, InstancedBufferGeometry, ShaderMaterial } from 'three';
import { Fx3D } from '../src/client/render3d/fx3d.ts';
import { flakCurtain, flakStandoff, pressureWake, spall } from '../src/client/render3d/kinetic.ts';

test('rail salvo preserves the attack after a hitch, retires fading paths and releases its batch', () => {
  // Instantiate the real FX layer in Node with a canvas stub for the sprite atlas.
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const globals = globalThis as { document?: unknown };
  const saved = globals.document;
  globals.document ??= { createElement: () => ({ getContext: () => ctx }) };
  const fx = new Fx3D();
  let releases = 0;
  try {
    const mesh = fx.group.getObjectByName('rail-channels');
    assert.ok(mesh instanceof Mesh && mesh.geometry instanceof InstancedBufferGeometry && mesh.material instanceof ShaderMaterial);
    const geo = mesh.geometry;
    geo.addEventListener('dispose', () => releases++);
    mesh.material.addEventListener('dispose', () => releases++);
    const starts = geo.getAttribute('iA'), ends = geo.getAttribute('iB'), ages = geo.getAttribute('iAge');
    assert.equal(starts.count, 32);
    fx.railShot(0, 2, 1, 22, 1, 1, .6);
    for (let i = 1; i < starts.count; i++) fx.railShot(i, 2, 1, i + 14, 1, 1, .4);
    fx.update(1.5);
    assert.equal(geo.instanceCount, starts.count);
    assert.ok(ages.getX(0) > 0 && ages.getX(0) < .02);

    // A new mass driver replaces only one of the cooling rifle paths.
    fx.update(.3);
    fx.railShot(70, 2, 1, 95, 1, 1, 1.3, 'driver');
    fx.update(.016);
    assert.equal(geo.instanceCount, starts.count);
    assert.equal(starts.getX(0), 0);
    assert.equal(starts.getX(1), 70);
    assert.equal(ages.getY(0), 0);
    assert.equal(ages.getY(1), 1);
    fx.update(.4);
    assert.equal(geo.instanceCount, 1);
    assert.equal(starts.getX(0), 70);
    assert.equal(ages.getY(0), 1, 'the surviving driver keeps its pressure channel during compaction');
    assert.equal(ends.getX(0), 95);
    assert.ok(Math.abs(ages.getX(0) - .416) < .0001);
    fx.update(1);
    assert.equal(mesh.visible, false);

    fx.railShot(3, 1, 1, 22, 1, 1, .5);
    fx.clear();
    fx.update(.016);
    assert.equal(geo.instanceCount, 0);

    // Special-weapon fragments and their delayed fallout inherit the
    // shot budget and are cancelled when the replay is reset.
    const samples=(lod:number)=>{
      fx.lod=lod;
      pressureWake(fx,1,3,0,23,3,2);
      flakCurtain(fx,23,3,2,2.2);
      spall(fx,23,3,2,1,0,true);
      const count=fx.particleCount;
      fx.clear();
      fx.update(.12);
      assert.equal(fx.particleCount,0);
      return count;
    };
    const high=samples(1),low=samples(.3);
    assert.ok(low>0 && high>low && high<200);
  } finally {
    fx.dispose();
    if (saved === undefined) delete globals.document;
  }
  assert.equal(releases, 2);
});

test('the Skyfortress proximity fuse clears a capital ship nose and preserves a near miss',()=>{
  const hull=[-4.5,4.2,-1,1,-1.6,1.6];
  assert.ok(Math.abs(flakStandoff(hull,1,0,3,0,2.2)*3-4.32)<1e-6);
  assert.ok(Math.abs(flakStandoff(hull,0,1,0,-3,2.2)*3-4.62)<1e-6);
  assert.equal(flakStandoff(hull,0,1,2,0,2.2),1);
  assert.equal(flakStandoff(hull,0,1,0,0,2.2),1);
  assert.equal(flakStandoff(hull,1,0,1,0,2.2),3.2);
});

test('flak opens with exposed radial fragments and a compact flash inside its smoke',()=>{
  const volley=(heavy:boolean)=>{
    const flashes:number[][]=[], flames:number[][]=[], smoke:number[][]=[];
    const record=(to:number[][])=>({emit:(...p:number[])=>to.push(p)});
    const fx={hdr:1,heat:{at:()=>0,add:()=>{}},windX:0,windZ:0,lodN:Math.round,trauma:0,
      add:record(flashes),fire:record(flames),alpha:record(smoke)};
    Fx3D.prototype.flakBurst.call(fx as unknown as Fx3D,0,5,0,2,heavy);
    const [core,halo,...shards]=flashes;
    assert.equal(core[12],10);
    assert.equal(halo[12],9);
    assert.ok(core[7]<smoke[0][8] && core[6]<halo[6]);
    assert.ok(halo[14]<core[14]*.25);
    const shell=shards.filter(s=>s[6]<.3);
    assert.ok(shell.length>=12);
    for(const s of shell){
      assert.ok(Math.hypot(s[0],s[1]-5,s[2])>.05);
      assert.ok(s[0]*s[3]+(s[1]-5)*s[4]+s[2]*s[5]>0);
    }
    return {core,flames,shell};
  };
  const light=volley(false), heavy=volley(true);
  assert.ok(heavy.core[7]>light.core[7] && heavy.shell.length>light.shell.length);
  assert.ok(heavy.flames.length>light.flames.length);
});

test('mass driver condensate follows the inclined shot while each side drifts independently',ctx=>{
  let seed=43;
  ctx.mock.method(Math,'random',()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  const mist:number[][]=[];
  const emitters={windX:0,windZ:0,lodN:Math.round,alpha:{emit:(...args:number[])=>mist.push(args)},add:{emit:()=>{}}};
  pressureWake({emitters,hdr:1} as unknown as Fx3D,0,3,0,18,6,0);
  assert.ok(mist.length>8 && mist.length<=44);
  assert.equal(new Set(mist.map(p=>p[0])).size,mist.length);
  assert.ok(mist.some(p=>p[5]>0) && mist.some(p=>p[5]<0));
  for(const p of mist){
    assert.equal(p[12],11);
    assert.ok(p[15]>0 && Math.abs(p[16]/p[15]-1/6)<1e-6 && p[17]===0);
    assert.ok(p[0]>p[15] && p[0]+p[15]<18);
    assert.ok(p[2]*p[5]>0);
  }
});
