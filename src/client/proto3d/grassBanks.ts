import * as T from 'three';
import { haulRoad } from './haulRoad.ts';
import { rng } from './materials.ts';

export const GRASS_BANKS_NAME='Plains grass banks';

// A single field plan feeds both the distant stain on the pasture and the
// silhouettes seen from a tank. Dimensions are local five-metre cells.
interface Crown { x:number; z:number; angle:number; width:number; height:number; dry:number }

function meadow(w:number,h:number,seed:number) {
  const r=rng(seed+523);
  const crowns:Crown[]=[];
  const east=(z:number)=>haulRoad(z,h,w,true,'plains');
  const north=(x:number)=>haulRoad(x,w,h,false,'plains');
  const clear=(axis:number,p:number,road:(a:number)=>number,margin:number)=>
    Math.abs(p-road(axis)) > margin*Math.hypot(1,road(axis+.5)-road(axis-.5));
  function colony(cx:number,cz:number,angle:number,length:number,spread:number,count:number) {
    const dx=Math.cos(angle), dz=Math.sin(angle), dry=r(), bend=(r()-.5)*spread*3;
    for (let i=0;i<count;i++) {
      // A meandering spine with several dense knots and a few outliers.
      const t=(i%4-1.5)*.48+(r()+r()-1)*.34;
      const along=t*length, across=spread*(r()+r()-1)+bend*t*t;
      const x=cx+dx*along-dz*across, z=cz+dz*along+dx*across;
      const d=Math.max(Math.abs(x)-w/2,Math.abs(z)-h/2);
      const margin=2.72+3.6*T.MathUtils.smoothstep(d,-7,0);
      if (!clear(z,x,east,margin) || !clear(x,z,north,margin)) continue;
      // Grazed and flattened inside the driving area. Taller straw and
      // seed heads survive in the shelter of the banks above the cut.
      const bank=T.MathUtils.smoothstep(d,-1,3.5);
      const size=(.53+.59*r())*(1-.24*Math.abs(t));
      const height=(.087+.21*bank)*size;
      crowns.push({x,z,angle:angle+(r()-.5)*1.7,width:height*(2.2+r()*1.4)+.11,
        height,dry:.78*dry+.22*r()});
    }
  }
  for (const lateral of [true,false]) {
    const length=lateral?h:w, breadth=lateral?w:h;
    for (const side of [-1,1]) {
      for (let t=-length/2;t<length/2;t+=4+r()*8) {
        const p=side*(breadth/2-2+r()*10);
        colony(lateral?p:t,lateral?t:p,(lateral?Math.PI/2:0)+r()-.5,1.6+r()*4,.72+r()*.83,32);
      }
      for(let t=-length/2+5;t<length/2-4;t+=6+r()*10) {
        const road=lateral?east:north;
        const slope=road(t+.5)-road(t-.5);
        const p=road(t)+side*Math.hypot(1,slope)*(3.4+r()*1.9);
        colony(lateral?p:t,lateral?t:p,lateral?Math.atan2(1,slope):Math.atan(slope),1.2+r()*3,.65,16);
      }
    }
  }
  return crowns;
}

export function paintGrassBanks(ctx:CanvasRenderingContext2D,w:number,h:number,pad:number,ppc:number,seed:number) {
  const root=ctx.createRadialGradient(0,0,0,0,0,1);
  root.addColorStop(0,'rgba(40,43,24,.68)');
  root.addColorStop(.43,'rgba(67,75,31,.44)');
  root.addColorStop(1,'rgba(112,111,58,0)');
  // Match the compressed texture coordinates beyond the playing area.
  const tex=(x:number,size:number)=>{
    const over=Math.max(0,Math.abs(x)-size/2);
    return ppc*(x+size/2+pad-Math.sign(x)*over*over/(pad+over));
  };
  ctx.save();
  ctx.globalCompositeOperation='source-atop'; // alpha records the packed road surface
  ctx.fillStyle=root;
  for (const c of meadow(w,h,seed)) {
    ctx.save();
    ctx.translate(tex(c.x,w),tex(c.z,h));
    ctx.rotate(c.angle);
    ctx.scale(ppc*c.width*1.7,ppc*c.width*.82);
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  ctx.restore();
}

// A cluster of bent leaves and taller flowering stems per tile. Cut them
// out in one opaque pass. The filtered mask thins the tips with distance.
function blades() {
  const canvas=document.createElement('canvas');
  canvas.width=768; canvas.height=128;
  const ctx=canvas.getContext('2d')!, r=rng(414);
  // Keep a colour in the clear texels. Black between the leaves would
  // bleed into them as soon as the lens samples a smaller mip.
  ctx.fillStyle='rgba(175,180,140,.026)';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  for (let i=0;i<4;i++) {
    ctx.save();
    ctx.translate(192*i,0);
    for(let j=0;j<8;j++) {
      const root=31+124*r(), size=.58+.42*r();
      for(let b=0;b<21;b++) {
        const oat=b===0 && r()<.56, x=root+(r()-.5)*17;
        const h=oat ? size*97 : size*(28+r()*61);
        const tip=T.MathUtils.clamp(x+(x-92)*.21+(r()-.46)*(oat?20:54),6,186);
        // A seed head needs a continuous stalk right up to the grain.
        // Tapering this to a point would detach it in the filtered mask.
        if (oat) {
          ctx.strokeStyle=ctx.fillStyle='#d4ccb3';
          ctx.lineWidth=2.45;
          ctx.beginPath();
          ctx.moveTo(x,126);
          ctx.quadraticCurveTo(x,126-.58*h,tip,126-h);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(tip,126-h,1.61,5.3,.012*(tip-x),0,2*Math.PI);
          ctx.fill();
          continue;
        }
        const width=1+r()*1.9;
        ctx.fillStyle=['#c6cbab','#eeebd4','#a2a679'][Math.floor(3*r())];
        ctx.beginPath();
        ctx.moveTo(x-width,126);
        ctx.quadraticCurveTo(x-width,126-.58*h,tip,126-h);
        ctx.quadraticCurveTo(x+width,126-.57*h,x+width,126);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

// gradedField uses a nonuniform grid past the rim. Interpolate the actual
// triangle at both ends of each grass root, including on the haul cuts.
function sampleBed(ground:T.Mesh) {
  const grid=ground.geometry as T.PlaneGeometry;
  const p=grid.attributes.position, stride=grid.parameters.widthSegments+1;
  const xs=Array.from({length:stride},(_,i)=>p.getX(i));
  const zs=Array.from({length:p.count/stride},(_,i)=>p.getZ(i*stride));
  function below(a:number[],v:number) {
    let lo=0, hi=a.length-1;
    while (lo+1<hi) {
      const k=(lo+hi)>>1;
      if (a[k]<=v) lo=k;
      else hi=k;
    }
    return lo;
  }
  return (x:number,z:number) => {
    const i=below(xs,x), j=below(zs,z);
    const s=(x-xs[i])/(xs[i+1]-xs[i]), t=(z-zs[j])/(zs[j+1]-zs[j]);
    const k=i+j*stride, a=p.getY(k+1), b=p.getY(k+stride);
    return s+t<=1 ? p.getY(k)*(1-s-t)+a*s+b*t : p.getY(k+1+stride)*(s+t-1)+a*(1-t)+b*(1-s);
  };
}

export function grassBanks(w:number,h:number,seed:number,ground:T.Mesh) {
  const bed=sampleBed(ground), r=rng(seed+721);
  const pos:number[]=[], colors:number[]=[], uv:number[]=[], index:number[]=[];
  const green=new T.Color(0x75845d), straw=new T.Color(0x99886a), tint=new T.Color();
  for (const c of meadow(w,h,seed)) {
    tint.copy(green).lerp(straw,c.dry);
    // The outer fans lean away from a common knot. Stagger their roots
    // to avoid a regular star or cross from higher camera positions.
    for (const side of [0,1,-1]) {
      const a=c.angle+side*(.71+r()*.62);
      const dx=Math.cos(a)*c.width*.39, dz=Math.sin(a)*c.width*.39;
      const cx=c.x-side*dz*.36, cz=c.z+side*dx*.36;
      const h=side===0?c.height:c.height*(.68+.31*r());
      const tile=Math.floor(4*r()), i=pos.length/3;
      const left=bed(cx-dx,cz-dz), right=bed(cx+dx,cz+dz);
      for (const t of [0,1]) {
        const light=t===0?.25:1.51;
        for (const end of [-1,1]) {
          const x=cx+end*dx, z=cz+end*dz;
          pos.push(x-t*(.23*h+side*dz*.32),(end<0?left:right)+h*(t-.075),z-t*(.33*h-side*dx*.32));
          colors.push(tint.r*light,tint.g*light,tint.b*light);
          uv.push((tile+(end<0?.02:.98))/4,t);
        }
      }
      index.push(i,i+1,i+2,i+2,i+1,i+3);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  g.computeVertexNormals();
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:blades(),alphaTest:.36,alphaToCoverage:true});
  // A fan represents many translucent leaves turned different ways.
  // Light both faces predominantly from the sky, with a little of the
  // leaf's own orientation. At steep angles let the painted roots take
  // over before the stalks collapse to a thin line across the ground.
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <alphatest_fragment>',`
        float overhead=abs(dot(viewMatrix[1].xyz,normalize(vViewPosition)));
        diffuseColor.a*=1.-.65*smoothstep(.31,.82,overhead);
        #include <alphatest_fragment>`)
      .replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal=normalize(viewMatrix[1].xyz+normal*.26);`);
  };
  const mesh=new T.Mesh(g,mat);
  mesh.name=GRASS_BANKS_NAME;
  mesh.receiveShadow=true;
  return mesh;
}
