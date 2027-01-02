import assert from 'node:assert/strict';
import {test} from 'node:test';
import {serviceFits} from '../scripts/3d/service-fits.ts';
import {Battle} from '../src/shared/sim/battle.ts';
import {DT} from '../src/shared/sim/types.ts';
import {mechLoad, slewStep} from '../src/shared/mechLoad.ts';
import {MODULE_BY_ID} from '../src/shared/parts.ts';
import {turretTurnRate} from '../src/shared/stats.ts';
import {stationStops} from '../src/shared/sim/stations.ts';
import {UnitLayer} from '../src/client/render3d/units-adapter.ts';
import {foundryEnabled,setFoundryEnabled} from '../src/client/foundry-mode.ts';

function walker(chassis:string,...mounts:(string|null)[]){
  return {chassis,id:chassis,name:chassis,mobility:'titanlegs',mounts};
}

test('loaded mass stays inside both feet through a complete turn in every armed humanoid fit',()=>{
  // Radii of circles inscribed in the support polygons at double stance,
  // rounded down in chassis widths. Turning to either flank must be safe.
  const support:Record<string,number>={warlord:.18,titan:.14,lance:.19,monolith:.25};
  const tested=new Set<string>();
  for(const d of serviceFits){
    const load=mechLoad(d);
    if(!load)continue;
    tested.add(d.chassis);
    const label=d.chassis+'/'+d.mounts.join(',');
    assert.ok(load.inertia>load.bare && Math.hypot(load.x,load.z)<support[d.chassis],label);
    for(const [index,id] of d.mounts.entries()){
      if(!id || MODULE_BY_ID.get(id)?.kind!=='weapon')continue;
      assert.ok(load.accel[index]>0 && Number.isFinite(load.rest[index]),label);
    }
  }
  assert.deepEqual([...tested].sort(),Object.keys(support).sort());
  assert.equal(mechLoad(walker('titan',null,null,null)),undefined);
  assert.equal(mechLoad(walker('longarm','siege240')),undefined);
});

test('adding a second gun trades the lateral imbalance for more inertia',()=>{
  const one=mechLoad(walker('warlord',null,'plasma'))!;
  const pair=mechLoad(walker('warlord',null,'plasma','plasma'))!;
  assert.ok(one.z<-.03);
  assert.equal(pair.z,0);
  assert.ok(pair.inertia>one.inertia && pair.accel[1]<one.accel[1]);
  // Equal weight, different moment arms. The longer plasma breech
  // requires more torque than a cannon. Count pitch offset only once.
  const cannon=mechLoad(walker('warlord',null,'cannon','cannon'))!;
  assert.ok(pair.inertia>cannon.inertia);
  assert.ok(Math.abs(pair.inertia-pair.bare-16*(.181**2+.286**2+.127**2))<1e-10);
});

test('a fixed bearing settles without a corrective twitch across the full traverse',()=>{
  for (const top of [.035,.15,.26]) for (const ratio of [.15,.45,.55,1]) {
    const a=top*ratio;
    for (let k=1;k<=150;k++) {
      let left=Math.PI*k/150,step=0;
      for (let i=0;i<140 && left>1e-10;i++) {
        const v=slewStep(left,step,top,a);
        assert.ok(Math.abs(v-step)<=a+1e-9 && v<=top && v>=0);
        left-=v;
        assert.ok(left>=-1e-9,'drive overshot a stationary bearing');
        step=v;
      }
      assert.ok(Math.abs(left)<1e-9 && step<=a+1e-9);
    }
    let previous=top, stopped=false;
    for(let i=0;i<20;i++){
      const next=slewStep(-1,previous,top,a);
      assert.ok(previous*next>=0 && Math.abs(next-previous)<=a+1e-9);
      if (next===0) stopped=true;
      previous=next;
    }
    assert.ok(stopped && previous<0);
  }
});

test('a heavy arm brakes through a reversal without overspeed or a final oscillation',()=>{
  for(const d of serviceFits){
    const load=mechLoad(d);
    if(!load)continue;
    const station=load.lead, mod=MODULE_BY_ID.get(d.mounts[station]!)!;
    const top=turretTurnRate(mod)*DT, dv=load.accel[station]*DT*DT;
    let step=0,angle=0;
    for(let i=0;i<240;i++){
      const target=i<7 ? 2.1 : -.82;
      const next=slewStep(target-angle,step,top,dv);
      assert.ok(Math.abs(next-step)<=dv+1e-9 && Math.abs(next)<=top+1e-9);
      if(i===7 && step>dv)assert.ok(next>0);
      angle+=next;step=next;
    }
    assert.ok(Math.abs(step)<1e-9 && Math.abs(angle+.82)<1e-9,mod.id);
  }
});

test('the live waist motor ramps up before a broadside and resumes from rest after a stun',()=>{
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  const d=walker('lance','annihilator','cannon');
  b.spawnBlock(0,1,d,1,[{x:45,y:50}]);
  b.spawnBlock(1,2,{id:'tank',name:'Tank',chassis:'mastiff',mobility:'treads',mounts:['cannon']},1,[{x:60,y:50}]);
  const u=b.units[0], dv=mechLoad(d)!.accel[0]*DT*DT;
  let v=0,started=false,locked=false,fired=false;
  for(let i=0;i<180&&!b.done;i++){
    const a=u.mounts[0].angle;
    b.step();
    const w=u.mounts[0].angle-a;
    if(!started && Math.abs(w)>0){assert.ok(Math.abs(w)<=dv+1e-8);started=true;}
    if(!locked && Math.abs(v)>dv*1.5){
      // The simulation derives paralysis duration from accumulated EMP.
      u.para=u.maxHp*(1+DT*2.1/20);
      b.step();b.step();
      assert.ok(u.stun>0 && u.mounts[0].angle===a+w);
      b.step();
      assert.equal(u.stun,0);
      assert.ok(Math.abs(u.mounts[0].angle-a-w)<=dv+1e-8);
      locked=true;
    }
    v=w;
    if(b.events.some(e=>e.t==='fire' && e.unit===u.id && e.mount===0)){fired=true;break;}
  }
  assert.ok(started && locked && fired);
});

test('flanking scouts cannot draw an arm through the chassis or fire outside a moving wrist',()=>{
  const diff=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  for(const d of [
    walker('warlord',null,'plasma','plasma'),walker('lance','massdriver','cannon'),
    walker('monolith','avenger','cannon'),walker('titan','annihilator','siegeplasma','cannon'),
    walker('titan','annihilator','missilebattery','cannon')
  ]){
    const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(0,1,d,1,[{x:47,y:54}]);
    const ring=[[0,-12],[10,-12],[-10,-12],[15,1],[-15,1],[11,13],[-11,14],[2,16]];
    b.spawnBlock(1,2,{id:'s',name:'Scout',chassis:'scout',mobility:'wheels',mounts:['mg']},
      1,ring.map(([x,y])=>({x:x+47,y:y+54})));
    const arms=b.units[0].mounts, pairs=stationStops(d).pairs!, fired=new Set<number>();
    const max=arms.map(m=>m.moduleId ? turretTurnRate(MODULE_BY_ID.get(m.moduleId)!)*DT : 0);
    for(let i=0;i<180&&!b.done&&b.units[0].alive;i++){
      const prev=arms.map(m=>m.angle);
      b.step();
      for(const [main,hand,stop] of pairs){
        const yaw=diff(arms[main].angle,arms[hand].angle);
        assert.ok(Math.abs(yaw)<=stop+1e-8);
        assert.ok(Math.abs(diff(prev[main],arms[main].angle))<=max[main]+1e-8);
        assert.ok(Math.abs(yaw-diff(prev[main],prev[hand]))<=max[hand]+1e-8);
        for(const e of b.events)if(e.t==='fire' && e.unit===0 && e.mount===hand){
          assert.ok(Math.abs(diff(arms[hand].angle,e.angle))<.03,d.chassis+' fired off axis');
          fired.add(hand);
        }
      }
    }
    assert.equal(fired.size,pairs.length,d.chassis+' left a weapon idle');
  }
});

test('ready stance survives pooling and keeps the flak muzzle up while the heavy arm carries low',ctx=>{
  const before=foundryEnabled(), env=globalThis as {document?:unknown}, prev=env.document;
  const canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  env.document??={createElement:()=>({getContext:()=>canvas})};
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{layer.dispose();setFoundryEnabled(before);if(prev===undefined)delete env.document;});
  const d=walker('lance','massdriver','heavyflak');
  for(let n=0;n<2;n++){
    const r=layer.acquire(d,0);
    r.carryWeapons();
    r.update(0);
    const [primary,flak]=r.turrets;
    assert.ok(primary!.pitch.rotation.z<-.15 && flak!.pitch.rotation.z>.1);
    primary!.pitch.rotation.z=.3;
    r.rock(.4,.7,0);
    r.update(.04);
    layer.release(r);
  }
});
