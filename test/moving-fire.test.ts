import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Battle} from '../src/shared/sim/battle.ts';
import {DT} from '../src/shared/sim/types.ts';
import {STARTER_DESIGNS as designs} from '../src/shared/starters.ts';

const fit=(name:string)=>designs.find(d=>d.name===name)!;
const battle=()=>new Battle({seed:2,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));

for(const name of ['Buzzsaw','Jackal','Bulwark','Field Medic','Ironclad','Lancer','Tank Hunter','Monitor']){
  test(name+' starts and brakes over several steps, without a residual crawl',()=>{
    const b=battle();
    b.spawnBlock(0,1,fit(name),1,[{x:48,y:71}]);
    b.spawnBlock(1,2,fit('Bulwark'),1,[{x:48,y:12}]);
    const I=b['ints'][0],u=I.u;
    let speed=0,peak=0;
    for(let tick=0;tick<100;tick++){
      if(tick===35)I.stance='holdPos';
      b.step();
      const v=Math.hypot(I.lvx,I.lvy);
      assert.ok(Math.abs(v-speed)<I.speed*.44,'speed step '+tick+': '+speed+' to '+v);
      if(tick<34)assert.ok(v>=speed-1e-8);
      if(tick>=35)assert.ok(v<=speed+1e-8);
      peak=Math.max(peak,v);
      speed=v;
    }
    assert.ok(peak>I.speed*.97);
    assert.equal(speed,0);
    assert.equal(u.moving,false);
  });
}

test('a shove cannot drive the next stride, slide or bank',()=>{
  for(const name of ['Bulwark','Monitor','Viper','Gnasher','Field Medic']){
    const b=battle();
    b.spawnBlock(0,1,fit(name),1,[{x:42,y:56}]);
    b.spawnBlock(1,2,fit('Bulwark'),1,[{x:48,y:12}]);
    const I=b['ints'][0];
    I.stance='holdPos';
    I.kbx=.8;
    for(let i=0;i<24;i++){
      b.step();
      assert.equal(I.lvx,0,name);
      assert.equal(I.lvy,0,name);
      assert.ok(!I.u.moving && !I.u.flightRoll);
    }
    assert.ok(I.u.x>42.78 && I.u.x<=42.8,name);
  }
});

test('wheels and tracks traverse, lead and hit while both vehicles are moving',()=>{
  for(const name of ['Buzzsaw','Bulwark','Jackal','Riot Rotary']){
    const b=battle();
    b.spawnBlock(0,1,fit(name),1,[{x:40,y:51}]);
    b.spawnBlock(1,2,{...fit('Bulwark'),mounts:[null,'sensor']},2,[{x:44,y:44}]);
    b.spawnBlock(0,3,{...fit('Lancer'),mounts:[null,null]},1,[{x:35,y:44}]);
    const [gun,foe]=b.units, [I,T,H]=b['ints'];
    I.stance='charge';H.stance='holdPos';
    foe.angle=Math.PI;foe.hp=foe.maxHp=20000;
    // The crossing tank is closing on the other vehicle.
    T.goal=2;T.goalTimer=6;
    let firing=0,launched=0,hits=0,spread=0;
    for(let i=0;i<90;i++){
      const a=gun.angle, x=foe.x, vx=T.lvx, ux=gun.x, uy=gun.y;
      b.step();
      for(const e of b.events){
        if(e.t==='hit' && e.unit===foe.id)hits++;
        if(e.t!=='fire'||e.unit!==gun.id)continue;
        launched++;
        if(name==='Riot Rotary'){
          const pattern=Math.atan2(e.aimY!-e.y,e.aimX!-e.x);
          assert.ok(Math.abs(angle(pattern-e.angle))<1e-6,'traverse followed random dispersion');
          const shot=b.projectiles.find(p=>p.shot===e.shot);
          if(shot && Math.abs(angle(shot.angle-pattern))>.005)spread++;
        }
        if(!gun.moving || Math.abs(vx)<.45 || Math.abs(angle(gun.angle-a))<.001)continue;
        assert.equal(e.target,foe.id);
        const w=I.wpns[e.mount]!;
        const pair=I.stops?.pairs?.find(p=>p[1]===e.mount);
        // The second Rotary gun toes inward on the common table.
        const limit=pair ? pair[2] : 0;
        assert.ok(Math.abs(angle(e.angle-gun.mounts[e.mount].angle))<.061+limit);
        if(w.sweep?.[4]){
          const [,,cx,cy]=w.sweep, table=gun.mounts[pair?.[0]??e.mount].angle;
          const px=ux+Math.cos(a)*cx-Math.sin(a)*cy-Math.sin(table)*(w.oy-cy);
          const py=uy+Math.sin(a)*cx+Math.cos(a)*cy+Math.cos(table)*(w.oy-cy);
          assert.ok(Math.abs((e.x-px)*Math.sin(e.angle)-(e.y-py)*Math.cos(e.angle))<.001,
            'round did not leave the rotated trunnion');
        }
        if(e.aimX!<x)firing++;
      }
    }
    assert.ok(firing>=2,name+' should lead while turning');
    assert.ok(hits>=.8*launched,name+' lost aim in motion');
    if(name==='Riot Rotary')assert.ok(spread>12,'the actual rounds must keep their spread');
  }
});

test('dense light formations do not reverse their turn or repeatedly tap the brakes',()=>{
  for(const name of ['Buzzsaw','Torchbug','Gnasher']){
    const side=(s:number)=>({designs,units:Array.from({length:3},(_,i)=>({
      designId:fit(name).id,uid:i+3*s+1,x:40+i*5,y:4*(i%2),level:1,round:1,hold:name!=='Gnasher',
    }))});
    const b=new Battle({seed:5,sides:[side(0),side(1)]});
    const prev=b.units.map(u=>({a:u.angle,spin:0,last:false,before:false}));
    let samples=0, flips=0, taps=0, shots=0;
    for(let n=0;n<17/DT&&!b.done;n++){
      b.step();
      for(const e of b.events)if(e.t==='fire')shots++;
      for(const u of b.units)if(u.alive){
        const p=prev[u.id],spin=angle(u.angle-p.a);
        if(spin*p.spin<0 && Math.abs(spin)>.087 && Math.abs(p.spin)>.035)flips++;
        if(p.before===u.moving && p.last!==u.moving)taps++;
        p.a=u.angle;p.spin=spin;p.before=p.last;p.last=u.moving;
        samples++;
      }
    }
    assert.ok(shots>100 && samples>5000);
    assert.ok(flips/samples<.001,name+' sharp turn reversals '+flips);
    assert.ok(taps/samples<.006,name+' one-tick starts/stops '+taps);
  }
});
