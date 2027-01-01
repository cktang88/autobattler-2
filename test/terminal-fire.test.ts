import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { installation, rangeRig, rangeTarget } from '../scripts/3d/arsenal.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { BattleQueue } from '../src/client/render3d/battleQueue.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';

function range(id:string,distance:number) {
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,installation(id),1,[{x:48,y:52}]);
  const target=distance<4 ? rangeRig('warden',[null,'sensor']) : rangeTarget(false);
  b.spawnBlock(1,2,target,1,[{x:48,y:52-distance}]);
  return b;
}

function exchange(id:string,distance:number,lethal=false) {
  const b=range(id,distance), queue=new BattleQueue();
  if(lethal)b.units[1].hp=.5;
  for(let i=0;i<15&&!b.done;i++){
    b.step();
    queue.push(b.events);
    if(b.events.some(e=>e.t==='hit'))break;
  }
  const events=queue.drain(()=>{});
  const shot=events.find(e=>e.t==='fire'), hits=events.filter(e=>e.t==='hit');
  assert.ok(shot && shot.shot!==undefined && hits.length,id);
  assert.equal(b.events.some(e=>e.t==='fire'),distance===1.8);
  assert.equal(events.some(e=>e.t==='death'),lethal);
  return {b,shot,hits,burst:events.find(e=>e.t==='explode')};
}

test('a round spent before the first display sample keeps its discharge and blast IDs even on a lethal hit',()=>{
  for(const id of ['mg','hmg','ac20','ac40','cannon75','shotgun'])for(const lethal of [false,true]){
    const {shot,hits,burst}=exchange(id,1.8,lethal);
    const pellets=id==='shotgun'&&!lethal ? 8 : 1;
    assert.equal(hits.length,pellets);
    assert.equal(new Set(hits.map(hit=>hit.round?.id)).size,pellets);
    for(const hit of hits){
      assert.equal(hit.round?.shot,shot.shot);
      assert.equal(hit.round?.src,shot.unit);
      if(burst)assert.equal(hit.round?.id,burst.round);
      assert.equal(hit.round?.belt,id==='shotgun'||id==='cannon75' ? undefined : 1);
    }
  }
});

// Run the real event handler and flight pass with a recording GPU sink.
function scene(battle:Battle,hz=60) {
  const strokes:number[][]=[], hits:number[][]=[], noop=()=>{};
  const impact=(...r:number[])=>hits.push(r);
  const proj={begin:noop,end:noop,round:(...r:number[])=>strokes.push(r)};
  const fx={proj,impact,apHit:impact,glow:noop,trail:noop,lod:1,hdr:1};
  const rig={S:1,W:.57,L:.96,radius:.4,turrets:[{}],root:{position:new Vector3(48,0,52)},
    muzzleWorld:(_:number,out:Vector3)=>out.set(48,.45,51.5),
    muzzleDir:(_:number,out:Vector3)=>out.set(0,0,-1),blocked:()=>false,
    nextBarrel:()=>0,kick:noop,rock:noop,spent:noop};
  const victim={...rig,S:2,W:1.3,L:1.7,root:{position:new Vector3(48,0,battle.units[1].y)}};
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx,battle,time:1,_lastFrameDt:1/hz,bu:new Map([[0,{posed:true,rig}],[1,{posed:true,rig:victim}]]),
    spin:new Map(),curP:new Map(),prevP:new Map(),projRec:new Map(),lastBarrel:new Map(),
    shotBarrels:new Map(),shotN:new Map(),clusterPts:[],unitHeight:()=>.45,teamOf:()=>0,
    offscreen:()=>false,muzzleQueue:[],curTick:1,shotFrom:new Map(),hitBudget:60,cam:{k:12},
    drawnAt:(u:unknown)=>u,boxes:new Map(),curU:new Map(),prevU:new Map(),
  });
  return {view,strokes,hits};
}

test('fast and stalled frames get one terminal tracer ending precisely on the hit, a seek gets no phantom shot',()=>{
  for(const [id,distance] of [['mg',1.8],['hmg',2.75]] as const){
    const {b,shot,hits:[hit]}=exchange(id,distance,distance===1.8);
    const by=new Map(b.units.map(u=>[u.id,u]));
    for(const hz of [40,60,120,240]){
      const {view,strokes,hits}=scene(b,hz);
      view.handleEvent(shot,by);
      view.handleEvent(hit,by);
      view.syncProjectiles([],by);
      assert.equal(view.muzzleQueue.length,1);
      assert.equal(hits.length,1);
      assert.equal(strokes.length,2); // warm sheath and core
      for(const s of strokes){
        assert.deepEqual(s.slice(3,6),hits[0].slice(0,3));
        assert.ok(s[5]<s[2] && s[2]<=51.5);
      }
      view.shotBarrels.clear();
      view.syncProjectiles([],by);
      assert.equal(strokes.length,2);
      const seek=scene(b,hz);
      seek.view.handleEvent(hit,by);
      seek.view.syncProjectiles([],by);
      assert.equal(seek.hits.length,1);
      assert.equal(seek.strokes.length,0);
    }
  }
});

test('joining a belt in flight preserves spin, payload and which rounds burn bright',()=>{
  for(const id of ['mg','minigun','avenger','twin30']){
    const b=range(id,22), warm=scene(b).view;
    const seen=new Set<number>(), phases=new Set<boolean>();
    for(let tick=0;tick<220&&!b.done;tick++){
      b.step();
      const rounds=b.projectiles.filter(p=>p.src===0);
      warm.time+=.05;
      warm.syncProjectiles(rounds);
      for(const p of rounds){
        assert.ok(p.belt && p.belt>0);
        if(p.belt<=2||seen.has(p.id))continue;
        seen.add(p.id);
        const joined=scene(b).view;
        joined.syncProjectiles([p]);
        const a=warm.projRec.get(p.id), c=joined.projRec.get(p.id);
        assert.equal(a.tracer,c.tracer);
        assert.equal(a.st.energy,c.st.energy);
        if(id==='avenger'||id==='minigun'){
          assert.ok(p.rotary!==undefined && p.rotary>=0 && p.rotary<=1);
          assert.equal(c.k,p.rotary);
        }
        phases.add(c.tracer);
      }
      if(seen.size>=9&&phases.size===2)break;
    }
    assert.equal(phases.size,2,id);
  }
});
