import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BattleQueue} from '../src/client/render3d/battleQueue.ts'
import {liveWindowTicks} from '../src/client/battleClock.ts'
import {installation,rangeTarget} from '../scripts/3d/arsenal.ts'
import {Battle} from '../src/shared/sim/battle.ts'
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

test('steady 5 FPS delivers every trigger once at every phase, including accelerated play',()=>{
  // A 44-tick reload and a 112-tick reload can both fall permanently
  // in the first half of every frame when the display samples four ticks.
  for(const id of ['cannon','sniper','mg','annihilator']){
    const battle=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]})
    battle.spawnBlock(0,1,installation(id),1,[{x:48,y:52}])
    battle.spawnBlock(1,2,rangeTarget(false),1,[{x:48,y:37}])
    const ticks:BattleEvent[][]=[]
    for(let i=0;i<240&&!battle.done;i++){
      battle.step()
      ticks.push(battle.events.slice())
    }
    const expected=ticks.flat()
    assert.ok(expected.filter(e=>e.t==='fire').length>=2,id)
    for(const stride of [4,8,16])for(let phase=0;phase<stride;phase++){
      const q=new BattleQueue(), delivered:BattleEvent[]=[]
      for(let i=0;i<ticks.length;i++){
        q.push(ticks[i])
        if((i+1)%stride===phase||i===ticks.length-1)delivered.push(...q.drain(()=>assert.fail(),liveWindowTicks(stride/4)))
      }
      assert.deepEqual(delivered,expected,id+' phase '+phase+' / '+stride)
    }
  }
})

test('a five-second gap limits playback and ages fields even when the live window changes',()=>{
  for(const [liveTicks,count] of [[undefined,2],[4,4],[6,6],[100,24]] as const){
    const q=new BattleQueue(),old:BattleEvent[]=[]
    const cloud:BattleEvent={t:'smoke',x:0,y:0,radius:3,duration:6}
    for(let i=1;i<=100;i++){
      const fire:BattleEvent={t:'fire',unit:i,mount:0,moduleId:'mg',angle:0,x:0,y:0}
      q.push(i===1||i===95 ? [cloud,fire] : [fire])
    }
    const events=q.drain(e=>old.push(e),liveTicks)
    assert.deepEqual(events.filter(e=>e.t==='fire').map(e=>e.unit),Array.from({length:count},(_,i)=>101-count+i))
    assert.deepEqual(old,[{...cloud,duration:6-99*.05},...(count<6?[{...cloud,duration:5.75}]:[])])
    assert.equal(events.includes(cloud),count>=6)
    assert.deepEqual(q.drain(()=>assert.fail(),6),[])
  }
})
