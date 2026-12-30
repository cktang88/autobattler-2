import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildGun} from '../src/client/proto3d/foundry/guns.ts';
import {cast} from '../src/client/proto3d/foundry/metal.ts';

test('each Annihilator marker looks into a separate unobstructed curved objective',()=>{
  const ray=new T.Raycaster();
  ray.ray.direction.set(-1,0,0);
  ray.far=.07;
  for (const chassis of ['titan','lance','arachne','citadel']) {
    let located:T.Vector3[]=[];
    for(const far of [false,true]){
      const gun=buildGun('annihilator',3,far,chassis);
      const pins=gun.getObjectsByProperty('name','muzzle');
      assert.equal(pins.length,2);
      const [a,b]=pins.map(o=>o.position);
      assert.ok(a.z<0 && b.z===-a.z && a.x===1 && b.x===1);
      if(far)assert.deepEqual([a,b],located);
      else located=[a,b];
      gun.updateMatrixWorld(true);
      const glass=new Set<T.Object3D>();
      for (const pin of pins) {
        assert.equal(pin.parent?.name,'recoil');
        for(let j=-1;j<12;j++) {
          const angle=j*Math.PI/6;
          ray.ray.origin.copy(pin.position);
          ray.ray.origin.x+=.001;
          // Avoid exact edges of the triangle fan at the lens centre.
          const r=j<0?.00001:.032;
          ray.ray.origin.y+=r*Math.sin(angle+.04);
          ray.ray.origin.z+=r*Math.cos(angle+.04);
          const hit=ray.intersectObject(gun)[0];
          assert.equal(hit?.object.name,'glass',chassis+' optical return');
          assert.ok(hit.distance>.021 && hit.distance<.056);
          glass.add(hit.object);
        }
      }
      assert.equal(glass.size,2);
    }
  }
});

test('a single baked slide carries the optic coating and the two travelling collimator clamps',()=>{
  const gun=buildGun('annihilator',3,false,'titan');
  const moving=cast(gun.getObjectByName('recoil') as T.Group,0,false,'0slide')!;
  const {uv,machine,position}=moving.geometry.attributes;
  let optics=0,clamps=0;
  for(let i=0;i<position.count;i++){
    if(uv.getY(i)<0){
      assert.equal(machine.getX(i),2);
      assert.ok(machine.getW(i)>0,'lens lost its powered coating');
      assert.ok(Math.hypot(uv.getX(i),uv.getY(i)+2)<1.001);
      assert.ok(position.getX(i)>.95);
      optics++;
    } else if(machine.getX(i)===5) {
      assert.ok(machine.getY(i)>0);
      assert.ok(position.getX(i)+machine.getY(i)/8192<.8);
      clamps++;
    }
  }
  assert.ok(optics>0 && clamps>0);
});
