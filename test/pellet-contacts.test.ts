import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { foundryEnabled, setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { UnitLayer } from '../src/client/render3d/units-adapter.ts';
import { frameDrive, frameErrors } from '../src/shared/frames.ts';
import { CHASSIS_BY_ID } from '../src/shared/parts.ts';
import { Battle } from '../src/shared/sim/battle.ts';

// One trigger selects one plate, but each pellet has its own flight into the posed armor.
for (const [chassis,gun] of [['raider','shotgun'],['riot','flechette']]) {
  test(gun+' pellets hit the Titan along their individual trajectories',ctx=>{
    const previous=foundryEnabled(), globals=globalThis as {document?:unknown}, old=globals.document;
    const canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
    globals.document??={createElement:()=>({getContext:()=>canvas})};
    setFoundryEnabled(true);
    const layer=new UnitLayer();
    ctx.after(()=>{
      layer.dispose();
      setFoundryEnabled(previous);
      if(old===undefined)delete globals.document;
    });
    const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    function add(side:0|1,frame:string,slots:(string|null)[],x:number,y:number) {
      const design={id:frame,name:frame,chassis:frame,mobility:frameDrive(frame),
        mounts:CHASSIS_BY_ID.get(frame)!.mounts.map((_,i)=>slots[i]??null)};
      assert.deepEqual(frameErrors(design),[]);
      b.spawnBlock(side,side+1,design,1,[{x,y}]);
    }
    add(0,chassis,[gun],46,51);
    add(1,'titan',[null,null,null,'reactive'],49,40);
    const byId=new Map(b.units.map(u=>[u.id,u]));
    const bu=new Map(b.units.map(u=>[u.id,{rig:layer.acquire(u.design,u.side),posed:true}]));
    const points:Vector3[]=[], noop=()=>{};
    const record=(x:number,y:number,z:number)=>points.push(new Vector3(x,y,z));
    const fx={proj:{begin:noop,end:noop,round:noop},lod:1,hdr:1,dustPuff:noop,pelletHit:record,dartHit:record};
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      fx,bu,battle:b,cam:{k:30},time:0,alpha:1,_lastFrameDt:.05,offscreen:()=>false,
      projRec:new Map(),curP:new Map(),curU:new Map(),prevU:new Map(),boxes:new Map(),
      lastBarrel:new Map(),shotBarrels:new Map(),shotN:new Map(),spin:new Map(),shotFrom:new Map(),
      clusterPts:[],muzzleQueue:[],afterPose:[],
    });
    function pose() {
      for(const u of b.units){
        const {rig,fireLines}=view.bu.get(u.id);
        rig.root.position.set(u.x,0,u.y);
        rig.root.rotation.y=-u.angle;
        if(fireLines)for(const [i,l] of fireLines.entries())if(l)rig.lay(i,l.point,l.tube,l.arc);
        rig.update(.05);
      }
    }
    pose();
    for(let i=0;i<30;i++){
      b.step();
      view.time+=.05;
      view.curTick=view.rt=b.tick;
      view.hitBudget=60;
      view.boxes.clear();
      view.prevP=view.curP;
      view.curP=new Map(b.projectiles.map(p=>[p.id,{...p}]));
      for(const e of b.events){
        view.handleEvent(e,byId);
        if(e.t!=='hit'||!e.round)continue;
        const r=view.projRec.get(e.round.id);
        assert.equal(r?.release?.target,e.unit);
        const p=points.at(-1)!;
        const offset=new Vector3(p.x-r.px,p.y-r.lastH,p.z-r.py);
        const miss=offset.cross(new Vector3(r.dx,r.dy,r.dz)).length();
        assert.ok(miss<.061,'pellet contact left its incoming trajectory');
      }
      // A pellet on the leading edge can arrive one tick ahead of the
      // group. Accumulate the first discharge before checking its spread.
      if(points.length && !b.projectiles.some(p=>p.side===0 && p.progress<1)){
        assert.ok(points.length>=3);
        assert.ok(points.some(p=>p.distanceTo(points[0])>.25),'spread collapsed to the common aim point');
        return;
      }
      pose();
      view.syncProjectiles(b.projectiles,byId);
      view.shotBarrels.clear();
      view.releases?.clear();
    }
    assert.fail('no pellets hit');
  });
}
