import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {frameDrive} from '../src/shared/frames.ts';
import {titanBalance} from '../src/shared/titanJoints.ts';
import {siegePayload} from '../src/shared/mechLoad.ts';
import {buildGun} from '../src/client/proto3d/foundry/guns.ts';
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts';
import {layGun} from '../src/client/render3d/fireControl.ts';

test('each Annihilator pupil reaches coated glass just inside the machined field stop',()=>{
  const ray=new T.Raycaster(),axis=new T.Vector3(-1,0,0);
  for(const chassis of ['titan','lance'])for(const far of [false,true]){
    const g=buildGun('annihilator',0,far,chassis);
    g.updateMatrixWorld(true);
    const sockets=g.getObjectsByProperty('name','muzzle');
    const r=g.userData.boreDiameter*.5;
    assert.equal(sockets.length,2);
    assert.ok(r>.03 && r<.04);
    for(const pin of sockets)for(const f of far?[0,.98]:[0,.98,1.04]){
      for(let i=0;i<(f?8:1);i++){
        const a=i*Math.PI/4;
        const p=pin.getWorldPosition(new T.Vector3());
        p.x+=.01;p.y+=r*f*Math.cos(a);p.z+=r*f*Math.sin(a);
        ray.set(p,axis);
        const hit=ray.intersectObject(g)[0];
        assert.equal(hit.object.name,f>1?'machined':'glass',chassis+' radius '+r*f);
        assert.ok(hit.point.x>.96 && hit.point.x<.98);
        if(!far && f<1)assert.ok(hit.object.userData.excited);
      }
    }
  }
});

test('mounted twin optics keep separate centred launch apertures through travel and pitch',()=>{
  for(const chassis of ['titan','citadel','lance','arachne'])for(const far of [false,true]){
    const id='annihilator',mounts=chassis==='citadel'?[id,id]:[id];
    const u=buildFoundryUnit({id,name:id,chassis,mobility:frameDrive(chassis),mounts},0,far,()=>new T.Mesh());
    u.root.scale.setScalar(foundryScale(u.S));
    u.animate(1.1,.016,.9,.3);
    u.root.updateMatrixWorld(true);
    assert.equal(u.turrets.length,mounts.length);
    for(const [i,t] of u.turrets.entries()){
      assert.equal(t.muzzles.length,2);
      const [a,b]=t.muzzles;
      const diameter=t.boreDiameter! * u.root.scale.x;
      assert.ok(diameter>0);
      const slide=u.root.getObjectByName(i+'slide')!;
      for(const point of [new T.Vector3(13,.42,-2),new T.Vector3(7,2.4,2)]){
        layGun(t,t.yaw.parent!.matrixWorld,point,0);
        t.yaw.updateMatrixWorld(true);
        const first=a.getWorldPosition(new T.Vector3()),second=b.getWorldPosition(new T.Vector3());
        const axis=new T.Vector3().setFromMatrixColumn(a.matrixWorld,0).normalize();
        const separation=first.distanceTo(second);
        assert.ok(separation>diameter*2 && separation<diameter*2.4);
        assert.ok(Math.abs(second.clone().sub(first).dot(axis))<1e-6);
        // Trace from each posed socket back to its physical coating.
        const ray=new T.Raycaster();
        for(const tip of [first,second]){
          ray.set(tip.clone().addScaledVector(axis,.01),axis.clone().negate());
          const hit=ray.intersectObject(slide)[0];
          if(!far){
            // The coating uses (0,-2) for its optical centre. A mask
            // baked in common coordinates would misplace both hot spots.
            assert.ok(hit.uv && Math.hypot(hit.uv.x,hit.uv.y+2)<1e-5);
            // The clear edge lies outside the main glow. Keep a dark
            // shoulder of glass inside the retaining ring under power.
            ray.ray.origin.addScaledVector(second.clone().sub(first).normalize(),diameter*.44);
            const rim=ray.intersectObject(slide)[0];
            assert.ok(rim.uv && rim.uv.y>=0,'reflective outer annulus');
          }
          // Moving the whole emitter back over the arm changes the
          // pivot-to-glass distance, never the depth of the socket.
          const setback=chassis==='titan'?titanBalance(id).setback:
            chassis==='lance'?siegePayload(chassis,id,true)!.setback:0;
          const length=(a.position.x+setback*u.W)*u.root.scale.x;
          assert.ok(hit && Math.abs(hit.distance-.01-length*(far?.023:.0266))<1e-5,chassis+' lens depth');
        }
      }
    }
  }
});
