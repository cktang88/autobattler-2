import * as T from 'three';
import { impacts } from './impacts.ts';
import type { Biome } from './landmarks.ts';

// Raise the fractured rim above the baked impact. At five metres per cell
// these are low slabs and scree, never a wall across a unit's driving line.
export function ejecta(biome:Biome,w:number,h:number){
  const positions:number[]=[], colors:number[]=[], indices:number[]=[];
  const base=new T.Color({bastion:0x535657,basin:0x864d32,plains:0x605744,steppe:0x74828e}[biome]);
  let seed=777;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const [cx,cz,r] of impacts[biome]){
    if(Math.abs(cx)+r>w*.5||Math.abs(cz)+r>h*.5)continue;
    const count=Math.floor(15*r);
    for(let j=0;j<count*2;j++){
      if(rand()<.26)continue;
      const a=j/count*Math.PI*2,co=Math.cos(a),si=Math.sin(a);
      const out=j>=count;
      const rad=r*(.88+.13*rand()+(out?.24+rand()**2*.83:0));
      const len=(out?.17:.35)*(.44+.76*rand());
      const depth=len*(.54+rand()), lift=.011+rand()*.17*len;
      const i=positions.length/3;
      const hue=.48+rand()*.96;
      for(let k=0;k<10;k++){
        const t=k*2*Math.PI/5;
        const u=Math.cos(t)*depth*(k<5?.59:.45)+rad;
        const v=Math.sin(t)*len*(k<5?.64:.49);
        positions.push(cx+co*u-si*v,k<5?-.041:lift*(.48+rand()*.6),cz+si*u+co*v);
        const l=k<5?.23:hue;
        colors.push(base.r*l,base.g*l,base.b*l);
        if(k<5){
          const m=i+k,n=i+(k+1)%5;
          indices.push(m,m+5,n,n,m+5,n+5);
        }
      }
      for(let k=1;k<=3;k++)indices.push(i+5,i+k+6,i+k+5);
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
