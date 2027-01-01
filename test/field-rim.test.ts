import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { gradedField } from '../src/client/proto3d/terrain3d.ts';
import { landmarks } from '../src/client/proto3d/landmarks.ts';
import { FieldSurface } from '../src/client/render3d/fieldSurface.ts';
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

const land = [['plains',304],['steppe',486],['basin',148]] as const;

test('the weighbridge meets the soil outside both curbs without an exposed horizontal lip',()=>{
  const ray=new Raycaster(), up=new Vector3(0,1,0), down=new Vector3(0,-1,0);
  for (const [biome] of land) {
    const w=STANDARD_FIELD.h,h=STANDARD_FIELD.w;
    const works=landmarks(biome,w,h);
    assert.equal(works.children.length,1);
    for (let i=0;i<4;i++) {
      // Sample a cross section inside each entrance, behind the crash posts.
      const across=i%2 ? -.16*h : .22*w;
      const along=(i%2 ? w : h)*.5+4.2;
      const plate=(x:number)=>{
        const p=new Vector3(across+x,1,along).applyAxisAngle(up,i*Math.PI/2);
        ray.set(p,down);
        const hit=ray.intersectObject(works,true)[0];
        assert.ok(hit,biome+' missing footing');
        return hit.point.y;
      };
      assert.ok(plate(0)>.01);
      for (const side of [-1,1]) {
        assert.ok(plate(side*2.62)>.15);
        assert.ok(plate(side*3.18)<0,biome+' apron projects above grade');
      }
    }
  }
});

test('a deep haul cut spreads over the coarse shoulder and preserves the playable survey',()=>{
  for (const f of [STANDARD_FIELD,TUG.field]) for (const [biome,seed] of land) {
    const bed=new FieldSurface(biome,f);
    const g=gradedField(f.h,f.w,12,seed,true,bed);
    const p=g.attributes.position, stride=g.parameters.widthSegments+1;
    const sampled=new Set<number>();
    for (let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i);
      const dx=Math.abs(x)-f.h/2, dz=Math.abs(z)-f.w/2;
      if (dz<=0 && dx<=0) {
        assert.equal(p.getY(i),Math.fround(bed.height(z+f.w/2,f.h/2-x)));
      }
      const depth=Math.max(dx,dz);
      if (depth<13 || depth>33) continue;
      // Below the angle of repose for loose fill on all four approaches,
      // even where four cells share a single edge on the coarser axis.
      const lateral=dz>dx, side=Math.sign(lateral ? z : x);
      const middle=side*(lateral ? .22*f.h : .16*f.w);
      const prev=i-(lateral ? 1 : stride);
      if (prev<0) continue;
      const a=lateral ? x : z, b=lateral ? p.getX(prev) : p.getZ(prev);
      if (Math.max(Math.abs(a-middle),Math.abs(b-middle))>10) continue;
      const grade=Math.abs(p.getY(i)-p.getY(prev))/(a-b);
      assert.ok(grade<.625,biome+' abrupt inner bank at '+x+','+z);
      sampled.add(lateral ? side : 2*side);
    }
    assert.equal(sampled.size,4,biome+' missing shoulder samples');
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
