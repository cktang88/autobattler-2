import assert from 'node:assert/strict';
import {test} from 'node:test';
import {rangeRig} from '../scripts/3d/arsenal.ts';
import {Battle} from '../src/shared/sim/battle.ts';
import {bombDrift,descent,fallTime} from '../src/shared/sim/artillery.ts';
import {DT} from '../src/shared/sim/types.ts';
import {flyHeight} from '../src/shared/sim/flightBank.ts';

function pair(hull:string,gun:string,goal:string,x:number,side:0|1) {
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  const bays=hull==='superfortress'?[null,gun,null,'heavybomb']:[gun];
  b.spawnBlock(side,1,rangeRig(hull,bays),1,[{x,y:side?26:66}]);
  b.spawnBlock(side?0:1,2,rangeRig(goal,[]),3,[{x:48,y:side?62:30}]);
  return b;
}

test('a wing rack crosses a racing Scout from both sides and holds its course through the turn',()=>{
  for(const side of [0,1] as const)for(const x of [36,45,51,60])for(const bank of [false,true]){
    const b=pair('superfortress','heavybomb','scout',x,side);
    let launch=-1,hit=-1,heading=0,turn=0,samples=0,tx=0,ty=0,burst=false;
    let vx=0,vy=0;
    for(let i=0;i<280 && hit<0;i++){
      const [u,t]=b.units;
      const {x:ox,y:oy,angle}=u;
      const dx=t.x,dy=t.y;
      b.step();
      for(const e of b.events){
        if(e.t==='fire' && e.unit===0 && launch<0){
          const p=b.projectiles.find(r=>r.shot===e.shot)!;
          launch=p.id;
          heading=angle;
          tx=p.tx!;ty=p.ty!;
          const d=p.drop!;
          assert.ok(Math.hypot(d.vx-vx,d.vy-vy)<1e-7);
          assert.ok(Math.hypot(p.sx!-ox,p.sy!-oy)>2.4,'the bomb left the middle of the aircraft');
          assert.ok(Math.hypot(e.aimX!-dx,e.aimY!-dy)>2,'a moving target needs lead');
          assert.ok(Math.hypot(p.tx!-p.sx!-vx*d.time,p.ty!-p.sy!-vy*d.time)<1.2);
          assert.ok((p.tx!-p.sx!)*vx+(p.ty!-p.sy!)*vy>0);
          // A Scout pursuing the turning aircraft can evade this bomb.
          // The burst must still occur at the original predicted mark.
          if(bank)u.angle+=.7;
        }
        if(e.t==='explode' && e.splashRound===launch){
          assert.ok(Math.hypot(e.x-tx,e.y-ty)<1e-7);
          burst=true;
        }
        if(e.t==='hit' && e.unit===1)hit=b.tick;
      }
      const p=b.projectiles.find(r=>r.id===launch);
      if(p){
        const d=p.drop!,q=p.progress;
        assert.equal(d.heading,heading);
        turn=Math.max(turn,Math.abs(Math.sin(u.angle-heading)));
        const along=(from:number,to:number,v:number)=>from+v*d.time*q+(to-from-v*d.time)*q*q;
        assert.ok(Math.abs(p.x-along(p.sx!,p.tx!,d.vx))<1e-8);
        assert.ok(Math.abs(p.y-along(p.sy!,p.ty!,d.vy))<1e-8);
        assert.ok(Math.abs(p.z-(d.height-descent(q*d.time)))<1e-8);
        samples++;
      }
      vx=(u.x-ox)/DT;vy=(u.y-oy)/DT;
    }
    assert.ok(samples>=12 && burst && (bank ? turn>.4 : hit>=0),'missed crossing from '+x+' team '+side);
  }
});

test('fall duration is determined by height and an intact dispenser carries its payload together',()=>{
  for(const height of [.25,1,3,5,12]){
    const t=fallTime(height);
    assert.ok(Math.abs(descent(t)-height)<1e-10);
    assert.ok(descent(.5*t)<height*.5);
  }
  const b=pair('deltawing','clusterbombs','warden',48,0);
  let packed=0,split=0;
  for(let i=0;i<180 && split<6;i++){
    b.step();
    const [first,other]=b.projectiles;
    if(!first?.drop)continue;
    if(!bombDrift(first.progress,true)){
      assert.ok(Math.hypot(first.x-other.x,first.y-other.y)<1e-7);
      packed++;
    }else if(first.progress>.55){
      assert.ok(Math.hypot(first.x-other.x,first.y-other.y)>.002);
      split++;
    }
  }
  assert.ok(packed>=3 && split===6);
});

test('a bomber inside its release distance breaks out for a new pass',()=>{
  for(const [hull,slots] of [
    ['deltawing',['bombs']],['stratobomber',['bombs','bombs']],
    ['strategic',['clusterbombs',null,'heavybomb']],['superfortress',[null,'heavybomb',null,'heavybomb']]
  ] as const){
    const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(0,1,rangeRig(hull,[...slots]),1,[{x:48,y:49}]);
    b.spawnBlock(1,2,rangeRig('scout',[]),3,[{x:48,y:43}]);
    let fired=false;
    while(!b.done && !fired && b.tick<800){
      b.step();
      fired=b.events.some(e=>e.t==='fire');
    }
    assert.ok(fired,hull+' kept circling without a clear pass');
  }
});

for (const [airframe, crossingY] of [['strategic',47], ['stratobomber',47], ['deltawing',43]] as const) {
  test(airframe + ' stays above its own bomb after clearing a friendly helicopter', () => {
    const b = new Battle({seed:5, sides:[{designs:[], units:[]}, {designs:[], units:[]}]});
    b.spawnBlock(0,1,rangeRig(airframe,['bombs']),1,[{x:48,y:70}]);
    b.spawnBlock(0,2,rangeRig('heavyheli',[]),1,[{x:50,y:crossingY}],30);
    b.spawnBlock(1,3,rangeRig('warden',[]),3,[{x:48,y:30}],30);
    const plane = b.units[0], cruise = flyHeight(plane.stats.size,true) + .4;
    let id = -1, samples = 0, gap = -Infinity;
    while (!b.done && b.tick < 180) {
      b.step();
      const p = b.projectiles.find(r => id < 0 ? r.src === 0 && r.drop : r.id === id);
      if (!p?.drop) {
        if (id >= 0) break;
        continue;
      }
      if (id < 0) {
        id = p.id;
        assert.ok((plane.flightLift ?? 0) > 1, 'the drop should occur above the crossing');
      }
      assert.ok(Math.abs(p.z - (p.drop.height - descent(p.progress * p.drop.time))) < 1e-8);
      if (Math.hypot(p.x - plane.x, p.y - plane.y) > 2) continue;
      const vertical = cruise + (plane.flightLift ?? 0) - p.z;
      assert.ok(vertical > gap, 'the wing caught up with its own falling store at tick ' + b.tick);
      gap = vertical;
      samples++;
    }
    assert.ok(samples >= 12 && gap > .4, 'the store should fall clear while still under the aircraft');
  });
}
