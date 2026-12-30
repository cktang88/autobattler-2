import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import * as T from 'three'
import { buildGun } from '../src/client/proto3d/foundry/guns.ts'

const racks:Record<string,string>={
  strider:'guidedrocket atgm sam', raider:'atgm', longarm:'cruise', arachne:'tactnuke',
  drone:'rocketL', heavyheli:'swarm', gunship:'rockets', leviathan:'missilebattery',
  interceptor:'aamissile', crab:'incendiary', centipede:'mlrs',
  deltawing:'stuncluster empbomb', bomberhull:'stunbomb heavybomb',
}

// Each launch pin should look into a loaded cell. An exposed guided store
// leaves at the nose, a free-fall store at the centre of its casing.
test('unlit warheads line up with both near and distant release points',()=>{
  const ray=new T.Raycaster(),axis=new T.Vector3(-1,0,0)
  for(const [chassis,list] of Object.entries(racks))for(const id of list.split(' ')){
    const pins:number[][][]=[]
    for(const far of [false,true]){
      const gun=buildGun(id,4,far,chassis)
      gun.updateMatrixWorld(true)
      const load=gun.getObjectByName('payload')!
      const markers=gun.getObjectsByProperty('name','muzzle')
      const {diameter,length,exposed}=gun.userData.store
      const bomb=/bomb|cluster/.test(id)
      const info=chassis+' '+id+(far?' far':' near')
      assert.ok(load&&markers.length&&diameter>0,info)
      load.traverse(m=>assert.ok(!['ion','light'].includes(m.name),info+' lit round '+m.name))
      pins.push(markers.map(p=>p.getWorldPosition(new T.Vector3()).toArray()))
      for(const marker of markers){
        const p=marker.getWorldPosition(new T.Vector3())
        // Move slightly off-axis so we do not test a pole vertex.
        const nose=p.x+(bomb?.5*length:0)
        ray.set(new T.Vector3(nose+.051,p.y+.015*diameter,p.z),axis)
        const hit=ray.intersectObject(load)[0]
        assert.ok(hit,info+' empty cell')
        const inset=nose-hit.point.x
        assert.ok(inset>=-1e-5&&inset<=(exposed?.001:.025),info+' nose inset '+inset)
      }
    }
    assert.deepEqual(pins[0],pins[1],chassis+' '+id)
  }
})
