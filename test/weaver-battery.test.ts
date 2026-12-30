import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts'
import { obstacle, obstruction, solidsFor } from '../src/client/render3d/bore-clearance.ts'
import { layGun } from '../src/client/render3d/fireControl.ts'
import { deploy } from './helpers/actuators.ts'

test('Weaver keeps the rotating crown and ventral gun clear on opposite bearings at full stride',()=>{
  for(const far of [false,true]){
    const mounts=['annihilator','avenger','stormtower',null]
    const u=buildFoundryUnit({id:'w',name:'Weaver',chassis:'arachne',mobility:'spider',mounts},0,far,()=>new T.Mesh())
    u.root.scale.setScalar(foundryScale(u.S))
    const hull=new Set<string>(),knees=new Set<string>(),meshes:T.Mesh[]=[]
    u.root.traverse(o=>{
      if(!(o instanceof T.Mesh)||!o.visible)return
      meshes.push(o)
      if(o.name==='hull'||o.name.startsWith('bearing')) deploy(o.geometry,hull)
      if(o.name.startsWith('joint')) deploy(o.geometry,knees)
    })
    assert.equal(knees.has('travel'),!far)
    assert.equal(knees.has('load'),!far)
    assert.equal(hull.has('load'),!far)
    const parts=solidsFor(u,meshes)
    meshes.forEach((m,i)=>{if(m.name.startsWith('bearing'))parts.owner[i]=-1})
    const seats=u.turrets.map(t=>t.yaw.position.clone())
    const axis=new T.Vector3(),from=new T.Vector3(),tip=new T.Vector3()
    let rearClear=0,planted=0,free=0
    for(let step=0;step<24;step++){
      const yaw=step*Math.PI/12
      const range=step%2?6:15
      const keel=new T.Vector3(range*Math.cos(yaw),.52,range*Math.sin(yaw))
      const roof=new T.Vector3(-range*Math.cos(yaw),step%3?2.4:.55,-range*Math.sin(yaw))
      u.animate(step*.071,1/60,1,yaw+.61)
      u.root.updateMatrixWorld(true)
      for(const [i,t] of u.turrets.entries()){
        if(t.spin)t.spin.rotation.x=step*.18
        layGun(t,t.yaw.parent!.matrixWorld,i?roof:keel,step%t.muzzles.length,false,t.spin)
        t.yaw.updateMatrixWorld(true)
      }
      for(const [i,t] of u.turrets.entries()){
        assert.ok(t.yaw.position.equals(seats[i]),'mount cannot rise to get a shot')
        for(const [j,tipObject] of t.muzzles.entries()){
          const label=[mounts[i],far,step,j].join('/')
          const m=tipObject.matrixWorld
          axis.setFromMatrixColumn(m,0).normalize()
          tip.setFromMatrixPosition(m)
          from.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip)
          const back=from.dot(axis)
          from.copy(tip).addScaledVector(axis,back)
          assert.ok(tip.y>.02,label+' ground clearance')
          assert.equal(obstacle(parts,undefined,i,from,tip)?.name,undefined,label+' buried barrel')
          if(i){
            from.copy(tip).addScaledVector(axis,2)
            // The upper gun must clear the roof and coolant packs even
            // at full stroke. A stepping leg can still occlude a ground
            // target in a diagonal sector. Confirm the live gate vetoes
            // that aperture, and the other bearings remain usable.
            const blocked=obstacle(parts,undefined,i,tip,from)
            if(blocked){
              assert.match(blocked.name,/^(joint|shin|shoe|cylinder|rod)\d+$/,label)
              if(j===step%t.muzzles.length && !t.atStop){
                assert.ok(obstruction(parts,undefined,i,t,j,roof),label+' must hold through a leg')
                ++planted
              }
            }else if(j===step%t.muzzles.length && !t.atStop){
              ++free
              if(!step||step===23)++rearClear
            }
          }
        }
      }
    }
    assert.ok(rearClear>0 && free>=26,'crown needs a clear rear lane and working defensive arc')
    assert.ok(planted>0,'exercise a diagonal line blocked by an actual leg')
  }
})

test('Weaver shoulder shoes clear the trunnion and every bore throughout the full elevation stroke',()=>{
  for(const far of [false,true])for(const upper of [['avenger'],['stormtower'],['stormtower','avenger']]){
    const mounts=['annihilator',...upper]
    const u=buildFoundryUnit({id:'w',name:'Weaver',chassis:'arachne',mobility:'spider',mounts},0,far,()=>new T.Mesh())
    const shoes:T.Mesh[]=[]
    u.root.traverse(o=>{
      if(o instanceof T.Mesh && /^bearing[12]$/.test(o.name)){
        deploy(o.geometry,new Set())
        shoes.push(o)
      }
    })
    assert.equal(shoes.length,1,'one common rotating saddle')
    const parts=solidsFor(u,shoes)
    parts.owner.fill(-1)
    for(const [i,t] of u.turrets.entries()){
      if(!i)continue
      // Test both sides of the stop, including steep acquisition poses
      // in which this gun cannot fire until the target leaves a hip.
      const toe=t.host===undefined?t.pitch:t.yaw
      for(const angle of t.shoulderArc?[-t.shoulderArc,0,t.shoulderArc]:[0]){
        toe.rotation.y=angle
        for(const pitch of [-1.37,-.71,0,.71,1.49]){
          t.pitch.rotation.z=pitch
          u.root.updateMatrixWorld(true)
          for(const [j,bore] of t.muzzles.entries()){
            const from=new T.Vector3().setFromMatrixPosition(t.pitch.matrixWorld)
            const tip=new T.Vector3().setFromMatrixPosition(bore.matrixWorld)
            const axis=new T.Vector3().setFromMatrixColumn(bore.matrixWorld,0).normalize()
            const along=from.sub(tip).dot(axis)
            from.copy(tip).addScaledVector(axis,along)
            const detail=[upper,far,i,j,pitch,angle].join('/')
            const r=(t.boreDiameter??u.W*.016)*.5
            for(const sign of [0,1,-1]){
              const edge=new T.Vector3().setFromMatrixColumn(bore.matrixWorld,2).normalize().multiplyScalar(sign*r)
              assert.equal(obstacle(parts,undefined,i,from.clone().add(edge),tip.clone().add(edge))?.name,undefined,detail)
            }
          }
        }
      }
    }
  }
})

test('paired Weaver rotors keep their full spinning envelope on their own side of the saddle',()=>{
  for(const far of [false,true]){
    const mounts=['annihilator','avenger','avenger',null]
    const u=buildFoundryUnit({id:'w',name:'Weaver',chassis:'arachne',mobility:'spider',mounts},0,far,()=>new T.Mesh())
    const [,lead,other]=u.turrets
    // A high bomber passing just above the knee can make both wrists
    // turn inward to their stops. Allow the hull to pitch under recoil.
    const toe=lead.shoulderArc!
    assert.equal(toe,.56)
    assert.equal(other.shoulderArc,toe)
    const inward=Math.sin(toe)*Math.cos(.45)
    const radial=Math.sqrt(1-inward*inward)
    const half=lead.pitch.position.z
    assert.equal(other.yaw.position.z,-half)
    u.root.updateMatrixWorld(true)
    for(const t of [lead,other]){
      assert.equal(t.muzzles.length,7)
      const frame=t.pitch.matrixWorld.clone().invert()
      const point=new T.Vector3()
      let limit=0
      t.spin!.traverse(m=>{
        if(!(m instanceof T.Mesh))return
        const local=new T.Matrix4().multiplyMatrices(frame,m.matrixWorld)
        const pos=m.geometry.getAttribute('position')
        // Rotors need not have the same phase. Project each vertex's
        // complete orbit towards the centre, including the muzzle lip.
        for(let j=0;j<pos.count;j++){
          point.fromBufferAttribute(pos,j).applyMatrix4(local)
          limit=Math.max(limit,point.x*inward+Math.hypot(point.y,point.z)*radial)
        }
      })
      assert.ok(limit>0&&limit<half,'rotary crown crosses the paired firing channel '+limit+'/'+half)
    }
  }
})
