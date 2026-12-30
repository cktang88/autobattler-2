import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts'
import { obstacle, solidsFor } from '../src/client/render3d/bore-clearance.ts'
import { limitPitch } from '../src/client/proto3d/pitchStops.ts'

for(const mounts of [
  ['inferno','cannon'],['inferno','tesla'],['inferno','heavyflak'],
  ['avenger','cannon'],['avenger','tesla'],['skyfortress','cannon']
])test('Warhulk '+mounts.join('/')+' clears its partner when crossing targets at the stops',()=>{
  for(const far of [false,true]){
    const u=buildFoundryUnit({id:'g',name:'g',chassis:'goliath',mobility:'megatracks',mounts},0,far,()=>new T.Mesh())
    const [a,b]=u.turrets,flak=mounts[1]==='heavyflak'
    const main=a.yaw.position.clone(),side=b.yaw.position.clone()
    if(mounts[0]==='inferno'){
      assert.equal(main.z,0)
      assert.ok(main.x<u.L*.65 && main.x>u.L*.58)
      assert.ok(a.pitch.position.y<0)
      assert.deepEqual(a.sweep,(flak?[-72,72]:[-56,56]).map(v=>v*(Math.PI/180)))
    }
    if(flak){
      assert.ok(b.pitch.position.y>0 && b.sweep===undefined)
    }else{
      assert.ok(side.z<-.6*u.W && b.pitch.position.y<0)
      assert.deepEqual(b.sweep,[-127,mounts[0]==='inferno'?31:69].map(v=>v*(Math.PI/180)))
    }
    u.root.scale.setScalar(foundryScale(u.S))
    const rest=new T.Box3().setFromObject(u.root,true)
    assert.ok(Math.max(-rest.min.z,rest.max.z)<=2,'parked carriage invades the adjacent deployment lane')
    const meshes:T.Mesh[]=[]
    u.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(u,meshes)
    meshes.forEach((m,i)=>{if(m.name.startsWith('bearing'))parts.owner[i]=-1})
    const v=new T.Vector3(),tip=new T.Vector3(),axis=new T.Vector3()
    // Order each turret to a different limit, including off-axis poses
    // the single-target acquisition sweep cannot reach simultaneously.
    for(const x of [-.6,0,.6,...(a.sweep??[-1.4,1.4])])for(const y of [0,...(b.sweep??[-1.7,1.7])]){
      a.yaw.rotation.y=-x
      b.yaw.rotation.y=-y
      const pitches=mounts[0]==='inferno'&&!flak?[-1.45,-.217,0,.23,1.4]:[-1.45,0,1.4]
      for(const p of pitches)for(const q of pitches){
        limitPitch(a,p)
        limitPitch(b,q)
        u.root.updateMatrixWorld(true)
        for(const [i,t] of u.turrets.entries()){
          for(const [j,m] of t.muzzles.entries()){
            const label=[far,i,j,x,y,p,q].join(' ')
            axis.setFromMatrixColumn(m.matrixWorld,0).normalize()
            tip.setFromMatrixPosition(m.matrixWorld)
            const k=v.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip).dot(axis)
            v.copy(tip).addScaledVector(axis,k)
            assert.ok(tip.y>.02,label+' ground')
            assert.equal(obstacle(parts,undefined,i,v,tip)?.name,undefined,label+' barrel')
            v.copy(tip).addScaledVector(axis,6)
            assert.equal(obstacle(parts,undefined,i,tip,v)?.name,undefined,label+' line of fire')
          }
        }
      }
    }
    assert.ok(a.yaw.position.equals(main) && b.yaw.position.equals(side))
  }
})
