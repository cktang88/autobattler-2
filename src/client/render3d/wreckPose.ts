import * as T from 'three';
import type { Rig } from './units-adapter.ts';
import type { DeathKind, WreckLevel } from '../../shared/sim/types.ts';
import { gravity } from '../../shared/sim/artillery.ts';
import { breachData, openingWord, seatPuncture } from './wreckMetal.ts';
import { supportAirframe } from './airframeContact.ts';
import { ArmorSocket } from './statusPatch.ts';
import { braceFrame, foldLegs } from './foldLegs.ts';

/** Fuel and magazines ride above the suspension. Pick solid hull steel
 * close to the machinery deck, clear of feet and revolving weapons. */
export function hullCharge(rig:Rig) {
  if (rig.S<3 || rig.flying || rig.inFormation || !rig.tpl.walks) return;
  const site=new ArmorSocket();
  const deck=rig.root.position.clone();
  deck.y+=rig.height*.68;
  site.near(rig,deck,-1);
  return site;
}

interface Travel {
  node: T.Group;
  from: T.Vector3;
  to: T.Vector3;
  start: T.Quaternion;
  end: T.Quaternion;
  lag?: number;
}
interface Lift extends Travel {
  up: T.Vector3;
}

export interface WreckDamage {
  kind: DeathKind;
  age: number;
  x: number;
  z: number;
  radius: number;
  life: number;
  heat: number;
  seed: number;
  side: number;
  data: ReturnType<typeof breachData>;
  puncture?: ArmorSocket;
  pressure?: number;
  lifts: Lift[];
  collapse?: Travel[];
  supports?: ReturnType<typeof foldLegs>;
  landAt?: number;
  opening?: T.Matrix4;
  tread?: T.Matrix4;
}

// The seed depends only on the victim and position. Seeking to a death
// should leave the same mount and failed running gear on the same side.
function variation(id:number,x:number,z:number) {
  const n = Math.sin(x*14.517 + z*38.227 + id*89.2)*34561;
  return n-Math.floor(n);
}

const temp = new T.Matrix4(), vec = new T.Vector3();

// Keep the beam seated until the cut opens. As support fails, the
// pelvis is already moving down at 3 m/s. Gravity takes it the rest of
// the way to the knee stops. The final 6% is suspension compression.
const release = .05, initialSpeed = .6, kneeStop = .94;
function touchdown(root:Travel, hip:number) {
  // Sample the midpoint of the hip pins after the low arm has braced.
  // A gun catching the ground shortens the travel even on level ground.
  const tilt = (q:T.Quaternion) => vec.set(0,hip,0).applyQuaternion(q).y;
  const drop = kneeStop*(root.from.y-root.to.y) + tilt(root.start)-tilt(root.end);
  return release+(Math.sqrt(initialSpeed**2+2*gravity*Math.max(.12,drop))-initialSpeed)/gravity;
}

const heights = new Uint32Array(256);
function seatGun(rig:Rig, i:number, lift:Lift) {
  const yaw = lift.node;
  const tpl = rig.tpl;
  const root = tpl.nodes.findIndex(n=>n.src===tpl.unit.turrets[i].yaw);
  // Ignore thin whip antennas and sights when finding support. Seat the
  // bottom 1.5% of sampled metal in the ground. Bins avoid sorting or
  // allocating a list of thousands of vertices for each casualty.
  const step = Math.max(.002,rig.height/96);
  heights.fill(0);
  let total = 0;
  // Estimate the dropped assembly's support height once at death. Using the
  // transformed bounding box of a long sloped barrel can suspend it in air.
  for(let j=0;j<tpl.meshes.length;j++){
    let node = tpl.meshNode[j];
    while(node>=0 && node!==root) node=tpl.nodes[node].parent;
    if(node<0) continue;
    const pos=tpl.meshes[j].geometry.attributes.position;
    rig.meshMatrix(j,temp);
    const m=temp.elements, stride=Math.max(1,Math.floor(pos.count/640));
    for(let k=0;k<pos.count;k+=stride){
      const vx=pos.getX(k), vy=pos.getY(k), vz=pos.getZ(k);
      const ground=rig.surface?.height(m[0]*vx+m[4]*vy+m[8]*vz+m[12],m[2]*vx+m[6]*vy+m[10]*vz+m[14])??0;
      const y=m[1]*vx+m[5]*vy+m[9]*vz+m[13]-ground;
      heights[Math.max(0,Math.min(255,128+Math.floor(y/step)))]++;
      total++;
    }
  }
  if (!total) return;
  let need = total*.015, bin = 0;
  while(bin<255 && heights[bin]<need) need-=heights[bin++];
  const minY = (bin-127.5)*step;
  // Convert one vertical world unit to the parent frame of the released ring.
  temp.copy(yaw.matrixWorld).invert().premultiply(yaw.matrix);
  lift.up.setFromMatrixColumn(temp,1);
  lift.to.addScaledVector(lift.up,-minY-.016);
  yaw.position.copy(lift.to);
}

export function cripple(rig:Rig, id:number, x:number,z:number,heading:number,level:WreckLevel,
                        kind:DeathKind, incoming:number|undefined, nose:number, cold:boolean, settle=false) {
  const seed=variation(id,x,z);
  const direction=incoming??(heading+Math.PI*(.65+.7*seed));
  const local=direction-heading, along=Math.cos(local), across=Math.sin(local);
  const side= Math.abs(across)<.12 ? (seed<.5?-1:1) : -Math.sign(across);
  const size=Math.min(rig.W,rig.L);
  const explosive=kind==='explosive', burn=kind==='fire', melt=kind==='energy';
  // A short discharge can catch either edge of a light plate. A live
  // cutter has already drawn its exact slot, so keep that contact intact.
  const thin=melt && rig.S===1 && !rig.flying && !rig.cut;
  const hx=rig.L*.5,hz=rig.W*.5;
  // Intersect the line of fire with the hull ellipse. A penetrating round
  // leaves the major wound at entry, a magazine fire vents on the rear deck.
  const entry=thin ? .37+.18*seed : burn ? .36 : explosive ? .43 : melt ? .46 : .78;
  const width=thin ? .147+.067*((seed*7)%1) : burn ? .37 : explosive ? .245 : melt ? .217 : .138;
  const depth=entry/Math.hypot(along/hx,across/hz);
  const offset=thin ? size*.22*((seed*17)%1-.5) : 0;
  const dx=burn?-hx*.54:-along*depth-across*offset, dz=burn?hz*side*.26:-across*depth+along*offset;
  const radius=size*width*(1+.21*level);
  const hitX=x+dx*Math.cos(heading)-dz*Math.sin(heading);
  const hitZ=z+dz*Math.cos(heading)+dx*Math.sin(heading);
  const damage: WreckDamage = {
    age:cold?60:0, seed, kind, radius, side, x:hitX, z:hitZ,
    data:breachData(hitX,hitZ,radius,direction,level,thin?'melt':kind,seed),
    heat:melt?1:explosive?.92:burn?.83:kind==='crush'?.08:.53,
    life:(melt?5.7:explosive?7.3:burn?11:2.2)*(1+rig.S*.095),
    lifts:[],
  };
  if (thin) damage.life *= .66+.68*((seed*31)%1);
  const chassis=rig.tpl.design?.chassis;
  if(!cold && (chassis==='titan'||chassis==='monolith')) {
    // Capture the hydraulic command once, before the live gun drives
    // stop. Mirrors the hull slot in MechanismBatch and its vent cam.
    let load=.74*rig.mv, charge=0;
    for(const t of rig.all){
      load=Math.max(load,t.heat??0);
      charge=Math.max(charge,t.charge??0);
    }
    const idle=.5*(1-Math.cos(rig.machineTime*(1.81-.12*rig.S)));
    damage.pressure=Math.min(1,Math.max(.23*idle*idle,.03+load+.51*charge));
  }
  rig.look='wreck'; rig.dirty=true; rig.frozen=false;
  // Keep the struck plate under the light as the supports give way. Save
  // only the joints that this wreck pose is about to change. Replays
  // seeking to a cold wreck go straight to the same settled transforms.
  const collapse = !cold && (rig.flying || (settle && (melt || rig.tpl.walks))) ? new Array<Travel>() : undefined;
  const hold = (node:T.Group) => collapse?.push({
    node, from:node.position.clone(), start:node.quaternion.clone(),
    to:new T.Vector3(), end:new T.Quaternion(),
  });
  hold(rig.root);
  const walker=rig.tpl.walks;
  // Allow a failed hip to fold while the ankles stay on the ground.
  const slope = rig.surface && new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),
    rig.surface.normal(x,z,Math.max(.64,.28*Math.min(rig.L,rig.W)),vec));
  let grade:T.Quaternion|undefined, waist:T.Group|undefined;
  if(walker && rig.S>=3 && rig.tpl.design.mobility==='titanlegs') {
    grade=new T.Quaternion().setFromAxisAngle(vec.set(0,1,0),-heading);
    if (slope) grade.premultiply(slope);
    damage.supports=foldLegs(rig,grade);
  }
  const tilt=((walker?.24:.066)+level*(walker?.12:.057))*(thin ? .79+.51*((seed*13)%1) : 1);
  // An aircraft already past vertical finishes its tumble on the roof.
  // Returning every loss to an upright parked pose reverses the roll.
  const inverted=rig.flying && vec.set(0,1,0).applyQuaternion(rig.root.quaternion).y<0;
  const roll=side*tilt*(.58+.38*Math.abs(across))+(inverted ? Math.PI : 0);
  const pitch=nose+along*tilt*.67;
  let burial=walker?rig.height*(.22+.095*level):Math.min(.15*rig.height,.028+level*.027);
  if(damage.supports)burial=Math.min(burial,.59*damage.supports[0].height);
  rig.root.position.set(x,(rig.surface?.height(x,z)??0)-burial,z);
  rig.root.quaternion.setFromEuler(new T.Euler(roll,-heading,pitch,'YXZ'));
  if (slope) rig.root.quaternion.premultiply(slope);
  const eject=explosive && level>=1 && !rig.flying;
  let main=-1;
  for(let i=0;i<rig.all.length;i++){
    const t=rig.all[i];
    if (t.fixed || t.host!==undefined) continue;
    if (main<0 || t.r>rig.all[main].r) main=i;
  }
  rig.update(0);
  for(let i=0;i<rig.all.length;i++){
    const t=rig.all[i];
    if (t.fixed || t.host!==undefined) continue;
    // A waist bearing carries an entire torso. Tearing off the whole
    // body would leave just the legs, so it folds over the failed hip.
    const torso=rig.tpl.unit.turrets[i].yaw.getObjectByName('hull');
    if (eject && !torso && (i===main || level===2)) {
      if(i===main){
        const p=vec.setFromMatrixPosition(t.yaw.matrixWorld);
        const r=Math.min(size*.31,Math.max(size*.14,t.r*rig.root.scale.x*1.08));
        p.y+=r*.2;
        damage.opening=new T.Matrix4().compose(p,rig.root.quaternion,new T.Vector3(r,r,r));
      }
      const from=t.yaw.position.clone(),start=t.yaw.quaternion.clone();
      const a=local+(i===main?0:Math.PI)+seed*1.6-.8;
      const length=(.8+seed*.27)*Math.min(rig.tpl.unit.W*1.8,Math.max(rig.tpl.unit.W,rig.tpl.unit.L));
      // Roll around the gun axis so the assembly lands on its roof,
      // barrel alongside, instead of balancing on an upright edge.
      rig.dropTurret(i,Math.cos(a)*length,Math.sin(a)*length,0,-a+side*.68);
      t.yaw.rotateX(side*(2.53+seed*.48));
      t.yaw.updateMatrix();
      const lift={node:t.yaw,from,start,to:t.yaw.position.clone(),end:t.yaw.quaternion.clone(),up:new T.Vector3()};
      rig.update(0);
      seatGun(rig,i,lift);
      damage.lifts.push(lift);
    } else {
      if(torso)waist=t.yaw;
      hold(t.yaw); hold(t.pitch);
      t.yaw.rotation.y+=side*(.23+.71*seed);
      t.yaw.rotation.x+=side*(torso?.44:.064)*(1+level*.4);
      t.pitch.rotation.z=-(.1+.16*seed+.055*level);
      if (t.rocker) t.pitch.position.set(0,t.rocker.rest,t.pitch.position.z);
      t.pitch.updateMatrix();
    }
    t.yaw.updateMatrix();
  }
  if(grade && damage.supports && !damage.lifts.length) {
    // A supported barrel is arrested by the impact. Above the failed
    // hip the independent lift cylinders bleed down under the gun's
    // weight for another fraction of a second after the torso hits.
    rig.update(0);
    for(const t of rig.all){
      if(t.fixed || !t.muzzles.length)continue;
      if(t.host!==undefined)hold(t.pitch);
      const pin=vec.setFromMatrixPosition(t.pitch.matrixWorld);
      const height=pin.y-(rig.surface?.height(pin.x,pin.z)??0);
      const free=T.MathUtils.smoothstep(height/rig.height,.25,.49);
      const joint=collapse?.find(j=>j.node===t.pitch);
      const down=.1+.16*seed+.055*level+free*.43;
      t.pitch.rotation.z=-Math.min(down,t.depression?.(Math.cos(t.yaw.rotation.y))??down);
      if(joint){
        // Vertical component of the live bore minus its resting one.
        // A muzzle already pointing down catches before the shoulders,
        // while one still above its stop coasts through the impact.
        const q=joint.start;
        const drop=2*(q.x*q.y+q.z*q.w)-Math.sin(t.pitch.rotation.z);
        joint.lag=free*.64*T.MathUtils.smoothstep(drop,0,.28)-.28*T.MathUtils.smoothstep(-drop,0,.20);
      }
      t.pitch.updateMatrix();
    }
    braceFrame(rig,grade,waist);
  }
  if(!collapse && damage.supports) {
    for(const leg of damage.supports) leg.bend(1);
    damage.supports=undefined;
  }
  if ((kind==='kinetic'||explosive||kind==='crush') && /tracks|treads|halftrack/.test(rig.tpl.design.mobility)) {
    const run = Math.min(rig.L,size*1.75);
    // Rotate the broken run to either flank. Mirroring a negative scale
    // on an InstancedMesh would reverse winding for all its link normals.
    const origin = new T.Vector3(-run*.23*side,0,side*rig.W*.45).applyAxisAngle(vec.set(0,1,0),-heading);
    origin.x+=x; origin.z+=z;
    const headingQ = new T.Quaternion().setFromAxisAngle(vec,side>0?-heading:Math.PI-heading);
    if (rig.surface) {
      origin.y=rig.surface.height(origin.x,origin.z);
      const normal=rig.surface.normal(origin.x,origin.z,Math.max(.6,run*.35),new T.Vector3());
      headingQ.premultiply(new T.Quaternion().setFromUnitVectors(vec,normal));
    }
    damage.tread=new T.Matrix4().compose(origin,headingQ,new T.Vector3(run,size,rig.W));
  }
  if(collapse) {
    damage.collapse=collapse;
    for (const joint of collapse) {
      joint.to.copy(joint.node.position);
      joint.end.copy(joint.node.quaternion);
      joint.node.position.copy(joint.from);
      joint.node.quaternion.copy(joint.start);
      joint.node.updateMatrix();
    }
    if(damage.supports) damage.landAt=touchdown(collapse[0],damage.supports[0].height);
  }
  rig.update(0);
  if(rig.flying)supportAirframe(rig,collapse ? 0 : 1);
  rig.frozen=true;
  if (cold) damage.lifts.length=0;
  return damage;
}

/** Buckling supports and detached mounts settle permanently. */
export function updateWreck(rig:Rig,w:WreckDamage,dt:number) {
  // A settled hulk never costs another transform or instance-color write.
  if (w.age>=w.life && !w.lifts.length && rig.tb===w.data.material) return 0;
  w.age+=dt;
  if(w.collapse) {
    // The cutter releases its lock in 45 ms. Roll into the failed side
    // before the heavier waist falls through the rest of its travel.
    const duration=w.landAt ? w.landAt-release : .19+.076*rig.S;
    const t=rig.flying ? Math.min(1,w.age/(.19+.042*rig.S)) :
      Math.min(1,(w.age-release)/duration);
    if(t>0) {
      // Failed legs accelerate into the stops. The heavier waist keeps
      // rotating through the contact, then settles against the crumple.
      const tail=w.landAt ? Math.min(1,Math.max(0,(w.age-w.landAt)/.19)) : 1;
      const bleed=w.landAt ? T.MathUtils.smoothstep(w.age,w.landAt+.036,w.landAt+.36) : 1;
      const spring=tail===1 ? 0 : Math.sin(tail*Math.PI)*(1-tail);
      // Integrate from the absolute clock so a slow frame and a replay
      // sampled at 60 Hz reach the same pose on the contact frame.
      const speed=.5*gravity*duration;
      const fall=t*(initialSpeed+speed*t)/(initialSpeed+speed);
      const slide=rig.flying ? t*(2-t) : w.landAt ? fall*(kneeStop+(1-kneeStop)*tail)-.026*spring : t*t*(2-t);
      for (const joint of w.collapse) {
        const node=joint.node;
        if(t===1 && bleed===1) {
          node.position.copy(joint.to);
          node.quaternion.copy(joint.end);
        } else {
          const lean=rig.flying ? slide : !w.landAt ? t : node===rig.root ? .62*t+.38*fall-.044*spring :
            .84*fall+.16*tail*(2-tail)+.1*spring;
          node.position.lerpVectors(joint.from,joint.to,slide);
          const lag=joint.lag??0;
          // A grounded barrel rebounds with the frame, before the
          // rest of the unsupported lifts have bled down.
          const stop=lag<0 ? tail*(2-tail) : bleed;
          node.quaternion.slerpQuaternions(joint.start,joint.end,lean+(stop-lean)*lag);
        }
        node.updateMatrix();
      }
      if(w.supports)for(const leg of w.supports)leg.bend(fall,.92+.08*bleed);
      rig.frozen=false;rig.update(0);
      if(rig.flying)supportAirframe(rig,slide);
      rig.frozen=true;
      if(t===1 && bleed===1){w.collapse=undefined;w.supports=undefined;}
    }
  }
  if (w.lifts.length) {
    const t=Math.min(1,w.age/(.52+.07*rig.S));
    // One small secondary impact after the high launch arc.
    const u=t<.82 ? t/.82 : Math.min(1,(t-.82)/.18);
    const elevation=4*u*(1-u)*(t<.82 ? .53+rig.S*.23 : .016+rig.S*.009);
    const across=t<.82 ? u*.97 : .97+.03*u;
    for(const l of w.lifts) {
      // Finish on the exact seated pose used when the camera arrives
      // after the explosion. A lerp at 1 can round past the endpoint.
      if (t===1) l.node.position.copy(l.to);
      else l.node.position.lerpVectors(l.from,l.to,across).addScaledVector(l.up,elevation);
      if (t>=.82) l.node.quaternion.copy(l.end);
      else l.node.quaternion.slerpQuaternions(l.start,l.end,t/.82);
      l.node.updateMatrix();
    }
    rig.frozen=false;rig.update(0);rig.frozen=true;
    if(t===1)w.lifts.length=0;
  }
  const heat=w.heat*Math.max(0,1-w.age/w.life);
  if(w.puncture) {
    seatPuncture(w.data,w.puncture.pose(rig));
    if(!w.collapse && !w.lifts.length)w.puncture=undefined;
  }
  // Thin stock flashes over immediately. A sustained cut is already open.
  rig.tr=rig.S>=3 && !(rig.cut && w.kind==='energy') ? openingWord(w.data.x,w.age) : w.data.x;
  rig.tg=w.data.z;rig.tb=w.data.material + Math.round(255*heat);
  if(w.pressure) {
    // Borrow two subpixel bits from each coordinate while the stack
    // retracts. A negative material word flags these moving wrecks.
    const lift=Math.round(15*w.pressure*(1-T.MathUtils.smoothstep(w.age,.02,.21)));
    if(lift){
      rig.tr=(rig.tr&~3)+(lift&3);
      rig.tg=(rig.tg&~3)+(lift>>2);
      rig.tb=-rig.tb;
    } else w.pressure=undefined;
  }
  return heat;
}
