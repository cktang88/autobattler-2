// Puddles on the level sea wall. The coarse blue channel gives the drainage
// pattern. Crushed aggregate breaks the rim up at much shorter wavelengths.
// This function is shared with the reflected-image pass.
export const drainage = /* glsl */`
  float saturation(vec2 p, vec3 catchment){
    vec3 cuts=textureLod(fieldMask,p*.035+vec2(.21,.53),2.).rgb;
    return .28*catchment.b+.17*cuts.b+.09*cuts.r+.22-.13*catchment.r;
  }
`;

export const deckDeclarations=drainage+/* glsl */`
  uniform float rainClock;
  // The ripple radius grows as the pair of capillary waves fades. Jitter
  // each origin and period so successive exposures never form a grid.
  vec2 dimples(vec2 p, float pixels){
    vec2 tile=p*4.;
    vec2 cell=floor(tile);
    vec3 h=fract(cell.xyx*vec3(.1031,.1030,.0973));
    h+=dot(h,h.yzx+33.33);
    vec3 noise=fract((h.xxy+h.yzz)*h.zyx);
    float t=fract(noise.z+rainClock*(.75+noise.x*.65));
    vec2 xy=fract(tile)-(.26+noise.xy*.48);
    float d=length(xy);
    float front=(d-.27*t)*32.;
    float ring=(1.-smoothstep(.36,1.,t))*(1.-smoothstep(.68,2.75,abs(front)));
    float fade=1.-smoothstep(.005,.022,pixels);
    return xy*(sin(front*2.)*ring*fade/max(.005,d));
  }
`;

export const rainFilm=/* glsl */`
  float water=0., sheen=0.;
  float reach=1.-smoothstep(13.,36.,cameraPosition.y);
  if(reach>0.) {
    float depth=saturation(vGP,strata)-tone*.59;
    float contour=clamp(length(footprint)*.42,.018,.13);
    water=reach*smoothstep(.369-contour,.447+contour,depth);
    sheen=reach*(.16+.84*smoothstep(.19,.405,depth));
    // Thin water wets the bed well outside the pool. As the standing
    // film deepens the material below it shows through a smoother normal.
    diffuseColor.rgb*=1.-sheen*vec3(.35,.29,.22)-.27*water;
    slope*=1.-.89*water;
  }
`;
export const rippleNormal=/* glsl */`
  if(sheen>.01) {
    roughnessFactor=mix(roughnessFactor,.41-.19*water,.67*sheen);
    vec3 plane=normalize(vNormal);
    vec3 north=cross(plane,vEast);
    vec2 kick=vec2(0.);
    if(water>.04 && nearGround>.3) {
      kick=.068*dimples(vGP,length(footprint));
    }
    vec2 flow=vGP*vec2(11.,28.)+rainClock*vec2(1.6,-2.);
    vec2 ripple=.008*sin(flow+8.*grit.g)*nearGround+kick+vec2(.036*bed.r,.022*bed.b);
    vec3 top=plane+ripple.x*vEast+ripple.y*north;
    normal=normalize(mix(normal,top,.86*water));
  }
`;

export const deckGlimmer=/* glsl */`
  if(sheen>.01){
    // Above the clouded concrete, the grazing line of the wall is much
    // darker than the sunlit opening. Compress the lobe in azimuth so
    // the shafts break on the water between the combatants.
    vec3 plane=normalize(vNormal);
    float cosTheta=clamp(dot(plane,eye),0.,1.);
    float grazing=pow(1.-cosTheta,4.);
    float film=sheen*.33+water*.67;
    vec3 wetNormal=normalize(mix(plane,normal,.38+.42*water));
    vec3 ray=reflect(-eye,wetNormal);
    vec3 across=cross(plane,vEast);
    float towardSun=dot(ray,.577*vEast+.817*across);
    float aligned=smoothstep(.68,.994,towardSun);
    float chink=smoothstep(.827,.995,towardSun);
    float skyOpen=smoothstep(-.12,.31,dot(ray,plane));
    vec3 cloud=mix(vec3(.065,.10,.14),vec3(.279,.406,.554),skyOpen);
    vec3 slit=vec3(1.22,.95,.65)*(.27*aligned+.72*chink)*(.62+.38*skyOpen);
    vec3 bounce=(cloud+slit)*(.036+.415*grazing)*film;
    // A moving flash only leaves a streak where its reflected direction
    // actually meets the camera. The finite emitter broadens near the
    // contact patch. Pits interrupt the vertical reflection.
    #if NUM_POINT_LIGHTS > 0
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
     {
      vec3 delta=pointLights[ i ].position+vViewPosition;
      float range=pointLights[ i ].distance;
      float d2=dot(delta,delta);
      if(d2<range*range && dot(delta,plane)>.001) {
        vec3 L=delta*inversesqrt(max(.0001,d2));
        vec3 H=normalize(eye+L);
        float cone=max(.008,.115/(1.+d2));
        float a=1.-dot(H,wetNormal);
        float gleam=cone/(cone+max(0.,a));
        vec3 power=pointLights[ i ].color/(.26+d2);
        vec3 response=power/(1.+.17*max(max(power.r,power.g),power.b));
        bounce+=response*(1.-d2/(range*range))*gleam*gleam*film*(.36+grazing);
      }
    }
     }
    #pragma unroll_loop_end
    #endif
    totalEmissiveRadiance+=bounce;
  }
`;
