import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {aimTurret,recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'

test('Monarch clears its own yaw table and fenders when tracking a low contact with either tube',()=>{
  for(const far of [false,true]){
    const unit=buildFoundryUnit({id:'test',name:'Monarch',chassis:'colossus',mobility:'treads',
      mounts:['twin120',null,null,null]},0,far,()=>new T.Mesh())
    unit.root.scale.setScalar(foundryScale(unit.S))
    unit.root.updateMatrixWorld(true)
    const [gun]=unit.turrets
    assert.equal(gun.muzzles.length,2)
    assert.ok(gun.second)
    assert.equal(gun.muzzles[0].parent,gun.recoil)
    assert.equal(gun.muzzles[1].parent,gun.second)
    assert.equal(gun.muzzles[0].position.z,-gun.muzzles[1].position.z)
    assert.ok(Math.abs(gun.muzzles[0].position.z)>gun.boreDiameter!*.5)
    const meshes:T.Mesh[]=[]
    unit.root.traverse(m=>{if(m instanceof T.Mesh)meshes.push(m)})
    const parts=solidsFor(unit,meshes)
    // Count our own turntable too. An overlong center web under the
    // breech used to strike the bore at full depression over the tail.
    const table=meshes.findIndex(m=>m.name==='bearing0')
    assert.ok(table>=0)
    parts.owner[table]=-1
    for(let deg=-180;deg<180;deg+=2){
      const angle=deg*Math.PI/180
      const target=new T.Vector3(2.85*Math.cos(angle),.28,2.85*Math.sin(angle))
      for(const [i,tip] of gun.muzzles.entries()){
        layGun(gun,gun.yaw.parent!.matrixWorld,target,i)
        gun.yaw.updateMatrixWorld(true)
        const dir=new T.Vector3().setFromMatrixColumn(tip.matrixWorld,0).normalize()
        const origin=tip.getWorldPosition(new T.Vector3())
        assert.ok(new T.Ray(origin,dir).distanceToPoint(target)<1e-6)
        assert.equal(obstruction(parts,undefined,0,gun,i,target),null,'traverse '+deg+' tube '+i+' far '+far)
      }
    }
    // Retract while turning across the idler. Challenge the physical
    // stop each frame, before the normal pitch servo can recover.
    const lift=gun.lift!
    for(let k=0;k<34;k++){
      gun.pitch.rotation.z=-.8
      aimTurret(gun,15,0,1/60,6)
      gun.yaw.updateMatrixWorld(true)
      for(const tip of gun.muzzles){
        const dir=new T.Vector3().setFromMatrixColumn(tip.matrixWorld,0).normalize()
        const down=new T.Vector3().setFromMatrixColumn(tip.matrixWorld,1).normalize().negate()
        const scale=foundryScale(unit.S)
        const lip=tip.getWorldPosition(new T.Vector3()).addScaledVector(down,.095*scale)
        const start=lip.clone().addScaledVector(dir,-tip.position.x*scale)
        assert.equal(obstacle(parts,undefined,0,start,lip),null,'retract frame '+k)
      }
    }
    assert.ok(gun.yaw.position.y<lift.rest+.001)
    assert.ok(gun.pitch.rotation.z>-.19)
    recoilKick(gun,1,9,1)
    recoilRelax(gun,.025)
    assert.ok(gun.second.position.x<0)
    assert.equal(gun.recoil.position.x,0)
    recoilRelax(gun,1)
    assert.ok(Math.abs(gun.second.position.x)<1e-7)
  }
})
