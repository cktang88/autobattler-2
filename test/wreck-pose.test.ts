import type { Mesh, InstancedMesh } from 'three';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const ctx2d: unknown = new Proxy({}, {
  get(_t, k) {
    if (k === 'getImageData') return (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) });
    if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => ({ addColorStop() {} });
    if (k === 'measureText') return () => ({ width: 10 });
    return () => {};
  },
  set() { return true; },
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d }) };

const THREE = await import('three');
const { UnitLayer } = await import('../src/client/render3d/units-adapter.ts');
import type { Design } from '../src/shared/types.ts';
import { setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { cripple, updateWreck } from '../src/client/render3d/wreckPose.ts';
import { WreckHardware } from '../src/client/render3d/wreckHardware.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { AirframeContact } from '../src/client/render3d/airframeContact.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';
import { exposedPlate } from '../src/client/render3d/plateTarget.ts';
import { nearestPlate } from '../src/client/render3d/bore-clearance.ts';
import { FieldSurface } from '../src/client/render3d/fieldSurface.ts';
import { STANDARD_FIELD } from '../src/shared/grid.ts';
import { gravity } from '../src/shared/sim/artillery.ts';

setFoundryEnabled(true);
const layer = new UnitLayer();
const tank: Design = { id: 'tank', name: 'tank', chassis: 'warden', mobility: 'treads', mounts: ['twin120', null] };

test('the final shot chooses which side fails and which face receives the scar', () => {
  const a = layer.acquire(tank, 0), b = layer.acquire(tank, 0);
  const left = cripple(a, 4, 12.5, 105.5, Math.PI/2, 1, 'kinetic', Math.PI, 0, false);
  const right = cripple(b, 4, 12.5, 105.5, Math.PI/2, 1, 'energy', 0, 0, false);
  assert.equal(left.side, -right.side);
  assert.ok(left.x > 12.5 && right.x < 12.5);
  assert.ok(left.tread && !right.tread);
  assert.equal(left.lifts.length + right.lifts.length, 0);
  const heat = updateWreck(b, right, 0);
  assert.equal(heat, 1);
  assert.equal(Math.floor(Math.fround(b.tr)/65536), 5); // energy, level 1
  assert.ok(Math.abs((Math.fround(b.tr)%65536)/256-64 - right.x) < .002);
  assert.ok(Math.abs((Math.fround(b.tg)%65536)/256-64 - right.z) < .002);
  assert.equal(Math.fround(b.tb)%256, 255);
  assert.ok(updateWreck(b, right, 1) < heat);
  assert.equal(updateWreck(b, right, 25), 0);
  assert.equal(Math.fround(b.tb)%256, 0);
  layer.release(a); layer.release(b);
});

test('the whole exploded mount arcs, settles on its metalwork, and resets on reuse', () => {
  const a = layer.acquire(tank, 0), b = layer.acquire(tank, 0);
  a.update(0);
  const rest = a.all[0].yaw.matrixWorld.clone();
  const blast = cripple(a, 8, 0, 0, .7, 1, 'explosive', 1, 0, false);
  const cold = cripple(b, 8, 0, 0, .7, 1, 'explosive', 1, 0, true);
  assert.equal(blast.lifts.length, 1);
  assert.equal(cold.lifts.length, 0);
  assert.ok(blast.opening && cold.opening?.equals(blast.opening));
  const node = blast.lifts[0].node;
  updateWreck(a, blast, 0);
  const y0 = node.matrixWorld.elements[13];
  updateWreck(a, blast, .32);
  assert.ok(node.matrixWorld.elements[13] > y0);
  updateWreck(a, blast, 1);
  assert.equal(blast.lifts.length, 0);
  const src = a.tpl.unit.turrets[0].yaw;
  const metal: number[] = [];
  src.traverse(o => {
    const i = a.tpl.meshes.indexOf(o as Mesh);
    if (i < 0) return;
    const pos = a.tpl.meshes[i].geometry.attributes.position;
    const m = new THREE.Matrix4(), p = new THREE.Vector3();
    a.meshMatrix(i,m);
    for (let j=0;j<pos.count;j++) metal.push(p.fromBufferAttribute(pos,j).applyMatrix4(m).y);
  });
  metal.sort((a,b)=>a-b);
  const base = metal[Math.floor(metal.length*.015)];
  assert.ok(base < .018 && base > -.072, 'armor, excluding antennas, rests at ground level ' + base);
  assert.deepEqual(node.matrixWorld.elements, b.all[0].yaw.matrixWorld.elements);

  const hardware = new WreckHardware();
  for(let i=0;i<100;i++) hardware.add(blast);
  hardware.end();
  for(const m of hardware.group.children) assert.equal((m as InstancedMesh).count, 80);
  hardware.reset(); hardware.end();
  for(const m of hardware.group.children) assert.ok(!m.visible);
  hardware.dispose();
  layer.release(a);
  const fresh = layer.acquire(tank,0); fresh.update(0);
  assert.equal(fresh, a);
  assert.deepEqual(fresh.all[0].yaw.matrixWorld.elements,rest.elements);
  layer.release(fresh); layer.release(b);
});

test('the Warlord keeps its torso and coupled shoulder weapons on the collapsed hips', () => {
  const d: Design = { id: 'colossus', name: 'Warlord', chassis: 'warlord', mobility: 'titanlegs', mounts: ['cannon','cannon'] };
  const walker = layer.acquire(d, 1);
  walker.update(0);
  const damage = cripple(walker, 96, 48, 47, .3, 2, 'explosive', -.93, 0, false);
  assert.equal(damage.opening, undefined);
  assert.equal(damage.lifts.length, 0);
  assert.equal(damage.tread, undefined);
  assert.ok(walker.root.position.y < -.25 * walker.height);
  assert.ok(Math.abs(walker.all[0].yaw.rotation.x) > .4);
  layer.release(walker);
});

function fatalContact(design:Design, flying:boolean, early=false) {
  const rig=layer.acquire(design,1);
  rig.root.position.set(48,flying?2:0,31);
  rig.update(0);
  const victim={id:1,x:48,y:31,angle:0,side:1,design,alive:false};
  const byId=new Map([[1,victim]]);
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    bu:new Map([[1,{rig,posed:true,airVX:-3,airVZ:0}]]), prevU:new Map([[1,{x:48,y:early?31:30.9}]]), curU:new Map(),
    prevTick:1,curTick:2,rt:2,tickRate:20,time:1,alpha:1,fallers:[],wrecks:[],
    cam:{k:70},offscreen:()=>false,paintOf:()=>[1,1,1],
    fx:{lod:0,cutThrough(){},warheadHit(){},scorchMark(){}},
    layer:{submit(){},release:(r:typeof rig)=>layer.release(r)},
    wreckHardware:{reset(){},end(){}},
  });
  const from=new THREE.Vector3(46,rig.height*.85,45);
  const plate=flying?undefined:exposedPlate(rig,from);
  const contact=view.armorContact({x:48,y:32,target:1},byId,'annihilator',undefined,plate);
  const intercepted=view.armorContact({x:48,y:32,target:1},byId,'laser',undefined,undefined,true);
  const initial=plate?.point.clone();
  view.handleEvent({t:'death',unit:1,x:48,y:31,size:rig.S,flying,moduleId:'annihilator',kind:'energy',wreck:0},byId);
  assert.equal(intercepted(from),null);
  const hit=()=>contact(from)?.clone();
  const attached=()=>{
    const point=hit(), closest=new THREE.Vector3();
    assert.ok(point);
    assert.ok(nearestPlate(rig.tpl.solids,rig,point,closest)>=0);
    assert.ok(closest.distanceTo(point)<1e-4);
    return point;
  };
  return {rig,view,hit,attached,initial};
}

test('a cutter stays on one Warlord plate from first contact through the killing tick',()=>{
  const target=layer.acquire({id:'w',name:'w',chassis:'warlord',mobility:'titanlegs',mounts:[null,'cannon','cannon',null]},1);
  const source=layer.acquire({id:'a',name:'a',chassis:'titan',mobility:'titanlegs',mounts:['annihilator',null,null,null,null]},0);
  source.root.position.set(30,0,31);
  target.root.position.set(48,0,31);
  source.update(0); target.update(0);
  const victim={id:1,x:48,y:31,alive:true,leap:0,stats:{size:3},maxHp:1350};
  const byId=new Map([[0,{...victim,id:0,x:30}],[1,victim]]);
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    bu:new Map([[0,{rig:source,posed:true}],[1,{rig:target,posed:true}]]),
    cam:{k:36}, time:1, rt:2, curTick:2, alpha:1, prevU:new Map(), curU:new Map(),
    shotFrom:new Map(),lastBarrel:new Map(),afterPose:[],fx:{beam(){}},
  });
  const shot={t:'beam',moduleId:'annihilator',x1:30,y1:31,x2:48,y2:31,
    target:1,side:0,unit:0,mount:0,energy:60};
  view.handleEvent(shot,byId);
  const emitter=view.bu.get(0), site=emitter.fireLines[0].terminal;
  assert.ok(site && site.mesh>=0);
  for(const run of view.afterPose)run();
  assert.equal(target.scars?.length,1);
  assert.equal(target.scars[0].mesh,site.mesh);
  const initial=site.point.clone();
  target.root.position.z+=.2;
  target.update(0);
  victim.alive=false;
  view.handleEvent(shot,byId);
  const end=emitter.fireLines[0];
  assert.equal(end.terminal,site);
  assert.ok(end.point.distanceTo(initial.setZ(initial.z+.2))<1e-6);
  assert.ok(view.bu.get(1).breach.point.distanceTo(end.point)<1e-6);
  layer.release(source);
  layer.release(target);
});

test('linked beams pose the recipient first and reciprocal fire advances each rig once',()=>{
  const byId=new Map([0,1].map(id=>[id,{id,alive:true}]));
  const order:number[]=[];
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    posePass:1,time:1,
    bu:new Map([0,1].map(id=>[id,{fireLines:[{terminal:{},until:2,target:1-id}]}])),
    poseUnit(u:{id:number}){order.push(u.id);},
  });
  for(const u of byId.values())view.poseLinked(u,1/60,byId);
  assert.deepEqual(order,[1,0]);
  view.posePass++;
  view.time=3;
  for(const u of byId.values())view.poseLinked(u,1/60,byId);
  assert.deepEqual(order,[1,0,0,1]);
});

test('the initial blast and delayed magazines follow a collapsing walker instead of flashing at its feet',()=>{
  for(const chassis of ['warlord','titan']){
    const rig=layer.acquire({id:chassis,name:chassis,chassis,mobility:'titanlegs',
      mounts:chassis==='warlord'?[null,'cannon','cannon',null]:['annihilator',null,null,null,null]},1);
    rig.root.position.set(48,0,31);
    rig.update(0);
    const entries:number[]=[], later:{t:number;fn:()=>void}[]=[], jolts:number[]=[];
    const fx=Object.assign(Object.create(Fx3D.prototype),{
      later,time:0,lodN:Math.round,heat:{at:()=>0},scorchMark(){},
      explosion(...args:any[]){entries.push(args[9].y);},
    });
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      bu:new Map([[1,{rig,posed:true}]]),time:1,rt:20,fx,wrecks:[],cam:{k:70},
      shake:{add(_x:number,_z:number,_power:number,delay:number){jolts.push(delay);}},
      offscreen:()=>false,paintOf:()=>[1,1,1],
    });
    view.handleEvent({t:'death',unit:1,x:48,y:31,size:rig.S,flying:false,moduleId:'cannon',kind:'kinetic',wreck:1},
      new Map([[1,{angle:0,side:1}]]));
    const [wreck]=view.wrecks;
    assert.equal(view.wrecks.length,1);
    assert.ok(wreck.charge.mesh>=0 && wreck.damage.collapse);
    assert.equal(entries.length,1);
    assert.ok(entries[0]>rig.height*.5);
    assert.ok(later.length>=2);
    assert.deepEqual(jolts,rig.S>=4 ? [Math.max(...later.map(e=>e.t))] : []);
    if(rig.S>=4){
      const {landAt}=wreck.damage;
      assert.ok(landAt>1.3);
      assert.ok(later.slice(0,-1).every(e=>e.t<landAt-.22));
      assert.ok(jolts[0]>landAt+.18 && jolts[0]<landAt+.3);
    }
    let previous=0;
    for(const {t,fn} of later.sort((a,b)=>a.t-b.t)){
      updateWreck(rig,wreck.damage,t-previous);
      previous=t;
      fn();
      assert.equal(entries.at(-1),Math.max(.15,wreck.charge.pose(rig).y));
    }
    assert.ok(entries.at(-1)!<entries[0]-.1);
    layer.release(rig);
  }
});

test('a lethal cutter stays on the collapsing plate and lets go before pooled reuse',()=>{
  const design:Design={id:'w',name:'Warlord',chassis:'warlord',mobility:'titanlegs',mounts:['cannon','cannon']};
  const {rig,view,hit,attached,initial}=fatalContact(design,false);
  const damage=view.wrecks[0].damage;
  assert.ok(damage.collapse);
  updateWreck(rig,damage,.04);
  assert.ok(initial && attached().distanceTo(initial)<1e-5);
  updateWreck(rig,damage,.28);
  const intermediate=attached();
  assert.ok(initial.distanceTo(intermediate)>.1);
  updateWreck(rig,damage,.8);
  assert.ok(intermediate.distanceTo(attached())>.1);
  assert.equal(damage.collapse,undefined);
  const cold=layer.acquire(design,1);
  cold.root.position.set(48,0,31);
  cold.update(0);
  cripple(cold,1,48,31,0,0,'energy',undefined,0,true);
  assert.deepEqual(rig.root.matrix.elements,cold.root.matrix.elements);
  assert.deepEqual(rig.all[0].yaw.matrixWorld.elements,cold.all[0].yaw.matrixWorld.elements);
  layer.release(cold);
  view.wreckLife_=0;
  view.syncWrecks(.02);
  const next=layer.acquire(design,1);
  assert.equal(next,rig);
  assert.equal(hit(),undefined);
  layer.release(next);
});

test('a rolled bomber hits snow with the wing while its center is still high in the air',()=>{
  const d:Design={id:'air',name:'Delta',chassis:'deltawing',mobility:'jet',mounts:['clusterbombs']};
  const rig=layer.acquire(d,0), ground={height:(x:number,z:number)=>.4+.03*x+.05*z};
  rig.root.rotation.set(Math.PI*.43,.28,-.2,'YXZ');
  rig.root.position.y=5;
  rig.update(0);
  const shell=new AirframeContact(rig);
  rig.root.position.y=.47;
  rig.update(0);
  shell.sweep(ground);
  assert.ok(shell.fraction>0 && shell.fraction<.94);
  const at=shell.at;
  assert.equal(at.y,ground.height(at.x,at.z));
  assert.ok(5-4.53*shell.fraction>at.y+.6);
  // The collision point belongs to the actual wing in the interpolated pose.
  rig.root.position.y=5-4.53*shell.fraction;
  rig.update(0);
  const nearest=new THREE.Vector3();
  assert.ok(nearestPlate(rig.tpl.solids,rig,at,nearest)>=0);
  assert.ok(nearest.distanceTo(at)<.0001);
  layer.release(rig);
});

test('a falling airframe breaks up on armor before the dirt even on a skipped frame',()=>{
  const d:Design={id:'air',name:'Hornet',chassis:'drone',mobility:'rotor',mounts:['twinmg']};
  const {view}=fatalContact(d,true);
  const defender=layer.acquire(tank,0);
  defender.root.position.set(48,0,31);
  defender.update(0);
  view.bu.set(5,{rig:defender,posed:true});
  const f=view.fallers[0];
  Object.assign(f,{vy:-25,vx:0,vz:0,wp:0,wr:0,wy:0});
  let boom=0, scrap=0, road=0;
  view.shake={add(){}};
  const dirt=()=>road++;
  Object.assign(view.fx,{
    explosion(x:number,z:number,r:number,style:string,y:number,debris:boolean,q:number,paint:unknown,air:boolean){
      assert.ok(air && y>.15);
      const point=new THREE.Vector3(x,y,z), nearest=new THREE.Vector3();
      assert.ok(nearestPlate(defender.tpl.solids,defender,point,nearest)>=0);
      assert.ok(point.distanceTo(nearest)<.0001);
      boom++;
    },
    scatter(){scrap++;}, scorchMark:dirt, dirtGeyser:dirt, shockwave:dirt,
  });
  view.syncFallers(.1);
  assert.deepEqual([view.fallers.length,view.wrecks.length,boom,scrap,road],[0,0,1,1,0]);
  layer.release(defender);
});

test('a wing strike on a hillside leaves the mark at the contact and one grounded wreck',()=>{
  const d:Design={id:'air',name:'Delta',chassis:'deltawing',mobility:'jet',mounts:['clusterbombs']};
  const {view,rig}=fatalContact(d,true);
  const f=view.fallers[0];
  Object.assign(f,{vy:-14,vx:0,vz:0,wp:0,wr:0,wy:0,roll:1.4});
  view.farRank=()=>undefined;
  let draws=0;
  view.layer.submit=()=>draws++;
  view.surface=new FieldSurface('steppe',STANDARD_FIELD);
  const marks:number[][]=[];
  view.shake={add(){}};
  Object.assign(view.fx,{explosion(){},dirtGeyser(){},shockwave(){},scorchMark(x:number,z:number){marks.push([x,z]);}});
  view.syncFallers(.1);
  assert.equal(draws,1);
  assert.equal(view.fallers.length,0);
  assert.equal(view.wrecks.length,1);
  const {x,y,z}=f.shell.at;
  assert.deepEqual(marks,[[x,z]]);
  assert.equal(y,view.surface.height(x,z));
  assert.ok(Math.hypot(48-x,31-z)>.4);
  const last=rig.root.quaternion.clone();
  const damage=view.wrecks[0].damage;
  assert.ok(damage.collapse);
  for(let i=0;i<45;i++){
    updateWreck(rig,damage,1/60);
    assert.ok(last.angleTo(rig.root.quaternion)<.23);
    last.copy(rig.root.quaternion);
  }
  assert.equal(damage.collapse,undefined);
  layer.release(rig);
  view.surface.texture.dispose();
});

test('an inverted aircraft settles on the upper wing instead of flipping upright on impact',()=>{
  const d:Design={id:'air',name:'Delta',chassis:'deltawing',mobility:'jet',mounts:['clusterbombs']};
  const rig=layer.acquire(d,0);
  rig.root.rotation.set(2.61,.43,-.74,'YXZ');
  rig.root.position.set(44,.9,41);
  rig.update(0);
  const damage=cripple(rig,-1,44.4,41,-.43,1,'explosive',undefined,-.22,false);
  const up=new THREE.Vector3();
  for(let i=0;i<35;i++){
    updateWreck(rig,damage,1/60);
    assert.ok(up.set(0,1,0).applyQuaternion(rig.root.quaternion).y<-.55);
  }
  assert.ok(up.y<-.9);
  assert.equal(damage.collapse,undefined);
  layer.release(rig);
});

test('aircraft tumble follows the loss through different frame rates and unrelated particle budgets',()=>{
  for(const d of [
    {id:'air',name:'Valkyrie',chassis:'heavyheli',mobility:'rotor',mounts:['autocannon','autocannon',null]},
    {id:'air',name:'Dagger',chassis:'strikejet',mobility:'jet',mounts:['guidedrocket','guidedrocket']},
  ] satisfies Design[]){
    const play=(hz:number)=>{
      const {view,rig}=fatalContact(d,true);
      const fall=view.fallers[0];
      const roll=fall.wr;
      // Keep the turn clear of the floor through the comparison.
      fall.y=9;
      for(let i=0;i<hz;i++)view.syncFallers(1/hz);
      const result={pos:rig.root.position.clone(),q:rig.root.quaternion.clone(),roll};
      layer.release(rig);
      return result;
    };
    const a=play(20),b=play(120);
    assert.equal(a.roll,b.roll);
    assert.ok(a.pos.distanceTo(b.pos)<.002);
    assert.ok(a.q.angleTo(b.q)<.00001);
  }
});

test('a dead gunship carries its fading beam through autorotation using the final position for momentum',()=>{
  const d:Design={id:'air',name:'Valkyrie',chassis:'heavyheli',mobility:'rotor',mounts:['autocannon','autocannon',null]};
  const {view,rig,attached}=fatalContact(d,true);
  const initial=attached();
  assert.ok(Math.abs(view.fallers[0].vz-1.2)<1e-6);
  for(let i=0;i<20;i++)view.syncFallers(1/60);
  assert.ok(rig.root.position.z>31.2);
  assert.ok(initial.distanceTo(attached())>.1);
  layer.release(rig);
  // A fatal hit can land before this unit's own movement turn.
  const early=fatalContact(d,true,true);
  assert.ok(Math.abs(early.view.fallers[0].vx+1.8)<1e-6);
  assert.equal(early.view.fallers[0].vz,0);
  layer.release(early.rig);
});

test('the fatal optical pulse vents the struck plate, never a crater beneath a walking target',()=>{
  const d:Design={id:'w',name:'Warlord',chassis:'warlord',mobility:'titanlegs',mounts:['cannon','cannon']};
  const shoot=(energy:number,finisher='voidlance')=>{
    const rig=layer.acquire(d,1);
    rig.root.position.set(48,0,31);
    rig.update(0);
    const target={id:1,x:48,y:31,angle:0,leap:0,side:1,design:d,alive:false,maxHp:7100};
    const byId=new Map([[1,target]]);
    const breaches:number[][]=[],end=new THREE.Vector3();
    let ground=0,scorches=0;
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      bu:new Map([[1,{rig,posed:true}]]), prevU:new Map(),curU:new Map(),shotFrom:new Map(),afterPose:[],
      time:1,alpha:1,wrecks:[],cam:{k:70},offscreen:()=>false,spanOutside:()=>false,paintOf:()=>[1,1,1],
      fx:{warheadHit:(x:number,y:number,z:number,_dx:number,_dz:number,power:number)=>breaches.push([x,y,z,power]),
        beam:(_x:number,_y:number,_z:number,x:number,y:number,z:number)=>end.set(x,y,z),beamMotes(){},
        explosion:()=>ground++,scorchMark:()=>scorches++}
    });
    view.handleEvent({t:'beam',moduleId:'voidlance',target:1,x1:47,y1:46,x2:48,y2:31,energy},byId);
    view.handleEvent({t:'death',unit:1,x:48,y:31,size:rig.S,flying:false,moduleId:finisher,kind:'energy',wreck:0},byId);
    for(const pose of view.afterPose)pose();
    layer.release(rig);
    if(finisher!=='voidlance'){
      assert.equal(breaches.length,0);
      assert.equal(ground,1);
      return 0;
    }
    assert.equal(ground,0);
    assert.equal(scorches,0);
    assert.equal(breaches.length,1);
    assert.ok(end.y>.1 && Math.hypot(end.x-48,end.z-31)>.5);
    assert.ok(end.distanceTo(new THREE.Vector3().fromArray(breaches[0]))<1e-5);
    return breaches[0][3];
  };
  assert.ok(shoot(446)>shoot(36));
  shoot(446,'laser');
});

const bipeds:[string,(string|null)[]][]=[
  ['titan',['annihilator',null,'cannon',null,null]],
  ['warlord',[null,'cannon','cannon',null]],
  ['lance',['massdriver','cannon',null,null]],
  ['monolith',['siegeplasma','cannon',null,null]],
];

test('the measured hip drop sets the clock and the fall accelerates into contact',()=>{
  for(const [chassis,mounts] of bipeds){
    let short=0;
    for(const level of [0,2] as const){
      const rig=layer.acquire({id:chassis,name:chassis,chassis,mobility:'titanlegs',mounts},0);
      rig.root.position.set(13,0,17);
      rig.update(0);
      const w=cripple(rig,1,13,17,0,level,'kinetic',0,0,false,true);
      assert.ok(w.landAt && w.supports);
      const hip=w.supports[0].height;
      const height=()=>new THREE.Vector3(0,hip,0).applyQuaternion(rig.root.quaternion).y+rig.root.position.y;
      const start=height(), span=w.landAt-.05;
      updateWreck(rig,w,.05+span*.5);
      const mid=height();
      updateWreck(rig,w,w.landAt-w.age);
      const drop=start-height();
      assert.ok((start-mid)/drop<.4,chassis+' lost its acceleration');
      assert.ok(Math.abs(drop-(.6*span+.5*gravity*span*span))<.001,chassis+' wrong contact time');
      if(level===0)short=w.landAt;
      else assert.ok(w.landAt>short+.06,chassis+' should take longer to fall farther');
      layer.release(rig);
    }
  }
});

test('a falling biped closes both knees, keeps its pads grounded and lands once',()=>{
  for(const [chassis,mounts] of bipeds) {
    const design:Design={id:chassis,name:chassis,chassis,mobility:'titanlegs',mounts};
    for(const angle of [0,1.57,3.14,-1.57]) {
      const rig=layer.acquire(design,0), other=layer.acquire(design,0);
      rig.root.position.set(13,0,17);
      rig.animate(.31,1/60,1,.34);
      rig.update(1/60);
      other.update(0);
      const sole=rig.tpl.soles!, mat=new THREE.Matrix4();
      assert.equal(sole.length,2);
      const feet=(r:typeof rig)=>sole.map(s=>{
        r.meshMatrix(s.mesh,mat);
        return mat.multiply(s.local).elements[13];
      });
      const idle=feet(other);
      const d=cripple(rig,1,13,17,0,2,'kinetic',angle,0,false,true);
      assert.ok(d.landAt && d.supports && d.supports.length===2,chassis);
      const knees=d.supports.map(l=>l.knee);
      const dust:number[]=[],shakes:number[]=[];
      const view=Object.assign(Object.create(FieldView3D.prototype),{
        wrecks:[{rig,damage:d,S:rig.S,smoke:0,fire:0,x:13,z:17}],wreckLife_:Infinity,
        cam:{k:38},offscreen:()=>false,farRank:()=>false,time:0,bu:new Map(),
        wreckHardware:{reset(){},end(){},add(){}},layer:{submit(){}},
        fx:{dustPuff(x:number,z:number){dust.push(x,z);}},
        shake:{add(_x:number,_z:number,strength:number){shakes.push(strength);}},
      });
      const frames=Math.ceil((d.landAt+.4)*60);
      for(let frame=0;frame<frames;frame++) {
        view.syncWrecks(1/60);
        for(const y of feet(rig))assert.ok(y>=-.001,chassis+' shoe '+y);
        if(d.age>.06)for(const k of knees)assert.ok(k.y>0,chassis+' knee '+k.y);
        assert.equal(shakes.length,d.age<d.landAt?0:1);
      }
      assert.equal(dust.length,4);
      for(const y of feet(rig))assert.ok(Math.abs(y)<.001,chassis+' settled shoe '+y);
      assert.ok(!d.collapse && !d.supports);
      other.update(0);
      assert.deepEqual(feet(other),idle);
      layer.release(other);
      layer.release(rig);
      const fresh=layer.acquire(design,0);
      fresh.update(0);
      assert.deepEqual(feet(fresh),idle);
      layer.release(fresh);
    }
  }
});

test('a failed shoulder braces against the grade while the unloaded lift bleeds down',()=>{
  // A single surveyed plane isolates penetration from bumps in the
  // terrain mesh. Measure the real castings, including the vacant hand.
  const ground=Object.assign(new FieldSurface('bastion',STANDARD_FIELD),{
    height:(x:number,z:number)=>.054*(x-13)-.037*(z-17),summit:1,
  });
  const m=new THREE.Matrix4(), p=new THREE.Vector3(), up=new THREE.Vector3(0,1,0);
  for(const [chassis,mounts] of bipeds)for(const flank of [-1,1]) {
    const rig=layer.acquire({id:chassis,name:chassis,chassis,mobility:'titanlegs',mounts},0);
    rig.surface=ground;
    rig.root.position.set(13,0,17);
    rig.root.quaternion.setFromUnitVectors(up,ground.normal(13,17,1,p));
    rig.animate(.31,1/60,1,.34);
    rig.update(1/60);
    const w=cripple(rig,1,13,17,0,2,'kinetic',flank*Math.PI/2,0,false,true);
    assert.ok(w.landAt && w.supports);
    const knee=w.supports[0].knee;
    const gun=rig.all[0].muzzles[0];
    const tip=()=>new THREE.Vector3().setFromMatrixPosition(gun.matrixWorld);
    let brace=Infinity;
    for(const delay of [-.08,0,.08,.19,.28,.37]){
      updateWreck(rig,w,w.landAt+delay-w.age);
      for(const [i,part] of rig.tpl.meshes.entries()){
        if(rig.tpl.isBlob[i])continue;
        const pos=part.geometry.attributes.position;
        rig.meshMatrix(i,m);
        let min=Infinity;
        const step=delay===.37 ? 1 : Math.max(1,Math.floor(pos.count/1024));
        for(let k=0;k<pos.count;k+=step){
          p.fromBufferAttribute(pos,k).applyMatrix4(m);
          min=Math.min(min,p.y-ground.height(p.x,p.z));
        }
        assert.ok(min>-.045,[chassis,part.parent?.name,part.name,flank,delay,min].join(' '));
        if(delay===.37 && part.name==='hull')brace=Math.min(brace,min);
      }
      if(delay===.19){
        const atImpact=tip(), planted=knee.clone();
        updateWreck(rig,w,.08);
        assert.ok(knee.distanceTo(planted)>.001,chassis+' knee locked on first contact');
        if(chassis==='titan' && flank<0)assert.ok(tip().y<atImpact.y-.05,'raised gun did not settle');
      }
    }
    if(chassis==='titan')assert.ok(brace<.05,'the lowered arm should carry the load '+brace);
    assert.ok(!w.collapse && !w.supports && rig.frozen);
    layer.release(rig);
  }
  ground.texture.dispose();
});

test('a sliding heel clears the shin guard, and a depressed barrel catches before it crosses the deck',()=>{
  const crest=new FieldSurface('plains',STANDARD_FIELD);
  const ramp=Object.assign(new FieldSurface('bastion',STANDARD_FIELD),{
    height:(x:number,z:number)=>.07*(x-13)+.049*(z-17),summit:1,
  });
  const up=new THREE.Vector3(0,1,0), p=new THREE.Vector3(), q=new THREE.Quaternion(), m=new THREE.Matrix4();
  for(const field of [ramp,crest])for(const [chassis,mounts] of bipeds){
    // The Plains shoulder changes slope across the foot itself. The
    // ramp puts the full load into the opposite shin at mid-stride.
    const [x,z]=field===crest?[72,51]:[13,17];
    const downhill=field===ramp && chassis==='lance';
    const heading=downhill?3.596:0;
    const rig=layer.acquire({id:chassis,name:chassis,chassis,mobility:'titanlegs',mounts},0);
    rig.surface=field;
    rig.root.position.set(x,field.height(x,z),z);
    field.normal(x,z,Math.max(.64,.28*Math.min(rig.L,rig.W)),p);
    rig.root.quaternion.setFromAxisAngle(up,-heading).premultiply(q.setFromUnitVectors(up,p));
    rig.animate(.31,1/60,1,.34);
    rig.all[0].yaw.rotation.y=downhill?.856:-1.1;
    rig.all[0].pitch.rotation.z=downhill?-.69:-.47;
    rig.update(1/60);
    const w=cripple(rig,downhill?25:1,x,z,heading,2,'kinetic',heading+(downhill?2.467:1.57),0,false,true);
    assert.ok(w.landAt);
    for(const delay of [-.24,-.16,-.14,-.13,-.11,-.05,0,.08,.19,.4]){
      updateWreck(rig,w,w.landAt+delay-w.age);
      for(const [i,part] of rig.tpl.meshes.entries()){
        if(!/^(shoe|shin|0slide)/.test(part.name))continue;
        rig.meshMatrix(i,m);
        const pos=part.geometry.attributes.position;
        let min=Infinity;
        for(let k=0;k<pos.count;k++){
          p.fromBufferAttribute(pos,k).applyMatrix4(m);
          min=Math.min(min,p.y-field.height(p.x,p.z));
        }
        assert.ok(min>(field===crest?-.003:-.00001),[chassis,part.name,delay,min].join(' '));
        if(delay===.4 && part.name.startsWith('shoe'))assert.ok(min<.01,chassis+' unloaded sole '+min);
        if(delay>=0 && chassis==='titan' && part.name.startsWith('shin'))
          assert.ok(min<.048,'unsupported knee '+[part.name,delay,min].join(' '));
      }
    }
    layer.release(rig);
  }
  crest.texture.dispose();ramp.texture.dispose();
});
