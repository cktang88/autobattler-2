import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit} from '../src/client/proto3d/foundry/index.ts'
import {readElectrodes} from '../src/client/render3d/discharge.ts'
import {recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'

function battery(id:string,far:boolean){
  return buildFoundryUnit({id,name:id,chassis:'riot',mobility:'treads',mounts:[id,id]},0,far,()=>new T.Mesh())
}

test('Riot outlets follow the spinning liners and the moving airburst brake',()=>{
  for(const id of ['minigun','concussion'])for(const far of [false,true]){
    const rig=battery(id,far)
    for(const t of rig.turrets){
      const tag=id+'/'+far
      if(t.spin){
        assert.equal(t.spin.parent,t.recoil)
        const start=t.muzzles[0].getWorldPosition(new T.Vector3())
        t.spin.rotation.x=.83
        assert.ok(t.muzzles[0].getWorldPosition(new T.Vector3()).distanceTo(start)>.04)
      }
      t.pitch.rotation.z=-.13
      t.yaw.rotation.y=1.3
      recoilKick(t)
      recoilRelax(t,.034)
      rig.root.updateMatrixWorld(true)
      const r=t.boreDiameter!*.5
      for(const tip of t.muzzles){
        const back=new T.Vector3(-1,0,0).transformDirection(tip.matrixWorld)
        const up=new T.Vector3(0,1,0).transformDirection(tip.matrixWorld)
        const face=tip.getWorldPosition(new T.Vector3())
        const ray=new T.Raycaster(face.clone().addScaledVector(back,-r),back.clone())
        const core=ray.intersectObject(t.pitch,true)[0]
        assert.ok(core && core.distance>4*r,tag+' obstructed bore')
        ray.ray.origin.addScaledVector(up,1.55*r)
        const lip=ray.intersectObject(t.pitch,true)[0]
        assert.ok(lip && Math.abs(lip.distance-r)<.0002,tag+' firing ahead of crown')
        if(id!=='concussion')continue
        // The pressure vents run through both cheeks. A filled cylinder
        // with two dark recesses would block the ray halfway through.
        ray.far=2.3*r
        for(const offset of [.112,.234])for(const s of [-1,1]){
          const side=new T.Vector3(0,0,s).transformDirection(tip.matrixWorld)
          ray.set(face.clone().addScaledVector(back,offset*tip.position.x),side)
          assert.equal(ray.intersectObject(t.pitch,true).length,0,tag+' sealed pressure port')
        }
      }
    }
  }
})

test('Riot chain lightning starts on both conductive tips after slew and recoil',()=>{
  const pins=[new T.Vector3(),new T.Vector3()]
  for(const far of [false,true]){
    const rig=battery('tesla',far)
    for(const t of rig.turrets){
      t.yaw.rotation.y=.93
      t.pitch.rotation.z=.31
      t.recoil.position.x=-.014
      rig.root.updateMatrixWorld(true)
      assert.equal(readElectrodes(t,pins),2)
      assert.ok(pins[0].distanceTo(pins[1])>.16)
      const m=t.muzzles[0].matrixWorld
      const back=new T.Vector3(-1,0,0).transformDirection(m)
      const up=new T.Vector3(0,1,0).transformDirection(m)
      for(const p of pins){
        const ray=new T.Raycaster(p.clone().addScaledVector(back,-.1).addScaledVector(up,.005),back)
        const contact=ray.intersectObject(t.recoil,true)[0]
        assert.ok(contact && Math.abs(contact.distance-.1)<.0001,'detached contact')
      }
    }
  }
})
