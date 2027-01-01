import type { Object3D } from 'three';
import type { Pass } from 'three/addons/postprocessing/Pass.js';

/**
 * GTAO replaces mesh materials with a normal shader. Effect planes lose
 * their placement, opacity and sometimes even their normals in this pass.
 * Hide them only while drawing occlusion, keeping the colour pass intact.
 * Terrain can change after the pass is installed. Resolve the current
 * scene's cutouts at draw time instead of retaining a previous map.
 */
export function excludeFromAO(pass: Pick<Pass, 'render'> | null, ...effects: (Object3D | (() => Object3D | undefined))[]): void {
  if (!pass) return;
  const draw = pass.render.bind(pass);
  const hidden: Object3D[] = [];
  pass.render = (renderer, write, read, dt, mask) => {
    try {
      for (const entry of effects) {
        const effect = typeof entry === 'function' ? entry() : entry;
        if (!effect?.visible) continue;
        effect.visible = false;
        hidden.push(effect);
      }
      draw(renderer, write, read, dt, mask);
    } finally {
      for (const effect of hidden) effect.visible = true;
      hidden.length = 0;
    }
  };
}
