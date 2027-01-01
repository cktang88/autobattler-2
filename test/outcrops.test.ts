import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { MAPS } from '../src/client/render/ground.ts';
import { outcrops } from '../src/client/render3d/outcrops.ts';
import { STANDARD_FIELD } from '../src/shared/grid.ts';
import { TUG } from '../src/shared/tug.ts';

// A nonuniform, quarter-turned grid with a known grade. Keep the lighting,
// terrain noise and artwork independent of the geometry checks.
function shoulder(w:number,h:number,turn:number) {
  const grid = new T.PlaneGeometry(1,1,7,7);
  const v = grid.attributes.position;
  const knots = (s:number) => [-s-25,-s-12,-s-5,-s,s,s+5,s+12,s+25];
  const xs=knots(h/2), zs=knots(w/2);
  for (const [j,z] of zs.entries()) for (const [i,x] of xs.entries()) {
    v.setXYZ(j*xs.length+i,x,1.56+.012*x-.009*z,z);
  }
  const ground = new T.Mesh(grid);
  ground.position.set(w/2,0,h/2);
  ground.rotation.y=turn*Math.PI/2;
  return ground;
}

test('all ledges and lee fragments clear the road portals, field and camera tiers in one rock budget', () => {
  for (const {id,seed} of MAPS) for (const {w,h} of [STANDARD_FIELD,TUG.field]) for (const side of [-1,1]) {
    if (id==='bastion') continue;
    const g=outcrops(id,seed,w,h,shoulder(w,h,side));
    const {position:p,normal:n}=g.attributes;
    assert.ok(g.index && g.index.count<=128*500*3 && p.count<65536, id);
    let reach=Infinity, gap=Infinity, clearance=Infinity;
    for (let i=0;i<p.count;i++) {
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      const edge=Math.max(-x,x-w,-z,z-h);
      const flank=x<0 || x>w;
      const sign=flank?Math.sign(x-w/2):Math.sign(z-h/2);
      const road=flank ? h*(.5-sign*.22) : w*(.5-sign*.16);
      reach=Math.min(reach,edge);
      gap=Math.min(gap,Math.abs((flank?z:x)-road));
      clearance=Math.min(clearance,(edge<11?3.65:5.25)-y);
      assert.ok(Number.isFinite(n.getY(i)));
    }
    assert.ok(reach>4.35 && gap>4.5 && clearance>0, `${id}: ${reach}, ${gap}, ${clearance}`);
  }
});

test('every open edge of the scree and rock surface is buried in the real slope, from either view', () => {
  const {w,h}=STANDARD_FIELD;
  for (const turn of [-1,1]) {
    const g=outcrops('steppe',37,w,h,shoulder(w,h,turn));
    const p=g.attributes.position, index=g.index!.array;
    const boundary=new Set<number>();
    for (let i=0;i<index.length;i+=3) for (let k=0;k<3;k++) {
      const a=index[i+k], b=index[i+(k+1)%3];
      const key=Math.min(a,b)*p.count+Math.max(a,b);
      if (!boundary.delete(key)) boundary.add(key);
    }
    function above(i:number) {
      const x=turn*(h/2-p.getZ(i)), z=turn*(p.getX(i)-w/2);
      return p.getY(i)-(1.56+.012*x-.009*z);
    }
    for (const key of boundary) {
      assert.ok(above(Math.floor(key/p.count))<0 && above(key%p.count)<0);
    }
    let crests=0, debris=0;
    for (let i=0;i<p.count;i++) {
      if (above(i)>.5) crests++;
      if (above(i)>.025 && above(i)<.13) debris++;
    }
    assert.ok(crests>100 && debris>400);
  }
});
