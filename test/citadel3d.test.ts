import {artilleryPitch} from '../src/shared/sim/artillery.ts';
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {limitPitch} from '../src/client/proto3d/pitchStops.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {MODULE_BY_ID} from '../src/shared/parts.ts'
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'

test('Citadel centers a single capital gun and clears its rear sky battery during traverse',()=>{
  for(const far of [false,true]){
    const unit=buildFoundryUnit({id:'sparse',name:'Citadel',chassis:'citadel',mobility:'titanlegs',
      mounts:[null,'massdriver','heavyflak','cannon',null,null]},0,far,()=>new T.Mesh())
    unit.root.scale.setScalar(foundryScale(unit.S))
    unit.root.updateMatrixWorld(true)
    const [main,aa,chin]=unit.turrets
    const mounts=unit.turrets.map(t=>t.yaw.position.clone())
    assert.equal(main.yaw.position.z,0)
    assert.ok(chin.yaw.position.x>main.yaw.position.x&&chin.yaw.position.y<main.yaw.position.y)
    assert.ok(aa.yaw.position.x<0&&aa.yaw.position.y>chin.yaw.position.y)
    const meshes:T.Mesh[]=[]
    unit.root.traverse(obj=>{if(obj instanceof T.Mesh)meshes.push(obj)})
    const parts=solidsFor(unit,meshes)
    for(const x of [25,-25,25]){
      const point=new T.Vector3(x,.42,0)
      layGun(main,main.yaw.parent!.matrixWorld,point,0)
      unit.root.updateMatrixWorld(true)
      assert.ok(mounts[0].equals(main.yaw.position))
      assert.ok(mounts[1].equals(aa.yaw.position)&&mounts[2].equals(chin.yaw.position))
      assert.equal(obstruction(parts,undefined,0,main,0,point),null)
    }
  }
})

test('Citadel shoulders stop independently before the bridge and clear the lower tube walls',()=>{
  const point=new T.Vector3(),start=new T.Vector3(),tip=new T.Vector3(),axis=new T.Vector3(),edge=new T.Vector3()
  for(const far of [false,true])for(const id of ['annihilator','massdriver','doomsday']){
    const rig=buildFoundryUnit({id:'fork',name:'Citadel',chassis:'citadel',mobility:'titanlegs',
      mounts:[id,id,'cannon','heavyflak']},0,far,()=>new T.Mesh())
    rig.root.scale.setScalar(foundryScale(rig.S))
    rig.root.updateMatrixWorld(true)
    const meshes:T.Mesh[]=[]
    rig.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(rig,meshes)
    meshes.forEach((m,i)=>{if(m.name.startsWith('bearing'))parts.owner[i]=-1})
    for(const i of [0,1]){
      const gun=rig.turrets[i],sister=rig.turrets[1-i],other=sister.yaw.rotation.y
      assert.equal(gun.yaw.parent,rig.body)
      for(const side of [-1,1]){
        point.set(-12,.42,side*16)
        layGun(gun,gun.yaw.parent!.matrixWorld,point,0,id==='doomsday')
        assert.ok(gun.atStop && Math.abs(gun.yaw.rotation.y+side*.4*Math.PI)<1e-5,id)
        assert.equal(sister.yaw.rotation.y,other)
      }
      for(const deg of [-72,-50,-24,-9,0,9,24,50,72]){
        gun.yaw.rotation.y=T.MathUtils.degToRad(deg)
        limitPitch(gun,id==='doomsday'?.44:-1.35)
        gun.yaw.updateMatrixWorld(true)
        for(const muzzle of gun.muzzles){
          const m=muzzle.matrixWorld
          // The howitzer's jacket passes the ends of the two axle
          // stubs. The direct-fire tubes pass the front of the race.
          const how=id==='doomsday'
          const radius=how?.026:id==='massdriver'?.014:.016
          for(const sign of [-1,1]){
            edge.setFromMatrixColumn(m,how?2:1).normalize().multiplyScalar(sign*radius*rig.W*rig.root.scale.x)
            tip.setFromMatrixPosition(m).add(edge)
            axis.setFromMatrixColumn(m,0).normalize()
            const depth=start.setFromMatrixPosition(gun.pitch.matrixWorld).sub(tip).dot(axis)
            start.copy(tip).addScaledVector(axis,depth)
            assert.equal(obstacle(parts,undefined,i,start,tip)?.name,undefined,[id,far,i,deg,sign].join('/'))
          }
        }
      }
    }
  }
})

for(const mounts of [
  ['massdriver','massdriver','heavyflak','heavyflak'],
  ['annihilator','annihilator','cannon','cannon'],
  ['doomsday','annihilator','heavyflak'],
  ['massdriver',null,'heavyflak','heavyflak'],
])test('Citadel '+mounts.join('/')+' keeps every bore clear on a moving split traverse',()=>{
  const guns=mounts.flatMap(id=>id?[MODULE_BY_ID.get(id)!]:[])
  for(const far of [false,true]){
    const unit=buildFoundryUnit({id:'split',name:'Citadel',chassis:'citadel',mobility:'titanlegs',mounts},0,far,()=>new T.Mesh())
    unit.root.scale.setScalar(foundryScale(unit.S))
    const meshes:T.Mesh[]=[]
    unit.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(unit,meshes)
    const seats=unit.turrets.map(t=>[t.yaw.position.clone(),t.pitch.position.clone()])
    // Include the trunnion stubs on the firing gun. They flank the
    // moving tubes and must not form a solid axle through either one.
    meshes.forEach((m,i)=>{if(m.name.startsWith('bearing'))parts.owner[i]=-1})
    // Bound the real swept volume, including the outer walls of each
    // tube. The greatest forward projection over any elevation is the
    // vertex's radius in the pitch plane plus the trunnion lead.
    unit.root.updateMatrixWorld(true)
    if(guns[1]?.mount==='XL')for(const t of unit.turrets.slice(0,2)){
      const parent=t.pitch.matrixWorld.clone().invert()
      const p=new T.Vector3()
      let sweep=0
      t.pitch.traverse(part=>{
        if(!(part instanceof T.Mesh))return
        const m=parent.clone().multiply(part.matrixWorld),position=part.geometry.attributes.position
        for(let i=0;i<position.count;i++){
          p.fromBufferAttribute(position,i).applyMatrix4(m)
          sweep=Math.max(sweep,Math.hypot(t.pitch.position.x+Math.hypot(p.x,p.y),p.z))
        }
      })
      assert.ok(sweep>unit.W*.39&&sweep<Math.abs(t.yaw.position.z),'full length without crossing the sister gun')
    }
    const tip=new T.Vector3(),axis=new T.Vector3(),start=new T.Vector3()
    const count=Math.max(...unit.turrets.map(t=>t.muzzles.length))
    for(const degrees of [0,30,60,90,135,150,180,210,225,270,330]){
      const a=degrees*Math.PI/180
      for(const r of [5.5,6,7,8,12,16])for(const split of [false,true]){
        unit.animate(.141*degrees+r,.016,1,a)
        unit.root.updateMatrixWorld(true)
        for(let tube=0;tube<count;tube++){
          const targets=unit.turrets.map((t,i)=>{
            const gun=guns[i],arc=gun.projectile==='arc'
            const angle=split&&i%2?a+Math.PI:a
            const y=!gun.targetsGround||split&&gun.targetsAir?2.3:.42
            const at=new T.Vector3(r*Math.cos(angle),y,r*Math.sin(angle))
            if(arc)t.pitch.rotation.z=artilleryPitch(gun,r)
            layGun(t,t.yaw.parent!.matrixWorld,at,tube,arc)
            t.yaw.updateMatrixWorld(true)
            return at
          })
          for(const [i,t] of unit.turrets.entries()){
            const id=[far,i,degrees,r,split,tube].join('/')
            assert.ok(t.yaw.position.equals(seats[i][0])&&t.pitch.position.equals(seats[i][1]),id)
            const loc=t.muzzles[tube%t.muzzles.length].matrixWorld
            tip.setFromMatrixPosition(loc)
            axis.setFromMatrixColumn(loc,0).normalize()
            start.setFromMatrixPosition(t.pitch.matrixWorld)
            const back=start.sub(tip).dot(axis)
            start.copy(tip).addScaledVector(axis,back)
            // Even held orders pose the gun. Check the occupied tube all
            // the way back to the pin, including the lower AA apertures.
            assert.equal(obstacle(parts,undefined,i,start,tip)?.name,undefined,id)
            const arc=guns[i].projectile==='arc'
            if(!split&&r>=8&&degrees===(guns[i].targetsGround?0:180)){
              assert.equal(obstruction(parts,undefined,i,t,tube,targets[i],arc),null,id)
            }
            if(!arc&&!t.atStop){
              const delta=start.subVectors(targets[i],tip)
              if(delta.dot(axis)>0)assert.ok(delta.cross(axis).length()<1e-5,id)
            }
          }
        }
      }
    }
  }
})

test('Citadel carries its bridge on four rigid articulated legs and plants each toe before taking weight',()=>{
  for(const far of [false,true]){
    const unit=buildFoundryUnit({id:'stride',name:'Citadel',chassis:'citadel',mobility:'titanlegs',
      mounts:['annihilator','annihilator','cannon','cannon']},0,far,()=>new T.Mesh())
    unit.root.scale.setScalar(foundryScale(unit.S))
    unit.root.updateMatrixWorld(true)
    const legs=unit.root.getObjectsByProperty('name','limb').map(hip=>{
      const thigh=hip.getObjectByName('thigh')!,shin=hip.getObjectByName('shin')!
      const shoe=hip.getObjectByName('shoe')!,toe=shoe.getObjectByName('toe')!
      return {thigh,shin,shoe,toe,knee:shin.position.clone(),ankle:shoe.position.clone().sub(shin.position)}
    })
    assert.equal(legs.length,4)
    const belly=new T.Box3().setFromObject(unit.body.getObjectByName('hull')!,true).min.y
    const shoulder=unit.turrets[0].pitch.getWorldPosition(new T.Vector3()).y
    assert.ok(belly>3&&shoulder>6&&shoulder<7)
    for(const angle of [0,.84,Math.PI/2,Math.PI]){
      const frames=56,step=1/(1.4*frames)
      const groundMotion=new T.Vector3(-Math.cos(angle),0,-Math.sin(angle)).multiplyScalar(3.2*(.2+.2*unit.S)*step)
      const moved=new Set<number>()
      const last:(T.Vector3|undefined)[]=[]
      for(let k=0;k<=frames;k++){
        unit.animate(step*k,.016,1,angle)
        unit.root.updateMatrixWorld(true)
        let supporting=0
        for(const [i,{thigh,shin,shoe,toe,knee,ankle}] of legs.entries()){
          assert.ok(knee.clone().applyQuaternion(thigh.quaternion).distanceTo(shin.position)<1e-6)
          assert.ok(ankle.clone().applyQuaternion(shin.quaternion).add(shin.position).distanceTo(shoe.position)<1e-6)
          const heel=new T.Box3().setFromObject(shoe,true).min.y
          const front=new T.Box3().setFromObject(toe,true).min.y
          assert.ok(heel>=-1e-5&&front>=heel-1e-5)
          if(heel<1e-5){
            assert.ok(front<1e-5)
            const at=shoe.getWorldPosition(new T.Vector3()),prev=last[i]
            if(prev)assert.ok(at.clone().sub(prev).distanceTo(groundMotion)<1e-5,'planted foot slid')
            last[i]=at
            supporting++
          }else{
            if(heel>.5&&toe.rotation.z>.2)moved.add(i)
            last[i]=undefined
          }
        }
        assert.ok(supporting>=2)
      }
      assert.equal(moved.size,4)
    }
  }
})
