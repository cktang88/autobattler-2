// Exercise the game simulation, its own deployment logic, event queue and
// production renderer. No hand-placed projectiles or units.
import { smartDeploy } from '../../src/shared/smartdeploy.ts';
import { STARTER_DESIGNS as designs } from '../../src/shared/starters.ts';
import { Battle } from '../../src/shared/sim/battle.ts';
import { DT } from '../../src/shared/sim/types.ts';
import { FieldView3D } from '../../src/client/render3d/FieldView3D.ts';
import { MAPS } from '../../src/client/render/ground.ts';

const canvas = document.querySelector('canvas');
const view = new FieldView3D(canvas, 0);
view.quality = 0;
view.muted = true;
const army = () => ({
  designs,
  units: smartDeploy([...designs.slice(0, 11).map(d => ({ d, n: 5 })), ...designs.slice(-3).map(d => ({ d, n: 1 }))]),
});
let battle;
window.prepare = (map, seed, tick) => {
  const theme = MAPS.find(m => m.id === map);
  if (!theme) throw Error('Unknown battlefield ' + map);
  view.setMap(theme);
  battle = new Battle({ seed, sides: [army(), army()] });
  for (let i = 0; i < tick && !battle.done; i++) battle.step();
  return battle.units.length;
};
window.ready = () => !view.mapTheme.baked || view.terrain.ground.name === 'field';
window.capture = zoom => {
  if (zoom === 'director') view.setDirector(true);
  else if (zoom) view.focusOn(zoom > 5 ? 43 : 48, zoom > 5 ? 59 : 46, zoom, true);
  battle.step();
  view.pushEvents(battle.events);
  const gl = view.renderer.getContext();
  const start = performance.now();
  view.drawBattle(battle, DT);
  // Force completion before stopping the clock. Exclude simulation, JPEG
  // encode and filesystem time. This measures serialized cost, not live FPS.
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const ms = performance.now() - start;
  const { calls, triangles } = view.stats;
  const stats = { tick: battle.tick, alive: battle.units.filter(u => u.alive).length, zoom: view.cam.k, ms, calls, triangles };
  return { stats, data: canvas.toDataURL('image/jpeg', .95) };
};
