import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { gradedField } from '../src/client/proto3d/terrain3d.ts';
import { bastionWorks } from '../src/client/render3d/bastionWorks.ts';
import { STANDARD_FIELD } from '../src/shared/grid.ts';
import { TUG } from '../src/shared/tug.ts';

test('even the outermost hills have a nonzero texture footprint in both directions', () => {
  for (const { w, h } of [STANDARD_FIELD, TUG.field]) {
    // Ground is authored a quarter-turn from the simulation. Looking
    // diagonally through two berms used to sample a single corner texel
    // across whole ridges, producing black fragments above the battle.
    const g = gradedField(h, w, 12, 304, true);
    const { position, uv, normal } = g.attributes;
    const index = g.index!;
    for (let t = 0; t < index.count; t += 3) {
      const a = index.getX(t), b = index.getX(t+1), c = index.getX(t+2);
      const area = (uv.getX(b)-uv.getX(a))*(uv.getY(c)-uv.getY(a))
                 - (uv.getY(b)-uv.getY(a))*(uv.getX(c)-uv.getX(a));
      assert.ok(area > 1e-8, 'UV collapse at triangle ' + t/3);
    }
    for (let i = 0; i < position.count; i++) {
      const d = Math.max(Math.abs(position.getX(i))-h/2, Math.abs(position.getZ(i))-w/2);
      const y = position.getY(i);
      assert.ok(normal.getY(i)>0 && y>=0 && y<=Math.max(0,d*.24), 'terrain above inspection ray');
      if (d<=0) {
        assert.equal(y,0);
        assert.ok(Math.abs(uv.getX(i) - .5 - position.getX(i)/(h+24)) < 1e-6);
        assert.ok(Math.abs(uv.getY(i) - .5 + position.getZ(i)/(w+24)) < 1e-6);
      }
    }
  }
});

test('the four lock signals sit in housings reaching the sloped concrete', () => {
  const works = bastionWorks(), ray = new Raycaster();
  for (const s of [-1,1]) for (const x of [-5.2,5.2]) {
    for (const y of [1.61,2.88,4.99]) {
      // The GLB lens ends at |z|=49.16. No air gap along the back of
      // the lens, even where the lock retreats by more than a cell.
      ray.set(new Vector3(x,y,49*s),new Vector3(0,0,s));
      const plate = ray.intersectObject(works,false)[0];
      assert.ok(plate && plate.distance >= .08 && plate.distance <= .16);
      ray.set(new Vector3(x,y,51*s),new Vector3(0,0,-s));
      const rear = ray.intersectObject(works,false)[0];
      const wall = 49.2 + (y+3)*1.4/11.4;
      assert.ok(rear && Math.abs(rear.point.z) >= wall);
    }
  }
});
