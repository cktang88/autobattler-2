import * as T from 'three';
import { impacts } from '../proto3d/impacts.ts';
import type { Biome } from '../proto3d/landmarks.ts';
import { uploadPrefix } from './upload.ts';
import type { FieldSurface } from './fieldSurface.ts';

const TILE = 4, CAP = 1100, GRASS_CAP = 144;
// Dimensions are in five-metre cells. Neighbouring fragments are from
// the same break, so share a material and a loose direction of travel.
const strata = {
  bastion: { colors: [0x55585a,0x73716d,0x383e42], height: .38, width: .65, roughness: .83 },
  plains:  { colors: [0x5e5142,0x68604e,0x41392a], height: .61, width: .76, roughness: .96 },
  basin:   { colors: [0x916a4a,0x6b4633,0xa47855], height: .47, width: .66, roughness: .91 },
  steppe:  { colors: [0x899aa5,0xb1bcc2,0x455059], height: .55, width: .5, roughness: .39 },
};

interface Chip {
  x:number; y:number; z:number; radius:number; width:number; height:number;
  cos:number; sin:number; color:T.Color; grass:boolean;
  along?:number; across:number; rise:number;
}

function tile(biome:Biome, tx:number, tz:number, width:number, height:number, flip:boolean, surface:FieldSurface | null) {
  const chips:Chip[] = [];
  const style = strata[biome];
  let state = Math.imul(tx+1, 73856093) ^ Math.imul(tz+1, 19349663) ^ style.colors[0];
  const rand = () => (state = (Math.imul(state,1664525)+1013904223)>>>0) / 4294967296;
  for (let i=0; i<16; i++) {
    let x=(tx+rand())*TILE, z=(tz+rand())*TILE;
    let direction=rand()*2*Math.PI;
    if (biome==='bastion' && rand()<.73) {
      // Broken aggregate collects in the deck joints, especially at
      // chipped corners. Use the same local axes as the field shader.
      const cross=rand()<.5;
      if(cross) x=width*.5+.26+1.35*Math.round((x-width*.5-.26)/1.35);
      else z=height*.5-.41-1.8*Math.round((height*.5-z-.41)/1.8);
      direction=(cross?Math.PI*.5:0)+(rand()<.5?Math.PI:0)+(rand()-.5)*.18;
    }
    // Impact coordinates are on the unrotated terrain. Prefer clusters
    // along and just beyond the fractured lips of the baked craters.
    const u=height*.5-z, v=x-width*.5;
    const rim=impacts[biome].some(([cx,cz,r])=>{
      const d=(cx-u)**2+(cz-v)**2;
      return d>r*r*.77 && d<r*r*2.6;
    });
    if (!rim && rand() < (biome==='bastion' ? .48 : .32)) continue;
    const dx=Math.cos(direction), dz=Math.sin(direction);
    const base=new T.Color(style.colors[Math.floor(rand()*style.colors.length)]);
    const r=(.018 + rand()**2*.031)*(rim?1.28:1);
    const count=4+Math.floor(rand()*9);
    for (let j=0; j<count; j++) {
      const run=j===0?0:rand()**1.6*.81;
      const lateral=(rand()-.5)*(.23+run*.57);
      const px=x+run*dx-lateral*dz, pz=z+run*dz+lateral*dx;
      if (px<.09 || pz<.09 || px>width-.09 || pz>height-.09) continue;
      const radius=j===0?r:r*(.23+rand()*.6)*(1-.46*run);
      const angle=direction+(rand()-.5)*4;
      // Generate in map coordinates, then cache the actual world-space
      // root. Both the visibility pass and the mesh use this same height.
      const wx=flip?width-px:px, wz=flip?height-pz:pz, sign=flip?-1:1;
      chips.push({
        grass:biome==='plains' && !rim && j===0 && (state & 7)<5,
        x:wx,y:surface?.height(wx,wz)??0,z:wz,radius,width:radius*style.width*(.63+.68*rand()),
        height:radius*style.height*(.57+rand()),cos:sign*Math.cos(angle),sin:sign*Math.sin(angle),
        color:base.clone().multiplyScalar(.69+.54*rand()),along:undefined,across:0,rise:0,
      });
    }
  }
  return chips;
}

// An embedded fractured shard. The underside is below the contact plane.
// Split facets at the shoulder and a tilted flake on top catch grazing light.
function shard() {
  const geometry=new T.BufferGeometry();
  const p:number[]=[], c:number[]=[], index:number[]=[];
  const edge=[[-1,.22],[-.76,-.51],[.1,-.94],[.94,-.58],[.72,.63],[-.49,.95]];
  for (const [i,[x,z]] of edge.entries()) {
    const h=.75+.21*x-.12*z, bevel=i===3?.44:.73;
    p.push(x*.92,-.28,z*.95, x,h*.54,z, x*bevel-.07,h,z*bevel);
    c.push(.21,.2,.19, .78,.75,.72, 1.09,1.06,1.01);
    const a=i*3, b=(a+3)%18;
    for(let j=a;j<a+2;j++) {
      const k=b+(j-a);
      index.push(j,j+1,k, k,j+1,k+1);
    }
    if(i>0 && i<5) index.push(2,b+2,a+2);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(c,3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A dry crown and a smaller shoot leaning away from the same stone.
// Each tapered blade has its own bend, twist, rooted heel and straw tip.
function tussock() {
  const g=new T.BufferGeometry();
  const p:number[]=[], colors:number[]=[], index:number[]=[];
  let seed=70677;
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  for(let i=0;i<43;i++){
    const main=i<30;
    const a=i*2.4, dx=Math.cos(a), dz=Math.sin(a), reach=rand();
    const x=dx*reach*.74, z=dz*reach*.71;
    const h=(.95+rand()*1.7)*(1.-.45*reach);
    const twist=a+rand()*2.1, width=.073+rand()*.076;
    const tint=.46+.68*rand(), size=main?1:.64;
    const start=p.length/3;
    for(const t of [0,.61,1]){
      const bend=(.27+reach*1.28)*t*t;
      const u=x+dx*bend+.26*t, v=z+dz*bend;
      for(const edge of t===1?[0]:[-1,1]){
        const w=width*(1.-.73*t)*edge;
        p.push((main?1.66:3.7)+size*(u+Math.cos(twist+t)*w),
          size*(h*t-.034), (main?0:1.45)+size*(v+Math.sin(twist+t)*w));
        const c=t===0?0x343822:t===1?0xd0b879:i%3===0?0x79753d:0xa19454;
        const color=new T.Color(c).multiplyScalar(tint);
        colors.push(color.r,color.g,color.b);
      }
    }
    index.push(start,start+1,start+2, start+2,start+1,start+3, start+2,start+3,start+4);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Shrink the chip and its contact together through the last resolved
// pixels. A whole cluster never disappears at a single cell boundary.
const scaleGLSL = /* glsl */ `
  uniform vec4 scatter;
  float chipScale() {
    float depth = max(.01,-(modelViewMatrix * instanceMatrix[3]).z);
    float span = 2. * length(instanceMatrix[0].xyz) * scatter.x / depth;
    return scatter.y * smoothstep(scatter.z,scatter.z+1.35,span)
      * (1.-smoothstep(.69*scatter.w,scatter.w,depth));
  }`;

export class GroundScatter {
  surface: FieldSurface | null = null;
  private cachedSurface: FieldSurface | null = null;
  readonly group = new T.Group();
  private readonly scatter={value:new T.Vector4()};
  private readonly chips=new T.InstancedMesh(shard(),new T.MeshStandardMaterial({
    flatShading:true, vertexColors:true, envMapIntensity:.24,
  }),CAP);
  private readonly contact=new T.InstancedMesh(new T.PlaneGeometry(3.8,3.8).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1,
    uniforms:{scatter:this.scatter},
    vertexShader:scaleGLSL+`
      varying vec2 vEdge;
      void main() {
        vEdge = uv*2.-1.;
        vec4 p = instanceMatrix*vec4(position*chipScale(),1.);
        p.y += .0005;
        gl_Position = projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 vEdge;
      void main() {
        float falloff = max(0.,1.-dot(vEdge,vEdge));
        gl_FragColor = vec4(.006,.005,.004,.76*falloff*falloff);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }),CAP);
  private readonly wind={value:0};
  private readonly grass=new T.InstancedMesh(tussock(),new T.MeshLambertMaterial({
    vertexColors:true,side:T.DoubleSide,emissive:0x141205,
  }),GRASS_CAP);
  private readonly tiles = new Map<number,Chip[]>();
  private readonly bins = Array.from({length:64},()=>[] as Chip[]);
  private low = false;
  private readonly frustum = new T.Frustum();
  private readonly clip = new T.Matrix4();
  private readonly eye = new T.Vector3();
  private readonly forward = new T.Vector3();
  private readonly vec = new T.Vector3();
  private readonly matrix = new T.Matrix4();
  private key='';
  private focal=0;
  private aspect=0;

  constructor() {
    this.group.name='ground-scatter';
    this.group.visible=false;
    this.chips.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.contact.instanceMatrix=this.chips.instanceMatrix;
    this.chips.instanceColor=new T.InstancedBufferAttribute(new Float32Array(CAP*3),3).setUsage(T.DynamicDrawUsage);
    this.chips.frustumCulled=this.contact.frustumCulled=false;
    this.chips.receiveShadow=true;
    this.contact.renderOrder=-1;
    this.chips.material.onBeforeCompile=shader=>{
      shader.uniforms.scatter=this.scatter;
      shader.vertexShader=scaleGLSL+'\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n transformed *= chipScale();');
    };
    this.chips.material.customProgramCacheKey=()=>'fractured-ground-1';
    this.grass.visible=false;
    this.grass.frustumCulled=false;
    this.grass.receiveShadow=true;
    this.grass.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.grass.material.onBeforeCompile=shader=>{
      shader.uniforms.scatter=this.scatter;
      shader.uniforms.windClock=this.wind;
      shader.vertexShader=scaleGLSL+'\nuniform float windClock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 root = instanceMatrix[3].xz;
        float wave = sin(windClock + dot(root,vec2(2.7,-1.8)));
        float flutter = sin(windClock*2.3 + position.z*2.1 + root.y);
        vec2 downwind = vec2(dot(normalize(instanceMatrix[0].xz),vec2(-.87,.49)),
                             dot(normalize(instanceMatrix[2].xz),vec2(-.87,.49)));
        transformed.xz += downwind*(.044+.033*wave+.013*flutter)*position.y*position.y;
        transformed *= chipScale();`);
    };
    this.grass.material.customProgramCacheKey=()=>'plains-tussock-1';
    this.group.add(this.chips,this.contact,this.grass);
  }

  update(biome:Biome,width:number,height:number,camera:T.PerspectiveCamera,pixelsPerCell:number,quality:number,viewerSide:number,cssHeight:number) {
    const low=quality===3, threshold=low?42:26;
    if (pixelsPerCell<=threshold) { this.group.visible=false; return; }
    const key=[biome,width,height,viewerSide].join('/');
    if (this.key!==key || this.cachedSurface!==this.surface) {
      this.tiles.clear();
      this.cachedSurface=this.surface;
      this.chips.material.roughness=strata[biome].roughness;
      this.key=key;
      this.focal=0;
    }
    const direction=camera.getWorldDirection(this.vec);
    // Ground depth is unrelated to focus distance on a hill, under
    // aircraft or when looking straight across a column. Project each
    // chip in CSS pixels with the same lens as the displayed armor.
    const focal=.5*cssHeight*camera.projectionMatrix.elements[5];
    const params=this.scatter.value;
    const reusable=this.low===low && Math.abs(focal-this.focal)<.045*focal
      && this.eye.distanceToSquared(camera.position)<.12 && this.forward.dot(direction)>.9998
      && this.aspect===camera.aspect;
    params.x=focal;
    params.y=T.MathUtils.smoothstep(pixelsPerCell,threshold,threshold+24);
    if (!reusable) {
      this.focal=focal;
      this.low=low;
      this.eye.copy(camera.position);
      this.forward.copy(direction);
      this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      this.aspect=camera.aspect;
      this.collect(biome,width,height,viewerSide===1);
    }
    this.group.visible=this.chips.count>0;
    if (this.grass.visible) this.wind.value=performance.now()*.0029;
  }

  private collect(biome:Biome,width:number,height:number,flip:boolean) {
    const limit=this.low?17:24, minSpan=this.low?1.65:.94;
    const eye=this.eye;
    const reach=limit*1.8;
    const ex=flip?width-eye.x:eye.x, ez=flip?height-eye.z:eye.z;
    const cols=Math.ceil(width/TILE), rows=Math.ceil(height/TILE);
    for (const bin of this.bins) bin.length=0;
    // Retain only a small neighbourhood when a camera tours a wide map.
    if(this.tiles.size>240) {
      for(const id of this.tiles.keys()){
        const x=(id%cols+.5)*TILE, z=(Math.floor(id/cols)+.5)*TILE;
        if(Math.abs(x-ex)>reach+TILE || Math.abs(z-ez)>reach+TILE) this.tiles.delete(id);
      }
    }
    for(let tz=Math.max(0,Math.floor((ez-reach)/TILE));tz<rows && tz*TILE<ez+reach;tz++){
      for(let tx=Math.max(0,Math.floor((ex-reach)/TILE));tx<cols && tx*TILE<ex+reach;tx++){
        const x=(tx+.5)*TILE, z=(tz+.5)*TILE;
        this.vec.set(flip?width-x:x,0,flip?height-z:z);
        if (this.frustum.planes.some(p=>p.distanceToPoint(this.vec)<-6)) continue;
        if (this.vec.sub(eye).dot(this.forward)>limit+6) continue;
        const id=tz*cols+tx;
        let tileChips=this.tiles.get(id);
        if (!tileChips) this.tiles.set(id,tileChips=tile(biome,tx,tz,width,height,flip,this.surface));
        for(const chip of tileChips){
          this.vec.set(chip.x,chip.y,chip.z);
          if(this.frustum.planes.some(p=>p.distanceToPoint(this.vec)<-1.3))continue;
          const depth=this.vec.sub(eye).dot(this.forward);
          // A near chip and a large chip each deserve priority. Include a
          // margin for small camera motions between instance stream uploads.
          const score=Math.min(limit,chip.radius*2.1*this.focal/minSpan)/Math.max(.01,depth-1.3);
          if(score>=1)this.bins[Math.min(63,Math.floor(8*(score-1)))].push(chip);
        }
      }
    }
    // Slide the fade boundary up to the last full bucket, so exhaustion
    // cannot leave a straight line of missing debris through the view.
    const budget=this.low?430:CAP;
    let n=0, plants=0, cutoff=1;
    for(let i=this.bins.length-1;i>=0;i--){
      const bin=this.bins[i];
      if(n+bin.length>budget){ cutoff=1+(i+1)/8; break; }
      for(const chip of bin){
        const {x,y,z,cos:c,sin:s,radius:r,width:w}=chip;
        // The surface and viewer are fixed for the life of a tile. Only
        // sample its local axes when a stone first enters the draw budget.
        if(chip.along===undefined){
          const field=this.surface;
          chip.along=field ? (field.height(x+c*r,z+s*r)-field.height(x-c*r,z-s*r))*.5 : 0;
          if(field){
            chip.across=(field.height(x-s*r,z+c*r)-field.height(x+s*r,z-c*r))*.5;
            // The second grass shoot can sit across a triangle seam.
            if(chip.grass)chip.rise=(field.height(x+r*(3.7*c-1.45*s),z+r*(3.7*s+1.45*c))-y-1.45*chip.across)/3.7;
          }
        }
        const {along,across,rise}=chip;
        this.matrix.set(c*r,0,-s*w,x, along,chip.height,across*w/r,y, s*r,0,c*w,z, 0,0,0,1);
        this.chips.setMatrixAt(n,this.matrix);
        this.chips.setColorAt(n,chip.color);
        if(chip.grass && plants<GRASS_CAP){
          this.matrix.set(c*r,0,-s*r,x, rise,r+chip.height*.46,across,y, s*r,0,c*r,z, 0,0,0,1);
          this.grass.setMatrixAt(plants++,this.matrix);
        }
        n++;
      }
    }
    this.scatter.value.z=minSpan*cutoff;
    this.scatter.value.w=limit/cutoff;
    this.chips.count=this.contact.count=n;
    this.grass.visible=plants>0;
    this.grass.count=plants;
    if(plants) uploadPrefix(this.grass.instanceMatrix,plants);
    uploadPrefix(this.chips.instanceMatrix,n);
    uploadPrefix(this.chips.instanceColor!,n);
  }

  dispose(){
    for(const mesh of [this.chips,this.contact,this.grass]){
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
    this.tiles.clear();
    for(const bin of this.bins) bin.length=0;
    this.group.clear();
  }
}
