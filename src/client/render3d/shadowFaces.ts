import { BackSide, BufferAttribute, DoubleSide, FrontSide, Matrix4, MeshStandardMaterial, OrthographicCamera, PerspectiveCamera, Vector3,
  type Camera, type InstancedMesh, type Side, type BufferGeometry, type Material } from 'three';
import { fieldAlloy } from './fieldAlloy.ts';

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

function compact(source: BufferAttribute, positions: Float32Array, axis: Vector3, cutoff = .38, motion?: BufferGeometry) {
  const machine = motion?.attributes.machine;
  const src = source.array, out = src.slice();
  let n = 0;
  for (let i = 0; i < src.length; i += 3) {
    const a = 3*src[i], b = 3*src[i+1], c = 3*src[i+2];
    const ux = positions[b]-positions[a], uy = positions[b+1]-positions[a+1], uz = positions[b+2]-positions[a+2];
    const vx = positions[c]-positions[a], vy = positions[c+1]-positions[a+1], vz = positions[c+2]-positions[a+2];
    const nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
    const d = axis.x*nx + axis.y*ny + axis.z*nz;
    // d / |n| must exceed the sine of the viewing cone plus a safety
    // margin. Codes 0–2 only tint the surface. Keep any moving vertex.
    if (d > 1e-6 && d*d > cutoff*cutoff*(nx*nx + ny*ny + nz*nz)
        && (!machine || (machine.getX(src[i]) < 3 && machine.getX(src[i+1]) < 3 && machine.getX(src[i+2]) < 3))) continue;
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

// A perspective camera sees a different ray at every point of the hull.
// Transform its eye into the part's coordinate system. This also handles
// shear and nonuniform scale without a world-space radius approximation.
const views = new WeakMap<BufferAttribute, { axis: Vector3; sine: number; index: BufferAttribute } | null>();
const eye = new Vector3(), z = new Vector3(), delta = new Vector3();
function cameraRay(im: InstancedMesh, i: number) {
  // Solve A v = t - eye with the three cofactors of the affine instance
  // basis to avoid a new matrix inverse for every instance.
  const m = im.instanceMatrix.array, k = i * 16;
  x.fromArray(m, k);
  y.fromArray(m, k + 4);
  z.fromArray(m, k + 8);
  delta.fromArray(m, k + 12).sub(eye);
  const det = direction.crossVectors(y, z).dot(x);
  if (!(det > 0)) return false;
  const a = direction.dot(delta);
  const b = direction.crossVectors(z, x).dot(delta);
  const c = direction.crossVectors(x, y).dot(delta);
  direction.set(a, b, c).multiplyScalar(1 / det).add(im.geometry.boundingSphere!.center);
  return true;
}

export function cameraFaces(im: InstancedMesh, camera: Camera, material: Material) {
  const g = im.geometry, source = g.index;
  if (!(camera instanceof PerspectiveCamera) || !source || im.count * source.count < 420 ||
      g.attributes.drive || g.groups.length || g.drawRange.start || g.drawRange.count !== Infinity ||
      material.side !== FrontSide || material.transparent) return;
  if (material instanceof MeshStandardMaterial) {
    if (material.displacementMap || material.wireframe) return;
  } else if (material !== fieldAlloy || fieldAlloy.wireframe) return;
  // The normal perspective projection and object mirroring are handled
  // by Three. A camera reflection would reverse the winding a second time.
  const projection = camera.projectionMatrix.elements;
  if (!(projection[0]*projection[5] > 0 && camera.matrixWorldInverse.determinantAffine() > 0)) return;
  let faces = views.get(source);
  if (faces === null) return;
  if (!g.boundingSphere) g.computeBoundingSphere();
  eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(matrix.copy(im.matrixWorld).invert());
  // One fixed cone per immutable paint stream. Allow wider formations
  // more room to turn. A camera cut never allocates another index.
  const sine = faces?.sine ?? (im.count > 1 ? .61 : .38);
  const axis = faces?.axis ?? center.set(0, 0, 0);
  if (!faces) {
    for (let i = 0; i < im.count; ++i) {
      if (!cameraRay(im, i)) return;
      axis.add(direction.normalize());
    }
    axis.normalize();
  }
  for (let i = 0; i < im.count; ++i) {
    if (!cameraRay(im, i)) return;
    // Distance to the side of the cone is along*sin - lateral*cos.
    // Fall back if a single bounding sphere touches the outside.
    const along = axis.dot(direction);
    const spare = along * sine - g.boundingSphere!.radius;
    if (!(spare > 0 && spare * spare >= (1 - sine * sine) * (direction.lengthSq() - along * along))) return;
  }
  if (!faces) {
    const index = compact(source, g.attributes.position.array as Float32Array, axis, sine + .04, g);
    if (index.count > source.count * .90) { views.set(source, null); return; }
    faces = { axis: axis.clone(), sine, index };
    views.set(source, faces);
  }
  g.index = faces.index;
}
