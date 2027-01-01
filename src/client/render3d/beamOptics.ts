// A short xenon-like ignition inside the collimator, a tinted jet just
// outside the glass, and a much wider diffraction streak in the camera.
// Distances are measured in *clear* lens diameters. Unresolved pupils
// converge to a single energy-conserving glint instead of a star pattern.
export const projectorShader = /* glsl */ `
vec3 projector(vec2 uv, vec2 dir, vec3 hue, float family, float seed,
               float charge, float pulse, vec4 lens) {
  float face=lens.y, outputK=lens.z;
  float lateral=sqrt(max(0.,1.-face*face));
  float open=smoothstep(-.06,.47,face);
  float closeup=smoothstep(1.8,9.,lens.x);
  float px=1./max(lens.x,2.);
  float forward=dot(uv,dir);
  float across=dot(uv,vec2(-dir.y,dir.x));
  float r=length(uv);
  float cover=smoothstep(-.11,.39,forward);
  float gasLength=(.78+.47*outputK+.61*pulse+.44*charge)*lateral;
  float swell=.73+.27*outputK;
  float resolved=mix(.49,1.,smoothstep(.33,3.2,lens.x));
  // Emission from the gas stays saturated while the hot glass at the
  // centre clips to white. Diffraction only occurs in the brightest peak.
  vec3 plasma=hue*(.13+.87*hue);
  if(family==1.)plasma=mix(vec3(.07,.126,1.),vec3(.005,.52,1.),charge);
  if(family==7.)plasma=vec3(.57,.016,1.);
  vec3 hot=mix(vec3(1.,.976,.94),plasma,.16);
  float grazing=mix(.13,1.,abs(face));
  float aperture=length(vec2(forward/grazing,across));
  float bright=gauss(aperture/(.084+.042*pulse+px*.66));
  float pupil=gauss(aperture*3.84);
  float edge=gauss((aperture-.419)/(.035+.94*px));
  float spec=.63+.37*sin(3.2*across+seed+4.*forward);
  vec3 light=hot*bright*(.69+open*3.94);
  light+=plasma*(pupil*.88+.33*edge*spec*closeup)*open;
  // Air at the lip peels off the flow in a thin irregular sheet. Do
  // not paint a solid cone on a side view or a ring on an axial view.
  float crest=gauss((forward-.17)/(.18+gasLength));
  float air=cover*crest*lateral;
  float collar=gauss(r/(.49+.16*pulse));
  light+=plasma*collar*(.045+.23*cover+.082*open);
  if(air>.003){
    float u=max(.0,forward);
    float back=gauss(across/(.173+.25*u));
    float knot=gauss((u-.26-.19*pulse)/(.31+.3*pulse))*gauss(across/(.12+.35*px));
    light+=air*(plasma*.14*back + hot*knot*.29);
    // Separated edges of the colour fan at a prism objective.
    if(family==5.) light+=air*mix(vec3(.09,.14,1.),vec3(.52,.03,1.),step(0.,across))
                           *gauss((abs(across)-.38*forward)/(.023+px))*.87;
  }
  // Thin astigmatic scatter in screen space. The core is anti-aliased
  // to one pixel. The much softer coloured fringe dies on a longer clock.
  float streak=gauss(uv.y/(.019+.82*px))*gauss(uv.x/(1.68+1.36*pulse));
  float skirt=gauss(uv.y/(.104+px))*gauss(uv.x/(2.38+.52*pulse));
  float glint=(.12+.64*open+.33*cover)*(.102+.91*pulse+.18*charge)*closeup
             *smoothstep(-1.48,-.1,forward);
  light+=(mix(plasma,hot,.31)*streak*.77 + plasma*skirt*.23)*glint;
  float vapor=gauss(r/(.95+.52*swell))*(.035+.088*cover+.029*open);
  float cloud=gauss(r/(1.8+.58*pulse))*.043;
  light+=plasma*(vapor+cloud)*(.31+.41*pulse);
  // Atmospheric aureole at engagement distance. Budget by output, not
  // by the number of pixels the physical electrode happens to cover.
  float field=1.-smoothstep(5.,19.,lens.x);
  float power=field*(.16+.47*pulse+.21*charge)*outputK;
  light+=plasma*gauss(r/(1.18+.43*outputK))*power;
  light+=hot*gauss(r*1.64)*power;
  return light*resolved*(1.-smoothstep(3.8,5.4,r));
}

// The throat lies along the true line of fire, so it compresses naturally
// in a head-on shot. x=0 is the mechanical exit, upstream is inside the
// barrel. Keep the arc itself straight while the air rolls off either side.
vec3 throat(vec2 uv, vec3 hue, float family, float time, float seed,
            float charge, float pulse, vec4 lens) {
  float x=uv.x, y=uv.y, r=abs(y);
  float px=min(.56,1./lens.x);
  float resolved=smoothstep(1.6,4.4,lens.x);
  float fine=smoothstep(4.,14.,lens.x);
  float pilot=gauss(y/(.044+.62*px));
  float glow=gauss(y*6.6);
  float depth=smoothstep(-.94,-.64,x)*(1.-smoothstep(-.07,.29,x));
  vec3 arc=mix(vec3(1.,.95,.91),hue,.28);
  vec3 light=(arc*pilot*1.31+hue*glow*.62)*depth;
  if(x<=.0||r>1.83)return light*resolved;
  float drive=clamp(lens.z*.61+.46*charge,0.,1.32);
  float side=step(0.,y);
  float a=seed+side*3.91;
  float clock=time*((family==3. || family==8.)?-1.:1.);
  float heat=float(family==2.);
  float hot=float(family==1. || family==7. || family==2.);
  float life=(1.-smoothstep(.6,1.,x/lens.y))*smoothstep(.0,.33,x);
  if(family>=8.){
    // No combustion fan in a non-thermal projector. A short caustic
    // opens from the aperture. Its travel mirrors the main channel.
    float wave=.5+.5*cos(x*2.7-clock*39.+seed);
    float narrow=gauss((r-.105-.058*x)/(.026+px*.49));
    float field=gauss(y/(.27+x*.065));
    float packet=family==11. ? wave*wave : .26+.33*wave;
    return (light+(arc*.18+hue*.64)*(narrow*packet+field*.29*pulse)*life)*resolved;
  }
  float wind=x*(.91-.23*hot)-clock*(11.+5.*drive);
  float lean=sin(1.24*a+clock*13.);
  float broad=ionNoise(vec2(wind+a,r*2.9+seed));
  float spray=ionNoise(vec2(2.1*wind-a,7.83*r+broad*1.64));
  float gas=(broad-.49)+.53*(spray-.5);
  float collapse=exp(-x*(.41-.19*drive));
  // A shock detaches once at strike. It opens as it travels down the
  // jacket. On sustained weapons a narrower boundary layer remains.
  float head=x-time*(62.+14.*drive);
  float shock=gauss(head/(.42+.18*x));
  float cone=.09+x*(.116+.049*lean+.031*drive)+.056*pulse;
  float shear=.062+.13*hot+.094*drive;
  float fringe=cone+(gas*shear+.043*lean)*min(x,2.3);
  float skin=gauss((r-fringe)/(.018+.5*px+.027*x));
  float vapor=gauss((r-fringe*.84)/(.152+.062*x));
  float breaking=clamp(.48+gas*1.34,.0,1.);
  float extent=1.-smoothstep(1.22,1.83,r);
  vec3 ion=hue*(.27+.73*hue);
  if(family==1.)ion=mix(vec3(.024,.228,1.),vec3(.001,.64,1.),charge);
  if(family==2.)ion=vec3(1.,.129,.004);
  if(family==7.)ion=vec3(.43,.008,1.);
  vec3 mist=ion*breaking*(vapor*(.15+.14*heat)+skin*(.60+.39*hot)*fine);
  // Tiny hot strands entrained in the edge of the plume. Motion travels
  // back to the electrode on a drain. Avoid patterned streaks at map zoom.
  float tear=gauss((r-.69*cone-.14*gas)/(.014+.65*px));
  float filament=smoothstep(.53,.86,spray)*tear*fine;
  mist+=mix(ion,arc,.52)*filament*1.32;
  mist*=collapse*(.18+.98*pulse+.24*hot+.27*charge)*(.36+.52*drive);
  float front=gauss((r-.14-.184*x-.083*gas)/(.051+.028*x+px));
  mist+=(ion+arc*.15)*front*shock*(.19+.44*drive)*fine;
  return (light+mist*extent*life)*resolved;
}
`;
