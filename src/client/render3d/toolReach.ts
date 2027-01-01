import * as T from 'three';
import {surfaceStop, toolStop} from './bore-clearance.ts';
import type { Rig } from './units-adapter.ts';
import type { Turret } from '../proto3d/weapons3d.ts';
import { ramCrown } from '../proto3d/foundry/impactCar.ts';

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
  // A walker carries its belly above the tool. Aim at the sole, a
  // little higher for a cutter working the deep toe cap on a giant.
  const frame=other.tpl.design.chassis;
  const narrowFeet=other.tpl.walks && (frame==='warlord' || frame==='scorpion');
  const feet=narrowFeet || (other.S>=4 && other.tpl.walks);
  // The broad glacis of a heavy tracked hull slopes away sharply. Aim
  // at its lower lip instead of passing over it towards the turret.
  const shelf=other.S>=4 ? .17 : other.S>2 ? .435 : .14;
  const height = feet ? (narrowFeet || attacker.tpl.design.mounts[mount]==='hammer' ? .16 : .31) :
    T.MathUtils.clamp(bottom+shelf,spike ? .21 : .27,.815);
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
  // A narrow leg can be recessed well behind the overhanging body.
  // Allow the available stroke and let seatTool stop it at the toe.
  const reach=narrowFeet ? d : d-radius+setback+.03;
  setToolTravel(tool,attacker.root.scale.x,reach,height,base+saddle.yaw.position.y,lowStop);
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
/** Test the short working edge at full extension. A legal hit against
 * a unit's footprint can be wholly between its legs. Only a physical
 * contact moves the effect to the steel, never the tool or the victim. */
export function toolPlate(victim:Rig, tip:T.Vector3, axis:T.Vector3, calibre:number, ram?:Rig) {
  const parts=victim.tpl.solids;
  from.copy(tip).addScaledVector(axis,-(.056+.16*calibre));
  to.copy(tip).addScaledVector(axis,.018+.024*calibre);
  let mesh=surfaceStop(parts,victim,from,to,true);
  if(mesh<0){
    // A saw rim or one corner of a chisel can graze a track even when
    // the centre line runs clear. The short cross-cut stays on the head.
    const span=.019+.074*calibre;
    direction.set(-axis.z,0,axis.x).normalize();
    from.copy(tip).addScaledVector(direction,-span);
    to.copy(tip).addScaledVector(direction,span);
    mesh=surfaceStop(parts,victim,from,to,true);
  }
  if(mesh<0 && ram && victim.S>=4 && victim.tpl.walks && ram.tpl.design.chassis==='scout'){
    // The fixed nose can dive under a walker's toe as the Scout brakes.
    // Walk back along the anvil's actual rising edge to the crest, in
    // the moving slide frame. Never raise the chassis to fake contact.
    const frame=ram.turrets[0]?.recoil.matrixWorld, length=ram.tpl.unit.L;
    if(!frame || ram.tpl.unit.root.name!=='foundry')return -1;
    for(let i=ramCrown.length-1;i>1 && mesh<0;i--){
      const a=ramCrown[i], b=ramCrown[i-1];
      from.set(a[0]*length,a[2]*length,0).applyMatrix4(frame);
      to.set(b[0]*length,b[2]*length,0).applyMatrix4(frame);
      mesh=surfaceStop(parts,victim,from,to,true);
    }
  }
  if(mesh>=0)tip.copy(to);
  return mesh;
}

function toolGap(victim:Rig, point:T.Vector3, back:number, ahead:number) {
  from.copy(point).addScaledVector(direction,-back);
  to.copy(point).addScaledVector(direction,ahead);
  return toolStop(victim.tpl.solids,victim,from,to) ? to.sub(point).dot(direction) : Infinity;
}

// The Mantis marker sits in the air between two electrodes. Either
// stud or the wider collar behind it can catch a curled blade while
// the centre line clears its lip. Sweep the actual upper and lower edges
// in the moving slide's frame (dimensions from foundry/guns.ts).
const shoe = new T.Vector3();
function prodGap(victim:Rig, tool:Turret, back:number, ahead:number) {
  const length=tool.muzzles[0].position.x, frame=tool.recoil.matrixWorld;
  let gap=Infinity;
  for(let side=-1;side<=1;side+=2)for(let edge=-1;edge<=1;edge+=2){
    const z=side*.105*length;
    shoe.set(length,edge*.021*length,z).applyMatrix4(frame);
    gap=Math.min(gap,toolGap(victim,shoe,back,Math.min(gap,ahead)));
    shoe.set(.94*length,edge*.058*length,z).applyMatrix4(frame);
    gap=Math.min(gap,toolGap(victim,shoe,back,Math.min(gap,ahead)));
  }
  return gap;
}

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
  const back=(dx+.05)*scale, ahead=(limit-dx+.03)*scale;
  // A returning fork can only yield, so stop each probe at its own edge.
  const gap=t.poweredContact ? prodGap(victim,t,back,pressing ? 0 : ahead) : toolGap(victim,tip,back,ahead);
  if(gap===Infinity)return;
  const bite=t.poweredContact ? .003 : t.spin ? .022 : .008;
  const travel=T.MathUtils.clamp(dx+(gap+bite)/scale,.009,limit);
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
