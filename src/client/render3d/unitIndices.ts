import { BufferAttribute, Matrix4, MeshDepthMaterial, type BufferGeometry, type InstancedMesh } from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import { cameraFaces, shadowFaces } from './shadowFaces.ts';

interface Streams {
  paint: BufferAttribute;
  depth: BufferAttribute;
}
// Each immutable index is shared by all looks and their mechanism wrappers.
// Per-instance motion and tint streams do not affect vertex identity.
const cache = new WeakMap<BufferAttribute, Streams | null>();

function identical(attributes: BufferAttribute[], i: number, j: number) {
  for (const {array, itemSize} of attributes) {
    const a = i * itemSize, b = j * itemSize;
    for (let k = 0; k < itemSize; k++) if (array[a+k] !== array[b+k]) return false;
  }
  return true;
}

// Hard edges duplicate positions. The plain depth pass can reuse a position
// outright. The color pass must preserve even tiny differences in normals,
// coatings, bevels, stamps, and moving parts. Never reorder or drop faces.
function reindex(g: BufferGeometry, source: BufferAttribute): Streams | null {
  const pos = g.attributes.position;
  if (!MeshoptSimplifier.supported || !g.attributes.alloy || source.count < 96 ||
      g.attributes.skinIndex || Object.keys(g.morphAttributes).length || pos.itemSize !== 3 ||
      !(pos.array instanceof Float32Array)) return null;
  const attributes: BufferAttribute[] = [];
  for (const a of Object.values(g.attributes)) {
    if (!(a instanceof BufferAttribute)) return null;
    if (a !== pos && !('isInstancedBufferAttribute' in a)) attributes.push(a);
  }
  const points = MeshoptSimplifier.generatePositionRemap(pos.array, 3);
  // Link the few distinct surface finishes at each point.
  const next = new Uint32Array(points.length);
  const paint = points.slice();
  for (let i = 0; i < points.length; i++) {
    let j = points[i];
    if (j === i) continue;
    while (!identical(attributes, i, j)) {
      if (!next[j]) { next[j] = i; j = i; break; }
      j = next[j];
    }
    paint[i] = j;
  }
  const src = source.array, color = src.slice(), depth = src.slice();
  for (let i = 0; i < src.length; i++) {
    color[i] = paint[src[i]];
    depth[i] = points[src[i]];
  }
  return { paint: new BufferAttribute(color, 1), depth: new BufferAttribute(depth, 1) };
}

// The depth pass needs the silhouette, including shadow-only casters
// outside the view. Limit reduction error to two thirds of one texel
// on the largest instance. Cache three precision bands per depth stream.
const instance = new Matrix4();
const casters = new WeakMap<BufferAttribute, Map<number, BufferAttribute>>();
function casterIndex(im: InstancedMesh, depth: BufferAttribute, texel: number) {
  const g = im.geometry;
  if (!im.count || depth.count < 540 || g.groups.length || g.drawRange.start || g.drawRange.count !== Infinity)
    return depth;
  if (!g.boundingBox) g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  let scale = 0;
  for (let i = 0; i < im.count; i++) {
    im.getMatrixAt(i, instance);
    scale = Math.max(scale, instance.getMaxScaleOnAxis());
  }
  const extent = Math.max(max.x-min.x, max.y-min.y, max.z-min.z);
  const pixels = extent * scale * im.matrixWorld.getMaxScaleOnAxis() / texel;
  const precision = pixels <= 40 ? .016 : pixels <= 110 ? .006 : pixels <= 330 ? .002 : 0;
  if (!precision) return depth;
  let variants = casters.get(depth);
  if (!variants) casters.set(depth, variants = new Map());
  const cached = variants.get(precision);
  if (cached) return cached;
  const [index] = MeshoptSimplifier.simplify(
    Uint32Array.from(depth.array), g.attributes.position.array as Float32Array, 3,
    3 * Math.max(28, Math.floor(depth.count / 12)), precision, ['Permissive', 'Prune'],
  );
  const result = !index.length || index.length > depth.count * .88 ? depth :
    new BufferAttribute(depth.array instanceof Uint16Array ? new Uint16Array(index) : index, 1);
  variants.set(precision, result);
  return result;
}

// Switch only during a draw. The template index must stay intact for the
// next simplification step, barrel clearance tests and changes of zoom.
export function indexBatch(im: InstancedMesh, beginShadow: () => void, endShadow: () => void) {
  let source: BufferAttribute | null;
  const before = (pass: keyof Streams) => {
    const g = im.geometry;
    source = g.index;
    if (!source) return;
    let streams = cache.get(source);
    if (streams === undefined) {
      streams = reindex(g, source);
      cache.set(source, streams);
    }
    if (streams) g.index = streams[pass];
  };
  const after = () => { im.geometry.index = source; };
  im.onBeforeRender = (_renderer, _scene, camera, _geometry, material) => {
    before('paint');
    if (im.geometry.index !== source) cameraFaces(im, camera, material);
  };
  im.onAfterRender = after;
  im.onBeforeShadow = (_renderer, _scene, _camera, lightCamera, _geometry, depth) => {
    beginShadow();
    if (!im.customDepthMaterial && depth instanceof MeshDepthMaterial && !depth.alphaTest &&
        !depth.alphaHash && !depth.displacementMap && !depth.alphaMap && !depth.map) {
      before('depth');
      if (im.geometry.index !== source && !depth.wireframe) {
        const texel = lightCamera?.userData?.casterTexel;
        if (texel > 0) im.geometry.index = casterIndex(im, im.geometry.index!, texel);
        shadowFaces(im, lightCamera, depth.side);
      }
    } else source = im.geometry.index;
  };
  im.onAfterShadow = () => { after(); endShadow(); };
}
