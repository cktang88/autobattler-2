import { DefaultLoadingManager, Vector3 } from 'three';
import { obstruction } from '../../src/client/render3d/bore-clearance.ts';
import { MODULE_BY_ID } from '../../src/shared/parts.ts';
import { drill, ids } from './arc-drill.js';
import { DT } from '../../src/shared/sim/types.ts';
import { FieldView3D } from '../../src/client/render3d/FieldView3D.ts';
import { MAPS } from '../../src/client/render/ground.ts';

// The field mesh can be present while Three is still decoding its detail,
// strata and relief maps. Do not freeze the event loop to record the first
// battle until the textures have replaced their one-pixel fallbacks.
let loading = false;
DefaultLoadingManager.onStart = () => { loading = true; };
DefaultLoadingManager.onLoad = () => { loading = false; };
const canvas = document.querySelector('canvas');
const view = new FieldView3D(canvas, 0);
view.fit(true);
view.setMap(MAPS.find(m => m.id === 'bastion'));
view.muted = true;
view.quality = 1;
view.shakeScale = 0;
window.ready = () => !loading && (!view.mapTheme.baked || view.terrain.ground.name === 'field');
window.ids = ids;

// As in giants-scene, move the focus plane with the shooter and lift
// airborne shots off the ground without changing the underlying projection.
const place = view.placeCamera.bind(view), render = view.render.bind(view);
let lift = 0;
view.placeCamera = () => {
  view.camAt[0] = NaN;
  place();
  view.camera.position.y += lift;
  view.camera.updateMatrixWorld();
};

function review({id, seed, rear, poseOnly}, after) {
  const {fight, shot, ...study} = drill(id, seed, rear, after);
  const b = fight(), a = b.units[0], t = b.units[1];
  view.reset(b);
  const frames = [];
  const center = study.weapon ? study.tick : Math.max(1,study.tick - 4);
  let state = seed, yaw;
  Math.random = () => ((state = (Math.imul(1664525,state) + 1013904223) >>> 0) / 4294967296);
  const size = Math.max(a.stats.fw, a.stats.fh);
  // Fitted footprint and the visible hull differ significantly for a train,
  // a compact aircraft or a full-height walker.
  const zoom = ({ interceptor:70, strikejet:38, centipede:14, scout:68, warlord:14, drone:77, raider:60 })[id] ?? Math.min(60, 84 / size);
  const angle = ({arachne:.12, monolith:.43, lance:.44, raider:-.03, centipede:-.03, carrier:.53, strider:.24})[id] ?? -.46;
  const burst = MODULE_BY_ID.get(study.weapon)?.burst ?? 1;
  const follow = Math.max(3,(burst-1)*(burst>=8 ? 1 : 2)+1);
  for (let tick = 1; tick <= center+follow && !b.done; tick++) {
    const offset = tick-center;
    b.step();
    if (offset < -18) continue;
    const save = [-1,0,1,3].includes(offset) || shot(b).length > 0 || (burst>1 && offset>=0);
    view.render = save && !poseOnly ? render : () => view.layer.flush();
    const rig = view.bu.get(0)?.rig;
    if (rig) lift = rig.root.position.y + rig.midY;
    else lift = a.flying ? 1.7 + size*.46 : size*.25;
    const aim = Math.atan2(t.y-a.y,t.x-a.x);
    if (offset <= -1 || yaw === undefined) yaw = aim + angle;
    view.cam.yaw = view.cam.tyaw = yaw;
    view.focusOn(a.x+size*.17*Math.cos(yaw),a.y+size*.17*Math.sin(yaw),zoom,true);
    view.pushEvents(b.events);
    view.drawBattle(b, DT);
    if (!save) continue;
    // Inspect the submitted post-suspension matrices rather than just the
    // discharge position. A flash in open air can hide a buried breech.
    const actor = view.bu.get(0), finalRig = actor?.rig;
    const fired = shot(b).map(e => {
      const line = actor?.fireLines?.[e.mount];
      const gun = finalRig?.turrets[e.mount];
      const result = {weapon:e.moduleId, mount:e.mount, blocked:finalRig?.blocked(e.mount)};
      if (!gun?.muzzles.length && MODULE_BY_ID.get(e.moduleId)?.projectile !== 'melee') throw Error(id+' missing gun');
      if (MODULE_BY_ID.get(e.moduleId)?.projectile === 'melee') return result;
      const solids = finalRig.tpl.solids;
      const point = line?.point ?? new Vector3(e.aimX,0,e.aimY);
      const tube = line?.tube ?? view.lastBarrel.get(e.mount) ?? 0;
      result.obstruction = obstruction(solids,finalRig,finalRig.tpl.mountTurret[e.mount],gun,tube,point,!!line?.arc);
      return result;
    });
    const withheld = b.projectiles.filter(p=>p.src===0 && view.withheld?.has(p.id)).map(p=>p.id);
    frames.push({tick, offset, fired, withheld, triangles:view.stats.triangles,
      image:poseOnly ? undefined : canvas.toDataURL('image/jpeg',.95)});
  }
  return {study,frames};
}
// A rear contact can leave every station masked. Keep the first veto in
// the report, then follow the same fight to the next salvos after the turn.
window.review = args => {
  const rejected = [];
  let result;
  for (let i=0; i<4; i++) {
    const next = review(args, result ? result.study.tick+3 : 0);
    if (!next.study.weapon && result) break;
    result = next;
    const events = result.frames.flatMap(f => f.fired);
    if (!events.length || events.some(e => !e.blocked)) break;
    rejected.push({tick:result.study.tick, events});
  }
  return {...result,study:{...result.study,rejected}};
};
