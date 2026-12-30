import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildGun} from '../src/client/proto3d/foundry/guns.ts'
import {buildFoundryUnit} from '../src/client/proto3d/foundry/index.ts'
import {prepareWeapon,recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'
import {frameDrive} from '../src/shared/frames.ts'

test('both projector outlets remain open to the full stream diameter on both detail levels',()=>{
  for(const id of ['inferno','siegeplasma'])for(const far of [false,true]){
    const g=buildGun(id,4,far)
    const m=g.getObjectByName('muzzle')!
    assert.equal(m.parent?.name,'recoil')
    assert.deepEqual(m.position.toArray(),[1,0,0])
    const controls=new Set<number>()
    const sources=new Set<number>()
    g.traverse(o=>{
      if(o.userData.machine)controls.add(o.userData.machine[0])
      if(!(o instanceof T.Mesh))return
      assert.ok(!['ion','light','heat'].includes(o.name),'always-on light on the projector')
      if(!o.userData.excited)return
      assert.ok(!o.userData.machine,'moving metal masks the power channel')
      // Measure actual seated glass, including the two off-axis pilots.
      o.geometry.computeBoundingBox()
      const front=o.geometry.boundingBox!.max.x
      assert.ok(front<.969,'powered surface reaches the exit')
      if(front>.91)sources.add(Math.sign(o.position.z))
    })
    assert.equal(sources.size,far?0:id==='inferno'?3:1,'missing igniter')
    if(!far)assert.ok(controls.has(5))
    const r=g.userData.boreDiameter*.5
    const caster=new T.Raycaster()
    caster.ray.direction.set(-1,0,0)
    caster.far=id==='inferno'?.032:.043
    g.updateMatrixWorld(true)
    // Check the centre and the edge of the stream against the actual
    // return lip, including the two pilots that sit under Inferno.
    for(let i=-1;i<32;i++){
      const angle=i*Math.PI/16,rad=i<0?0:r*.93
      caster.ray.origin.set(1.001,rad*Math.cos(angle),rad*Math.sin(angle))
      assert.equal(caster.intersectObject(g).length,0,id+' far '+far+' spoke '+i)
    }
  }
})

test('the charging rotor, pressure slides and actual muzzle markers share their fitted trunnion axis',()=>{
  for(const [chassis,id] of [['monolith','siegeplasma'],['dreadnought','siegeplasma'],['titan','siegeplasma'],['goliath','inferno']]){
    const mounts=chassis==='titan'?['annihilator',id,null]:[id,null,null]
    const unit=buildFoundryUnit({id,name:id,chassis,mobility:frameDrive(chassis),mounts},0,false,()=>new T.Mesh())
    const gun=unit.turrets[mounts.indexOf(id)]
    const m=gun.muzzles[0], length=m.position.x
    assert.ok(gun.boreDiameter!>.02)
    assert.equal(m.parent,gun.recoil)
    assert.equal(gun.muzzles.length,1)
    prepareWeapon(gun,0,true,false,.34)
    assert.ok(gun.charge!>.96)
    recoilKick(gun)
    recoilRelax(gun,.018)
    if(id==='siegeplasma')assert.ok(gun.spin!.rotation.x>0)
    assert.ok(gun.recoil.position.x<0)
    const p=gun.pitch.worldToLocal(m.getWorldPosition(new T.Vector3()))
    assert.ok(Math.hypot(p.y,p.z)<1e-8)
    assert.ok(Math.abs(p.x-length-gun.recoil.position.x)<1e-8)
  }
})
