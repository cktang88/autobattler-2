import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { serviceFits } from '../scripts/3d/service-fits.ts';
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts';
import { CHASSIS_BY_ID, MODULE_BY_ID } from '../src/shared/parts.ts';
import { bodyScale, fireOffsets } from '../src/shared/mountgeo.ts';
import { frameDrive } from '../src/shared/frames.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { pinKey } from '../src/shared/sim/lanes.ts';
import { pins } from '../src/shared/sim/pins.generated.ts';
import { stationOffsets } from '../src/shared/sim/stations.ts';
import type { Design } from '../src/shared/types.ts';

function fit(chassis:string,...mounts:Design['mounts']):Design {
  return {id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts};
}

test('every serviceable ranged station has finite field coordinates in its original slot',()=>{
  const expected = new Set<string>();
  for (const d of serviceFits) {
    const key = pinKey(d.chassis,d.mobility,d.mounts);
    const points = stationOffsets(d,CHASSIS_BY_ID.get(d.chassis)!.size);
    d.mounts.forEach((id,i)=>{
      if (!id || MODULE_BY_ID.get(id)?.projectile==='melee') {
        assert.deepEqual(points[i],{x:0,y:0},key);
        return;
      }
      if (d.chassis==='longarm') return;
      expected.add(key);
      const row=pins[key];
      assert.ok(row && Number.isFinite(row[2*i]+row[2*i+1]),key);
      assert.deepEqual(points[i],{x:row[2*i],y:row[2*i+1]},key);
    });
  }
  assert.ok(expected.size>600);
  assert.deepEqual(new Set(Object.keys(pins)),expected);
});

test('battle and range overlay follow working trunnions, paired bearings and bomb cradles in both LODs',()=>{
  for (const d of [
    fit('broodmother','siege240','cannon'), fit('warlord',null,null,'cannon'),
    fit('citadel','doomsday','massdriver',null,'cannon'), fit('raider','ac20','ac20'),
    fit('strategic','cannon',null,'bombs'), fit('drone','twinmg'), fit('aegis','twin30','repair'),
  ]) {
    const b=new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(0,1,d,1,[{x:48,y:46}]);
    const guns = b['ints'][0].wpns;
    const points = stationOffsets(d,CHASSIS_BY_ID.get(d.chassis)!.size);
    for (const far of [true,false]) {
      const rig = buildFoundryUnit(d,0,far,()=>new T.Mesh());
      rig.root.scale.setScalar(foundryScale(rig.S));
      rig.root.updateMatrixWorld(true);
      let i=0;
      d.mounts.forEach((id,j)=>{
        if (!id || MODULE_BY_ID.get(id)?.kind!=='weapon') return;
        const t = rig.turrets[i++];
        const p = t.fixed
          ? t.muzzles.reduce((v,m)=>v.add(m.getWorldPosition(new T.Vector3())),new T.Vector3()).divideScalar(t.muzzles.length)
          : t.pitch.getWorldPosition(new T.Vector3());
        const {x,y}=points[j], msg=[d.chassis,id,j,far].join('/');
        assert.ok(Math.hypot(p.x-x,p.z-y)<1e-6,msg);
        assert.equal(guns[j]!.ox,x,msg);
        assert.equal(guns[j]!.oy,y,msg);
      });
    }
  }
});

test('equipment leaves gun bearings in place and Thunderhead retains its authored seats',()=>{
  const arm = fit('aegis','twin30','repair');
  assert.deepEqual(stationOffsets(arm,2)[0],stationOffsets({...arm,mounts:['twin30',null]},2)[0]);
  const gun = fit('longarm','howitzer');
  const size = CHASSIS_BY_ID.get(gun.chassis)!.size;
  assert.deepEqual(stationOffsets(gun,size),fireOffsets(gun).slice(0,1).map(p=>({x:p.x*bodyScale(size),y:p.y*bodyScale(size)})));
});
