import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import { stationStops } from '../src/shared/sim/stations.ts';
import { aboveStop, withinSaddle, wristBearing } from '../src/shared/sim/fireControl.ts';
import { CHASSIS_BY_ID } from '../src/shared/parts.ts';
import { frameDrive, frameErrors } from '../src/shared/frames.ts';
import type { Design } from '../src/shared/types.ts';

function fit(chassis:string,...weapons:Design['mounts']):Design {
  const mounts=CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>weapons[i]??null);
  const d={id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts};
  assert.deepEqual(frameErrors(d),[]);
  return d;
}

function duel(design:Design) {
  const b=new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,design,1,[{x:48,y:52}],20);
  return b;
}

function fire(b:Battle) {
  b.step();
  return b.events.flatMap(e=>e.t==='fire' && e.unit===0 ? [[e.mount,e.target]] : []);
}

// Prime a split salvo so both barrels would otherwise discharge immediately.
// A forward-facing unit at -pi/2 has pin offsets (oy,-ox) in world space.
function split(design:Design,offset:number,distance=6) {
  const b=duel(design);
  b.spawnBlock(1,2,fit('warden','cannon'),3,[{x:48-offset,y:52-distance},{x:48+offset,y:52-distance}],20);
  const u=b.units[0];
  let id=1;
  u.mounts.forEach((m,i)=>{
    const w=b['ints'][0].wpns[i];
    if(!w)return;
    const t=b.units[id];
    w.retarget=.3;
    m.cooldown=0;
    m.target=id++;
    // Prime the actual pose. A Warlord turns between the shoulders,
    // and the second arm toes in relative to that waist.
    if(w.drive?.waist===i)m.angle=Math.atan2(t.y-u.y,t.x-u.x);
    else if(w.drive?.joint) {
      const base=u.mounts[w.drive.waist].angle;
      m.angle=base+wristBearing(w.drive.joint,w,base,t.x-u.x,t.y-u.y);
    } else m.angle=Math.atan2(t.y-u.y+w.ox,t.x-u.x-w.oy);
  });
  return b;
}

for (const d of [
  fit('raider','laser','laser'),fit('striker','minigun','minigun'),
  fit('bastion','autocannon','autocannon'),fit('warlord',null,'cannon','cannon'),
]) test(d.chassis+' can split close bearings and slews to share a wide contact before firing',()=>{
  const [a,b]=stationStops(d).pairs![0];
  assert.deepEqual(fire(split(d,1)),[[a,1],[b,2]]);
  const wide=split(d,3);
  assert.deepEqual(fire(wide),[[a,1]]);
  assert.equal(wide.units[0].mounts[b].target,1);
  assert.ok(wide.units[0].mounts[b].cooldown<=0);
  assert.equal(wide.units[2].hp,wide.units[2].maxHp);
  let released=false;
  for(let i=0;i<12 && !released;i++) released=fire(wide).some(([m,t])=>m===b && t===1);
  assert.ok(released,'the sister never resumed firing');
});

test('reversed Leviathan host and an independent Goliath keep their own station order',()=>{
  const b=duel(fit('leviathan','siege240','clusterhow'));
  const I=b['ints'][0], pair=I.stops!.pairs![0];
  assert.deepEqual(pair.slice(0,2),[1,0]);
  const main=I.wpns[1]!, sister=I.wpns[0]!;
  assert.ok(withinSaddle(pair,I.u,main,sister,48,42,49,42));
  assert.ok(!withinSaddle(pair,I.u,main,sister,48,42,45,42));
  const hull=fit('goliath','avenger','cannon');
  // The port gun can shoot down into the near lane while the high
  // central rotary is masked by the track guard. At range both fire,
  // including when their targets are on opposite sides of the nose.
  assert.deepEqual(fire(split(hull,-3)),[[1,2]]);
  assert.deepEqual(fire(split(hull,-4,12)),[[0,1],[1,2]]);
});

function overflight() {
  const b=duel(fit('drone','twinmg'));
  b.spawnBlock(1,2,fit('superfortress','ac40','heavybomb'),2,[{x:48,y:47}],20);
  b.units[0].mounts[0].cooldown=0;
  return b;
}

test('a belly gun holds under a bomber and opens when the actual contact clears its wing',()=>{
  const b=overflight();
  const gun=b.units[0].mounts[0];
  assert.deepEqual(fire(b),[]);
  assert.equal(gun.target,1);
  assert.ok(gun.cooldown<=0);
  assert.ok(b.projectiles.every(p=>p.src!==0));
  // Pose a second point on the flight path without the prior tick's lead.
  b.units[1].x=48; b.units[1].y=43;
  b['ints'][1].lvx=b['ints'][1].lvy=0;
  assert.deepEqual(fire(b),[[0,1]]);
});

test('a high, closer contact does not monopolize a gun that can fire elsewhere',()=>{
  const b=overflight();
  b.spawnBlock(1,3,fit('warden','cannon'),3,[{x:48,y:45}],20);
  assert.deepEqual(fire(b),[[0,2]]);
});

test('elevation accounts for optical contact depth and has a reopening margin',()=>{
  const b=overflight();
  const up=stationStops(fit('drone','laser')).up![0];
  const h=b['ints'][1].stops!.height!;
  assert.equal(aboveStop(up,h,8.5,0,0,false,false),false);
  assert.equal(aboveStop(up,h,8.5,0,0,false,false,b.units[1]),true);
  // A small change in range must not restart a held burst on the very limit.
  const edge=(h-up[0]+.1)/(.51-.026)+.15;
  assert.equal(aboveStop(up,h,edge,0,0,false,false),false);
  assert.equal(aboveStop(up,h,edge,0,0,true,false),true);
});
