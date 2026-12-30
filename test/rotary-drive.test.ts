import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mesh } from 'three';
import { Battle } from '../src/shared/sim/battle.ts';
import { DT } from '../src/shared/sim/types.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts';
import { prepareWeapon, recoilKick, recoilRelax } from '../src/client/proto3d/weapons3d.ts';

const tau = Math.PI * 2;
const near = (x:number, y:number) => assert.ok(Math.abs(x-y)<1e-7, `${x} vs ${y}`);
for (const [id, tubes, ramp] of [['rotary',6,30], ['juggernaut',7,40]] as const) {
  test(`${id} drive follows fire control through first shot, sustained fire and rundown`, () => {
    const tank = STARTER_DESIGNS.find(d => d.id === 'starter-'+id)!;
    const target = {id:'target',name:'Target',chassis:'goliath',mobility:'megatracks',
      mounts:[null,null,null,'sensor']};
    const battle = new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    battle.spawnBlock(0,1,tank,1,[{x:48,y:60}]);
    battle.spawnBlock(1,2,target,3,[{x:48,y:53}],90);
    const view = Object.assign(Object.create(FieldView3D.prototype), {battle,spin:new Map()});
    const guns = buildFoundryUnit(tank,0,false,()=>new Mesh()).turrets;
    const gun = guns[0];
    assert.equal(gun.muzzles.length,tubes);
    assert.ok(gun.spin && gun.muzzles.every(m=>m.parent===gun.spin));
    assert.equal(battle.rotaryRate(0,0),0);
    const m = battle.units[0].mounts[0];
    let shots = 0;
    for (let tick=1; tick<=ramp+4; tick++) {
      battle.step();
      const spin = Math.min(1,tick/ramp);
      near(battle.rotarySpin(0,0),spin);
      const speed = (5+15*spin)*tau/tubes;
      for (const e of battle.events) if (e.t==='fire' && e.unit===0 && e.mount===0) {
        recoilKick(gun);
        view.curTick = battle.tick;
        near(view.spinShot(0,0),spin);
        shots++;
      }
      // Recoil and pre-fire preparation cannot override the drive.
      // One frame and three subframes must travel the same angle.
      const start = gun.spin.rotation.x, n = tick%2 ? 1 : 3;
      for (let k=0;k<n;k++) {
        gun.rotaryRate = battle.rotaryRate(0,0);
        prepareWeapon(gun,m.cooldown,true,false,DT/n);
        recoilRelax(gun,DT/n);
        near(gun.spinV,speed);
      }
      near((gun.spin.rotation.x-start+tau)%tau,speed*DT);
    }
    assert.ok(shots>10);
    const u = battle.units[0];
    u.slow = .5;
    near(battle.rotaryRate(0,0),10);
    u.stun = 1;
    assert.equal(battle.rotaryRate(0,0),0);
    u.slow = u.stun = 0;
    // The two trunnions have separate motors, even on a shared turret.
    if (tubes===6) {
      const other = guns[1];
      other.rotaryRate=5;
      recoilKick(other);
      recoilRelax(other,DT);
      near(other.spinV,gun.spinV/4);
      assert.notEqual(gun.spin,other.spin);
    } else assert.equal(battle.rotaryRate(0,1),0);
    battle.units[1].y=11;
    for (let k=1;k<=ramp;k++) {
      battle.step();
      near(battle.rotarySpin(0,0),1-k/ramp);
      gun.rotaryRate=battle.rotaryRate(0,0);
      const before=gun.spinV;
      recoilRelax(gun,DT);
      assert.ok(gun.spinV>0 && gun.spinV<before);
    }
    assert.equal(gun.rotaryRate,0);
    recoilRelax(gun,1);
    assert.equal(gun.spinV,gun.idleSpin);
    const atRest = gun.spin.rotation.x;
    recoilRelax(gun,1);
    assert.equal(gun.spin.rotation.x,atRest);
  });
}
