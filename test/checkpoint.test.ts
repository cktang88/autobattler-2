import assert from 'node:assert/strict';
import test from 'node:test';
import { Raycaster, Vector3 } from 'three';
import { landmarks, outcropAlong } from '../src/client/proto3d/landmarks.ts';
import { rockGeometry } from '../src/client/proto3d/terrain3d.ts';
import { MAPS } from '../src/client/render/ground.ts';
import { STANDARD_FIELD } from '../src/shared/grid.ts';
import { TUG } from '../src/shared/tug.ts';

test('an entire rock cluster clears the road and its equipment on either field', () => {
  const p = new Vector3();
  for (const {id,seed} of MAPS) {
    if (id==='bastion') continue;
    const rock = rockGeometry(seed,.66), vertices = rock.attributes.position;
    let reach = 0;
    for (let i=0;i<vertices.count;i++) reach=Math.max(reach,p.fromBufferAttribute(vertices,i).length()*1.18);
    // Companion stones can reach beyond the primary in any direction.
    reach=Math.max(reach,1.72+.6*reach);
    for (const {w,h} of [STANDARD_FIELD,TUG.field]) for (const side of [-1,1]) {
      for (const lateral of [true,false]) {
        const span=lateral?h:w, center=span*(.5-side*(lateral?.22:.16));
        for (const size of [1.2,2,2.9]) for (let i=0;i<=100;i++) {
          const at=outcropAlong(span,lateral,side,size,i/100);
          assert.ok(at>=0 && at<=span);
          assert.ok(Math.abs(center-at)-reach*size > 4.45,id);
        }
      }
    }
    rock.dispose();
  }
});

test('each weighbridge has an uninterrupted carriageway beneath the equipment', () => {
  const {w,h}=STANDARD_FIELD, ray = new Raycaster();
  ray.far=23;
  for (const id of ['steppe','plains','basin'] as const) {
    const site=landmarks(id,h,w);
    for (const side of [-1,1]) for (const offset of [-1.93,0,1.93]) {
      ray.ray.direction.set(0,0,side);
      for (const y of [.12,1.3,2.94]) {
        ray.ray.origin.set(side*.22*h+offset,y,side*(w/2+2));
        assert.equal(ray.intersectObject(site).length,0,id);
      }
      ray.ray.direction.set(side,0,0);
      for (const y of [.12,1.3,2.94]) {
        ray.ray.origin.set(side*(h/2+2),y,side*.16*w+offset);
        assert.equal(ray.intersectObject(site).length,0,id);
      }
    }
  }
});
