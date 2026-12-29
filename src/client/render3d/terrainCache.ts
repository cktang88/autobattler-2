import * as T from 'three';
import { reliefRevision } from '../proto3d/terrain3d.ts';
import { SHAKE_MAX_PX } from './shake3d.ts';

const pad = SHAKE_MAX_PX + 1;

// On the shadowless path, cache the solid terrain and its real depth when
// the view holds still. Reapply fog after tone mapping, as in a direct draw.
// Overscan lets the live scene and the ground share the same shake offset.
export class TerrainCache {
  private target = new T.WebGLRenderTarget(1, 1, {
    colorSpace: T.SRGBColorSpace, depthTexture: new T.DepthTexture(1, 1), minFilter:T.NearestFilter, magFilter:T.NearestFilter,
  });
  private fixed = new T.PerspectiveCamera();
  private clip = new T.Matrix4();
  private previous = new T.Matrix4();
  private size = new T.Vector2();
  private last?: T.Group;
  private valid = false;
  private revision = -1;
  private quad = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    lights:true,
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.lights),
      screen:{value:new T.Vector2()},
      image: {value:this.target.texture}, depth: {value:this.target.depthTexture},
      offset: {value:new T.Vector2()}, range: {value:new T.Vector4()}, haze: {value:new T.Color()},
    },
    fragmentShader: `
      uniform sampler2D image, depth;
      uniform vec2 offset, screen;
      #if NUM_POINT_LIGHTS > 0
        struct PointLight { vec3 position; vec3 color; float distance; float decay; };
        uniform PointLight pointLights[NUM_POINT_LIGHTS];
        uniform mat4 projectionMatrix;
      #endif
      uniform vec4 range;
      uniform vec3 haze;
      void main() {
        ivec2 pixel = ivec2(gl_FragCoord.xy + offset);
        float z = texelFetch(depth,pixel,0).x;
        if (z>=1.) discard;
        gl_FragDepth = z;
        gl_FragColor = texelFetch(image,pixel,0);
        float d = range.y / (range.x - z);
        // Dynamic lights were excluded from the stored terrain. Rebuild
        // the view-space fragment and apply the current burst of light.
        #if NUM_POINT_LIGHTS > 0
          vec2 xy = (gl_FragCoord.xy * screen - 1. + projectionMatrix[2].xy)
                    / vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
          vec3 pos = d * vec3(xy,-1.);
          for (int i=0;i<NUM_POINT_LIGHTS;i++) {
            vec3 v = pointLights[i].position - pos;
            float dist2 = max(.08, dot(v,v));
            float reach = pointLights[i].distance;
            float f = max(0., 1.-dist2/max(.001,reach*reach));
            gl_FragColor.rgb += pointLights[i].color * (.034 * f*f / dist2);
          }
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb,haze,smoothstep(range.z,range.w,d));
      }
    `,
    vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
  }));

  constructor() {
    this.quad.frustumCulled = false;
    this.quad.renderOrder = -10000;
  }

  draw(r:T.WebGLRenderer, scene:T.Scene, camera:T.PerspectiveCamera, terrain:T.Group) {
    const target = this.target, fixed = this.fixed, fog = scene.fog;
    const {x,y} = r.getDrawingBufferSize(this.size);
    const w=x+2*pad, h=y+2*pad;
    const uniforms = this.quad.material.uniforms;
    const p = camera.projectionMatrix.elements;
    uniforms.screen.value.set(2/x,2/y);
    uniforms.offset.value.set(pad+Math.round(p[8]*x*.5),pad+Math.round(p[9]*y*.5));
    fixed.copy(camera,false);
    const m = fixed.projectionMatrix.elements;
    m[8]=m[9]=0;
    m[0]*=x/w;
    m[5]*=y/h;
    fixed.projectionMatrixInverse.copy(fixed.projectionMatrix).invert();
    this.clip.multiplyMatrices(fixed.projectionMatrix,fixed.matrixWorldInverse);
    if (!(fog instanceof T.Fog) || this.last !== terrain || !this.previous.equals(this.clip)
        || target.width !== w || target.height !== h) {
      this.last = terrain;
      this.previous.copy(this.clip);
      this.valid = false;
      target.setSize(w,h);
      // During pans and tracking, skip the cache entirely.
      r.render(scene,camera);
      return;
    }
    const water = terrain.children.find(o=>o.name==='tide');
    const k = camera.far/(camera.far-camera.near);
    uniforms.range.value.set(k,k*camera.near,fog.near,fog.far);
    uniforms.haze.value.copy(fog.color).convertLinearToSRGB();
    if (!this.valid || this.revision !== reliefRevision) {
      const hidden = scene.children.filter(o=>o.visible && o!==terrain && !(o instanceof T.Light));
      if (water?.visible) hidden.push(water);
      for (const o of hidden) o.visible = false;
      const near = fog.near, far = fog.far;
      try {
        fog.near=camera.far;
        fog.far=camera.far+1;
        r.setRenderTarget(target);
        r.render(scene,fixed);
        this.valid = true;
        this.revision = reliefRevision;
      } finally {
        fog.near=near;
        fog.far=far;
        r.setRenderTarget(null);
        for (const o of hidden) o.visible = true;
      }
    }
    const cached = terrain.children.filter(o=>o.visible && o!==water);
    for (const o of cached) o.visible=false;
    scene.add(this.quad);
    try {
      r.render(scene,camera);
    } finally {
      scene.remove(this.quad);
      for (const o of cached) o.visible=true;
    }
  }

  dispose() {
    this.last = undefined;
    this.quad.geometry.dispose();
    this.quad.material.dispose();
    this.target.dispose();
  }
}
