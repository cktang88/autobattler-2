import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { buildGun } from '../src/client/proto3d/foundry/guns.ts';
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts';
import { prepareWeapon, recoilKick, recoilRelax } from '../src/client/proto3d/weapons3d.ts';
import { frameDrive } from '../src/shared/frames.ts';

const artillery=[['lance','doomsday'],['leviathan','clusterhow']];

test('each heavy shell clears the brake, jacket, crosshead and gland at both detail levels',()=>{
  for(const [,id] of artillery)for(const far of [false,true]){
    const gun=buildGun(id,0,far);
    gun.updateMatrixWorld(true);
    const markers=gun.getObjectsByProperty('name','muzzle');
    assert.equal(markers.length,2);
    const radius=gun.userData.boreDiameter*.5;
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(-1,0,0),0,.76);
    for(const marker of markers){
      const origin=marker.getWorldPosition(new T.Vector3());
      origin.x+=.006;
      // First verify the rim is physically present at the marker.
      ray.ray.origin.copy(origin);
      ray.ray.origin.y+=radius*1.35;
      const rim=ray.intersectObject(gun)[0];
      assert.ok(rim && Math.abs(rim.distance-.006)<.00001,id);
      for(let i=-1;i<12;i++){
        const a=i*Math.PI/6;
        ray.ray.origin.copy(origin);
        if(i>=0)ray.ray.origin.addScaledVector(new T.Vector3(0,Math.sin(a),Math.cos(a)),radius*.914);
        const hit=ray.intersectObject(gun)[0];
        assert.ok(!hit,id+' intruding part at '+hit?.point.toArray());
      }
    }
  }
});

test('a fired howitzer slide carries its own launch origin while its neighbor stays locked',()=>{
  for(const [chassis,id] of artillery)for(const far of [false,true]){
    const unit=buildFoundryUnit({id,name:id,chassis,mobility:frameDrive(chassis),
      mounts:[id,null]},0,far,()=>new T.Mesh());
    const t=unit.turrets[0];
    assert.ok(t.second && t.muzzles.length===2);
    assert.equal(t.muzzles[0].parent,t.recoil);
    assert.equal(t.muzzles[1].parent,t.second);
    const atRest=t.muzzles.map(m=>m.getWorldPosition(new T.Vector3()));
    for(let i=0;i<2;i++){
      prepareWeapon(t,0,true,false,.24);
      assert.ok(t.charge!>.95);
      recoilKick(t,1,9,i);
      recoilRelax(t,.036);
      const pose=t.muzzles.map(m=>m.getWorldPosition(new T.Vector3()));
      assert.ok(pose[i].distanceTo(atRest[i])>.001,id);
      assert.ok(pose[1-i].distanceTo(atRest[1-i])<1e-7,id);
      if(!far){
        recoilRelax(t,t.feedTime!*.44);
        assert.ok(t.feed!>.7 && t.action!.position.y<0,id+' opens the breech during transfer');
      }
      recoilRelax(t,3);
      assert.ok(t.recoil.position.x===0 && t.second.position.x===0);
      assert.ok(!t.action || t.action.position.y===0);
    }
  }
});

test('heavy launcher guide hardware stays attached and the moving store remains independently removable',()=>{
  for(const [id,count] of [['tactnuke',1],['missilebattery',16]] as const){
    const gun=buildGun(id,0,false);
    const rounds=gun.getObjectByName('payload')!;
    assert.equal(rounds.parent?.name,'recoil');
    assert.equal(gun.getObjectsByProperty('name','muzzle').length,count);
    const directions=new Set<number>();
    gun.traverse(o=>{
      if(o.userData.machine?.[0]===5) {
        assert.equal(o.parent,gun);
        directions.add(Math.sign(o.userData.machine[3]));
      }
    });
    assert.ok(directions.has(-1) && directions.has(1),id+' releases on both sides');
    rounds.removeFromParent();
    assert.equal(gun.getObjectsByProperty('name','muzzle').length,count);
    if(count===16)assert.ok(rounds.userData.ram>0);
  }
});
