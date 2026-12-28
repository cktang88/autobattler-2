// Garage turntable. Radial joints, inset guides and painted index marks are
// shaded on one receiving plane so there is no depth fighting at range zoom.
import * as THREE from 'three';

export function serviceDeck() {
  const radius = { value: 2 };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.66, metalness: 0.24 });
  material.onBeforeCompile = shader => {
    shader.uniforms.deckRadius = radius;
    shader.vertexShader = 'varying vec2 deckXZ;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ndeckXZ = position.xz;');
    shader.fragmentShader = 'varying vec2 deckXZ; uniform float deckRadius;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', /* glsl */ `
        vec2 p = deckXZ / deckRadius;
        float r = length(p);
        float a = atan(p.y, p.x + 0.000001) / 6.2831853;
        float px = max(0.0001, length(fwidth(p)) * 0.54);
        float turn = 1.0 - smoothstep(1.0 - px, 1.0 + px, r);
        float ring = min(abs(r - 0.85), abs(r - 0.966));
        float radial = abs(fract(a * 16.0 + 0.5) - 0.5) * r * 0.39;
        float cuts = min(ring, max(radial, 0.54 - r));
        float seam = 1.0 - smoothstep(0.0, 0.0035 + px, cuts);
        float inner = 1.0 - smoothstep(0.0, 0.005 + px, abs(r - 0.54));
        float tick = (1.0 - smoothstep(0.0, 0.011 + px, abs(r - 0.925))) *
                     (1.0 - smoothstep(0.06, 0.14, abs(fract(a * 128.0) - 0.5)));
        float guide = (1.0 - smoothstep(0.002, 0.006 + px, abs(r - 0.87))) *
                      smoothstep(0.08, 0.11, abs(fract(a * 8.0) - 0.5));
        float scuff = sin(130.0 * r + sin(14.0 * p.y)) * 0.018;
        vec3 steel = mix(vec3(0.025, 0.036, 0.048), vec3(0.115, 0.142, 0.16), turn);
        steel *= 1.0 - 0.72 * seam - 0.34 * inner + scuff;
        steel *= 1.0 - 0.82 * smoothstep(0.89, 2.1, r);
        diffuseColor.rgb = mix(steel, vec3(0.44, 0.49, 0.50), tick * 0.58);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.68, 0.33, 0.065), guide);
      `)
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        float strip = (1.0 - smoothstep(0.003, 0.009 + px, abs(r - 0.987))) *
                      (1.0 - smoothstep(0.14, 0.15, abs(fract(a * 8.0) - 0.5)));
        totalEmissiveRadiance += vec3(0.44, 0.92, 1.45) * strip;
      `);
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  return { mesh, radius };
}
