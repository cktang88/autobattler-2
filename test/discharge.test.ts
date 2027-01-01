import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, Vector3 } from 'three';
import { ArcPath, arcEnergy, discharge, readElectrodes, teslaCharge, type ArcTracking } from '../src/client/render3d/discharge.ts';
import { ArcLens, arcLoad } from '../src/client/render3d/arcLens.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import type { Fx3D } from '../src/client/render3d/fx3d.ts';
import { ordnanceScale } from '../src/client/render3d/ordnance.ts';
import { CHASSIS_BY_ID, MODULE_BY_ID } from '../src/shared/parts.ts';
import { levelMult } from '../src/shared/stats.ts';
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts';
import { frameDrive } from '../src/shared/frames.ts';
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
  path.project(a,b,.19);
  assert.deepEqual(path.xyz.slice(0,6),first.slice(0,6));
  assert.deepEqual(path.xyz.slice(3*(path.spine-1),3*path.spine),first.slice(3*(path.spine-1),3*path.spine));
  assert.notDeepEqual(path.xyz.slice(6,3*(path.spine-1)),first.slice(6,3*(path.spine-1)));
  assert.notDeepEqual(path.xyz.slice(3*path.spine),first.slice(3*path.spine));
  path.project(a.addScalar(3),b.addScalar(3),.38);
  for(let j=0;j<3*path.count;j++)assert.ok(Math.abs(path.xyz[j]-first[j]-3)<1e-5);
  assert.ok(arcEnergy(0)>arcEnergy(.38) && arcEnergy(.38)>arcEnergy(.23));
  assert.ok(arcEnergy(.75)<.08 && arcEnergy(1)===0);
});

test('the first electrical stroke builds over the final approach and subsequent ones through recharge',()=>{
  assert.equal(teslaCharge(-.1,1),0);
  assert.equal(teslaCharge(.32,-1),0);
  assert.equal(teslaCharge(0,0),1);
  assert.equal(teslaCharge(-.1,-1),1);
  for(const lead of [.04,.13,.24]) {
    const advance=teslaCharge(0,lead);
    const recharge=teslaCharge(lead,0);
    assert.ok(recharge>0 && advance>recharge && advance<1);
    assert.equal(teslaCharge(lead,lead),recharge);
  }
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

test('the first two Tempest strokes retain the level bonus and softer links still fade',()=>{
  for(const id of ['stungun','tesla','arclance','stormtower','stormcore']){
    const def=MODULE_BY_ID.get(id)!, {size}=ordnanceScale(def);
    let previous=Infinity;
    for(let jump=0;jump<=(def.chain??0);jump++){
      const energy=def.damage!*.8**jump;
      const base=discharge(size,energy,jump), boosted=discharge(size,energy*levelMult(3),jump);
      assert.ok(boosted.width>base.width && boosted.flash>base.flash, id+' jump '+jump);
      assert.ok(boosted.width<previous && boosted.life<.24,id);
      assert.equal(boosted.delay,base.delay);
      previous=boosted.width;
    }
  }
  const worst=discharge(2.625,1e6,0);
  assert.ok(worst.width<.051 && worst.flash<.8);
});

test('each shield flashes once where its own advancing arc reaches it',()=>{
  const links:ArcTracking[]=[], hits:number[][]=[];
  const live=[new Vector3(),new Vector3(2,1,3),new Vector3(3,1,4)];
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    afterPose:[], unitHeight:()=>1, spanOutside:()=>false,
    shotEnd:(_x:number,_z:number,x:number,y:number,_map:unknown,target:number)=>({x,y,target}),
    armorContact:({target}:{target:number})=>()=>live[target],
    opticalInterception:(id:number,x:number,y:number,z:number,style:{blast:number})=>{
      hits.push([id,x,y,z,style.blast]);
    },
    fx:{lightning(...args:Parameters<Fx3D['lightning']>){links.push(args[10]!);}},
  });
  const id='stormcore', def=MODULE_BY_ID.get(id)!, energy=def.damage!*levelMult(3);
  view.handleEvent({t:'chain',moduleId:id,points:[
    {x:0,y:0},{x:2,y:3,target:1,shieldHit:true,energy},
    {x:3,y:4,target:2,shieldHit:true,energy:energy*.8},
  ]},new Map());
  for(const resolve of view.afterPose)resolve();
  assert.equal(links.length,2);
  assert.deepEqual(hits,[[1,2,1,3,ordnanceScale(def,energy).blast]]);
  assert.ok(links[1].link!.delay>0);
  live[2].set(4,1.1,5);
  for(const link of links)for(let i=0;i<3;i++)link.contact!(live[1]);
  assert.equal(hits.length,2);
  assert.deepEqual(hits[1],[2,4,1.1,5,ordnanceScale(def,energy*.8).blast]);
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
      for(let i=2;i<e.points.length;i++)
        assert.equal(e.points[i].energy,e.points[i-1].energy!*.8);
      assert.equal(new Set(targets).size,targets.length);
      assert.ok(targets.every(id=>b.units[id]?.side!==e.side && b.units[id]?.design.id==='pack'));
      return;
    }
  }
  assert.fail('expected a multi-target arc');
});

test('the discharge starts at every posed terminal on both mesh tiers', () => {
  const pins=Array.from({length:4},()=>new Vector3());
  for (const [chassis,id,count,slot] of [
    ['raider','stungun',2,0],['gunship','tesla',2,0],['colossus','arclance',2,0],
    ['titan','stormcore',3,0],['arachne','stormtower',4,1],
  ] as const) for (const far of [false,true]) {
    const mounts=CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>i===slot?id:null);
    const u=buildFoundryUnit({id,name:id,chassis,mobility:frameDrive(chassis),mounts},0,far,()=>new Mesh());
    const gun=u.turrets[0];
    gun.yaw.rotation.y=.96;
    gun.pitch.rotation.z=-.17;
    gun.recoil.position.x-=.02;
    u.root.updateMatrixWorld(true);
    assert.equal(readElectrodes(gun,pins),count,id);
    const axis=new Vector3().setFromMatrixColumn(gun.muzzles[0].matrixWorld,0).normalize();
    for(let i=1;i<count;i++) {
      assert.ok(pins[i].distanceTo(pins[0])>.01,id);
      assert.ok(Math.abs(pins[i].clone().sub(pins[0]).dot(axis))<1e-6,id);
    }
  }
});

test('the lightning bridge rises above an upright tower and leaves a pitched battery along its live axis', () => {
  const pins=Array.from({length:4},()=>new Vector3()),axis=new Vector3();
  for(const chassis of ['monolith','arachne','titan','riot']) for(const far of [false,true]) {
    const id=chassis==='titan'?'stormcore':chassis==='riot'?'tesla':'stormtower';
    const mounts=CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>i===(chassis==='arachne'?1:0)?id:null);
    const rig=buildFoundryUnit({id,name:id,chassis,mobility:frameDrive(chassis),mounts},0,far,()=>new Mesh());
    const gun=rig.turrets[0];
    gun.yaw.rotation.y=-.64;
    gun.pitch.rotation.z=-.43;
    rig.root.updateMatrixWorld(true);
    const n=readElectrodes(gun,pins,axis);
    assert.ok(n>=2);
    const forward=chassis==='monolith'?new Vector3(0,1,0):new Vector3(1,0,0).transformDirection(gun.muzzles[0].matrixWorld);
    assert.ok(axis.dot(forward)>.99999,chassis);
    for (let i=1;i<n;i++) assert.ok(Math.abs(pins[i].clone().sub(pins[0]).dot(axis))<1e-5);
  }
});

test('each electrical leader ignites on its own moving pin and meets the stroke outside the plate',()=>{
  const lens=new ArcLens(),axis=new Vector3(),pins=Array.from({length:4},()=>new Vector3());
  const segments:number[][]=[];
  const batch={seg(...values:number[]){segments.push(values);}};
  let lastRadius=0;
  for(const [chassis,id] of [['petrel','stungun'],['warden','tesla'],['monitor','arclance'],
    ['monolith','stormtower'],['titan','stormcore']] as const) {
    const mounts=CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>i===0?id:null);
    const rig=buildFoundryUnit({id,name:id,chassis,mobility:frameDrive(chassis),mounts},0,false,()=>new Mesh());
    const gun=rig.turrets[0],module=MODULE_BY_ID.get(id)!;
    const {width}=discharge(ordnanceScale(module).size,module.damage!,0);
    for(const t of [0,.38,.72]) {
      gun.yaw.rotation.y=.5+t;
      gun.pitch.rotation.z=-.32*t;
      gun.recoil.position.x=-.04*t;
      rig.root.updateMatrixWorld(true);
      const n=readElectrodes(gun,pins,axis),active=Math.round(t*3)%n;
      const draw=(pixel:number)=>{
        segments.length=0;
        return lens.draw(batch,arcLoad(id),pins,n,axis,active,pins[active],new Vector3(8,0,7),
          width,1,1,1,t,arcEnergy(t),pixel);
      };
      const focus=draw(.001);
      assert.equal(segments.length,n*3,id);
      for(let i=0;i<n;i++) {
        const [spot,lead,end]=segments.slice(i*3,i*3+3);
        assert.deepEqual(spot.slice(3,6),pins[i].toArray());
        assert.deepEqual(lead.slice(0,3),pins[i].toArray());
        assert.deepEqual(lead.slice(3,6),end.slice(0,3));
        assert.deepEqual(end.slice(3,6),focus.toArray());
        for(const leg of [lead,end])
          assert.ok(new Vector3().fromArray(leg,3).sub(pins[i]).dot(axis)>0,id);
        if(n===3 && i!==active)assert.ok(spot[7]<segments[active*3][7]);
      }
      if(t===0) {
        assert.ok(segments[0][6]>lastRadius,id);
        lastRadius=segments[0][6];
      }
      draw(2);
      assert.equal(segments.length,1,'one unresolved tip per battery');
      assert.deepEqual(segments[0].slice(3,6),lens.origin.toArray());
    }
  }
});
