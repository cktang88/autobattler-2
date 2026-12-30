// Reference reflectances are for clean, bare surfaces (see weapon-art.md).
// The colours are sRGB for THREE.Color. Patina, ceramic and composite have
// dielectric surfaces. A cold oxide film suppresses the substrate's return.
export const stock={
  blued:     {color:0x38434e, roughness:.338, metalness:.46, family:1},
  machined:  {color:0xc5c7c8, roughness:.285, metalness:1,   family:2},
  titanium:  {color:0xc2bbb2, roughness:.416, metalness:1,   family:3},
  copper:    {color:0xf7bc9e, roughness:.346, metalness:1,   family:4},
  composite: {color:0x343a3d, roughness:.451, metalness:0,   family:5},
  ceramic:   {color:0xbcb6a3, roughness:.297, metalness:0,   family:6},
  carbide:   {color:0x37393b, roughness:.544, metalness:0,   family:7},
} as const;
export type Stock=keyof typeof stock;

// The sign of the packed roughness distinguishes a machined surface. Family
// and roughness share the same float so there is no new vertex attribute or
// sampler. The field LOD only needs the mean reflectance of each material.
export const stockFinishes:Record<string,[number,number]>=Object.fromEntries(
  Object.entries(stock).map(([id,s])=>[id,[-s.family-s.roughness,s.metalness] as [number,number]]));
export const stockColors=Object.fromEntries(Object.entries(stock).map(([id,s])=>[id,s.color])) as Record<Stock,number>;

// Existing triplanar gradients and the same packed surface map provide
// material-space wear. Fine texture modifies the normal and specular lobe.
// Attenuate periodic features well before they approach the Nyquist limit.
export const stockShader=`
  if(stockId>0.) {
    float micro=grain.b-.5;
    float film=wash.b-.5;
    float wear=closeView*clamp(.42+1.3*film+.47*micro,0.,1.);
    float soil=closeView*clamp(.6*wash.g+.25*grain.r,0.,1.);
    if(stockId<4.5){
      // Fine tool paths run around turned steel. On the cut end grain,
      // reflect the same finish in the plane of the shoulder.
      float pitch=stockId==2.?.009:.016;
      float u=uv.x/pitch;
      float resolved=1.-smoothstep(.14,.48,max(abs(ux.x),abs(uy.x))/pitch);
      float track=sin(6.2831853*(u+.13*micro))*resolved*(stockId==3.?.26:1.);
      if(stockId==1.){
        // Only the exposed lips wear through the black oxide.
        float polish=roll*(.14+.65*wear);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.57,.58),polish);
        roughnessFactor-=.105*polish;
      }
      diffuseColor.rgb*=1.-.43*soil;
      roughnessFactor+=closeView*(.043*track+.143*micro+.083*film)+.22*soil;
      stampHeight+=closeView*(.000064*track+.000091*micro);
    }else if(stockId==5.){
      // Two over, two under. The satin resin coat sees the twill slope
      // under a moving highlight without painting a grid onto the part.
      const float tow=.012;
      float resolved=1.-smoothstep(.11,.412,px/tow);
      vec2 p=vec2(uv.x+uv.y,uv.x-uv.y)*(.7071068/tow);
      vec2 fibre=sin(fract(p)*3.14159265);
      float warp=step(2.,mod(floor(p.x)+floor(p.y),4.));
      float ridge=mix(fibre.x,fibre.y,warp)-.61;
      roughnessFactor+=closeView*(.056*micro+.086*ridge*resolved)+.092*soil;
      stampHeight+=closeView*(.000196*ridge*resolved+.00009*micro);
      diffuseColor.rgb*=1.-.16*soil;
    }else{
      // Fired insulators have a satin glaze, throat tiles a porous face.
      float porous=step(6.5,stockId);
      roughnessFactor+=closeView*(micro*mix(.078,.224,porous)+film*.057)+.16*soil;
      diffuseColor.rgb*=1.-soil*mix(.27,.41,porous);
      stampHeight+=closeView*micro*mix(.000076,.00038,porous);
    }
    roughnessFactor=clamp(roughnessFactor,.185,.89);
  }
`;
