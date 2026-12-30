import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { buildGun } from '../src/client/proto3d/foundry/guns.ts';
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts';
import { prepareWeapon, recoilKick, recoilRelax } from '../src/client/proto3d/weapons3d.ts';
import { frameDrive } from '../src/shared/frames.ts';

test('the lance and the gel bell have clear liners and recessed pilots',()=>{
  for(const id of ['flamer','napalm'])for(const far of [true,false]){
    const g=buildGun(id,3,far);
    const exits:T.Object3D[]=[];
    const pilots:number[]=[];
    const actuators=new Set<number>();
    let tris=0;
    g.updateMatrixWorld(true);
    const box=new T.Box3();
    g.traverse(o=>{
      if(o.name==='muzzle')exits.push(o);
      if(!(o instanceof T.Mesh))return;
      tris+=(o.geometry.index??o.geometry.attributes.position).count/3;
      assert.ok(!['light','ion','heat'].includes(o.name),id+' permanent flame');
      if(o.userData.machine)actuators.add(o.userData.machine[0]);
      if(!o.userData.excited)return;
      assert.ok(!o.userData.machine);
      box.setFromObject(o,true);
      assert.ok(box.max.x<.98,id+' protruding pilot');
      if(Math.hypot(o.position.y,o.position.z)>.07)pilots.push(o.position.z);
    });
    assert.equal(exits.length,1);
    assert.equal(exits[0].parent?.name,'recoil');
    assert.deepEqual(exits[0].position.toArray(),[1,0,0]);
    assert.ok(Math.abs(box.setFromObject(g,true).max.x-1)<1e-6);
    if(far)assert.ok(tris<1800,id+' distant geometry '+tris);
    else {
      assert.ok(actuators.has(id==='flamer'?5:3),id+' stationary pressure hardware');
      assert.ok(pilots.length>0);
      if(id==='flamer')assert.ok(pilots.every(z=>!z));
      else assert.ok(Math.min(...pilots)<-.1 && Math.max(...pilots)>.1);
    }
    const r=g.userData.boreDiameter*.5;
    assert.ok(r>0);
    const cast=new T.Raycaster(new T.Vector3(),new T.Vector3(-1,0,0),0,.167);
    for(let i=-1;i<24;i++){
      const a=i*Math.PI/12,d=i<0?0:r*.94;
      cast.ray.origin.set(1.001,d*Math.cos(a),d*Math.sin(a));
      assert.equal(cast.intersectObject(g).length,0,id+' obstructed spoke '+i);
    }
  }
});

test('pressure mechanisms, heat and the fitted outlet ride together through recoil',()=>{
  for(const [chassis,id] of [['scout','flamer'],['crab','napalm'],['juggernaut','napalm']]){
    const d={id,name:id,chassis,mobility:frameDrive(chassis),mounts:[id,null]};
    const t=buildFoundryUnit(d,0,false,()=>new T.Mesh()).turrets[0];
    const m=t.muzzles[0], length=m.position.x;
    assert.equal(m.parent,t.recoil);
    const selectors=new Set<number>();
    t.recoil.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      const machine=o.geometry.getAttribute('machine');
      if(machine)for(let i=0;i<machine.count;i++)selectors.add(machine.getX(i));
    });
    for(const k of [1,2,id==='flamer'?5:3])assert.ok(selectors.has(k),chassis+' missing control '+k);
    prepareWeapon(t,0,true,false,.34);
    assert.ok(t.charge!>.96);
    recoilKick(t);
    recoilRelax(t,.023);
    const tip=t.pitch.worldToLocal(m.getWorldPosition(new T.Vector3()));
    assert.ok(Math.hypot(tip.y,tip.z)<1e-8);
    assert.ok(Math.abs(tip.x-length-t.recoil.position.x)<1e-8);
  }
});
