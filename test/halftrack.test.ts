import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts';
import {frameDrive,frameGuns} from '../src/shared/frames.ts';
import {layGun} from '../src/client/render3d/fireControl.ts';
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts';

function assemble(chassis:string,gun:string,far:boolean) {
  const mobility=frameDrive(chassis);
  const d={id:chassis,name:chassis,chassis,mobility,mounts:chassis==='aegis'?[gun,'repair']:[gun]};
  const u=buildFoundryUnit(d,0,far,()=>new T.Mesh());
  u.root.scale.setScalar(foundryScale(u.S));
  u.root.updateMatrixWorld(true);
  const meshes:T.Mesh[]=[];
  u.root.traverse(m=>{if(m instanceof T.Mesh)meshes.push(m)});
  return {u,solids:solidsFor(u,meshes)};
}

test('Aegis scans at rest, raises its race aft and refuses impossible depression without fouling the array',()=>{
  const tip=new T.Vector3(),start=new T.Vector3(),axis=new T.Vector3(),point=new T.Vector3();
  for(const far of [true,false])for(const gun of frameGuns('aegis',0)){
    const {u,solids}=assemble('aegis',gun,far);
    const t=u.turrets[0], scan=u.body.getObjectByName('aegisArray')!.parent!;
    u.animate(1,.05,0);
    assert.ok(Math.abs(scan.rotation.y)>1);
    for(const [tube,m] of t.muzzles.entries()){
      for(let j=-18;j<18;j++){
        const a=j*Math.PI/18;
        u.animate(j*.23,.05,.6);
        for(const r of [1.75,8]){
          point.set(Math.cos(a)*r,.42,Math.sin(a)*r);
          layGun(t,t.yaw.parent!.matrixWorld,point,tube);
          u.root.updateMatrixWorld(true);
          tip.setFromMatrixPosition(m.matrixWorld);
          start.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip);
          axis.setFromMatrixColumn(m.matrixWorld,0).normalize();
          start.copy(tip).addScaledVector(axis,start.dot(axis));
          assert.equal(obstacle(solids,undefined,0,start,tip)?.name,undefined,gun+' in own roof at '+j*10);
          const blocked=obstruction(solids,undefined,0,t,tube,point);
          if(r===8)assert.equal(blocked,null,gun+' out of arc at '+j*10);
          if(j===-18){
            assert.ok(t.yaw.position.y>t.lift!.rest+.3);
            if(r===1.75)assert.equal(blocked,'below depression stop');
          }
        }
      }
    }
  }
});

test('steering tyre and track meet the same ground plane on both production half-tracks',()=>{
  const p=new T.Vector3();
  for(const [id,gun] of [['carriage','cannon75'],['aegis','twin30']])for(const far of [true,false]){
    const {u}=assemble(id,gun,far);
    const gear=u.root.getObjectByName('gear') as T.Mesh;
    const pos=gear.geometry.getAttribute('position');
    let tyre=Infinity, track=Infinity;
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(gear.matrixWorld);
      if(p.x>.15*u.L)tyre=Math.min(tyre,p.y);
      if(p.x<-.19*u.L)track=Math.min(track,p.y);
    }
    assert.ok(Math.abs(tyre)<.003&&Math.abs(track)<.003,id+' wheel '+tyre+' track '+track);
  }
});
