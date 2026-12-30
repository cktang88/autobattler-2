import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {assaultCooler} from '../src/client/proto3d/foundry/impeller.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {solidsFor,obstacle,obstruction} from '../src/client/render3d/bore-clearance.ts'
import {frameGuns} from '../src/shared/frames.ts'
import {MODULE_BY_ID} from '../src/shared/parts.ts'
import {recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'

function build(gun:string,far=false,chassis='juggernaut'){
  const rig=buildFoundryUnit({id:'j',name:chassis,chassis,mobility:'treads',mounts:chassis==='crab'?[gun,null,null]:[gun,null]},0,far,()=>new T.Mesh())
  rig.root.scale.setScalar(foundryScale(rig.S))
  rig.root.updateMatrixWorld(true)
  return rig
}

test('Juggernaut exchangers counter-rotate at rest with clear rotors below their protective rails',()=>{
  const unit=build('plasmaorb')
  const hull=unit.body.getObjectByName('hull') as T.Mesh
  const rotors=unit.body.getObjectsByProperty('name','rotor')
  assert.equal(rotors.length,2)
  assert.equal(build('plasmaorb',true).body.getObjectsByProperty('name','rotor').length,0)
  unit.animate(.071,.016,0)
  assert.ok(Math.abs(rotors[0].rotation.y)>.3)
  assert.equal(rotors[0].rotation.y,-rotors[1].rotation.y)
  const parts=solidsFor(unit,[hull])
  const {x,y,z,r}=assaultCooler
  // Sweep the entire blade height, inside the rolled lip but outside
  // the hub. The strainer above it and stators below it are fixed.
  for(const side of [-1,1])for(let i=0;i<32;i++)for(const k of [.243,.5,.71,.805]){
    const a=i*Math.PI/16
    const lo=new T.Vector3(x+r*k*Math.cos(a),y+.017,side*(z+r*k*Math.sin(a)*hull.scale.x/hull.scale.z))
    const hi=lo.clone()
    hi.y=y+.035
    assert.ok(!obstacle(parts,undefined,0,lo.applyMatrix4(hull.matrixWorld),hi.applyMatrix4(hull.matrixWorld)),[side,i,k].join('/'))
  }
})

for(const chassis of ['juggernaut','crab'])test(chassis+' keeps a fixed projector seat clear through traverse and recoil',()=>{
  const tip=new T.Vector3(),axis=new T.Vector3(),start=new T.Vector3(),edge=new T.Vector3()
  for(const gun of frameGuns(chassis,0))for(const far of [false,true]){
    if(MODULE_BY_ID.get(gun)!.projectile==='melee')continue
    const unit=build(gun,far,chassis)
    const t=unit.turrets[0],seat=t.yaw.position.clone()
    assert.ok(t.sweep,gun)
    const [left,right]=t.sweep
    assert.ok(left<-Math.PI/2&&right>1.15&&right<2&&left>-2,gun)
    const local=new T.Vector3()
    const meshes:T.Mesh[]=[]
    unit.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(unit,meshes)
    // Also test the mounting race surrounding the pin, usually skipped
    // for self casts. Held near targets still drive the mechanism.
    meshes.forEach((o,i)=>{if(o.name==='bearing0')parts.owner[i]=-1})
    const radius=.5*(t.boreDiameter??.016*unit.W)*unit.root.scale.x
    const heights=MODULE_BY_ID.get(gun)!.targetsAir?[.42,2.3]:[.42]
    for(const y of heights)for(let i=0;i<12;i++)for(const r of [1.8,2.5,3,5.5,11,16]){
      const a=i*Math.PI/6
      const target=new T.Vector3(r*Math.cos(a),y,r*Math.sin(a))
      unit.animate(.16*i+.11*r,.016,1,a)
      unit.root.updateMatrixWorld(true)
      const body=unit.body.quaternion.clone()
      for(let j=0;j<t.muzzles.length;j++){
        if(i%2)recoilKick(t,1,9,j)
        recoilRelax(t,.025)
        layGun(t,t.yaw.parent!.matrixWorld,target,j)
        t.yaw.updateMatrixWorld(true)
        const id=[gun,far,i,r,y,j].join('/')
        assert.ok(unit.body.quaternion.equals(body),id)
        assert.ok(t.yaw.position.equals(seat),id+' moved the bearing')
        assert.ok(t.yaw.rotation.y>=-right-1e-6&&t.yaw.rotation.y<=-left+1e-6,id)
        if(r>=5.5){
          t.yaw.parent!.worldToLocal(local.copy(target)).sub(seat)
          const span=Math.hypot(local.x,local.z)
          const request=Math.atan2(local.z,local.x)-Math.asin(t.muzzles[j].position.z/span)
          const stop=request<left||request>right
          assert.equal(t.atStop,stop,id)
          if(!stop)assert.equal(obstruction(parts,undefined,0,t,j,target),null,id)
        }
        const loc=t.muzzles[j].matrixWorld
        tip.setFromMatrixPosition(loc)
        axis.setFromMatrixColumn(loc,0).normalize()
        const back=start.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip).dot(axis)
        start.copy(tip).addScaledVector(axis,back)
        assert.equal(obstacle(parts,undefined,0,start,tip)?.name,undefined,id)
        edge.setFromMatrixColumn(loc,1).normalize().multiplyScalar(-radius)
        assert.equal(obstacle(parts,undefined,0,start.add(edge),tip.add(edge))?.name,undefined,id)
        recoilRelax(t,1)
      }
    }
  }
})
