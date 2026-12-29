import { measureExit } from './bore-probe.js';
// One second of actual combat centered on the first discharge. Run via
// scripts/3d/battle.cjs --giants [chassis ...] with Playwright installed.
import { Vector3 } from 'three';
import { smartDeploy } from '../../src/shared/smartdeploy.ts';
import { Battle } from '../../src/shared/sim/battle.ts';
import { DT } from '../../src/shared/sim/types.ts';
import { STARTER_DESIGNS } from '../../src/shared/starters.ts';
import { frameErrors } from '../../src/shared/frames.ts';
import { validateDesign } from '../../src/shared/stats.ts';
import { CHASSIS, CHASSIS_BY_ID } from '../../src/shared/parts.ts';
import { FieldView3D } from '../../src/client/render3d/FieldView3D.ts';
import { MAPS } from '../../src/client/render/ground.ts';

// Zoom, camera lift, mobility, primary and optional additional systems.
const rigs = {
  strategic: [22, 4.28, 'jet', 'cannon', null, 'bombs'],
  superfortress: [16, 4.8, 'jet', 'ac40', 'heavybomb'],
  carrier: [14, 2.6, 'gravlift', 'avenger', 'cannon'],
  dreadnought: [12, 2.9, 'gravlift', 'siegeplasma', 'cannon'],
  citadel: [8, 2.85, 'megatracks', 'doomsday', 'massdriver'],
  leviathan: [17, .95, 'megatracks', 'siege240', 'siege240'],
  goliath: [19, .95, 'megatracks', 'avenger', 'cannon'],
  titan: [9, 2.1, 'megatracks', 'annihilator', 'siegeplasma', 'cannon'],
  arachne: [8.4, 2.7, 'spider', 'annihilator', 'avenger'],
  broodmother: [14, 1.5, 'spider', 'siege240', 'cannon'],
  lance: [8.1, 2.97, 'titanlegs', 'massdriver', 'cannon'],
  monolith: [7.4, 3.59, 'titanlegs', 'avenger', 'cannon'],
};
// Optional detail studies, excluded from the full roster by default.
const studies = {
  // Run --giants matriarch to record the in-game director and featured fit.
  matriarch: ['broodmother', 0, 0, 'spider', 'siege240'],
  // Keep the pre-production biped for geometry regression tests only.
  legs: ['titan', 6.35, 5.45, 'titanlegs', 'massdriver', 'avenger'],
  foot: ['monolith', 18, 1.12, 'titanlegs', 'avenger', 'cannon'],
  flak: ['heavyheli', 27, 1.95, 'rotor', 'heavyflak', 'heavyflak'],
  bomb: ['deltawing', 36, 2.91, 'jet', 'clusterbombs'],
  jet: ['strikejet', 37, 2.87, 'jet', 'aamissile', 'aamissile'],
  rifle: ['warden', 34, .52, 'treads', 'hmg'],
  tank: ['warden', 34, .52, 'treads', 'cannon'],
};
const canvas = document.querySelector('canvas');
const view = new FieldView3D(canvas, 0);
view.fit(true);
view.muted = true;
view.quality = 1;
let lift;
const place = view.placeCamera.bind(view);
view.placeCamera = () => {
  // Move the lens and focus plane together for airborne subjects. Invalidate
  // the stored camera pose so a second call cannot accumulate the lift.
  view.camAt[0] = NaN;
  place();
  view.camera.position.y += lift;
  view.camera.updateMatrixWorld();
};
const render = view.render.bind(view);
window.ready = () => !view.mapTheme.baked || view.terrain.ground.name === 'field';
window.prepare = (map, seed, selected) => {
  view.setMap(MAPS.find(m => m.id === map));
  for (const ch of CHASSIS) {
    if (ch.size >= 4 && !rigs[ch.id]) throw Error('Missing Giant or Titan preset for ' + ch.id);
  }
  for (const id of selected) if (!Object.hasOwn(rigs, id) && !Object.hasOwn(studies, id)) throw Error('Unknown vehicle ' + id);
  return selected.length ? selected : Object.keys(rigs);
};

const army = (d, n) => ({ designs: [d], units: smartDeploy([{ d, n }]) });
const foe = STARTER_DESIGNS.find(d => d.name === 'Bulwark');
window.film = async (id, seed, quick = false, sub = 1) => {
  const [chassis, zoom, height, mobility, ...mounts] =
    studies[id] ?? [id, ...rigs[id]];
  while (mounts.length < CHASSIS_BY_ID.get(chassis).mounts.length) mounts.push(null);
  const design = { id, name: id, chassis, mobility, mounts };
  const errors = id === 'legs' ? validateDesign(design) : frameErrors(design);
  if (errors.length) throw Error(id + ' ' + errors.join(', '));
  const fight = () => new Battle({ seed, sides: [army(design, 1), army(id === 'jet' || id === 'flak' ? STARTER_DESIGNS.find(d => d.name === 'Hornet') : foe, 9)] });
  const fired = b => b.events.filter(e => e.t === 'fire' && e.unit === b.units[0].id).map(e => e.moduleId);
  const scout = fight();
  while (!scout.done && scout.tick < 1400) {
    scout.step();
    if (fired(scout).includes(mounts[0])) break;
  }
  if (!fired(scout).includes(mounts[0])) throw Error(id + ' never fired');
  const battle = fight(), a = battle.units[0];
  view.reset(battle);
  view.quality = 1;
  lift = height;
  const showcase = id === 'matriarch';
  view.setDirector(showcase, showcase);
  let state = 1823;
  Math.random = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
  const frames = [];
  // Hovering over the target during the four discharge samples is valid.
  // Check travel across the whole lead-in, including unrecorded pose steps.
  let origin, moved = false;
  const lead = quick ? 1 : 10;
  for (let i = 1 - scout.tick; i <= (quick ? 2 : 9); i++) {
    battle.step();
    if (i < -35) continue;
    origin ??= { x: a.x, y: a.y };
    moved ||= Math.hypot(a.x - origin.x, a.y - origin.y) > .01;
    // Prime locomotion, suspension and effect history before recording.
    view.render = i < -lead ? () => view.layer.flush() : render;
    if (!showcase) {
      view.cam.yaw = view.cam.tyaw = -2.15 + (i + 1) * .017;
      view.focusOn(a.x, a.y - (id === 'strategic' ? 1.05 : .4), zoom, true);
    }
    view.pushEvents(battle.events);
    for (let sample = 0; sample < sub; sample++) {
      view.drawBattle(battle, DT/sub);
      // The director crosses horizontal as it drops below the bearing.
      // Check the actual camera during the approach as well as the take.
      if (showcase && (!(view.camera.matrixWorld.elements[5] > 0) || !(view.camera.position.y > 0))) {
        throw Error(id + ' camera inverted or underground at tick ' + battle.tick);
      }
      if (i < -lead) continue;
      // Verify the actual submitted first sample against the moving rig. A
      // sim snapshot may already be several metres from the barrel at birth.
      const launches = [];
      for (const p of battle.projectiles) {
        if (p.src !== a.id || p.bomblet) continue;
        const r = view.projRec.get(p.id);
        if (!r || r.born !== view.time) continue;
        const rig = view.bu.get(p.src).rig;
        const tip = new Vector3(), axis = new Vector3();
        const head = new Vector3(r.px, r.lastH, r.py);
        let error = Infinity, alignment = 0;
        for (let tube = 0; tube < rig.muzzleCount(p.mount); tube++) {
          rig.muzzleWorld(p.mount, tip, tube);
          const distance = head.distanceTo(tip);
          if (distance >= error) continue;
          error = distance;
          alignment = rig.muzzleDir(p.mount, axis, tube).dot(new Vector3(r.dx, r.dy, r.dz));
        }
        if (error > .001) throw Error(id + ' ' + p.moduleId + ' missed muzzle by ' + error + ' cells');
        launches.push({ gun: p.moduleId, error, alignment });
      }
      const frame = { id, launches, tick: battle.tick, x: a.x, y: a.y, sample, shot: sample === 0 ? fired(battle) : [], tris: view.renderer.info.render.triangles };
      if (showcase) frame.bore = measureExit(view, a.id);
      await window.storeFrame(id, frames.length, canvas.toDataURL('image/jpeg', .95));
      frames.push(frame);
    }
  }
  if (showcase && (!frames[lead*sub]?.bore || !frames.some(f => f.bore?.gap > 0))) {
    throw Error('Missing shell emergence in Matriarch take');
  }
  if (!frames[lead*sub]?.shot.includes(mounts[0]) || !moved) {
    throw Error('No movement or mistimed fire for ' + id);
  }
  return frames;
};
