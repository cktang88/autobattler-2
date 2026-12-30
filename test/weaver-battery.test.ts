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
