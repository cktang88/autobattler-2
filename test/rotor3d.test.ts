import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts';
import { CHASSIS_BY_ID } from '../src/shared/parts.ts';
import { fireOffsets } from '../src/shared/mountgeo.ts';
import { flightStation } from '../src/client/proto3d/foundry/aviation.ts';

test('aircraft keep canopies and pylon vertices outside the swept rotor disks',()=>{
  for(const chassis of ['drone','gunship','bomberhull','heavyheli'])for(const far of [false,true]){
    const mounts=CHASSIS_BY_ID.get(chassis)!.mounts.map(()=>'mg');
    const unit=buildFoundryUnit({id:'test',name:'Test',chassis,mobility:'rotor',mounts},0,far,()=>new T.Mesh());
    unit.root.updateMatrixWorld(true);
    const hull=unit.root.getObjectByName('hull') as T.Mesh;
    const rotors=unit.root.getObjectsByProperty('name','rotor');
    const p=new T.Vector3();
    assert.equal(rotors.length,chassis==='bomberhull'?4:2,chassis);
    for(const rotor of rotors){
      // Infer the disk directly from the baked rotor assembly, excluding
      // the hub and its linkage when measuring the blade thickness.
      const mesh=rotor.children[0] as T.Mesh;
      const blade=mesh.geometry.attributes.position;
      let radius=0,low=Infinity,high=-Infinity;
      for(let i=0;i<blade.count;i++){
        p.fromBufferAttribute(blade,i);
        radius=Math.max(radius,Math.hypot(p.x,p.z));
      }
      for(let i=0;i<blade.count;i++){
        p.fromBufferAttribute(blade,i);
        if(Math.hypot(p.x,p.z)<radius*.3)continue;
        low=Math.min(low,p.y);
        high=Math.max(high,p.y);
      }
      const local=mesh.matrixWorld.clone().invert().multiply(hull.matrixWorld);
      const pos=hull.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyMatrix4(local);
        if(p.y<low||p.y>high)continue;
        const d=Math.hypot(p.x,p.z);
        assert.ok(d>radius||d<radius*.3,chassis+' blade intersects hull vertex '+i);
      }
    }
  }
});

test('paired flight racks release on the same side as their simulated projectiles',()=>{
  for(const [chassis,mobility,weapon] of [
    ['heavyheli','rotor','atgm'],['gunship','rotor','rockets'],
    ['strikejet','jet','guidedrocket'],['deltawing','jet','aamissile'],
  ]){
    const offsets=fireOffsets({id:'pair',name:'Pair',chassis,mobility,mounts:[weapon,weapon]});
    for(let i=0;i<2;i++){
      assert.equal(Math.sign(flightStation(chassis,i,2).z),Math.sign(offsets[i].y),chassis);
    }
  }
});
