import * as T from 'three';
import { impacts } from './impacts.ts';
import type { Biome } from './landmarks.ts';

// The outcrops and broken stones share one survey. The vertex colours
// remain sufficient if it has not arrived or the player is offline.
export const outcropScan = new T.Uniform<T.Texture | null>(null);

// Low, half-buried spall along the baked impact rim. One static batch per
// field. Pick up the substrate at the heel, leaving mineral grain exposed.
export function ejecta(biome:Biome,w:number,h:number){
  const positions:number[]=[], colors:number[]=[], indices:number[]=[];
  const base=new T.Color({bastion:0x757471,basin:0x896d56,plains:0x736347,steppe:0xa4a7ab}[biome]);
  let seed=777;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function fragment(x:number,z:number,yaw:number,len:number) {
    const depth=len*(.41+rand()*.51), lift=len*(.046+rand()*.108);
    const co=Math.cos(yaw), si=Math.sin(yaw), tone=.74+rand()*.47;
    const i=positions.length/3, edges=4+Math.floor(rand()*4);
    // Trade the tiny chips' middle bevel for a broken outline on the
    // metre-wide slabs. Keep the random stream and crater layout intact.
    const stride=len<.082?2:3, split=len>.2?2:1, sides=edges*split;
    const lean=rand()*.28+.1, cap=i+sides*stride;
    function corner(k:number,offset:number,reach:number,cut:number,fracture:number){
      const a=(k+.46*offset)*2*Math.PI/sides;
      const radius=.216+.29*reach, bevel=.47+.34*cut;
      const u=Math.cos(a)*depth*radius, v=Math.sin(a)*len*radius;
      const height=lift*(.44+lean*Math.cos(a)+.31*fracture);
      const dx=co*u-si*v, dz=si*u+co*v;
      const m=i+k*stride, n=i+((k+1)%sides)*stride;
      positions.push(x+dx*1.27,-.005,z+dz*1.27);
      tint(.48);
      if(stride===3){
        positions.push(x+dx,height*.4,z+dz);
        tint(.82);
      }
      positions.push(x+dx*bevel,height,z+dz*bevel);
      tint(1.08);
      for(let band=0;band<stride-1;band++){
        const a=m+band, b=n+band;
        indices.push(a,a+1,b,b,a+1,b+1);
      }
      // A cap fan anchored at a rim vertex folds over itself on concave
      // chips. All corners are radial from this interior point.
      indices.push(cap,n+stride-1,m+stride-1);
    }
    function tint(l:number){ colors.push(base.r*l*tone,base.g*l*tone,base.b*l*tone); }
    for(let k=0;k<edges;k++){
      const a=rand(), b=rand(), c=rand(), d=rand();
      corner(k*split,a,b,c,d);
      if(split===2)corner(k*split+1,c,d,a,b);
    }
    positions.push(x,lift*.64,z);
    tint(1);
  }
  for(const [cx,cz,r] of impacts[biome]){
    if(Math.abs(cx)+r>w*.5||Math.abs(cz)+r>h*.5)continue;
    // Throw fans of debris, leaving bare arcs between them.
    for(let j=0;j<8*r;j++){
      const a=rand()*2*Math.PI, co=Math.cos(a), si=Math.sin(a);
      const rad=r*(.79+rand()**2*.58), size=.079+rand()**2*.32;
      const count=2+rand()*3;
      for(let k=0;k<count;k++){
        const d=rad+k*size*rand()*1.3, side=(rand()-.5)*size*1.65;
        fragment(cx+co*d-si*side,cz+si*d+co*side,a+rand()*2.4-1.2,size/(1+k*.82));
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.91}));
  // Use the same stone as the berm. Blend the three projections by the
  // squared axis weights to keep grain off the steep faces' stretch axis.
  mesh.material.onBeforeCompile=sh=>{
    sh.uniforms.tStone=outcropScan;
    sh.vertexShader=sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStone,vWeight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStone=position*vec3(1.08,2.4,1.08); vWeight=normal*normal;');
    sh.fragmentShader=sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStone,vWeight; uniform sampler2D tStone;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float mineral=dot(vWeight,vec3(texture2D(tStone,vStone.zy).g,
          texture2D(tStone,vStone.xz).g,texture2D(tStone,vStone.xy).g));
        if(mineral>0.) diffuseColor.rgb*=clamp(.22+6.8*mineral,.42,2.2);`);
  };
  mesh.receiveShadow=true;
  return mesh;
}
