import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rangeLights } from '../src/client/proto3d/rangeLights.ts';

test('Sea Bastion inset lights line up with baked lamps across lookup boundaries',()=>{
  const map=rangeLights();
  const {data,width,height}=map.image;
  assert.ok(data instanceof Uint8Array);
  assert.equal(data.byteLength,1024*1024);
  assert.equal(map.generateMipmaps,false);
  const at=(x:number,y:number)=>
    4*((Math.floor(y*4)+height/2)*width+Math.floor(x*4)+width/2);
  assert.equal(data[at(4,1)+3],0);
  for(const [x,y,r,tint] of [
    [0,0,.18,102],[-34,0,.16,153],[22.2,14,.12,204],[-13,-.55,.1,102],
    [17*Math.cos(.16),17*Math.sin(.16),.1,51],
    [17*Math.cos(Math.PI/24),17*Math.sin(Math.PI/24),.07,51],
  ]){
    for(const u of [x-r,x,x+r])for(const v of [y-r,y,y+r]){
      const k=at(u,v);
      assert.equal(data[k+3],tint);
      assert.ok(Math.abs(data[k+2]/1020-r)<.001);
      const cx=(Math.floor(u*4)+.5)*.25-(data[k]/255-.5);
      const cy=(Math.floor(v*4)+.5)*.25-(data[k+1]/255-.5);
      assert.ok(Math.hypot(cx-x,cy-y)<.003);
    }
  }
  map.dispose();
});
