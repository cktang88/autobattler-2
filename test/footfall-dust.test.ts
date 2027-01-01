import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Vector3 } from 'three';
import { crushSole } from '../src/client/render3d/shoe-contact.ts';
import { foundryEnabled, setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { UnitLayer } from '../src/client/render3d/units-adapter.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { frameDrive } from '../src/shared/frames.ts';

test('crush dust loads the closest planted shoe, skipping a raised foot and an airborne chassis',()=>{
  const contacts=[0,1].map(mesh=>({mesh,local:new Matrix4(),lift:.2}));
  const rig={root:new Group(),meshMatrix(i:number,m:Matrix4){m.makeTranslation(i?1:-1,height[i],3);}};
  const height=[0,.4], point=new Vector3();
  assert.ok(crushSole(rig,contacts,.9,3,point));
  assert.ok(point.x<-.8 && point.x>-1);
  height[1]=0;
  assert.ok(crushSole(rig,contacts,.9,3,point));
  assert.equal(point.x,.9);
  height.fill(.4);
  assert.equal(crushSole(rig,contacts,.9,3,point),false);
});

test('travel dust follows each landing sole through a strafe, pause and camera cut', ctx => {
  const globals=globalThis as {document?:unknown}, old=globals.document, previous=foundryEnabled();
  const canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>canvas})};
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{
    layer.dispose();
    setFoundryEnabled(previous);
    if (old===undefined) delete globals.document;
  });
  for (const [chassis,mounts] of [['hunter',['sniper']],['strider',['guidedrocket','guidedrocket']],
      ['warlord',[null,'cannon','cannon']]] as const) {
    const design={id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts:[...mounts]};
    const battle=new Battle({seed:1,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    battle.spawnBlock(0,1,design,1,[{x:25,y:36}]);
    const [u]=battle.units, rig=layer.acquire(design,0);
    const soles=rig.tpl.soles!, actor={rig,posed:false,raisedFeet:0};
    assert.equal(soles.length,2);
    let visible=true;
    const marks:number[][]=[], noop=()=>{};
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      time:1,alpha:1,cam:{k:80},curU:new Map(),prevU:new Map(),bu:new Map(),layer:{submit:noop},
      battle,offscreen:()=>!visible,baseHeight:()=>0,trackVis:noop,heat:noop,drawShield:noop,
      drawBars:noop,farRank:noop,fx:{lod:1,trackDust:(x:number,z:number)=>marks.push([x,z])}
    });
    u.angle=.47;
    u.moving=true;
    const m=new Matrix4(), hits=new Set<number>();
    const pose=(dt:number)=>view.poseUnit(u,actor,dt,new Map());
    const dt=1/30;
    for (let i=0;i<180;i++) {
      const lifted=actor.raisedFeet;
      u.y+=dt*u.stats.speed;
      marks.length=0;
      pose(dt);
      const landed=lifted & ~actor.raisedFeet;
      if (landed) {
        const foot=soles.findIndex((_,j)=>landed===(1<<j));
        const sole=soles[foot];
        rig.meshMatrix(sole.mesh,m);
        const e=m.multiply(sole.local).elements;
        assert.ok(e[13]<.005);
        assert.equal(marks.length,chassis==='warlord'?2:1);
        const last=marks[marks.length-1];
        assert.ok(Math.abs((marks[0][0]+last[0])/2-e[12])<1e-6);
        assert.ok(Math.abs((marks[0][1]+last[1])/2-e[14])<1e-6);
        hits.add(foot);
      } else assert.equal(marks.length,0);
      marks.length=0;
      pose(0);
      assert.equal(marks.length,0);
    }
    assert.equal(hits.size,2,chassis);
    visible=false;
    actor.raisedFeet=3;
    pose(dt);
    assert.equal(actor.raisedFeet,0);
    visible=true;
    pose(dt);
    assert.equal(marks.length,0);
    layer.release(rig);
  }
});
