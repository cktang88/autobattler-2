import * as T from 'three';
import { impacts } from './impacts.ts';
import type { Biome } from './landmarks.ts';

// Low, half-buried spall along the baked impact rim. One static batch per
// field. At five metres per cell even a large slab only rises a few inches.
export function ejecta(biome:Biome,w:number,h:number){
  const positions:number[]=[], colors:number[]=[], indices:number[]=[];
  const base=new T.Color({bastion:0x535657,basin:0x864d32,plains:0x605744,steppe:0x74828e}[biome]);
  let seed=777;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function fragment(x:number,z:number,yaw:number,len:number) {
    const depth=len*(.33+rand()*.59), lift=len*(.07+rand()*.18);
    const co=Math.cos(yaw), si=Math.sin(yaw), tone=.48+rand()*.78;
    const i=positions.length/3, sides=4+Math.floor(rand()*4);
    // Wedge with an undercut heel. Bury one edge and break the opposite
    // face towards the light. Darken the skirt at the soil contact.
    const lean=rand()*.45+.16;
    for(let k=0;k<sides;k++){
      const a=(k+.46*rand())*2*Math.PI/sides;
      const radius=.38+.24*rand(), bevel=.44+.43*rand();
      const u=Math.cos(a)*depth*radius, v=Math.sin(a)*len*radius;
      const height=lift*(.57+lean*Math.cos(a)+.14*rand());
      const dx=co*u-si*v, dz=si*u+co*v;
      positions.push(x+dx*1.24,-.005,z+dz*1.24,
        x+dx,height*.47,z+dz, x+dx*bevel,height,z+dz*bevel);
      for (const l of [.085,.55*tone,tone]) colors.push(base.r*l,base.g*l,base.b*l);
      const m=i+k*3, n=i+((k+1)%sides)*3;
      indices.push(m,m+1,n,n,m+1,n+1, m+1,m+2,n+1,n+1,m+2,n+2);
      if(k>0 && k<sides-1) indices.push(i+2,n+2,m+2);
    }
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
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({flatShading:true,vertexColors:true,roughness:.91}));
  mesh.receiveShadow=true;
  return mesh;
}
