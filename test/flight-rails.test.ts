import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts';
import { obstacle, solidsFor } from '../src/client/render3d/bore-clearance.ts';

test('recessed AA rails clear their heels and both missile skins through a climbing turn',()=>{
  for(const chassis of ['interceptor','strikejet'])for(const far of [false,true])for(const pair of [false,true]){
    const mounts=['aamissile',pair?'aamissile':null];
    const u=buildFoundryUnit({id:chassis,name:chassis,chassis,mobility:'jet',mounts},0,far,()=>new T.Mesh());
    u.root.updateMatrixWorld(true);
    const hull=u.body.getObjectByName('hull')!;
    for(const [i,t] of u.turrets.entries()){
      const label=[chassis,far?'far':'near',pair?'pair':'single',i].join('/');
      const bearing=t.yaw.getObjectByName('bearing'+i)!;
      const center=t.pitch.getWorldPosition(new T.Vector3());
      const [deck]=new T.Raycaster(center,new T.Vector3(0,-1,0)).intersectObjects([hull,bearing],true);
      assert.ok(deck && deck.distance<u.L*.041,label+' sits above its spar');
      // The lowest point of an aft corner travels through the deck
      // between elevation stops. Test the full quarter-circle envelope.
      let heel=0;
      const inverse=t.pitch.matrixWorld.clone().invert(), p=new T.Vector3();
      t.pitch.traverse(m=>{
        if(!(m instanceof T.Mesh))return;
        const local=inverse.clone().multiply(m.matrixWorld), a=m.geometry.attributes.position;
        for(let j=0;j<a.count;j++){
          p.fromBufferAttribute(a,j).applyMatrix4(local);
          heel=Math.max(heel,Math.hypot(Math.min(0,p.x),Math.min(0,p.y)));
        }
      });
      assert.ok(heel<deck.distance,label+' fouls its deck by '+(heel-deck.distance));
      const meshes:T.Mesh[]=[];
      for(const part of [bearing,hull])part.traverse(m=>{if(m instanceof T.Mesh)meshes.push(m)});
      const parts=solidsFor(u,meshes);
      const {length,diameter}=t.store!;
      for(const pitch of [t.exitPitch!,.65,1.42])for(let k=0;k<12;k++){
        t.pitch.rotation.z=pitch;
        t.yaw.rotation.y=k*Math.PI/6;
        t.yaw.updateMatrixWorld(true);
        for(const tip of t.muzzles)for(const [dy,dz] of [[-1,0],[0,-1],[0,1]]){
          const start=tip.localToWorld(new T.Vector3(-length,dy*diameter/2,dz*diameter/2));
          const end=tip.localToWorld(new T.Vector3(u.L,dy*diameter/2,dz*diameter/2));
          assert.equal(obstacle(parts,undefined,-2,start,end),null,label+' obstructed at '+k+' / '+pitch);
        }
      }
    }
  }
});
