import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Battle } from '../src/shared/sim/battle.ts';
import { prismFan, prismFraction } from '../src/shared/sim/prism.ts';
import { BeamChannels, type BeamOptions } from '../src/client/render3d/beamChannels.ts';
import { stationStops } from '../src/shared/sim/stations.ts';
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';

function surround(pair:boolean, bearing:number, forward:boolean) {
  const b=new Battle({seed:3,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,{id:'p',name:'p',chassis:'saucer',mobility:'hover',
    mounts:['prism',pair?'prism':null,null]},1,[{x:43,y:41}],1.2);
  const contacts=[[3.5,0],[5,173],[5.5,122],[5.6,87],[6.2,-160]];
  if(forward) contacts.push([6.7,22],[7.3,-21],[7.9,9]);
  for(const [i,[r,a]] of contacts.entries()) {
    const theta=(a+bearing)*Math.PI/180;
    // Keep the angular fixture intact for the entire 180-degree
    // traverse. A moving scout can drive through the split point.
    b.spawnBlock(1,i+2,{id:'s',name:'s',chassis:'scout',mobility:'wheels',mounts:['mg']},
      1,[{x:43+Math.sin(theta)*r,y:41-Math.cos(theta)*r}],1.2);
  }
  return b;
}

test('a single or paired Prism picks only forward victims after traversing through either flank',()=>{
  for (const pair of [false,true]) for (const yaw of [0,60,-60,180]) for(const front of [false,true]) {
    const b=surround(pair,yaw,front);
    const mounts=new Set<number>();
    while (!b.done && b.tick<24 && mounts.size<(pair?2:1)) {
      b.step();
      const pulses=b.events.filter(e=>e.t==='beam');
      for (const m of pair?[0,1]:[0]) {
        const rays=pulses.filter(e=>e.unit===0 && e.mount===m);
        if(!rays.length || mounts.has(m))continue;
        mounts.add(m);
        const [main,...branches]=rays;
        assert.equal(main.target,1);
        assert.equal(main.splitFrom,undefined);
        assert.deepEqual(branches.map(r=>r.target).sort(),front?[6,7,8]:[]);
        for(const ray of branches) {
          assert.equal(ray.splitFrom,main.target);
          assert.equal(ray.energy,main.energy);
        }
      }
    }
    assert.equal(mounts.size,pair?2:1);
    for(let i=2;i<=5;i++)assert.equal(b.units[i].hp,b.units[i].maxHp,'rear scout took damage');
  }
});

test('the split uses the fitted length of either single station and both shorter projectors',()=>{
  for(const arms of [['prism',null],[null,'prism'],['prism','prism']]) {
    const design={id:'p',name:'p',chassis:'saucer',mobility:'hover',mounts:[...arms,null]};
    const u=buildFoundryUnit(design,0,false,()=>new T.Mesh());
    u.root.scale.setScalar(foundryScale(u.S));
    u.root.updateMatrixWorld(true);
    const stops=stationStops(design);
    let cursor=0;
    for (const [i,arm] of arms.entries())if(arm){
      const t=u.turrets[cursor++];
      const pivot=t.pitch.getWorldPosition(new T.Vector3());
      const length=Math.max(...t.muzzles.map(pin=>pin.getWorldPosition(new T.Vector3()).distanceTo(pivot)));
      const baked=stops.up?.[i]?.[2];
      assert.ok(baked && Math.abs(baked-length)<.00051);
    }
  }
});

test('the optical cone starts at the junction and includes elevation',()=>{
  assert.equal(prismFraction(2),.25);
  assert.equal(prismFraction(8)*8,1.12);
  assert.ok(prismFan(1,0,0,1,1,1));
  assert.ok(!prismFan(1,0,0,1,0,2));
  assert.ok(!prismFan(1,0,0,0,0,0));
  assert.ok(!prismFan(1,0,8,-1,0,8));
});

test('a missing primary contact cannot turn a branch into the main shot or steer the bearing',()=>{
  const shaft=new T.Vector3(1,.7,0), main=new T.Vector3(8,.7,0);
  const wall=new T.Mesh(new T.BoxGeometry(.5,.5,.5),new T.MeshBasicMaterial());
  const rig={
    L:2,W:1,height:2,S:1,blocked:()=>false,muzzleWorld:(_:number,out:T.Vector3)=>out.copy(shaft),
    tpl:{solids:{meshes:[wall],owner:[-1]}},
    meshMatrix:(_:number,m:T.Matrix4)=>m.copy(wall.matrixWorld),
  };
  const source={id:1,x:0,y:0,leap:0,alive:true};
  const secondary={...source,id:2,x:6,y:1};
  const units=new Map([[1,source],[2,secondary]]);
  const line={point:main};
  const shooter={rig,posed:true,fireLines:[line]};
  const channels=new BeamChannels({value:.002});
  const emitter=(ax:number,ay:number,az:number,bx:number,by:number,bz:number,color:T.Color,
                 width:number,life:number,_scatter:number,core:number,tip:()=>T.Vector3,options:BeamOptions)=>{
    assert.equal(options.split,true);
    channels.ignite(ax,ay,az,bx,by,bz,color,width,life,core,tip,options);
  };
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    bu:new Map([[1,shooter],[2,{rig,posed:false,fireLines:[]}]]),shotFrom:new Map(),lastBarrel:new Map(),
    time:0,alpha:1,prevU:new Map(),curU:new Map(),afterPose:[],fx:{beam:emitter,burnHit(){}},
  });
  const g=channels.mesh.geometry;
  for(const moving of [true,false]){
    wall.position.set(0,-3,0);wall.updateMatrixWorld();
    secondary.x=6;
    view.handleEvent({t:'beam',moduleId:'prism',x1:1,y1:0,x2:6,y2:1,
      side:1,unit:1,mount:0,target:2,splitFrom:0},units);
    view.afterPose.shift()();
    assert.equal(shooter.fireLines[0],line);
    channels.update(.016,1);
    assert.equal(g.instanceCount,1);
    const start=new T.Vector3().fromBufferAttribute(g.getAttribute('iA'),0);
    const end=new T.Vector3().fromBufferAttribute(g.getAttribute('iB'),0);
    assert.ok(start.distanceTo(new T.Vector3(2.12,.7,0))<1e-6);
    assert.equal(g.getAttribute('iPower').getZ(0),0);
    if(moving)secondary.x=-3;
    else {
      wall.position.lerpVectors(start,end,.5);
      wall.updateMatrixWorld();
    }
    channels.update(.016,1);
    assert.equal(g.instanceCount,0);
  }
  channels.dispose(); wall.geometry.dispose(); wall.material.dispose();
});
