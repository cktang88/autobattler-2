import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ArcPath, arcEnergy, discharge } from '../src/client/render3d/discharge.ts';
import { ordnanceScale } from '../src/client/render3d/ordnance.ts';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import type { Design } from '../src/shared/types.ts';

test('lightning follows both moving electrodes, including crossings and near-vertical shots', () => {
  const path=new ArcPath(482);
  const at=(i:number)=>new Vector3().fromArray(path.xyz,3*i);
  const a=new Vector3(1,.8,1), b=new Vector3(5,6,3);
  assert.ok(!path.project(a,a,0));
  for(let frame=0;frame<24;frame++){
    a.x+=.12;
    b.set(a.x+Math.sin(frame*.4)*10,1+frame*.7,a.z);
    assert.ok(path.project(a,b,frame/24));
    assert.ok(at(0).distanceTo(a)<1e-5 && at(path.spine-1).distanceTo(b)<1e-5);
    assert.ok(at(1).sub(a).normalize().dot(b.clone().sub(a).normalize())>.99999);
    for(let j=1;j<path.count;j++) {
      assert.ok(path.parent(j)>=0 && path.parent(j)<j);
      assert.ok(Number.isFinite(at(j).lengthSq()) && at(j).y>=.0049);
    }
  }
});

test('one leader and return stroke share a path while the whole shot translates', () => {
  const path=new ArcPath(98);
  const a=new Vector3(2,10,3), b=new Vector3(23,16,15);
  path.project(a,b,0);
  const first=path.xyz.slice();
  assert.ok(path.count>path.spine);
  path.project(a.addScalar(3),b.addScalar(3),.38);
  for(let j=0;j<3*path.count;j++)assert.ok(Math.abs(path.xyz[j]-first[j]-3)<1e-5);
  assert.ok(arcEnergy(0)>arcEnergy(.38) && arcEnergy(.38)>arcEnergy(.23));
  assert.ok(arcEnergy(.75)<.08 && arcEnergy(1)===0);
});

test('the chain loses energy at each jump and a light turret has a smaller footprint', () => {
  let width=0, flash=0;
  for(const id of ['stungun','tesla','arclance','stormtower','stormcore']) {
    const def=MODULE_BY_ID.get(id)!, {size}=ordnanceScale(def);
    const front=discharge(size,def.damage!,0), jump=discharge(size,def.damage!,2);
    assert.ok(front.width>width && front.flash>flash && front.life<.24,id);
    assert.ok(front.flash>jump.flash && front.width>jump.width);
    if(id==='stungun') assert.ok(front.flash<.1);
    width=front.width; flash=front.flash;
  }
});

test('chain contacts carry the struck unit identity through a crowded fight', () => {
  const designs:Design[]=[
    {id:'arc',name:'Arc',chassis:'colossus',mobility:'treads',mounts:['arclance',null,null,null]},
    {id:'pack',name:'Swarm',chassis:'scout',mobility:'wheels',mounts:['mg']},
  ];
  const team=(designId:string,uid:number)=>({designs,units:[{uid,designId,x:40,y:0,level:1,round:1}]});
  const b=new Battle({seed:3,sides:[team('arc',1),team('pack',2)]});
  for(let i=0;i<1200&&!b.done;i++) {
    b.step();
    for(const e of b.events) if(e.t==='chain' && e.points.length>2) {
      const targets=e.points.slice(1).map(p=>p.target!);
      assert.equal(new Set(targets).size,targets.length);
      assert.ok(targets.every(id=>b.units[id]?.side!==e.side && b.units[id]?.design.id==='pack'));
      return;
    }
  }
  assert.fail('expected a multi-target arc');
});
