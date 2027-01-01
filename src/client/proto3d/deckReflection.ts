import * as T from 'three';
import type { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// A mirror in the wet parts of the level Bastion deck. The resolve is
// already reading the full HDR colour. Follow its reflected ray in depth
// there, before tone mapping, rather than drawing the army a second time.
// The sky, lights and wet asphalt remain the fallback off screen.
const reflection=/* glsl */`
  uniform highp sampler2D deckDepth;
  uniform vec4 lens;  // projection X,Y, depth at infinity and depth scale
  uniform vec3 deckUp, east;
  uniform vec3 flowOrigin;  // world XZ and presentation time
  uniform float deckEye;
  uniform vec2 focus;
  vec3 deckReflection(vec4 original,vec2 uv){
    // Coverage lives in the alpha of the opaque deck samples. The unit
    // pass writes 1, MSAA resolves silhouettes and smoke softens coverage.
    float wet=clamp(1.-original.a,0.,1.);
    if(wet<.055 || deckEye<=0.)return original.rgb;
    vec3 ray=vec3((uv*2.-1.)/lens.xy,-1.);
    float decline=-dot(ray,deckUp);
    float reach=deckEye/max(.001,decline);
    float angle=decline*inversesqrt(dot(ray,ray));
    float amount=wet*(1.-smoothstep(.47,.83,angle))*(1.-smoothstep(24.,55.,reach));
    if(amount<.04 || decline<.012)return original.rgb;
    float start=lens.z-lens.w/reach;
    // Other transparent effects can change alpha. Only accept points
    // whose visible geometry coincides with the actual deck.
    float surface=texture2D(deckDepth,uv).x;
    if(abs(surface-start)>.015*lens.w/reach)return original.rgb;

    vec3 reflected=ray+2.*decline*deckUp;
    // For distance t along this reflected ray let w=t/(reach-t*R.z).
    // Both the image coordinate and the raw depth are affine in w.
    vec2 axis=.5*lens.xy*(reflected.xy+ray.xy*reflected.z);
    float dz=-reflected.z*lens.w/reach;
    // Corrugations belong to the water, so they must survive a slow
    // camera move. A little cross wind folds the short wave into a
    // larger swell. Filter distant millimetre ripples at oblique angles.
    vec2 xz=flowOrigin.xy+reach*vec2(dot(ray,east),dot(ray,cross(east,deckUp)));
    vec2 wind=vec2(xz.x+.27*xz.y,xz.y-.27*xz.x);
    float t=flowOrigin.z;
    float chop=sin(8.*wind.x+3.*wind.y-1.55*t);
    float cap=sin(29.*wind.x-8.5*wind.y-2.2*t+chop);
    float shortWave=sin(56.*wind.y+33.*wind.x+1.8*t+2.5*cap);
    float wave=.38*chop+.42*cap+.2*shortWave*smoothstep(.05,.28,angle);
    axis+=vec2(cap+.5*chop,2.1*wave)*.0042;
    float low=.0;
    for(int i=0;i<15;i++){
      float f=float(i)+1.;
      float w=.005*f+.0036*f*f;
      vec2 p=uv+w*axis;
      if(any(greaterThan(abs(p-.5),vec2(.499))))break;
      float d=texture2D(deckDepth,p).x;
      if(d<start+dz*w) {
        // Refine the entry of this silhouette. Reject a foreground
        // occluder if no point approaches the ray from either side.
        float high=w;
        for(int j=0;j<3;j++){
          float mid=.5*(low+high);
          float test=texture2D(deckDepth,uv+mid*axis).x;
          if(test<start+dz*mid){ high=mid; d=test; }
          else low=mid;
        }
        vec2 hit=uv+high*axis;
        float expected=reach/(1.+reflected.z*high);
        float observed=lens.w/max(.0001,lens.z-d);
        float diff=expected-observed;
        float confidence=1.-smoothstep(.13,.86+.036*expected,diff);
        confidence*=smoothstep(.0,.049,min(.5-abs(hit.x-.5),.5-abs(hit.y-.5)));
        confidence*=1.-smoothstep(14.,31.,expected*high);
        if(confidence<=0.)break;
        // Dampen reflected detail as the path grows. Keep the contact
        // dark so a wheel and its reflection join at the tyre.
        float r=.00037+.0035*high;
        vec3 c=texture2D(tDiffuse,hit).rgb*.32
              +texture2D(tDiffuse,hit+vec2(r,.8*r)).rgb*.17
              +texture2D(tDiffuse,hit-vec2(r,.8*r)).rgb*.17
              +texture2D(tDiffuse,hit+vec2(.4*r,-1.7*r)).rgb*.17
              +texture2D(tDiffuse,hit-vec2(.4*r,-1.7*r)).rgb*.17;
        float peak=max(c.r,max(c.g,c.b));
        c*=vec3(.77,.84,.9)/(1.+peak*.18);
        float weight=confidence*amount*(.24+.61*pow(1.-angle,2.));
        return mix(original.rgb,c,weight);
      }
      low=w;
    }
    return original.rgb;
  }
`;

export function deckReflection(pass:OutputPass, camera:T.PerspectiveCamera){
  const deckDepth={ value:null as T.DepthTexture|null }, deckEye={ value:0 };
  const lens={value:new T.Vector4()}, deckUp={value:new T.Vector3()};
  const east={value:new T.Vector3()}, flowOrigin={value:new T.Vector3()};
  const focus={value:new T.Vector2()};
  Object.assign(pass.uniforms,{deckDepth,deckEye,lens,deckUp,east,flowOrigin,focus});
  pass.material.fragmentShader = pass.material.fragmentShader
    .replace('void main() {',reflection+'\nvoid main() {')
    .replace('// tone mapping',`
      if(deckEye>0.)gl_FragColor=vec4(deckReflection(gl_FragColor,vUv),1.);
      // Send the circle of confusion to the final grade. No blur on
      // the focus plane. The grade outputs opaque colour to the canvas.
      if(focus.y>0.) {
        float inverseZ=(lens.z-texture2D(deckDepth,vUv).x)/lens.w;
        float radius=abs(inverseZ-focus.x)*focus.y;
        gl_FragColor.a=1.-min(1.,.46*radius);
      }
      // tone mapping`);
  return (read:T.WebGLRenderTarget,enabled:boolean,time=0,inverseFocus=0,pupil=0) => {
    deckDepth.value=enabled || pupil>0 ? read.depthTexture : null;
    deckEye.value=enabled && deckDepth.value ? camera.position.y : 0;
    focus.value.set(inverseFocus,deckDepth.value ? pupil : 0);
    if(!deckDepth.value)return;
    const m=camera.matrixWorld.elements;
    deckUp.value.set(m[1],m[5],m[9]);
    east.value.set(m[0],m[4],m[8]);
    flowOrigin.value.set(camera.position.x,camera.position.z,time);
    const p=camera.projectionMatrix.elements;
    const A=camera.far/(camera.far-camera.near);
    lens.value.set(p[0],p[5],A,A*camera.near);
  };
}
