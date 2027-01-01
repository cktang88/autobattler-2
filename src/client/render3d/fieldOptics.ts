// A tractor tugs twice in a single short discharge. A siphon keeps
// drawing more energy back while its lock holds. The hot return at
// the physical iris uses the very same clock as the moving packets.
const tugTime=.082, drainTime=.158, drainCycle=.2;
export function irisCatch(age:number,tractor:boolean) {
  const dt=age-(tractor?tugTime:drainTime);
  if(dt<-.032)return 0;
  const elapsed=tractor ? dt : (dt+.032)%drainCycle-.032;
  const crest=(t:number)=>Math.exp(-Math.abs(t)*(t<0?152:68));
  return crest(elapsed)+.76*crest(elapsed-(tractor?.035:.061));
}

// Field emitters cause no combustion at the receiver. Keep the central
// line on the mechanical sight and resolve the air around it only where
// the footprint is wide enough. x runs from the lens to the receiver.
export const fieldShader = /* glsl */ `
// Two asymmetric pulses draw *toward* the gun. Their transported
// energy stays visible in the core when the two caustics are subpixel.
vec3 extraction(vec3 dye,float x,float y,float age,float power,
                float macro,float px,float haze,bool tractor) {
  float travel=tractor?${tugTime}:${drainTime};
  float dt=age-travel*(1.-x);
  if(dt<-.032)return vec3(0.);
  if(!tractor)dt=mod(dt+.032,${drainCycle})-.032;
  float t=dt/travel;
  float delay=(tractor?.035:.061)/travel;
  float width=.069+.66*min(px,.2);
  float lead=gauss(t/(width*(t>0.?1.64:.85)));
  float echo=gauss((t-delay)/width);
  float resolve=1.-smoothstep(.039,.2,px);
  float gate=smoothstep(-.032,-.014,dt);
  float envelope=resolve*gate*(lead+.79*echo);
  float throat=smoothstep(.0,.116,min(x,1.-x));
  float cone=mix(.58,1.,throat);
  float r=abs(y)/cone;
  float waist=gauss(r*(.76+macro*.82));
  float curl=gauss((r-1.49-.78*lead)*(.93+.74*macro));
  float halo=gauss(r*.31);
  vec3 white=mix(vec3(1.),dye,.13);
  return envelope*power*(white*waist*2.18+dye*halo*haze*.58+
                         mix(white,dye,.64)*curl*(.88-.32*macro));
}

vec3 fieldPath(float id, vec3 dye, float x, float y, float age, float seed,
               float power, float cover, float macro, float aa, float haze) {
  float r=abs(y);
  float core=gauss(y*(1.+.61*macro));
  float veil=gauss(y*.347);
  float drift=x*12.+seed;
  float width=mix(.93,.32,macro);
  float envelope=smoothstep(0.,.21,min(x,1.-x));
  float detail=cover*aa;
  vec3 white=mix(vec3(1.),dye,.26);
  vec3 light=vec3(0.);
  if(id==8.){
    // Tractor. Broad opposing caustics flow towards the operator and
    // close together at both ends. Leave the space between them clear.
    float p=drift+age*34.;
    float peak=pow(.5+.5*sin(p),5.)*aa;
    float separation=(1.12+1.42*peak)*envelope+1.22*envelope*envelope;
    float edge=gauss((r-separation)/width);
    float echo=gauss((r-separation*.54)*1.31);
    vec3 fringe=mix(vec3(.047,.29,1.),dye,.49+.32*sin(drift*.64+age*5.));
    light=fringe*(.61*edge+.28*echo)*detail+white*(.31*core+edge*peak*.93*detail);
    light+=dye*(.18+.22*peak)*veil*haze;
  }else if(id==9.){
    // Cryogenic disruptor. Wisps shear from a narrow blue-white spine.
    float flow=drift*1.76-age*13.;
    float vapor=sin(flow)*sin(1.79*flow+seed+age*6.);
    float side=1.47+.82*vapor;
    float mist=gauss((y-1.17*vapor)*.52);
    float splinter=gauss((r-side)/width)*smoothstep(-.38,.61,vapor);
    light=white*core*.92+dye*(.22*mist*haze+.49*splinter*detail);
  }else if(id==10.){
    // The returning edge of the vapour is uneven, brighter downstream
    // where the spray picks up fragments from the attacked coating.
    float flow=drift*1.24-age*17.;
    float noise=sin(flow)*sin(flow*2.37+age*7.);
    float split=gauss((y-2.44*noise)/width);
    vec3 bile=mix(vec3(.25,.92,.041),vec3(.92,.65,.02),.68+.31*noise);
    light=core*vec3(.88,1.,.41)*.92+bile*(.26*veil*haze+split*detail*(.43+.8*x));
  }else{
    // A jammer is a short coded burst. Keep a pilot signal under the
    // moving knots so it cannot strobe off entirely between samples.
    float u=drift-39.*age;
    float wave=.5+.5*cos(u);
    float p=wave*wave;
    float crest=p*p;
    float packet=gauss((r-1.78*envelope)/width);
    float shoulder=gauss((r-2.77*envelope)*1.7);
    light=white*core*(.53+.81*crest)+dye*veil*haze*.12;
    light+=detail*(mix(dye,white,.34)*packet*(.34+.89*crest)+dye*shoulder*p*.31);
  }
  return light*power;
}

// A void discharge has a violet penumbra and a pressure wake with a
// blue forward edge. It flashes along the full path at release. The
// compressive wave travels down the ionized channel after the flash.
vec3 voidWake(float x,float y,float t,float age,float seed,float aa,float macro,
              vec3 dye,float power,float mist) {
  float front=gauss((t-x)*9.6);
  float wake=smoothstep(-.11,.06,t-x)*(1.-smoothstep(.13,.69,t-x));
  float shock=sin(x*26.-age*41.+seed)*sin(x*12.-age*18.+seed);
  float stripe=abs(y)-1.7-.82*shock*aa-1.31*front;
  float skin=gauss(stripe*(1.+.65*macro));
  float core=gauss(y*(1.+.73*macro));
  float haze=gauss(y*.27);
  vec3 blue=vec3(.17,.24,1.);
  vec3 white=vec3(.874,.774,1.);
  vec3 bolt=white*core*(.52+1.41*front+.72*wake);
  bolt+=mix(dye,blue,front)*skin*aa*(.31+.63*wake+1.43*front);
  return (bolt*power+dye*haze*mist*(.173+.46*front))*(1.-smoothstep(.36,.72,t-x));
}
`;
