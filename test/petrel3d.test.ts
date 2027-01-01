import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts';
import { petrelPads } from '../src/client/proto3d/foundry/repulsors.ts';
import { solidMoments } from '../scripts/3d/mech-load.ts';
import { obstacle, obstruction, solidsFor } from '../src/client/render3d/bore-clearance.ts';
import { layGun } from '../src/client/render3d/fireControl.ts';
import { frameDrive, frameGuns } from '../src/shared/frames.ts';
import { fireOffsets } from '../src/shared/mountgeo.ts';

function build(part:string,far:boolean){
  const d={id:'petrel',name:'Petrel',chassis:'petrel',mobility:frameDrive('petrel'),mounts:[part]};
  const unit=buildFoundryUnit(d,0,far,()=>new T.Mesh());
  const meshes:T.Mesh[]=[];
  unit.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)});
  unit.root.updateMatrixWorld(true);
  return {d,unit,meshes};
}

test('Petrel rotors turn inside the shrouds at idle and the steering vanes oppose lateral thrust',()=>{
  for(const far of [true,false]){
    const {unit,meshes}=build('laser',far);
    const rotors=unit.body.children.filter(o=>o.name==='rotor');
    assert.equal(rotors.length,2);
    const parts=solidsFor(unit,meshes.filter(m=>m.name==='hull'));
    assert.ok(parts.meshes.length);
    for(const rotor of rotors){
      const blades=rotor.children[0] as T.Mesh;
      const pos=blades.geometry.getAttribute('position');
      let tip=0;
      for(let i=0;i<pos.count;i++)
        tip=Math.max(tip,Math.hypot(pos.getX(i)*blades.scale.x,pos.getZ(i)*blades.scale.z));
      assert.ok(tip>.18*unit.W);
      const start=new T.Vector3(),end=new T.Vector3();
      for(let i=0;i<64;i++){
        const a=i*Math.PI/32;
        for(const h of [-.009,.016]){
          const at=(v:T.Vector3,r:number)=>v.set(r*Math.cos(a),h*unit.W,r*Math.sin(a)).add(rotor.position);
          at(start,.052*unit.W);at(end,tip+.00035);
          assert.equal(obstacle(parts,undefined,0,start,end)?.name,undefined,[far,a,h].join('/'));
        }
      }
    }
    unit.animate(.12,.016,0);
    assert.ok(Math.abs(rotors[0].rotation.y)>.2);
    assert.equal(rotors[0].rotation.y,-rotors[1].rotation.y);
    const vane=unit.body.getObjectByName('vector')!;
    for(const sign of [-1,1]){
      unit.animate(.28,.016,1,sign*Math.PI/2);
      assert.ok(sign*unit.body.rotation.x>.05);
      assert.ok(sign*vane.rotation.y<-.22);
    }
  }
});

test('Petrel field rings align with the ground wash and remain clear of the deck during a full bank',()=>{
  const [pin,bow]=petrelPads;
  for(const far of [true,false]){
    const {unit,meshes}=build('laser',far);
    const hull=meshes.find(m=>m.name==='hull')!;
    const rim=hull.geometry.attributes.position;
    // Find the actual forward exit rims on the casting, including the
    // simplified distant model. Both must match their ground spill.
    for(const s of [-1,1]){
      const x=bow.x*unit.L/unit.W;
      let points=0;
      for(let i=0;i<rim.count;i++){
        const r=Math.hypot(rim.getX(i)-x,rim.getZ(i)-s*bow.z);
        if(Math.abs(r-bow.r)<.001 && Math.abs(rim.getY(i)-bow.y)<.004)points++;
      }
      assert.ok(points>=8,'missing bow coil '+s);
    }
    const pads=unit.body.children.filter(o=>o.name==='fieldShoe');
    assert.equal(pads.length,2);
    for(const pad of pads){
      assert.equal(pad.position.y,pin.y*unit.W);
      assert.equal(Math.abs(pad.position.z),pin.z*unit.W);
      assert.ok(Math.abs(pad.position.x-pin.x*unit.L)<1e-6);
      const ring=pad.children[0] as T.Mesh;
      const pos=ring.geometry.getAttribute('position');
      for(let i=0;i<pos.count;i++)assert.ok(Math.hypot(pos.getX(i),pos.getZ(i))>.14);
    }
    for(let i=0;i<12;i++){
      unit.animate(i/2,.016,1,Math.PI*i/6);
      unit.root.updateMatrixWorld(true);
      assert.ok(new T.Box3().setFromObject(hull,true).min.y>0);
      for(const pad of pads){
        const up=new T.Vector3(0,1,0).transformDirection(pad.matrixWorld);
        assert.ok(up.y>.9998,'ring should stay level while the hull banks');
        assert.ok(new T.Box3().setFromObject(pad,true).min.y>0);
      }
    }
  }
});

test('Petrel keeps the fork seated during a strafe and stops before either nacelle',()=>{
  for(const gun of frameGuns('petrel',0))for(const far of [true,false]){
    const {unit,d,meshes}=build(gun,far);
    const [aft,bow]=petrelPads;
    const cg=solidMoments(meshes.filter(m=>m.geometry.attributes.position),unit.root,unit.L).center;
    assert.ok(cg.x>aft.x && cg.x<bow.x,'fitted mass outside lift stations');
    const offset=fireOffsets(d)[0],t=unit.turrets[0];
    const p=t.pitch.getWorldPosition(new T.Vector3());
    assert.ok(Math.hypot(p.x-offset.x,p.z-offset.y)<1e-6);
    const rest=t.yaw.position.y;
    const parts=solidsFor(unit,meshes);
    // Include the yaw fork, which the normal live ray skips.
    meshes.forEach((m,i)=>{if(m.name.startsWith('bearing'))parts.owner[i]=-1});
    unit.root.scale.setScalar(foundryScale(unit.S));
    const tip=new T.Vector3(),axis=tip.clone(),goal=tip.clone();
    for(let j=0;j<32;j++){
      const a=j*Math.PI/16;
      unit.animate(.04*j,.04,1,a);
      unit.root.updateMatrixWorld(true);
      for(const [r,y] of [[1,.25],[4,.42],[1.1,2.3],[7,4.5]]){
        goal.set(r*Math.cos(a),y,r*Math.sin(a));
        for(const [i,marker] of t.muzzles.entries()){
          layGun(t,t.yaw.parent!.matrixWorld,goal,i);
          t.yaw.updateMatrixWorld(true);
          const label=[gun,far,j,r,y,i].join('/');
          assert.equal(t.yaw.position.y,rest,label);
          const held=Math.min(j,32-j)>=(r===1.1?12:13);
          assert.equal(t.atStop,held,label);
          tip.setFromMatrixPosition(marker.matrixWorld);
          axis.setFromMatrixColumn(marker.matrixWorld,0).normalize();
          t.pitch.getWorldPosition(p);
          const back=p.sub(tip).dot(axis);
          assert.equal(obstacle(parts,undefined,0,p.copy(tip).addScaledVector(axis,back),tip),null,label);
          if(held){
            assert.equal(Math.abs(t.yaw.rotation.y),2.48,label);
            assert.ok(obstruction(parts,undefined,0,t,i,goal),label);
            continue;
          }
          assert.equal(obstruction(parts,undefined,0,t,i,goal),null,label);
          assert.ok(p.subVectors(goal,tip).normalize().dot(axis)>.999999,label);
        }
      }
    }
  }
});
