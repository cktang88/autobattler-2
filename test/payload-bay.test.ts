import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { CHASSIS_BY_ID } from '../src/shared/parts.ts'
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts'

test('bay hardware rides each door to the centre seam without trapping a fin or leaving a fixed strap',()=>{
  for(const [id,store] of [
    ['bomberhull','bombs'],['deltawing','clusterbombs'],['stratobomber','heavybomb'],
    ['superfortress','stuncluster'],['strategic','empbomb'],['bomberhull','stunbomb'],
  ]){
    const mounts=CHASSIS_BY_ID.get(id)!.mounts.map((_,i)=>i===0?store:null)
    const u=buildFoundryUnit({id,name:id,chassis:id,mobility:id==='bomberhull'?'gravlift':'jet',mounts},
      0,false,()=>new T.Mesh())
    u.root.updateMatrixWorld(true)
    const t=u.turrets[0]
    const receiver=t.pitch.getObjectByName('0receiver') as T.Mesh
    // Work in the actual packed hinge frame. Its longitudinal scale
    // differs between a short wing and a long fuselage mount.
    const load=new T.Box3().setFromObject(t.ammo!,true).applyMatrix4(receiver.matrixWorld.clone().invert())
    const {machine,position}=receiver.geometry.attributes
    let hingeY=Infinity,fixedY=Infinity
    for(const side of [-1,1]){
      let seat=Infinity,seam=Infinity,under=Infinity,drop=Infinity
      for(let i=0;i<machine.count;i++){
        if(machine.getX(i)!==6){
          fixedY=Math.min(fixedY,position.getY(i))
          continue
        }
        if(Math.sign(machine.getZ(i))!==side)continue
        const y=machine.getY(i)/8192,z=machine.getZ(i)/8192
        const dy=position.getY(i)-y,dz=position.getZ(i)-z
        hingeY=Math.min(hingeY,y)
        seat=Math.min(seat,Math.hypot(dy,dz))
        drop=Math.min(drop,side*position.getZ(i)-Math.max(load.max.z,-load.min.z))
        // Quantised closed stop in metal.ts, including hinge straps
        // and the folded webs on the outside of the leaf.
        const angle=machine.getW(i)/8192,c=Math.cos(angle),s=Math.sin(angle)
        seam=Math.min(seam,side*(z+s*dy+c*dz))
        under=Math.min(under,load.min.y-(y+c*dy-s*dz))
      }
      const key=id+' '+store+' side '+side
      assert.ok(seat<.01,key+' misses the pin')
      assert.ok(seam>.005&&seam<.013,key+' centre seam '+seam)
      assert.ok(under>.01,key+' clips a stowed casing or fin')
      assert.ok(drop>.015,key+' blocks the departing store')
    }
    // Only the radius of the knuckle can project below a closed door.
    assert.ok(fixedY>=hingeY-.036,id+' leaves a fixed part below the hinge')
  }
})
