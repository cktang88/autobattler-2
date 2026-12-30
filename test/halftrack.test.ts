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
  const solids=solidsFor(u,meshes);
  // Verify all paired bearing stubs. Ignoring the gun's entire mount
  // here would let a continuous cross shaft pass through both bores.
  meshes.forEach((m,i)=>{if(m.name==='bearing0')solids.owner[i]=-1});
  const tip=new T.Vector3(), start=new T.Vector3(), axis=new T.Vector3();
  function aim(point:T.Vector3,tube:number){
    const t=u.turrets[0], m=t.muzzles[tube];
    layGun(t,t.yaw.parent!.matrixWorld,point,tube);
    u.root.updateMatrixWorld(true);
    tip.setFromMatrixPosition(m.matrixWorld);
    axis.setFromMatrixColumn(m.matrixWorld,0).normalize();
    // Project the trunnion onto this particular bore. Measure the
    // signed distance before reusing the pivot vector for the start.
    start.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip);
    const back=start.dot(axis);
    const label=chassis+' '+gun+' tube '+tube+' at '+point.toArray()+', far='+far;
    assert.ok(back<0,label);
    start.copy(tip).addScaledVector(axis,back);
    assert.equal(obstacle(solids,undefined,0,start,tip)?.name,undefined,label);
    if(t.boreDiameter){
      // Exercise the aperture rim as well as its centre. Check the
      // cheek journals laterally and the visor/array at depression.
      for(const column of [1,2])for(const side of [-1,1]){
        const rim=new T.Vector3().setFromMatrixColumn(m.matrixWorld,column)
          .setLength(side*.5*t.boreDiameter*u.root.scale.x);
        const edge=obstacle(solids,undefined,0,start.clone().add(rim),tip.clone().add(rim));
        assert.equal(edge?.name,undefined,label+' rim '+side*column);
      }
    }
  }
  return {u,solids,aim};
}

test('Aegis keeps a fixed race and scans independently behind both traverse stops',()=>{
  const point=new T.Vector3();
  for(const far of [true,false])for(const gun of frameGuns('aegis',0)){
    const {u,solids,aim}=assemble('aegis',gun,far);
    const t=u.turrets[0], scan=u.body.getObjectByName('aegisArray')!.parent!;
    const seat=t.yaw.position.clone();
    u.animate(1,.05,0);
    assert.ok(Math.abs(scan.rotation.y)>1);
    for(const tube of t.muzzles.keys()){
      for(let j=-18;j<18;j++){
        const a=j*Math.PI/18;
        u.animate(j*.23,.05,.6);
        for(const r of [1,1.75,8]){
          point.set(Math.cos(a)*r,.42,Math.sin(a)*r);
          aim(point,tube);
          const blocked=obstruction(solids,undefined,0,t,tube,point);
          const label=[gun,far,tube,j,r].join('/');
          assert.ok(t.yaw.position.equals(seat),label);
          // Both broadsides remain live, including the low near shot.
          // The complete aft sector belongs to the turning antenna.
          if(Math.abs(j)>9){
            assert.ok(t.atStop&&blocked,label);
            assert.equal(Math.abs(t.yaw.rotation.y),1.72,label);
          }else if(r===8||(r===1.75&&Math.abs(j)===9)){
            assert.equal(blocked,null,label);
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

test('the lower Carriage rocket cells clear both the visor and the outer optic rails at minimum range',()=>{
  const target=new T.Vector3();
  for(const far of [true,false]){
    const {u,aim}=assemble('carriage','rockets',far);
    const t=u.turrets[0];
    assert.equal(t.muzzles.length,4);
    for(const tube of t.muzzles.keys())for(let degree=-48;degree<=48;degree+=3){
      const a=degree*Math.PI/180;
      target.set(.8*Math.cos(a),.42,.8*Math.sin(a));
      aim(target,tube);
    }
  }
});

test('Warden raises its blade for travel without entering the gun envelope',()=>{
  const point=new T.Vector3();
  for(const far of [true,false])for(const gun of frameGuns('warden',0)){
    const {u,solids,aim}=assemble('warden',gun,far);
    const t=u.turrets[0], blade=u.body.getObjectByName('roadBlade')!;
    let floor=0;
    for(const speed of [0,.5,1,0]){
      u.animate(3,.05,speed);
      u.root.updateMatrixWorld(true);
      const height=new T.Box3().setFromObject(blade,true).min.y;
      assert.ok(height>.012&&height<.15,'blade edge '+height);
      if(speed===0){
        if(floor)assert.ok(Math.abs(height-floor)<1e-5);
        floor=height;
        continue;
      }
      assert.ok(height-floor>speed*.06);
      for(const tube of t.muzzles.keys())for(let j=-10;j<=10;j++){
        const a=j*Math.PI/30;
        for(const r of [.8,1.3,6]){
          point.set(Math.cos(a)*r,.42,Math.sin(a)*r);
          aim(point,tube);
          if(r===6)assert.equal(obstruction(solids,undefined,0,t,tube,point),null);
        }
      }
    }
  }
});
