import * as T from 'three';
import { plateAtlas, stampFaces } from './plates.ts';

export const finishDetail={value:1};
const surfaces: Record<string,number> = {
  armor:0x696656, steel:0x504d4a, recess:0x272523, trim:0x98938c,
  glass:0x183942, light:0xf2f4ce, heat:0xe26322, rubber:0x232323,
  ink:0xffedce, brass:0xc39045
};

// Brushed substrate under a deposited coating. Sample in part coordinates
// so the surface follows the recoil group without swimming across seams.
export function finish(m:T.MeshStandardMaterial) {
  m.onBeforeCompile=(shader)=>{
    shader.uniforms.finishDetail=finishDetail;
    shader.uniforms.plateAtlas={value:plateAtlas()};
    shader.vertexShader='attribute vec2 stamping; varying vec2 plateUV; attribute vec3 bevel; varying vec3 rim; attribute vec3 alloy; varying vec3 albedo; varying vec3 millP; varying vec2 coating;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n plateUV=stamping; rim=bevel; albedo=alloy; millP = position; coating=uv;');
    shader.fragmentShader=`
      varying vec2 plateUV;
      uniform sampler2D plateAtlas;
      uniform float finishDetail;
      varying vec3 rim; varying vec3 albedo; varying vec3 millP; varying vec2 coating;
      float chipHash(vec3 a) {
        a=fract(a*.1031);
        a+=dot(a,a.yxz+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float grain(vec3 p) {
        vec3 a=floor(p),b=fract(p);
        b=b*b*(3.-2.*b);
        vec3 dx=vec3(1,0,0),dy=dx.yxz,dz=dx.yzx;
        return mix(mix(mix(chipHash(a),chipHash(a+dx),b.x),mix(chipHash(a+dy),chipHash(a+dy+dx),b.x),b.y),
          mix(mix(chipHash(a+dz),chipHash(a+dz+dx),b.x),mix(chipHash(a+dz+dy),chipHash(a+1.),b.x),b.y),b.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= albedo;\n#include <color_fragment>').replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=coating.x;
      float px=max(length(dFdx(millP)),length(dFdy(millP)));
      float closeView=finishDetail*(1.-smoothstep(.002,.019,px));
      float border=min(rim.x,min(rim.y,rim.z));
      float roll=(1.-smoothstep(.0002,.004,border))*closeView;
      // The atlas is sampled with explicit gradients before adjusting
      // normals, so neighbouring plates can't bleed at a triangle edge.
      float stampHeight=0.;
      vec2 ddx=dFdx(plateUV),ddy=dFdy(plateUV);
      if(closeView>.001 && plateUV.x>0.) {
        vec3 card=textureGrad(plateAtlas,plateUV,ddx,ddy).rgb;
        float strength=closeView*(1.-smoothstep(.013,.056,max(length(ddx),length(ddy))));
        stampHeight=(card.r-.502)*strength*.0024;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.803,.717),strength*card.b*.91);
        diffuseColor.rgb*=mix(1.,card.g,strength);
        roughnessFactor+=.12*(1.-card.g)*strength;
      }
      if(closeView>.001) {
        float oil=grain(millP*9.);
        float dust=grain(millP*vec3(184.,113.,206.));
        float stain=grain(millP*vec3(53.,14.,61.)+oil);
        float grime=smoothstep(.39,.79,stain+.23*(dust-.5))*(1.-smoothstep(.013,.065,border));
        grime*=closeView*step(.27,coating.x)*step(coating.y,.86);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.69,.63),grime);
        roughnessFactor+=.12*grime;
        float brush=(grain(millP*vec3(58.,460.,310.))-.5)*(1.-smoothstep(.0006,.004,px));
        roughnessFactor=clamp(roughnessFactor+closeView*(.25*(oil-.5)+.095*(dust-.5)+.14*brush+.12*(stain-.5)),.22,.94);
        float chip=smoothstep(.43,.68,dust+.35*(oil-.5))*roll;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.386,.36),chip*.26);
        roughnessFactor=mix(roughnessFactor,.28,roll*.48);
        diffuseColor.rgb*=1.+closeView*(.25*(oil-.5)+.09*(dust-.5)+.09*brush);
      }
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=min(.92,coating.y);
      // Preserve sky fill at tactical distance, particularly on the underside
      // of recoiling guns. Scale with surface reflectance to keep slots dark.
      totalEmissiveRadiance+=albedo*(.111+.16*(1.-closeView));
      if(coating.y>1.) totalEmissiveRadiance+=diffuseColor.rgb*(coating.y-1.);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 tangentX=cross(dFdy(vViewPosition),normal);
      vec3 tangentY=cross(normal,dFdx(vViewPosition));
      float area=dot(dFdx(vViewPosition),tangentX);
      vec3 slope=dFdx(border)*tangentX+dFdy(border)*tangentY;
      vec3 bump=dFdx(stampHeight)*tangentX+dFdy(stampHeight)*tangentY;
      normal=normalize(normal-sign(area)*(roll*.26*slope/max(length(slope),1.e-10)
        -bump/max(abs(area),1.e-8)));
    `);
  };
}

const paint = new T.MeshStandardMaterial({});
finish(paint);
const finishes:Record<string,[number,number]>={
  armor:[.596,.312], team:[.54,.29], brass:[.34,.72], ink:[.65,.09], recess:[.65,.52], trim:[.35,.79],
  steel:[.425,.69], rubber:[.87,.03], glass:[.16,.57], heat:[.38,3], light:[.19,4]
};

// Collapse each rigid section separately. Coating parameters travel with
// the vertex so even a multi-metal breech takes one instanced draw.
export function cast(source:T.Group,team:number,far:boolean) {
  const p:number[]=[], n:number[]=[], c:number[]=[], uv:number[]=[], idx:number[]=[];
  const edges:number[]=[];
  let drive:number[]|undefined;
  const plates:[number,number][]=[];
  const v=new T.Vector3(), normal=new T.Matrix3(), color=new T.Color();
  source.updateMatrixWorld(true);
  source.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    const {position,normal:norm}=o.geometry.attributes;
    const base=p.length/3;
    const motion=o.userData.drive
    if(motion&&!drive)drive=new Array(base*4).fill(0)
    if(drive)for(let i=0;i<position.count;i++){
      if(motion)drive.push(motion[0],motion[1],motion[2],motion[3])
      else drive.push(0,0,0,0)
    }
    const [rough,metal]=finishes[o.name]??finishes.steel;
    const tag=o.name;
    const tint=tag==='team'?(team?0xc4612f:0x216689)
      :tag==='armor'?(team?surfaces.armor:0x595e54)
      :tag==='light'?(team?0xff9b51:0x75deff):surfaces[tag]??surfaces.steel;
    color.set(tint);
    normal.getNormalMatrix(o.matrixWorld);
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld);
      p.push(v.x,v.y,v.z);
      v.fromBufferAttribute(norm,i).applyNormalMatrix(normal);
      n.push(v.x,v.y,v.z);
      const shade=.85+.15*v.y;
      c.push(color.r*shade,color.g*shade,color.b*shade);
      uv.push(rough,metal);
    }
    const index=o.geometry.index;
    if(!far&&!index) {
      plateEdges(p,base,edges);
      if(tag==='armor'||tag==='team'||tag==='steel')plates.push([base,p.length]);
    }
    else for(let i=0;i<position.count*3;i++)edges.push(1);
    for(let i=0;i<(index?.count??position.count);i++)idx.push(base+(index?index.getX(i):i));
  });
  if(!p.length)return;
  if(!far)bakeOcclusion(p,n,idx,c);
  const geo=new T.BufferGeometry();
  geo.setIndex(idx);
  if(drive)geo.setAttribute('drive',new T.Float32BufferAttribute(drive,4))
  const stamps=new Uint16Array(2*p.length/3);
  for(const [base,end] of plates)stampFaces(p,base,end,stamps,base);
  geo.setAttribute('stamping',new T.BufferAttribute(stamps,2,true));
  for(const [key,data] of Object.entries({position:p,normal:n,alloy:c,bevel:edges,uv}))
    geo.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3));
  const m=new T.Mesh(geo,paint);
  m.castShadow=m.receiveShadow=true;
  return m;
}

// Approximate short-range cavity shadows using a local grid. Only sample
// outside the face, and only within this rigid part so moving joints stay clean.
function bakeOcclusion(p:number[],n:number[],idx:number[],c:number[]){
  const grid=new Uint8Array(64**3);
  const key=(x:number,y:number,z:number)=>Math.floor(x+32)+64*Math.floor(y+32)+4096*Math.floor(z+32);
  const q=p.map(x=>x*26);
  for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],d=3*idx[i+2];
    const steps=Math.min(10,1+Math.floor(Math.max(Math.abs(q[a]-q[b]),Math.abs(q[a+1]-q[d+1]),Math.abs(q[b+2]-q[d+2]))));
    for(let j=0;j<=steps;j++)for(let k=0;k<=steps-j;k++){
      const u=j/steps,v=k/steps,w=1-u-v;
      grid[key(q[a]*u+q[b]*v+q[d]*w,q[a+1]*u+q[b+1]*v+q[d+1]*w,q[a+2]*u+q[b+2]*v+q[d+2]*w)]=1;
    }
  }
  for(let i=0;i<p.length;i+=3){
    const k=key(q[i]+1.68*n[i],q[i+1]+1.68*n[i+1],q[i+2]+1.68*n[i+2]);
    const shade=1-.19*grid[k]-.067*(grid[k-1]+grid[k+1]+grid[k-64]+grid[k+64]+grid[k-4096]+grid[k+4096]);
    for(let j=i;j<i+3;j++)c[j]*=shade;
  }
}

// Each channel is the actual distance to one of a triangle's edges.
// Cancel coplanar diagonals so only folds in the armor roll the reflection.
function plateEdges(p:number[],base:number,out:number[]){
  const points:number[]=[];
  const pairs=new Map<number,number>();
  const normals:T.Vector3[]=[];
  const a=new T.Vector3(),b=a.clone(),d=a.clone(),v=a.clone();
  const start=base*3;
  for(let i=start;i<p.length;i+=3){
    points.push(Math.round(p[i]*4000)+8192*Math.round(p[i+1]*4000)+67108864*Math.round(p[i+2]*4000));
    out.push(1,1,1);
  }
  for(let i=start;i<p.length;i+=9){
    a.fromArray(p,i);b.fromArray(p,i+3);d.fromArray(p,i+6);
    const normal=new T.Vector3().crossVectors(v.subVectors(b,a),d.sub(a));
    const area=normal.length();
    normals.push(normal.normalize());
    if(area<.00006)continue;
    for(let j=0;j<3;j++){
      const u=(i-start)/3+(j+1)%3,w=(i-start)/3+(j+2)%3;
      const x=points[u],y=points[w];
      const key=Math.min(x,y)*1373+Math.max(x,y);
      const prev=pairs.get(key);
      if(prev!==undefined&&normal.dot(normals[Math.floor((prev-start)/9)])>.948){
        for(let t=0;t<3;t++)out[prev+t*3]=1;
        continue;
      }
      pairs.set(key,i+j);
      const length=a.fromArray(p,start+u*3).distanceTo(b.fromArray(p,start+w*3));
      if(length<.018)continue;
      for(let t=0;t<3;t++)out[i+j+t*3]=t===j?area/length:0;
    }
  }
}
