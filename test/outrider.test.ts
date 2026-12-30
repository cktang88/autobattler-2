import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {aimTurret,recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {setToolTravel} from '../src/client/render3d/toolReach.ts'
import {fireOffsets} from '../src/shared/mountgeo.ts'

function build(mounts:(string|null)[],far:boolean) {
  const design={id:'out',name:'Outrider',chassis:'arachnid',mobility:'spider',mounts}
  const u=buildFoundryUnit(design,0,far,()=>new T.Mesh())
  const meshes:T.Mesh[]=[]
  u.root.traverse(o=>{if(o instanceof T.Mesh && o.geometry.attributes.position)meshes.push(o)})
  const seats=fireOffsets(design)
  let n=0
  for(const [i,id] of mounts.entries()){
    if(!id)continue
    const p=u.turrets[n++].pitch.getWorldPosition(new T.Vector3())
    assert.ok(Math.hypot(p.x-seats[i].x,p.z-seats[i].y)<1e-6,id+' trunnion')
  }
  u.root.scale.setScalar(foundryScale(u.S))
  u.root.updateMatrixWorld(true)
  return {u,meshes}
}

test('Outrider tools bite at the moving edge and stay clear of the runner',()=>{
  for(const id of ['chainsaw','plasmablade'])for(const far of [false,true])for(const mounts of [[id,id],[null,id]]){
    const {u,meshes}=build(mounts,far)
    const legs=solidsFor(u,meshes.filter(m=>/joint|shin|shoe/.test(m.name)))
    const seat=u.turrets[0].yaw.position.clone()
    const rest=u.turrets.map(t=>t.muzzles[0].getWorldPosition(new T.Vector3()))
    for(const [i,t] of u.turrets.entries()){
      recoilKick(t)
      recoilRelax(t,.041)
      const hit=t.muzzles[0].getWorldPosition(new T.Vector3())
      assert.ok(hit.x>1 && hit.x<1.16 && hit.x>rest[i].x+.14,id+' reach')
      assert.ok(hit.y<rest[i].y-.04 && hit.y>.18 && hit.y<.30,id+' height')
      if(id==='chainsaw'){
        assert.ok(t.spin && t.chain && t.action)
        const step=t.spin.rotation.x%(2*Math.PI/t.chain.teeth)
        assert.ok(step>0 && Math.abs(t.action.position.x+t.chain.radius*step)<1e-6)
      }
    }
    for(const angle of [-.74,-.39,0,.39,.74]){
      aimTurret(u.turrets[0],Math.cos(angle),Math.sin(angle),1)
      assert.ok(u.turrets[0].yaw.position.equals(seat))
      assert.ok(Math.abs(u.turrets[0].yaw.rotation.y+T.MathUtils.clamp(angle,-.438,.438))<1e-6)
      for(let k=0;k<8;k++){
        u.animate(.072*k,.016,1,angle)
        u.root.updateMatrixWorld(true)
        for(const t of u.turrets){
          const start=t.pitch.getWorldPosition(new T.Vector3())
          const edge=t.muzzles[0].getWorldPosition(new T.Vector3())
          start.y-=.07
          edge.y-=.07
          assert.equal(obstacle(legs,undefined,-2,start,edge)?.name,undefined,id+' leg')
        }
      }
    }
    aimTurret(u.turrets[0],1,0,1)
    for(const [i,t] of u.turrets.entries()){
      recoilRelax(t,1)
      assert.ok(t.muzzles[0].getWorldPosition(new T.Vector3()).distanceTo(rest[i])<1e-6,id+' return')
    }
  }
})

test('Outrider projects each tube from its own clear aperture through the moving pose',()=>{
  for(const id of ['flechette','twinlaser','heatray','leech'])for(const far of [true,false])for(const mounts of [[id,id],[id,null]]){
    const {u,meshes}=build(mounts,far)
    const parts=solidsFor(u,meshes)
    for(const angle of [0,-1.57,1.72,Math.PI])for(const [range,h] of [[1,.42],[2,.3],[3,1.7]]) {
      const p=new T.Vector3(range*Math.cos(angle),h,range*Math.sin(angle))
      for(let tube=0;tube<(id==='twinlaser'?2:1);tube++){
        u.animate(.13*range,.016,1,angle)
        u.root.updateMatrixWorld(true)
        for(const t of u.turrets){
          layGun(t,t.yaw.parent!.matrixWorld,p,tube)
          t.yaw.updateMatrixWorld(true)
        }
        for(const [i,t] of u.turrets.entries()){
          assert.ok(t.boreDiameter && t.boreDiameter>0)
          const tip=t.muzzles[tube].matrixWorld
          const from=new T.Vector3().setFromMatrixPosition(tip)
          const axis=new T.Vector3().setFromMatrixColumn(tip,0).normalize()
          assert.ok(axis.dot(p.clone().sub(from).normalize())>.999999,id+' axis')
          assert.equal(obstruction(parts,undefined,i,t,tube,p,false),null,id+' bore')
        }
      }
    }
  }
})

test('Outrider keeps two diagonal feet planted with constant links and a level sole',()=>{
  for(const far of [false,true]){
    const {u}=build(['chainsaw','chainsaw'],far)
    const upper=u.root.getObjectsByProperty('name','limb')
    const lower=u.root.getObjectsByProperty('name','shin')
    const feet=u.root.getObjectsByProperty('name','shoe')
    assert.equal(feet.length,4)
    const rest=new T.Box3().setFromObject(u.root,true),bounds=new T.Box3()
    assert.ok(Math.abs(rest.min.y)<1e-6 && Math.max(-rest.min.z,rest.max.z)<1)
    for(const dir of [0,1.57,2.5,Math.PI,-.76])for(let j=0;j<48;j++){
      u.animate(j/48,.016,1,dir)
      let support=0
      for(let i=0;i<4;i++){
        assert.ok(Math.abs(upper[i].position.distanceTo(lower[i].position)-.467)<1e-6)
        assert.ok(Math.abs(lower[i].position.distanceTo(feet[i].position)-.574)<1e-6)
        assert.equal(feet[i].rotation.x,0)
        assert.equal(feet[i].rotation.z,0)
        // The broad front shoe and split rear toes share a contact
        // plane. The new leading shield must never become a fifth foot.
        const contact=(feet[i].position.y-.066)*u.root.scale.y
        assert.ok(Math.abs(bounds.setFromObject(feet[i],true).min.y-contact)<1e-6)
        assert.ok(bounds.setFromObject(lower[i],true).min.y>0)
        assert.ok(lower[i].position.distanceTo(lower[(i+2)%4].position)>.25)
        if(Math.abs(feet[i].position.y-.066)<1e-6)support|=1<<i
      }
      assert.ok((support&9)===9||(support&6)===6)
    }
  }
})

test('Outrider fits both hydraulic stages to the opening strike and keeps the bite at plate height',()=>{
  for(const id of ['chainsaw','plasmablade']){
    const {u}=build([id,id],false)
    const t=u.turrets[1],other=u.turrets[0],saddle=other.yaw.position.y
    for(const [range,height] of [[1.421,.29],[1.1,.29],[1.13,.5],[1.352,.42]]){
      recoilKick(t)
      setToolTravel(t,u.root.scale.x,range,height,saddle)
      recoilRelax(t,.041)
      const hit=t.muzzles[0].getWorldPosition(new T.Vector3())
      assert.ok(Math.abs(hit.x-range)<.009 && Math.abs(hit.y-height)<.009,id+' strike')
      assert.ok(t.second && Math.abs(t.recoil.position.x-2*t.second.position.x)<1e-6)
      assert.equal(other.recoil.position.x,0)
      assert.equal(other.pitch.rotation.z,other.cutterDip)
      recoilRelax(t,1)
      assert.equal(t.pitch.rotation.z,t.cutterDip)
      assert.equal(t.second.position.x,0)
    }
    for(const range of [0,10]){
      recoilKick(t)
      setToolTravel(t,u.root.scale.x,range,.3,saddle)
      recoilRelax(t,.041)
      assert.ok(t.recoil.position.x>=.119 && t.recoil.position.x<=1.005,id+' hydraulic stops')
      assert.ok(t.second!.position.x<.509)
      recoilRelax(t,1)
    }
  }
})
