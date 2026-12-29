import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BattleQueue} from '../src/client/render3d/battleQueue.ts'
import type {BattleEvent} from '../src/shared/sim/types.ts'

test('a render stall expires stale salvos but keeps persistent field and casualty events',()=>{
  const q=new BattleQueue()
  const batch:BattleEvent[]=[
    {t:'fire',unit:1,mount:0,moduleId:'mg',angle:0,x:0,y:0},
    {t:'death',unit:1,x:0,y:0,size:1,moduleId:'mg',flying:false,overkill:0,hit:.2,kind:'kinetic',wreck:1},
    {t:'smoke',x:0,y:0,radius:3,duration:4},
  ]
  q.push(batch)
  batch.length=0
  q.push([])
  q.push([{t:'leap',unit:2}])
  const old:BattleEvent[]=[]
  assert.deepEqual(q.drain(e=>old.push(e)),[{t:'leap',unit:2}])
  assert.deepEqual(old.map(e=>e.t),['death','smoke'])
  assert.deepEqual(q.drain(()=>assert.fail()),[])
})

test('catch-up spends elapsed ticks from persistent fields without mutating the replay',()=>{
  const q=new BattleQueue()
  const cloud:BattleEvent={t:'smoke',x:0,y:0,radius:3,duration:1}
  q.push([cloud,{...cloud,duration:.05}])
  for(let i=0;i<10;i++)q.push([])
  const old:BattleEvent[]=[]
  q.drain(e=>old.push(e))
  assert.deepEqual(old,[{...cloud,duration:.5}])
  assert.equal(cloud.duration,1)
})
