import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { advanceBank, flightBank } from '../src/shared/sim/flightBank.ts';
import { aboveStop } from '../src/shared/sim/fireControl.ts';
import { stationOffsets, stationStops } from '../src/shared/sim/stations.ts';
import { DT } from '../src/shared/sim/types.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { frameDrive } from '../src/shared/frames.ts';
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts';
import { layGun } from '../src/client/render3d/fireControl.ts';
import { obstruction, solidsFor } from '../src/client/render3d/bore-clearance.ts';
import { flyHeight } from '../src/client/render/tilt.ts';

const jet=(chassis:string,gun:string)=>({
  id:chassis,name:chassis,chassis,mobility:'jet',
  mounts:chassis==='strikejet'?[gun,gun,null]:[gun,gun],
});

test('during a dogfight the low wing masks its gun until the aircraft rolls out',()=>{
  const fit=jet('strikejet','ac20');
  const stops=stationStops(fit),up=stops.up![0];
  const bank=flightBank(0,stops.height!);
  const pin=stationOffsets(fit,2)[0];
  const masked=(z:number)=>aboveStop(up,2.59,8.67,z-pin.y,0,false,true,undefined,bank,pin.y);
  assert.equal(masked(-2.94),false);
  for(let i=0;i<20;i++){
    const a=(19-i)*.11;
    advanceBank(bank,a,10*DT*Math.cos(a),10*DT*Math.sin(a));
  }
  assert.ok(bank.angle<-.56);
  assert.equal(masked(-2.94),true);
  assert.equal(masked(2.94),false);
  // Stopping the turn does not instantaneously level a banked aircraft.
  advanceBank(bank,0,10*DT,0);
  assert.equal(masked(-2.94),true);
  for(let i=0;i<18;i++)advanceBank(bank,0,10*DT,0);
  assert.equal(masked(-2.94),false);
});

test('opposite pylon and an overshoot inside the deployed barrel close the shot',()=>{
  const fit=jet('strikejet','ac20');
  const stops=stationStops(fit),up=stops.up![0];
  const bank=flightBank(0,stops.height!),side=stationOffsets(fit,2)[0].y;
  const held=(x:number,y:number)=>aboveStop(up,2.65,x,y,0,false,true,undefined,bank,side);
  assert.equal(held(.34,.33),true);
  assert.equal(held(.73,.33),false);
  assert.equal(held(0,4),true);
  assert.equal(held(4,0),false);
  assert.equal(held(0,-4),false);
  // A crossing pass can clear the opposite pivot and still intersect
  // the sleeve of the barrel stretching ahead of that pivot.
  assert.equal(held(.55,1.72),true);
  assert.equal(held(1.2,1.72),false);
});

test('Gunship wing guns dip under the chin without losing the forward climb',()=>{
  const point=new T.Vector3();
  for(const far of [false,true]){
    const fit={id:'gunship',name:'gunship',chassis:'gunship',mobility:'rotor',mounts:['ac40','ac40']};
    const rig=buildFoundryUnit(fit,0,far,()=>new T.Mesh());
    rig.root.scale.setScalar(foundryScale(rig.S));
    rig.root.updateMatrixWorld(true);
    const meshes:T.Mesh[]=[];
    rig.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)});
    const parts=solidsFor(rig,meshes);
    for(const [i,gun] of rig.turrets.entries()){
      const pin=gun.pitch.getWorldPosition(new T.Vector3());
      for(let deg=0;deg<=40;deg++){
        const a=(i?-1:1)*deg*Math.PI/180;
        const cam=gun.elevation!(Math.cos(a));
        if(deg===0)assert.ok(cam>.4);
        if(deg===20)assert.ok(cam<.15);
        point.set(7*Math.cos(a),7*Math.tan(cam-.001),7*Math.sin(a)).add(pin);
        layGun(gun,gun.yaw.parent!.matrixWorld,point,0);
        gun.yaw.updateMatrixWorld(true);
        assert.equal(obstruction(parts,undefined,i,gun,0,point),null,[far,i,deg].join('/'));
      }
    }
  }
});

test('a low pass aims below the torso until the wings clear it, an overflight can hit center mass',()=>{
  const tall={id:'titan',name:'titan',chassis:'titan',mobility:frameDrive('titan'),
    mounts:['annihilator','siegeplasma','cannon']};
  for(const low of [true,false])for(const distance of [5,6,8,10,14]){
    const battle=new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    battle.spawnBlock(0,1,jet('strikejet','rocketL'),1,[{x:48,y:52}],20);
    battle.spawnBlock(1,2,tall,2,[{x:48,y:52-distance}],20);
    const jetRig=battle['ints'][0],target=battle.units[1];
    // Compare the same firing solution at cruise and at the actual
    // clearance height. A low jet must still respect its own wings.
    assert.ok(jetRig.u.flightLift!>5);
    if(low)jetRig.u.flightLift=0;
    battle['ints'][1].stops={...stationStops(tall),height:4.1};
    jetRig.u.mounts.forEach((m,i)=>{
      const gun=jetRig.wpns[i];
      if(!gun)return;
      gun.retarget=.3;
      m.cooldown=0;
      m.target=target.id;
      m.angle=Math.atan2(target.y-jetRig.u.y+gun.ox,target.x-jetRig.u.x-gun.oy);
    });
    battle.step();
    const events=battle.events.flatMap(e=>e.t==='fire'&&e.unit===0?[e.aimHeight]:[]);
    const launches=battle.projectiles.filter(p=>p.src===0);
    assert.equal(events.length,2);
    assert.deepEqual(launches.map(p=>p.aimHeight),events);
    if(low && distance<14)assert.deepEqual(events,[4.1*.55,4.1*.55]);
    else assert.deepEqual(events,[undefined,undefined]);
  }
});

test('a dorsal flak turret holds on a low drone and reopens when the range gives it clearance',()=>{
  const fit={id:'heavyheli',name:'heavyheli',chassis:'heavyheli',mobility:'rotor',
    mounts:['heavyflak','heavyflak',null]};
  const stop=stationStops(fit).up![1],side=stationOffsets(fit,3)[1].y;
  const held=(x:number,y:number)=>aboveStop(stop,1.52,x,y,0,false,false,undefined,undefined,side);
  assert.equal(held(1.36,-1.35),true);
  assert.equal(held(3.13,-1.35),false);
  assert.equal(held(6,-1.35),false);
});

test('a wing pylon cannot fire across the opposite nacelle at its own altitude',()=>{
  const fit={id:'heavyheli',name:'heavyheli',chassis:'heavyheli',mobility:'rotor',
    mounts:['autocannon','autocannon',null]};
  const stop=stationStops(fit).up![0],side=stationOffsets(fit,3)[0].y;
  assert.equal(aboveStop(stop,1.49,-1.2,-7.62,0,false,false,undefined,undefined,side),true);
  assert.equal(aboveStop(stop,1.49,-1.2,7.62,0,false,false,undefined,undefined,side),false);
  assert.equal(aboveStop(stop,.45,0,-2,0,false,false,undefined,undefined,side),false);
});

test('a dorsal heat seeker leaves on a clear rising rail before homing on a lower contact',()=>{
  const point=new T.Vector3();
  for(const chassis of ['interceptor','strikejet'])for(const far of [true,false]){
    const rig=buildFoundryUnit(jet(chassis,'aamissile'),0,far,()=>new T.Mesh());
    rig.root.scale.setScalar(foundryScale(rig.S));
    rig.root.position.y=flyHeight(rig.S,true)+.4;
    const meshes:T.Mesh[]=[];
    rig.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)});
    const parts=solidsFor(rig,meshes);
    for(const roll of [-.46,.13,.53])for(const bearing of [-.91,-.36,0,.63,.91]){
      rig.body.rotation.x=roll;
      rig.root.updateMatrixWorld(true);
      point.set(9*Math.cos(bearing),1.54,9*Math.sin(bearing));
      for(let tube=0;tube<rig.turrets[0].muzzles.length;tube++){
        for(const gun of rig.turrets){
          layGun(gun,gun.yaw.parent!.matrixWorld,point,tube);
          gun.yaw.updateMatrixWorld(true);
        }
        for(const [i,gun] of rig.turrets.entries()){
          const label=[chassis,far,roll,bearing,i,tube].join('/');
          assert.ok(gun.pitch.rotation.z>=.2,label);
          assert.equal(obstruction(parts,undefined,i,gun,tube,point),null,label);
        }
      }
    }
  }
});
