import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { stock } from '../src/client/proto3d/foundry/weaponFinish.ts'
import { cast } from '../src/client/proto3d/foundry/metal.ts'

test('machined surfaces preserve roughness and metalness in a single draw at either LOD',()=>{
  const tags=Object.keys(stock) as (keyof typeof stock)[]
  const source=new T.Group()
  const sphere=new T.SphereGeometry(.031,16,8)
  for(const [i,name] of tags.entries()){
    const s=new T.Mesh(sphere)
    s.name=name
    s.position.x=i/10
    source.add(s)
  }
  for(const far of [false,true]){
    const mesh=cast(source,0,far,'0slide')!
    assert.ok(!Array.isArray(mesh.material))
    const {uv,alloy}=mesh.geometry.attributes
    for(const [i,name] of tags.entries()){
      const j=i*sphere.attributes.position.count
      const {family,roughness,metalness}=stock[name]
      assert.equal(Math.floor(-uv.getX(j)),family)
      assert.ok(Math.abs(-uv.getX(j)-family-roughness)<1e-5)
      assert.ok(Math.abs(uv.getY(j)-metalness)<1e-5)
      assert.ok(alloy.getX(j)>0 && alloy.getZ(j)>0)
    }
  }
  for(const k of ['composite','carbide','ceramic'] as const)assert.equal(stock[k].metalness,0)
  for(const k of ['copper','titanium','machined'] as const)assert.equal(stock[k].metalness,1)
})

test('the charge spectrum fits inside the existing cycle attribute and is independent of livery',()=>{
  const group=new T.Group(), pupil=new T.Mesh(new T.SphereGeometry(.025))
  pupil.userData.excited=0xff6738
  pupil.name='glass'
  group.add(pupil)
  for(const team of [0,1]){
    const {alloy,machine,uv}=cast(group,team,false,'0slide')!.geometry.attributes
    assert.ok(uv.getY(0)<1 && alloy.getX(0)<.1,'no red light baked into idle lens')
    assert.equal(machine.getX(0),2)
    assert.equal(machine.getY(0),8192)
    assert.ok(machine.getZ(0)>1000 && machine.getZ(0)<1200)
    assert.ok(machine.getW(0)>290 && machine.getW(0)<380)
    assert.ok(!cast(group,team,true,'0slide')!.geometry.attributes.machine)
  }
})

test('the inside of a lens hood stays hot at its throat when a chin mount advances the whole tube',()=>{
  const g=new T.Group()
  const liner=new T.Mesh(new T.LatheGeometry([.93,.95,.97].map(x=>new T.Vector2(.03,x)),16).rotateZ(-Math.PI/2))
  liner.name='titanium'
  liner.userData.excited=0xff590c
  liner.userData.spill=[930,970]
  g.add(liner)
  const glow=()=>cast(g,0,false,'0slide')!.geometry.attributes.machine
  const bare=glow()
  assert.ok(bare.getY(0)>bare.getY(1) && bare.getY(1)>bare.getY(2)*8)
  liner.position.x=.228
  liner.rotation.z=-.27
  assert.deepEqual(glow().array,bare.array)
})
