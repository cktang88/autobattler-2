import {test, type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {foundryEnabled, setFoundryEnabled} from '../src/client/foundry-mode.ts';
import {CutScar, PlateLight} from '../src/client/proto3d/foundry/cutScar.ts';
import {UnitLayer, type Rig} from '../src/client/render3d/units-adapter.ts';
import {frameDrive} from '../src/shared/frames.ts';

function setup(ctx:TestContext, chassis:string, mounts:string[]) {
  const before=foundryEnabled(), globals=globalThis as {document?:unknown};
  const old=globals.document, canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>canvas})};
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{
    layer.dispose();
    setFoundryEnabled(before);
    if(old===undefined) delete globals.document;
  });
  const design={id:'test',name:chassis,chassis,mobility:frameDrive(chassis),mounts};
  const acquire=()=>{
    const r=layer.acquire(design,0);
    r.root.position.set(72,3,51);
    r.update(.05);
    return r;
  };
  const draw=(...rigs:Rig[])=>{
    for(const r of rigs)layer.submit(r,'normal');
    layer.flush();
    return layer.group.children as T.InstancedMesh[];
  };
  return {layer,acquire,draw};
}

function wound(r:Rig, mesh:number, i=0) {
  const world=new T.Matrix4();
  r.meshMatrix(mesh,world);
  const point=new T.Vector3().fromBufferAttribute(r.tpl.meshes[mesh].geometry.attributes.position,i).applyMatrix4(world);
  return {point,mesh,radius:.26+.07*i,heat:.25*i,strength:1-.15*i,burn:i%2===0,etched:i===1};
}

function codes(im:T.InstancedMesh,row=0) {
  const a=im.geometry.attributes.scarA as T.InterleavedBufferAttribute;
  assert.ok(a && a.data=== (im.geometry.attributes.scarB as T.InterleavedBufferAttribute).data);
  return Array.from(a.array.slice(8*row,8*row+8));
}

test('each posed part has four independent burns or craters, preserving the cutter and status streams',ctx=>{
  const {acquire,draw}=setup(ctx,'titan',['annihilator','siegeplasma','cannon']);
  const rig=acquire(), neighbor=acquire();
  const left=rig.tpl.meshes.findIndex(m=>m.name==='shin1');
  const right=rig.tpl.meshes.findIndex(m=>m.name==='shin-1');
  const sites=[0,1,2,3,4].map(i=>wound(rig,left,i));
  rig.scars=[...sites,wound(rig,right)];
  rig.plateLight=new PlateLight();
  rig.plateLight.set(sites[0].point,'shock',.74,.8);
  const mesh=draw(rig,neighbor), n=mesh.length;
  const words=codes(mesh[left]);
  for(let i=0;i<4;i++){
    const lo=words[i*2], hi=words[i*2+1], mark=sites[i];
    const world=new T.Matrix4();
    rig.meshMatrix(left,world);
    const local=new T.Vector3(lo&8191,(lo>>>13)&8191,hi&8191).divideScalar(128).addScalar(-32);
    const point=local.divide(new T.Vector3().setFromMatrixScale(world)).applyMatrix4(world);
    assert.ok(point.distanceTo(mark.point)<.007);
    assert.ok(Math.abs((lo>>>26)/63-mark.strength)<.009);
    assert.ok(Math.abs(((hi>>>13)&511)/128-mark.radius)<.004);
    assert.equal((hi>>>22)&255,Math.round(mark.heat*255));
    assert.equal(((hi>>>30)&1),+mark.etched);
    assert.equal(hi>>>31,+mark.burn);
  }
  assert.ok(codes(mesh[right])[0] && codes(mesh[right]).slice(2).every(v=>!v));
  assert.ok(codes(mesh[left],1).every(v=>!v));
  assert.ok(mesh[left].instanceColor!.getY(0)<0);
  const cut=rig.cut=new CutScar();
  cut.penetrate(.5,0,0,.6);
  cut.pose(1,72,51,0,rig.L,rig.W);
  rig.root.rotation.y=2.1;
  rig.root.position.set(120,5,92);
  rig.locomote(.2,true,.5,.05,.2);
  rig.update(.05);
  rig.scars=[0,1,2,3].map(i=>wound(rig,left,i));
  draw(neighbor,rig);
  assert.equal(mesh.length,n);
  assert.ok(mesh[left].instanceColor!.getX(1)<0);
  assert.deepEqual(codes(mesh[left],1),words,'moving and turning cannot drag a mark off its original plate');
  assert.ok(codes(mesh[left]).every(v=>!v),'a reordered row must not inherit the previous occupant');
  assert.ok(!mesh[right].geometry.attributes.scarA);
});

test('track and actuator streams survive scarred and clean draws, LOD changes, pool growth and recycling',ctx=>{
  const {layer,acquire,draw}=setup(ctx,'leviathan',['siege240','siege240']);
  const rig=acquire();
  const tread=rig.tpl.meshes.findIndex(m=>m.geometry.attributes.drive);
  const deck=rig.tpl.meshes.findIndex(m=>m.geometry.userData.actuators);
  const mesh=draw(rig);
  const gear=mesh[tread].geometry, actuator=mesh[deck].geometry;
  rig.scars=[wound(rig,tread),wound(rig,deck)];
  draw(rig);
  assert.equal(mesh[tread].geometry.attributes.springPose,gear.attributes.springPose);
  assert.equal(mesh[deck].geometry.attributes.driveState,actuator.attributes.driveState);
  for(const id of [tread,deck]){
    assert.ok(mesh[id].geometry.attributes.scarB);
    assert.ok(Object.keys(mesh[id].geometry.attributes).length+5<=16);
  }
  layer.setFar(true);
  draw(rig);
  assert.ok(!mesh[tread].geometry.attributes.scarA && !mesh[deck].geometry.attributes.scarA);
  layer.setFar(false);
  draw(rig);
  assert.equal(mesh[tread].geometry.attributes.odometer,gear.attributes.odometer);
  assert.ok(codes(mesh[tread])[0]);
  const neighbors=Array.from({length:16},acquire);
  draw(...neighbors,rig);
  assert.ok(codes(mesh[tread],16)[0]);
  assert.ok(codes(mesh[tread],0).every(v=>!v));
  layer.release(rig);
  const clean=acquire();
  assert.equal(clean,rig);
  assert.equal(clean.scars,undefined);
  draw(clean);
  assert.ok(mesh[tread].geometry.attributes.springPose && !mesh[tread].geometry.attributes.scarA);
  assert.ok(mesh[deck].geometry.attributes.driveState && !mesh[deck].geometry.attributes.scarA);
});

test('a tank puncture survives a zoom out, camera turn and return without marking an intact neighbour',ctx=>{
  const {layer,acquire,draw}=setup(ctx,'warden',['cannon75']);
  const rig=acquire(), clean=acquire();
  const hull=rig.tpl.meshes.findIndex(m=>m.name==='hull');
  assert.equal(rig.S,2);
  const meshes=draw(rig,clean);
  assert.ok(meshes.every(im=>!im.geometry.attributes.scarA));
  rig.scars=[wound(rig,hull)];
  draw(rig,clean);
  const words=codes(meshes[hull]);
  assert.ok(words[0] && codes(meshes[hull],1).every(v=>!v));
  layer.setFar(true);
  draw(rig,clean);
  assert.ok(!meshes[hull].geometry.attributes.scarA);
  layer.setFar(false);
  rig.root.rotation.y=1.6;
  rig.update(.05);
  rig.scars=[wound(rig,hull)];
  draw(clean,rig);
  assert.deepEqual(codes(meshes[hull],1),words);
  assert.ok(codes(meshes[hull]).every(v=>!v));
});

test('size-one scouts never pay for scar attributes',ctx=>{
  const {acquire,draw}=setup(ctx,'scout',['twinmg']);
  const rig=acquire();
  rig.scars=[wound(rig,0)];
  assert.ok(draw(rig).every(im=>!im.geometry.attributes.scarA));
});
