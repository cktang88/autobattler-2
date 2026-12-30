import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {truckGear} from '../src/client/proto3d/foundry/truckGear.ts'
import {cast} from '../src/client/proto3d/foundry/metal.ts'

for(const [id,l,w,n] of [['jackal',3,1.59,6],['mastiff',4.22,2.26,8]] as const){
  test(id+' has independent driven hubs, equal ground contact and an unsteered rear tandem',()=>{
    for(const far of [true,false]){
      const {group,radius}=truckGear(far,id,w,l)
      const hubs=group.children.filter(o=>o instanceof T.Group)
      assert.equal(hubs.length,n)
      const bounds=hubs.map(o=>new T.Box3().setFromObject(o,true))
      for(const b of bounds){
        assert.ok(Math.abs(b.min.y+radius)<1e-6)
        assert.ok(Math.abs(b.max.y-radius)<1e-6)
        assert.ok(Math.max(Math.abs(b.min.z),b.max.z)<.5)
        for(const other of bounds)if(b!==other)assert.ok(!b.intersectsBox(other))
      }
      const mesh=cast(group,0,far,'gear')!
      const {drive}=mesh.geometry.attributes
      if(far){
        assert.equal(drive,undefined)
        assert.ok(mesh.geometry.index!.count/3<=n*220)
        continue
      }
      const axles=new Map<number,number>()
      for(let i=0;i<drive.count;i++)if(drive.getZ(i)>0){
        const x=drive.getX(i),z=drive.getW(i)
        const h=hubs.find(o=>Math.abs(o.position.x-x)<1e-6&&Math.abs(o.position.z-z)<1e-6)
        assert.ok(h)
        axles.set(x,-1-drive.getY(i))
      }
      assert.equal(axles.size,n/2)
      const lock=[...axles.values()]
      assert.deepEqual(lock.slice(-2),[0,0])
      assert.equal(lock[0],1)
      if(n===8)assert.ok(Math.abs(lock[1]-.634)<.001)
    }
  })
}
