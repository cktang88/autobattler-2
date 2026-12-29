import type { BattleView } from './view.ts';
import type { Side } from '../../shared/types.ts';

type Ctor3D = new (canvas: HTMLCanvasElement, side: Side, opts?: { interactive?: boolean }) => BattleView;
let ctor3d: Ctor3D | null = null;
let loading: Promise<void> | null = null;

let webglOk: boolean | null = null;
/** Whether WebGL works here. Probed once: each probe holds a real GL context until garbage collection, and the menu,
 *  garage and settings ask on every visit, so uncached probes piled up towards the browser's context limit (where the
 *  oldest live context, e.g. the battlefield's, gets dropped). The probe context is released right away. */
export function webglAvailable(): boolean {
  if (webglOk !== null) return webglOk;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    webglOk = !!gl;
    try { gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* ignore */ }
  } catch { webglOk = false; }
  return webglOk;
}

export class WebGLUnavailable extends Error {
  constructor() { super('The battlefield requires WebGL 2. Enable hardware acceleration and reload.'); }
}

export function preload3d(): Promise<void> {
  if (!webglAvailable()) return Promise.reject(new WebGLUnavailable());
  loading ??= import('../render3d/FieldView3D.ts').then((m) => {
    ctor3d = m.FieldView3D;
    m.preloadBakedMaps();
  }).catch((error) => { loading = null; throw error; });
  return loading;
}

export function makeView(canvas: HTMLCanvasElement, side: Side, opts?: { interactive?: boolean }): BattleView {
  if (!ctor3d) throw new Error('Load the battlefield before creating a view.');
  try { return new ctor3d(canvas, side, opts); }
  catch (error) {
    // A successful probe does not guarantee a free context later.
    if (!canvas.getContext('webgl2')) throw new WebGLUnavailable();
    throw error;
  }
}
