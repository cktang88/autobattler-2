import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildGun} from '../src/client/proto3d/foundry/guns.ts';
import {cast} from '../src/client/proto3d/foundry/metal.ts';

for(const id of ['tesla','stungun','empcannon','disarm','plasmaorb']){
  test(id+' has housed optics or live contact studs at every firing point',()=>{
    for(const far of [false,true]){
      const g=buildGun(id,19,far);
      const slide=g.getObjectByName('recoil') as T.Group;
      const pin=g.getObjectByName('muzzle')!;
      const arc=id==='tesla'||id==='stungun';
      assert.equal(pin.parent,slide);
      assert.equal(pin.position.x,1);
      const {position:p,machine,uv}=cast(slide,0,far,'0slide')!.geometry.attributes;
      const contacts:[number,number][]=g.userData.electrodes??[[0,0]];
      assert.equal(contacts.length,arc?2:1);
      const r=contacts.map(()=>Infinity);
      let aperture=0,source=0;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        if(!far && uv.getY(i)<0){
          assert.equal(machine.getX(i),2,'powered objective');
          assert.ok(Math.hypot(uv.getX(i),uv.getY(i)+2)<=1.001);
          aperture++;
        }
        if(machine?.getX(i)===2 && x>.9)source=Math.max(source,x);
        if(x<.99999)continue;
        assert.ok(x<1.00001 && uv.getY(i)<=1,'the extreme tip is bare metal');
        for(const [k,[a,b]] of contacts.entries())r[k]=Math.min(r[k],Math.hypot(y-a,z-b));
      }
      if(!far){
        assert.ok(source>.9 && source<.99,'excitation does not reach the tip');
        assert.equal(aperture>0,!arc);
      }
      for(const radius of r){
        if(arc)assert.ok(radius<.00001);
        else assert.ok(radius>=g.userData.boreDiameter*.5-1e-6,'projector is open');
      }
    }
  });
}
