import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {projectorWorks} from '../src/client/proto3d/foundry/projectorWorks.ts'

test('swept jackets expose the machined outer wall and the liner through its opening',()=>{
  for(const far of [false,true])for(const reversed of [false,true]){
    const p=projectorWorks(far), part=p.section(p.slide)
    const wall:[number,number][]=[[0,90],[0,130],[216,130],[222,90]]
    part.casing('steel',0,0,0,1.6,reversed?wall.reverse():wall,36,12)
    part.seal()
    p.gun.updateMatrixWorld(true)
    // Front side only, as used by the instanced field material.
    const hit=(y:number,dy:number)=>new T.Raycaster(new T.Vector3(.115,y,0),new T.Vector3(0,dy,0))
      .intersectObject(p.slide,true)[0]
    const outside=hit(.2,-1),inside=hit(0,1)
    assert.ok(outside && Math.abs(outside.point.y-.13)<.005,'outer jacket')
    assert.ok(inside && Math.abs(inside.point.y-.09)<.005,'inside liner')
    assert.ok(outside.face!.normal.y>.95 && inside.face!.normal.y<-.95)
  }
})
