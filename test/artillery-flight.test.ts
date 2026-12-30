import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MODULE_BY_ID} from '../src/shared/parts.ts';
import {STARTER_DESIGNS} from '../src/shared/starters.ts';
import {Battle} from '../src/shared/sim/battle.ts';
import {artilleryRise,artilleryPitch} from '../src/shared/sim/artillery.ts';

test('ground guns depress on approach and leave along the slope of their flight path',()=>{
  for(const id of ['howitzer','barrage','grenade','mortar','firebomb','clusterhow','doomsday']){
    const def=MODULE_BY_ID.get(id)!;
    const near=def.minRange!,far=def.range!;
    assert.ok(artilleryPitch(def,near)<Math.PI/10,id+' too steep at minimum range');
    assert.ok(artilleryPitch(def,far)>artilleryPitch(def,near),id);
    assert.ok(artilleryPitch(def,far)<Math.PI/3,id+' too steep at maximum range');
    assert.equal(artilleryPitch(def,0),0);
    let last=0;
    for(let r=1;r<=far;r++){
      const pitch=artilleryPitch(def,r);
      assert.ok(pitch>last,id);
      assert.ok(Math.abs(Math.tan(pitch)-4*artilleryRise(def,r)/r)<1e-12);
      assert.ok(artilleryPitch(def,r,def.projectileSpeed!*1.2)<pitch);
      last=pitch;
    }
  }
});

test('the live howitzer round follows the same gravity and time of flight used for its lead',()=>{
  const gun=STARTER_DESIGNS.find(d=>d.id==='starter-thunderhead')!;
  const target={id:'t',name:'t',chassis:'goliath',mobility:'megatracks',mounts:[null,null,'plateH',null]};
  for(const d of [15,31]){
    const b=new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(0,1,gun,1,[{x:45,y:50+d/2}]);
    b.spawnBlock(1,2,target,1,[{x:45,y:50-d/2}],90);
    let count=0;
    for(let i=0;i<200&&!b.done;i++){
      b.step();
      const p=b.projectiles.find(p=>p.src===0);
      if(!p)continue;
      const r=Math.hypot(p.tx!-p.sx!,p.ty!-p.sy!);
      const speed=b.units[0].mounts[0].arcSpeed!;
      assert.ok(Math.abs(p.arcH!-(9.81/5)*(r/speed)**2/8)<1e-8);
      assert.ok(Math.abs(p.z-4*p.arcH!*p.progress*(1-p.progress))<1e-8);
      count++;
    }
    assert.ok(count>25);
  }
});
