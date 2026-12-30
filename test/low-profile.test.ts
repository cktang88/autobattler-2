import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { frameDrive, frameGuns } from '../src/shared/frames.ts';
import { fireOffsets } from '../src/shared/mountgeo.ts';
import { CHASSIS_BY_ID } from '../src/shared/parts.ts';
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts';
import { recoilKick, recoilRelax } from '../src/client/proto3d/weapons3d.ts';
import { obstacle, solidsFor } from '../src/client/render3d/bore-clearance.ts';
import { layGun } from '../src/client/render3d/fireControl.ts';

const profiles = ['crab','juggernaut','colossus','goliath','siegeplat'];
function design(id:string, ...guns:(string|null)[]) {
  const ch = CHASSIS_BY_ID.get(id)!;
  return { id, name:id, chassis:id, mobility:frameDrive(id), mounts:ch.mounts.map((_,i)=>guns[i]??null) };
}

test('neutral firing anchors follow actual tracked trunnions, even with an empty main socket',()=>{
  for(const id of profiles){
    for(const a of [null,...frameGuns(id,0)]) for(const b of [null,...frameGuns(id,1)]){
      if(!a&&!b)continue;
      const d=design(id,a,b);
      const rig=buildFoundryUnit(d,0,true,()=>new T.Mesh());
      rig.root.updateMatrixWorld(true);
      const origins=fireOffsets(d);
      let weapon=0;
      d.mounts.forEach((gun,slot)=>{
        if(!gun)return;
        const pivot=rig.turrets[weapon++].pitch.getWorldPosition(new T.Vector3());
        const origin=origins[slot];
        assert.ok(Math.hypot(pivot.x-origin.x,pivot.z-origin.y)<1e-5,id+' '+[a,b]+' '+gun);
      });
    }
  }
});

test('tracked defaults stay grounded and within their placement widths at both detail levels',()=>{
  for(const id of profiles)for(const far of [true,false]){
    const d=design(id,frameGuns(id,0)[0]);
    const rig=buildFoundryUnit(d,0,far,()=>new T.Mesh());
    rig.root.scale.setScalar(foundryScale(rig.S));
    const box=new T.Box3().setFromObject(rig.root,true);
    assert.ok(Math.abs(box.min.y)<.01,id+' ground '+box.min.y);
    assert.ok(Math.max(-box.min.z,box.max.z)<=CHASSIS_BY_ID.get(id)!.footprint![0]/2,id+' lane width');
    if(id==='crab'||id==='juggernaut'||id==='colossus')
      assert.ok(box.max.y<1.4,id+' roof '+box.max.y);
  }
});

test('crawler tools clear the nose at rest, thrust on contact and return into their guides',()=>{
  for(const tool of ['drill','claw']){
    const rig=buildFoundryUnit(design('crab',tool),0,false,()=>new T.Mesh());
    const t=rig.turrets[0];
    const parent=t.yaw.parent!;
    parent.remove(t.yaw);
    const nose=new T.Box3().setFromObject(rig.root,true).max.x;
    parent.add(t.yaw);
    const reach=()=>t.muzzles[0].getWorldPosition(new T.Vector3()).x;
    const rest=reach();
    assert.ok(rest>nose+.1,tool+' at rest');
    const height=()=>t.muzzles[0].getWorldPosition(new T.Vector3()).y;
    const ready=height();
    recoilKick(t);
    recoilRelax(t,.04);
    assert.ok(reach()>rest+.12,tool+' at impact');
    assert.ok(height()<ready-.08,tool+' did not reach down toward the deck');
    recoilRelax(t,1);
    assert.ok(Math.abs(reach()-rest)<1e-6,tool+' at recovery');
  }
});

test('a breacher pivots toward a rear contact before applying tool damage',async()=>{
  const { Battle }=await import('../src/shared/sim/battle.ts');
  for(const tool of ['claw','drill']){
    const b=new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(0,1,design('crab',tool),1,[{x:48,y:46}]);
    const u=b.units[0], rear=u.angle+Math.PI;
    b.spawnBlock(1,2,design('warden','cannon'),1,[{x:48+1.93*Math.cos(rear),y:46+1.93*Math.sin(rear)}],30);
    const t=b.units[1];
    let struck=false;
    for(let tick=0; tick<220 && !b.done; tick++){
      b.step();
      if(!b.events.some(e=>e.t==='fire' && e.unit===0))continue;
      const angle=Math.atan2(t.y-u.y,t.x-u.x)-u.angle;
      assert.ok(Math.cos(angle)>.9,tool+' struck over the rear deck');
      struck=true;
      break;
    }
    assert.ok(struck,tool+' never reached its target');
  }
});

test('shared projectors use each hull’s own bearing and the breaching wrist stays centered',()=>{
  for(const far of [true,false]){
    for(const gun of ['napalm','incendiary']){
      const crawler=buildFoundryUnit(design('crab',gun),0,far,()=>new T.Mesh());
      const tank=buildFoundryUnit(design('juggernaut',gun),0,far,()=>new T.Mesh());
      const a=crawler.turrets[0].yaw, b=tank.turrets[0].yaw;
      assert.ok(a.position.z<-.1*crawler.W && a.position.x>0);
      assert.ok(Math.abs(b.position.z)<1e-6 && b.position.x<0);
      const width=(yaw:T.Group)=>new T.Box3().setFromObject(yaw,true).getSize(new T.Vector3()).z;
      assert.ok(width(b)/tank.W>width(a)/crawler.W,'assault shield must span the wider bed');
    }
    for(const tool of ['drill','claw']){
      const unit=buildFoundryUnit(design('crab',tool),0,far,()=>new T.Mesh());
      assert.equal(unit.turrets[0].yaw.position.z,0);
    }
  }
});

test('fixed assault seats keep the whole receiver clear when aiming at scouts and giants',()=>{
  const v=new T.Vector3(),pivot=new T.Vector3(),above=new T.Vector3(),bottom=new T.Vector3();
  for(const id of ['crab','juggernaut'])for(const gun of frameGuns(id,0)){
    if(['claw','hammer','drill'].includes(gun))continue;
    const rig=buildFoundryUnit(design(id,gun),0,false,()=>new T.Mesh());
    const t=rig.turrets[0], hull=rig.root.getObjectByName('hull') as T.Mesh;
    rig.root.scale.setScalar(foundryScale(rig.S));
    rig.root.updateMatrixWorld(true);
    const deck=solidsFor(rig,[hull]), rest=t.yaw.position.clone();
    const cases=[[-120,2],[-90,2.1],[-60,2.5],[-45,2.1],[0,1.8],[0,2.5],[0,3.24],[0,18],
      [45,2.1],[60,2.1],[90,2.1],[140,5.2],[140,7],[150,1.8],[150,2.5],[164,2.8],[180,2],[180,2.5]];
    for(const [angle,range] of cases)for(const height of [.22,.42,1.12]){
      const a=angle*Math.PI/180;
      const info=[id,gun,angle,range,height].join('/');
      layGun(t,t.yaw.parent!.matrixWorld,new T.Vector3(Math.cos(a)*range,height,Math.sin(a)*range),0);
      t.yaw.updateMatrixWorld(true);
      t.pitch.getWorldPosition(pivot);
      assert.ok(t.yaw.position.equals(rest),info+' bearing moved');
      if(angle>=140)assert.ok(t.atStop,info+' rear target should require hull steering');
      if(range===18)assert.ok(!t.atStop,info+' reachable frontal target blocked');
      // Even a withheld shot drives the gun to a physical stop. Sample
      // the underside through the full traverse, including the breech.
      const underside=new Map<number,T.Vector3>();
      t.pitch.traverse(mesh=>{
        if(!(mesh instanceof T.Mesh))return;
        const points=mesh.geometry.attributes.position;
        for(let i=0;i<points.count;i++){
          v.fromBufferAttribute(points,i).applyMatrix4(mesh.matrixWorld);
          if(v.distanceTo(pivot)<.18)continue;
          const key=Math.round(v.x*12)*256+Math.round(v.z*12);
          if(v.y<(underside.get(key)?.y??Infinity))underside.set(key,v.clone());
        }
      });
      assert.ok(underside.size>0);
      for(const point of underside.values()){
        above.copy(point).setY(3);
        bottom.copy(point).y-=.015;
        assert.ok(!obstacle(deck,undefined,0,above,bottom),info+' touches the deck');
      }
    }
  }
});

test('the Bunker Crawler holds drill pressure across damage ticks, then releases both sleeves',async()=>{
  const {setToolTravel}=await import('../src/client/render3d/toolReach.ts');
  for(const far of [true,false]){
    const u=buildFoundryUnit(design('crab','drill'),0,far,()=>new T.Mesh());
    const t=u.turrets[0], s=foundryScale(u.S);
    const tip=()=>t.muzzles[0].getWorldPosition(new T.Vector3()).multiplyScalar(s);
    const start=tip();
    for(let j=0;j<5;j++){
      recoilKick(t);
      setToolTravel(t,s,1.672,.451,t.yaw.position.y+u.body.position.y);
      for(let k=0;k<9;k++){
        recoilRelax(t,1/60);
        if(j===0&&k<2)continue;
        assert.ok(tip().distanceTo(new T.Vector3(1.672,.451,0))<.002,'bore moved away from plate');
        assert.ok(Math.abs(t.second!.position.x*2-t.recoil.position.x)<1e-5);
      }
    }
    recoilRelax(t,1);
    assert.ok(start.distanceTo(tip())<1e-6);
    assert.ok(Math.abs(t.second!.position.x)<1e-6);
  }
});

test('the grapple closes onto its anvil before the wrist withdraws, and its teeth cannot dig below grade',()=>{
  const rig=buildFoundryUnit(design('crab','claw'),0,false,()=>new T.Mesh());
  const t=rig.turrets[0],jaw=t.action!,initial=jaw.quaternion.clone();
  assert.ok(t.fixed);
  recoilKick(t);
  recoilRelax(t,.057);
  assert.ok(jaw.rotation.z<-.55);
  const eye=t.muzzles[0].getWorldPosition(new T.Vector3());
  assert.ok(eye.z>.13 && eye.y>.15);
  recoilRelax(t,.05);
  assert.ok(t.muzzles[0].getWorldPosition(new T.Vector3()).distanceTo(eye)<1e-5);
  for(let i=0;i<21;i++){
    recoilRelax(t,.016);
    assert.ok(new T.Box3().setFromObject(t.yaw,true).min.y>.025);
  }
  assert.ok(jaw.quaternion.angleTo(initial)<1e-6);
});
