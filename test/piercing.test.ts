import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import { DT } from '../src/shared/sim/types.ts';
import { frameDrive } from '../src/shared/frames.ts';

function fit(chassis:string, mounts:(string|null)[]) {
  return {id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts};
}

// Take a real projectile off the first salvo. Isolating that one dart
// lets us compare the damage record to its path without the other seven.
function firingLine(chassis:string, gun:string) {
  const battle=new Battle({seed:7,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  battle.spawnBlock(0,1,fit(chassis,chassis==='scout'?[gun]:[gun,null]),1,[{x:48,y:52}]);
  battle.spawnBlock(1,2,fit('scout',['mg']),1,[{x:48,y:44},{x:47,y:44},{x:49,y:44}],20);
  const shots=battle['projs'];
  while (!shots.length && battle.tick<80) battle.step();
  const p=shots.find(x=>x.moduleId===gun);
  assert.ok(p,gun+' did not fire');
  shots.splice(0,shots.length,p);
  const step=p.speed*DT,dx=p.vx/p.speed,dy=p.vy/p.speed;
  const foes=battle.units.filter(u=>u.side===1);
  // Deliberately reverse the ids of the first two contacts. The second
  // hull straddles the tick boundary, the third waits one step farther.
  for(const [i,d] of [step-.16,.12,2*step-.19].entries()){
    foes[i].x=p.x+d*dx;
    foes[i].y=p.y+d*dy;
  }
  battle['rebuildHash']();
  const advance=()=>{
    battle.events.length=0;
    battle['updateProjectiles']();
    return battle.events.flatMap(e=>e.t==='hit'?[e.unit]:[]);
  };
  return {advance,p,foes,battle};
}

test('a dart contacts every collinear scout in each tick exactly once and in flight order',()=>{
  for(const [chassis,gun] of [['riot','flechette'],['longarm','gauss']]){
    const {advance,p,foes,battle}=firingLine(chassis,gun);
    assert.equal(p.pierce,true);
    assert.deepEqual(advance(),[foes[1].id,foes[0].id]);
    for(const e of battle.events)if(e.t==='hit'){
      const target=battle.units[e.unit];
      assert.equal(e.round?.id,p.id);
      assert.equal(e.round?.shot,p.shot);
      assert.ok(Math.hypot(e.x-target.x,e.y-target.y)<.001,'impact placed beyond its target');
    }
    assert.deepEqual(advance(),[foes[2].id]);
    assert.equal(battle.events.find(e=>e.t==='hit')?.round?.id,p.id);
    assert.deepEqual(advance(),[]);
    assert.deepEqual(p.hits,[foes[1].id,foes[0].id,foes[2].id]);
  }
});

test('a piercing dart rolls evasion once per hull and still reaches the next hull',()=>{
  const {advance,p,foes,battle}=firingLine('riot','flechette');
  const target=battle['ints'][foes[0].id];
  target.dodgeB=1;
  assert.deepEqual(advance(),[foes[1].id]);
  target.dodgeB=0;
  assert.deepEqual(advance(),[foes[2].id]);
  assert.equal(foes[0].hp,foes[0].maxHp);
  assert.equal(p.hits.length,3);
});

test('an ordinary bullet still stops after the nearest scout in a dense file',()=>{
  const {advance,p,foes}=firingLine('scout','mg');
  assert.equal(p.pierce,false);
  assert.deepEqual(advance(),[foes[1].id]);
  assert.deepEqual(advance(),[]);
  assert.equal(p.dead,true);
});
