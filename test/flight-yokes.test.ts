import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { CHASSIS_BY_ID } from '../src/shared/parts.ts';
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts';
import { ventralBearing } from '../src/client/proto3d/foundry/flightYokes.ts';

const fits: [string,string,(string|null)[],number][] = [
  ['drone','rotor',['twinmg'],12],
  ['gunship','rotor',['ac40','ac40'],16],
  ['heavyheli','rotor',['autocannon','autocannon'],12],
  ['strategic','jet',['cannon',null,'bombs'],32],
  ['superfortress','jet',['ac40','heavybomb'],16],
];

test('each chin fork stays inside its assigned race and outside the central feed',()=>{
  for(const [id] of fits)for(const far of [true,false]){
    const fork=ventralBearing(id,.108,6,1,far)!;
    const box=new T.Box3().setFromObject(fork,true);
    assert.ok(box.min.z>-.52 && box.max.z<.52,id+' overruns the next station');
    assert.ok(box.min.y>-.18 && box.max.y<.67,id+' extends beyond the pylon');
    const shaft=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,1));
    const [hit]=shaft.intersectObject(fork,true);
    assert.ok(hit && Math.abs(hit.distance-.134)<.001,id+' loses its trunnion seat');
  }
});

test('clipped turntables supply unit normals before distant simplification',()=>{
  // A zero-area cap fan can lend its zero normal to a visible triangle
  // when the simplifier collapses an edge, blacking out distant aircraft.
  const normal=new T.Vector3();
  for(const [id] of fits)for(const far of [false,true]){
    // The single Viper chin gun has a clipped race, unlike its wing pair.
    const fork=id==='gunship'?ventralBearing(id,.116,4,1,far)!:ventralBearing(id,.108,6,1,far)!;
    fork.traverse(part=>{
      if(!(part instanceof T.Mesh))return;
      const normals=part.geometry.attributes.normal;
      for(let i=0;i<normals.count;i++){
        const length=normal.fromBufferAttribute(normals,i).lengthSq();
        assert.ok(Math.abs(length-1)<1e-5,`${id} ${far?'far':'near'} ${part.name} vertex ${i}`);
      }
    });
  }
});

test('actual installed cannon tips stay hollow and clear both cheeks through depression',()=>{
  for(const [id,mobility,load,stroke] of fits)for(const far of [false,true]){
    const mounts=CHASSIS_BY_ID.get(id)!.mounts.map((_,i)=>load[i]??null);
    const u=buildFoundryUnit({id,name:id,chassis:id,mobility,mounts},0,far,()=>new T.Mesh());
    u.root.updateMatrixWorld(true);
    for(const [i,t] of u.turrets.entries()){
      if(t.fixed)continue;
      const bearing=t.yaw.getObjectByName('bearing'+i) as T.Mesh;
      assert.equal(bearing.parent,t.yaw,id+' bearing must follow traverse');
      const machine=bearing.geometry.attributes.machine;
      if(!far && stroke){
        assert.ok(machine && bearing.geometry.userData.actuators);
        assert.ok(Array.from({length:machine.count},(_,j)=>machine.getX(j)).includes(stroke),id+' stuck drive');
      }else assert.equal(machine,undefined);
      for(const angle of [-1.45,-.88,-.21,0,.2]){
        t.pitch.rotation.z=angle;
        t.yaw.updateMatrixWorld(true);
        for(const marker of t.muzzles){
          const tip=marker.getWorldPosition(new T.Vector3());
          const dir=new T.Vector3().setFromMatrixColumn(marker.matrixWorld,0).normalize();
          const length=tip.clone().sub(t.pitch.getWorldPosition(new T.Vector3())).dot(dir);
          const ray=new T.Raycaster(tip.clone().addScaledVector(dir,-length),dir,0,length);
          assert.equal(ray.intersectObject(bearing,false).length,0,id+' discharges through its bearing');
          if(far || id==='strategic')continue;
          const lip=new T.Raycaster(tip.clone().addScaledVector(dir,.02),dir.negate(),0,.02+.024*length);
          assert.equal(lip.intersectObject(t.recoil,true).length,0,id+' flash sleeve caps the gun');
        }
      }
    }
  }
});
