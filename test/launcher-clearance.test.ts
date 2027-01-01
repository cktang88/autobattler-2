import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { CHASSIS_BY_ID } from '../src/shared/parts.ts';
import { frameDrive, frameErrors } from '../src/shared/frames.ts';
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts';
import { layGun, rocketPitch } from '../src/client/render3d/fireControl.ts';
import { obstruction, solidsFor } from '../src/client/render3d/bore-clearance.ts';

function launcher(chassis:string, weapon:string, far:boolean) {
  const count=chassis==='siegeplat'||chassis==='drone'?1:2;
  const mounts=CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>i<count?weapon:null);
  const design={id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts};
  // The legacy Bastion cassette isn't offered in the current designer.
  if(chassis!=='bastion')assert.deepEqual(frameErrors(design),[]);
  const rig=buildFoundryUnit(design,0,far,()=>new T.Mesh());
  assert.equal(rig.turrets.length,count);
  rig.root.scale.setScalar(foundryScale(rig.S));
  rig.root.updateMatrixWorld(true);
  const meshes:T.Mesh[]=[];
  rig.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)});
  const parts=solidsFor(rig,meshes);
  const arc=weapon==='mlrs';
  const aim=(point:T.Vector3, tube:number)=>{
    for(const t of rig.turrets){
      if(arc)t.pitch.rotation.z=rocketPitch(Math.hypot(point.x,point.z));
      layGun(t,t.yaw.parent!.matrixWorld,point,tube,arc);
      t.yaw.updateMatrixWorld(true);
    }
    return rig.turrets.map((t,i)=>obstruction(parts,undefined,i,t,tube,point,arc));
  };
  return {guns:rig.turrets,aim};
}

test('belly racks discharge toward tall targets without pitching into the aircraft',()=>{
  for(const [id,weapon] of [
    ['heavyheli','rockets'],['heavyheli','swarm'],['gunship','rockets'],
    ['drone','rocketL'],['strikejet','rocketL'],['strikejet','guidedrocket'],['stratobomber','cruise'],
  ])for(const far of [false,true]){
    const {guns,aim}=launcher(id,weapon,far);
    for(let k=-3;k<=3;k++)for(const tube of guns[0].muzzles.keys()){
      const yaw=k*Math.PI/12;
      const mark=new T.Vector3(8*Math.cos(yaw),4.3,8*Math.sin(yaw));
      assert.deepEqual(aim(mark,tube),guns.map(()=>null),[id,weapon,far,yaw,tube].join('/'));
      for(const gun of guns){
        assert.ok(gun.pitch.rotation.z<=gun.ventralCeiling!(Math.cos(gun.yaw.rotation.y)));
        if(id==='stratobomber')assert.equal(gun.elevation,undefined,'ejection is not an aim stop');
      }
    }
  }
});

test('a guided launch must clear both the actual rail tangent and the final sightline',()=>{
  const {guns:[gun],aim}=launcher('strikejet','guidedrocket',true);
  const mark=new T.Vector3(8,4.3,0);
  assert.equal(aim(mark,0)[0],null);
  const tip=gun.muzzles[0], origin=tip.getWorldPosition(new T.Vector3());
  const block=new T.Mesh(new T.BoxGeometry(.12,.12,.12));
  block.name='wing';
  const hit=(direction:T.Vector3)=>{
    block.position.copy(origin).addScaledVector(direction,1.5);
    block.updateMatrixWorld(true);
    return obstruction({meshes:[block],owner:[-1]},undefined,0,gun,0,mark);
  };
  assert.equal(hit(new T.Vector3(1,0,0).transformDirection(tip.matrixWorld)),'wing');
  assert.equal(hit(mark.clone().sub(origin).normalize()),'wing');
  assert.equal(hit(new T.Vector3(0,1,0)),null);
  // A point just behind a rising rail can have a positive dot product
  // with its axis. A launch would have to double back past the wing.
  const behind=origin.clone().add(new T.Vector3(-.05,1,0));
  assert.equal(obstruction({meshes:[],owner:[]},undefined,0,gun,0,behind),'behind muzzle');
  gun.sweep=[-.25,.25];
  assert.ok(aim(new T.Vector3(1,4.3,8),0)[0],'guidance must not bypass a traverse stop');
});

test('both MLRS banks can fire a full forward ripple without crossing a trunnion',()=>{
  for(const id of ['centipede','siegeplat','bastion'])for(const far of [false,true]){
    const {guns,aim}=launcher(id,'mlrs',far);
    assert.equal(guns[0].muzzles.length,12);
    for(let tube=0;tube<12;tube++){
      const hits=aim(new T.Vector3(20,.7,0),tube);
      assert.deepEqual(hits,guns.map(()=>null),[id,far,tube].join('/'));
    }
    if(id==='centipede'){
      const rear=new T.Vector3(-4*Math.sqrt(3),.7,4);
      assert.equal(aim(rear,0)[0],'bearing1','front rack must remain masked by the rear car');
    }
  }
});
