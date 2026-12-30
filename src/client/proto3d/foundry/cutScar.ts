// The kerf follows the target, including a moving or rotating target.
// One scar is shared by its separate armor, running gear and weapon draws.
// The latest cutter is the source when two optical weapons converge.
export class CutScar {
  private local=0;
  private first=0;
  private last=-Infinity;
  heat=0;
  depth=0;
  x=0;
  z=0;
  radius=0;
  axis=0;

  penetrate(time:number,incoming:number,heading:number,lost:number) {
    if (time-this.last>.34) this.first=time;
    this.local=incoming-heading;
    this.last=time;
    // Even a nearly empty tank takes a moment to heat. Repeated ticks
    // feed the same wound, with heat independent of the impact flash.
    this.depth=Math.min(1,Math.max(this.depth+Math.max(0,lost)*1.29,.048));
  }

  pose(time:number,x:number,z:number,heading:number,length:number,width:number) {
    this.axis=heading+this.local;
    const dist=.23/Math.hypot(Math.cos(this.local)/length,Math.sin(this.local)/width);
    this.x=x-dist*Math.cos(this.axis);
    this.z=z-dist*Math.sin(this.axis);
    this.radius=.217*Math.min(length,width);
    const age=Math.max(0,time-this.first);
    this.depth=Math.max(this.depth,Math.min(1,.065+Math.min(age,this.last-this.first)*.146));
    this.heat=(.22+.78*(1-Math.exp(-age*1.41)))*Math.exp(-Math.max(0,time-this.last-.245)*1.81);
  }

  // Negative red flags the packed live-metal case. Three exact 24-bit
  // integers retain the status tint as well as the location of the cut.
  tint(out:Float32Array,i:number,r:number,g:number,b:number) {
    const coord=(v:number)=>Math.max(0,Math.min(65535,Math.round((v+64)*256)));
    const quant=(v:number)=>Math.max(0,Math.min(31,Math.round(v*8)));
    out[i]=-1-coord(this.x)-65536*(Math.round(this.axis*128/Math.PI)&255);
    out[i+1]=coord(this.z)+65536*Math.min(255,Math.max(1,Math.round(this.radius*64)));
    out[i+2]=quant(r)+32*quant(g)+1024*quant(b)+32768*(Math.round(this.depth*15)+16*Math.round(this.heat*31));
  }
}

export const cutVertex=/* glsl */ `
  #ifndef FIELD_COAT
    vKerf=vec4(0.);
  #endif
  #if defined(USE_INSTANCING_COLOR) && !defined(FIELD_COAT)
    if(instanceColor.x<0.) {
      vec2 field=vec2(-1.-instanceColor.x,instanceColor.y);
      vec2 code=floor(field/65536.);
      vec2 center=(field-code*65536.)/256.-64.;
      float angle=code.x*.024543692606;
      vec2 axis=vec2(cos(angle),sin(angle));
      float radius=max(.06,code.y/64.);
      vec3 q=(instanceMatrix*vec4(transformed,1.)).xyz;
      vec2 d=(q.xz-center)/radius;
      // Match the orientation of the energy wound in wreckMetal.
      float along=dot(d,axis);
      float across=dot(d,vec2(-axis.y,axis.x))-.32*along+.16*q.y/radius-.22;
      float state=floor(instanceColor.z/32768.);
      vKerf=vec4(along,across,floor(state/16.)/31.,mod(state,16.)/15.);
      vColor.rgb=mod(floor(instanceColor.z/vec3(1.,32.,1024.)),32.)/8.;
    }
  #endif
`;

export const cutFragment=/* glsl */ `
  #ifndef FIELD_COAT
    if(vKerf.w>0.) {
      float heat=vKerf.z, depth=vKerf.w;
      vec2 along=vKerf.xy;
      // Work inward from the plate edge as the vaporized slot deepens.
      along.x+=.77*(1.-depth);
      vec2 uv=along*vec2(1.08,.77);
      float pit=texture2D(coatWear,uv*.93).g;
      float grit=texture2D(coatWear,uv*3.47).r;
      float noise=(pit-.5)*.44+(grit-.5)*.23;
      vec2 edge=along*vec2(.61/(.32+.68*depth),3.8);
      float d=length(edge)+noise;
      float e=d-mix(.22,.64,depth);
      float aa=clamp(.59*fwidth(d),.026,.29);
      float slot=1.-smoothstep(-aa,.04+aa,e);
      float rim=1.-smoothstep(.0,.25+aa,abs(e));
      float scale=1.-smoothstep(.24,1.84+depth,length(along*vec2(.63,1.21))+noise);
      float charred=scale*min(1.,.14+depth*1.54);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.025,.022,.02)*(.59+grit),charred*.95);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.008,.006,.005),slot);
      roughnessFactor=mix(roughnessFactor,.94,charred);
      metalnessFactor*=1.-.92*charred;
      float molten=heat*(.44+.56*depth)*(.65+grit*.65);
      totalEmissiveRadiance*=1.-max(charred,slot);
      totalEmissiveRadiance+=vec3(1.,.156+.27*heat,.027)*
        molten*(rim*3.36+slot*.41+scale*scale*.25);
    }
  #endif
`;
