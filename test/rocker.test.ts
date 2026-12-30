import {laneLayer} from '../src/shared/sim/lanes.ts';
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {limitPitch} from '../src/client/proto3d/pitchStops.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {aboveStop,insideOrbit,laneOpen,stationLanes,raceBearing} from '../src/shared/sim/fireControl.ts'
import {stationStops} from '../src/shared/sim/stations.ts'

function fit(id:string,paired=true){
  return {id,name:id,chassis:'riot',mobility:'treads',mounts:[id,paired?id:null]}
}

test('Riot cradles bear on a fixed aft shaft above the horizon and clear the hull at both resolutions',()=>{
  for(const id of ['shotgun','minigun','flechette','tesla','quad20','grenade','concussion']){
    for(const paired of [true,false])for(const far of [false,true]){
      const rig=buildFoundryUnit(fit(id,paired),0,far,()=>new T.Mesh())
      rig.root.updateMatrixWorld(true)
      const deck=new T.Box3().setFromObject(rig.root.getObjectByName('hull')!,true).max.y
      for(const [i,t] of rig.turrets.entries()){
        const tag=[id,paired,far,i].join('/')
        assert.ok(t.rocker,tag)
        const {arm,rest}=t.rocker, receiver=rig.root.getObjectByName(i+'receiver')!
        const shaft=new T.Vector3(-arm,rest,t.pitch.position.z)
        for(const request of [0,.18,.53,1.02,1.5,.24,0,-.12,1.1,0]){
          limitPitch(t,request,true)
          t.pitch.updateMatrixWorld(true)
          if(request<=0){
            assert.equal(t.pitch.position.x,0,tag)
            assert.equal(t.pitch.position.y,rest,tag)
          }
          if(request<0)continue
          const pin=new T.Vector3(-arm,0,0).applyMatrix4(t.pitch.matrix)
          assert.ok(pin.distanceTo(shaft)<1e-7,tag+' floating rear journal')
          assert.ok(t.pitch.rotation.z<=1.36,tag)
          const heel=new T.Box3().setFromObject(receiver,true).min.y
          assert.ok(heel>deck+.05,tag+' receiver through deck')
        }
      }
    }
  }
})

test('the gun and the simulation both hold a crossing target inside the tube and resume in a clear lane',()=>{
  for(const [id,near,clear] of [['shotgun',.2,.8],['quad20',.75,1.5],['tesla',.46,1.5]] as const){
    const d=fit(id), stops=stationStops(d), orbit=stops.orbit![0], up=stops.up![0]
    const rig=buildFoundryUnit(d,0,true,()=>new T.Mesh())
    rig.root.scale.setScalar(foundryScale(rig.S))
    rig.root.updateMatrixWorld(true)
    const t=rig.turrets[0], tip=t.muzzles[0]
    // A directly aft crossing is outside the turret's azimuth stops.
    // Check it separately before moving to the open port-side sector.
    const sweep=stops.sweep![0];
    for(const r of [clear,near,clear]){
      layGun(t,t.yaw.parent!.matrixWorld,new T.Vector3(-r,2.3,0),0)
      assert.ok(t.atStop,id+' rear travel')
      const angle=raceBearing(sweep,-r,0,0);
      assert.ok(angle<sweep[0] || angle>sweep[1] || insideOrbit(orbit,-r,0,0),id+' rear mask')
    }
    const bearing=-2;
    for(const r of [clear,near,clear]){
      const at=new T.Vector3(r*Math.cos(bearing),2.3,r*Math.sin(bearing))
      layGun(t,t.yaw.parent!.matrixWorld,at,0)
      t.yaw.updateMatrixWorld(true)
      const masked=insideOrbit(orbit,at.x,at.z,0)||aboveStop(up,at.y,at.x-orbit[0],at.z-up[4]![0],0,false,false)
      assert.equal(t.atStop,r===near,id+' elevation')
      assert.equal(masked,r===near,id+' simulator')
      if(r===clear){
        assert.ok(laneOpen(stationLanes(d)[0],laneLayer(at.y),bearing,r),id)
        const delta=at.sub(tip.getWorldPosition(new T.Vector3())).normalize()
        const axis=new T.Vector3().setFromMatrixColumn(tip.matrixWorld,0).normalize()
        assert.ok(delta.dot(axis)>.999999,id+' missed after returning to the same elevation')
      }
    }
  }
})
