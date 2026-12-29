import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {layGun} from '../src/client/render3d/fireControl.ts';

test('off-centre bores line up through hull roll, recoil, drum rotation, host traverse and changing target height',()=>{
  const base=new T.Group(), host=new T.Group(), yaw=new T.Group(), pitch=new T.Group(), slide=new T.Group();
  const muzzles=[new T.Group(),new T.Group()];
  const drum = new T.Group();
  base.add(host); host.add(yaw); yaw.add(pitch); pitch.add(slide); slide.add(drum); drum.add(...muzzles);
  base.position.set(17,.32,18); base.scale.setScalar(.81);
  host.position.set(.5,.62,-.22);
  yaw.position.set(.82,.5,.2); pitch.position.set(.21,.17,-.43);
  muzzles[0].position.set(1.3,.08,.08); muzzles[1].position.set(1.3,-.02,-.08);
  const gun={fixed:false,yaw,pitch,muzzles,lift:{rest:.5,stroke:.26,start:.44,end:-.27}};
  for(let i=0;i<120;i++){
    base.rotation.set(.07*Math.sin(i),.042*i,.11*Math.cos(i));
    drum.rotation.x = i * .37;
    slide.position.x=-.14*Math.sin(.4*i);
    host.rotation.y=-i*.09;
    const point=new T.Vector3(17+Math.cos(i)*6,.1+(i%4),18+Math.sin(i)*6);
    base.updateMatrixWorld(true);
    layGun(gun,host.matrixWorld,point,i%2,false,drum);
    base.updateMatrixWorld(true);
    const tip=muzzles[i%2].matrixWorld;
    const axis=new T.Vector3().setFromMatrixColumn(tip,0).normalize();
    const line=point.clone().sub(new T.Vector3().setFromMatrixPosition(tip)).normalize();
    assert.ok(line.dot(axis)>.99999999);
  }
});
