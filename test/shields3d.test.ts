import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InstancedBufferGeometry, Mesh, Vector3 } from 'three';
import { ShieldPool, clipShield, onShield, shieldEntry, shieldHeight, shieldRadius, shieldCenter, shieldSection, shieldStrike } from '../src/client/render3d/shields.ts';

const tractor={L:3*.83,W:2.6*.83,height:1.34,midY:.67,flying:false};

test('shield flashes stay on the forward ray for both outside and point-blank discharges',()=>{
  const origin=new Vector3(48,2,40), armor=origin.clone();
  armor.y+=shieldCenter(tractor);
  const start=armor.clone();
  start.z+=7;
  const clip=clipShield(tractor,origin,start,armor.clone());
  assert.ok(Math.abs(clip.z-armor.z-shieldRadius(tractor))<1e-6);
  assert.equal(clip.y,armor.y);
  assert.ok(onShield(tractor,0,clip.y-origin.y,clip.z-origin.z));
  assert.ok(!onShield(tractor,0,armor.y-origin.y,armor.z-origin.z));
  start.z=armor.z+.6;
  assert.deepEqual(clipShield(tractor,origin,start,armor.clone()),armor);
  assert.deepEqual(clipShield(tractor,origin,armor,armor.clone()),armor);
});

test('a rifle round cannot light the entire Titan shield and larger warheads excite a wider sector',()=>{
  const titan={...tractor,L:8.64,W:9.6,height:12.08,S:5};
  const hits:number[]=[];
  const radius=(blast:number)=>{
    shieldStrike(hits,0,titan,3,shieldCenter(titan),-4,2,false,blast);
    const r=Math.hypot(hits[0],hits[1],hits[2]);
    assert.ok(Math.abs(hits[0]/r-.6)<1e-6 && Math.abs(hits[2]/r+.8)<1e-6);
    return r;
  };
  assert.ok(radius(.43)<radius(1.7));
  assert.ok(radius(.43)<.15 && radius(8)<.3);
});

test('a rising jet hits the near shield surface at its real height, even far below the torso',()=>{
  const titan={...tractor,L:8.64,W:9.6,height:12.08};
  const d=shieldEntry(titan,0,.15,12,0,.28,-.96);
  assert.ok(d>4 && d<6);
  assert.ok(Math.abs(12-.96*d-shieldSection(titan,.15+.28*d))<1e-6);
  const h=shieldCenter(tractor);
  assert.equal(shieldEntry(tractor,0,h,0,0,0,1),Infinity); // already inside
  assert.equal(shieldEntry(tractor,0,h,12,0,0,1),Infinity); // travelling away
  assert.equal(shieldEntry(tractor,4,h,12,0,0,-1),Infinity); // misses
  assert.ok(Math.abs(shieldEntry(tractor,0,h,12,0,0,-1)-(12-shieldRadius(tractor)))<1e-6);
});

test('the low field clears the outer toes of the four tracks and flares on the actual cross section',()=>{
  assert.ok(shieldSection(tractor,.04)>Math.hypot(1.27,1.196));
  for(const rig of [tractor,{...tractor,flying:true,midY:1.1}]){
    for(const h of [.19,.6,1.23]){
      const r=shieldSection(rig,h);
      const hits:number[]=[];
      shieldStrike(hits,0,rig,r*.8,h,-r*.6,4.26);
      const [x,y,z,time]=hits;
      assert.ok(Math.abs(x*shieldRadius(rig)-r*.8)<1e-6);
      assert.ok(Math.abs(y*shieldHeight(rig)+shieldCenter(rig)-h)<1e-6);
      assert.ok(Math.abs(z*shieldRadius(rig)+r*.6)<1e-6);
      assert.equal(time,4.26);
    }
  }
});

test('a narrow fuel jet leaves a local ripple on a large shield at the actual contact bearing',()=>{
  const titan={...tractor,L:8.64,W:9.6,height:12.08};
  const hits:number[]=[];
  for(const rig of [tractor,titan]){
    shieldStrike(hits,0,rig,3,shieldCenter(rig),-4,5,true);
    const [x,y,z,time]=hits, reach=Math.hypot(x,y,z);
    assert.ok(Math.abs(x/reach-.6)<1e-6 && Math.abs(z/reach+.8)<1e-6);
    assert.ok(reach*shieldRadius(rig)<=1.45+1e-6);
    assert.equal(time,5);
  }
});

test('near and far shields batch, carry impact directions with them and retire all hits and unused pages',()=>{
  const pool=new ShieldPool();
  const hits=Array(16).fill(-99);
  shieldStrike(hits,8,tractor,1,shieldCenter(tractor),0,8);
  const live=()=>pool.group.children.filter(m=>m.visible) as Mesh<InstancedBufferGeometry>[];
  function render(n:number,now:number,zoom:number){
    pool.begin();
    for(let i=0;i<n;i++)pool.add(i+now,0,1,tractor,zoom,.14,i,now,hits);
    pool.end();
    return live();
  }
  const crowd=render(129,8,5);
  assert.equal(crowd.length,2);
  assert.equal(crowd[0].geometry.instanceCount+crowd[1].geometry.instanceCount,129);
  const first=render(3,8.1,5);
  assert.equal(first.length,1);
  const ripple=first[0].geometry.attributes.strike2;
  assert.ok(Math.abs(ripple.getW(0)-.125)<1e-6);
  assert.equal(ripple.getX(0),1);
  const near=render(3,8.4,120);
  assert.ok(near[0].geometry.index!.count>first[0].geometry.index!.count);
  assert.equal(near[0].geometry.attributes.strike2.getX(0),1);
  assert.equal(render(1,9,5)[0].geometry.attributes.strike2.getW(0),1);
  assert.equal(render(0,10,5).length,0);
  pool.dispose();
  assert.equal(pool.group.children.length,0);
});
