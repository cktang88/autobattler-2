import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {MODULES} from '../src/shared/parts.ts'
import {equipment} from '../src/client/proto3d/foundry/equipment.ts'

test('every live utility and armor kit has its own centered Foundry assembly',()=>{
  const seen=new Map<string,string>()
  const rotation=new T.Matrix4().lookAt(new T.Vector3(3,2.7,4),new T.Vector3(),new T.Vector3(0,1,0)).invert()
  const p=new T.Vector3()
  for(const {id,kind,retired} of MODULES){
    if(retired||kind==='weapon')continue
    const mesh=equipment(id,0)
    const g=mesh.geometry
    assert.equal(mesh.name,id)
    assert.equal(mesh.children.length,0,id)
    assert.ok(g.index && g.index.count>0 && !Array.isArray(mesh.material),id)
    const {position,normal,alloy,bevel,stamping}=g.attributes
    for(const attr of [normal,alloy,bevel,stamping])assert.equal(attr.count,position.count,id)
    const view=new T.Box3()
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(normal,i)
      assert.ok(Math.abs(p.lengthSq()-1)<1e-4,id+' normal')
      view.expandByPoint(p.fromBufferAttribute(position,i).applyMatrix4(rotation))
    }
    const span=view.getSize(p)
    assert.ok(span.x>.1 && span.y>.1 && span.z>.1,id)
    // Identical repeated radar heads, including recolors, have the same
    // vertex count and dimensions when projected from the catalog camera.
    const key=[position.count,g.index.count,...span.toArray().map(x=>x.toFixed(4))].join('/')
    assert.ok(!seen.has(key),id+' shares a model with '+seen.get(key))
    seen.set(key,id)
    g.computeBoundingBox()
    assert.ok(g.boundingBox!.getCenter(p).length()<1e-5,id)
    g.dispose()
  }
})

test('equipment changes IFF markings without changing fit and never substitutes a generic part',()=>{
  const a=equipment('sensor',0),b=equipment('sensor',1)
  assert.deepEqual(a.geometry.attributes.position.array,b.geometry.attributes.position.array)
  assert.notDeepEqual(a.geometry.attributes.alloy.array,b.geometry.attributes.alloy.array)
  a.geometry.dispose()
  b.geometry.dispose()
  for(const id of ['mg','__proto__','unknown'])assert.throws(()=>equipment(id,0),RangeError)
})
