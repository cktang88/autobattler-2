import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { buildGun } from '../src/client/proto3d/foundry/guns.ts';
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts';
import { setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { frameDrive } from '../src/shared/frames.ts';
import { CHASSIS_BY_ID, MODULE_BY_ID } from '../src/shared/parts.ts';
import { DT } from '../src/shared/sim/types.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { installation, rangeTarget } from '../scripts/3d/arsenal.ts';

// UnitLayer allocates a contact-shadow sprite during headless setup.
const pen = new Proxy({}, {
  get(_t, k) {
    if (k === 'getImageData') return (_x:number, _y:number, w:number, h:number) => ({data:new Uint8ClampedArray(w*h*4)});
    if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({addColorStop(){}});
    return () => {};
  },
});
(globalThis as {document?:unknown}).document ??= {createElement:()=>({style:{}, getContext:()=>pen})};
const { UnitLayer } = await import('../src/client/render3d/units-adapter.ts');

function fit(chassis:string, slots:(string|null)[]){
  const mounts=CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>slots[i]??null);
  return {chassis,id:chassis,name:chassis,mobility:frameDrive(chassis),mounts};
}

test('a cold camera restores every pod from the launch count, even after earlier rounds are gone',()=>{
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  for(const id of ['rocketL','rockets','incendiary','mlrs','swarm','missilebattery','aamissile']){
    const design=installation(id), slot=design.mounts.indexOf(id), def=MODULE_BY_ID.get(id)!;
    const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(0,1,design,1,[{x:48,y:52}]);
    b.spawnBlock(1,2,rangeTarget(id==='aamissile'),3,[{x:48,y:47-def.range!}]);
    const station=b.units[0].mounts[slot], seen=new Map<number,number>();
    const rig=layer.acquire(design,0), gun=rig.turrets[slot]!;
    const count=gun.muzzles.length;
    assert.equal(count,def.burst,id);
    while(!b.done && b.tick<180 && seen.size<count){
      b.step();
      for(const p of b.projectiles)if(p.moduleId===id&&!seen.has(p.id)){
        assert.equal(p.rackTube,seen.size,id);
        seen.set(p.id,p.rackTube!);
      }
      if(!station.firedTubes)continue;
      rig.restPose();
      rig.syncRack(slot,station.firedTubes,station.cooldown);
      // No local trigger events. Waiting on this tick must not clear
      // the second interceptor tube while it waits for a firing window.
      rig.update(.05);
      rig.update(1);
      assert.equal(gun.feed,seen.size/count,id);
      assert.equal(rig.peekBarrel(slot),seen.size%count,id);
    }
    assert.equal(seen.size,count,id);
    rig.syncRack(slot,count,0);
    assert.equal(gun.feed,0);
    assert.equal(rig.peekBarrel(slot),0);
    layer.release(rig);
  }
  layer.dispose();
});

test('a ripple hides only the departing round, then reloads the cassette without moving the launch points',()=>{
  setFoundryEnabled(true);
  for(const [id,gun] of [
    ['siegeplat','mlrs'],['centipede','mlrs'],['crab','incendiary'],
    ['gunship','rockets'],['heavyheli','swarm'],['interceptor','aamissile'],
    ['drone','rocketL'],['leviathan','missilebattery'],
  ]){
    const count=MODULE_BY_ID.get(gun)!.burst!;
    const layer=new UnitLayer();
    const d=fit(id,id==='centipede'?[gun,gun]:[gun]);
    const rig=layer.acquire(d,0);
    rig.update(0);
    const t=rig.turrets[0]!;
    const payload=t.ammo!.children[0] as T.Mesh;
    const mesh=rig.tpl.meshes.indexOf(payload);
    const machine=payload.geometry.getAttribute('machine');
    const pos=payload.geometry.getAttribute('position');
    const cells=new Set<number>();
    assert.equal(t.muzzles.length,count,gun);
    for(let i=0;i<pos.count;i++){
      assert.equal(machine.getX(i),7);
      const k=Math.floor(machine.getY(i)*count/8192);
      const pin=t.muzzles[k].position;
      const r=Math.hypot(pos.getY(i)*payload.scale.y-pin.y,pos.getZ(i)*payload.scale.z-pin.z);
      assert.ok(r<=t.store!.diameter*.51,id+' payload in wrong cell '+k);
      cells.add(k);
    }
    assert.equal(cells.size,count);
    const home=t.muzzles.map((_,i)=>rig.muzzleWorld(0,new T.Vector3(),i)!.clone());
    function locate(){
      const m=new T.Matrix4();
      rig.meshMatrix(mesh,m);
      return {size:new T.Vector3().setFromMatrixScale(m).length(),pos:new T.Vector3().setFromMatrixPosition(m)};
    }
    const loaded=locate();
    const triggerEach=gun==='aamissile';
    const spacing=count>=8?DT:2*DT;
    for(let i=0;i<count;i++){
      assert.equal(rig.nextBarrel(0),i);
      if(!i||triggerEach)rig.spent(0,2);
      rig.update(spacing);
      const packed=Math.round(255*t.feed!)/255;
      assert.equal([...cells].filter(k=>packed>(k+.5)/count).length,i+1);
      assert.equal(locate().size>loaded.size*.99,i<count-1);
      if(id==='centipede')assert.equal(rig.turrets[1]!.feed,0,'independent second cassette');
    }
    rig.update(1.85-(triggerEach?1:count)*spacing);
    assert.equal(t.feed,0);
    assert.ok(locate().size>loaded.size*.99);
    assert.ok(locate().pos.distanceTo(loaded.pos)>.01,id+' loader never moved up the sleeves');
    rig.update(.2);
    assert.ok(locate().pos.distanceTo(loaded.pos)<1e-5);
    home.forEach((p,i)=>assert.ok(p.distanceTo(rig.muzzleWorld(0,new T.Vector3(),i)!)<1e-5));
    assert.equal(rig.nextBarrel(0),0);
    rig.spent(0,2);
    // The camera leaves after the first rocket. No more muzzle callbacks.
    rig.update(1);
    assert.ok(locate().size<loaded.size*.01);
    rig.restPose();
    rig.update(0);
    assert.equal(t.feed,0);
    assert.ok(locate().size>loaded.size*.99);
  }
});

test('the three flak programmers are hollow through the muzzle and follow the recoiling cluster',()=>{
  for(const far of [true,false])for(const chassis of ['heavyheli','lance']){
    const gun=buildGun('heavyflak',1,far,chassis);
    assert.equal(gun.userData.boreDiameter,.046);
    const slide=gun.getObjectByName('recoil')!;
    const tips=slide.children.filter(c=>c.name==='muzzle');
    assert.equal(tips.length,3);
    slide.position.x=-.07;
    gun.updateMatrixWorld(true);
    for(const tip of tips){
      const p=tip.getWorldPosition(new T.Vector3());
      const bore=new T.Raycaster(p.clone().add(new T.Vector3(-.156,0,0)),new T.Vector3(1,0,0),0,.27);
      assert.equal(bore.intersectObject(slide,true).length,0);
      const lip=new T.Raycaster(p.clone().add(new T.Vector3(.03,.03,0)),new T.Vector3(-1,0,0),0,.035);
      assert.ok(lip.intersectObject(slide,true).length,'missing programmer ring');
    }
  }
});

test('cruise leaves on the nose station while heavy bombs separate from the centre behind hinged doors',()=>{
  for(const far of [true,false])for(const [id,weapon,slot] of [
    ['longarm','cruise',0],['stratobomber','cruise',0],['stratobomber','heavybomb',0],
    ['bomberhull','heavybomb',0],['strategic','heavybomb',2],['superfortress','heavybomb',1],
  ] as const){
    const slots:(string|null)[]=[];
    slots[slot]=weapon;
    const unit=buildFoundryUnit(fit(id,slots),0,far,()=>new T.Mesh());
    unit.root.updateMatrixWorld(true);
    const t=unit.turrets[0];
    const payload=new T.Box3().setFromObject(t.ammo!,true);
    const tip=t.muzzles[0].getWorldPosition(new T.Vector3());
    const L=t.store!.length;
    assert.ok(t.store!.exposed);
    assert.equal(t.muzzles.length,1);
    assert.ok(Math.abs(payload.max.x-payload.min.x-L)<L*.012,id+' physical store length');
    if(weapon==='cruise'){
      assert.ok(Math.abs(tip.x-payload.max.x)<L*.005,id+' rail');
    }else{
      assert.ok(Math.abs(tip.x-(payload.max.x+payload.min.x)*.5)<L*.005,id+' release');
      if(far)continue;
      const receiver=t.pitch.children.find(n=>n.name.endsWith('receiver')) as T.Mesh;
      const a=receiver.geometry.getAttribute('machine');
      const hinges=new Set<number>();
      for(let i=0;i<a.count;i++)if(a.getX(i)===6)hinges.add(a.getZ(i));
      assert.equal(hinges.size,2,id+' missing a bay hinge');
      for(const z of hinges)assert.ok(Math.abs(z/8192)*receiver.scale.z>(payload.max.z-payload.min.z)*.5);
    }
  }
});

test('airborne louvers pivot on the installed receiver after its forward shift',()=>{
  for(const [chassis,id,count] of [['heavyheli','heavyflak',10],['stratobomber','cruise',7]] as const){
    const rig=buildFoundryUnit(fit(chassis,[id]),0,false,()=>new T.Mesh());
    let blades=0;
    rig.root.traverse(mesh=>{
      if(!(mesh instanceof T.Mesh)||!/^0(receiver|slide)/.test(mesh.name))return;
      const {machine,position}=mesh.geometry.attributes;
      if(!machine)return;
      const pivots=new Map<string,number>();
      for(let i=0;i<position.count;i++){
        if(machine.getX(i)!==3)continue;
        const x=machine.getY(i)/8192, y=machine.getZ(i)/8192;
        const key=[x,y,id==='heavyflak'?Math.sign(position.getZ(i)):0].join('/');
        const gap=Math.hypot(position.getX(i)-x,position.getY(i)-y);
        pivots.set(key,Math.min(pivots.get(key)??Infinity,gap));
      }
      for(const [key,gap] of pivots)assert.ok(gap<.004,chassis+' detached vent '+key+' at '+gap);
      blades+=pivots.size;
    });
    assert.equal(blades,count,chassis);
  }
});
