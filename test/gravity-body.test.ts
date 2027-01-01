import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { CHASSIS_BY_ID, MODULE_BY_ID } from '../src/shared/parts.ts';
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts';
import { stationStops } from '../src/shared/sim/stations.ts';
import { flyHeight } from '../src/shared/sim/flightBank.ts';
import { ProjLayer } from '../src/client/render3d/fx3d.ts';
import { gravityGeometry, gravityRoll, STORE_FINISH, STORE_PAINT, VANE_TRAVEL, vaneDeployment } from '../src/client/render3d/gravityBody.ts';

test('unreleased flight casings fit the actual loaded stores at every bay exit',()=>{
  const geo=gravityGeometry();
  assert.ok(geo.index && geo.index.count<3200);
  geo.computeBoundingBox();
  const shape=geo.boundingBox!;
  assert.equal(shape.min.x,-.5);
  assert.equal(shape.max.x,.5);
  for(const [id,mobility,weapon] of [
    ['deltawing','jet','bombs'],['deltawing','jet','clusterbombs'],
    ['bomberhull','gravlift','heavybomb'],['stratobomber','jet','empbomb'],
    ['strategic','jet','bombs'],['superfortress','jet','heavybomb'],
  ])for(const far of [false,true]){
    const slot=id==='superfortress'?1:0;
    const mounts=CHASSIS_BY_ID.get(id)!.mounts.map((_,i)=>i===slot?weapon:null);
    const design={id,name:id,chassis:id,mobility,mounts};
    const u=buildFoundryUnit(design,0,far,()=>new T.Mesh());
    u.root.updateMatrixWorld(true);
    const t=u.turrets[0];
    const [h,span]=stationStops(design).bay![slot];
    const drops=t.muzzles.map(m=>m.getWorldPosition(new T.Vector3()).multiplyScalar(foundryScale(u.S)));
    for(const p of drops)assert.ok(Math.abs(flyHeight(u.S,mobility==='jet')+.4+p.y-h)<.001,id+' bay height');
    assert.ok(Math.abs(Math.abs(drops[0].z-drops.at(-1)!.z)-span)<.001,id+' shoe separation');
    const {length,diameter}=t.store!;
    const loaded=new T.Box3().setFromObject(t.ammo!,true).expandByScalar(.0001);
    const size=new T.Vector3(length,diameter,diameter);
    assert.equal(t.muzzles.length,weapon==='clusterbombs'?2:1);
    for(const m of t.muzzles){
      const p=m.getWorldPosition(new T.Vector3());
      const box=new T.Box3(shape.min.clone().multiply(size).add(p),shape.max.clone().multiply(size).add(p));
      assert.ok(loaded.containsBox(box),id+' '+weapon+' overhangs the shoe');
      assert.ok(Math.abs(box.max.x-loaded.max.x)<.004*length,id+' nose jumped on release');
    }
  }
});

test('tail extensions wait for clearance, retain their roots and roll only outside the bay',()=>{
  const geo=gravityGeometry(), {position,part}=geo.attributes;
  let inner=1, outer=0, fairing=0;
  const fins=new Set<string>();
  for(let i=0;i<position.count;i++){
    const y=position.getY(i), z=position.getZ(i), r=Math.hypot(y,z);
    if(part.getX(i)===1)fairing=Math.max(fairing,r);
    if(part.getX(i)!==3)continue;
    fins.add(Math.sign(y)+':'+Math.sign(z));
    inner=Math.min(inner,r);
    outer=Math.max(outer,r);
  }
  assert.equal(fins.size,4);
  assert.ok(outer<fairing && inner+VANE_TRAVEL<fairing && outer+VANE_TRAVEL>1);
  for(const d of [.06,.16,.31]){
    assert.equal(vaneDeployment(d*.8,d),0);
    assert.ok(vaneDeployment(d*1.5,d)>.2 && vaneDeployment(d*1.5,d)<.5);
    assert.equal(vaneDeployment(d*3,d),1);
  }
  for(const seed of [.18,1.2,5.1]){
    assert.ok(gravityRoll(.18,.05,seed,false)===0);
    assert.ok(Math.abs(gravityRoll(.9,.45,seed,false))>.1);
  }
});

test('every dropped store has a cold nose and a finish matching its actual payload',()=>{
  const bombs=[...MODULE_BY_ID.values()].filter(m=>m.category==='bomb');
  assert.deepEqual(new Set(Object.keys(STORE_FINISH)),new Set(bombs.map(m=>m.id)));
  for(const def of bombs){
    const paint=STORE_FINISH[def.id];
    assert.deepEqual(paint.glow,[0,0,0],def.id+' must not turn vane travel into a hot nose');
    assert.equal(paint.heat,0);
    assert.equal(paint.pat===STORE_PAINT.electric || paint.pat===STORE_PAINT.stunDispenser,!!def.stun);
    assert.equal(paint.pat===STORE_PAINT.dispenser || paint.pat===STORE_PAINT.stunDispenser,(def.pellets??1)>1);
    assert.equal(paint.pat===STORE_PAINT.heavy,def.id==='heavybomb');
  }
});

test('all airborne casings share one instanced draw, including an EMP dispenser in a mixed salvo',()=>{
  const layer=new ProjLayer();
  const live=()=>layer.group.children.filter((n):n is T.InstancedMesh=>n instanceof T.InstancedMesh && n.count>0);
  layer.begin(1);
  const paints=Object.values(STORE_FINISH);
  for(const [i,look] of paints.entries()){
    layer.shell('gravity',i,3,2,1,0,0,.85,.08,0,look,1,1,i/(paints.length-1));
  }
  layer.end();
  const [batch]=live();
  assert.equal(live().length,1);
  assert.equal(batch.count,paints.length);
  for(const [i,look] of paints.entries()){
    assert.equal(batch.geometry.attributes.iBand.getW(i),look.pat);
    assert.equal(batch.geometry.attributes.iGlow.getW(i),Math.fround(i/(paints.length-1)));
    const color=new T.Color();
    batch.getColorAt(i,color);
    assert.deepEqual(color.toArray(),look.body.map(Math.fround));
  }
  layer.begin(2);layer.end();
  assert.equal(live().length,0);
});
