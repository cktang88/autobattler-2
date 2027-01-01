import { ShaderChunk } from 'three';

// Compare at two depths in the existing sun map. A caster high above
// the receiver scatters over a larger patch of ground. Subtract that
// same distant component from the narrow kernel before adding the soft
// one, so wheels under a passing aircraft keep their contact edges.
const filtered = 'defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( SHADOWMAP_TYPE_PCF )';
export const sunScale = `
  #if ${filtered}
    varying vec3 vWorldToSun;
  #endif
`;
export const readSun = `
  #if ${filtered}
    // Lengths of the affine rows convert metres independently on each
    // axis of the cropped orthographic projection (including depth).
    mat3 s = transpose(mat3(directionalShadowMatrix[0]));
    vWorldToSun = vec3(length(s[0]), length(s[1]), length(s[2]));
  #endif
`;
export const groundFilter = `
  #include <shadowmap_pars_fragment>
  #if ${filtered}
    float groundShadow(sampler2DShadow depthMap, vec2 size, float strength, float bias, float radius, vec4 pos) {
      // Once the entire penumbra is only two pixels wide, the regular
      // five-tap sample is already a good approximation.
      if(cameraPosition.y>34. || pos.z>pos.w || any(lessThan(pos.xy,vec2(0.))) || any(greaterThan(pos.xy,vec2(pos.w))))
        return getShadow(depthMap,size,strength,bias,radius,pos);
      vec3 p=pos.xyz/pos.w;
      p.z+=bias;
      float phi=interleavedGradientNoise(gl_FragCoord.xy)*PI2;
      float contact=0., shade=0.;
      // At the field sun angle this cuts the beam about 9 m above
      // ground. The wider samples only see towers, aircraft and torsos.
      float distant=p.z-3.84*vWorldToSun.z;
      for(int i=0;i<5;i++){
        vec2 uv=p.xy+vogelDiskSample(i,5,phi)*radius/size;
        contact+=texture(depthMap,vec3(uv,distant))-texture(depthMap,vec3(uv,p.z));
      }
      for(int j=0;j<9;j++){
        vec2 uv=p.xy+vogelDiskSample(j,9,phi)*.245*vWorldToSun.xy;
        shade+=1.-texture(depthMap,vec3(uv,distant));
      }
      float occlusion=contact*.2;
      float reach=1.-smoothstep(13.,34.,cameraPosition.y);
      float overcast=shade*(.78/9.);
      float soft=1.-strength*(occlusion+overcast*(1.-occlusion));
      if(reach>=1.) return soft;
      return mix(getShadow(depthMap,size,strength,bias,radius,pos),soft,reach);
    }
  #else
    #define groundShadow getShadow
  #endif
`;
// Only the directional visibility term changes. Keep punctual sources
// (including the short-lived charge and explosion lights) untouched.
export const groundLights = ShaderChunk.lights_fragment_begin.replace(
  /getShadow\(\s*directionalShadowMap/, 'groundShadow( directionalShadowMap'
);
