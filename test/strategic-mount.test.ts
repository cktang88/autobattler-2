import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts';
import { recoilKick } from '../src/client/proto3d/weapons3d.ts';
import { deploy } from './helpers/actuators.ts';

test('Strategic chin clears the recoiling breech and the autocannon feed throughout a dive',()=>{
  for(const gun of ['cannon','ac40'])for(const far of [false,true]){
    const mounts=[gun,null,'heavybomb'];
    const u=buildFoundryUnit({id:gun,name:gun,chassis:'strategic',mobility:'jet',mounts},0,far,()=>new T.Mesh());
    const t=u.turrets[0], fork=t.yaw.getObjectByName('bearing0') as T.Mesh;
    u.root.updateMatrixWorld(true);
    const frame=t.yaw.matrixWorld.clone().invert();
    const p=new T.Vector3(), m=new T.Matrix4();
    const width=t.r*.725/.3;
    const each=(mesh:T.Mesh,visit:()=>void)=>{
      m.multiplyMatrices(frame,mesh.matrixWorld);
      const position=mesh.geometry.attributes.position;
      for(let i=0;i<position.count;i++){
        p.fromBufferAttribute(position,i).applyMatrix4(m);
        visit();
      }
    };
    const sweep=new T.Box3(), channels=new Set<string>();
    each(fork,()=>sweep.expandByPoint(p));
    recoilKick(t);
    for(const stroke of [0,1]){
      if(stroke)deploy(fork.geometry,channels);
      t.recoil.position.x=-stroke*t.cycle!.stroke;
      // Bound the entire moving receiver inside the fork's fore/aft
      // span. A bore-only check misses the feed box beside the tube.
      let height=0,side=0;
      for(let j=0;j<=16;j++){
        t.pitch.rotation.z=T.MathUtils.lerp(-Math.PI/2,t.elevation!(1),j/16);
        t.yaw.updateMatrixWorld(true);
        t.pitch.traverse(mesh=>{
          if(mesh instanceof T.Mesh)each(mesh,()=>{
            if(p.x<sweep.min.x || p.x>sweep.max.x)return;
            height=Math.max(height,p.y);
            side=Math.max(side,Math.abs(p.z));
          });
        });
      }
      assert.ok(height>0 && side>0);
      // Only the journals run into the bosses at the pitch axis.
      each(fork,()=>{
        if(Math.hypot(p.x,p.y)>.08*width)
          assert.ok(p.y>height+.003 || Math.abs(p.z)>side+.003,gun+' fork enters receiver sweep');
      });
    }
    if(!far)assert.ok(channels.has('vent') && channels.has('recoil'));
  }
});
