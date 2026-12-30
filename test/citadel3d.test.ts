import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'

test('Citadel centers a single capital gun and clears its rear sky battery during traverse',()=>{
  for(const far of [false,true]){
    const unit=buildFoundryUnit({id:'sparse',name:'Citadel',chassis:'citadel',mobility:'megatracks',
      mounts:[null,'massdriver','heavyflak','cannon',null,null]},0,far,()=>new T.Mesh())
    unit.root.scale.setScalar(foundryScale(unit.S))
    unit.root.updateMatrixWorld(true)
    const [main,aa,chin]=unit.turrets
    const mounts=unit.turrets.map(t=>t.yaw.position.clone())
    assert.equal(main.yaw.position.z,0)
    assert.ok(chin.yaw.position.x>main.yaw.position.x&&chin.yaw.position.y<main.yaw.position.y)
    assert.ok(aa.yaw.position.x<0&&aa.yaw.position.y>chin.yaw.position.y)
    const meshes:T.Mesh[]=[]
    unit.root.traverse(obj=>{if(obj instanceof T.Mesh)meshes.push(obj)})
    const parts=solidsFor(unit,meshes)
    for(const x of [25,-25,25]){
      const point=new T.Vector3(x,.42,0)
      layGun(main,main.yaw.parent!.matrixWorld,point,0)
      unit.root.updateMatrixWorld(true)
      if(x<0)assert.ok(main.yaw.position.y>mounts[0].y+.5)
      else assert.ok(mounts[0].equals(main.yaw.position))
      assert.ok(mounts[1].equals(aa.yaw.position)&&mounts[2].equals(chin.yaw.position))
      assert.equal(obstruction(parts,undefined,0,main,0,point),null)
    }
  }
})
