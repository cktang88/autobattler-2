import assert from 'node:assert/strict';
import {test} from 'node:test';
import {type InstancedBufferGeometry} from 'three';
import {installation, rangeTarget} from '../scripts/3d/arsenal.ts';
import {BeamChannels} from '../src/client/render3d/beamChannels.ts';
import {FieldView3D} from '../src/client/render3d/FieldView3D.ts';
import {Fx3D} from '../src/client/render3d/fx3d.ts';
import {MODULE_BY_ID} from '../src/shared/parts.ts';
import {Battle} from '../src/shared/sim/battle.ts';
import {DT} from '../src/shared/sim/types.ts';

// Join between two samples, after even the catch-up queue has dropped
// the last ignition. Use real attack, sight and shader submission code.
// Omit the 3D mesh to exercise the off-camera emitter fallback.
function resume(id:string, level:number) {
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  const design=installation(id,id==='plasma'?'warlord':undefined);
  b.spawnBlock(0,1,design,level,[{x:48,y:52}]);
  b.spawnBlock(1,2,rangeTarget(false),3,[{x:48,y:47-MODULE_BY_ID.get(id)!.range!}]);
  const [u,other]=b.units,slot=design.mounts.indexOf(id),gun=u.mounts[slot];
  while(!b.done && b.tick<180){
    b.step();
    const state=gun.transmission;
    if(state && b.tick-state.start>=22 && b.tick-state.tick>=2)break;
  }
  const ray=gun.transmission;
  assert.ok(ray && b.tick-ray.tick>=2,id);
  const channels=new BeamChannels({value:.002});
  const geometry=channels.mesh.geometry as InstancedBufferGeometry;
  let hits=0;
  const hit=()=>hits++;
  const views=b.units.map(()=>({rig:{L:3,W:3,S:2,height:2}}));
  const byId=new Map(b.units.map(x=>[x.id,x]));
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    battle:b,bu:new Map(views.map((v,i)=>[i,v])),cam:{k:8},time:0,curTick:b.tick,alpha:1,
    shotFrom:new Map(),lastBarrel:new Map(),curU:new Map(),prevU:new Map(),afterPose:[],
    spanOutside:()=>false,unitHeight:()=>1,armorContact:()=>undefined,railElevation:()=>1,
    crossArmor:hit,fx:{channels,beam:Fx3D.prototype.beam,stripPlate:hit,burnHit:hit}
  });
  try {
    view.resumeBeams(byId);
    view.resumeBeams(byId);
    assert.equal(view.afterPose.length,1,id+' already has a lock');
    view.afterPose[0]();
    assert.equal(hits,0,id+' repeated its hit');
    const sight=view.bu.get(u.id).fireLines[slot];
    assert.equal(sight.target,other.id,id);
    if(id==='plasma'){
      // No previous trunnion pose. Aim through the tall walker's torso,
      // then continue the visible channel beyond the far armor.
      assert.ok(sight.piercing);
      assert.ok(Math.abs(sight.point.y-views[1].rig.height*.64)<1e-5);
    }
    const power=geometry.getAttribute('iPower'), phase=geometry.getAttribute('iPhase');
    // A paused view continues to render for much longer than a pulse.
    for(let i=0;i<120;i++){
      channels.update(1/60,1);
      assert.equal(geometry.instanceCount,1,id);
      assert.ok(Math.abs(power.getX(0)-1)<.001,id+' reignited or went dark');
      assert.ok(phase.getX(0)>=(b.tick-ray.start)*DT,id);
      assert.equal(sight.live(),gun.focus??0);
    }
    const width=geometry.getAttribute('iA').getW(0);
    b['ints'][u.id].disarmDmg=u.maxHp*1.2;
    b.step();
    assert.equal(sight.live(),undefined);
    for(let frame=0;frame<4;frame++)channels.update(1/60,1);
    if(geometry.instanceCount)assert.equal(power.getX(0),0,id+' kept burning after disarm');
    return width;
  } finally {
    channels.dispose();
  }
}

test('replay entry restores one steady beam at its real output without repeating the hit',()=>{
  for(const id of ['heatray','leech','entropy','slowbeam','plasma','annihilator','twinlaser']){
    const stock=resume(id,1),upgraded=resume(id,3);
    assert.ok(stock>0 && upgraded>stock,id);
  }
});

test('joining or batching the first sweep restores only the moving pilot, not a full strike',()=>{
  for(const mode of ['seek','batch']){
    const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(0,1,{id:'crab',name:'Crab',chassis:'crab',mobility:'treads',mounts:['slowbeam',null,null]},
      3,[{x:48,y:48}]);
    b.spawnBlock(1,2,{id:'scout',name:'Scout',chassis:'scout',mobility:'wheels',mounts:['mg']},
      1,[{x:48,y:40},{x:49.38,y:40}]);
    const m=b.units[0].mounts[0];
    for(let i=0;i<4;i++) b.step();
    assert.equal(m.transmission,undefined);
    const guide=m.guide!;
    assert.ok(guide);
    const channels=new BeamChannels({value:.002});
    const geometry=channels.mesh.geometry as InstancedBufferGeometry;
    const byId=new Map(b.units.map(x=>[x.id,x]));
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      battle:b,bu:new Map(b.units.map((u)=>[u.id,{rig:{L:1,W:1,S:1,height:1}}])),
      cam:{k:8},time:0,curTick:b.tick,alpha:1,shotFrom:new Map(),lastBarrel:new Map(),
      curU:new Map(),prevU:new Map(),afterPose:[],spanOutside:()=>false,unitHeight:()=>1,
      armorContact:()=>undefined,fx:{channels,beam:Fx3D.prototype.beam,
        stripPlate:()=>assert.fail('old damage should not play again')},
    });
    try {
      if(mode==='batch')view.handleEvent(guide.previous.beam,byId);
      view.resumeBeams(byId);
      view.resumeBeams(byId);
      assert.equal(view.afterPose.length,1);
      view.afterPose[0]();
      const sight=view.bu.get(0).fireLines[0];
      sight.point.set(48.625,.05,40);
      channels.update(1/60,1);
      assert.equal(geometry.instanceCount,1);
      assert.equal(geometry.getAttribute('iPower').getW(0),0);
      assert.equal(geometry.getAttribute('iB').getX(0),48.625);
      assert.equal(sight.live(),0);
      b.units[guide.target].alive=false;
      channels.update(1/60,1);
      assert.equal(geometry.instanceCount,0);
    } finally { channels.dispose(); }
  }
});
