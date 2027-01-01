import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BattleDirector } from '../src/client/render3d/director.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import type { Side } from '../src/shared/types.ts';

const scene = () => new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
function walker(b:Battle, side:Side, x:number, y:number, gun:string|null=null, wrist:string|null=null) {
  const design = {id:'walker', name:'Walker', chassis:'titan', mobility:'titanlegs',
    mounts:[gun,wrist,null,null,null]};
  const [id] = b.spawnBlock(side,b.units.length+1,design,2,[{x,y}]);
  return b.units[id];
}

test('the approach follows an armed column into contact, including when it advances toward the viewer',()=>{
  for (const side of [0,1] as const) {
    const b = scene();
    const gun = walker(b,side,48,side ? 38 : 63,'annihilator');
    walker(b,side ? 0 : 1,48,side ? 63 : 38);
    for(let n=0;n<8;n++) b.step();
    assert.equal(gun.mounts[0].target,-1);
    const director = new BattleDirector();
    const sign = side ? -1 : 1;
    for(let n=0;n<140;n++) {
      const shot = director.shot(b,0,.05)!;
      assert.equal(shot.cut,n===0);
      // Forward of the walker, with enough separation from its spine
      // to see past the shoulder through the entire push-in.
      assert.ok((gun.y-shot.y)*sign>0);
      assert.ok(sign*Math.sin(shot.yaw)>.6);
      b.step();
    }
    assert.equal(gun.mounts[0].focus,1);
  }
});

test('a newly focused wrist wins over a flashing primary and does not steer the camera mid-take',()=>{
  const b=scene();
  const lead=walker(b,0,48,60,'massdriver','twinlaser');
  const front=walker(b,1,48,45), right=walker(b,1,58,51);
  const [primary,wrist]=lead.mounts;
  primary.target=right.id;
  primary.flash=1;
  wrist.target=front.id;
  wrist.focus=0;
  const director=new BattleDirector();
  const start=director.shot(b,0,.05)!;
  assert.ok(start.y<lead.y && start.yaw<0);
  assert.equal(start.x,front.x);
  wrist.target=right.id;
  const next=director.shot(b,0,.05)!;
  assert.ok(!next.cut && Math.abs(next.yaw-start.yaw)<.01);
  wrist.target=front.id;
  front.cloaked=true;
  const hidden=()=>new BattleDirector().shot(b,0,.05);
  const before=hidden();
  front.x+=40;
  assert.deepEqual(hidden(),before);
});

test('only visible foreground armor can override the firing side',()=>{
  const b=scene();
  const lead=walker(b,0,48,60,'annihilator');
  lead.mounts[0].target=walker(b,1,48,42).id;
  lead.mounts[0].focus=1;
  const blocker=walker(b,1,38,67);
  const lensSide=(viewer:Side)=>(viewer ? -1 : 1)*Math.sin(new BattleDirector().shot(b,viewer,.05)!.yaw);
  assert.ok(lensSide(0)<0 && lensSide(1)<0);
  blocker.cloaked=true;
  assert.ok(lensSide(0)>0 && lensSide(1)<0);
});

test('a continuous beam earns the wide shooter view over the moving tank taking the hit',()=>{
  const b=scene();
  b.spawnBlock(0,1,{id:'l',name:'Lance',chassis:'lance',mobility:'titanlegs',
    mounts:['annihilator','cannon']},2,[{x:48,y:58}]);
  b.spawnBlock(1,2,{id:'g',name:'Goliath',chassis:'goliath',mobility:'megatracks',
    mounts:['avenger','cannon','shieldH','plateM']},2,[{x:48,y:42}]);
  for(let n=0;n<8;n++) b.step();
  const [walker,tank]=b.units;
  assert.ok(walker.mounts[0].focus !== undefined && tank.hitFlash && tank.moving);
  const shot=new BattleDirector().shot(b,0,.05)!;
  assert.ok(Math.cos(shot.yaw)>0 && shot.y>tank.y);
});
