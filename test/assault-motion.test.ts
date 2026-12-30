import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts';
import { recoilKick, recoilRelax } from '../src/client/proto3d/weapons3d.ts';
import { setToolTravel } from '../src/client/render3d/toolReach.ts';
import { CHASSIS } from '../src/shared/parts.ts';
import { assaultRig } from '../src/shared/assault.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { hullK, bodyScale } from '../src/shared/mountgeo.ts';
import type { Design } from '../src/shared/types.ts';

const ram: Design = { id:'pike',name:'Pike',chassis:'scout',mobility:'wheels',mounts:['ram'] };
const target: Design = { id:'wall',name:'Wall',chassis:'warden',mobility:'treads',mounts:[null,'sensor'] };

test('the ram is a fixed nose drive and its tip moves to contact before returning', () => {
  for (const far of [false,true]) {
    const unit = buildFoundryUnit(ram,0,far,()=>new T.Mesh());
    const tool = unit.turrets[0];
    assert.ok(tool.fixed && tool.thrust);
    const tip = () => tool.muzzles[0].getWorldPosition(new T.Vector3()).multiplyScalar(bodyScale(1));
    const rest = tip();
    assert.ok(rest.x > .5 && rest.x < .56 && rest.y > .08 && rest.y < .2);
    recoilKick(tool);
    recoilRelax(tool,.045);
    assert.ok(tip().x > .59 && Math.abs(tip().z) < 1e-5);
    recoilRelax(tool,1);
    assert.ok(tip().distanceTo(rest) < 1e-6);
  }
});

test('an assault brakes before running into a stationary enemy and engages in its first scan', () => {
  for (const c of CHASSIS) {
    const rig = assaultRig(c.id);
    if (!rig) continue;
    for (const tool of rig.tools) {
      const d = {id:c.id,name:c.name,chassis:c.id,mobility:rig.drive,
        mounts:c.mounts.map((_,i) => i<rig.stations ? tool : null)};
      const b = new Battle({seed:5, sides:[{designs:[],units:[]},{designs:[],units:[]}]});
      b.spawnBlock(0,1,d,1,[{x:48,y:48}]);
      b.spawnBlock(1,2,target,3,[{x:48,y:28}],90);
      const [u,t] = b.units;
      const pads = hullK(c.size)*u.stats.fh + hullK(2)*t.stats.fh;
      let hits = 0;
      const key = c.id+'/'+tool;
      while (!b.done && b.tick<260 && hits<2) {
        const ready = Math.abs(u.y-t.y) <= pads + u.stats.range;
        b.step();
        if (b.events.some(e => e.t === 'fire' && e.unit === 0)) hits++;
        assert.ok(Math.abs(t.y-u.y) > pads+.18, key+' drove through a stationary hull');
        if (ready) assert.ok(hits, key+' ignored contact until the next target scan');
      }
      assert.ok(hits >= 2, key);
    }
  }
});

test('each Mantis wrist extends down and forward for a strike, single or paired', () => {
  for (const id of assaultRig('mantis')!.tools) {
    for (const far of [true,false]) for (const paired of [true,false]) {
      const d={id,name:id,chassis:'mantis',mobility:'legs',mounts:[id,paired?id:null]};
      const {turrets}=buildFoundryUnit(d,0,far,()=>new T.Mesh());
      for (let i=0;i<(paired?2:1);i++) {
        const wrist=turrets[i];
        const tip=()=>wrist.muzzles[0].getWorldPosition(new T.Vector3()).multiplyScalar(bodyScale(1));
        const start=tip();
        assert.ok(start.x>.8 && start.x<.94,id);
        assert.ok(paired ? Math.abs(start.z)>.17 : Math.abs(start.z)<1e-6,id);
        recoilKick(wrist);
        recoilRelax(wrist,.04);
        const end=tip();
        assert.ok(end.x>start.x+.1 && end.x<1.13 && end.y<start.y-.025,id);
        recoilRelax(wrist,1);
        assert.ok(tip().distanceTo(start)<1e-6,id);
      }
    }
  }
});

test('a braced Needle lands the swinging foot without dragging either planted pad sideways',()=>{
  for(const far of [true,false]){
    const d={id:'brace',name:'Needle',chassis:'mantis',mobility:'legs',mounts:['ram','ram']};
    const unit=buildFoundryUnit(d,0,far,()=>new T.Mesh());
    const boots=unit.root.getObjectsByProperty('name','boot');
    const knees=unit.root.getObjectsByProperty('name','knee');
    assert.equal(boots.length,2);
    const rest=boots[0].position.y;
    let lifted=false;
    for(let i=0;i<64;i++){
      unit.animate(i/64,.016,1,.24);
      const free=boots.map(b=>b.position.clone());
      lifted ||= free.some(p=>p.y>rest+.04);
      unit.animate(i/64,.016,1,.24,1);
      for(const [j,b] of boots.entries()){
        assert.equal(b.position.y,rest);
        assert.equal(b.position.x,free[j].x);
        assert.equal(b.position.z,free[j].z);
        assert.ok(Math.abs(b.position.distanceTo(knees[j].position)-.292)<1e-6);
      }
    }
    assert.ok(lifted);
  }
});

test('Needle reaches raised and sloped armor with two captive hydraulic stages',()=>{
  for(const id of assaultRig('mantis')!.tools)for(const far of [true,false]){
    const d={id,name:id,chassis:'mantis',mobility:'legs',mounts:[id,id]};
    const u=buildFoundryUnit(d,0,far,()=>new T.Mesh());
    const scale=bodyScale(u.S),base=u.body.position.y+u.turrets[0].yaw.position.y;
    for(const [i,t] of u.turrets.entries()){
      assert.ok(t.second&&t.ramLimit);
      const tip=()=>t.muzzles[0].getWorldPosition(new T.Vector3()).multiplyScalar(scale);
      const start=tip();
      for(const [x,y] of [[1.086,.387],[1.411,.336],[1.214,.616],[1.015,t.spin?.423:.327]]){
        recoilKick(t);
        setToolTravel(t,scale,x,y,base,t.spin?t.cutterDip:-.54);
        recoilRelax(t,.05);
        assert.ok(tip().distanceTo(new T.Vector3(x,y,start.z))<.005,id+' target');
        assert.ok(Math.abs(t.second.position.x*2-t.recoil.position.x)<1e-6);
        recoilRelax(t,1);
        assert.ok(tip().distanceTo(start)<1e-6 && t.second.position.x===0);
      }
      // Even in the longest throw, the fixed gland covers the inner
      // cylinder and the moving gland covers the polished piston.
      recoilKick(t);
      setToolTravel(t,scale,4,.49,base);
      recoilRelax(t,.05);
      assert.equal(t.recoil.position.x,t.ramLimit);
      const extent=(key:string)=>{
        const mesh=u.root.getObjectByName(i+key) as T.Mesh;
        mesh.updateMatrix();
        mesh.geometry.computeBoundingBox();
        return mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrix);
      };
      const fixed=extent('receiver'),sleeve=extent('slide2'),rod=extent('slide');
      assert.ok(fixed.max.x>sleeve.min.x+t.second.position.x+.03);
      assert.ok(sleeve.max.x+t.second.position.x>rod.min.x+t.recoil.position.x+.03);
    }
  }
});
