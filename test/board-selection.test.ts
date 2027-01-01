import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { FOV } from '../src/client/render3d/view3d.ts';
import { Deployment } from '../src/client/render3d/deployment.ts';
import { flyHeight } from '../src/client/render/tilt.ts';
import { blockInBox, rangeOutline } from '../src/client/ui/fieldtools.ts';
import { FieldSurface } from '../src/client/render3d/fieldSurface.ts';
import { blockWorldRect, placementUnitCenters, STANDARD_FIELD } from '../src/shared/grid.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { computeStats } from '../src/shared/stats.ts';

function board(viewerSide = 0, yaw = 0) {
  const camera = new PerspectiveCamera(FOV);
  const view = Object.assign(Object.create(FieldView3D.prototype), {
    camera, viewerSide, ndc: new Vector2(), ray: new Raycaster(), cssW: 1152, cssH: 648, tiltOn: true, map: { id: 'bastion' },
    cam: { cx: 48, cy: 69, k: 13.95, minK: 6.34, yaw }, camAt: [], v3: new Vector3(),
    lowTake: 0, minTakePitch: 0, lensHeight: 0, deployed: [], deployUsed: [],
  });
  view.placeCamera();
  return view;
}

const around = ({ x, y }: { x: number; y: number }) => ({ x0: x + 5, x1: x - 5, y0: y + 5, y1: y - 5, add: true });

test('a box around a Hornet squad clearing a Titan selects the flight, not its shadow', () => {
  const view = board();
  const design = STARTER_DESIGNS.find(d => d.id === 'starter-hornet')!;
  const titan = STARTER_DESIGNS.find(d => d.id === 'starter-warlord')!;
  const shape = computeStats(design), pos = { x: 39, y: 8, spacing: 1 };
  const rect = blockWorldRect(0, pos, shape);
  const squad = placementUnitCenters(0, pos, shape).map(p => ({
    ...p, design, uid: 56, pending: true, side: 0 as const, level: 1,
  }));
  const apron = new Deployment(0);
  apron.update([...squad, { x: 48, y: 84.5, design: titan, side: 0, uid: 22, level: 1 }], {}, 0, 14);
  view.deployed = squad;
  view.deployUsed = squad.map((p, i) => {
    const root = new Group();
    root.position.set(p.x, flyHeight(shape.size) + .4 + apron.liftAt(i), p.y);
    return { root, flying: true, midY: .05 };
  });
  const shadow = view.worldToScreen(rect.col + rect.w / 2, rect.row + rect.h / 2);
  const flight = { x0: 411, x1: 690, y0: 247, y1: 303, add: false };
  assert.ok(shadow.y > flight.y1 + 100);
  assert.ok(blockInBox(view, flight, 0, 56, rect, true));
  assert.ok(!blockInBox(view, around(shadow), 0, 56, rect, true));
});

test('box selection uses only visible members of this placement on a turned board', () => {
  const view = board(1, .6);
  const craft = (x: number, height: number, z: number) => {
    const root = new Group();
    root.position.set(x, height, z);
    return { root, flying: true, midY: 1 };
  };
  const jet = craft(49, 6, 22), high = craft(52, 12, 21);
  const hidden = craft(31, 7, 29), behind = craft(42, 8, 28);
  hidden.root.visible = false;
  behind.root.position.lerp(view.camera.position, 1.5);
  const id = { side: 1, uid: 9 };
  view.deployed = [id, { ...id, dim: true }, { ...id, ghost: true }, id, id, id, { ...id, side: 0 }, { ...id, pending: true }];
  view.deployUsed = [jet, high, craft(33, 8, 28), hidden, behind, craft(510, 5, 25), craft(36, 7, 23), craft(38, 4, 26)];
  const a = new Vector3(49, 7, 22).project(view.camera);
  const b = new Vector3(52, 13, 21).project(view.camera);
  const expected = { x: 576 * (1 + (a.x + b.x) / 2), y: 324 * (1 - (a.y + b.y) / 2) };
  const center = view.boardCenter(1, 9, false);
  assert.ok(Math.hypot(center.x - expected.x, center.y - expected.y) < 1e-5);
  const box = around(expected), rect = { col: 48, row: 20, w: 5, h: 4 };
  assert.ok(blockInBox(view, box, 1, 9, rect));
  assert.ok(!blockInBox(view, box, 0, 9, rect));
  assert.ok(!blockInBox(view, box, 1, 9, rect, true));
  jet.root.visible = high.root.visible = false;
  assert.equal(view.boardCenter(1, 9, false), null);
});

test('preserve footprint selection on the ground and before rendering, but never select a ghost', () => {
  const view = board(), rect = { col: 43, row: 80, w: 10, h: 9 };
  const box = around(view.worldToScreen(48, 84.5));
  assert.ok(blockInBox(view, box, 0, 5, rect));
  view.deployed = [{ side: 0, uid: 5 }];
  view.deployUsed = [{ root: new Group(), flying: false }];
  assert.ok(blockInBox(view, box, 0, 5, rect));
  view.deployed[0].ghost = true;
  assert.ok(!blockInBox(view, box, 0, 5, rect));
});

test('range contours stay at their real weapon distance on turned and sloped ground', () => {
  for (const yaw of [0, Math.PI / 4, Math.PI / 2]) {
    const view = board(0, yaw);
    view.surface = new FieldSurface('plains', STANDARD_FIELD);
    view.cam.cy = 48;
    for (const [w, h, range] of [[0, 0, 16], [14, 2, 8], [14, 2, 3]]) {
      const points = rangeOutline(view, 48 - w/2, 48 - h/2, 48 + w/2, 48 + h/2, range, true);
      for (const [i, a] of points.entries()) {
        const b = points[(i + 1) % points.length];
        // Both vertices and the canvas chords between them should agree
        // with a ground pick, including the flat flanks of a squad.
        for (const f of [0, .5]) {
          const p = view.screenToWorld(a.x + f*(b.x-a.x), a.y + f*(b.y-a.y));
          const dx = Math.max(0, Math.abs(p.x - 48) - w/2);
          const dy = Math.max(0, Math.abs(p.y - 48) - h/2);
          assert.ok(Math.abs(Math.hypot(dx, dy) - range) < (f ? .07 : .001));
        }
      }
    }
    view.surface.texture.dispose();
  }
});

test('a long-range ring passing behind the camera never wraps back across the board', () => {
  const view = board();
  view.cam.k = 100;
  const points = rangeOutline(view, 48, 69, 48, 69, 28, true);
  const rear = points[points.length / 4];
  assert.ok(rear.y > view.cssH);
  assert.ok(points.every(p => Number.isFinite(p.x + p.y)));
});
