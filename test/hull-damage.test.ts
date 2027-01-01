import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoxGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { DT, type BurnSite } from '../src/shared/sim/types.ts';
import { ArmorSocket } from '../src/client/render3d/statusPatch.ts';
import { HullDamage, HullFires } from '../src/client/render3d/hullDamage.ts';
import { arrivingPlate, exposedPlate, PlateTarget } from '../src/client/render3d/plateTarget.ts';
import type { Rig } from '../src/client/render3d/units-adapter.ts';

function setup(){
  const root=new Group();
  const part=(x:number,y:number,z:number)=>{
    const m=new Mesh(new BoxGeometry(1,2,1),new MeshStandardMaterial());
    m.position.set(x,y,z);
    root.add(m);
    return m;
  };
  const right=part(1,1,2), left=part(1,1,-2), turret=part(2,3,2);
  const meshes=[right,left,turret];
  root.updateMatrixWorld(true);
  const rig={root,L:6,W:6,S:4,tpl:{solids:{meshes,owner:[-1,-1,0]}},
    meshMatrix(i:number,out:Matrix4){out.copy(meshes[i].matrixWorld);}
  } as unknown as Rig;
  const site=(id:number,src:number,z:number):BurnSite=>({
    moduleId:'flamer',src,mount:0,tick:1,id,until:22,parcel:101+id,x:1.5,y:z,aimHeight:1,ground:false
  });
  const a=site(1,0,2),b=site(2,4,-2);
  const fires=new HullFires(), damage=new HullDamage(), plumes:Vector3[]=[];
  const fx={lod:1,burning(x:number,y:number,z:number){plumes.push(new Vector3(x,y,z));}};
  function pose(tick:number,sites:BurnSite[]){
    plumes.length=0;
    fires.update(rig,sites,1,tick,1/60,fx,damage,tick*DT);
    damage.pose(rig,tick*DT);
  }
  return {rig,root,right,left,turret,a,b,fires,damage,plumes,pose};
}

test('crossfire keeps independent hot metal, nozzles and fuel on moving legs',()=>{
  const {rig,root,right,a,b,fires,damage,plumes,pose}=setup();
  const fromRight=exposedPlate(rig,new Vector3(8,1,2))!;
  const fromLeft=exposedPlate(rig,new Vector3(8,1,-2))!;
  fires.arrive(b.parcel!,undefined,fromLeft);
  fires.arrive(a.parcel!,undefined,fromRight);
  pose(2,[a,b]);
  assert.equal(plumes.length,2);
  assert.equal(damage.marks.length,2);
  const r=fires.feed(0,2)!,l=fires.feed(64,2)!;
  assert.equal(r.mesh,0);
  assert.equal(l.mesh,1);
  assert.equal(fires.feed(0,5),r);
  assert.equal(fires.feed(0,6),undefined);
  const rLocal=right.worldToLocal(r.point.clone());
  right.position.y+=1.5;
  right.rotation.z=.63;
  root.rotation.y=1.3;
  root.position.set(53,2,41);
  root.updateMatrixWorld(true);
  pose(10,[a,b]);
  const after=right.localToWorld(rLocal);
  assert.ok(after.distanceTo(r.point)<1e-6);
  assert.ok(after.distanceTo(damage.marks.find(m=>m.mesh===0)!.point)<1e-6);
  pose(22,[]);
  assert.equal(fires.sites.size,0);
  assert.equal(damage.marks.length,2);
  assert.ok(damage.marks.every(m=>m.heat<.1 && m.strength===1));
  damage.pose(rig,28);
  assert.ok(damage.marks.every(m=>m.strength<.5 && m.strength>0));
  assert.equal(damage.pose(rig,31).length,0);
});

test('a switch of limb does not drag the old flame to the new contact or refresh its timer',()=>{
  const {rig,a,fires,damage,pose}=setup();
  fires.arrive(a.parcel!,undefined,exposedPlate(rig,new Vector3(8,1,2)));
  pose(2,[a]);
  const old=fires.feed(0,2)!;
  // The simulation updates the same site in place.
  a.tick=7;a.until=28;a.parcel=109;
  fires.arrive(a.parcel,undefined,exposedPlate(rig,new Vector3(8,1,-2)));
  pose(8,[a]);
  assert.equal(old.mesh,0);
  assert.equal(fires.feed(0,8)?.mesh,1);
  assert.equal(fires.sites.size,2);
  assert.equal(damage.marks.length,2);
  pose(22,[a]);
  assert.equal(fires.sites.size,1);
  assert.equal(fires.sites.get(a.id)?.patch.mesh,1);
});

test('a direct hit seen after a camera cut replaces the estimated plume without a ghost scar',()=>{
  const {rig,a,fires,damage,pose,plumes}=setup();
  fires.arrive(a.parcel!,undefined,exposedPlate(rig,new Vector3(8,1,-2)));
  fires.skip();
  pose(2,[a]);
  assert.equal(plumes.length,1);
  assert.equal(fires.sites.get(a.id)?.patch.mesh,0);
  assert.equal(damage.marks.length,0);
  a.tick=3;a.until=24;a.parcel=108;
  fires.arrive(a.parcel,undefined,exposedPlate(rig,new Vector3(8,1,-2)));
  pose(4,[a]);
  assert.equal(fires.sites.size,1);
  assert.equal(fires.feed(0,4)?.mesh,1);
  assert.deepEqual(damage.marks.map(m=>m.mesh),[1]);
});

test('a late arrival corrects a nearby estimate even for the same parcel',()=>{
  const {rig,a,fires,damage,pose}=setup();
  pose(2,[a]);
  const observed=exposedPlate(rig,new Vector3(8,1,2.2))!;
  fires.arrive(a.parcel!,undefined,observed);
  pose(2,[a]);
  assert.equal(fires.sites.size,1);
  assert.ok(fires.feed(0,2)!.point.distanceTo(observed.point)<1e-6);
  assert.equal(damage.marks.length,1);
  assert.ok(damage.marks[0].point.distanceTo(observed.point)<1e-6);
});

test('unseen fuel cannot renew an old limb or revive its expired flame for a frame',()=>{
  const {rig,a,fires,damage,pose,plumes}=setup();
  fires.arrive(a.parcel!,undefined,exposedPlate(rig,new Vector3(8,1,2)));
  pose(2,[a]);
  a.tick=7;a.until=28;a.parcel=111;
  pose(8,[a]);
  assert.equal(damage.marks[0].touched,2*DT);
  a.tick=21;a.until=42;a.parcel=120;
  fires.arrive(a.parcel,undefined,exposedPlate(rig,new Vector3(8,1,-2)));
  pose(22,[a]);
  assert.equal(fires.sites.size,1);
  assert.equal(plumes.length,1);
  assert.deepEqual(damage.marks.map(m=>m.mesh),[1,0]);
});

test('ground fire and indirect splash leave real marks without a direct parcel',()=>{
  const {a,b,fires,damage,pose}=setup();
  const ground={...a,ground:true,src:undefined,mount:undefined,parcel:undefined};
  const splash={...b,src:undefined,mount:undefined,parcel:undefined};
  pose(2,[ground,splash]);
  assert.equal(fires.sites.size,2);
  assert.deepEqual(damage.marks.map(m=>m.mesh),[1,0]);
});

test('two jets sharing a panel retain both feeds and draw one plume',()=>{
  const {rig,a,b,fires,damage,pose,plumes}=setup();
  for(const site of [a,b])fires.arrive(site.parcel!,undefined,exposedPlate(rig,new Vector3(8,1,2)));
  pose(2,[a,b]);
  assert.equal(fires.sites.size,2);
  assert.ok(fires.feed(0,2) && fires.feed(64,2));
  assert.equal(plumes.length,1);
  assert.equal(damage.marks.length,1);
});

test('a gun locks onto an exposed leg and a different gun crossing the ray can intercept',()=>{
  const {rig,root,turret}=setup(), from=new Vector3(8,1,2);
  const lock=new PlateTarget(), first=lock.track(2,rig,from,2)!;
  assert.equal(first.mesh,0);
  assert.equal(lock.track(2,rig,from,3),first);
  turret.position.y=1;
  root.updateMatrixWorld(true);
  assert.equal(lock.track(2,rig,from,9)?.mesh,2);
  assert.equal(first.mesh,0);
  turret.position.y=3;
  root.updateMatrixWorld(true);
  const shot={px:5,py:2.35,lastH:1,dx:-1,dy:0,dz:0};
  const landed=arrivingPlate(rig,first,shot);
  assert.ok(landed.point.distanceTo(new Vector3(1.5,1,2.35))<1e-6);
  assert.ok(first.point.distanceTo(new Vector3(1.5,1,2))<1e-6);
  assert.equal(arrivingPlate(rig,first,{...shot,py:-6}),first);
});

test('scars are bounded, refresh only nearby marks and do not leak through a rewind',()=>{
  const {rig,damage}=setup();
  for(let i=0;i<18;i++){
    const mark=new ArmorSocket();
    mark.near(rig,new Vector3(2,.1+i*.1,2));
    damage.strike(rig,mark,i*.2,.08);
  }
  assert.equal(damage.marks.length,12);
  const old=damage.marks[4];
  damage.strike(rig,old,3.6,.1,true);
  assert.equal(damage.marks[0],old);
  assert.ok(old.burn);
  assert.equal(damage.marks.length,12);
  assert.equal(damage.pose(rig,0).length,0);
});

test('a fresh etch stays on the moving panel and dries separately from older heat damage',()=>{
  const {rig,right,damage}=setup();
  const plate={mesh:0,point:new Vector3(1.5,1,2)};
  damage.strike(rig,plate,1,.21,true);
  damage.strike(rig,plate,2,.26,'etch');
  damage.strike(rig,plate,2.25,.31,'etch');
  const [etch,old]=damage.pose(rig,2.25);
  assert.equal(damage.marks.length,2);
  assert.ok(etch.etched && !etch.burn && etch.heat===1);
  assert.ok(!old.etched && old.burn && old.heat<.06);
  assert.equal(etch.radius,.31);
  right.position.z+=.8;
  right.updateMatrixWorld(true);
  damage.pose(rig,3.75);
  assert.ok(etch.point.distanceTo(new Vector3(1.5,1,2.8))<1e-6);
  assert.ok(etch.heat<.01 && etch.strength===1);
  damage.pose(rig,6.25);
  assert.equal(etch.strength,.5);
  damage.pose(rig,7.26);
  assert.equal(damage.marks.length,1);
  assert.equal(damage.marks[0],old);
});
