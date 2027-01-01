import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Deployment } from '../src/client/render3d/deployment.ts';
import { FIELD_H, DEPLOY_D } from '../src/shared/grid.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { Battle } from '../src/shared/sim/battle.ts';

for (const side of [0, 1] as const) {
  test('deployment tracks world cells, distinguishes blocked drops from inspection for side ' + side, () => {
    const preview = new Deployment(side);
    const [zone, marker] = preview.group.children as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[];
    const row = side ? 2 : FIELD_H - 5;
    const hover = { col: 10, row, size: 6, w: 6, h: 3, valid: true };
    const unit = { side, x: 12, y: row + 1, design: STARTER_DESIGNS[0], level: 1, ghost: true };
    const u = marker.material.uniforms;
    preview.update([unit], { showZone: true, hover }, 1, 20);
    assert.equal(zone.position.z, side ? DEPLOY_D/2 : FIELD_H - DEPLOY_D/2);
    assert.deepEqual(u.center.value.toArray(), [13, row + 1.5]);
    assert.deepEqual(u.halfSpan.value.toArray(), [3, 1.5]);
    assert.equal(u.direction.value, side ? 1 : -1);
    assert.equal(u.mode.value, 1);
    hover.valid = false;
    preview.update([unit], { hover }, 2, 60);
    assert.equal(u.mode.value, 2);
    assert.equal(marker.material.depthTest, false, 'blocked cells stay readable under a ghost');
    assert.equal(zone.visible, false);
    preview.update([{ ...unit, ghost: false }], { hover }, 3, 60);
    assert.equal(u.mode.value, 0);
    assert.equal(marker.material.depthTest, true, 'inspection brackets stop at intervening armor');
    preview.update([], {}, 4, 60);
    assert.equal(marker.visible, false);
  });
}

test('deployed aircraft keep their first battle altitude and ignore a dragged obstacle',()=>{
  const preview=new Deployment(0);
  const vessel=(id:string,x:number)=>({side:0 as const,x,y:FIELD_H-7,level:1,
    design:STARTER_DESIGNS.find(d=>d.id==='starter-'+id)!});
  const drone=vessel('hornet',36), giant=vessel('warlord',39);
  preview.update([drone,{...giant,ghost:true}],{},1,42);
  assert.equal(preview.liftAt(0),0);
  const b=new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  for(const [i,u] of [drone,giant].entries())b.spawnBlock(0,i+1,u.design,1,[u]);
  preview.update([drone,giant],{},2,42);
  assert.ok(preview.liftAt(0)>2);
  assert.equal(preview.liftAt(0),b.units[0].flightLift);
  preview.update([drone,{...giant,x:76}],{},3,42);
  assert.equal(preview.liftAt(0),0);
});

test('showing the enemy roster first keeps each friendly drone in its own flight level',()=>{
  const preview=new Deployment(0);
  const design=STARTER_DESIGNS.find(d=>d.id==='starter-hornet')!;
  const leader={design,level:1,x:38,y:FIELD_H-7,side:0 as const};
  const wing={...leader,x:39};
  const enemy={...leader,y:7,side:1 as const};
  preview.update([leader,wing,enemy],{},1,42);
  const opening=[preview.liftAt(0),preview.liftAt(1)];
  assert.ok(opening[1]>opening[0]);
  preview.update([enemy,leader,wing],{},2,42);
  assert.deepEqual([preview.liftAt(1),preview.liftAt(2)],opening);
  preview.update([{...enemy,side:0},leader,wing],{},3,42);
  assert.deepEqual([preview.liftAt(1),preview.liftAt(2)],opening.slice().reverse());
});
