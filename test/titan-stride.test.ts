import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {titanStride} from '../src/client/proto3d/foundry/titanStride.ts';

test('Titan carries the waist over planted split toes and an articulated chain of constant-length links',()=>{
  for(const far of [true,false]){
    const root=new T.Group(),carrier=new T.Group();
    root.add(carrier);
    const strokes=new Map<T.Object3D,number>();
    const plant=titanStride(root,carrier,10,4,far,(tag,mesh,parent,w)=>{
      mesh.name=tag;
      mesh.scale.setScalar(w!);
      if(tag.startsWith('barrel')||tag.startsWith('plunger')){
        const ends=new T.Box3().setFromObject(mesh,true);
        strokes.set(parent,tag.startsWith('barrel')?ends.max.x:-ends.min.x);
      }
      parent.add(mesh);
    });
    const legs=root.getObjectsByProperty('name','limb');
    assert.equal(legs.length,2);
    for(const angle of [0,.45,1.2,Math.PI/2,Math.PI,3.8,5.1]) {
      const step=new T.Vector3(Math.cos(angle),0,Math.sin(angle)).multiplyScalar(4/64);
      const last=legs.map(()=>new T.Vector3());
      for(let i=0;i<=64;i++){
        plant(i/64,1,angle);
        root.updateMatrixWorld(true);
        for(const [j,leg] of legs.entries()){
          const {first,second}=leg.userData.links;
          const thigh=leg.getObjectByName('thigh')!,shin=leg.getObjectByName('shin')!;
          const foot=leg.getObjectByName('shoe')!;
          const joint=new T.Vector3();
          assert.ok(first.clone().applyMatrix4(thigh.matrixWorld).distanceTo(shin.getWorldPosition(joint))<1e-5);
          assert.ok(second.clone().applyMatrix4(shin.matrixWorld).distanceTo(foot.getWorldPosition(joint))<1e-5);
          if(j===0?i<=32:i>=32){
            if(i>j*32)assert.ok(joint.distanceTo(last[j].sub(step))<1e-6);
            assert.ok(Math.abs(joint.y-.91)<1e-6);
          }
          last[j].copy(joint);
          if(!far){
            const [, , ,sleeve,rod]=leg.children;
            const length=sleeve.position.distanceTo(rod.position);
            const backClearance=length-strokes.get(rod)!;
            const engagement=strokes.get(sleeve)!-backClearance;
            // Leave space behind the piston and keep at least 1.5 rod
            // diameters (0.20 at this scale) guided at full extension.
            assert.ok(backClearance>.3 && engagement>.3,'ram travel '+length);
            assert.ok(rod.position.clone().sub(sleeve.position).normalize()
              .dot(new T.Vector3(1,0,0).applyQuaternion(sleeve.quaternion))>.999999);
          }
        }
      }
    }
    plant(0,0,0);
    const b=new T.Box3().setFromObject(root,true);
    assert.ok(Math.abs(b.min.y)<1e-5);
    assert.ok(b.max.y>8 && b.max.z<5 && b.min.z> -5);
  }
});
