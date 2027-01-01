import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Mesh, Vector3 } from 'three';
import { foundryEnabled, setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts';
import { obstacle } from '../src/client/render3d/bore-clearance.ts';
import { UnitLayer } from '../src/client/render3d/units-adapter.ts';
import { frameErrors } from '../src/shared/frames.ts';

function design(gun:string|null,other=gun){
  const d={id:'lift',name:'Lift',chassis:'warlord',mobility:'titanlegs',mounts:['shieldH',gun,other,'pointdef']};
  assert.deepEqual(frameErrors(d),[]);
  return d;
}

// Inspect the shaft positions on the drawn meshes. The crank's upper eye
// must share a pin with the free end of the piston at either elevation stop.
function checkRam(world:(name:string)=>Matrix4,side:number,angle:number) {
  const crank=world('liftCrank'+side),tube=world('liftCylinder'+side),rod=world('liftRod'+side);
  const z=side?.477:-.477;
  const pin=new Vector3(0,.052,z).applyMatrix4(crank);
  assert.ok(pin.distanceTo(new Vector3(0,0,z).applyMatrix4(rod))<1e-6);
  const end=new Vector3(-.144,0,z).applyMatrix4(rod).applyMatrix4(tube.clone().invert());
  assert.ok(Math.hypot(end.y,end.z-z)<1e-6);
  assert.ok(end.x>.01 && end.x<.118,'ram bottomed out or left its sleeve');
  const shaft=new Vector3(1,0,0).transformDirection(crank);
  assert.ok(Math.abs(shaft.y-Math.sin(angle))<1e-6,'the other gun drove this crank');
}

test('Warlord lift cylinders follow independently through elevation, traverse and marching',()=>{
  for(const far of [false,true]){
    const u=buildFoundryUnit(design('plasma'),0,far,()=>new Mesh());
    const [a,b]=u.turrets.filter(t=>t.muzzles.length);
    const world=(key:string)=>u.linkage!.getObjectByName(key)!.children[0].matrixWorld;
    for(let i=0;i<=24;i++){
      const f=i/24;
      u.animate(f,.016,.8,1);
      a.yaw.rotation.y=4*f;
      a.pitch.rotation.z=-.872+2.4*f;
      b.pitch.rotation.z=.91-1.7*f;
      u.root.updateMatrixWorld(true);
      checkRam(world,0,a.pitch.rotation.z);
      checkRam(world,1,b.pitch.rotation.z);
    }
  }
});

test('Warlord plasma heels clear the chest and fork at both cross-aim limits',()=>{
  for(const far of [false,true]){
    const u=buildFoundryUnit(design('plasma'),0,far,()=>new Mesh());
    const gun=u.turrets[1];
    const meshes=['hull','bearing1'].map(key=>u.root.getObjectByName(key) as Mesh);
    const parts={meshes,owner:[-1,-1]};
    for(const yaw of [-.48,-.38,0,.38,.48])for(let j=-8;j<=15;j++){
      gun.pitch.rotation.set(0,yaw,.1*j);
      u.root.updateMatrixWorld(true);
      for(const y of [-.02,.027,.061])for(const z of [-.055,.055]){
        const point=(x:number)=>new Vector3(x,y,z).multiplyScalar(u.W).applyMatrix4(gun.pitch.matrixWorld);
        const hit=obstacle(parts,undefined,undefined,point(-.17),point(-.05));
        assert.equal(hit?.name,undefined,[far,yaw,j,y,z].join('/'));
      }
    }
  }
});

test('Warlord battle instances solve their own rams and retain the empty side of a single fit',ctx=>{
  const previous=foundryEnabled(),globals=globalThis as {document?:unknown},old=globals.document;
  const canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>canvas})};
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{
    layer.dispose();
    setFoundryEnabled(previous);
    if(old===undefined)delete globals.document;
  });
  const fit=design('cannon');
  const left=layer.acquire(fit,0),right=layer.acquire(fit,0);
  for(const [rig,high] of [[left,1],[right,2]] as const){
    rig.lay(1,new Vector3(9,high===1?8:.25,2));
    rig.lay(2,new Vector3(9,high===2?8:.25,2));
    rig.update(.05);
  }
  for(const rig of [left,right]){
    const world=(name:string)=>{
      const out=new Matrix4();
      rig.meshMatrix(rig.tpl.solids.meshes.findIndex(m=>m.name===name),out);
      return out;
    };
    assert.ok(Math.abs(rig.all[1].pitch.rotation.z-rig.all[2].pitch.rotation.z)>.2);
    checkRam(world,0,rig.all[1].pitch.rotation.z);
    checkRam(world,1,rig.all[2].pitch.rotation.z);
  }
  const solo=buildFoundryUnit(design(null,'cannon'),0,false,()=>new Mesh());
  const empty=buildFoundryUnit(design(null),0,false,()=>new Mesh());
  assert.equal(solo.linkage?.children.length,3);
  assert.equal(empty.linkage,undefined);
  for(const [u,key] of [[solo,'bearing1'],[empty,'hull']] as const){
    const fork=u.root.getObjectByName(key) as Mesh;
    fork.geometry.computeBoundingBox();
    const {min,max}=fork.geometry.boundingBox!;
    assert.ok(min.z<-.42 && max.z>.42,'an unarmed side lost its shoulder');
  }
});
