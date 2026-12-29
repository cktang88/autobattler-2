import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { CHASSIS_BY_ID, MODULE_BY_ID } from '../src/shared/parts.ts'
import { flightStation, flightStations } from '../src/client/proto3d/foundry/aviation.ts'
import { buildHull } from '../src/client/proto3d/foundry/hulls.ts'
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts'

const frames=['drone','gunship','heavyheli','bomberhull','strikejet','interceptor','deltawing','stratobomber','strategic','superfortress']

test('each flight station reaches a structural surface and clears the airframe while training',()=>{
  for(const id of frames)for(const far of [false,true]){
    const ch=CHASSIS_BY_ID.get(id)!
    // Test against the bare airframe. Including the saddle in this probe
    // would let a detached pylon pass by intersecting its own hardware.
    const hull=buildHull('aircraft',0,far,'cannon',id)
    const pairs=Math.floor((ch.maxWeapons??ch.mounts.length)/2)
    for(const top of [false,true])for(let pair=0;pair<=pairs;pair++){
      const {x,y,z,rootY}=flightStation(id,Math.max(0,2*pair-1),Math.max(1,pair*2),top)
      const pivot=new T.Vector3(x,y,z)
      const label=id+' pair '+pair+(top?' upper':' lower')+(far?' far':' near')
      const seat=new T.Raycaster(pivot,new T.Vector3(0,top?-1:1,0),0,Math.abs(rootY-y))
      const hit=seat.intersectObject(hull,true)[0]
      assert.ok(hit && hit.distance>.054,label+' needs a clear seat anchored in the hull')
      for(const yaw of [0,.3,-.3,.8,-.8,Math.PI/2,-Math.PI/2,Math.PI]){
        const dir=new T.Vector3(Math.cos(yaw),top?.13:-.13,Math.sin(yaw)).normalize()
        const ray=new T.Raycaster(pivot,dir,0,.66)
        assert.equal(ray.intersectObject(hull,true).length,0,label+' obstruction at '+yaw)
      }
    }
  }
})

test('air-only and ground weapons form separate mirrored pairs even when their slots alternate',()=>{
  const arms=['flak','cannon','flak','cannon'].map(id=>MODULE_BY_ID.get(id)!)
  const racks=flightStations('strategic',arms)
  for(const i of [0,1]){
    const a=racks[i],b=racks[i+2]
    assert.equal(a.top,i===0)
    assert.equal(a.y>a.rootY,a.top)
    assert.ok(a.z!==0)
    assert.deepEqual({...a,z:-a.z},b)
  }
})

test('a dual-role gun gets a ventral fork, the AA launcher a dorsal fork and the bomb a fixed shoe',()=>{
  const mounts=['ac40','bombs','aamissile']
  const unit=buildFoundryUnit({id:'air',name:'Test',chassis:'strategic',mobility:'jet',mounts},0,true,()=>new T.Mesh())
  const [gun,bomb,aa]=unit.turrets
  assert.ok(gun.yaw.position.y<0 && aa.yaw.position.y>0)
  assert.equal(gun.yaw.getObjectByName('bearing0')?.parent,gun.yaw)
  assert.equal(aa.yaw.getObjectByName('bearing2')?.parent,aa.yaw)
  assert.equal(bomb.yaw.getObjectByName('bearing1'),undefined)
  assert.ok(bomb.fixed && !gun.fixed && !aa.fixed)
})
