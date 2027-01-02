import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {BattleDirector,type Shot} from '../src/client/render3d/director.ts';
import {FieldView3D} from '../src/client/render3d/FieldView3D.ts';
import {ActionLens} from '../src/client/render3d/actionLens.ts';
import {AttackTrack} from '../src/client/render3d/attackTrack.ts';
import type {Battle} from '../src/shared/sim/battle.ts';
import type {SimProjectile,SimUnit} from '../src/shared/sim/types.ts';

const point=(t:number):Shot=>({
  x:50+t*11,y:55-t*7,yaw:(3+t+.5*Math.PI*2)%(Math.PI*2)-Math.PI,
  pitch:.28-.08*t,lift:3+t,zoom:4*Math.exp(.14*t),
  field:0,minField:0,minPitch:0,cut:!t,
});

test('a travelling lens crosses pi smoothly and follows the same path on long and short display frames',()=>{
  const run=(steps:number[])=>{
    const lens=new ActionLens();
    let time=0,last=lens.sample(point(0),4,0);
    for(const dt of steps){
      const shot=point(time+=dt),next=lens.sample(shot,shot.zoom,dt);
      assert.ok(next.yaw>=last.yaw && next.yaw-last.yaw<=dt+1e-7);
      if(time>.68)assert.ok(Math.abs((next.x-last.x)/dt-11)<.0001);
      last=next;
    }
    assert.deepEqual(lens.sample(point(3),10,0),last,'pause stops unfinished glides');
    const cut=lens.sample(point(0),4,.02);
    assert.equal(cut.x,50);
    assert.equal(cut.yaw,3);
    return Object.values(last);
  };
  const even=run(Array(120).fill(1/120));
  const irregular=run(Array(10).fill([.006,.032,.012,.05]).flat());
  for(const [i,v] of even.entries())assert.ok(Math.abs(v-irregular[i])<1e-9);
});

test('director position and height follow the visible aircraft between ticks',()=>{
  const u={id:0,x:49,y:47,alive:true,side:0,hitFlash:0,stats:{size:2},mounts:[],moving:true,
    design:{chassis:'strikejet',mobility:'jet'},flying:true,flightLift:2};
  const b={units:[u]} as unknown as Battle;
  let alpha=0;
  const scene={hull:()=>undefined,wrecks:()=>[],distance:(f:number)=>1.7*f};
  const director=new BattleDirector(false,{...scene,
    drawn:()=>({x:48+alpha,y:46+alpha,flightLift:1+alpha})});
  const reference=new BattleDirector(false,scene);
  for(const a of [0,.25,.5,.75,1]){
    alpha=a;
    const s=director.shot(b,0,1/80)!,raw=reference.shot(b,0,1/80)!;
    assert.ok(Math.abs(s.x-raw.x+1-a)<1e-7 && Math.abs(s.y-raw.y+1-a)<1e-7);
    assert.ok(Math.abs(s.lift-raw.lift+.65*(1-a))<1e-7);
  }
});

test('the tracking camera advances across a Thunderhead magazine exit without changing the gun animation',()=>{
  const p={id:8,src:0,moduleId:'howitzer',kind:'arc',sx:3,sy:45,tx:3,ty:20,total:25,
    arcH:2.4,progress:.01,z:4*2.4*.01*.99,x:3,y:44.75} as SimProjectile;
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    curP:new Map([[p.id,p]]),prevP:new Map(),alpha:0,
    bu:new Map([[0,{rig:{tpl:{design:{chassis:'longarm'}}}}]]),
  });
  for(const a of [0,.25,.5,.75,1]){
    view.alpha=a;
    assert.equal(view.projPos(p).progress,p.progress);
    const camera=view.projPos(p,true);
    assert.equal(camera.progress,a*p.progress);
    assert.ok(Math.abs(camera.z-4*2.4*camera.progress*(1-camera.progress))<1e-8);
  }
});

test('the dolly leaves the battery and brakes into the impact without a speed step',()=>{
  const source={id:0,side:0,x:40,y:65,alive:true,stats:{size:3,speed:0}} as SimUnit;
  const target={...source,id:1,side:1,y:35} as SimUnit;
  const round={id:2,src:0,kind:'arc',moduleId:'howitzer',progress:0,tx:40,ty:35,z:0} as SimProjectile;
  const b={units:[source,target],projectiles:[round],tick:0} as unknown as Battle;
  const follow=new AttackTrack({source,target,mount:0,eta:0,kind:'artillery',round},b,0,undefined,1);
  let last=follow.shot(b,0,3)!;
  const speed:number[]=[];
  for(let frame=1;frame<=180;frame++){
    round.progress=frame/180;
    const s=follow.shot(b,frame/60,3)!;
    speed.push((last.y-s.y)*60);
    last=s;
  }
  assert.ok(speed[0]<1.5 && speed.at(-1)!<1);
  assert.ok(speed.every((v,i)=>v>0 && (i===0 || Math.abs(v-speed[i-1])<.7)));
  assert.equal(last.y,target.y);
});

test('a fixed focus still updates its projection as Action Cam lifts and pitches',()=>{
  const camera=new PerspectiveCamera(32);
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    camera,camAt:[],cam:{cx:48,cy:46,k:50,minK:4,yaw:.91},cssW:640,cssH:360,
    battle:{},map:{id:'bastion'},tiltOn:true,viewerSide:0,lowTake:1,minTakePitch:.15,lensHeight:2,
  });
  view.placeCamera();
  const y=camera.position.y;
  view.lensHeight+=3;
  view.placeCamera();
  assert.ok(Math.abs(camera.position.y-y-3)<1e-7);
  view.minTakePitch=.25;
  view.placeCamera();
  assert.ok(camera.position.y>y+4);
});
