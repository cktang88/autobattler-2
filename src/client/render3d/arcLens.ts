// A contact breaks down in front of its own ceramic insulator. The high
// voltage channel only forms after the individual leaders have converged.
import { Vector3 } from 'three';

// Throw in pin spacings, spread of the ion sheath, colour of the cold gas.
// Keep the disarming Tempest's existing amber signal.
const loads = {
  stungun:    { throw: .78, spread: .18, hue: 0x50c7ff },
  tesla:      { throw: 1.08, spread: .68, hue: 0x676eff },
  arclance:   { throw: 1.72, spread: .07, hue: 0x489aff },
  stormtower: { throw: 1.54, spread: .95, hue: 0x8a72ff },
  stormcore:  { throw: 1.17, spread: .54, hue: 0xff9f3c },
};
export type ArcLoad = typeof loads.stungun;
export function arcLoad(id:string):ArcLoad {
  return loads[id as keyof typeof loads] ?? loads.tesla;
}

interface Batch {
  seg(ax:number,ay:number,az:number,bx:number,by:number,bz:number,width:number,
    r:number,g:number,b:number,head:number,core:number):void;
}

/** Scratch shared across discharges. Positions are read after recoil,
 * including the vertical turntable and enclosed single-contact variants. */
export class ArcLens {
  readonly origin=new Vector3();
  readonly focus=new Vector3();
  private readonly leader=new Vector3();
  private readonly lateral=new Vector3();
  private readonly tangent=new Vector3();
  private readonly forward=new Vector3();

  draw(batch:Batch,load:ArcLoad,pins:Vector3[],count:number,axis:Vector3,active:number,
    emitter:Vector3,target:Vector3,width:number,r:number,g:number,b:number,
    t:number,power:number,pixel:number):Vector3 {
    const {origin,focus,leader,lateral,tangent,forward}=this;
    const gap=count>1 ? pins[0].distanceTo(pins[1]) : 0;
    if (count) {
      origin.set(0,0,0);
      for(let j=0;j<count;j++)origin.add(pins[j]);
      origin.divideScalar(count);
      forward.copy(axis);
    } else {
      origin.copy(emitter);
      forward.subVectors(target,emitter).normalize();
    }
    // A distant cluster narrower than a single pixel has a single
    // resolvable source. Never stack four minimum-size glints there.
    const forked=gap>pixel;
    const detailed=gap>pixel*6;
    const reach=Math.min(gap*load.throw,origin.distanceTo(target)*.27);
    focus.copy(origin);
    if(forked) {
      if(count===3)focus.lerp(pins[active%count],.19);
      // Bend an upright tower's upward leaders towards the target before
      // the long stroke. Keep the bridge above the whole terminal plate.
      if(count===4) {
        lateral.subVectors(target,origin).normalize();
        lateral.addScaledVector(forward,-lateral.dot(forward));
        focus.addScaledVector(lateral,reach*.57);
      }
      focus.addScaledVector(forward,reach);
    }
    const heat=power*(1.09+width*11);
    const radius=Math.min(.038+width*16,gap ? gap*.86 : Infinity);
    const n=forked ? count : 1;
    for(let i=0;i<n;i++){
      const p=forked ? pins[i] : origin;
      const phase=t*18.7+2.31*i;
      // The three-barrel Tempest switches its pilot terminal between
      // shots. The other two contacts close the circuit at lower energy.
      const gain=count===3 && i!==active%count ? .62 : 1;
      if(i===0 || gap>pixel*3.8) {
        const point=gap>pixel*3.8 ? p : origin;
        const k=heat*(gap>pixel*3.8 ? gain : 1);
        // Reuse the spot quad. A is a direction, B the actual contact,
        // head packs spread and core packs age plus the contact index.
        batch.seg(forward.x,forward.y,forward.z,point.x,point.y,point.z,
          radius,r*k,g*k,b*k,-3-load.spread,t+2*i);
      }
      if(!forked)continue;
      const k=power*gain*(n===2?.94:.83);
      const w=width*(1.7+.36*gain);
      const R=(.06+r)*k,G=(.09+g)*k,B=(.09+b)*k;
      let from=p;
      if(detailed && reach>pixel*3) {
        lateral.subVectors(p,origin);
        tangent.crossVectors(forward,lateral);
        leader.copy(p).addScaledVector(forward,reach*(.29+.084*Math.sin(phase)))
          .addScaledVector(lateral,.089*Math.sin(phase*.71))
          .addScaledVector(tangent,load.spread*.25*Math.cos(phase));
        batch.seg(p.x,p.y,p.z,leader.x,leader.y,leader.z,w,R,G,B,0,-.81);
        from=leader;
      }
      batch.seg(from.x,from.y,from.z,focus.x,focus.y,focus.z,w,R,G,B,0,-.77);
    }
    return focus;
  }
}

// Only entered for the electrical tips. Work in the plane of the projected
// electrode, shortening the jet to a pinpoint when seen along the bore.
export const arcLensVertex = /* glsl */ `
  if(iB.w < -2.5) {
    vec3 d=mat3(modelViewMatrix)*A;
    vec2 a=d.xy*(-p.z)+p.xy*d.z;
    float len=length(a);
    vec2 dir=len>.00001?a/len:vec2(1.,0.);
    vec2 q=vec2(dot(corner,dir),dot(corner,vec2(-dir.y,dir.x)));
    vAlong=q.x; vV=q.y;
    vLen=clamp(len/max(.001,length(p.xyz)),0.,1.);
    vW=iA.w/max(.00001,uPxK*length(p.xyz));
    vCol.a=corner.y;
    p.z+=.016*iA.w;
  }`;

// The brief xenon-white throat narrows in the return stroke. Uneven
// ribbons cling to the lip, then fade to a pin of hot metal. Blur them
// together once the whole electrode falls below a few screen pixels.
export const arcLensFragment = /* glsl */ `
  if(vHead < -2.5) {
    float spread=-3.-vHead;
    float t=mod(vCore,2.);
    float peak=max(vCol.r,max(vCol.g,vCol.b));
    float pulse=exp(-8.*t)+.54*exp(-150.*(t-.38)*(t-.38));
    float detail=smoothstep(4.,17.,vW);
    float pixel=1./max(vW,4.);
    float x=vAlong, y=vV;
    float throat=.055+.046*pulse+.6*pixel;
    float depth=x/(1.-.48*vLen*detail);
    float hot=exp(-(depth*depth+y*y)/(throat*throat));
    float u=max(0.,x);
    float lengthK=.12+.29*pulse+.08*(1.-spread);
    float lobe=u/max(.08,vLen*lengthK);
    float air=smoothstep(-.06,.08,x)*exp(-lobe*lobe)*vLen;
    float wave=sin(14.*x-25.*t+vCore*5.7)+.47*sin(32.*x+12.*vCore);
    float offset=y+wave*.052*u*detail;
    float w=.046+.29*u*spread+pixel*.42;
    float jet=exp(-offset*offset/(w*w));
    float sheath=(abs(offset)-w*(.76+.18*wave))/(.023+.74*pixel);
    float corona=exp(-d2*(13.-3.*pulse));
    // Thin scatter stays horizontal on the image plane as the mount turns.
    float streak=vCol.a/(.012+pixel*.68);
    float glint=exp(-streak*streak-3.9*d2)*detail*pulse;
    vec3 gas=vCol.rgb*(.29*corona+.63*jet*air+.62*glint+.72*air*detail*exp(-sheath*sheath));
    vec3 metal=mix(vec3(.97,.97,1.),vec3(1.,.38,.12),smoothstep(.54,.9,t));
    vec3 white=metal*peak*(2.4*hot+air*jet*jet*.78);
    gl_FragColor=vec4((white+gas)*(1.-smoothstep(.57,1.,d2)),1.);
    return;
  }`;
