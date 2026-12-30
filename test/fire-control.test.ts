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

test('a range-driven bearing lifts before elevation is solved, independent of traverse and model scale',()=>{
  const base=new T.Group(), yaw=new T.Group(), pitch=new T.Group(), tip=new T.Group();
  base.add(yaw); yaw.add(pitch); pitch.add(tip);
  base.scale.setScalar(.83);
  base.position.set(48,.31,46);
  base.rotation.set(.07,2,.12);
  yaw.position.set(-.16,.3,.045);
  pitch.position.set(.082,.276,0);
  tip.position.set(.9,-.03,.02);
  const gun={fixed:false,yaw,pitch,muzzles:[tip],lift:{rest:.3,stroke:.4,start:10,end:4,byRange:true}};
  base.updateMatrixWorld(true);
  for(const angle of [0,.7,Math.PI,-2])for(const [range,height] of [[12,.3],[7,.5],[3,.7],[4,.7],[10,.3]]) {
    const target=base.localToWorld(new T.Vector3(yaw.position.x+range*Math.cos(angle),0,yaw.position.z+range*Math.sin(angle)));
    layGun(gun,base.matrixWorld,target,0);
    base.updateMatrixWorld(true);
    assert.ok(Math.abs(yaw.position.y-height)<1e-6);
    const line=target.clone().sub(tip.getWorldPosition(new T.Vector3())).normalize();
    assert.ok(line.dot(new T.Vector3().setFromMatrixColumn(tip.matrixWorld,0).normalize())>.99999999);
  }
});

test('a belly mount respects the wing root above it, then clears the stop as its target passes',()=>{
  const yaw = new T.Group(), pitch = new T.Group(), tip = new T.Group();
  yaw.add(pitch); pitch.add(tip); tip.position.x=.52;
  const gun={yaw,pitch,muzzles:[tip],fixed:false,atStop:false,
    elevation:(c:number)=>.2+.1*c, depression:()=>1.05};
  const parent = new T.Matrix4();
  for (const sign of [-1,1]) {
    layGun(gun,parent,new T.Vector3(sign,2,0),0);
    assert.ok(gun.atStop);
    assert.ok(Math.abs(pitch.rotation.z-(.2+sign*.1))<1e-6);
    layGun(gun,parent,new T.Vector3(0,3,0),0);
    assert.ok(gun.atStop);
    layGun(gun,parent,new T.Vector3(sign*4,-1,0),0);
    assert.ok(!gun.atStop);
    assert.ok(Math.abs(pitch.rotation.z-Math.atan2(-1,4))<1e-6);
  }
});

test('a vertical mast on a hand uses its wrist offset exactly once through a torso turn',()=>{
  const base=new T.Group(), yaw=new T.Group(), pitch=new T.Group(), mast=new T.Object3D();
  base.position.set(11,.8,4);
  base.rotation.y=.717;
  base.scale.setScalar(.96);
  yaw.position.y=8;
  pitch.position.set(2.373,1.372,-2.359);
  mast.position.set(2.373,4.261,-2.359);
  base.add(yaw);yaw.add(pitch,mast);
  const gun={yaw,pitch,muzzles:[mast],fixed:false};
  for(let i=0;i<32;i++){
    const point=new T.Vector3(11+Math.cos(i)*6,.42,4+Math.sin(i)*6);
    base.updateMatrixWorld(true);
    layGun(gun,base.matrixWorld,point,0);
    const target=yaw.worldToLocal(point.clone());
    assert.ok(Math.abs(target.z-mast.position.z)<1e-6);
    assert.ok(target.x>mast.position.x);
  }
});

test('a limited race seats on its own stops, including through a hull wrap and with off-axis fire',()=>{
  const base=new T.Group(), yaw=new T.Group(), pitch=new T.Group(), tip=new T.Group();
  base.add(yaw); yaw.add(pitch); pitch.add(tip);
  base.rotation.y=3.1;
  base.position.set(17,2,8);
  yaw.position.set(.45,.33,-.68);
  tip.position.set(.87,0,.1);
  const gun={fixed:false,yaw,pitch,muzzles:[tip],sweep:[-1,1.8] as const,atStop:false};
  base.updateMatrixWorld(true);
  for (const angle of [-3.14,-1.5,-1,-.8,0,1.8,1.89,2.9]) {
    const line=new T.Vector3(4,0,.1).applyAxisAngle(new T.Vector3(0,1,0),-angle);
    const target=base.localToWorld(line.add(yaw.position));
    layGun(gun,base.matrixWorld,target,0);
    assert.equal(gun.atStop,angle < -1 || angle > 1.8);
    assert.ok(Math.abs(yaw.rotation.y+T.MathUtils.clamp(angle,-1,1.8))<1e-7);
    assert.equal(yaw.position.y,.33);
  }
});

test('a stopped gun crosses the nose between flanks while a free gun can take the short way',async()=>{
  const {aimTurret}=await import('../src/client/proto3d/weapons3d.ts');
  for(const limited of [true,false]){
    const yaw=new T.Group();
    const gun={yaw,sweep:limited?[-2.2,2.2]:undefined} as import('../src/client/proto3d/weapons3d.ts').Turret;
    yaw.rotation.y=-2.1;
    aimTurret(gun,Math.cos(-2.1),Math.sin(-2.1),.5,1);
    assert.ok(Math.abs(yaw.rotation.y-(limited ? 0 : -Math.PI))<1e-6);
  }
});
