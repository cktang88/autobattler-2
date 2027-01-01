// Annihilator. Coordinates along the column are in field cells and across
// it in radii. Drive the flow from continuous time, never from a damage
// sample. A stable conductor stays visible inside the moving plasma.
export const focusShader = /* glsl */ `
float ionHash(vec2 p) {
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float ionNoise(vec2 p) {
  vec2 q=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(ionHash(q),ionHash(q+vec2(1.,0.)),f.x),
             mix(ionHash(q+vec2(0.,1.)),ionHash(q+1.),f.x),f.y);
}

vec3 cuttingArc(float x, float y, float age, float seed, float charge, float cells,
                float strength, float haze, float coverage, float px) {
  float d=x*cells;
  float toPlate=(1.-x)*cells;
  float detail=1.-smoothstep(.033,.27,px*cells);
  float fine=detail*smoothstep(.32,1.22,vSigma);
  // The iris resolves before the arc does. At engagement scale a white
  // one-pixel line loses the surrounding plasma and every hint of load.
  float field=1.-smoothstep(.86,4.1,vSigma);
  float slope=age*6.8;
  // A tighter, violet pilot, an increasingly cyan pressure jacket, and
  // warm, opaque metal vapour injected from the workpiece into the flow.
  vec3 edge=mix(vec3(.142,.002,1.),vec3(.018,.006,1.),charge);
  vec3 argon=mix(vec3(.007,.18,1.),vec3(.002,.38,1.),charge);
  float intake=exp(-d*1.73), weld=exp(-toPlate*1.97);
  float hot=1.-.18*intake+.38*weld;
  float growth=smoothstep(0.,.16,age);
  // Collimated at the objective. Let the plasma sheath swell outside
  // the hood, keeping the two apertures distinct even at saturation.
  float stop=vLens.x>0. ? min(.56,.10*vLens.x) : .56;
  float waist=mix(mix(.56,stop,fine),1.,smoothstep(.16,1.42,d))+.17*weld;
  float r=y/waist;
  float a=abs(r);
  float f=2.89*d-slope*3.1+seed;
  float shift=sin(f*.523+.68*sin(f*.86+seed));
  float bend=shift*(.31+.55*charge)*fine;
  vec2 uv=vec2((d-slope)*1.33+seed,r*.92+seed);
  float outer=ionNoise(uv*vec2(.83,.47));
  float eddy=ionNoise(uv*vec2(2.8,1.41)+outer*2.);
  float thread=ionNoise(uv*vec2(7.3,2.65)+eddy*1.5);
  float gas=(outer-.48)*1.3+(eddy-.47)*.92+(thread-.47)*.51;
  // The edge rides the shear layer, while the optical axis is straight.
  // A saturated cutter broadens the white conductor itself. Keep the
  // dimmer return currents close to the axis as the column stiffens.
  float core=gauss(r*mix(1.02,2.39-.71*charge,coverage*(1.-.84*field)));
  float skin=gauss((r-bend*.38)*1.19);
  float vapor=gauss((r-bend-.88*gas*fine)*.31);
  float fog=gauss((r-bend)*.156);
  vec3 beam=vec3(.564,.92,1.)*core*strength*(2.28+charge*.41);
  beam+=argon*skin*(.85+.27*charge)*strength;
  beam+=edge*vapor*max(.016,.26+gas*fine*.67)*haze;
  beam+=vec3(.003,.017,1.)*fog*(.067+.042*gas*fine)*haze;
  beam+=field*(edge*fog*.09+argon*vapor*(.46+.39*charge))*haze;
  // Canted streamers shear off the edges, stretching out as the
  // collimator reaches equilibrium. Keep them unresolved at map scale.
  float flow=f+shift*.96+gas*.8;
  float amp=1.84+.72*charge+1.02*outer;
  float wisps=gauss((r-amp*sin(flow*.793)-bend)*2.18);
  wisps+=.58*gauss((r+amp*sin(flow*.91+1.22)-bend)*3.38);
  float sheet=gauss((a-2.37-.96*gas)*2.63)*(.18+eddy*.62);
  float shear=wisps+.61*sheet*thread;
  beam+=vec3(.013,.48,1.)*shear*fine*(.74+charge*.32)*haze;
  float jet=gauss((a-.76-.52*sin(7.7*d+shift*.31))*2.86)*intake;
  beam+=vec3(.18,.93,1.)*jet*detail*strength;
  beam+=vec3(1.,.26,.026)*weld*gauss(r*.44)*(.36+charge)*strength;
  // Steady oblique compression waves fan away from the twin nozzles.
  // The envelope widens downstream before air drag breaks it apart.
  float shock=d/(.42+.12*charge+.052*d);
  float zone=(1.-smoothstep(1.36,3.1,d))*smoothstep(.012,.21,d)*fine;
  float rad=1.47+charge+1.42*abs(sin(shock*3.14))+gas*.48;
  beam+=vec3(.015,.33,1.)*gauss((a-rad)*3.2)*zone*.78*strength;
  // Only ignition has a transient wavefront. The burn does not pulse.
  float flash=gauss(3.3*(d-89.*age));
  beam+=vec3(.32,.81,1.)*flash*vapor*1.4*strength;
  float edgeFade=1.-smoothstep(8.,12.86,abs(y));
  return beam*hot*edgeFade*(.82+.18*growth)*(1.-.48*fine*(1.-field));
}
`;
