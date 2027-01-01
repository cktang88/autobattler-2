// A short xenon-like ignition inside the collimator, a tinted jet just
// outside the glass, and a much wider diffraction streak in the camera.
// Distances are measured in *clear* lens diameters. Unresolved pupils
// converge to a single energy-conserving glint instead of a star pattern.
export const projectorShader = /* glsl */ `
vec3 projector(vec2 uv, vec2 dir, vec3 hue, float family, float time, float seed,
               float charge, float pulse, vec4 lens) {
  float face=lens.y, outputK=lens.z;
  float lateral=sqrt(max(0.,1.-face*face));
  float open=smoothstep(-.06,.47,face);
  float closeup=smoothstep(1.8,9.,lens.x);
  float px=1./max(lens.x,2.);
  float forward=dot(uv,dir);
  float across=dot(uv,vec2(-dir.y,dir.x));
  float r=length(uv);
  float u=max(.0,forward);
  float cover=smoothstep(-.11,.39,forward);
  float gasLength=(.78+.47*outputK+.61*pulse+.44*charge)*lateral;
  float swell=.73+.27*outputK;
  float resolved=mix(.49,1.,smoothstep(.33,3.2,lens.x));
  bool cutting=family==1. || family==2. || family==7.;
  bool suction=family==3. || family==4.;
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
  float flow=time*(suction?-7.:8.)+seed;
  float crest=gauss((forward-.17)/(.18+gasLength));
  float air=cover*crest*lateral;
  float collar=gauss(r/(.49+.16*pulse));
  light+=plasma*collar*(.045+.23*cover+.082*open);
  if(air>.003){
    float wave=(ionNoise(vec2(3.2*u-flow,across*4.+seed))-.5)*closeup;
    float d=max(.0,.054+.075*pulse+u*(cutting?.28:.155)+.091*wave);
    float back=gauss((across+.18*wave*u)/(.173+.25*u));
    float slip=gauss((abs(across)-d)/(.025+.65*px+.062*u));
    float knot=gauss((u-.26-.19*pulse)/(.31+.3*pulse))*gauss(across/(.12+.35*px));
    light+=air*(plasma*(.16*back+slip*closeup*(.42+.18*pulse)) + hot*knot*.39);
    // Separated edges of the colour fan at a prism objective.
    if(family==5.) light+=air*mix(vec3(.09,.14,1.),vec3(.52,.03,1.),step(0.,across))
                           *gauss((abs(across)-.38*u)/(.023+px))*.87;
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
  return light*resolved*(1.-smoothstep(3.8,5.4,r));
}
`;
