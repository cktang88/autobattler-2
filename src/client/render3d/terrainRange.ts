// A close camera sits inside the bounds of almost every baked island
// mesh, including the sea locks behind it. The original triangle stream
// groups each crater rim and pier together. Trim invisible blocks off
// both ends without splitting batches or uploading new indices.
import { Box3, Frustum, Matrix4, Mesh, Vector3, type BufferGeometry } from 'three';

const BLOCK = 256 * 3;
const records = new WeakMap<BufferGeometry, Box3[]>();
const pv = new Matrix4(), view = new Frustum(), vertex = new Vector3();

export function clipTerrain(mesh: Mesh): void {
  const g = mesh.geometry, position = g.getAttribute('position'), index = g.index;
  if (!position || mesh.onBeforeRender !== Mesh.prototype.onBeforeRender || mesh.onAfterRender !== Mesh.prototype.onAfterRender) return;
  const n = index?.count ?? position.count;
  if (Array.isArray(mesh.material) || n <= 4 * BLOCK || g.drawRange.start || g.drawRange.count !== Infinity) return;
  const boxes = records.get(g) ?? new Array<Box3>(Math.ceil(n / BLOCK));
  records.set(g, boxes);
  let budget = 0;
  function visible(i: number): boolean {
    let box = boxes[i];
    if (!box) {
      // Bound first-use work even on a cut to a completely different
      // shore. Unexamined blocks stay in the draw.
      if (budget === 0) return true;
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
    budget = 6;
    let first = 0, end = boxes.length;
    while (first < end && !visible(first)) first++;
    while (first < end && !visible(end - 1)) end--;
    g.setDrawRange(first * BLOCK, (end - first) * BLOCK);
  };
  // The geometry is shared by other views. Keep the full stream between
  // draws for shadow passes, other cameras and ray casting.
  mesh.onAfterRender = () => g.setDrawRange(0, Infinity);
}
