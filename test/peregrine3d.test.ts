import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts'
import { aimTurret } from '../src/client/proto3d/weapons3d.ts'
import { peregrineDuct } from '../src/client/proto3d/foundry/impeller.ts'
import { layGun } from '../src/client/render3d/fireControl.ts'
import { obstruction, solidsFor } from '../src/client/render3d/bore-clearance.ts'

test('Peregrine stops the coil short of the dome and both fans throughout a depressed traverse', () => {
  const design = { id:'coil', name:'Peregrine', chassis:'saucer', mobility:'hover', mounts:['tesla',null,null] }
  const v = new T.Vector3()
  for (const far of [false,true]) {
    const unit = buildFoundryUnit(design,0,far,()=>new T.Mesh())
    const t = unit.turrets[0], hull = unit.root.getObjectByName('hull')!
    const parked = t.yaw.position.y
    assert.ok(t.yaw.position.x>0)
    t.pitch.rotation.z = -.34
    let atStop = false
    for (let i=0;i<=72;i++) {
      const angle = Math.PI*i/36
      aimTurret(t,30*Math.cos(angle),30*Math.sin(angle),1)
      assert.equal(t.yaw.position.y,parked)
      assert.ok(Math.abs(t.yaw.rotation.y)<=2.11)
      if(i===36)atStop=Math.abs(t.yaw.rotation.y)===2.11
      unit.root.updateMatrixWorld(true)
      const local = hull.matrixWorld.clone().invert()
      t.pitch.traverse(o => {
        if (!(o instanceof T.Mesh)) return
        const matrix = local.clone().multiply(o.matrixWorld)
        const positions = o.geometry.getAttribute('position')
        for (let k=0;k<positions.count;k++) {
          v.fromBufferAttribute(positions,k).applyMatrix4(matrix)
          // Bound the elliptical glass and roof together, including the hatch.
          assert.ok(Math.hypot((v.x+.163)/.87,v.z)>=.189,
            'the coil must never overhang the observation cell')
          const {x,z,r} = peregrineDuct
          assert.ok(Math.hypot(v.x-x,Math.abs(v.z)-z)>r*1.1,'projector crosses a fan')
        }
      })
    }
    assert.ok(atStop)
    assert.equal(t.yaw.position.y,parked)
  }
})

test('Peregrine keeps both broadsides live and protects the observer on single-coil fits',()=>{
  for(const far of [false,true])for(const [type,count,air] of [
    ['prism',1,false],['prism',2,false],['tesla',1,false],['gravity',2,false],['flak',2,true]
  ] as const){
    const design={id:'turn',name:'Peregrine',chassis:'saucer',mobility:'hover',
      mounts:[type,count===2?type:null,null]}
    const u=buildFoundryUnit(design,0,far,()=>new T.Mesh())
    u.root.scale.setScalar(foundryScale(u.S))
    u.root.updateMatrixWorld(true)
    const meshes:T.Mesh[]=[]
    u.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(u,meshes)
    for(const range of [2,10])for(let i=0;i<24;i++){
      const a=i*Math.PI/12
      const p=new T.Vector3(range*Math.cos(a),air?2.8:.37,range*Math.sin(a))
      for(const t of u.turrets){
        layGun(t,t.yaw.parent!.matrixWorld,p,0)
        u.root.updateMatrixWorld(true)
      }
      for(const [j,g] of u.turrets.entries()){
        const label=type+' '+range+' '+i+' station '+j
        const blocked=obstruction(parts,undefined,j,g,0,p)
        if(type==='tesla'){
          const offset=g.yaw.getWorldPosition(new T.Vector3())
          const traverse=Math.abs(Math.atan2(p.z-offset.z,p.x-offset.x))
          assert.equal(g.atStop,traverse>2.11,label)
          if(g.atStop){
            assert.ok(blocked,label)
            continue
          }
        }
        assert.equal(blocked,null,label)
      }
    }
  }
})
