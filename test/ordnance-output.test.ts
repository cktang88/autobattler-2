import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameErrors } from '../src/shared/frames.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { laneOpen, stationLanes } from '../src/shared/sim/fireControl.ts';
import { laneHeights, laneLayer } from '../src/shared/sim/lanes.ts';
import { MODULE_BY_ID, moduleTier } from '../src/shared/parts.ts';
import { ordnanceScale } from '../src/client/render3d/ordnance.ts';
import { arsenal, installation, rangeTarget } from '../scripts/3d/arsenal.ts';

test('every active installation carries per-round energy from the trigger to the muzzle or tool',()=>{
  const failed:string[]=[];
  for(const def of arsenal){
    const gun=installation(def.id);
    const target=rangeTarget(!def.targetsGround && !!def.targetsAir);
    assert.deepEqual(frameErrors(target),[]);
    const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(0,1,gun,2,[{x:48,y:52}]);
    b.spawnBlock(1,2,target,3,[{x:48,y:47-(def.range??0)}]);
    let fired=false;
    while(!b.done && !fired && b.tick<400){
      b.step();
      const shot=b.events.find(e=>e.t==='fire' && e.unit===0 && e.moduleId===def.id);
      if(shot?.t!=='fire')continue;
      fired=true;
      assert.ok(shot.energy && shot.energy>0 && Number.isFinite(shot.energy),def.id);
      const rounds=b.projectiles.filter(p=>p.src===0 && p.moduleId===def.id && !p.bomblet);
      for(const p of rounds)assert.equal(p.dmg,shot.energy,def.id);
      for(const e of b.events) {
        if(!('moduleId' in e) || e.moduleId!==def.id)continue;
        if(e.t==='beam' && !def.pctHp)assert.equal(e.energy,shot.energy,def.id);
        if(e.t==='chain')assert.equal(e.points[1].energy,shot.energy,def.id);
      }
    }
    if(!fired)failed.push(gun.chassis+'/'+def.id);
  }
  assert.deepEqual(failed,[]);
});

test('single round, scattered shot and ripple fire have distinct launch and impact scales',()=>{
  const m=MODULE_BY_ID.get('shotgun')!;
  const {pellets, ...one}=m;
  const scatter=ordnanceScale(m), single=ordnanceScale(one);
  assert.ok(pellets!>1);
  assert.ok(scatter.flash>single.flash && scatter.impulse>single.impulse);
  assert.equal(scatter.trace,single.trace);
  assert.equal(scatter.blast,single.blast);
  assert.deepEqual(ordnanceScale({...one,burst:16}),single);
  for(const weapon of arsenal){
    const a=ordnanceScale(weapon,weapon.damage!*.65), b=ordnanceScale(weapon,weapon.damage!*1.35);
    const c=ordnanceScale(weapon,weapon.damage!*3);
    assert.equal(a.size,b.size);
    assert.equal(b.size,c.size);
    for(const key of ['flash','plume','trace','blast','impulse'] as const) {
      assert.ok(b[key]>a[key],weapon.id+' '+key);
      assert.ok(c[key]>b[key],weapon.id+' boosted '+key);
    }
  }
});

test('equal-energy shots reflect all five actual gun sizes, including the two medium receivers',()=>{
  let previous=0;
  for (const tier of [1,2,3,4,5]) {
    const guns=arsenal.filter(m=>moduleTier(m)===tier);
    const sizes=guns.map(m=>ordnanceScale(m).size);
    assert.ok(sizes.length>1);
    assert.ok(Math.min(...sizes)>previous, 'tier '+tier);
    assert.ok(Math.max(...sizes)>Math.min(...sizes), 'calibre and weight within tier '+tier);
    previous=Math.max(...sizes);
  }
  // Isolate the hardware from damage, ammunition count and firing rate.
  const equal=(id:string)=>ordnanceScale({...MODULE_BY_ID.get(id)!,cooldown:1,pellets:1},100);
  const ranks=['ac20','cannon75','cannon','siege240','doomsday'].map(equal);
  for(const key of ['size','flash','plume','trace','blast','impulse'] as const) {
    for(let i=1;i<ranks.length;i++) assert.ok(ranks[i][key]>ranks[i-1][key],key+' W'+(i+1));
  }
  assert.ok(equal('cannon').size > equal('flechette').size * 1.25);
});

test('ground guns clear a lower measured lane when the Titan chest is above their stops',()=>{
  for(const [chassis,id] of [['bastion','autocannon'],['bastion','twin120'],['bastion','plasma'],
    ['leviathan','siege240'],['goliath','avenger']] as const){
    const design=installation(id,chassis), def=MODULE_BY_ID.get(id)!;
    const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(0,1,design,1,[{x:48,y:52}]);
    b.spawnBlock(1,2,rangeTarget(false),1,[{x:48,y:47-def.range!}]);
    const gun=b.units[0], lanes=stationLanes(design)[0];
    let fired=false;
    while(!fired && b.tick<75){
      const {x,y,angle}=gun;
      b.step();
      const event=b.events.find(e=>e.t==='fire' && e.unit===gun.id);
      if(event?.t!=='fire')continue;
      const dx=event.aimX!-x,dz=event.aimY!-y;
      const range=Math.hypot(dx,dz)*(gun.stats.size>=4?.86:1);
      const yaw=Math.atan2(dz,dx)-angle;
      assert.equal(laneOpen(lanes,laneLayer(4.2),yaw,range),false,id);
      const open=laneHeights.filter((h,i)=>h>=1.56 && laneOpen(lanes,i,yaw,range));
      assert.ok(open.length && event.aimHeight===open.at(-1),id);
      assert.equal(event.aimHeight,gun.mounts[0].aimHeight);
      if(def.projectile==='rail'){
        const beam=b.events.find(e=>e.t==='beam');
        assert.equal(beam?.aimHeight,event.aimHeight);
      } else assert.equal(b.projectiles.find(p=>p.shot===event.shot)?.aimHeight,event.aimHeight);
      fired=true;
    }
    assert.equal(fired,true,id);
  }
});
