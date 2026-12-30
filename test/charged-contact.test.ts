import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {frameDrive} from '../src/shared/frames.ts'
import {buildFoundryUnit} from '../src/client/proto3d/foundry/index.ts'
import {recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'

for(const [chassis,id] of [['arachnid','plasmablade'],['mantis','shockprod']]) {
  test(id+' has a metal nose, with a discharge behind it synchronized to physical contact',()=>{
    for(const far of [false,true]) {
      const unit=buildFoundryUnit({chassis,mounts:[id,id],mobility:frameDrive(chassis),id,name:id},0,far,()=>new T.Mesh())
      assert.equal(unit.turrets.length,2)
      for(const t of unit.turrets){
        let hot=0
        t.recoil.traverse(m=>{
          if(!(m instanceof T.Mesh))return
          const {uv,machine}=m.geometry.attributes
          for(let i=0; i<uv.count; ++i) {
            assert.ok(uv.getY(i)<=1,'exposed lamp on '+m.name)
            if(machine?.getX(i)===2)hot++
          }
        })
        assert.equal(hot>0,!far)
        assert.equal(t.heat,0)
        recoilKick(t)
        assert.equal(t.heat,0)
        recoilRelax(t,.042)
        assert.ok(t.heat!>.69 && t.recoil.position.x>0)
        for(let j=0;j<120;j++)recoilRelax(t,1/60)
        assert.equal(t.heat,0)
        assert.equal(t.recoil.position.x,0)
      }
    }
  })
}
