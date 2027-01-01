// A close camera sits inside the bounds of almost every baked island
// mesh, including the sea locks behind it. The triangle stream groups
// individual crater rims and piers together. Clip them in source order
// while keeping the entire mesh in a single draw.
import { Box3, BufferAttribute, DynamicDrawUsage, Frustum, Matrix4, Mesh, Vector3, type BufferGeometry, type Sphere } from 'three';

const BLOCK = 48 * 3, PAD = 1.5;
const records = new WeakMap<BufferGeometry, ReturnType<typeof blocks>>();
const pv = new Matrix4(), view = new Frustum(), vertex = new Vector3();

function blocks(n: number, pack: boolean) {
  const boxes = new Array<Box3>(Math.ceil(n / BLOCK));
  return { n, boxes, next: 0, visible: pack ? new Uint8Array(boxes.length) : null,
    upload: { start: n, count: 0 }, previous: new Frustum(), start: 0, count: -1 };
}

// Prepare the shared baked geometry once, before its first GPU upload.
// The original index is the prefix for shadows, other views and ray casts.
// Reserve a bounded tail for disjoint visible runs, using the same GL
// buffer and disposal path. Positions and generated normals stay intact.
export function prepareTerrain(mesh: Mesh): void {
  const g = mesh.geometry, index = g.index;
  if (!index || index.count < 4096 * 3 || records.has(g) || Array.isArray(mesh.material)
      || g.drawRange.start || g.drawRange.count !== Infinity) return;
  const n = index.count, src = index.array;
  if (!(src instanceof Uint16Array || src instanceof Uint32Array)) return;
  // A 60% tail covers both the near and mid-field lenses. Keep triples aligned.
  const count = n + Math.floor(n / 3 * .6) * 3;
  const data = src instanceof Uint16Array ? new Uint16Array(count) : new Uint32Array(count);
  data.set(src);
  g.setIndex(new BufferAttribute(data, 1).setUsage(DynamicDrawUsage));
  g.setDrawRange(0, n);
  records.set(g, blocks(n, true));
}

// Bound the change of each plane's signed distance over the entire
// bounding sphere. A small shake can reuse a padded selection exactly.
function covered(previous: Frustum, sphere: Sphere): boolean {
  for (let i = 0; i < 6; i++) {
    const a = previous.planes[i], b = view.planes[i];
    const offset = b.distanceToPoint(sphere.center) - a.distanceToPoint(sphere.center);
    if (!(Math.abs(offset) + sphere.radius * a.normal.distanceTo(b.normal) <= PAD)) return false;
  }
  return true;
}

function select(r: ReturnType<typeof blocks>, index: BufferAttribute | null, first: number, end: number) {
  const { boxes, visible, n, upload } = r;
  r.start = first * BLOCK;
  r.count = Math.max(0, Math.min(n, end * BLOCK) - r.start);
  if (!index || !visible || r.next < boxes.length || first === end) return;
  let count = 0;
  for (let i = 0; i < boxes.length; i++) {
    const keep = i >= first && i < end && view.intersectsBox(boxes[i]) ? 1 : 0;
    if (visible[i] !== keep) { visible[i] = keep; upload.count = 0; }
    if (keep) count += Math.min(BLOCK, n - i * BLOCK);
  }
  // Broad overhead views or a single visible interval need no upload.
  if (count > index.count - n || r.count - count <= 1024 * 3) return;
  if (!upload.count) {
    let dst = n;
    for (let i = first; i < end;) {
      if (!visible[i]) { i++; continue; }
      const from = i * BLOCK;
      while (i < end && visible[i]) i++;
      const to = Math.min(n, i * BLOCK);
      index.array.copyWithin(dst, from, to);
      dst += to - from;
    }
    upload.count = count;
    index.clearUpdateRanges();
    index.updateRanges.push(upload);
    index.needsUpdate = true;
  }
  r.start = n;
  r.count = count;
}

export function clipTerrain(mesh: Mesh): void {
  const g = mesh.geometry, position = g.getAttribute('position'), index = g.index;
  if (!position || mesh.onBeforeRender !== Mesh.prototype.onBeforeRender || mesh.onAfterRender !== Mesh.prototype.onAfterRender) return;
  const prior = records.get(g), n = prior?.n ?? index?.count ?? position.count;
  const full = prior?.visible ? n : Infinity;
  if (Array.isArray(mesh.material) || n <= 1024 * 3 || g.drawRange.start || g.drawRange.count !== full) return;
  const record = prior ?? blocks(n, false);
  records.set(g, record);
  const { boxes, previous } = record;
  let budget = 0;
  function visible(i: number): boolean {
    let box = boxes[i];
    if (!box) {
      // Unexamined blocks stay in the draw, even on a camera cut.
      if (!budget) return true;
      budget--;
      box = boxes[i] = new Box3();
      const end = Math.min(n, (i + 1) * BLOCK);
      for (let j = i * BLOCK; j < end; j++)
        box.expandByPoint(vertex.fromBufferAttribute(position, index ? index.getX(j) : j));
      box.expandByScalar(.01);
    }
    return view.intersectsBox(box);
  }
  mesh.onBeforeRender = function(_renderer, _scene, camera) {
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    view.setFromProjectionMatrix(pv, camera.coordinateSystem, camera.reversedDepth);
    if (record.next < boxes.length || !g.boundingSphere || !covered(previous, g.boundingSphere)) {
      previous.copy(view);
      for (const plane of view.planes) plane.constant += PAD;
      // Keep the old budget of 1,536 triangles per mesh per draw. Trim
      // the ends first, then spend any spare budget on interior blocks.
      budget = 32;
      let first = 0, end = boxes.length;
      while (first < end && !visible(first)) first++;
      while (first < end && !visible(end - 1)) end--;
      while (budget && record.next < boxes.length) visible(record.next++);
      select(record, index, first, end);
    }
    g.setDrawRange(record.start, record.count);
  };
  mesh.onAfterRender = () => g.setDrawRange(0, full);
}
