import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stampFaces } from '../src/client/proto3d/foundry/plates.ts'

function panel(x:number, side:number, offset=0) {
  // Two triangles with a common diagonal, in the hull loft's winding.
  const a=[x,0,.1*side], b=[x,0,.26*side], c=[x+.26,0,.26*side], d=[x+.26,0,.1*side]
  const p=[...new Array(3*offset).fill(0),...(side>0?[a,b,c,a,c,d]:[a,c,b,a,d,c]).flat()]
  const uv=new Uint16Array(p.length*2/3)
  stampFaces(p,offset,p.length,uv)
  const tiles=new Set<number>()
  for(let i=2*offset;i<uv.length;i+=2){
    assert.ok(uv[i] && uv[i+1])
    tiles.add(Math.floor(uv[i]/32768)+2*Math.floor(uv[i+1]/16384))
  }
  assert.equal(tiles.size,1)
  return [...tiles][0]
}

test('deck fittings mirror across the hull and stay put when the assembly order changes',()=>{
  for(const side of [-1,1])for(const offset of [0,3,36]){
    assert.equal(panel(-.43,side,offset),1,'aft louvres')
    assert.equal(panel(.03,side,offset),5,'forward inspection hatch')
  }
})
