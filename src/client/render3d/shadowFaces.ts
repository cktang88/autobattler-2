import { BackSide, BufferAttribute, DoubleSide, Matrix4, OrthographicCamera, Vector3,
  type Camera, type InstancedMesh, type Side } from 'three';

// A directional light projects all faces in an instance along the same
// axis. A narrow cone allows cached rejection of triangles that hardware
// would cull anyway, before fetching their vertices on the GPU.
const matrix = new Matrix4(), instance = new Matrix4(), local = new Matrix4();
const x = new Vector3(), y = new Vector3(), direction = new Vector3(), center = new Vector3();
// Only one stable cone per immutable depth index. A turn never uploads
// another index and never affects the color, clipping or contact passes.
const cache = new WeakMap<BufferAttribute, { axis: Vector3; index: BufferAttribute }>();

// The signed area on the light's image plane is the dot product of a
// triangle normal with the cross product of the first two matrix rows.
// This handles non-uniform scale, shears and mirrored instances too.
function projection(im: InstancedMesh, i: number) {
  im.getMatrixAt(i, instance);
  const e = local.multiplyMatrices(matrix, instance).elements;
  return direction.crossVectors(x.set(e[0], e[4], e[8]), y.set(e[1], e[5], e[9])).normalize();
}

function compact(source: BufferAttribute, positions: Float32Array, axis: Vector3) {
  const src = source.array, out = src.slice();
  let n = 0;
  for (let i = 0; i < src.length; i += 3) {
    const a = 3*src[i], b = 3*src[i+1], c = 3*src[i+2];
    const ux = positions[b]-positions[a], uy = positions[b+1]-positions[a+1], uz = positions[b+2]-positions[a+2];
    const vx = positions[c]-positions[a], vy = positions[c+1]-positions[a+1], vz = positions[c+2]-positions[a+2];
    const nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
    const d = axis.x*nx + axis.y*ny + axis.z*nz;
    // At cos >= .94 the sine of the maximum tilt is less than .342.
    // Leave a guard around edge-on and near-degenerate triangles.
    if (d > 1e-6 && d*d > .38*.38*(nx*nx + ny*ny + nz*nz)) continue;
    out[n++] = src[i]; out[n++] = src[i+1]; out[n++] = src[i+2];
  }
  return new BufferAttribute(out.slice(0, n), 1);
}

export function shadowFaces(im: InstancedMesh, camera: Camera, side: Side) {
  const g = im.geometry, source = g.index;
  if (!(camera instanceof OrthographicCamera) || !source || source.count < 2400 ||
      side === DoubleSide || !im.count || g.groups.length || g.drawRange.start || g.drawRange.count !== Infinity) return;
  matrix.multiplyMatrices(camera.matrixWorldInverse, im.matrixWorld).premultiply(camera.projectionMatrix);
  const sign = (side === BackSide) === (im.matrixWorld.determinant() > 0) ? 1 : -1;
  let faces = cache.get(source);
  const axis = faces?.axis ?? center.copy(projection(im, 0)).multiplyScalar(sign);
  if (!(axis.lengthSq() > .99)) return;
  // Check every matrix, including shadow-only instances outside the view.
  // A mixed or turned batch falls back to the complete depth index.
  for (let i = faces ? 0 : 1; i < im.count; i++) {
    if (!(sign * axis.dot(projection(im, i)) >= .94)) return;
  }
  if (!faces) {
    const index = compact(source, g.attributes.position.array as Float32Array, axis);
    faces = {axis: axis.clone(), index};
    cache.set(source, faces);
  }
  g.index = faces.index;
}
