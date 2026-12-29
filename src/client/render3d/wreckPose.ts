import * as T from 'three';
import type { Rig } from './units-adapter.ts';
import type { DeathKind, WreckLevel } from '../../shared/sim/types.ts';
import { breachData } from './wreckMetal.ts';

interface Lift {
  node: T.Group;
  from: T.Vector3;
  to: T.Vector3;
  start: T.Quaternion;
  end: T.Quaternion;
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
  direction: number;
  side: number;
  data: ReturnType<typeof breachData>;
  lifts: Lift[];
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
function seatGun(rig:Rig, i:number, lift:Lift) {
  const yaw = lift.node;
  const tpl = rig.tpl;
  const root = tpl.nodes.findIndex(n=>n.src===tpl.unit.turrets[i].yaw);
  let minY = Infinity;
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
      minY=Math.min(minY,m[1]*pos.getX(k)+m[5]*pos.getY(k)+m[9]*pos.getZ(k)+m[13]);
    }
  }
  if (!Number.isFinite(minY)) return;
  // Convert one vertical world unit to the parent frame of the released ring.
  temp.copy(yaw.matrixWorld).invert().premultiply(yaw.matrix);
  lift.up.setFromMatrixColumn(temp,1);
  lift.to.addScaledVector(lift.up,-minY-.016);
  yaw.position.copy(lift.to);
}

export function cripple(rig:Rig, id:number, x:number,z:number,heading:number,level:WreckLevel,
                        kind:DeathKind, incoming:number|undefined, nose:number, cold:boolean) {
  const seed=variation(id,x,z);
  const direction=incoming??(heading+Math.PI*(.65+.7*seed));
  const local=direction-heading, along=Math.cos(local), across=Math.sin(local);
  const side= Math.abs(across)<.12 ? (seed<.5?-1:1) : -Math.sign(across);
  const size=Math.min(rig.W,rig.L);
  const explosive=kind==='explosive', burn=kind==='fire', melt=kind==='energy';
  const hx=rig.L*.5,hz=rig.W*.5;
  // Intersect the line of fire with the hull ellipse. A penetrating round
  // leaves the major wound at entry, a magazine fire vents on the rear deck.
  const depth=(burn?.36:explosive?.43:melt?.46:.78)/Math.hypot(along/hx,across/hz);
  const dx=burn?-hx*.54:-along*depth, dz=burn?hz*side*.26:-across*depth;
  const radius=size*(burn?.37:explosive?.245:melt?.217:.138)*(1+.21*level);
  const hitX=x+dx*Math.cos(heading)-dz*Math.sin(heading);
  const hitZ=z+dz*Math.cos(heading)+dx*Math.sin(heading);
  const damage: WreckDamage = {
    age:cold?60:0, seed, kind, direction, radius, side, x:hitX, z:hitZ,
    data:breachData(hitX,hitZ,radius,direction,level,kind,seed),
    heat:melt?1:explosive?.92:burn?.83:kind==='crush'?.08:.53,
    life:(melt?5.7:explosive?7.3:burn?11:2.2)*(1+rig.S*.095),
    lifts:[],
  };
  rig.look='wreck'; rig.dirty=true; rig.frozen=false;
  const walker=rig.tpl.walks;
  // Slump into the failed corner. Heavy walkers buckle at the knees while
  // ground vehicles retain their full deck height and armour proportions.
  const tilt=(walker?.24:.066)+level*(walker?.12:.057);
  const roll=side*tilt*(.58+.38*Math.abs(across));
  const pitch=nose+along*tilt*.67;
  const burial=walker?rig.height*(.22+.095*level):Math.min(.15*rig.height,.028+level*.027);
  rig.root.position.set(x,-burial,z);
  rig.root.quaternion.setFromEuler(new T.Euler(roll,-heading,pitch,'YXZ'));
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
        const r=Math.min(size*.31,Math.max(size*.13,t.r*rig.root.scale.x*.82));
        damage.opening=new T.Matrix4().compose(p,rig.root.quaternion,new T.Vector3(r,r,r));
      }
      const from=t.yaw.position.clone(),start=t.yaw.quaternion.clone();
      const a=local+(i===main?0:Math.PI)+seed*1.6-.8;
      const length=(.8+seed*.27)*Math.max(rig.tpl.unit.W,rig.tpl.unit.L);
      rig.dropTurret(i,Math.cos(a)*length,Math.sin(a)*length,side*(1.04+seed*.58),-a+side*.68);
      const lift={node:t.yaw,from,start,to:t.yaw.position.clone(),end:t.yaw.quaternion.clone(),up:new T.Vector3()};
      rig.update(0);
      seatGun(rig,i,lift);
      damage.lifts.push(lift);
    } else {
      t.yaw.rotation.y+=side*(.23+.71*seed);
      t.yaw.rotation.x+=side*(torso?.44:.064)*(1+level*.4);
      t.pitch.rotation.z=-(.1+.16*seed+.055*level);
      t.pitch.updateMatrix();
    }
    t.yaw.updateMatrix();
  }
  if ((kind==='kinetic'||explosive||kind==='crush') && /tracks|treads|halftrack/.test(rig.tpl.design.mobility)) {
    const origin = new T.Vector3(-rig.L*.23,0,side*rig.W*.45).applyAxisAngle(vec.set(0,1,0),-heading);
    origin.x+=x; origin.z+=z;
    damage.tread=new T.Matrix4().compose(origin,new T.Quaternion().setFromAxisAngle(vec,-heading),new T.Vector3(rig.L,size,rig.W*side));
  }
  rig.update(0);
  rig.frozen=true;
  if (cold) damage.lifts.length=0;
  return damage;
}

/** Detached mounts travel on one short arc, then settle permanently. */
export function updateWreck(rig:Rig,w:WreckDamage,dt:number) {
  w.age+=dt;
  const t=Math.min(1,w.age/(.52+.07*rig.S));
  if (w.lifts.length) {
    for(const l of w.lifts) {
      l.node.position.lerpVectors(l.from,l.to,t).addScaledVector(l.up,4*t*(1-t)*(.46+rig.S*.19));
      l.node.quaternion.slerpQuaternions(l.start,l.end,t);
      l.node.updateMatrix();
    }
    rig.frozen=false;rig.update(0);rig.frozen=true;
    if(t===1)w.lifts.length=0;
  }
  const heat=w.heat*Math.max(0,1-w.age/w.life);
  rig.tr=w.data.x;rig.tg=w.data.z;rig.tb=w.data.material + Math.round(255*heat);
  return heat;
}
