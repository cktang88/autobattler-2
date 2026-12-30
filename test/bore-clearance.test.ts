import {laneLayer} from '../src/shared/sim/lanes.ts';
import { Battle } from "../src/shared/sim/battle.ts";
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { obstruction, solidsFor, toolStop } from '../src/client/render3d/bore-clearance.ts';
import type { Turret } from '../src/client/proto3d/weapons3d.ts';
import type { Unit3D } from '../src/client/proto3d/units3d.ts';
import { laneOpen, stationLanes, clearBearing } from '../src/shared/sim/fireControl.ts';
import { CHASSIS, MODULE_BY_ID } from '../src/shared/parts.ts';
import { frameDrive, frameErrors, frameGuns } from '../src/shared/frames.ts';
import type { Design } from '../src/shared/types.ts';

test('sleeve, articulated hull, independent rotating gun and target behind the crown',()=>{
  const yaw=new T.Group(), pitch=new T.Group(), tip=new T.Group(), pod=new T.Group();
  yaw.add(pitch,pod); pitch.add(tip); tip.position.x=2;
  const box=(name:string,x:number,parent:T.Group)=>{
    const m=new T.Mesh(new T.BoxGeometry(.25,.3,.25));
    m.name=name; m.position.x=x; parent.add(m); return m;
  };
  const meshes=[box('sleeve',1,pitch),box('hull',1.6,yaw),box('slide',3,pod)];
  const gun={yaw,pitch,muzzles:[tip]} as unknown as Turret;
  const parts=solidsFor({turrets:[gun,{yaw:pod}]} as Unit3D,meshes);
  const check=(x:number)=>{
    yaw.updateMatrixWorld(true);
    return obstruction(parts,undefined,0,gun,0,new T.Vector3(x,0,0));
  };
  assert.equal(check(6),'hull');
  meshes[1].position.z=1;
  assert.equal(check(6),'slide');
  pod.rotation.y=.5;
  assert.equal(check(6),null);
  assert.equal(check(1),'behind muzzle');
  pod.rotation.y=0;
  assert.equal(check(2.5),null);
});

test('every production weapon station has a firing solution, including empty adjacent sockets',()=>{
  for(const ch of CHASSIS) {
    const d:Design={id:ch.id,name:ch.id,chassis:ch.id,mobility:frameDrive(ch.id),mounts:[]};
    let fitted=0;
    function visit(i:number) {
      if(i<ch.mounts.length){
        for (const id of [null,...frameGuns(ch.id,i)]) { d.mounts[i]=id; visit(i+1); }
        return;
      }
      if (!d.mounts.some(Boolean) || frameErrors(d).length) return;
      fitted++;
      const stations=stationLanes(d);
      d.mounts.forEach((id,i)=>{
        const label=ch.id+' '+d.mounts.join('/')+' @'+i;
        if (!id) return assert.equal(stations[i],undefined,label);
        const lanes=stations[i];
        assert.ok(lanes,label);
        const mod=MODULE_BY_ID.get(id)!;
        for(const high of [true,false]) {
          if(high ? !mod.targetsAir : !mod.targetsGround) continue;
          assert.ok(lanes[laneLayer(high?2.3:.42)].some(v=>v!==0),label);
        }
      });
    }
    visit(0);
    assert.ok(fitted>0,ch.id);
  }
});

test('no permission across a masked sector boundary or below the first usable range',()=>{
  const lo=new Uint16Array(16);
  lo[0]=0xff00;
  const lanes=[lo,lo] as const;
  assert.equal(laneOpen(lanes,0,0,5.999),false);
  assert.equal(laneOpen(lanes,0,0,6),true);
  assert.equal(laneOpen(lanes,0,-.11,6),false);
  assert.ok(clearBearing(lanes,0,-.11,6)===0);
  assert.equal(clearBearing(lanes,1,1,2),undefined);
});

test('AA stops mid-burst when the drone falls instead of shooting at its ground shadow',()=>{
  const b=new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  const fit=(chassis:string,mounts:Design['mounts'])=>({
    chassis,id:chassis,name:chassis,mobility:frameDrive(chassis),mounts,
  });
  b.spawnBlock(0,1,fit('heavyheli',['heavyflak','heavyflak',null]),1,[{x:48,y:46}]);
  const drone=fit('drone',['grenade']);
  const heading=b.units[0].angle+.25;
  b.spawnBlock(1,2,drone,1,[{x:48+3.3*Math.cos(heading),y:46+3.3*Math.sin(heading)}],2);
  b.spawnBlock(1,3,drone,1,[{x:8,y:9}],30);
  let shots=0;
  for(let i=0;i<30;i++){
    b.step();
    for(const e of b.events) if(e.t==='fire' && e.unit===0){
      assert.equal(e.target,1);
      shots++;
    }
  }
  assert.ok(shots>0);
  assert.equal(b.units[1].alive,false);
});

for (const [chassis, gun, target] of [
  ['strikejet', 'aamissile', 'dreadnought'],
  ['stratobomber', 'cruise', 'goliath'],
]) test(chassis + ' finds a forward launch lane against a stationary ' + target, () => {
  const fit = (id: string, part: string, slot: number): Design => ({
    chassis: id, id, name: id, mobility: frameDrive(id),
    mounts: CHASSIS.find(c => c.id === id)!.mounts.map((_, i) => i === slot ? part : null),
  });
  const jet = fit(chassis, gun, 0), contact = fit(target, 'sensor', 3);
  assert.deepEqual(frameErrors(jet), []);
  assert.deepEqual(frameErrors(contact), []);
  const b = new Battle({ seed: 5, sides: [{ designs: [], units: [] }, { designs: [], units: [] }] });
  b.spawnBlock(0, 1, jet, 1, [{ x: 48, y: 56 }]);
  b.spawnBlock(1, 2, contact, 3, [{ x: 48, y: 36 }], 20);
  const [shooter, victim] = b.units;
  let fired = false;
  while (!b.done && b.tick < 300 && victim.hp === victim.maxHp) {
    // Fire control runs before movement. Check the heading at release.
    const forward = (victim.x - shooter.x) * Math.cos(shooter.angle)
      + (victim.y - shooter.y) * Math.sin(shooter.angle);
    b.step();
    if (b.events.some(e => e.t === 'fire' && e.unit === shooter.id)) {
      assert.ok(forward >= 0, 'launched behind the wing');
      fired = true;
    }
  }
  assert.ok(fired, 'launcher remained masked throughout the approach');
  assert.ok(victim.hp < victim.maxHp);
});

test('Titan keeps the starboard flak battery clear of the traverse locks over the opposite bow', async () => {
  const { buildFoundryUnit, foundryScale } = await import('../src/client/proto3d/foundry/index.ts');
  const { layGun } = await import('../src/client/render3d/fireControl.ts');
  const d: Design = {id:'flak',name:'Flak',chassis:'titan',mobility:'titanlegs',
    mounts:['annihilator','siegeplasma','heavyflak',null,null]};
  for (const far of [true, false]) {
    const rig = buildFoundryUnit(d,0,far,()=>new T.Mesh());
    rig.root.scale.setScalar(foundryScale(rig.S));
    rig.root.updateMatrixWorld(true);
    const meshes:T.Mesh[] = [];
    rig.root.traverse(o=>{ if (o instanceof T.Mesh) meshes.push(o); });
    const parts = solidsFor(rig,meshes);
    const battery = rig.turrets[2];
    for (const r of [8,10,12]) for (let tube=0;tube<battery.muzzles.length;tube++) {
      const aim = new T.Vector3(r*Math.cos(Math.PI/8),2.3,-r*Math.sin(Math.PI/8));
      for (const t of rig.turrets) {
        layGun(t,t.yaw.parent!.matrixWorld,aim,t===battery?tube:0,false);
        t.yaw.updateMatrixWorld(true);
      }
      assert.equal(obstruction(parts,undefined,2,battery,tube,aim),null,
        'flak tube '+tube+' over the forward keeper at '+r+' cells, far='+far);
    }
  }
});

test('a short contact inside a scaled housing still hits its internal rib',()=>{
  // The box spans all three plates. A segment starting between the outer
  // walls ends at the rib well before it would exit that box.
  const vertices:number[]=[];
  for (const x of [-3,3,.25]) vertices.push(x,-1,-1, x,1,-1, x,0,1);
  const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  const parts={meshes:[new T.Mesh(geometry)],owner:[-1]};
  for(const sign of [-1,1]){
    const world=new T.Matrix4().makeRotationY(.37).scale(new T.Vector3(sign*1.9,.39,2.8)).setPosition(24,1,33);
    const pose={meshMatrix:(_:number,out:T.Matrix4)=>{out.copy(world);}};
    const at=(u:number)=>new T.Vector3(u,0,0).applyMatrix4(world);
    const contact=at(.4);
    assert.ok(toolStop(parts,pose,at(0),contact));
    assert.ok(contact.distanceTo(at(.25))<1e-8);
    assert.ok(!toolStop(parts,pose,at(0),at(.249)));
    assert.ok(!toolStop(parts,pose,at(0),at(0)));
  }
});

test('a nearer surface cuts off triangle reads in later groups beyond the contact',()=>{
  const vertices:number[]=[];
  for (const x of [.25,8]) for(let i=0;i<32;i++) vertices.push(x,-1,-1, x,1,-1, x,0,1);
  const positions=new T.Float32BufferAttribute(vertices,3);
  const geometry=new T.BufferGeometry().setAttribute('position',positions);
  const parts={meshes:[new T.Mesh(geometry)],owner:[-1]};
  const pose={meshMatrix:(_:number,m:T.Matrix4)=>{m.identity();}};
  const from=new T.Vector3(), to=new T.Vector3(10,0,0);
  assert.ok(toolStop(parts,pose,from,to)); // build the group bounds
  const read=positions.getX.bind(positions);
  let beyond=0;
  positions.getX=(i:number)=>{
    const x=read(i);
    if(x>1)beyond++;
    return x;
  };
  to.set(10,0,0);
  assert.ok(toolStop(parts,pose,from,to));
  assert.equal(to.x,.25);
  assert.equal(beyond,0);
});

test('the Warhulk can put its low Inferno on another broad crawler at close range',()=>{
  const fit=(chassis:string,gun:string):Design=>({
    chassis,id:chassis,name:chassis,mobility:frameDrive(chassis),
    mounts:CHASSIS.find(c=>c.id===chassis)!.mounts.map((_,i)=>i===0?gun:null),
  });
  const source=fit('goliath','inferno'), target=fit('goliath','avenger');
  assert.deepEqual(frameErrors(source),[]);
  assert.deepEqual(frameErrors(target),[]);
  const [gun]=stationLanes(source);
  // Same range and bearing. A low vehicle is visible under the armor
  // crosshead while a high contact is behind the sloping nose.
  assert.ok(laneOpen(gun,laneLayer(.7),0,6));
  assert.ok(!laneOpen(gun,laneLayer(2.3),0,6));
  const b=new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,source,1,[{x:48,y:55}]);
  b.spawnBlock(1,2,target,3,[{x:48,y:48}],30);
  const before=b.units[1].hp;
  let first=Infinity;
  for(let i=0;i<24 && b.units[1].hp===before;i++){
    b.step();
    if(b.events.some(e=>e.t==='fire' && e.unit===0 && e.target===1))first=Math.min(first,b.tick);
  }
  assert.ok(first<6,'holds fire or backs up despite the clear contact');
  assert.ok(b.units[1].hp<before,'the release must actually reach the target');
});
