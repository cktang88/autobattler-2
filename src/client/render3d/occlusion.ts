import type { Object3D } from 'three';
import type { Pass } from 'three/addons/postprocessing/Pass.js';

/**
 * GTAO replaces mesh materials with a normal shader. Effect planes lose
 * their placement, opacity and sometimes even their normals in this pass.
 * Hide them only while drawing occlusion, keeping the colour pass intact.
 */
export function excludeFromAO(pass: Pick<Pass, 'render'> | null, ...effects: Object3D[]): void {
  if (!pass) return;
  const draw = pass.render.bind(pass);
  const hidden: Object3D[] = [];
  pass.render = (renderer, write, read, dt, mask) => {
    for (const effect of effects) if (effect.visible) {
      effect.visible = false;
      hidden.push(effect);
    }
    try {
      draw(renderer, write, read, dt, mask);
    } finally {
      for (const effect of hidden) effect.visible = true;
      hidden.length = 0;
    }
  };
}
