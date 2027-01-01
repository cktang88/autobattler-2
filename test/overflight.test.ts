import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameDrive } from '../src/shared/frames.ts';
import { CHASSIS_BY_ID } from '../src/shared/parts.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { flyHeight } from '../src/shared/sim/flightBank.ts';
import { DT } from '../src/shared/sim/types.ts';
import { castleDesign } from '../src/shared/tug.ts';
import { BattleDirector } from '../src/client/render3d/director.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { UnitLayer } from '../src/client/render3d/units-adapter.ts';
import { foundryEnabled, setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { PerspectiveCamera, Vector3 } from 'three';

const kit=(id:string,...slots:(string|null)[])=>({id,name:id,chassis:id,mobility:frameDrive(id),
  mounts:CHASSIS_BY_ID.get(id)!.mounts.map((_,i)=>slots[i]??null)});
const fight=()=>new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
const titan=kit('titan',null,null,null,'reactive');

test('gravity stores clear the roof before release, including the slow gravlift bays',()=>{
  for(const plane of [
    kit('deltawing','empbomb'), kit('bomberhull','heavybomb'), kit('bomberhull','stunbomb'),
    kit('stratobomber','bombs','bombs'), kit('strategic',null,null,'stuncluster'),
    kit('superfortress',null,'bombs',null,'heavybomb'),
  ]){
    const b=fight();
    b.spawnBlock(0,1,plane,1,[{x:48,y:67}]);
    b.spawnBlock(1,2,titan,3,[{x:48,y:29}],60);
    const u=b.units[0], label=plane.mounts.join('/');
    const level=flyHeight(u.stats.size,plane.mobility==='jet')+.4;
    let release=0,hit=0,prev=0;
    for(let i=0;i<420 && !b.done && !hit;i++){
      b.step();
      const rise=u.flightLift??0;
      assert.ok(Math.abs(rise-prev)<.5,label+' jumped');
      if(Math.abs(u.y-29)<6)assert.ok(level+rise>13,label+' crossed below the roof');
      for(const e of b.events){
        if(e.t==='fire' && e.unit===0){
          assert.ok(level+rise>13,label+' released below the roof');
          release ||= b.tick;
        }
        if(e.t==='hit' && e.unit===1)hit=b.tick;
      }
      prev=rise;
    }
    assert.ok(release && hit>release,label+' did not deliver');
  }
});

test('the approach covers both armies and descends smoothly after a cluster disappears',()=>{
  const b=fight();
  b.spawnBlock(0,1,kit('interceptor','ac20','ac20'),1,[{x:48,y:78}]);
  b.spawnBlock(0,2,titan,1,[{x:48,y:48}],60);
  b.spawnBlock(1,3,castleDesign('hmg'),1,[{x:48,y:17}],60);
  const [plane,ally,castle]=b.units;
  const path=b['overflight'];
  let prev=0;
  for(let i=0;i<120;i++){
    plane.y=78-i*.5;
    path.update();
    const h=plane.flightLift??0;
    assert.ok(Math.abs(h-prev)<.5,'crossing a grid boundary must not step the height');
    if(Math.abs(ally.y-plane.y)<6)assert.ok(h>10);
    if(Math.abs(castle.y-plane.y)<6)assert.ok(h>5 && h<7);
    prev=h;
  }
  castle.alive=false;
  for(let i=0;i<36;i++){
    path.update();
    const h=plane.flightLift??0;
    assert.ok(h<=prev && prev-h<=5*DT+.0001);
    prev=h;
  }
  assert.equal(prev,0);
});

test('a flak mount reacquires after an overhead bombing run while the aircraft returns fire',()=>{
  const b=fight();
  b.spawnBlock(0,1,kit('strategic','cannon',null,'bombs'),3,[{x:48,y:63.5}]);
  b.spawnBlock(1,2,kit('titan',null,null,'heavyflak',null,'reactive'),1,[{x:48,y:24.5}]);
  let before=0,after=0,guns=0,dropped=false;
  for(let i=0;i<300&&!b.done;i++){
    b.step();
    if((b.units[0].flightLift??0)<5)continue;
    for(const e of b.events)if(e.t==='fire'){
      if(e.moduleId==='heavyflak'){if(dropped)after++;else before++}
      if(e.moduleId==='cannon')guns++;
      if(e.moduleId==='bombs')dropped=true;
    }
  }
  assert.ok(before && after && guns,[before,after,guns].join('/'));
});

test('the director follows the climb while retaining the ground below',()=>{
  const b=fight(), camera=new BattleDirector();
  b.spawnBlock(0,1,kit('deltawing','empbomb'),1,[{x:48,y:50}]);
  const jet=b.units[0];
  jet.moving=true;
  const low=camera.shot(b,0,DT)!;
  b.spawnBlock(0,2,titan,1,[{x:48,y:49}],60);
  const high=camera.shot(b,0,DT)!;
  assert.ok(high.lift>low.lift+5 && high.lift<jet.flightLift!);
  assert.equal(high.cut,false);
});

test('the overhead camera sees the interpolated hull and hit box while the contact stays on the ground',ctx=>{
  const globals=globalThis as {document?:unknown};
  const old=globals.document, mode=foundryEnabled();
  const canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>canvas})};
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{
    layer.dispose();
    setFoundryEnabled(mode);
    if(old===undefined)delete globals.document;
    else globals.document=old;
  });
  const b=fight();
  b.spawnBlock(0,1,kit('deltawing','empbomb'),1,[{x:48,y:47}]);
  b.spawnBlock(1,2,titan,1,[{x:48,y:45}],60);
  const u=b.units[0], rig=layer.acquire(u.design,0);
  const camera=new PerspectiveCamera(32), cam={cx:48,cy:46,k:640/21,minK:4,yaw:1.17};
  const snap={x:u.x,y:u.y,angle:u.angle,flightLift:u.flightLift!-.2};
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    time:0,alpha:.5,cam,camera,camAt:[],cssW:640,cssH:360,tiltOn:false,
    viewerSide:0,bu:new Map([[u.id,{rig}]]),boxes:new Map(),
    curU:new Map([[u.id,u]]),prevU:new Map([[u.id,snap]]),
  });
  view.placeCamera();
  const h=view.baseHeight(u,rig);
  assert.ok(Math.abs(h-(flyHeight(2,true)+.4+u.flightLift!-.1))<1e-6);
  rig.root.position.set(u.x,h,u.y);
  rig.update(0);
  const box=view.hullBox(u);
  assert.ok(box.y0>12 && box.y1>h);
  const point=new Vector3(u.x,h,u.y).project(camera);
  assert.ok(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))<1);
  layer.setShadowTier(Infinity);
  layer.submit(rig,'normal');
  layer.flush(camera);
  const contact=rig.tpl.pool[0]!.meshes[rig.tpl.isBlob.indexOf(true)];
  assert.equal(contact.count,1);
  assert.ok(Math.abs(contact.instanceMatrix.array[13]-.065)<1e-5);
});
