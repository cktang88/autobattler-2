import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {CHASSIS_BY_ID} from '../src/shared/parts.ts'
import {frameDrive} from '../src/shared/frames.ts'
import {buildFoundryUnit} from '../src/client/proto3d/foundry/index.ts'
import {MechanismBatch} from '../src/client/render3d/mechanism-batch.ts'

const aircraft={
  drone:['twinmg'], gunship:['ac40','ac40'], heavyheli:['rockets','rockets'], bomberhull:['bombs'],
  strikejet:['guidedrocket','guidedrocket'], interceptor:['aamissile','aamissile'],
  deltawing:['clusterbombs'], stratobomber:['heavybomb'], strategic:['cannon',null,'bombs'],
  superfortress:['ac40','heavybomb'], carrier:['avenger','cannon'], dreadnought:['siegeplasma','cannon'],
}
function hull(chassis:keyof typeof aircraft,far=false,slots:(string|null)[]=aircraft[chassis]){
  const mounts=CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>slots[i]??null)
  const unit=buildFoundryUnit({id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts},0,far,()=>new T.Mesh())
  const draws=unit.root.getObjectsByProperty('name','hull') as T.Mesh[]
  assert.equal(draws.length,1,chassis+' split hull')
  return draws[0]
}

test('flight control and weapon reaction share the near hull draw, with no distant drive stream',()=>{
  const inputs=['load','feed','recoil','charge','travel','idle','vent','spin']
  for(const key of Object.keys(aircraft)){
    const id=key as keyof typeof aircraft
    const m=hull(id),machine=m.geometry.attributes.machine
    const channels=new Set<string>()
    for(let i=0;i<machine.count;i++){
      const code=machine.getX(i)
      if(code<8)continue
      channels.add(inputs[Math.floor((code-8)/4)])
      if(code%4)assert.notEqual(machine.getW(i),0,id+' frozen hinge')
    }
    assert.ok(channels.has('travel')||channels.has('spin'),id+' lacks a flight surface or motor')
    assert.ok(channels.has('recoil')||channels.has('charge')||channels.has('feed'),id+' no gun mechanism')
    const batch=new MechanismBatch()
    batch.add(0,m,2)
    const im=new T.InstancedMesh(m.geometry,m.material,2)
    batch.bind(0,im)
    assert.equal(im.geometry.attributes.position,m.geometry.attributes.position)
    assert.ok(im.geometry.attributes.driveState instanceof T.InstancedBufferAttribute)
    assert.equal(hull(id,true).geometry.attributes.machine,undefined,id+' far mechanism')
  }
})

test('the actual paired and quad compressor blades sweep within the inlet and counterrotate',()=>{
  for(const id of ['strikejet','superfortress'] as const){
    const {position:p,machine:m}=hull(id).geometry.attributes
    const disks=new Map<number,number>()
    for(let i=0;i<m.count;i++){
      if(m.getX(i)!==38)continue // continuous spin about the longitudinal axis
      const y=m.getY(i)/2048,z=m.getZ(i)/2048,a=m.getW(i)/2048
      const radius=Math.hypot(p.getY(i)-y,p.getZ(i)-z)
      const aperture=id==='strikejet'?.075:Math.abs(z)>.3?.046*.784:.064*.784
      assert.ok(radius<aperture,id+' compressor touches intake')
      assert.ok(Math.abs(Math.abs(a)-Math.PI*2)<.0003,id+' jerks on phase wrap')
      disks.set(z,Math.sign(a))
    }
    assert.equal(disks.size,id==='strikejet'?2:4)
    const bearings=[...disks.entries()].sort((a,b)=>a[0]-b[0])
    for(let i=1;i<bearings.length;i++)assert.equal(bearings[i][1],-bearings[i-1][1])
  }
})

test('ground and flight launchers pulse pressure doors without moving the tube, including first-tick locks',async()=>{
  const pen=new Proxy({},{
    get(_t,k){
      if(k==='getImageData')return (_x:number,_y:number,w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)})
      if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}})
      return ()=>{}
    },
  })
  ;(globalThis as {document?:unknown}).document??={createElement:()=>({style:{},getContext:()=>pen})}
  const {setFoundryEnabled}=await import('../src/client/foundry-mode.ts')
  setFoundryEnabled(true)
  const {UnitLayer}=await import('../src/client/render3d/units-adapter.ts')
  const {prepareWeapon}=await import('../src/client/proto3d/weapons3d.ts')
  const layer=new UnitLayer()
  for(const [chassis,gun] of [['heavyheli','rockets'],['interceptor','aamissile'],['siegeplat','mlrs']]){
    const mounts=CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>i?null:gun)
    const d={id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts}
    const rig=layer.acquire(d,0),parked=layer.acquire(d,0)
    rig.update(0)
    parked.update(0)
    const t=rig.turrets[0]!
    const seat=t.recoil.position.clone()
    const marker=t.muzzles[0].position.clone()
    rig.spent(0,3)
    assert.equal(t.charge,1,chassis)
    assert.ok(t.heat!>.74,chassis)
    assert.equal(parked.turrets[0]!.charge,0)
    assert.equal(t.cycle,undefined)
    layer.submit(rig,'normal')
    layer.submit(parked,'normal')
    layer.flush()
    const i=rig.tpl.meshes.findIndex(m=>m.name==='hull')
    const state=rig.tpl.pool[0]!.meshes[i].geometry.attributes.cycleState
    assert.ok(state.getX(0)>.74,chassis)
    // A basic grille follows heat alone. Flight actuators also need
    // the release impulse, including on a pod without visible rounds.
    if(rig.flying)assert.equal(state.getY(0),1,chassis)
    assert.equal(state.getY(1),0)
    prepareWeapon(t,3,false,true,.2)
    rig.update(.2)
    assert.ok(t.charge!>0&&t.charge!<1)
    assert.ok(t.heat!>0&&t.heat!<.84)
    assert.ok(t.recoil.position.equals(seat))
    assert.ok(t.muzzles[0].position.equals(marker))
  }
})
