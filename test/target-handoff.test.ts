import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import type { Design } from '../src/shared/types.ts';
import { DT } from '../src/shared/sim/types.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';

const vehicle=(gun:string,chassis='warden',extra:string|null=null):Design=>({
  id:gun,name:gun,chassis,mobility:'halftrack',mounts:[gun,extra],
});

function range() {
  const b=new Battle({seed:1,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  function park(d:Design,x:number,y:number,side:0|1=1) {
    const [i]=b.spawnBlock(side,b.units.length+1,d,1,[{x,y}]);
    b['ints'][i].stance='holdPos';
    return b.units[i];
  }
  return {b,park};
}

test('a free turret watches the visible approach through steering corrections before acquisition',()=>{
  const {b,park}=range();
  const shooter=park(vehicle('mg'),30,46,0);
  const enemy=park(vehicle('mg'),63,46);
  const gun=shooter.mounts[0];
  for(let k=0;k<60;k++){
    shooter.angle=-Math.PI/2+(k%12<6?.42:-.42);
    b.step();
    assert.equal(b['ints'][shooter.id].goal,enemy.id);
    assert.equal(gun.target,-1);
    assert.equal(b.preaimTarget(shooter.id,0),-1);
    assert.ok(!b.events.some(e=>e.t==='fire'));
    if(k>20)assert.ok(Math.abs(gun.angle)<.01,'idle gun followed the steering wheel');
  }
});

test('crossing the closest tie holds a lock, a persistent closer contact wins, loss of the contact releases immediately',()=>{
  const {b,park}=range();
  const gun=park(vehicle('mg'),40,45,0).mounts[0];
  const left=park(vehicle('mg'),37,40), right=park(vehicle('mg'),43,40);
  const I=b['ints'][0],w=I.wpns[0]!;
  I.focus=false;
  for (const u of b.units)u.mounts[0].cooldown=20;
  for(let tick=0;tick<48;tick++){
    left.y=tick%12<6 ? 40.12 : 39.88;
    b.step();
    assert.equal(gun.target,left.id);
    assert.equal(I.goal,left.id);
  }
  right.x=42;right.y=41.5;
  w.retarget=0;
  b.step();
  assert.equal(gun.target,left.id,'one marginal scan should not break the lock');
  for(let j=0;j<8;j++)b.step();
  assert.equal(gun.target,right.id);
  right.alive=false;
  b.step();
  assert.equal(gun.target,left.id);
});

test('a dual-purpose gun holds its approach when a flyer and ground vehicle trade a small distance lead',()=>{
  const hornet:Design={id:'hornet',name:'Hornet',chassis:'drone',mobility:'rotor',mounts:['twinmg']};
  for(const design of [hornet,vehicle('hmg')]){
    const {b,park}=range();
    const u=park(design,40,69,0),air=park(hornet,34,57),ground=park(vehicle('hmg'),46,57);
    const driver=b['ints'][u.id];
    driver.stance='advance';
    driver.focus=false;
    // Hold both contacts just outside the gun's reach on opposite
    // sides of the road. Alternate the range lead every driver scan.
    for(let i=0;i<65;i++){
      air.x=u.x-6; air.y=u.y-12+(i%18<9?.15:-.15);
      ground.x=u.x+6; ground.y=u.y-(i<46 ? 12 : 8);
      b.step();
      if(i<46){
        assert.equal(driver.goal,air.id);
        assert.ok(u.angle < -Math.PI/2,'do not swing across the road');
      }
    }
    assert.equal(driver.goal,ground.id,'a clear lead still draws the driver across');
    ground.alive=false;
    b.step();
    assert.equal(driver.goal,air.id,'an actual loss releases the course immediately');
  }
});

test('a line keeps course when both defenders have lethal shots inbound and releases on a new opening',()=>{
  const {b,park}=range();
  const u=park(vehicle('mg'),40,45,0);
  const left=park(vehicle('mg'),35,39),right=park(vehicle('mg'),43,41);
  const driver=b['ints'][u.id];
  driver.stance='advance';
  driver.goal=right.id;
  b['incoming'][left.id]=left.hp;
  b['incoming'][right.id]=right.hp;
  assert.ok(b['keepCourse'](driver,left.id));
  b['incoming'][right.id]=0;
  assert.ok(!b['keepCourse'](driver,left.id),'a still dangerous defender takes priority');
  b['incoming'][right.id]=right.hp;
  left.x=9;
  assert.ok(!b['keepCourse'](driver,left.id),'do not chase a departing contact');
  left.x=35;
  left.alive=false;
  assert.ok(!b['keepCourse'](driver,left.id));
});

test('a ready gun leads the incoming runner while a closer scout stays outside range',()=>{
  const {b}=range();
  const kit=(name:string)=>STARTER_DESIGNS.find(d=>d.id==='starter-'+name)!;
  b.spawnBlock(0,1,kit('medic'),1,[{x:48,y:50}],10);
  b.spawnBlock(1,2,kit('buzzsaw'),1,[{x:41,y:45}],10);
  b.spawnBlock(1,3,kit('ripper'),1,[{x:56,y:43}]);
  const gun=b.units[0].mounts[0];
  let scout=0,runner=0,acquired=0,shot=0;
  while (!b.done && !shot && b.tick<40) {
    b.step();
    if (gun.target<0) {
      if (b.preaimTarget(0,0)===1) scout++;
      if (b.preaimTarget(0,0)===2) runner++;
    } else {
      assert.equal(gun.target,2);
      if (!acquired) acquired=b.tick;
    }
    if (b.events.some(e=>e.t==='fire' && e.unit===0)) {
      assert.ok(acquired,'pre-aim cannot authorize a shot');
      shot=b.tick;
    }
  }
  assert.ok(scout>0 && runner>=5,'turn to the runner before it reaches the trigger line');
  assert.ok(acquired && shot && shot-acquired<=10,'finish laying within half a second');
});

test('a reloading gun can start laying on a clear rival if its current target will leave before the next shot',()=>{
  const {b,park}=range();
  const gun=park(vehicle('autocannon'),40,45,0).mounts[0];
  const old=park(vehicle('mg'),36,39), next=park(vehicle('mg'),44,38.9);
  gun.cooldown=2;
  const I=b['ints'][0],w=I.wpns[0]!;
  I.focus=true;
  b.step();
  assert.equal(gun.target,old.id);
  next.y=39.4;
  // The rival is only slightly closer, but the incumbent has a
  // well-established track carrying it past the outer edge.
  b['ints'][old.id].paceY=b['ints'][old.id].lvy=-5;
  w.retarget=0;
  b.step();
  assert.equal(gun.target,next.id);
  assert.ok(gun.cooldown>0);
});

test('retaliation finishes a traverse under alternating fire from two opposite bearings',()=>{
  const {b,park}=range();
  const shooter=park(vehicle('cannon','longarm'),40,45,0);
  park(vehicle('mg'),35,45);
  park(vehicle('mg'),45,45);
  const I=b['ints'][0];
  I.prio='threat';
  I.focus=false;
  for(const u of b.units)u.maxHp=u.hp=50000;
  const hits=new Set<number>(), shots:number[]=[];
  const held=new Set<number>();
  for(let i=0;i<240;i++){
    b.step();
    if(i>6)held.add(shooter.mounts[0].target);
    for(const e of b.events)if(e.t==='fire'){
      if(e.unit===0)shots.push(b.tick);
      else hits.add(e.unit);
    }
  }
  assert.equal(hits.size,2);
  assert.equal(held.size,1);
  assert.ok(shots.length>=4 && shots[0]*DT<1);
});

test('a rocket rack ignores its own unlaunched reservation until the actual rounds cover its target',()=>{
  const {b,park}=range();
  const rack=park(vehicle('mlrs'),40,45,0).mounts[0];
  const first=park(vehicle('mg'),40,35);
  park(vehicle('mg'),52,45);
  first.hp=500;
  b['ints'][0].focus=false;
  rack.cooldown=0;
  for(let i=0;i<10;i++){
    b.step();
    assert.equal(rack.target,first.id);
    assert.ok(Math.abs(rack.angle+Math.PI/2)<.12);
  }
  assert.ok(b['ints'][0].wpns[0]!.salvoLeft>0);
});

test('a repair beam finishes a useful amount before switching and responds to critical damage',()=>{
  const {b,park}=range();
  const medic=park(vehicle('autocannon','aegis','repair'),40,45,0);
  const a=park(vehicle('mg'),36,45,0), c=park(vehicle('mg'),44,45,0);
  park(vehicle('mg'),10,15);
  for(const t of [a,c])t.hp=t.maxHp*.5;
  for(let j=0;j<22;j++){
    b.step();
    assert.equal(medic.mounts[1].target,a.id);
  }
  c.hp=c.maxHp*.1;
  for(let j=0;j<12;j++)b.step();
  assert.equal(medic.mounts[1].target,c.id);
});
