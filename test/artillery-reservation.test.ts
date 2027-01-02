import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Battle} from '../src/shared/sim/battle.ts';
import {STARTER_DESIGNS} from '../src/shared/starters.ts';

const fit=(id:string)=>STARTER_DESIGNS.find(d=>d.id==='starter-'+id)!;

// While the howitzer shell is airborne, the Buzzsaw backs away from a
// newly arrived opponent and out of the blast. It can fire the whole time.
function drill(id:string,delay=0){
  const b=new Battle({seed:77,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,fit('thunderhead'),1,[{x:48,y:80}],10);
  b.spawnBlock(1,2,fit('buzzsaw'),1,[{x:48,y:43}],2.5);
  while(!b.projectiles.length && b.tick<100)b.step();
  const shell=b.projectiles[0], foe=b.units[1];
  assert.equal(shell.moduleId,'howitzer');
  assert.ok(b['incoming'][foe.id]>=foe.hp);
  b.spawnBlock(0,3,fit(id),3,[{x:48,y:46}],10);
  for(const m of b.units[2].mounts)m.cooldown=delay;
  return {b,foe,shell};
}

test('a direct gun answers fire while a distant artillery shell is in flight',()=>{
  const {b,foe,shell}=drill('buzzsaw');
  for(let i=0;i<20;i++)b.step();
  assert.ok(shell.progress<.5 && b.units[2].hp<b.units[2].maxHp);
  assert.ok(foe.hp<foe.maxHp,'nearby gun waited for artillery');
  while(!b.done && b.tick<110)b.step();
  assert.ok(!foe.alive && b.units[2].alive && shell.progress<1,'gunner failed to end the exchange before impact');
});

test('the gun still prefers a target clear of incoming artillery',()=>{
  const {b,foe}=drill('lancer');
  b.spawnBlock(1,4,fit('lancer'),1,[{x:50,y:43}],10);
  for(let i=0;i<15;i++)b.step();
  assert.ok(b.units[3].hp<b.units[3].maxHp);
  assert.equal(foe.hp,foe.maxHp);
});

test('a stationary, idle opponent stays reserved for the howitzer',()=>{
  const {b,foe,shell}=drill('buzzsaw');
  foe.para=foe.maxHp*10;
  for(let i=0;i<22;i++){
    b.step();
    assert.ok(!b.events.some(e=>e.t==='fire' && e.unit===2));
  }
  assert.ok(shell.progress<1);
  assert.equal(foe.hp,foe.maxHp);
});

test('one lethal direct round still holds the other gun',()=>{
  const {b,foe}=drill('buzzsaw');
  foe.hp=3;
  b.spawnBlock(0,4,fit('buzzsaw'),1,[{x:48,y:47.5}],10);
  b.units[3].mounts[0].cooldown=0;
  let fired=0;
  for(let i=0;i<20 && !b.done;i++){
    b.step();
    for(const e of b.events)if(e.t==='fire' && e.target===foe.id)fired++;
  }
  assert.equal(foe.alive,false);
  assert.equal(fired,1);
});

test('magazine, guided and late shots still wait for the incoming shell',()=>{
  for(const id of ['jackal','hunter','lancer']){
    const {b,foe,shell}=drill(id,id==='lancer'?2.9:0);
    while(b.projectiles.includes(shell) && b.tick<180){
      b.step();
      assert.ok(!b.events.some(e=>e.t==='fire' && e.unit===2),id);
    }
    assert.equal(foe.hp,foe.maxHp,'the retreating vehicle escaped the blast');
    assert.equal(b['ints'][foe.id].artillery?.size,0,'expired shell still reserved damage');
    b.step();
    assert.ok(b.events.some(e=>e.t==='fire' && e.unit===2),id);
  }
});
