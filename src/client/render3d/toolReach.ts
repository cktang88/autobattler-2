import * as T from 'three';
import {toolStop} from './bore-clearance.ts';
import type { Rig } from './units-adapter.ts';
import type { Turret } from '../proto3d/weapons3d.ts';

const bounds = new WeakMap<Rig['tpl'],T.Box3>();
const inverse = new T.Quaternion(), direction = new T.Vector3();
type Point = {x:number; y:number};

// The envelope of a whole rig includes barrels and outriggers. A cutter
// needs the leading face of the chassis itself, at running-gear height.
// Cache one box per design from the template's existing hull bounds.
function hullBounds(tpl:Rig['tpl']) {
  let box = bounds.get(tpl);
  if (!box) {
    box = new T.Box3();
    const j = tpl.meshes.findIndex(m => m.name === 'hull');
    const raw = tpl.meshes[j]?.geometry.boundingBox;
    if (raw) box.copy(raw).applyMatrix4(tpl.nodes[tpl.meshNode[j]].rel);
    bounds.set(tpl,box);
  }
  return box;
}

export function fitToolStroke(attacker:Rig, mount:number, a:Point, other:Rig, b:Point) {
  const tool = attacker.turrets[mount];
  if (tool?.cutterDip === undefined) return;
  const box = hullBounds(other.tpl);
  if (box.isEmpty()) return;
  const d = direction.set(a.x-b.x,0,a.y-b.y).length();
  if (d < .001) return;
  const q = inverse.copy(other.root.quaternion).invert();
  direction.multiplyScalar(1/d).applyQuaternion(q);
  const {x,z} = direction, scale = other.root.scale.x;
  // The sloping prow recedes from the extreme bound at its lower edge.
  const fore = (x>0 ? box.max.x : -box.min.x) / Math.max(.001,Math.abs(x));
  const side = (z>0 ? box.max.z : -box.min.z) / Math.max(.001,Math.abs(z));
  const radius = Math.min(.85*fore,.94*side)*scale;
  // For a tall hull strike up into the belly. Between the two projecting
  // track horns a blade travels farther than the one meeting a track.
  const bottom = box.min.y*scale;
  // Keep a narrow Mantis spike below the curled top of a blade at
  // first contact. A saw still needs room under its larger guard.
  const spike=attacker.tpl.design.chassis==='mantis'&&!tool.spin;
  const height = T.MathUtils.clamp(bottom+(other.S>2 ? .435 : .14),spike ? .21 : .27,.815);
  const lateral = Math.abs(z*radius-x*tool.pitch.position.z*attacker.root.scale.x*.73);
  const center = 1-T.MathUtils.smoothstep(lateral/(box.max.z*scale),.3,.475);
  const setback = bottom < .22 && !other.tpl.walks ? center*radius*(other.S>2 ? .17 : .055) : 0;
  const saddle = tool.host === undefined ? tool : attacker.all[tool.host];
  // The live instancing transforms are flat. Use the sprung body's
  // rest height from the template, not the detached yaw node's parent.
  const base=tool.ramLimit ? attacker.tpl.unit.body.position.y : 0;
  // The breaker and prod can fold below their running angle to meet
  // the bottom of a sloped plate. The saw guard sets a shallower stop.
  const lowStop=spike?-.54:tool.cutterDip;
  setToolTravel(tool,attacker.root.scale.x,d-radius+setback+.03,height,base+saddle.yaw.position.y,lowStop);
}

// At the first strike a sprinter is still closing with its victim. Choose
// travel and elevation together or the longer stroke buries the teeth.
// Only the per-instance cycle changes. The hydraulic stops cap extension.
export function setToolTravel(tool:Turret,scale:number,reach:number,height:number,saddleY:number,lowStop?:number) {
  if (!tool.cycle || tool.cutterDip === undefined) return;
  const tip = tool.muzzles[0].position;
  const x = Math.max(0,reach/scale-tool.pitch.position.x-(tool.ramLimit ? tool.yaw.position.x : 0)) / Math.cos(tool.pitch.rotation.y);
  const y = height/scale-tool.pitch.position.y-saddleY-tip.y;
  const stroke = T.MathUtils.clamp(Math.hypot(x,y)-tip.x,.12,tool.ramLimit ?? 1.005);
  tool.cycle.stroke = -stroke;
  tool.cycle.contactPitch = Math.asin(T.MathUtils.clamp(y/(tip.x+stroke),Math.sin(lowStop ?? tool.cutterDip),Math.sin(.235)));
}


const from = new T.Vector3(), to = new T.Vector3(), contact = new T.Vector3();
/** At peak extension both interpolated poses are available. The deck
 * estimate chooses the incline. Now stop the slide against the actual
 * first surface, including rotating tracks and raised armor. This only
 * runs on a visible, close-up contact, never on each simulation tick. */
export function seatTool(attacker:Rig,mount:number,victim:Rig,closing=false,pressing=false) {
  const t=attacker.turrets[mount], cycle=t?.cycle;
  if(!t?.thrust || !cycle || cycle.stroke>=0 || attacker.frozen || victim.frozen) return;
  const tip=attacker.muzzleWorld(mount,contact);
  if(!tip)return;
  const scale=attacker.root.scale.x, dx=t.recoil.position.x;
  direction.setFromMatrixColumn(t.recoil.matrixWorld,0).normalize();
  const limit=t.ramLimit ?? (t.cutterDip!==undefined ? 1.005 : t.thrust*1.22);
  from.copy(tip).addScaledVector(direction,-(dx+.05)*scale);
  to.copy(tip).addScaledVector(direction,(limit-dx+.03)*scale);
  if(!toolStop(victim.tpl.solids,victim,from,to))return;
  const bite=t.spin?.022:.008;
  const travel=T.MathUtils.clamp(dx+(to.sub(tip).dot(direction)+bite)/scale,.009,limit);
  if (pressing) {
    // Withdraw through the remaining dwell if the two hulls close.
    // Preserve the release fraction. Do not stretch a returning wrist
    // towards a receding target or chase gaps between armor plates.
    if (travel >= dx-.002) return;
    cycle.stroke *= travel/dx;
    t.recoil.position.x=travel;
    attacker.update(0);
    return;
  }
  if(closing ? travel >= -cycle.stroke : Math.abs(dx-travel)<.002)return;
  // Keep the release continuous from the new stop. At a slow frame rate
  // the sample immediately after contact may already be recovering.
  cycle.stroke=-travel;
  if(!closing)t.recoil.position.x=travel;
  attacker.update(0);
}
