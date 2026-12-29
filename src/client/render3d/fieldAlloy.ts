import { ShaderMaterial, UniformsLib, UniformsUtils } from 'three';

// Shadowless recovery mode only. At a few pixels per plate it is cheaper
// to light each vertex than sample the studio environment per fragment.
// The light uniforms are Three's view-space cache, including FX flashes.
export const fieldAlloy = new ShaderMaterial({
  lights: true,
  fog: true,
  defines: { FIELD_COAT: 1 },
  uniforms: UniformsUtils.merge([UniformsLib.lights, UniformsLib.fog]),
  vertexShader: /* glsl */ `
    #include <common>
    #include <fog_pars_vertex>
    attribute vec3 alloy;
    varying vec3 radiance;
    #if NUM_DIR_LIGHTS > 0
      struct DirectionalLight { vec3 direction; vec3 color; };
      uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];
    #endif
    #if NUM_POINT_LIGHTS > 0
      struct PointLight { vec3 position; vec3 color; float distance; float decay; };
      uniform PointLight pointLights[NUM_POINT_LIGHTS];
    #endif
    void main() {
      vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position,1.);
      mat3 basis = mat3(instanceMatrix);
      vec3 n = normalize(normalMatrix * basis * (normal/max(vec3(.00001),
        vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])))));
      vec3 eye = normalize(-mvPosition.xyz);
      vec3 base = alloy * instanceColor;
      float metal = min(.92,uv.y);
      float sky = .5 + .5 * dot(n,vec3(viewMatrix[1]));
      radiance = alloy*.336 + base*(max(0.,uv.y-1.) + .16 + sky*.36);
      vec3 diffuse = base * (.3183*(1.-metal));
      vec3 spec = mix(vec3(.04),base,metal);
      #if NUM_DIR_LIGHTS > 0
      for (int i=0;i<NUM_DIR_LIGHTS;i++) {
        vec3 l = directionalLights[i].direction;
        float nl = max(0., dot(n,l));
        float nh = max(0., dot(n,normalize(eye+l)));
        float glint = pow(nh, mix(88.,9.,uv.x));
        radiance += directionalLights[i].color * nl * (diffuse + spec*glint*.88);
      }
      #endif
      #if NUM_POINT_LIGHTS > 0
      for (int i=0;i<NUM_POINT_LIGHTS;i++) {
        vec3 v = pointLights[i].position - mvPosition.xyz;
        float d2 = max(.015,dot(v,v));
        float reach = pointLights[i].distance;
        float rim = max(0.,1.-d2/max(.001,reach*reach));
        radiance += pointLights[i].color*diffuse*rim*rim*max(0.,dot(n,v))*inversesqrt(d2)/d2;
      }
      #endif
      #include <fog_vertex>
      gl_Position = projectionMatrix * mvPosition;
    }`,
  fragmentShader: /* glsl */ `
    #include <fog_pars_fragment>
    varying vec3 radiance;
    void main() {
      gl_FragColor = vec4(radiance,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`
});
