import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {fireOffsets} from '../src/shared/mountgeo.ts'
import {MODULE_BY_ID} from '../src/shared/parts.ts'

test('Titan carries mixed batteries above the tracks, with each pivot seated on a moving arm or the hull',()=>{
  for(const mounts of [
    ['massdriver','avenger','heavyflak'],
    ['annihilator','missilebattery','cannon'],
    ['stormcore','siegeplasma','cannon'],
    ['stormcore','missilebattery','heavyflak'],
    [null,null,'cannon'],
    [null,null,'heavyflak'],
    [null,'siegeplasma','heavyflak'],
    [null,'avenger','heavyflak'],
    [null,'missilebattery','heavyflak'],
    [null,'missilebattery','cannon'],
  ]){
    const d={id:'shop',name:'Titan',chassis:'titan',mobility:'megatracks',mounts}
    const guns=mounts.flatMap(id=>id?[MODULE_BY_ID.get(id)!]:[])
    const pins=fireOffsets(d).filter((_,i)=>mounts[i])
    const xl=guns[0].mount==='XL'
    for(const far of [true,false]){
      const rig=buildFoundryUnit(d,0,far,()=>new T.Mesh())
      const label=[...mounts,far].join('/')
      assert.equal(rig.turrets.length,guns.length,label)
      const meshes:T.Mesh[]=[]
      rig.root.traverse(m=>{if(m instanceof T.Mesh)meshes.push(m)})
      const solids=solidsFor(rig,meshes)
      rig.root.updateMatrixWorld(true)
      for(const [i,t] of rig.turrets.entries()){
        const p=t.pitch.getWorldPosition(new T.Vector3())
        assert.ok(Math.hypot(p.x-pins[i].x,p.z-pins[i].y)<1e-6,label)
        if(i===0){
          assert.ok(t.lift && t.lift.stroke<.15*rig.W,label)
          assert.equal(t.host,undefined,label)
          assert.ok(p.y>rig.W*.45&&Math.abs(p.z)<1e-6,label)
          continue
        }
        const above=guns[i].targetsAir
        assert.equal(t.pitch.position.y>0,above,label)
        const carried=above
        assert.equal(t.host,carried?0:undefined,label)
        // A fork can pass every clearance test and still hang in midair.
        // Probe through the foot, excluding the moving fork itself.
        const a=t.yaw.getWorldPosition(new T.Vector3()),b=a.clone()
        a.y+=.05
        b.y-=.05
        assert.equal(obstacle(solids,undefined,i,a,b)?.name,carried?'bearing0':'hull',label)
      }
      // Now include even the gun's own bearing in the collision check.
      meshes.forEach((m,i)=>{if(m.name.startsWith('bearing'))solids.owner[i]=-1})
      rig.root.scale.setScalar(foundryScale(rig.S))
      const tip=new T.Vector3(),back=new T.Vector3(),axis=new T.Vector3()
      const tubes=Math.max(...rig.turrets.map(t=>t.muzzles.length))
      for(let k=0;k<16;k++){
        const a=Math.PI*k/8
        rig.animate(k/16,.016,1,a)
        rig.root.updateMatrixWorld(true)
        for(const r of [3,5,8,10,12])for(let tube=0;tube<tubes;tube++){
          const aims=rig.turrets.map((t,i)=>{
            // The launch cassette can be training inward as the XL gun
            // dips over the opposite corner of the recovery platform.
            const theta=r===3?(i+1)*a+tube*.23:a
            const air=guns[i].targetsAir&&(!guns[i].targetsGround||r===8||(r!==10&&k%2))
            const y=air?2.3:.42
            const target=new T.Vector3(r*Math.cos(theta),y,r*Math.sin(theta))
            if(t.spin)t.spin.rotation.x=.283*k
            layGun(t,t.yaw.parent!.matrixWorld,target,tube,false,t.spin)
            t.yaw.updateMatrixWorld(true)
            return target
          })
          for(const [i,t] of rig.turrets.entries()){
            if(tube>=t.muzzles.length)continue
            const context=[label,k,r,i,tube].join('/')
            const pose=t.muzzles[tube].matrixWorld
            tip.setFromMatrixPosition(pose)
            axis.setFromMatrixColumn(pose,0).normalize()
            const distance=back.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip).dot(axis)
            back.copy(tip).addScaledVector(axis,distance)
            assert.equal(obstacle(solids,undefined,i,back,tip)?.name,undefined,context)
            const blocked=obstruction(solids,undefined,i,t,tube,aims[i])
            if(!blocked)assert.ok(back.subVectors(aims[i],tip).normalize().dot(axis)>.999999,context)
            // With the XL ring vacant, the primary gets the same clear
            // broadside and rear quarter as a large gun. Chin positions
            // only have a forward arc across the ground.
            if(r===12&&(k===0||guns[i].targetsAir||(!xl&&i===0)))assert.equal(blocked,null,context)
            if(!xl&&((r===10&&i===0)||(r===8&&guns[i].targetsAir)))assert.equal(blocked,null,context)
          }
        }
      }
    }
  }
})
