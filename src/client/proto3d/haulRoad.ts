import type { Biome } from './landmarks.ts';

/** Ground-local cells. The weighing platforms sit on straight continuations
 * of these two paths. Keep both tangents parallel to the concrete on both
 * field sizes, even where the crossing is partly buried under new snow. */
export function haulRoad(axis:number, length:number, breadth:number, lateral:boolean, biome:Biome='basin'){
  const t=Math.max(-1,Math.min(1,axis*2/length));
  const offset=(lateral ? .22 : .16)*breadth;
  const shoulder=(1-t*t)**2;
  const span=Math.min(1,breadth/83,length/78);
  let bend:number;
  if(biome==='plains'){
    // Follow the edge of the low pasture and skirt a flooded hollow.
    bend=lateral ? -11+5*Math.sin(4.4*t+.24) : 12-5*Math.cos(4.65*t+.26);
  }else if(biome==='steppe'){
    // A direct cut to the observatory, crossed by an older snow track.
    bend=lateral ? 4-3*Math.cos(4.6*t-.52) : -15+6*Math.sin(4*t+.42);
  }else{
    // A broad loaded curve at the head of the quarry. The empty
    // return route takes a shorter line behind the working face.
    bend=lateral ? 10+6*Math.cos(4.1*t+.92) : -5-4*Math.cos(5*t-.51);
  }
  return offset*t*(1.5-.5*t*t) + span*shoulder*bend;
}

/** Precompute the slope correction once per column. A horizontal
 * distance alone makes steep bends pinch down to half a track width. */
export function roadProfile(samples:number,ppc:number,pad:number,length:number,breadth:number,lateral:boolean,biome:Biome){
  const center=new Float32Array(samples), normal=new Float32Array(samples);
  for(let i=0;i<samples;i++){
    const s=(i+.5)/ppc-pad-length/2;
    center[i]=pad+breadth/2+haulRoad(s,length,breadth,lateral,biome);
  }
  for(let i=0;i<samples;i++){
    const slope=.5*ppc*(center[Math.min(i+1,samples-1)]-center[Math.max(0,i-1)]);
    normal[i]=1/Math.sqrt(1+slope*slope);
  }
  return {center,normal};
}
