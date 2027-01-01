import test from 'node:test';
import assert from 'node:assert/strict';
import { haulRoad, roadProfile } from '../src/client/proto3d/haulRoad.ts';
import { STANDARD_FIELD } from '../src/shared/grid.ts';
import { TUG } from '../src/shared/tug.ts';

const terrain = ['steppe', 'plains', 'basin'] as const;
test('land freight routes meet all four platforms on the flat on both sizes of field', () => {
  for (const {w,h} of [STANDARD_FIELD,TUG.field]) {
    for (const across of [true,false]) {
      const length = across ? w : h, breadth = across ? h : w;
      const lane = (across ? .22 : .16) * breadth;
      const centers = [];
      for (const biome of terrain) {
        const value = (x:number) => haulRoad(x,length,breadth,across,biome);
        for (const s of [-1,1]) {
          assert.equal(value(s*length/2),s*lane);
          assert.equal(value(s*(length/2+7)),s*lane);
          assert.ok(Math.abs(value(s*(length/2-.1))-s*lane)<.002);
        }
        centers.push(value(0));
        for (let x=-length/2; x<length/2; x+=.5)
          assert.ok(Math.abs(value(x))<breadth/2-4, biome+' route breaks out of bounds');
      }
      assert.equal(new Set(centers).size,terrain.length);
    }
  }
});

test('distance to a bent road follows the local normal at actual texel centers', () => {
  const ppc=24, pad=12, length=96, breadth=92;
  for (const biome of terrain) {
    const {center,normal} = roadProfile((length+2*pad)*ppc,ppc,pad,length,breadth,true,biome);
    for (let i=0; i<center.length; i+=7) {
      const x=(i+.5)/ppc-pad-length/2;
      const y=(v:number) => haulRoad(v,length,breadth,true,biome);
      const slope = (y(x+.001)-y(x-.001))/.002;
      assert.ok(Math.abs(center[i]-pad-breadth/2-y(x))<1e-5);
      assert.ok(Math.abs(Math.hypot(1,slope)*normal[i]-1)<.0001);
    }
  }
});
