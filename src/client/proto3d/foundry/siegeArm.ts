import * as T from 'three';
import { GunLinkage } from '../gunLinkage.ts';
import { lanceBed, monolithBed } from '../../../shared/mountgeo.ts';
import type { Turret } from '../weapons3d.ts';
import type { GunCast } from './fitGun.ts';
import { mantleForge } from './mantleForge.ts';

type Bed=typeof lanceBed|typeof monolithBed;
type Die=ReturnType<typeof mantleForge>;

/** A split armature from the fixed shoulder to the moving elbow. The
 * rifle butt swings in the gap between the two cheek plates. Signed
 * offsets are mirrored by the press. Dimensions in thousandths of W. */
function upperArm(far:boolean,lance:boolean,main:boolean,reach:number,width:number) {
  const f=mantleForge(far,main ? -1 : 1);
  const {turn,press}=f;
  const h=reach*1000, e=main ? 74 : 64;
  const outer=main ? width : 62;
  const band=main ? 25 : 30;
  for(const d of [-1,1]){
    const z=d*outer, inset=main ? 7 : 12;
    // Carry the load around the chamber, leaving the passage clear
    // when the muzzle dips and the back of the gun rotates upwards.
    press('steel',[-h-19,-36,27,band-8,z],[-h+48,-61,51,band,z],
      [-h*.43,-49,61,band-4,z-d*inset],[-54,-81,55,band+8,z-d*inset],[15,-41,27,band,z]);
    press('armor',[-h*.69,-56,-13,band-3,z+d*4],[-h*.51,-77,21,band+2,z+d*5],
      [-74,-76,57,band+6,z],[-37,-48,41,band,z]);
    f.piston([59,-41,z],[31,-h+17,z],16);
    f.piston([-68,-66,z-d*13],[-52,-h+33,z-d*8],13);
    if(!far){
      turn('steel',[-57,-h+41,z-d*18],[-57,-h+41,z+d*19],19,19,15);
      turn('trim',[-57,-h+41,z+d*17],[-57,-h+41,z+d*21],11,10,15);
      f.pipe(6,[-42,-h+30,z+d*22],[-73,-h*.61,z+d*24],[-70,-h*.39,z+d*28],[-4,-67,z+d*21]);
    }
  }
  // A solid off arm has a protected return path. The main arm has
  // two stub journals instead of a through shaft across its breech.
  if(!main){
    press('recess',[-h,-44,26,35],[-h*.64,-42,18,46],[-43,-53,61,47]);
    press('armor',[-h+71,-62,-21,33],[-h*.52,-77,-35,55],[-64,-77,-15,41]);
    turn('steel',[0,-h,-67],[0,-h,65],e*.82,e*.8,24);
  }
  for(const d of [-1,1]){
    const z=outer*d;
    turn('steel',[0,-h,z-d*23],[0,-h,z+d*22],e*.85,e*.92,far?10:26);
    turn('recess',[0,-h,z+d*21],[0,-h,z+d*30],e*.77,e*.72,far?10:24);
    turn('armor',[0,-h,z+d*28],[0,-h,z+d*35],e*.61,e*.56,far?10:24);
    if(!far){
      turn('steel',[0,-h,z+d*34],[0,-h,z+d*37],e*.31,e*.26,16);
      for(let k=0;k<6;k++)f.bolt(Math.cos(k*Math.PI/3)*e*.44,-h+Math.sin(k*Math.PI/3)*e*.44,z+d*35,4,true);
    }
  }
  if(!far){
    // External fluid loop and saddle-mounted shock sensor.
    f.panel('steel',outer+25,8,[[-51,-75],[15,-82],[26,-126],[11,-h*.63],[-27,-h*.58],[-61,-115]]);
    f.panel(lance?'armor':'team',outer+31,5,[[-33,-98],[7,-95],[15,-126],[-8,-160],[-34,-137]]);
    f.bolt(-27,-111,outer+36,5,true);
    f.pipe(8,[-46,-28,outer],[-88,-94,outer],[-91,-h*.6,outer],[-50,-h+19,outer+11]);
  }
  return f.finish();
}

function axle(f:Die,x:number,w:number,r:number,far:boolean){
  const n=far?10:28;
  for(const d of [-1,1]){
    f.turn('steel',[x,0,d*(w-47)],[x,0,d*(w+19)],r*.64,r,n);
    f.turn('recess',[x,0,d*(w+15)],[x,0,d*(w+29)],r*.86,r*.83,n);
    f.turn('steel',[x,0,d*(w+28)],[x,0,d*(w+35)],r*.63,r*.58,n);
    if(!far){
      f.turn('trim',[x,0,d*(w+34)],[x,0,d*(w+37)],r*.43,r*.41,22);
      f.turn('recess',[x,0,d*(w+36)],[x,0,d*(w+39)],r*.32,r*.31,15);
      f.turn('steel',[x,0,d*(w+38)],[x,0,d*(w+43)],r*.21,r*.19,8);
      for(let j=0;j<8;j++){
        const a=Math.PI*j/4;
        f.bolt(x+Math.cos(a)*r*.74,Math.sin(a)*r*.74,d*(w+29),4,true);
      }
    }
  }
}

// Lance uses a long pair of outriggers supporting a precision slide.
// Monolith has a heavier, shorter feed case around a rapid-fire cradle.
function forearm(far:boolean,lance:boolean,main:boolean,w:number){
  const f=mantleForge(far,main ? -1 : 1);
  const {cast,turn}=f;
  if(main){
    const x=lance?356:256;
    for(const d of [-1,1]){
      const q=w*d;
      cast('steel',[-46,-34,38,16,q],[7,-62,72,23,q],[77,-43,69,24,q],
        [x-48,-31,57,17,q],[x,-19,41,15,q]);
      // Rounded stress riser at the elbow, the return line tucked into
      // the dark strip between the two rails.
      turn('steel',[23,-32,q],[x-6,-32,q],19,15,far?8:20);
      turn('recess',[66,-31,q],[83,-31,q],21,21);
      turn('steel',[17,42,q],[x-8,42,q],23,17,far?8:20);
      const r=q+d*18;
      if(lance){
        cast('armor',[33,36,71,13,r],[122,23,91,19,r],[215,16,82,16,r],[307,38,68,13,r]);
        cast('steel',[53,-36,-3,14,r],[116,-59,-6,15,r],[229,-49,-21,14,r],[296,-42,-19,10,r]);
        cast('armor',[72,-24,16,14,r],[99,-29,19,16,r],[245,-21,8,15,r],[268,-26,0,10,r]);
      }else{
        cast('armor',[19,-23,47,14,r],[62,-61,101,19,r],[120,-77,109,16,r],[182,-51,94,19,r],[250,-11,52,10,r]);
        cast('steel',[76,94,117,11,q],[127,92,124,19,r],[184,71,108,19,r],[228,75,88,11,r]);
        cast('recess',[117,-76,-38,12,r],[173,-64,-18,17,r],[213,-37,-10,13,r]);
      }
      if(!far){
        f.pipe(6,[13,67,q],[95,lance?82:101,q-d*9],[x-60,65,q],[x+4,45,q]);
        f.pipe(5,[15,-52,q],[66,-63,q],[x-53,-54,q],[x-12,-43,q]);
        for(const a of [101,x-75]) {
          turn('steel',[a,-29,q],[a,-29,q+d*36],11,11,16);
          turn('trim',[a,-29,q+d*35],[a,-29,q+d*40],6,6,12);
        }
      }
    }
    if(lance){
      f.panel('armor',w+31,7,[[33,18],[63,-15],[196,-33],[266,-15],[228,41],[92,74],[50,61]]);
      f.panel('team',w+38,3,[[143,-25],[176,-28],[209,45],[175,53]]);
      if(!far){
        f.panel('steel',w+39,4,[[66,22],[75,2],[118,-2],[132,32],[78,42]]);
        for(const x of [81,112])f.bolt(x,17,w+43,5,true);
        f.bolt(224,13,w+41,6,true);
      }
    }else{
      f.panel('steel',w+31,8,[[43,-11],[86,-58],[123,-62],[196,-14],[183,65],[107,98],[54,68]]);
      f.panel('armor',w+38,7,[[61,-7],[92,-41],[121,-42],[177,-9],[164,57],[110,77],[68,59]]);
      if(!far){
        f.panel('recess',w+45,4,[[83,6],[99,-21],[140,-11],[148,30],[107,48],[86,39]]);
        for(let i=0;i<4;i++)turn('steel',[92+i*11,7-i*5,w+51],[101+i*11,41-i*5,w+51],3,3,8);
        f.bolt(78,53,w+47,4,true);
        f.bolt(144,52,w+47,4,true);
      }
    }
  }else{
    // The counter-arm is short, solid and tapered into the wrist bearing.
    cast('steel',[-44,-26,39,43],[19,-45,62,59],[89,-36,52,50],[129,-24,31,44]);
    cast('armor',[14,32,57,41],[67,4,88,76],[111,-26,74,67],[159,14,36,39]);
    for(const d of [-1,1]){
      const z=d*52;
      turn('steel',[34,-28,z],[215,-28,z],16,13);
      turn('recess',[173,-28,z],[203,-28,z],16,16);
      turn('steel',[200,-28,z],[217,-28,z],16,14);
      f.piston([24,26,z],[121,62,z],11);
    }
    if(!far){
      f.vent(75,83,2,48,62);
      f.pipe(6,[21,18,65],[63,56,79],[112,36,72],[148,-2,54]);
      f.bolt(75,15,78,7,true);
    }
  }
  return f.finish();
}

// The little gun has two actual axes. Traverse behind the heel, elevate
// about the journal through the receiver. Nothing hangs under the palm.
export function wristFork(far:boolean, finger:number) {
  const f=mantleForge(far), x=finger*1000;
  f.turn('steel',[0,-52,0],[0,52,0],49,47,24);
  f.turn('recess',[0,-22,0],[0,23,0],55,55,24);
  f.turn('armor',[0,44,0],[0,56,0],44,35,24);
  f.turn('trim',[0,55,0],[0,59,0],26,26,22);
  f.turn('steel',[0,58,0],[0,61,0],21,17,20);
  for(const d of [-1,1]){
    const z=d*71;
    f.cast('steel',[-22,-28,31,16,27*d],[10,-46,41,22,51*d],[41,-39,33,16,z],
      [x-31,-27,30,14,z],[x+18,-19,23,13,z]);
    f.cast('armor',[21,7,39,13,z],[68,-11,56,16,z+d*5],[x-34,3,31,13,z+d*7]);
    f.piston([17,-29,z],[x-12,-21,z+6*d],10);
    if(!far){
      f.pipe(5,[7,42,36*d],[37,40,z],[68,49,z+18*d],[107,27,z+15*d]);
      f.bolt(82,13,z+20*d,6,true);
    }
  }
  axle(f,x,71,39,far);
  return f.finish();
}

function slide(far:boolean,lance:boolean,main:boolean,w:number,soloCannon:boolean) {
  const f=mantleForge(far,main?-1:1);
  if(!main){
    // An enclosed wrist bearing with the hydraulic hoses ending on the
    // stationary side. The yoke can traverse without swinging the elbow.
    f.cast('steel',[-157,-24,31,33],[-68,-31,34,40],[1,-14,31,33]);
    for(const d of [-1,1]){
      f.turn('trim',[-234,-28,d*52],[-27,-28,d*52],8,8,16);
      f.turn('steel',[-49,-28,d*52],[-17,-28,d*32],11,13,16);
    }
    f.cast('armor',[-93,22,49,44],[-47,5,63,61],[-12,27,57,53],[4,24,44,37]);
    f.turn('steel',[0,-61,0],[0,-49,0],38,45,20);
    f.turn('recess',[0,-63,0],[0,-60,0],28,36,18);
    if(!far){
      f.pipe(6,[-116,24,46],[-71,59,51],[-38,62,37],[0,52,22]);
      f.bolt(-53,21,61,8,true);
    }
    return f.finish();
  }
  const x=lance?-379:-317;
  for(const d of [-1,1]){
    const z=w*d;
    // A lone cannon takes the large fork. Step the journals inward to
    // seat in its narrow receiver, leaving the ±44 slide free to recoil.
    if(soloCannon){
      f.turn('steel',[0,0,d*50],[0,0,d*(w-42)],25,36,far?10:24);
      if(!far)f.turn('recess',[0,0,d*61],[0,0,d*(w-46)],32,37,24);
    }
    f.turn('trim',[x,-32,z],[-36,-32,z],12,12,16);
    f.turn('trim',[x,42,z],[-36,42,z],13,13,16);
    f.cast('steel',[x+29,-14,18,10,z],[-132,-16,18,14,z],
      [-77,-40,53,21,z],[-14,-57,64,24,z],[31,-33,44,18,z]);
    f.cast('armor',[-127,16,38,12,z],[-88,12,78,17,z+d*4],[-15,21,65,22,z],[41,14,41,13,z]);
    f.turn('steel',[-88,-32,z],[-37,-32,z],17,19,20);
    if(!far){
      f.turn('brass',[-99,-32,z],[-87,-32,z],14,14,17);
      f.turn('recess',[-96,42,z],[-75,42,z],17,20,16);
      f.bolt(-68,48,z+d*21,6,true);
      f.bolt(-63,29,z+d*21,4,true);
    }
  }
  axle(f,0,w,lance ? 62 : 67,far);
  return f.finish();
}

/** Both the batched field rig and the hangar solve these rigid links.
 * Upper swings on the shoulder. Sleeve and carriage share an axis and
 * change their overlap as the recoil slide travels. No scaled metal. */
export function siegeArms(far:boolean,W:number,bed:Bed,weapon:Turret,wrist:Turret|undefined,
  moduleId:string,bake:GunCast) {
  const lance=bed===lanceBed;
  const nodes:T.Group[]=[];
  function member(key:string,src:T.Group){
    const node=new T.Group();
    node.name=key; bake(key,src,node,W,W,W);
    nodes.push(node);
    return node;
  }
  function arm(gun:Turret,main:boolean){
    const suffix=main ? 'Gun' : 'Guard';
    const shoulder=new T.Vector3(lance ? (main ? -.113 : -.053) : .004,
      lance ? (main ? .389 : .321) : .395,main ? bed.side : bed.wrist[2]).multiplyScalar(W);
    const length=lance ? (main ? .363 : .289) : (main ? .363 : .318);
    const w=main ? (lance ? 117 : 114) : 62;
    const upper=member('humerus'+suffix,upperArm(far,lance,main,length,w));
    upper.position.copy(shoulder);
    const shell=member('forearm'+suffix,forearm(far,lance,main,w));
    const ram=member('crosshead'+suffix,slide(far,lance,main,w,main&&moduleId==='cannon'));
    return (resolve:(o:T.Object3D)=>T.Object3D)=>{
      const p=resolve(gun.pitch), r=resolve(gun.recoil), swivel=main?undefined:resolve(gun.yaw);
      const bicep=resolve(upper), sleeve=resolve(shell), slide=resolve(ram);
      return ()=>{
        const recoil=Math.max(-.085,r.position.x/W*1.65);
        const pitch=T.MathUtils.clamp(p.rotation.z,-1.35,1.3);
        const lean=main ? (lance ? -.397 : -.287) : -.126;
        const angle=lean+pitch*(main ? .209 : .131)+recoil-(swivel ? .086*Math.abs(swivel.rotation.y) : 0);
        bicep.rotation.z=angle;
        const elbow=sleeve.position.set(shoulder.x+W*length*Math.sin(angle),
          shoulder.y-W*length*Math.cos(angle),shoulder.z);
        const pin=slide.position.copy(swivel ? swivel.position : p.position);
        sleeve.rotation.z=slide.rotation.z=Math.atan2(pin.y-elbow.y,pin.x-elbow.x);
      };
    };
  }
  const binds:ReturnType<typeof arm>[]=[];
  if(moduleId!=='stormtower')binds.push(arm(weapon,true));
  if(wrist)binds.push(arm(wrist,false));
  if(!binds.length)return;
  const links=new GunLinkage(resolve=>{
    const pose=binds.map(bind=>bind(resolve));
    return ()=>{for(const move of pose)move()};
  });
  links.add(...nodes);
  links.updateMatrix();
  return links;
}
