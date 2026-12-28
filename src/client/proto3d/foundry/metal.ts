import * as T from 'three';

export const surfaces: Record<string,number> = {
  armor:0x60635b, steel:0x424950, recess:0x1c1d20, trim:0x94958e,
  team:0x276aa7, glass:0x284457, light:0xf2f4ce, heat:0xe26322, rubber:0x222324
};

// Brushed substrate under a deposited coating. Sample in part coordinates
// so the surface follows the recoil group without swimming across seams.
export function finish(m:T.MeshStandardMaterial) {
  m.onBeforeCompile=(shader)=>{
    shader.vertexShader='varying vec3 millP; varying vec2 coating;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n millP = position; coating=uv;');
    shader.fragmentShader=`
      varying vec3 millP; varying vec2 coating;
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
    `+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=coating.x;
      float px=max(length(dFdx(millP)),length(dFdy(millP)));
      float closeView=1.-smoothstep(.002,.018,px);
      if(closeView>.001) {
        float oil=grain(millP*9.);
        float dust=grain(millP*vec3(285.,148.,340.));
        float brush=(grain(millP*vec3(58.,460.,310.))-.5)*(1.-smoothstep(.0006,.004,px));
        roughnessFactor=clamp(roughnessFactor+closeView*(.19*(oil-.5)+.13*(dust-.5)+.21*brush),.22,.94);
        diffuseColor.rgb*=1.+closeView*(.22*(oil-.5)+.10*(dust-.5)+.09*brush);
      }
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=min(.92,coating.y);
      if(coating.y>1.) totalEmissiveRadiance+=diffuseColor.rgb*(coating.y-1.);
    `);
  };
}

const paint = new T.MeshStandardMaterial({vertexColors:true});
finish(paint);
const finishes:Record<string,[number,number]>={
  armor:[.49,.39], team:[.43,.28], recess:[.65,.52], trim:[.35,.79],
  steel:[.38,.76], rubber:[.87,.03], glass:[.16,.57], heat:[.38,3], light:[.19,4]
};

// Collapse each rigid section separately. Coating parameters travel with
// the vertex so even a multi-metal breech takes one instanced draw.
export function cast(source:T.Group,team:number,far:boolean) {
  const p:number[]=[], n:number[]=[], c:number[]=[], uv:number[]=[], idx:number[]=[];
  const v=new T.Vector3(), normal=new T.Matrix3(), color=new T.Color();
  source.updateMatrixWorld(true);
  source.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    const {position,normal:norm}=o.geometry.attributes;
    const base=p.length/3;
    const [rough,metal]=finishes[o.name]??finishes.steel;
    color.set(o.name==='team'&&team?0xb04229:surfaces[o.name]??surfaces.steel);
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
    for(let i=0;i<(index?.count??position.count);i++)idx.push(base+(index?index.getX(i):i));
  });
  if(!p.length)return;
  if(!far)bakeOcclusion(p,n,idx,c);
  const geo=new T.BufferGeometry();
  geo.setIndex(idx);
  for(const [key,data] of Object.entries({position:p,normal:n,color:c,uv}))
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
