import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {titanChinFork,titanChinOrbit} from '../src/client/proto3d/foundry/titanFrame.ts'
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {fireOffsets} from '../src/shared/mountgeo.ts'
import {MODULE_BY_ID} from '../src/shared/parts.ts'

test('Titan carries its guns below the shoulders and slews the whole torso with the lead weapon',()=>{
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
    const d={id:'shop',name:'Titan',chassis:'titan',mobility:'titanlegs',mounts}
    const guns=mounts.flatMap(id=>id?[MODULE_BY_ID.get(id)!]:[])
    const pins=fireOffsets(d).filter((_,i)=>mounts[i])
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
        const slot=mounts.indexOf(guns[i].id)
        assert.ok(p.y>rig.W*.8,label)
        if(i===0){
          assert.equal(t.host,undefined,label)
          assert.equal(t.yaw.parent,rig.body,label)
          assert.ok(t.shoulderArc,label)
        }else {
          assert.equal(t.host,0,label)
          assert.equal(t.yaw.parent,rig.turrets[0].yaw,label)
          if(guns[i].id==='cannon')assert.equal(t.pitch.position.x,titanChinOrbit*rig.W,label)
          else assert.ok(t.pitch.position.x>0,label)
        }
        if(slot===2){
          assert.equal(p.y>rig.W*1.15,guns[i].id==='heavyflak',label)
          assert.ok(Math.abs(p.z)<1e-6,label)
        }else{
          assert.ok((slot===0?-1:1)*p.z>rig.W*.32,label)
          assert.ok(p.y<rig.W,label)
        }
        // The service arm transfers recoil through both cheeks. Its
        // virtual yaw axis must not require a post through the slide.
        if(slot===1){
          const at=(z:number)=>new T.Vector3(-.042,-.012,z).multiplyScalar(rig.W).applyMatrix4(t.pitch.matrixWorld)
          for(const s of [-1,1]){
            const support=obstacle(solids,undefined,i,at(s*.16),at(s*.075))
            assert.equal(support?.parent?.name,'ram1:'+s,label)
          }
        }
        if(guns[i].id==='cannon'){
          // The chin rotates about the centre of its sector, not a
          // vertical post. Test the shoe under load at both end stops.
          const fork=rig.root.getObjectByName('bearing'+i+'fork')!
          for(const yaw of i===0?[0]:[-t.shoulderArc!,0,t.shoulderArc!]){
            t.yaw.rotation.y=yaw
            t.yaw.updateMatrixWorld(true)
            const at=(y:number)=>new T.Vector3(0,y,0).applyMatrix4(fork.matrixWorld)
            assert.equal(obstacle(solids,undefined,i,at(.02),at(.05))?.name,'hull',label)
            assert.ok(Math.abs(at(0).distanceTo(t.pitch.getWorldPosition(new T.Vector3()))-titanChinFork*rig.W)<1e-6,label)
          }
          t.yaw.rotation.y=0
          t.yaw.updateMatrixWorld(true)
        }
        if((slot!==1&&guns[i].id!=='cannon') || i===0){
          const a=t.yaw.getWorldPosition(new T.Vector3()),b=a.clone()
          a.y+=rig.W*.04
          b.y-=rig.W*.04
          assert.equal(obstacle(solids,undefined,i,a,b)?.name,'hull',label)
        }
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
            // Cross the wrists at point blank. A stopped joint must still
            // leave the barrel clear of the knees and the breastplate.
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
            // The entire battery follows the waist through a full turn.
            if(r>=8)assert.equal(blocked,null,context)
          }
        }
      }
    }
  }
})
