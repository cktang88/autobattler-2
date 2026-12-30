import {artilleryPitch} from '../src/shared/sim/artillery.ts';
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {frameGuns} from '../src/shared/frames.ts'
import {MODULE_BY_ID} from '../src/shared/parts.ts'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'
import {layGun,rocketPitch} from '../src/client/render3d/fireControl.ts'
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'

const guns=frameGuns('siegeplat',0)
function rig(id:string,far:boolean){
  const design={id,name:id,chassis:'siegeplat',mobility:'treads',mounts:[id,null]}
  const unit=buildFoundryUnit(design,0,far,()=>new T.Mesh())
  const gun=unit.turrets[0]
  const meshes:T.Mesh[]=[]
  unit.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
  unit.root.updateMatrixWorld(true)
  return {unit,gun,meshes}
}

test('every Siege Platform outlet has a concentric, open crown on the moving slide or sealed rocket tube',()=>{
  for(const id of guns)for(const far of [false,true]){
    const {unit,gun,meshes}=rig(id,far)
    const steel=solidsFor(unit,meshes.filter(m=>m.name!=='0payload'))
    assert.equal(gun.muzzles.length,MODULE_BY_ID.get(id)!.barrels??1,id)
    const diameter=gun.boreDiameter??gun.store!.diameter
    recoilKick(gun,2,6)
    recoilRelax(gun,.058)
    unit.root.updateMatrixWorld(true)
    if(!gun.store){
      assert.ok(gun.recoil.position.x<-.02,id)
      assert.ok(gun.action,id)
      // Full travel of the falling block and the GPU-driven tray can
      // coincide. Their combined radius must clear the top of the
      // rotary well through the entire elevation stroke.
      const block=meshes.find(m=>m.name==='0action')!
      const {position,machine}=block.geometry.attributes
      let reach=0
      for(let i=0;i<position.count;i++){
        const stroke=machine?.getX(i)===4?machine.getY(i)/8192:0
        const x=position.getX(i)+stroke
        const y=position.getY(i)+gun.travel![1]
        reach=Math.max(reach,Math.hypot(x,y))
      }
      assert.ok(gun.pitch.position.y-reach>.127+.02,id+' loader bottoms in rotating well')
    }
    for(const [i,tip] of gun.muzzles.entries()){
      const label=id+' '+i+' '+far
      if(!gun.store)assert.equal(tip.parent,gun.recoil,label)
      for(let j=0;j<6;j++){
        const angle=j*Math.PI/3
        const p=(x:number,k:number)=>new T.Vector3(x,Math.cos(angle)*diameter*k,
          Math.sin(angle)*diameter*k).applyMatrix4(tip.matrixWorld)
        // Include the shooter's own weapon. Check for unobstructed
        // delivery through the crown, then verify a lip around it.
        assert.ok(!obstacle(steel,undefined,-2,p(-.014,.38),p(.12,.38)),label+' blocked aperture')
        assert.ok(obstacle(steel,undefined,-2,p(.008,.73),p(-.016,.73)),label+' displaced muzzle')
      }
    }
  }
})

test('every Siege Platform tube clears the hull, sight, magazine and opposite shoulder on traverse',()=>{
  for(const id of guns)for(const far of [false,true]){
    const {unit,gun,meshes}=rig(id,far)
    const m=MODULE_BY_ID.get(id)!
    unit.root.scale.setScalar(foundryScale(unit.S))
    unit.root.updateMatrixWorld(true)
    const parts=solidsFor(unit,meshes)
    const carriage=solidsFor(unit,meshes.filter(o=>o.name==='hull'||o.name==='bearing0'))
    const seated=gun.yaw.position.y
    for(const range of [m.minRange!,m.range!])for(let i=0;i<12;i++){
      const a=i*Math.PI/6,p=new T.Vector3(range*Math.cos(a),.34,range*Math.sin(a))
      for(const [j,tip] of gun.muzzles.entries()){
        layGun(gun,unit.body.matrixWorld,p,j,true)
        gun.pitch.rotation.z=gun.store?rocketPitch(range):artilleryPitch(m,range)
        gun.yaw.updateMatrixWorld(true)
        const label=id+' '+range+' '+i+' '+j+' '+far
        assert.equal(gun.yaw.position.y,seated,label+' lifted off race')
        assert.equal(obstruction(parts,undefined,0,gun,j,p,true),null,label)
        const line=(x:number)=>new T.Vector3(x,tip.position.y,tip.position.z).applyMatrix4(gun.pitch.matrixWorld)
        assert.ok(!obstacle(carriage,undefined,-2,line(-.39),line(tip.position.x+.36)),label)
      }
    }
  }
})
