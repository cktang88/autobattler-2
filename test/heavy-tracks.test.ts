import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import { DT, type SimUnit } from '../src/shared/sim/types.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';

function fixture() {
  const b = new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  const tank = STARTER_DESIGNS.find(d=>d.id==='starter-juggernaut')!;
  b.spawnBlock(0,1,tank,1,[{x:48,y:50}]);
  const sim = b as unknown as {
    ints: {u:SimUnit; speed:number; reverse:number; kbx:number}[];
    drive(i:unknown):void;
    move(i:unknown):void;
  };
  const driver = sim.ints[0], {u,speed,reverse} = driver;
  u.angle = .32;
  // Feed identical demands to the final drive, regardless of which
  // weapon requested a clear lane. Read displacement in the hull frame.
  const order = (fraction:number) => {
    sim.drive = () => {
      u.x += Math.cos(u.angle) * speed * fraction * DT;
      u.y += Math.sin(u.angle) * speed * fraction * DT;
    };
    const x=u.x, y=u.y;
    sim.move(driver);
    return ((u.x-x)*Math.cos(u.angle)+(u.y-y)*Math.sin(u.angle))/(DT*speed);
  };
  return {u,driver,order,reverse};
}

test('a passing aircraft cannot throw a rolling Warhulk into reverse for a single frame', () => {
  const {order,reverse} = fixture();
  let pace = 0;
  for(let i=0;i<30;i++){
    const v = order(1);
    assert.ok(v>=pace-1e-10 && v-pace<.08);
    pace = v;
  }
  assert.ok(Math.abs(pace-1)<1e-10);
  pace = order(-reverse);
  assert.ok(pace>.9 && pace<1);
  const recovered=order(1);
  assert.ok(recovered>pace && recovered<1);
  pace = recovered;
  let neutral=false;
  for(let i=0;i<40;i++){
    const v=order(-reverse);
    assert.ok(Math.abs(v-pace)<.09);
    if(Math.abs(v)<1e-10)neutral=true;
    if(v<-.001)assert.ok(neutral);
    pace=v;
  }
  assert.ok(Math.abs(pace+reverse)<1e-10);
  for(let i=0;i<15;i++) pace=order(0);
  assert.equal(pace,0);
});

test('an external shove moves the Warhulk without spinning its tracks or defeating a stun', () => {
  const {driver,u,order}=fixture();
  driver.kbx=1;
  assert.ok(order(0)>1);
  driver.kbx=0;
  assert.equal(order(0),0);
  for(let i=0;i<20;i++) order(1);
  u.stun=1;
  assert.equal(order(1),0);
  u.stun=0;
  assert.equal(order(0),0);
});
