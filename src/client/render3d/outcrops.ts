import * as T from 'three';
import { outcropAlong } from '../proto3d/landmarks.ts';

type Land = 'basin' | 'steppe' | 'plains';

// The ground is a quarter-turned PlaneGeometry. Its nonuniform grid extends
// over the berm, well beyond the heights used to drive a vehicle. Use the
// same diagonal as the rendered triangles, including on the far slope.
function groundSampler(ground: T.Mesh) {
  ground.updateWorldMatrix(true, false);
  const inv = ground.matrixWorld.clone().invert(), point = new T.Vector3();
  const { attributes: { position: p }, parameters } = ground.geometry as T.PlaneGeometry;
  const stride = parameters.widthSegments + 1;
  const xs = Array.from({ length: stride }, (_, i) => p.getX(i));
  const zs = Array.from({ length: parameters.heightSegments + 1 }, (_, i) => p.getZ(stride*i));
  function cell(a: number[], v: number) {
    let lo = 0, hi = a.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (a[m] <= v) lo = m; else hi = m;
    }
    return lo;
  }
  return (x: number, z: number) => {
    const q = point.set(x, 0, z).applyMatrix4(inv);
    const i = cell(xs, q.x), j = cell(zs, q.z), k = j*stride + i;
    const u = (q.x-xs[i]) / (xs[i+1]-xs[i]), v = (q.z-zs[j]) / (zs[j+1]-zs[j]);
    return u+v <= 1 ? (1-u-v)*p.getY(k) + u*p.getY(k+1) + v*p.getY(k+stride) :
      (u+v-1)*p.getY(k+stride+1) + (1-u)*p.getY(k+stride) + (1-v)*p.getY(k+1);
  };
}

// A long shear, a broken crest and a glacial shoulder. The four numbers at
// each station describe distance along strike, centre, half-width and relief.
type Station = [number, number, number, number];
const spines: Station[][] = [
  [[-1,0,.09,0],[-.88,-.12,.47,.33],[-.46,-.11,.67,.73],[-.25,-.12,.56,.81],
   [.04,.07,.81,.94],[.33,.1,.92,1],[.54,.02,.84,.93],[.81,.18,.58,.78],[1,.16,.29,0]],
  [[-1,.13,.11,0],[-.91,-.04,.51,.78],[-.6,.03,.81,1],[-.37,.05,.76,.86],
   [-.26,.2,.59,.58],[-.08,.14,.81,.73],[.21,.04,.88,.89],[.52,-.07,.64,.71],
   [.81,-.21,.41,.22],[1,-.18,.15,0]],
  [[-1,.07,.18,0],[-.78,.02,.72,.4],[-.42,-.03,.84,.7],[-.16,.03,.96,.92],
   [.15,.16,.78,.98],[.51,.09,.72,.92],[.71,.07,.62,.88],[.85,.02,.52,.59],[1,-.11,.21,0]],
];
const splinter: Station[] = [[-1,0,.09,0],[-.65,0,.61,.92],[.2,.05,.91,1],[.73,.03,.63,.53],[1,.1,.14,0]];
// Across the bedding, steep broken face toward the field, shallow dip on
// the reverse slope. Dark undercuts separate the harder ledges.
type Rib = [across: number, lift: number, exposure: number];
const scarp: Rib[] = [
  [-1,0,.23],[-.83,.25,.62],[-.71,.31,.53],[-.68,.35,.92],[-.59,.59,.74],
  [-.51,.62,.53],[-.53,.69,.85],[-.43,.86,.96],[-.36,.93,1.08],[-.08,1,1.06],
  [.18,.97,.97],[.52,.74,.88],[.79,.34,.67],[1,0,.3],
];
const slab: Rib[] = [[-1,0,.27],[-.73,.32,.59],[-.59,.71,.83],[-.31,1,1.08],[.39,.88,.96],[.85,.42,.69],[1,0,.27]];
const chip: Rib[] = [[-1,0,.32],[-.42,1,.9],[.54,.78,1.02],[1,0,.32]];

/** One static, indexed batch. Share each formation's dip, stain and
 * fracture direction, then let detached blocks run down into two fans. */
export function outcrops(id: Land, seed: number, w: number, h: number, ground: T.Mesh) {
  const at = groundSampler(ground), positions:number[]=[], colors:number[]=[], indices:number[]=[];
  const bed = new T.Color({steppe:0x525c6b, basin:0x835f47, plains:0x544f46}[id]);
  const deposit = new T.Color({steppe:0x9ca9b5, basin:0xc09468, plains:0x847d5b}[id]);
  const pigment = new T.Color();
  const random = () => ((seed = (Math.imul(1664525,seed) + 1013904223) >>> 0) / 4294967296);
  const tiers = id === 'steppe' ? 2 : id === 'basin' ? 0 : 1;
  for (const lateral of [false,true]) for (const side of [-1,1]) {
    const span = lateral ? h : w, sites = Math.round(span/19);
    for (let site=0; site<sites; site++) {
      const radius = 1.36 + random()*1.59, d = 6.6 + .46*radius + random()*7.5;
      const along = outcropAlong(span, lateral, side, radius, (site+.16+.68*random())/sites);
      const axis = (lateral ? -side*Math.PI/2 : side<0 ? Math.PI : 0) + (random()-.5)*1.14;
      const x = lateral ? (side<0 ? -d : w+d) : along;
      const z = lateral ? along : (side<0 ? -d : h+d);
      const ca=Math.cos(axis), sa=Math.sin(axis), tone=.77+.37*random();
      const shear=.11+random()*.26, type = (site+tiers+(side<0?1:0))%3;

      function ledge(u:number,v:number,run:number,depth:number,rise:number,skew:number,
                     path:Station[], profile:Rib[]) {
        const X=x+radius*(ca*u-sa*v), Z=z+radius*(sa*u+ca*v);
        const co=Math.cos(axis+skew), si=Math.sin(axis+skew);
        const a=run*radius, b=depth*radius, length=Math.hypot(a,b*1.2);
        const setback = Math.max(-X,X-w,-Z,Z-h) - length;
        // Stay inside outcropAlong's reserved shoulder, outside the first
        // camera rail. No partial stones at the edge of the road cut.
        if (setback<4.5 || Math.hypot(X-x,Z-z)+length>2.89*radius) return;
        const grade=at(X,Z), limit=setback<11.1?3.54:5.05;
        const height=Math.min(rise*radius, limit-grade);
        if (height<.025) return;
        const first=positions.length/3, count=profile.length;
        const rock=tone*(.8+.35*random()), coat=random()*.38+.42;
        const reverse = random()<.5;
        for (let i=0; i<path.length; i++) {
          const [s,offset,width,top]=path[reverse?path.length-1-i:i];
          const t=reverse?-s:s, lip=offset+shear*t;
          const crest=grade+height*top*(.85+.15*random());
          for (let j=0; j<count; j++) {
            const [across,lift,light]=profile[j];
            const r=a*(t + .034*(random()-.5)), q=b*(lip+width*across+.07*(random()-.5));
            const px=X+co*r-si*q, pz=Z+si*r+co*q;
            // Allow the buried perimeter to span small gullies between
            // the samples. Long ledges can straddle a whole terrain cell.
            const base=at(px,pz), bottom=base-.036-.14*height;
            const f=top ? lift*(.95+.05*random()) : 0;
            const y=f ? bottom + (crest-bottom)*f : bottom-(profile===chip?.025:.08);
            positions.push(px,y,pz);
            // Snow packs on the sheltered slope. Wind leaves the steep face
            // and the low spall mostly bare, with a darker soil contact.
            const lee=T.MathUtils.smoothstep(across,-.55,.45);
            const cover=id==='steppe' ? (.2+.8*lee)*coat*(profile===chip?.52:1) : coat*.44;
            const exposure=light*rock*(.53+.47*T.MathUtils.smoothstep(y-base,0,.27*height));
            pigment.copy(bed).lerp(deposit,cover*f*(.56+.44*random())).multiplyScalar(exposure);
            colors.push(pigment.r,pigment.g,pigment.b);
            if (i && j) {
              const k=first+(i-1)*count+j-1;
              indices.push(k,k+1,k+count, k+1,k+count+1,k+count);
            }
          }
        }
      }

      // Split the beds along strike. A low skate, a pair of upright fins
      // and a broader hummock leave different gaps when seen from above.
      const backbone = spines[type], split=spines[(type+1)%3];
      const lift = (id==='plains'?.53:.65)*(.74+.42*random());
      ledge(0,0, type===0?1.61:1.21,type===1?.49:.82,lift,0,backbone,scarp);
      if (type===0) ledge(-.52,-.54,.87,.43,.24,-.13,split,slab);
      if (type===1) ledge(.52,.66,.87,.42,lift*.86,.13,split,scarp);
      if (type===2) ledge(-1.02,.03,.83,.57,lift*.61,-.29,split,slab);
      ledge(.83,-.61,.69,.42,.25,-.21,split,slab);
      for (const hand of [-1,1]) {
        const fan=.4+random()*.5;
        for(let j=0;j<17;j++) {
          const spill=random()**1.7, drift=(random()-.5)*(.51+spill);
          const scale=(.049+.21*random()**3)*(1-.49*spill);
          ledge(hand*(fan+spill+drift),-.74-.7*spill+drift,scale,scale*(.37+.39*random()),
            scale*(.36+.47*random()),(random()-.5)*1.95,splinter,chip);
        }
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
