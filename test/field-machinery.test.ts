import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { frameDrive } from '../src/shared/frames.ts'
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts'
import { deploy,exerciseMachinery } from './helpers/actuators.ts'

for(const [id,fit,drive] of [
  ['warden','hmg','feed recoil'],
  ['warden','ac40','feed recoil'],
  ['warden','cannon75','feed recoil'],
  ['warden','cannon','feed recoil'],
  ['warden','tesla','charge load'],
  ['aegis','hmg,repair','travel spin feed recoil'],
  ['aegis','twin30,repair','travel spin feed recoil'],
  ['aegis','slowbeam,repair','travel spin charge load'],
  ['aegis','disarm,repair','travel spin feed recoil'],
  ['aegis','empcannon,repair','travel spin feed recoil'],
  ['carriage','cannon75','feed recoil'],
  ['carriage','ac40','feed recoil'],
  ['carriage','sniper','feed recoil'],
  ['carriage','rockets','charge'],
  ['juggernaut','heatray','charge load'],
  ['juggernaut','incendiary','charge load'],
  ['juggernaut','napalm','feed recoil'],
  ['juggernaut','plasmaorb','feed recoil'],
])test(id+' / '+fit+' clears both journals and the open feed',()=>{
  exerciseMachinery(id,fit,'vent idle '+drive)
})

test('an unarmed Aegis can service both sides and stows the arms inside the track guards underway',()=>{
  const id='aegis'
  const rig=buildFoundryUnit({id,name:id,chassis:id,mobility:frameDrive(id),mounts:[null,'repair']},
    0,false,()=>new T.Mesh())
  const g=(rig.root.getObjectByName('hull') as T.Mesh).geometry
  const {machine:c,position:p}=g.attributes
  const span=(side:number)=>{
    let z=0
    // The workshop booms are the hull's travel-driven horizontal hinges.
    for(let i=0;i<c.count;i++)if(c.getX(i)===27)z=Math.max(z,p.getZ(i)*side)
    return z
  }
  for(const stroke of [0,.5,1]){
    if(stroke)deploy(g,new Set(),.5)
    const z=span(1)
    assert.ok(Math.abs(span(-1)-z)<.001)
    if(stroke===0)assert.ok(z>.65)
    else if(stroke===.5)assert.ok(z>.58&&z<.64)
    else assert.ok(z<.55&&z>.49)
  }
})
