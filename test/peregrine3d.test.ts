import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts'
import { aimTurret } from '../src/client/proto3d/weapons3d.ts'
import { peregrineDuct } from '../src/client/proto3d/foundry/impeller.ts'

test('Peregrine clears the observation dome and both lift disks through a depressed traverse', () => {
  const design = { id:'coil', name:'Peregrine', chassis:'saucer', mobility:'hover', mounts:['tesla',null,null] }
  const v = new T.Vector3()
  for (const far of [false,true]) {
    const unit = buildFoundryUnit(design,0,far,()=>new T.Mesh())
    const t = unit.turrets[0], hull = unit.root.getObjectByName('hull')!
    const parked = t.yaw.position.y
    assert.ok(t.yaw.position.x>0)
    t.pitch.rotation.z = -.34
    let overDome = false
    for (let i=0;i<=72;i++) {
      const angle = Math.PI*i/36
      aimTurret(t,30*Math.cos(angle),30*Math.sin(angle),1)
      unit.root.updateMatrixWorld(true)
      const local = hull.matrixWorld.clone().invert()
      t.pitch.traverse(o => {
        if (!(o instanceof T.Mesh)) return
        const matrix = local.clone().multiply(o.matrixWorld)
        const positions = o.geometry.getAttribute('position')
        for (let k=0;k<positions.count;k++) {
          v.fromBufferAttribute(positions,k).applyMatrix4(matrix)
          // Bound the elliptical glass and roof together, including the hatch.
          if (Math.hypot((v.x+.163)/.87,v.z)<.189) {
            overDome = true
            assert.ok(v.y>.392,'projector clips the observation cell')
          }
          const {x,z,r} = peregrineDuct
          assert.ok(Math.hypot(v.x-x,Math.abs(v.z)-z)>r*1.1,'projector crosses a fan')
        }
      })
    }
    assert.ok(overDome)
    assert.equal(t.yaw.position.y,parked)
  }
})
