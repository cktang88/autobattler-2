import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { CHASSIS, MODULES } from '../src/shared/parts.ts';
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts';
import { matriarchPace } from '../src/client/proto3d/foundry/matriarchLegs.ts';
import { buildGun } from '../src/client/proto3d/foundry/guns.ts';
import { runningGear } from '../src/client/proto3d/foundry/drivetrain.ts';
import { aimPod, aimTurret, recoilKick, recoilRelax } from '../src/client/proto3d/weapons3d.ts';
import { artilleryPitch } from '../src/shared/sim/artillery.ts';
import { obstruction, solidsFor } from '../src/client/render3d/bore-clearance.ts';
import { layGun, rocketPitch } from '../src/client/render3d/fireControl.ts';

const designs:Record<string,string>={
  petrel: 'hover:ac20',
  jackal: 'wheels:cannon75',
  mastiff: 'wheels:gauss',
  monitor: 'hover:plasmaorb',
  scout: 'wheels:mg',
  drone: 'rotor:twinmg',
  raider: 'legs:laser,laser',
  warden: 'treads:twin120',
  striker: 'spider:mlrs,mlrs',
  longarm: 'treads:howitzer',
  aegis: 'halftrack:twin30',
  gunship: 'rotor:rockets,rockets',
  bastion: 'treads:railgun,railgun',
  colossus: 'treads:cannon,cannon',
  mantis: 'legs:buzzsaw,buzzsaw',
  strider: 'legs:atgm,atgm',
  arachnid: 'spider:plasma',
  crab: 'spider:cannon,cannon',
  saucer: 'hover:tesla',
  deltawing: 'jet:aamissile',
  warlord: 'titanlegs:cannon,cannon',
  scorpion: 'spider:railgun',
  centipede: 'treads:mortar,mortar',
  carriage: 'halftrack:cannon75',
  hunter: 'legs:sniper',
  riot: 'treads:flamer,flamer',
  interceptor: 'jet:laser,laser',
  siegeplat: 'treads:howitzer,howitzer',
  juggernaut: 'treads:minigun',
  bomberhull: 'rotor:bombs,bombs',
  strikejet: 'jet:guidedrocket,guidedrocket',
  stratobomber: 'jet:heavybomb',
  strategic: 'jet:bombs,heavybomb',
  superfortress: 'jet:bombs,bombs,bombs,bombs',
  heavyheli: 'rotor:atgm,atgm',
  goliath: 'megatracks:avenger,cannon',
  leviathan: 'megatracks:siege240,missilebattery',
  carrier: 'gravlift:missilebattery',
  broodmother: 'spider:stormtower',
  dreadnought: 'gravlift:siegeplasma',
  titan: 'titanlegs:annihilator,siegeplasma,cannon',
  citadel: 'titanlegs:annihilator,annihilator,cannon,cannon',
  arachne: 'spider:massdriver',
  lance: 'titanlegs:massdriver',
  monolith: 'titanlegs:stormtower',
};

function build(chassis:string,load:string,far=false) {
  const [mobility,weapons]=load.split(':');
  const mounts=CHASSIS.find(c=>c.id===chassis)!.mounts.map((_,i)=>weapons.split(',')[i]??null);
  return buildFoundryUnit({id:'test',name:'Test',chassis,mobility,mounts},0,far,()=>new T.Mesh());
}

test('all production frames have grounded, finite Foundry assemblies at both detail levels',()=>{
  for(const ch of CHASSIS){
    assert.ok(designs[ch.id],ch.id);
    const high=build(ch.id,designs[ch.id]);
    const low=build(ch.id,designs[ch.id],true);
    assert.ok(low.tris<high.tris,ch.id);
    for(const u of [high,low]){
      // A transformed local box includes empty space below a pitched
      // shin. Check deployed vertices so only real surfaces touch down.
      const rest = new T.Box3().setFromObject(u.root, true);
      if (['titan','goliath','broodmother','striker','arachne','warlord','crab','centipede',
        'longarm','colossus','riot','siegeplat','juggernaut','leviathan','citadel'].includes(ch.id)) {
        const reach = Math.max(-rest.min.z, rest.max.z) * foundryScale(u.S);
        assert.ok(reach <= ch.footprint![0] / 2, ch.id + ' crosses its deployment lane at rest');
      }
      assert.equal(u.turrets.length,u.design.mounts.filter(Boolean).length,ch.id);

      u.root.traverse(o=>{
        if(!(o instanceof T.Mesh)||!o.name)return;
        const g=o.geometry;
        for(const a of Object.values(g.attributes) as T.BufferAttribute[]){
          assert.equal(a.count,g.attributes.position.count);
          assert.ok(a.array.every(Number.isFinite),ch.id+' '+o.name);
        }
      });
      if(u.design.mobility==='hover'){
        assert.ok(rest.min.y>.04&&rest.min.y<.40,ch.id+' repulsor clearance '+rest.min.y)
      }else if(!u.flying)assert.ok(Math.abs(rest.min.y)<1e-4,ch.id+' '+rest.min.y);
      for(const t of u.turrets)assert.ok(t.muzzles.length,ch.id);
    }
  }
});

test('weapon assemblies are finite, distinct at close range and retain muzzle locators at distance',()=>{
  const profiles=new Map<string,string>();
  for(const mod of MODULES.filter(m=>m.kind==='weapon')){
    for(const far of [true,false]){
      const gun=buildGun(mod.id,31,far);
      assert.equal(gun.getObjectsByProperty('name','muzzle').length,mod.barrels??1,mod.id);
      // Compare the placement and extent of physical parts, ignoring
      // material and object names. A palette swap cannot hide a reused rig.
      const profile:string[]=[];
      gun.updateMatrixWorld(true);
      gun.traverse(o=>{
        if(!(o instanceof T.Mesh))return;
        const g=o.geometry as T.BufferGeometry;
        for(const key of ['position','normal']){
          assert.ok(g.attributes[key].array.every(Number.isFinite),mod.id+' '+key);
        }
        if(far)return;
        g.computeBoundingBox();
        const b=g.boundingBox!.clone().applyMatrix4(o.matrixWorld);
        profile.push([...b.min.toArray(),...b.max.toArray()].map(x=>x.toFixed(4)).join(','));
      });
      if(!far){
        const key=profile.sort().join('|');
        assert.ok(profile.length,mod.id);
        assert.ok(!profiles.has(key),mod.id+' repeats '+profiles.get(key));
        profiles.set(key,mod.id);
      }
    }
  }
});

test('unequal weapon order preserves the main bearing and simulator event indices',()=>{
  const a=build('leviathan','megatracks:siege240,missilebattery');
  const b=build('leviathan','megatracks:missilebattery,siege240');
  assert.equal(a.turrets[1].host,0);
  assert.equal(b.turrets[0].host,1);
  assert.deepEqual(a.turrets[0].muzzles[0].getWorldPosition(new T.Vector3()),b.turrets[1].muzzles[0].getWorldPosition(new T.Vector3()));
});

test('paired main and roof guns traverse at their own trunnions and recoil separately',()=>{
  for(const [id,load] of [
    ['bastion',designs.bastion],['raider',designs.raider],['warlord',designs.warlord],
    ['leviathan','megatracks:siege240,,heavyflak,heavyflak'],
  ])for(const far of [false,true]){
    const u=build(id,load,far);
    const [a,b]=u.turrets.slice(-2);
    const pivot=()=>b.pitch.getWorldPosition(new T.Vector3());
    const muzzle=()=>b.muzzles[0].getWorldPosition(new T.Vector3());
    assert.equal(b.yaw.parent,a.yaw,id);
    assert.equal(u.turrets[b.host!],a,id);
    const rest=a.yaw.worldToLocal(pivot());
    assert.ok(rest.z>0 && rest.distanceTo(a.pitch.position.clone().setZ(-a.pitch.position.z))<1e-6,id);
    const parentAngle=.71;
    if(a.host!==undefined)u.turrets[a.host].yaw.rotation.y=parentAngle;
    a.yaw.rotation.y=1.22;
    const hostYaw=a.yaw.rotation.y+(a.host===undefined?0:parentAngle);
    const before=pivot(),lead=a.muzzles[0].getWorldPosition(new T.Vector3());
    // Test a bearing inside the actual shoulder travel. A second order
    // below must stop at the shoulder without displacing the trunnion.
    const angle=b.shoulderArc ? -hostYaw+b.shoulderArc*.72 : 1.06;
    aimPod(b,hostYaw,angle,1);
    const dir=new T.Vector3(1,0,0).applyQuaternion(b.muzzles[0].getWorldQuaternion(new T.Quaternion()));
    assert.ok(dir.dot(new T.Vector3(Math.cos(angle),0,Math.sin(angle)))>.9999,id);
    assert.ok(before.distanceTo(pivot())<1e-6,id);
    const start=muzzle();
    recoilKick(b);recoilRelax(b,.025);
    assert.ok(start.distanceTo(muzzle())>.001,id);
    assert.ok(lead.distanceTo(a.muzzles[0].getWorldPosition(new T.Vector3()))<1e-6,id);
    if (id==='warlord') assert.ok(b.shoulderArc && b.shoulderArc<.6);
    if (b.shoulderArc) for(const sign of [-1,1]) {
      const residual=aimPod(b,hostYaw,-hostYaw-sign*(b.shoulderArc+.6),1);
      assert.ok(Math.abs(residual-.6)<1e-6,id);
      assert.ok(Math.abs(b.yaw.rotation.y-sign*b.shoulderArc)<1e-6,id);
      assert.ok(before.distanceTo(pivot())<1e-6,id);
    }
  }
});

test('aircraft train guns and launchers independently while bomb bays remain fixed',()=>{
  for(const [id,load] of [
    ['interceptor',designs.interceptor],['gunship','rotor:cannon,cannon'],
    ['gunship',designs.gunship],['bomberhull','rotor:howitzer,bombs'],
  ])for(const far of [false,true]){
    const [gun,other]=build(id,load,far).turrets;
    const mount=gun.pitch.getWorldPosition(new T.Vector3());
    const neighbor=other.muzzles[0].getWorldPosition(new T.Vector3());
    const x=gun.yaw.position.x,z=gun.yaw.position.z;
    aimTurret(gun,x-1,z+1,1);
    assert.ok(Math.abs(gun.yaw.rotation.y+3*Math.PI/4)<1e-6,id);
    assert.ok(mount.distanceTo(gun.pitch.getWorldPosition(new T.Vector3()))<1e-6,id);
    assert.ok(neighbor.distanceTo(other.muzzles[0].getWorldPosition(new T.Vector3()))<1e-6,id);
    if(id==='bomberhull'){
      aimTurret(other,-10,10,1);
      assert.equal(other.yaw.rotation.y,0);
    }
  }
});

test('Dreadnought bow and keel batteries clear their hull when tracking ground vehicles',()=>{
  for(const far of [false,true]){
    const u=build('dreadnought','gravlift:siegeplasma,cannon',far);
    const hull=u.body.getObjectByName('hull')!;
    // Captured approach: ~2.6 cells above ground, firing at a tank
    // 11 cells away. Check the closing pass and off-axis shots as well.
    u.root.position.y=2.6;
    u.root.scale.setScalar(foundryScale(u.S));
    u.root.updateMatrixWorld(true);
    for(const gun of u.turrets)for(const range of [8,11,16])for(const azimuth of [0,-.45,.45]){
      const point=new T.Vector3(range*Math.cos(azimuth),.42,range*Math.sin(azimuth));
      layGun(gun,gun.yaw.parent!.matrixWorld,point,0);
      u.root.updateMatrixWorld(true);
      const pivot=gun.pitch.getWorldPosition(new T.Vector3());
      const muzzle=gun.muzzles[0].getWorldPosition(new T.Vector3());
      const direction=point.clone().sub(pivot).normalize();
      assert.ok(muzzle.clone().sub(pivot).normalize().dot(direction)>.99999);
      const ray=new T.Raycaster(pivot,direction,0,pivot.distanceTo(point));
      assert.equal(ray.intersectObject(hull,false).length,0,`deck obstruction at ${range} / ${azimuth}`);
    }
  }
});

test('flight animation spins the rotors but leaves fixed propulsion in the airframe',()=>{
  const counts={interceptor:0,saucer:2,carrier:4,heavyheli:2,drone:2,gunship:2,bomberhull:4};
  for(const [id,count] of Object.entries(counts)){
    const u=build(id,designs[id]);
    u.root.updateMatrixWorld(true);
    const fixed=u.root.getObjectByName(id==='carrier'?'hull':'gear')!;
    const before=fixed.matrixWorld.clone();
    u.animate(.83,.016,1);
    u.root.updateMatrixWorld(true);
    assert.ok(before.equals(fixed.matrixWorld));
    const pivots=u.root.children.flatMap(c=>c.children.filter(o=>o instanceof T.Group));
    const rotors=pivots.filter(o=>o.name==='rotor');
    assert.equal(rotors.length,count,id);
    for(const rotor of rotors)assert.notEqual(rotor.rotation.y,0,id);
    if(count)assert.equal(rotors[0].rotation.y,-rotors[1].rotation.y,id);
    assert.ok(pivots.every(o=>o.name==='rotor'||u.turrets.some(t=>t.yaw===o)));
  }
});

test('unarmed support hulls have a mission bay and keep utility indices',()=>{
  const u=build('warden','treads:shield');
  assert.equal(u.turrets.length,1);
  assert.equal(u.turrets[0].shot,'none');
  assert.equal(u.root.getObjectByName('bearing0'),undefined);
  u.root.updateMatrixWorld(true);
  const hull=u.root.getObjectByName('hull')!;
  assert.ok(new T.Box3().setFromObject(hull).max.y>u.body.position.y+.3*Math.min(u.L,u.W));
});

test('paired saws clear the chest and spin around their own hubs',()=>{
  const [a,b]=build('mantis',designs.mantis).turrets;
  assert.ok(a.pitch.position.z<0 && b.pitch.position.z>0);
  const hub=b.spin!.getWorldPosition(new T.Vector3());
  recoilRelax(b,.1);
  assert.ok(b.spin!.rotation.x>0);
  assert.ok(hub.distanceTo(b.spin!.getWorldPosition(new T.Vector3()))<1e-6);
  const idle=a.spin!.getWorldPosition(new T.Vector3());
  recoilKick(b);
  recoilRelax(b,.05);
  const cut=b.spin!.getWorldPosition(new T.Vector3());
  assert.ok(cut.x>hub.x+b.r && cut.y<hub.y-b.r*.4);
  assert.ok(idle.distanceTo(a.spin!.getWorldPosition(new T.Vector3()))<1e-6);
  // The saw should stay buried through the next damage tick. Retraction
  // only starts once the target leaves the cutter's reach.
  recoilRelax(b,b.rate-.05);
  assert.ok(cut.distanceTo(b.spin!.getWorldPosition(new T.Vector3()))<1e-6);
  recoilRelax(b,.16);
  const returning=b.spin!.getWorldPosition(new T.Vector3());
  assert.ok(returning.x>hub.x && returning.x<cut.x);
  recoilRelax(b,.16);
  assert.ok(idle.distanceTo(a.spin!.getWorldPosition(new T.Vector3()))<1e-6);
  assert.ok(hub.distanceTo(b.spin!.getWorldPosition(new T.Vector3()))<1e-6);
});

test('artillery walker slews above stationary hips and recoils on the elevated bore',()=>{
  for(const [chassis,load] of [['scorpion','spider:railgun'],['longarm','spider:howitzer']]){
    for(const far of [false,true]){
      const u=build(chassis,load,far);
      const legs=u.root.getObjectsByProperty('name','limb');
      assert.equal(legs.length,4);
      const gun=u.turrets[0];
      const [tip]=gun.muzzles;
      assert.equal(tip.parent,gun.recoil);
      const pos=()=>tip.getWorldPosition(new T.Vector3());
      const before=pos();
      const hips=legs.map(m=>m.getWorldPosition(new T.Vector3()));
      gun.yaw.rotation.y=Math.PI/2;
      gun.pitch.rotation.z=.22;
      const raised=pos();
      assert.ok(raised.y>before.y && raised.z<0);
      gun.recoil.position.x=-.18;
      assert.ok(Math.abs(pos().distanceTo(raised)-.18)<1e-5);
      legs.forEach((m,i)=>assert.deepEqual(m.getWorldPosition(new T.Vector3()),hips[i]));
      u.animate(.8,.016,1);
      assert.ok(legs.some(m=>m.rotation.z!==0));
      u.animate(0,0,0);
      for(const m of legs)assert.ok(Math.abs(new T.Box3().setFromObject(m,true).min.y)<.005);
    }
  }
});

test('Mantis cutter axles are transverse and the Monolith discharges above its cooling towers',()=>{
  for(const far of [false,true]){
    const mantis=build('mantis',designs.mantis,far);
    mantis.root.updateMatrixWorld(true);
    for(const t of mantis.turrets){
      const axis=new T.Vector3(1,0,0).transformDirection(t.spin!.matrixWorld);
      assert.ok(Math.abs(axis.z)>.99);
    }
    const fortress=build('monolith',designs.monolith,far);
    const emitter=fortress.turrets[0];
    const tip=()=>emitter.muzzles[0].getWorldPosition(new T.Vector3());
    const start=tip();
    fortress.root.updateMatrixWorld(true);
    assert.ok(start.y>new T.Box3().setFromObject(fortress.root.getObjectByName('hull')!).max.y);
    emitter.pitch.rotation.z=.3;
    assert.ok(tip().distanceTo(start)<1e-6);
  }
});

test('Monarch and Citadel batteries traverse on independent outboard bearings',()=>{
  for(const chassis of ['colossus','citadel']){
    for(const far of [true,false]){
      const u=build(chassis,designs[chassis],far);
      const tips=()=>u.turrets.map(t=>t.muzzles[0].getWorldPosition(new T.Vector3()));
      const before=tips();
      const [left,right]=u.turrets;
      assert.ok(left.yaw.position.z<-.25*u.W && right.yaw.position.z>.25*u.W);
      assert.equal(left.yaw.position.x,right.yaw.position.x);
      if(chassis==='citadel'){
        // Direct-fire cannons sit forward and below the twin main batteries.
        const [a,b]=u.turrets.slice(2);
        assert.ok(a.yaw.position.z*b.yaw.position.z<0);
        for(const t of [a,b]){
          assert.ok(t.yaw.position.x>left.yaw.position.x);
          assert.ok(t.pitch.getWorldPosition(new T.Vector3()).y<left.pitch.getWorldPosition(new T.Vector3()).y);
        }
        const flak=build(chassis,'titanlegs:annihilator,annihilator,heavyflak,heavyflak',far);
        assert.ok(flak.turrets.slice(2).every(t=>t.yaw.position.x<0));
      }
      for(const turret of u.turrets)assert.equal(turret.yaw.parent,u.body);
      left.yaw.rotation.y=.53;
      const after=tips();
      assert.ok(after[0].distanceTo(before[0])>.1);
      for(let i=1;i<after.length;i++)assert.ok(after[i].distanceTo(before[i])<1e-6);
    }
  }
});

test('Landtrain keeps both firing cars independent when the first bay is empty or loaded',()=>{
  for(const far of [false,true])for(const fore of ['', 'mortar']){
    const u=build('centipede','treads:'+fore+',mortar',far);
    assert.equal(u.turrets.length,fore?2:1);
    const rear=u.turrets.at(-1)!;
    assert.equal(rear.yaw.position.x,0);
    assert.equal(rear.yaw.parent,u.body);
    const point=()=>rear.muzzles[0].getWorldPosition(new T.Vector3());
    const initial=point();
    if(fore){
      const front=u.turrets[0];
      assert.ok(Math.abs(front.yaw.position.x-.195*u.L)<1e-6);
      front.yaw.rotation.y=1.21;
      assert.ok(initial.distanceTo(point())<1e-6);
    }
    rear.yaw.rotation.y=1.21;
    assert.ok(initial.distanceTo(point())>.1);
  }
});

test('Peregrine and Gun Carriage keep the muzzle on the traversing slide at both distances',()=>{
  for (const id of ['saucer','carriage']) for (const far of [false,true]) {
    const u=build(id,designs[id],far);
    const [gun]=u.turrets;
    const [tip]=gun.muzzles;
    const pos=()=>tip.getWorldPosition(new T.Vector3());
    const start=pos();
    gun.yaw.rotation.y=Math.PI/2;
    gun.pitch.rotation.z=.18;
    const aimed=pos();
    assert.ok(aimed.y>start.y && aimed.z<start.z,id);
    gun.recoil.position.x=-.04;
    const displacement=pos().sub(aimed);
    assert.ok(Math.abs(displacement.length()-.04)<1e-5,id);
    assert.ok(displacement.y<0 && displacement.z>0,id);
  }
});

test('Bastion and Warhulk respect rear equipment and return to the forward bearing',()=>{
  for(const id of ['bastion','goliath'])for(const far of [false,true]){
    const u=build(id,id==='bastion'?'treads:twin120,twin120':designs[id],far);
    const [gun]=u.turrets;
    const {x,y,z}=gun.yaw.position;
    const aim=(angle:number)=>aimTurret(gun,x+Math.cos(angle),z+Math.sin(angle),1);
    const root=u.root.getObjectByName('hull')!;
    const deck=new T.Box3().setFromObject(root,true);
    for(const sign of [1,-1]){
      aim(sign*Math.PI);
      if (gun.sweep) {
        assert.equal(gun.yaw.position.y,y);
        assert.ok(Math.abs(gun.yaw.rotation.y)<Math.PI);
        assert.ok(gun.sweep.some(stop=>Math.abs(stop+gun.yaw.rotation.y)<1e-6));
      } else {
        const tip=gun.muzzles[0].getWorldPosition(new T.Vector3());
        assert.ok(tip.y>deck.max.y,id+' rear clearance '+tip.y+' vs '+deck.max.y);
      }
      aim(0);
      assert.equal(gun.yaw.position.y,y);
    }
  }
});

test('Warlord turns its armored torso and both cannons without moving the feet',()=>{
  const u=build('warlord',designs.warlord);
  const [gun,other]=u.turrets;
  const hull=u.root.getObjectByName('hull')!;
  const feet=u.root.getObjectsByProperty('name','limb');
  assert.equal(feet.length,2);
  u.root.updateMatrixWorld(true);
  const before=feet.map(f=>f.matrixWorld.clone());
  const rest=hull.matrixWorld.clone();
  aimTurret(gun,0,1,1);
  u.animate(1,.016,0);
  u.root.updateMatrixWorld(true);
  assert.ok(!hull.matrixWorld.equals(rest));
  assert.equal(other.yaw.parent,gun.yaw);
  feet.forEach((f,i)=>assert.ok(f.matrixWorld.equals(before[i])));
});

test('Strider yaws the two caged launchers with its torso and reloads on separate rails',()=>{
  for(const far of [false,true]){
    const u=build('strider',designs.strider,far);
    const [a,b]=u.turrets;
    assert.ok(a.ammo && b.ammo && a.ammo!==b.ammo);
    for(const pod of [a,b]){
      assert.equal(pod.muzzles.length,8);
      assert.equal(new Set(pod.muzzles.map(m=>[m.position.y,m.position.z].join(','))).size,8);
      for(const tip of pod.muzzles) {
        assert.ok(Math.abs(tip.position.y)>0 && Math.abs(tip.position.z)>0);
      }
    }
    assert.equal(u.root.getObjectByName('hull')!.parent,a.yaw);
    const point=(gun:typeof a)=>gun.muzzles[0].getWorldPosition(new T.Vector3());
    const distance=point(a).distanceTo(point(b));
    assert.ok(distance>.5*u.W);
    aimTurret(a,-1,1,1);
    assert.ok(Math.abs(point(a).distanceTo(point(b))-distance)<1e-5);
    const other=point(b);
    a.ammo.visible=false;
    assert.equal(b.ammo.visible,true);
    assert.deepEqual(point(b),other);
  }
});

test('every Strider bore clears the shoulder pins and head when training forward and aft',()=>{
  for(const load of ['atgm','laser','sam','guidedrocket','atgm,atgm','laser,laser','guidedrocket,guidedrocket']){
    for(const far of [true,false]){
      const u=build('strider','legs:'+load,far);
      const surfaces=[u.root.getObjectByName('hull')!,u.root.getObjectByName('bearing0')!];
      u.root.updateMatrixWorld(true);
      // Cast both ways through each stub axle. A narrow launcher can
      // have a perfectly clear bore yet hang free between the cheeks.
      for(const [i,t] of u.turrets.entries())for(const side of [-1,1]){
        const receiver=u.root.getObjectByName(i+'receiver')!;
        const pin=t.pitch.getWorldPosition(new T.Vector3());
        const axis=new T.Vector3(0,0,side).transformDirection(t.pitch.matrixWorld);
        const inner=new T.Raycaster(pin,axis).intersectObject(surfaces[1])[0];
        const out=pin.clone().addScaledVector(axis,.38);
        const outer=new T.Raycaster(out,axis.negate()).intersectObject(receiver)[0];
        assert.ok(inner && outer && inner.distance+outer.distance<.38,load+' unseated axle '+i+' '+side);
      }
      for(const x of [3,-15]){
        const target=new T.Vector3(x,.42,0);
        for(const t of u.turrets){
          layGun(t,t.yaw.parent!.matrixWorld,target,0);
          t.yaw.updateMatrixWorld(true);
          for(const m of t.muzzles){
            const axis=new T.Vector3(1,0,0).transformDirection(m.matrixWorld);
            const start=m.getWorldPosition(new T.Vector3()).addScaledVector(axis,-m.position.x);
            const hit=new T.Raycaster(start,axis).intersectObjects(surfaces,true)[0];
            assert.ok(!hit,load+' at '+x+' intersects '+hit?.object.name);
          }
        }
      }
    }
  }
});

test('Warlord keeps a planted foot through forward and lateral strides',()=>{
  for(const far of [false,true]){
    const u=build('warlord',designs.warlord,far)
    const feet=u.root.getObjectsByProperty('name','limb')
    for(const dir of [0,Math.PI/4,Math.PI/2,Math.PI]){
      for(let i=0;i<16;i++){
        u.animate(i/16,.016,1,dir)
        u.root.updateMatrixWorld(true)
        const heights=feet.map(f=>new T.Box3().setFromObject(f,true).min.y)
        assert.ok(Math.abs(Math.min(...heights))<.0001,heights.join(','))
      }
    }
  }
})

test('mobile artillery rests on running gear alone, with the Carriage supported on its wheels and both track returns',()=>{
  for(const far of [false,true]){
    for(const id of ['longarm','siegeplat','carriage']){
      const u=build(id,designs[id],far)
      u.root.updateMatrixWorld(true)
      const hull=u.root.getObjectByName('hull')!
      const gear=u.root.getObjectByName('gear') as T.Mesh
      const bounds=(part:T.Object3D)=>new T.Box3().setFromObject(part,true)
      assert.ok(Math.abs(bounds(gear).min.y)<.001,id)
      assert.ok(bounds(hull).min.y>u.W*.04,id+' has hull hardware dragging on the ground')
      if(id!=='carriage')continue
      const point=new T.Vector3()
      const positions=gear.geometry.attributes.position
      const contacts=new Set<string>()
      for(let i=0;i<positions.count;i++){
        point.fromBufferAttribute(positions,i).applyMatrix4(gear.matrixWorld)
        if(point.y>.004*u.W)continue
        const axle=point.x<-.19*u.L?'rear':point.x>.15*u.L?'front':'middle'
        contacts.add(axle+Math.sign(point.z))
      }
      assert.equal(contacts.size,6)
      assert.equal(u.turrets[0].yaw.position.x,-.146*u.L)
    }
  }
})

test('light bipeds plant a level sole and maintain link lengths during strafes and reversals',()=>{
  for(const id of ['raider','hunter','strider','mantis'])for(const far of [false,true]){
    const u=build(id,designs[id],far)
    const [hips,knees,feet]=['limb','knee','boot'].map(n=>u.root.getObjectsByProperty('name',n))
    assert.equal(feet.length,2)
    const length=hips[0].position.distanceTo(knees[0].position)
    for(const dir of [0,Math.PI/4,Math.PI/2,Math.PI,-Math.PI/2])for(let i=0;i<16;i++){
      u.animate(i/16,.016,1,dir)
      u.root.updateMatrixWorld(true)
      const ground=feet.map((f,j)=>{
        assert.ok(Math.abs(hips[j].position.distanceTo(knees[j].position)-length)<1e-5,id)
        assert.ok(Math.abs(knees[j].position.distanceTo(f.position)-length)<1e-5,id)
        assert.equal(f.rotation.x,0)
        assert.equal(f.rotation.z,0)
        return new T.Box3().setFromObject(f,true).min.y
      })
      assert.ok(Math.abs(Math.min(...ground))<.0001,id+' '+ground)
    }
  }
})

test('Citadel clears adjacent batteries in forward fire at both detail levels',()=>{
  for(const far of [true,false]){
    const u=build('citadel',designs.citadel,far);
    u.root.updateMatrixWorld(true);
    const front=new T.Vector3(1,0,0);
    for(const [index,t] of u.turrets.entries()){
      const obstructions=u.turrets.filter(other=>other!==t).map(other=>other.yaw as T.Object3D);
      obstructions.push(u.root.getObjectByName('hull')!);
      for(const tip of t.muzzles){
        const ray=new T.Raycaster(tip.getWorldPosition(new T.Vector3()),front);
        const hit=ray.intersectObjects(obstructions,true)[0];
        assert.ok(!hit,'Citadel mount '+index+' obstructed by '+hit?.object.name);
      }
    }
  }
});

test('Landtrain forward launches clear the pilot, both gun cars and the tenders in a turn',()=>{
  // The last two cars are supply bays. Trace the flight tangent from
  // every live aperture at release, including the low row of the MLRS.
  const batteries=['mortar','barrage','mlrs'];
  for(const a of batteries)for(const b of batteries)for(const far of [true,false]){
    const mods=[a,b].map(id=>MODULES.find(m=>m.id===id)!);
    const u=build('centipede','treads:'+a+','+b,far);
    assert.equal(u.turrets.length,2);
    u.root.scale.setScalar(foundryScale(u.S));
    const meshes:T.Mesh[]=[];
    u.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)});
    const parts=solidsFor(u,meshes);
    for(const steer of [-.136,0,.136]){
      u.animate(0,.05,1,steer);
      u.root.updateMatrixWorld(true);
      for(const r of [Math.max(...mods.map(m=>m.minRange??0)),10,14]){
        const aim=new T.Vector3(r,.42,0);
        for(const [i,t] of u.turrets.entries()){
          t.pitch.rotation.z=mods[i].projectile==='rocket'?rocketPitch(r):artilleryPitch(mods[i],r);
          layGun(t,t.yaw.parent!.matrixWorld,aim,0,true);
          t.yaw.updateMatrixWorld(true);
        }
        for(const [i,t] of u.turrets.entries())for(const j of t.muzzles.keys()){
          assert.equal(obstruction(parts,undefined,i,t,j,aim,true),null,[a,b,far,steer,r,i,j].join('/'));
        }
      }
    }
  }
});

test('giants plant feet through diagonal strides and recover continuously',()=>{
  for(const id of ['arachne','broodmother','lance','monolith','titan'])for(const far of [false,true]){
    const spider=id==='arachne'||id==='broodmother'
    const u=build(id,spider?designs[id]:'titanlegs:'+designs[id].split(':')[1],far)
    const feet=u.root.getObjectsByProperty('name',spider?'shoe':'limb')
    const pace=id==='broodmother'?matriarchPace(Math.min(u.W/11.7,u.L/9.7)):spider?1.3:1
    assert.equal(feet.length,spider?4:2)
    for(const dir of [0,.84,Math.PI/2]){
      let prev:T.Vector3[]=[]
      for(let i=0;i<=32;i++){
        u.animate(i/(32*pace),.016,1,dir)
        u.root.updateMatrixWorld(true)
        const heights=feet.map(f=>new T.Box3().setFromObject(f,true).min.y)
        assert.ok(Math.abs(Math.min(...heights))<.0001,id+' '+heights.join(','))
        const points=feet.map(f=>f.getWorldPosition(new T.Vector3()))
        if(i)points.forEach((p,j)=>assert.ok(p.distanceTo(prev[j])<.32,id+' step '+i))
        if(spider&&i>0&&i<=16){
          const cycle=3.2*(.14+.17*u.S)/pace/foundryScale(u.S)
          const delta=points[0].clone().sub(prev[0])
          assert.ok(delta.distanceTo(new T.Vector3(-Math.cos(dir),0,-Math.sin(dir)).multiplyScalar(cycle/32))<.0001,id+' planted pad slipped')
        }
        prev=points
      }
    }
  }
})

test('heavy walker rocker sits on isolated heel and staggered rubber forefoot pads at both detail levels',()=>{
  for(const model of ['lance','monolith','titan','warlord']){
    let closeFloor=0;
    for(const far of [false,true]){
      const gear=runningGear('legs',0,far,model);
      gear.updateMatrixWorld(true);
      const legs=gear.getObjectsByProperty('name','limb');
      assert.equal(legs.length,2,model);
      for(const leg of legs){
        const bottom=new T.Box3().setFromObject(leg,true).min.y;
        if(far)assert.ok(Math.abs(bottom-closeFloor)<1e-6,model+' changed ride height');
        else closeFloor=bottom;
        const pads:T.Box3[]=[];
        leg.traverse(part=>{
          if(!(part instanceof T.Mesh))return;
          const bounds=new T.Box3().setFromObject(part,true);
          if(bounds.min.y>bottom+.00001)return;
          assert.equal(part.name,'rubber',model+' rests on bare metal');
          pads.push(bounds);
        });
        pads.sort((a,b)=>a.max.x-b.max.x);
        assert.ok(pads.length>=3,model);
        assert.ok(pads[0].max.x+.02<Math.min(...pads.slice(1).map(p=>p.min.x)),model+' needs heel clearance');
        const [a,b]=pads.slice(-2);
        assert.ok(a.max.z<b.min.z||b.max.z<a.min.z,model+' toe carriers overlap');
        assert.ok(b.max.x-a.max.x>.01,model+' leading edges must be staggered');
      }
    }
  }
});

test('Matriarch keeps the 240 mm bore on the slide and the defense gun on an independent axis',()=>{
  for(const far of [true,false]){
    for(const aux of ['cannon','heavyflak']){
      const u=build('broodmother','spider:siege240,'+aux,far)
      const [main,defense]=u.turrets
      const tube=main.muzzles[0]
      assert.equal(tube.parent,main.recoil)
      assert.equal(main.shot,'shell')
      assert.equal(u.root.getObjectsByProperty('name','shoe').length,4)
      const point=(p:T.Object3D)=>p.getWorldPosition(new T.Vector3())
      const m0=point(tube),pivot=point(main.pitch),second=point(defense.pitch)
      assert.ok(aux==='cannon'?second.y<pivot.y:second.y>pivot.y)
      defense.yaw.rotation.y=.47
      assert.ok(m0.distanceTo(point(tube))<1e-6)
      recoilKick(main)
      recoilRelax(main,.046)
      const setback=m0.x-point(tube).x
      assert.ok(setback>.09 && setback<.4)
      recoilRelax(main,1)
      assert.ok(m0.distanceTo(point(tube))<1e-6)
    }
  }
})
