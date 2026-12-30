// Exercise the game simulation, its own deployment logic, event queue and
// production renderer. No hand-placed projectiles or units.
import { smartDeploy } from '../../src/shared/smartdeploy.ts';
import { STARTER_DESIGNS as designs } from '../../src/shared/starters.ts';
import { Battle } from '../../src/shared/sim/battle.ts';
import { DT } from '../../src/shared/sim/types.ts';
import { FieldView3D } from '../../src/client/render3d/FieldView3D.ts';
import { MAPS } from '../../src/client/render/ground.ts';
import { loadSurfaceTextures, surfaceDetailReady } from '../../src/client/proto3d/surface3d.ts';

const canvas = document.querySelector('canvas');
const view = new FieldView3D(canvas, 0);
view.quality = 0;
view.muted = true;
// Keep the 546-unit stress case stable when the player roster changes.
const stress = 'buzzsaw*5,torchbug*5,lancer*5,hunter*5,bulwark*5,tankbuster*5,skyguard*5,thunderhead*5,firestorm*5,hornet*5,strafer*5,juggernaut,warlord,thunderbird';
function army(lineup = stress) {
  const specs = lineup.split(',').map(block => {
    const [id, qty = '1', ...rest] = block.trim().split('*');
    const d = designs.find(d => d.id === 'starter-' + id), n = Number(qty);
    if (!d || !Number.isInteger(n) || n < 1 || n > 60 || rest.length) throw Error('Invalid formation entry: ' + block);
    return { d, n };
  });
  const units = smartDeploy(specs);
  if (units.length !== specs.reduce((sum, s) => sum + s.n, 0)) throw Error('Formation did not fit');
  return { designs, units };
}
const formationNames = new Set([
  'Bulwark', 'Missile Spire', 'Strafer', 'Firestorm', 'Thunderhead', 'Ironbreaker', 'Ironclad',
  'Gargantua', 'Voltrider', 'Skyguard', 'Hornet', 'Tankbuster', 'Lancer',
]);
const formationArmy = () => ({
  designs,
  units: smartDeploy(designs.filter(d => formationNames.has(d.name)).map(d => ({
    d, n: d.name === 'Gargantua' ? 1 : d.name === 'Missile Spire' ? 18 : 12,
  }))),
});
let battle, formation, focus, playing=false;
window.prepare = (map, seed, tick, bench, options) => {
  const {preroll, quality}=options;
  playing=preroll>0;
  focus=options.focus;
  view.quality=quality;
  if (playing) loadSurfaceTextures();
  formation = bench;
  if (formation) {
    view.fit(true);
  }
  if (formation || playing) {
    // Make cosmetic randomness repeatable inside this isolated page.
    let state = 1823;
    Math.random = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
  }
  const theme = MAPS.find(m => m.id === map);
  if (!theme) throw Error('Unknown battlefield ' + map);
  view.setMap(theme);
  const sides = formation ? [formationArmy(), formationArmy()] : options.armies ? options.armies.map(army) : [army(), army()];
  battle = new Battle({ seed, sides });
  for (let i = 0; i < tick-preroll && !battle.done; i++) battle.step();
  return battle.units.length;
};
window.ready = () => (!playing || surfaceDetailReady()) && (!view.mapTheme.baked || view.terrain.ground.name === 'field');
function frame(zoom) {
  if (formation) view.focusOn(48, 46, zoom, true);
  else if (zoom === 'director') view.setDirector(true);
  else if (zoom) {
    view.setDirector(false);
    const [x,y]=focus ?? (zoom>5 ? [43,59] : [48,46]);
    view.focusOn(x,y,zoom,true);
  }
}
// Run the production simulation, event queues, rigs and effects without
// rasterizing every lead-in tick. Leave capture timing free of this work.
window.roll = (zoom, ticks) => {
  frame(zoom);
  const render = view.render;
  view.render = () => { view.syncCamera(); view.layer.flush(view.camera); };
  try {
    for (let i=0; i<ticks && !battle.done; i++) {
      battle.step();
      view.pushEvents(battle.events);
      view.drawBattle(battle,DT);
    }
  } finally { view.render=render; }
};
window.capture = (zoom, warm = false, sample = 0, sub = 1) => {
  frame(zoom);
  if (!warm && !sample) { battle.step(); view.pushEvents(battle.events); }
  const gl = view.renderer.getContext();
  const start = performance.now();
  view.drawBattle(battle, DT/sub);
  // Force completion before stopping the clock. Exclude simulation, JPEG
  // encode and filesystem time. This measures serialized cost, not live FPS.
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  if (warm) return;
  const ms = performance.now() - start;
  const { calls, triangles, particles } = view.stats;
  const stats = { tick: battle.tick, alive: battle.units.filter(u => u.alive).length, zoom: formation ? zoom : view.cam.k, pxPerCell:view.cam.k, sample, ms, calls, triangles, particles };
  return { stats, data: canvas.toDataURL('image/jpeg', .95) };
};
