import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {frameDrive} from '../src/shared/frames.ts'
import {buildFoundryUnit} from '../src/client/proto3d/foundry/index.ts'

test('small vehicles carry moving equipment on the existing hull or slewing deck draw',()=>{
  const hulls=['raider:ac20,ac20','strider:guidedrocket,guidedrocket','hunter:sniper',
    'mantis:shockprod,shockprod','scout:hmg','crab:drill','crab:napalm','jackal:ac40']
  const decks=['striker:minigun,minigun','striker:lightrail','scorpion:lightrail',
    'arachnid:flechette,flechette','arachnid:leech','arachnid:plasmablade,plasmablade','riot:quad20,quad20']
  for(const fit of [...hulls,...decks]){
    const [id,guns]=fit.split(':')
    const design={id,name:id,chassis:id,mobility:frameDrive(id),mounts:guns.split(',')}
    const name=hulls.includes(fit)?'hull':'bearing0'
    for(const far of [true,false]){
      const rig=buildFoundryUnit(design,0,far,()=>new T.Mesh())
      const part=rig.root.getObjectByName(name) as T.Mesh
      assert.ok(part?.isMesh,fit+' lost '+name)
      const g=part.geometry,a=g.getAttribute('machine')
      if(far){
        assert.equal(a,undefined,fit+' added a distant animation stream')
        continue
      }
      assert.ok(a && g.userData.actuators,fit+' left its equipment stationary')
      assert.equal(a.count,g.getAttribute('position').count)
      const signals=new Set<number>()
      for(let i=0;i<a.count;i++){
        const code=a.getX(i)
        if(code<8)continue
        signals.add(Math.floor((code-8)/4))
        if(code%4===0)assert.ok(Math.hypot(a.getY(i),a.getZ(i),a.getW(i))>0,fit+' zero stroke')
        else assert.ok(Math.abs(a.getW(i))>0,fit+' jammed hinge')
      }
      assert.ok(signals.size>=2,fit+' lost an independent mechanism')
    }
  }
})

test('Riot keeps the action of each paired gun on its own receiver',()=>{
  for(const gun of ['shotgun','quad20','flechette','grenade']){
    const d={id:gun,name:gun,chassis:'riot',mobility:'treads',mounts:[gun,gun]}
    for(const far of [true,false]){
      const rig=buildFoundryUnit(d,0,far,()=>new T.Mesh())
      for(const [i,t] of rig.turrets.entries()){
        const part=t.pitch.getObjectByName(i+'receiver') as T.Mesh
        const g=part.geometry,act=g.getAttribute('machine')
        if(far){
          assert.equal(g.userData.actuators,undefined,gun+' should not force a distant actuator stream')
          continue
        }
        assert.ok(act && g.userData.actuators)
        const codes=new Set<number>()
        for(let j=0;j<act.count;j++)codes.add(act.getX(j))
        assert.ok(codes.has(12),gun+' lost its feed')
        if(gun==='shotgun')assert.ok(codes.has(16),'lost the pump bridge')
        if(gun==='flechette')assert.ok(codes.has(10),'lost the split cover hinges')
      }
    }
  }
})
