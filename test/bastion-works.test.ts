import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Raycaster, Vector3 } from 'three';
import { bastionWorks } from '../src/client/render3d/bastionWorks.ts';

const works = bastionWorks();
const down = new Vector3(0,-1,0), ray = new Raycaster();

function face(end:number, y:number, z:number, x=46) {
  ray.set(new Vector3(x*end,y,z), new Vector3(end,0,0));
  const p = ray.intersectObject(works,false)[0]?.point;
  assert.ok(p, 'missing wall at '+[x*end,y,z]);
  return p.x*end;
}

test('the four corner beacons and gate signals are mounted against the imported lenses', () => {
  // Front and back depths from the Blender citadel dimensions.
  for (const end of [-1,1]) for (const side of [-1,1]) for (const i of [-1,0,1]) {
    for (const y of [2.02,4.58]) {
      const x = face(end,y,side*49.5 + i*1.2);
      assert.ok(x > 47.32 && x <= 47.44);
    }
    for (const y of [.92,4.08]) {
      const x = face(end,y,side*14.5 + i*1.1);
      assert.ok(x > 47.85 && x <= 47.99);
    }
  }
});

test('crew can climb from the curb to each protected landing', () => {
  for (const end of [-1,1]) for (const side of [-1,1]) {
    const z = side * 12.08, ladder = z + side*.455;
    for (let i=0; i<7; i++) assert.ok(face(end,.247+i*.07,ladder) < 47.13);
    ray.set(new Vector3(47.33*end,2,z),down);
    const landing = ray.intersectObject(works,false)[0].point.y;
    assert.ok(landing > .68 && landing < .7);
    // The 2.2 m hatch sits behind both protective returns.
    for (const y of [landing+.055,landing+.397]) {
      const x = face(end,y,z,47.24);
      for (const a of [-1,1]) assert.ok(x - face(end,y,z+a*.186,47.24) > .09);
    }
  }
});

test('both banks of flues have recessed throats and closed annular lips', () => {
  for (const end of [-1,1]) for (let j=0; j<3; j++) {
    const x = (19-j*1.94)*end, z = -54*end, top = 8.54-j*1.23;
    const heights = [0,.36,.51].map(dx => {
      ray.set(new Vector3(x+dx,top+1,z),down);
      return ray.intersectObject(works,false)[0].point.y;
    });
    assert.ok(heights[0] > top-.2 && heights[0] < top-.1);
    assert.ok(heights[0] < heights[1] && heights[1] < heights[2]);
    assert.ok(Math.abs(heights[2]-top) < .01);
  }
});
