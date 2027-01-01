// The simulator runs on a level grid. These shallow grades exist in the
// view only. Use a single triangulated survey for the mesh, tyre contact,
// picking and ground effects. A cell is five metres.
import { DataTexture, FloatType, RedFormat, Vector2, Vector3 } from 'three';
import type { Biome } from '../proto3d/landmarks.ts';
import type { FieldSize } from '../../shared/grid.ts';

const smooth = (x: number) => x <= 0 ? 0 : x >= 1 ? 1 : x*x*(3-2*x);
const ridge = (across: number, run: number) => Math.exp(-across*across-run*run);

// The two approaches have the same grade after a half turn. This also
// lets both players share the terrain, which is rotated for the viewer.
function landform(biome: Biome, x: number, z: number, width: number, run: number) {
  if (biome === 'bastion') return 0;
  const lateral = Math.min(1, width / 42);
  const edge = smooth((width - Math.abs(x) - 2) / 14) * smooth((run - Math.abs(z) - 2) / 17);
  const shoulder = (side: number) => {
    const a = side*x, b = side*z;
    switch (biome) {
      case 'plains':
        // A pair of turf shoulders with a winding, lower crossing.
        return .92 * ridge((a-21*lateral+.45*b+1.8*Math.sin(b*.22))/10, (b-2)/21)
             + .29 * ridge((b-7-.19*a)/8, (a+4)/15);
      case 'basin':
        // Broad alluvial fans under the quarry faces. A shallow wash
        // drains across their toes toward the low middle of the map.
        return .87 * ridge((a-29*lateral-.38*b)/12,(b+1)/16)
             + .54 * ridge((b-4+.5*a)/8,(a-10*lateral)/15);
      case 'steppe':
        // Wind-blown snow in long oblique banks.
        return .78 * ridge((a-25*lateral+.92*b)/13,(b+3)/18)
             + .53 * ridge((a-6*lateral+.77*b)/9,(b-4)/13);
    }
  };
  return edge * (.06 + shoulder(1) + shoulder(-1)) * Math.min(.82, .017*width);
}

export class FieldSurface {
  readonly texture: DataTexture;
  readonly width: number;
  readonly length: number;
  readonly apron: number;
  readonly summit: number;
  private readonly samples: Float32Array;

  constructor(biome: Biome, { w, h, deploy }: Readonly<FieldSize>) {
    this.width = w;
    this.length = h;
    this.apron = deploy;
    const data = this.samples = new Float32Array((w+1)*(h+1));
    for (let z=deploy+1; z<h-deploy; z++) for (let x=1; x<w; x++) {
      data[z*(w+1)+x] = landform(biome, x-w/2, z-h/2, w/2, h/2-deploy);
    }
    // Compact the crests over a vehicle length so two neighbouring wheel
    // stations never see an abrupt change of grade. Keep both aprons fixed.
    const scratch = new Float32Array(data.length);
    for (const step of [1,w+1]) {
      const src = step === 1 ? data : scratch;
      const dst = step === 1 ? scratch : data;
      for (let z=deploy+1; z<h-deploy; z++) for (let x=1; x<w; x++) {
        const i = z*(w+1)+x;
        let sum = src[i];
        const at = step === 1 ? x : z, end = step === 1 ? w : h;
        for (let j=1; j<=4; j++) {
          if (at>j) sum += src[i-step*j];
          if (at+j<end) sum += src[i+step*j];
        }
        dst[i] = sum / 9;
      }
    }
    this.summit = data.reduce((a,b)=>Math.max(a,b),0);
    this.texture = new DataTexture(data, w+1, h+1, RedFormat, FloatType);
    this.texture.needsUpdate = true;
  }

  /** After the quarter-turn into world space the shared edge runs from
   * (0,0) to (1,1). Bilinear filtering here would float chips and tracks. */
  height(x: number, z: number): number {
    if (z<=this.apron || z>=this.length-this.apron || x<=0 || x>=this.width) return 0;
    const i = x|0, j = z|0, stride = this.width+1, k = j*stride+i;
    const s = this.samples, u = x-i, v = z-j;
    return (1-Math.max(u,v))*s[k] + Math.min(u,v)*s[k+stride+1]
      + (u>v ? (u-v)*s[k+1] : (v-u)*s[k+stride]);
  }

  /** Exposed crests are scoured down to the bed. Powder, soft loam
   * and fine sediment collect in the sheltered crossings below. */
  loose(x: number, z: number) {
    return 1 - smooth(this.height(x,z) / .67);
  }

  /** Lowest visible point on a vertical line through the far plate.
   * A sight line and every ground triangle are linear, so it is enough
   * to check the three families of edges, including cell diagonals.
   * Skip the walk if both ends clear the highest point on the map. */
  sightFloor(from: Vector3, to: Vector3, margin = .018) {
    if (Math.min(from.y,to.y)>=this.summit+margin) return -Infinity;
    const dx=to.x-from.x, dz=to.z-from.z;
    let floor=this.height(to.x,to.z)+margin;
    for (let i=0;i<3;i++) {
      const start=i===0 ? from.x : i===1 ? from.z : from.x-from.z;
      const delta=i===0 ? dx : i===1 ? dz : dx-dz;
      if (Math.abs(delta)<1e-8) continue;
      const step=delta>0 ? 1 : -1;
      const end=start+delta;
      for (let j=step>0?Math.floor(start)+1:Math.ceil(start)-1; (end-j)*step>0; j+=step) {
        const t=(j-start)/delta;
        const crest=this.height(from.x+dx*t,from.z+dz*t)+margin;
        floor=Math.max(floor,from.y+(crest-from.y)/t);
      }
    }
    return floor;
  }

  /** Smooth the visual up axis over the support span to avoid hopping
   * the suspension or flicking the muzzle across triangle boundaries. */
  normal(x: number, z: number, span: number, out: Vector3) {
    return out.set(this.height(x-span,z)-this.height(x+span,z), 2*span,
      this.height(x,z-span)-this.height(x,z+span)).normalize();
  }

  /** First visible contact on a ground ray. Each metre of horizontal
   * travel can close the gap by at most eight centimetres, even at a
   * triangle edge. Start above the tallest rise and step by that bound
   * so a low-angle pick cannot jump over the near lip into the valley. */
  pick(o: Vector3, d: Vector3, far: number) {
    const approach = .08 * Math.hypot(d.x,d.z) - d.y;
    if (approach <= 0 || (o.y > 1 && d.y >= 0)) return far;
    let t = o.y <= 1 ? 0 : (1-o.y)/d.y;
    for (let i=0; i<96 && t<far; i++) {
      const gap = o.y + d.y*t - this.height(o.x+d.x*t,o.z+d.z*t);
      if (gap < .00001) return t;
      t += gap/approach;
    }
    return far;
  }
}

// Per-view bindings. A flat flight deck needs no elevation texture.
export class HeightBinding {
  readonly uniforms = {
    fieldExtent: { value: new Vector2() },
    fieldHeights: { value: null as DataTexture | null },
  };
  setSurface(surface: FieldSurface | null) {
    this.uniforms.fieldExtent.value.set(surface?.width ?? 0, surface?.length ?? 0);
    this.uniforms.fieldHeights.value = surface?.texture ?? null;
  }
}

export const surfaceGLSL = /* glsl */ `
  uniform vec2 fieldExtent;
  uniform highp sampler2D fieldHeights;
  float groundHeight(vec2 p) {
    if (any(lessThanEqual(p,vec2(0.))) || any(greaterThanEqual(p,fieldExtent))) return 0.;
    ivec2 i = ivec2(p);
    vec2 f = fract(p);
    ivec2 side = f.x>f.y ? ivec2(1,0) : ivec2(0,1);
    return (1.-max(f.x,f.y))*texelFetch(fieldHeights,i,0).r
         + min(f.x,f.y)*texelFetch(fieldHeights,i+ivec2(1),0).r
         + abs(f.x-f.y)*texelFetch(fieldHeights,i+side,0).r;
  }
`;
