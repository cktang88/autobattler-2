// Browser side of roster.cjs. The scout pass picks a real discharge. Replay
// identical ticks in both views, moving the camera only, never the models.
import { DefaultLoadingManager, Matrix4, Vector3, Box3, Triangle, Ray } from 'three';
import { DT } from '../../src/shared/sim/types.ts';
import { FieldView3D } from '../../src/client/render3d/FieldView3D.ts';
import { MAPS } from '../../src/client/render/ground.ts';
import { loadSurfaceTextures, surfaceDetailReady } from '../../src/client/proto3d/surface3d.ts';
import { reliefReady } from '../../src/client/proto3d/terrain3d.ts';
import { engagement, ids } from './roster-drill.js';

const canvas = document.querySelector('canvas');
let loading = false;
DefaultLoadingManager.onStart = () => { loading = true; };
DefaultLoadingManager.onLoad = () => { loading = false; };
const view = new FieldView3D(canvas, 0, {interactive:false});
const { cam, camera } = view;
view.muted = true;
view.shakeScale = 0;
view.fit(true);
const render = view.render.bind(view), place = view.placeCamera.bind(view);
const duelYaw = .165;
let lift = 0, below = false;
// Follow a jet at its actual flight altitude. Keep the battle perspective
// and focus height consistent across camera placement and shadow passes.
view.placeCamera = () => {
  view.camAt[0] = NaN;
  if (below) {
    // Aim above the horizon so fans, the near wing and open bay doors
    // do not hide the store through the whole release.
    view.lensHeight=lift;
    view.minTakePitch=-.21;
    view.lowTake=1;
  }
  place();
  if (!below) camera.position.y += lift;
  camera.updateMatrixWorld();
};
// The tactical camera normally aims at the board. In this overhead
// inspection we have raised the camera by the height of the subject.
// Keep the deck in the same atmospheric band throughout a climb.
const sync=view.syncCamera.bind(view);
view.syncCamera=()=>{
  sync();
  const fog=view.scene.fog;
  if(!view.tiltOn && fog && lift>0) {
    fog.near+=lift;
    fog.far+=lift;
  }
};
window.prepare = map => {
  const theme = MAPS.find(m=>m.id===map);
  if (!theme) throw Error('Unknown map ' + map);
  view.setMap(theme);
  loadSurfaceTextures();
  return ids;
};
window.ready = () => !loading && surfaceDetailReady() && reliefReady(view.mapTheme.id) &&
  (!view.mapTheme.baked || view.terrain.ground.name === 'field');

function bounds(rig) {
  const vp = new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const box = new Box3(), p = new Vector3(), m = new Matrix4();
  rig.tpl.meshes.forEach((mesh,i) => {
    if (rig.tpl.isBlob[i] || mesh.material.transparent) return;
    rig.meshMatrix(i,m);
    m.premultiply(vp);
    const pos = mesh.geometry.attributes.position;
    for (let k=0; k<pos.count; k++) box.expandByPoint(p.fromBufferAttribute(pos,k).applyMatrix4(m));
  });
  return box;
}

// Measure the posed vehicle, including its moving barrels, in clip space.
// Hold framing during recoil. Refitting on every shot hides the kick.
function frame(rig,fill,opponent,leadX=0) {
  const origin = rig.root.position.clone();
  const center = origin.clone();
  center.y += rig.midY;
  let k = cam.vh / (Math.max(rig.L,rig.W,rig.height)*1.5);
  if (opponent) {
    // A small attacker can pass close to a much larger target. Start outside
    // both bodies so perspective division cannot send the fit behind the lens.
    const other = opponent.root.position.clone();
    other.y += opponent.midY;
    // A turning fighter may be pointing across the exchange. Look across
    // the shot itself so the larger vehicle cannot hide the shooter.
    cam.yaw = cam.tyaw = Math.atan2(other.z-center.z,other.x-center.x) + Math.PI + duelYaw;
    const span = center.distanceTo(other) + 2*Math.max(rig.radius,opponent.radius);
    center.lerp(other,.5);
    k = Math.min(k, cam.vh / span);
  }
  for (let i=0; i<5; i++) {
    lift = center.y;
    view.camAt[0] = NaN;
    cam.setTarget(center.x,center.z,k,true);
    view.placeCamera();
    const box = bounds(rig);
    if (opponent) box.union(bounds(opponent));
    if (box.isEmpty()) throw Error('Empty projection');
    const mid = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    const dx = .5*cam.vw*(mid.x-leadX)/cam.k, dy = .5*cam.vh*mid.y/cam.k;
    center.add(new Vector3(dx,dy,0).applyQuaternion(camera.quaternion));
    k = cam.k * fill * 2 / Math.max(size.x,size.y);
  }
  return {offset:center.sub(origin), k};
}

// Log actual emitter and submitted initial projectile samples. Agreement
// here alone cannot certify a centered bore. Check the paired images too.
function launches(b,rig) {
  const list=[];
  for (const p of b.projectiles) {
    if (p.src!==0 || p.bomblet) continue;
    const r = view.projRec.get(p.id);
    if (!r || r.born!==view.time) continue;
    const head = new Vector3(r.px,r.lastH,r.py);
    const tip = new Vector3(), axis = new Vector3();
    let nearest;
    for (let tube=0; tube<rig.muzzleCount(p.mount); tube++) {
      rig.muzzleWorld(p.mount,tip,tube);
      const error = head.distanceTo(tip);
      if (nearest && error>=nearest.error) continue;
      const alignment = rig.muzzleDir(p.mount,axis,tube).dot(new Vector3(r.dx,r.dy,r.dz));
      nearest = {tube,error,alignment,pitch:Math.asin(axis.y)*180/Math.PI,tip:tip.toArray(),head:head.toArray()};
    }
    list.push({gun:p.moduleId,mount:p.mount,...nearest});
  }
  return list;
}

// Inspect submitted buffers and compare the active optical path with the
// live rig, including intervening frames where there was no damage event.
function cutterSample(unit,rig,mount) {
  const m=unit.mounts[mount];
  if(m?.moduleId!=='annihilator')return;
  const g=view.fx.channels.mesh.geometry;
  const attr=name=>g.getAttribute(name);
  const source=new Vector3(), tip=new Vector3(), normal=new Vector3(), end=new Vector3();
  const beams=[];
  for(let i=0;i<g.instanceCount;i++){
    if(view.fx.channels.active[i]?.options.key!==unit.id*16+mount)continue;
    source.fromBufferAttribute(attr('iA'),i);
    end.fromBufferAttribute(attr('iB'),i);
    rig.muzzleWorld(mount,tip,0);
    rig.muzzleDir(mount,normal,0);
    const axis=end.clone().sub(source).normalize();
    beams.push({origin:source.toArray(),contact:end.toArray(),alignment:axis.dot(normal),
      error:tip.distanceTo(source),power:attr('iPower').getX(i),age:attr('iPhase').getX(i),
      gain:attr('iDrive').getX(i),seed:attr('iPhase').getY(i)});
  }
  return {lock:m.focus,target:m.target,beams};
}

// Inspect actual posed triangles at the tool marker. Small tools can
// reach the track or the moving blade before they reach the hull tub.
// Only runs in this offline drill, never in the battle render loop.
function meleeSample(rig,mount,other) {
  const wrist=rig.turrets[mount];
  if (!wrist?.thrust || !other) return;
  const tip=rig.muzzleWorld(mount,new Vector3());
  if(!tip)return;
  let gap=Infinity, depth=Infinity, part, first;
  const direction=rig.muzzleDir(mount,new Vector3());
  const probe=new Ray(tip.clone().addScaledVector(direction,-1.7),direction);
  const world=new Matrix4(), p=new Vector3(), triangle=new Triangle(), nearest=new Vector3();
  other.tpl.meshes.forEach((mesh,i)=>{
    if (other.tpl.isBlob[i] || mesh.material.transparent) return;
    other.meshMatrix(i,world);
    const {position}=mesh.geometry.attributes, indices=mesh.geometry.index;
    const count=indices?.count??position.count;
    const read=(v,j)=>v.fromBufferAttribute(position,indices ? indices.getX(j) : j).applyMatrix4(world);
    for(let j=0;j<count;j+=3){
      read(triangle.a,j);
      read(triangle.b,j+1);
      read(triangle.c,j+2);
      if(probe.intersectTriangle(triangle.a,triangle.b,triangle.c,false,p)){
        const distance=probe.origin.distanceTo(p)-1.7;
        if(distance < depth){ depth=distance; first=mesh.name; }
      }
      triangle.closestPointToPoint(tip,p);
      const d=p.distanceToSquared(tip);
      if(d<gap) { gap=d; part=mesh.name; nearest.copy(p); }
    }
  });
  return {tip:tip.toArray(),part,depth,first,nearest:nearest.toArray(),gap:Math.sqrt(gap),stroke:wrist.recoil.position.x,
    pitch:wrist.pitch.rotation.z,grip:wrist.bite ? wrist.action.rotation.z : undefined};
}

window.film = ({key, team, seed, frames, sub=1, angle, quality, poseOnly, after=0, zoom=1, separation=0}) => {
  const {fight, design, target, primary, tick, angle:facing} = engagement(key,team,seed,separation);
  let state = seed;
  Math.random = () => ((state = (Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const b = fight(), a = b.units[0];
  const top = angle==='top', tactical = angle==='tactical';
  const lead = Math.min(tick-1, Math.floor(frames/2) - after);
  const output = [];
  view.reset(b);
  view.quality = quality;
  view.time = 0;
  view.setTilt(!top);
  view.setDirector(true);
  view.director.shot = () => null; // use a tracked lens with normal HUD suppression
  // These inspection lenses can zoom past the normal limit for a 1-cell scout.
  cam.maxK = 1800;
  // Leave enough lead for both stages of the Outrider's hydraulic throw.
  const runner = design.chassis==='arachnid';
  const cutter = runner && ['plasmablade','chainsaw'].includes(design.mounts[primary]);
  const ram = design.chassis==='crab' && ['hammer','claw','drill'].includes(design.mounts[primary]);
  const fill = design.chassis==='mantis' ? .64 : ram ? design.mounts[primary]==='hammer' ? .535 : .63 : cutter ? .545 : runner && !top ? .67 : .775;
  // Looking across Citadel's two staggered stations projects the forward
  // muzzle over the opposite turret. Expose the active tube and the gap.
  const close = design.chassis==='citadel' ? -.29 : design.chassis==='mantis' ? -.33 : .58;
  // Reserve ~7% of the frame ahead of a forward cannon for propellant
  // escaping past the muzzle brake. Keep the view fixed during recoil.
  const leadX = angle==='close' && ['cannon75','cannon','twin120'].includes(design.mounts[primary]) ? .135 : 0;
  below=angle==='belly';
  const rotation = {top:0, duel:duelYaw, close, rear:-.61, side:0, belly:.28};
  const yaw = tactical ? Math.PI*team : facing + Math.PI + rotation[angle];
  cam.yaw = cam.tyaw = yaw;
  lift=0;
  let tracking;
  // A clip starting at the first tick has no warm-up. Fit the camera
  // on the spawn pose so the first shot already uses the right LOD.
  const first = lead === tick-1 ? -tick : 1-tick;
  for (let i=first; i<frames-lead; i++) {
    // Let the dying target and tracers finish in real time after the
    // final simulation step. Never enqueue the final hit a second time.
    const advancing=i!==-tick && !b.done;
    // The draw interpolates the preceding snapshot. Track the previous
    // simulation point for culling, then the actual rig for projection.
    const x = a.x, y = a.y;
    if (advancing) b.step();
    if (i < Math.min(-20,-lead-20)) continue;
    if (tracking) cam.setTarget(x+tracking.offset.x,y+tracking.offset.z,tracking.k,true);
    else view.focusOn(x,y,4,true);
    // Fit one tick before saving, since poseUnit chooses a geometry level
    // before render(). A last-minute zoom would record a distant scout
    // mesh for exactly one frame, even though its projected size is large.
    view.render = i < -lead-1 ? () => view.layer.flush() : units => {
      const rig = view.bu.get(0)?.rig;
      if (!rig) throw Error(key+' is missing at '+b.tick);
      // Fit the first visible pose once. At 40/60 Hz a rotor can turn
      // through a large part of its arc before the same tick ends.
      // Re-fitting there zooms the entire vehicle on the second frame.
      if (!tracking || (i === -lead && !output.length)) {
        // Fit both ends of a real discharge once. Holding this lens
        // exposes beam jitter and any jump between a tracer and its hit.
        const opponent = angle==='duel' ? view.bu.get(1)?.rig : undefined;
        if (angle==='duel' && !opponent) throw Error(key+' target left before the duel');
        tracking = tactical ? {
          offset:new Vector3(0,rig.midY,0),
          k:Math.min(19,cam.vh*.64/Math.max(rig.L,rig.W,rig.height)),
        } : frame(rig,(opponent ? .844 : below ? .6 : fill)*zoom,opponent,leadX);
      }
      const at = rig.root.position;
      lift = at.y + tracking.offset.y;
      cam.setTarget(at.x+tracking.offset.x,at.z+tracking.offset.z,tracking.k,true);
      if (poseOnly || i < -lead) { view.syncCamera(); view.layer.flush(); }
      else render(units);
    };
    if (i===-tick) { view.drawBattle(b,0); continue; }
    if (advancing) view.pushEvents(b.events);
    for(let sample=0; sample<sub; sample++) {
      view.drawBattle(b,DT/sub);
      if (i < -lead) continue;
      const actor = view.bu.get(0);
      if (!actor?.posed) throw Error(key+' lost at '+b.tick);
      const {rig} = actor;
      const shot = sample || !advancing ? [] : b.events.filter(e=>e.t==='fire' && e.unit===0).map(e=>({
        gun:e.moduleId,mount:e.mount,blocked:rig.blocked(e.mount),
      }));
      const box = bounds(rig);
      const extent = [box.min.x,box.min.y,box.max.x,box.max.y].map(v=>+v.toFixed(3));
      // Remove local grade and heading before measuring sprung mass motion.
      const pose=new Matrix4().copy(rig.root.matrix).invert().multiply(rig.flightMatrix).elements;
      const pitch=Math.atan2(pose[1],Math.hypot(pose[0],pose[2]));
      const withheld = b.projectiles.filter(p=>p.src===0 && view.withheld?.has(p.id)).map(p=>p.id);
      output.push({tick:b.tick,offset:i+sample/sub,x:a.x,y:a.y,pitch,shot,launches:launches(b,rig),withheld,extent,
        cutter:cutterSample(a,rig,primary),targetHp:b.units[1].hp,
        tool:meleeSample(rig,primary,view.bu.get(1)?.rig),
        clipped:box.min.z < -1 || box.max.z > 1, pixelsPerCell:cam.k, formation:rig.inFormation,
        triangles:poseOnly ? undefined : view.stats.triangles,image:poseOnly ? undefined : canvas.toDataURL('image/jpeg',.95)});
    }
  }
  if (lead >= 0 && !output[lead*sub].shot.some(e=>e.mount===primary)) throw Error(key+' discharge replay mismatch');
  return {design,target,map:view.mapTheme.id,seed,team,angle,quality,zoom,tick,lead:lead*sub,fps:sub/DT,frames:output};
};
