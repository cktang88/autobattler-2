import {laneLayer} from '../src/shared/sim/lanes.ts';
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {frameDrive} from '../src/shared/frames.ts'
import {Battle} from '../src/shared/sim/battle.ts'
import {stationStops} from '../src/shared/sim/stations.ts'
import {insideOrbit,stationLanes,laneOpen,raceBearing} from '../src/shared/sim/fireControl.ts'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {solidsFor,obstruction} from '../src/client/render3d/bore-clearance.ts'

function fit(chassis:string,...mounts:(string|null)[]){
  return {id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts}
}

test('a subcell flyover inside the tangent holds each offset barrel and reacquires at range',()=>{
  for(const gun of ['shotgun','minigun','flechette','tesla','quad20'])for(const far of [false,true]){
    const d=fit('riot',gun,gun)
    const rig=buildFoundryUnit(d,0,far,()=>new T.Mesh())
    rig.root.scale.setScalar(foundryScale(rig.S))
    const t=rig.turrets[0],orbit=stationStops(d).orbit?.[0]
    assert.ok(orbit)
    for(const bearing of [0,1.2,-2.9])for(const [tube,tip] of t.muzzles.entries()){
      rig.root.rotation.y=-bearing
      if(t.spin)t.spin.rotation.x=1.7*tube
      for(const distance of [.14,4]){
        rig.root.updateMatrixWorld(true)
        const target=rig.root.localToWorld(new T.Vector3(t.yaw.position.x+distance/rig.root.scale.x,0,0))
        target.y=2.7
        layGun(t,t.yaw.parent!.matrixWorld,target,tube,false,t.spin)
        t.yaw.updateMatrixWorld(true)
        const tag=[gun,far,bearing,tube,distance].join('/')
        assert.equal(insideOrbit(orbit,target.x,target.z,bearing),distance<1,tag+' simulation stop')
        assert.equal(t.atStop,distance<1,tag+' visual stop')
        if(distance>1){
          const axis=new T.Vector3().setFromMatrixColumn(tip.matrixWorld,0).normalize()
          const dir=target.sub(new T.Vector3().setFromMatrixPosition(tip.matrixWorld)).normalize()
          assert.ok(dir.dot(axis)>.999999,tag+' missed a clear aircraft')
        }
      }
    }
  }
})

test('a guided launch, an arc and a shoulder with its own toe-in keep their normal stops',()=>{
  const yaw=new T.Group(),pitch=new T.Group(),tip=new T.Object3D()
  yaw.add(pitch);pitch.add(tip)
  pitch.position.z=-.5
  tip.position.x=.15
  const point=new T.Vector3(.35,.42,0),base=new T.Matrix4()
  for(const shot of ['shell','rocket'] as const)for(const arc of [false,true]){
    const gun={shot,yaw,pitch,muzzles:[tip],atStop:false,fixed:false}
    layGun(gun,base,point,0,arc)
    assert.equal(gun.atStop,shot==='shell'&&!arc)
  }
  const wrist={yaw,pitch,muzzles:[tip],atStop:false,fixed:false,shoulderArc:1.2}
  layGun(wrist,base,point,0)
  assert.equal(wrist.atStop,false)
  assert.equal(stationStops(fit('strider','atgm',null)).orbit,undefined)
  assert.equal(stationStops(fit('riot','grenade','grenade')).orbit,undefined)
  assert.equal(stationStops(fit('raider','ac20','ac20')).orbit,undefined)
})

function flyover(mixed:boolean){
  const sim=new Battle({seed:762,sides:[{designs:[],units:[]},{designs:[],units:[]}]})
  const d=fit('raider','ac20',null)
  sim.spawnBlock(0,1,d,1,[{x:48,y:52}],20)
  sim.spawnBlock(1,2,fit('drone','twinmg'),1,[{x:48,y:51.93}],20)
  if(mixed)sim.spawnBlock(1,3,fit('scout','mg'),1,[{x:48,y:48}],20)
  const u=sim.units[0],m=u.mounts[0],w=sim['ints'][0].wpns[0]!
  const ready=(id:number)=>{
    const t=sim.units[id]
    m.cooldown=0
    m.angle=Math.atan2(t.y-u.y+w.ox,t.x-u.x-w.oy)
    w.retarget=0
  }
  const shots=()=>sim.events.filter(e=>e.t==='fire'&&e.unit===u.id)
  return {d,sim,m,w,ready,shots}
}

test('the sim holds an impossible aircraft shot even within an open sampled sector',()=>{
  const {d,sim,m,w,ready,shots}=flyover(false)
  assert.ok(laneOpen(stationLanes(d)[0],laneLayer(2.3),0,.07),'test needs an open sampled lane')
  ready(1)
  sim.step()
  assert.equal(m.target,1)
  assert.equal(w.masked,true)
  assert.equal(shots().length,0)
  assert.ok(m.cooldown<=0)
  sim.units[1].y=48
  ready(1)
  sim.step()
  assert.equal(w.masked,false)
  assert.equal(shots().length,1)
})

test('a visible ground contact takes priority over the unreachable passing drone',()=>{
  const {sim,m,w,ready,shots}=flyover(true)
  ready(2)
  sim.step()
  assert.equal(m.target,2)
  assert.equal(w.masked,false)
  assert.equal(shots().length,1)
})

test('a crossing aircraft clears the tangency inside the same sampled half-cell sector',()=>{
  const d=fit('riot','shotgun','shotgun'),orbit=stationStops(d).orbit![0]
  const rig=buildFoundryUnit(d,0,true,()=>new T.Mesh())
  rig.root.scale.setScalar(foundryScale(rig.S))
  rig.root.updateMatrixWorld(true)
  const meshes:T.Mesh[]=[]
  rig.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
  const parts=solidsFor(rig,meshes)
  const sweep=stationStops(d).sweep![0]
  // The oblique pass crosses the tangent just before the traverse
  // limit. Directly astern, the same distance clears only the tangent.
  for(const angle of [-.85*Math.PI,Math.PI])for(const r of [.5,.8]){
    const point=new T.Vector3(r*Math.cos(angle),2.3,r*Math.sin(angle))
    for(const t of rig.turrets){
      layGun(t,t.yaw.parent!.matrixWorld,point,0)
      t.yaw.updateMatrixWorld(true)
    }
    assert.equal(insideOrbit(orbit,point.x,point.z,0),r===.5)
    const rear=angle===Math.PI
    assert.equal(rig.turrets[0].atStop,r===.5||rear)
    if(r===.8){
      assert.ok(laneOpen(stationLanes(d)[0],laneLayer(2.3),angle,r))
      const yaw=raceBearing(sweep,point.x,point.z,0)
      assert.equal(yaw<sweep[0]||yaw>sweep[1],rear)
      const hit=obstruction(parts,undefined,0,rig.turrets[0],0,point)
      if(rear)assert.ok(hit)
      else assert.equal(hit,null)
    }
  }
})
