import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MeshStandardMaterial, ShaderLib, Vector3, type InstancedMesh } from 'three';
import { setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { CutScar } from '../src/client/proto3d/foundry/cutScar.ts';
import { ArmorSocket } from '../src/client/render3d/statusPatch.ts';
import { breachData } from '../src/client/render3d/wreckMetal.ts';
import { cripple, updateWreck } from '../src/client/render3d/wreckPose.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';

const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ getContext: () => ctx }) };
const { UnitLayer } = await import('../src/client/render3d/units-adapter.ts');
setFoundryEnabled(true);
const layer = new UnitLayer();
const scout = STARTER_DESIGNS.find(d => d.id === 'starter-buzzsaw')!;

test('a folded Titan shades both sides of a puncture in its existing wreck pass',()=>{
  const rig=layer.acquire(STARTER_DESIGNS.find(d=>d.chassis==='titan')!,1);
  rig.root.position.set(48,0,41);
  rig.update(0);
  const entry=new ArmorSocket();
  entry.near(rig,new Vector3(48,rig.height*.45,45),-1);
  assert.ok(entry.mesh>=0);
  const wound=cripple(rig,5,48,41,0,2,'kinetic',-1.78,0,false,true);
  wound.puncture=entry;
  updateWreck(rig,wound,.86);
  assert.equal((rig.tr>>>18)&7,6);
  assert.ok((Math.abs(rig.tb)&255)>0);
  layer.submit(rig,'wreck');
  layer.flush();
  const plate=(layer.group.children as InstancedMesh[]).find(m=>m.count && m.geometry.hasAttribute('alloy'));
  assert.ok(plate && plate.material instanceof MeshStandardMaterial);
  const material=plate.material;
  const sh={...ShaderLib.standard, uniforms:{}} as Parameters<typeof material.onBeforeCompile>[0];
  material.onBeforeCompile(sh,{} as Parameters<typeof material.onBeforeCompile>[1]);
  // The Foundry wrapper first transforms the moving normal into world
  // space. Only then can the puncture project it onto the firing axis.
  const v=sh.vertexShader, normal=v.indexOf('vChN = inverseTransformDirection');
  assert.ok(normal>=0 && v.indexOf('dot(vChN.xz,axis)')>normal);
  const f=sh.fragmentShader;
  assert.ok(sh.uniforms.chNoise.value.generateMipmaps);
  assert.equal(f.match(/texture2D\(chNoise,/g)?.length,2);
  // Both the fire return and the cold exposure must survive composition
  // with the outer material before the final shadow mix.
  assert.match(f,/chBounce\s*=\s*[^;]*chK\s*\*\s*chVoid\s*\*\s*chFold/);
  assert.match(f,/chVoid\s*\*=[^;]*chFold/);
  const emission=f.indexOf('+ chBounce');
  assert.ok(emission>=0 && f.indexOf('outgoingLight = mix(outgoingLight, totalEmissiveRadiance')>emission);
  layer.release(rig);
});

test('a Titan folds and chars over seven frames in the same batch as a cold wreck', () => {
  const titan=STARTER_DESIGNS.find(d=>d.chassis==='titan')!;
  const rig=layer.acquire(titan,1), cold=layer.acquire(titan,1);
  const hit=cripple(rig,5,48.043,41.141,0,2,'kinetic',1.51,0,false,true);
  const seek=cripple(cold,5,48.043,41.141,0,2,'kinetic',1.51,0,true);
  updateWreck(cold,seek,0);
  let draws=0;
  for(let frame=0;frame<=8;frame++){
    const heat=updateWreck(rig,hit,frame?1/60:0);
    layer.submit(rig,'wreck'); layer.submit(cold,'wreck'); layer.flush();
    draws ||= layer.liveMeshes;
    assert.ok(draws>0 && layer.liveMeshes===draws);
    const parts=(layer.group.children as InstancedMesh[]).filter(m=>m.count && m.instanceColor);
    const tint=parts[0].instanceColor!;
    assert.ok(parts.length>1 && parts.every(m=>m.count===2 && m.instanceColor===tint));
    const x=tint.getX(0);
    assert.equal(x>>>21,Math.max(0,7-frame));
    assert.equal(x&0x1fffff,hit.data.x);
    assert.equal(tint.getY(0),hit.data.z);
    assert.equal(tint.getZ(0),hit.data.material+Math.round(255*heat));
    assert.equal(tint.getX(1),hit.data.x);
    assert.equal(tint.getZ(1),hit.data.material);
  }
  updateWreck(rig,hit,20);
  assert.deepEqual([rig.tr,rig.tg,rig.tb],[cold.tr,cold.tg,cold.tb]);
  layer.release(rig); layer.release(cold);
});

test('a pierced Titan keeps its entry on falling steel while the raised exchangers bleed shut', () => {
  const rig=layer.acquire(STARTER_DESIGNS.find(d=>d.chassis==='titan')!,1);
  rig.root.position.set(48,0,41);
  rig.update(0);
  const plate=new ArmorSocket();
  const start=plate.near(rig,new Vector3(48,rig.height*.71,45),-1).clone();
  assert.ok(plate.mesh>=0);
  rig.all[0].heat=1;
  const hit=cripple(rig,5,48,41,0,2,'kinetic',1.51,0,false,true);
  const angle=hit.data.z>>>16, radius=hit.data.material>>>16;
  hit.puncture=plate;
  // The vents close early, but the plate keeps moving through knee
  // contact and compression. Sample past the final hydraulic stop.
  const {landAt}=hit;
  assert.ok(landAt);
  const frames=Math.ceil((landAt+.4)*60);
  let atContact:Vector3|undefined;
  let lift=15;
  for(let i=0;i<frames;i++){
    const heat=updateWreck(rig,hit,1/60);
    const p=plate.pose(rig), x=Math.fround(rig.tr), z=Math.fround(rig.tg), b=Math.abs(Math.fround(rig.tb));
    if(!atContact && hit.age>=landAt){
      assert.equal(hit.puncture,plate,'the wound must still follow the chest at impact');
      atContact=p.clone();
    }
    assert.equal(hit.puncture,hit.collapse ? plate : undefined);
    const height=((b>>>8)&255)/16-2;
    assert.equal((x>>>18)&7,6);
    assert.equal((x>>>16)&3,2);
    assert.equal(z>>>16,angle);
    assert.equal(b>>>16,radius);
    assert.equal(b&255,Math.round(heat*255));
    assert.ok(Math.abs(height-p.y)<=1/32);
    const position=(value:number)=>((value&65535)+(rig.tb<0?1.5-(value&3):0))/256-64;
    assert.ok(Math.abs(position(x)-p.x)<.008 && Math.abs(position(z)-p.z)<.008);
    const next=rig.tb<0 ? (x&3)+4*(z&3) : 0;
    if(!i) assert.equal(next,15,'keep the live stroke on the hit frame');
    assert.ok(next<=lift && lift-next<=2);
    if(i>=12)assert.equal(next,0);
    lift=next;
  }
  assert.ok(start.distanceTo(plate.point)>1);
  assert.ok(atContact && atContact.distanceTo(plate.point)>.05,'the chest settles after the knees');
  assert.equal(hit.puncture,undefined,'a seated breach no longer needs a socket update');
  layer.release(rig);
});

test('a row of Scouts struck from one direction has distinct wounds that survive settling and seeking', () => {
  const offsets = new Set<number>(), widths = new Set<number>(), heat = new Set<number>();
  for (let id=1; id<=12; id++) {
    const rig=layer.acquire(scout,1), cold=layer.acquire(scout,1);
    const hit=cripple(rig,id,40,51,.3,2,'energy',Math.PI/2,0,false,true);
    const seek=cripple(cold,id,40,51,.3,2,'energy',Math.PI/2,0,true);
    assert.equal(hit.kind,'energy');
    assert.ok(hit.z<51 && Math.hypot(hit.x-40,hit.z-51)<rig.W*.34);
    assert.deepEqual(hit.data,seek.data);
    updateWreck(rig,hit,0);
    assert.equal(rig.tr,hit.data.x,'thin plates flash over immediately');
    updateWreck(rig,hit,2);
    updateWreck(cold,seek,0);
    assert.ok(rig.root.matrix.equals(cold.root.matrix));
    assert.equal(Math.fround(rig.tg)>>>16,64,'incoming ray must still own the impact frame');
    assert.equal(Math.fround(cold.tb)%256,0);
    offsets.add(hit.data.x%65536);
    widths.add(Math.floor(hit.data.material/65536));
    heat.add(Math.fround(rig.tb)%256);
    layer.release(rig); layer.release(cold);
  }
  assert.ok(offsets.size>=6 && widths.size>=3 && heat.size>=6);
});

test('a live cutter on a Scout retains its exact kerf and turns cold on the same plate', () => {
  const rig=layer.acquire(scout,1), cut=rig.cut=new CutScar();
  cut.penetrate(1,-.42,.31,1);
  cut.pose(1.4,43,48,.31,rig.L,rig.W);
  const hit=cripple(rig,75,43,48,.31,0,'energy',-.42,0,false);
  const channel=breachData(cut.x,cut.z,cut.radius,cut.axis,0,'energy',hit.seed);
  assert.deepEqual(hit.data,channel);
  updateWreck(rig,hit,20);
  assert.equal(rig.tb,channel.material);
  layer.release(rig);
});
