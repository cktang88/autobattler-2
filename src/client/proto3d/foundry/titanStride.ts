import * as T from 'three';
import {forge} from './walkingPress.ts';
import {contactPhase} from './giantGait.ts';
import type {Point} from './hulls.ts';
import type {GunCast} from './fitGun.ts';

// The central load path carries the waist through a pair of oil bearings.
// Drive drawings use thousandths of the span, independently of gun length.
export const titanWaist=.806;
const axle=675, heel=91, hip=146;

function transaxle(far:boolean){
  const casework=new T.Group();
  const main=forge(far,1);
  main.stock('recess',[[-138,-116,-63,63],[-71,-176,-18,95],[60,-188,-21,99],[104,-107,-79,44]],.38);
  main.rod('recess',[0,-76,0],[0,47,0],77,87,far?12:38);
  main.rod('steel',[0,-36,0],[0,-6,0],107,97,far?12:36);
  main.rod('trim',[0,-12,0],[0,-3,0],98,97,far?12:36);
  main.rod('steel',[0,-137,-hip],[0,-137,hip],64,64,far?8:30);
  main.stock('armor',[[42,-133,-57,61],[79,-189,-42,48],[112,-159,-85,27],[118,-111,-91,23]],.24);
  if(!far){
    main.panel('steel',-45,90,[[1,-205],[44,-205],[72,-169],[53,-151],[-14,-157]]);
    main.stock('steel',[[86,-101,-82,19],[113,-144,-98,15],[121,-126,-99,11]]);
    main.lathe('recess',-101,0,[[116,18],[124,16],[125,9],[121,8]],26);
    main.optic(126,-101,0,8,'light');
  }
  casework.add(main.finish());
  for(const s of [-1,1]){
    const a=forge(far,s);
    a.turn('steel',[0,-131,79],[0,-131,118],88,78,25);
    a.turn('recess',[0,-131,103],[0,-131,138],73,68,22);
    a.turn('trim',[0,-131,107],[0,-131,113],82,80,26);
    a.sheet('armor',37,[-142,36,91,-76,-87],[-67,50,134,-39,-65],[51,46,127,-39,-77],[79,49,96,-57,-98]);
    if(!far){
      a.piston([-51,-167,57],[-112,-80,96],16);
      a.pipe(7,[-87,-32,54],[-137,-64,38],[-154,-127,55],[-121,-164,74],[-78,-146,97]);
      a.rod('brass',[-92,-58,49],[-146,-109,46],6,6,13);
      a.panel('armor',103,17,[[-91,-101],[-67,-91],[-9,-54],[-37,-46],[-109,-63]]);
      a.rod('steel',[54,-141,56],[64,-82,62],13,11,10);
      for(let j=0;j<5;j++)a.bolt(-36+15*j,-49,84,3);
    }
    casework.add(a.finish());
  }
  return casework;
}

// The through pin is withdrawn from the outside. On the blind side,
// a removable gland holds the wiper and a recessed keyed oil plug.
// Rotate the turned profile into the leg's transverse axis before baking.
function innerGland(s:number,knee:boolean) {
  const a=forge(false,1),divisions=knee?22:16;
  a.lathe('armor',0,0,[[65,53],[70,55],[74,51],[74,38],[71,36]],divisions);
  a.lathe('blued',0,0,[[68,37],[73,35]],divisions);
  a.lathe('titanium',0,0,[[71,29],[76,25],[76,22],[72,20]],divisions);
  a.lathe('steel',0,0,[[72,14],[78,13],[79,11],[79,7],[74,6]],6);
  const n=knee?6:4;
  for(let j=0;j<n;j++){
    const arc=(j+.5)*Math.PI*2/n, y=44*Math.cos(arc), z=44*Math.sin(arc);
    a.lathe('steel',y,z,[[72,5],[76,4]],8);
    a.lathe('trim',y,z,[[75,3],[78,3]],6);
  }
  const part=a.finish();
  part.rotation.y=s*Math.PI/2;
  if(!knee){
    part.scale.setScalar(.76);
    part.position.z=-s*.005;
  }
  return part;
}

// A keyed washer keeps the exposed end of the drive pin from turning.
// The thin bridge bears against one flat of the nut and can be unbolted
// to pull the axle. Keep these on the same bearing as the pin.
function pinLock(a:ReturnType<typeof forge>,r:number,depth:number){
  const face=depth+.19*r;
  a.turn('titanium',[0,0,face-1],[0,0,face+1.1],r*.45,r*.425,18);
  a.turn('blued',[0,0,face+.5],[0,0,face+1.8],r*.352,r*.327,16);
  a.turn('recess',[0,0,face+1],[0,0,face+2.1],r*.26,r*.25,12);
  a.panel('steel',face+.7,3.1,
    [[-.31*r,-.23*r],[-.21*r,-.341*r],[.21*r,-.341*r],[.31*r,-.23*r],[.244*r,-.168*r],[-.244*r,-.168*r]]);
  for(const d of [-1,1])a.turn('trim',[d*.19*r,-.25*r,face+3],[d*.19*r,-.25*r,face+5],2.9,2.7,6);
}

// A slim compression fork links each knee to two independently seated
// heel cushions. The two forward pads are separated right to the hinge.
function loadPad(far:boolean,s:number){
  const a=forge(far,s);
  a.journal(0,0,0,49,57);
  a.stock('recess',[[-103,-78,-44,74],[-61,-81,-6,78],[49,-81,-5,79],[75,-49,-20,61]],.32);
  a.stock('steel',[[-117,-72,-61,64],[-98,-85,-27,79],[-66,-72,-9,77],[-35,-63,-8,61]],.25);
  a.stock('rubber',[[-119,-87,-69,58],[-109,-heel,-69,72],[-49,-heel,-66,73],[-35,-81,-69,63]],.23);
  a.stock('armor',[[-95,-48,-32,72],[-54,-39,14,72],[-21,-23,46,57],[27,-14,42,54],[62,-39,1,78],[87,-45,-19,87]],.36);
  for(const h of [-1,1]){
    const z=h*49;
    a.stock('rubber',[[23,-84,-63,37,z],[42,-heel,-65,44,z],[145,-heel,-65,45,z],[167,-80,-66,33,z]],.21);
    a.stock('steel',[[14,-61,-22,28,z],[44,-74,-21,42,z],[141,-76,-41,41,z],[173,-65,-54,31,z]],.29);
    a.stock('armor',[[36,-38,-15,31,z],[65,-51,3,39,z],[109,-46,-13,43,z],[154,-65,-41,36,z],[166,-59,-54,29,z]],.31);
    if(far)continue;
    a.rod('steel',[44,-43,z-40],[44,-43,z+40],25,25,18);
    // Both pins pull outwards, away from the narrow gap between toes.
    const face=h>0 ? z+46 : z-45;
    a.rod('recess',[44,-43,face-7*h],[44,-43,face-2*h],19,19,16);
    a.rod('titanium',[44,-43,face-3*h],[44,-43,face-h],13,12,14);
    a.rod('recess',[44,-43,face-2*h],[44,-43,face],8,7,6);
    a.stock('steel',[[69,-5,2,10,z],[108,-21,-12,13,z],[153,-47,-40,8,z]]);
    for(const p of [-1,1]){
      a.bolt(84,-3,z+p*20,3);
      a.bolt(122,-21,z+p*20,3);
      a.turn('steel',[98,-46,z+p*36],[138,-56,z+p*34],6,6,8);
    }
    a.stock('trim',[[154,-56,-51,28,z],[161,-63,-55,22,z]],.2);
    for(const x of [47,75,103,131])a.pad('recess',x,-82,z+42,8,13,5);
  }
  if(!far){
    pinLock(a,49,57);
    a.turn('recess',[-93,-36,-76],[-93,-36,76],22,22,16);
    for(const h of [-1,1])a.turn('steel',[-93,-36,75*h],[-93,-36,82*h],16,13,16);
    a.piston([-91,-36,44],[-36,16,31],14);
    a.piston([-91,-36,-44],[-36,16,-31],14);
    a.pipe(5,[-81,-25,58],[-66,13,56],[-49,35,48],[-14,48,37]);
    a.panel('steel',72,9,[[-115,-76],[-66,-75],[-44,-58],[-64,-48],[-103,-50]]);
    for(const x of [-94,-79,-64])a.bolt(x,-65,81,4,true);
  }
  const pad=a.finish();
  if(!far)pad.add(innerGland(s,false));
  return pad;
}

// Hydraulic upper link: a deep open web with two rams in tension. The
// white-metal brace at the front is deliberately narrower than the hips.
function femur(far:boolean,s:number,k:Point){
  const [x,y,z]=k,a=forge(far,s);
  a.journal(0,0,0,66,64);
  a.turn('steel',[0,0,0],k,52,42,22);
  a.stock('recess',[[-41,-38,-9,48],[8,-115,-5,69,7],[x-62,y-14,-91,58,z-14],[x+12,y-23,y+77,42,z]],.33);
  a.stock('steel',[[-41,-42,15,43],[23,-68,30,59],[x-39,y+54,-121,57,z-24],[x+27,y-9,y+62,54,z]],.36);
  a.panel('armor',42,26,[[-28,24],[27,-86],[89,-151],[104,-113],[48,15],[2,51],[-21,46]]);
  // Sloping upper leading edge and the lower knee mask leave an actual
  // slot between them, with the piston visible all the way through.
  a.sheet('armor',39,[-44,-26,52,32,26],[21,-64,77,45,42],[93,-21,113,-48,-95],[125,17,115,-127,-140]);
  a.sheet('team',20,[25,-32,63,43,32],[37,-26,69,33,20],[61,-15,89,3,-28]);
  a.sheet('armor',53,[x-69,z-34,z+39,y+64,y+58],[x-25,z-72,z+63,y+123,y+91],
    [x+45,z-69,z+59,y+85,y+62],[x+70,z-35,z+47,y+41,y+28]);
  a.panel('steel',z+38,24,[[x-72,y+74],[x-32,y-6],[x+35,y+5],[x+40,y+43],[x-4,y+85]]);
  for(const side of [-1,1]){
    const top:Point=[49,-53,side*47+16],foot:Point=[x-12,y+46,z+side*50];
    a.piston(top,foot,19);
    if(far)continue;
    a.turn('recess',[59,-42,top[2]],[80,-92,top[2]+18],27,28,22);
    a.turn('steel',[68,-62,top[2]+8],[81,-91,top[2]+18],29,29,23);
    a.pipe(6,[19,-30,side*51],[67,-39,side*65+28],
      [106,-108,side*62+51],[x-18,y+101,z+side*62],[x+13,y+60,z+side*44]);
  }
  if(!far){
    a.panel('steel',65,7,[[16,-32],[49,-91],[79,-109],[81,-94],[44,-13]]);
    a.turn('steel',[50,-53,54],[50,-53,83],14,13,16);
    a.bolt(50,-53,84,8,true);
    a.rod('steel',[-53,7,23],[-15,-142,44],11,10,14);
    a.pipe(7,[-31,28,41],[-66,-34,48],[-38,-111,76],[32,-194,z+19],[x-52,y+2,z+14]);
    a.pipe(4,[-29,21,52],[-57,-24,52],[-34,-104,84],[45,-199,z+24],[x-52,y+12,z+16]);
    for(const d of [-1,1]){
      a.turn('steel',[x-1,y+59,z+33*d],[x+26,y+109,z+31*d],15,13,15);
      a.turn('trim',[x+17,y+91,z+31*d],[x+40,y+71,z+31*d],7,7,11);
      a.bolt(x+49,y+76,z+30*d,4);
    }
    a.bolt(x+32,y+25,z+63,6,true);
    a.bolt(x-19,y+47,z+63,4,true);
    a.stock('steel',[[x-12,y+79,y+122,13,z],[x+24,y+63,y+108,21,z],[x+51,y+53,y+77,14,z]]);
  }
  return a.finish();
}

function crus(far:boolean,s:number,end:Point){
  const [x,y,z]=end,a=forge(far,s);
  a.journal(0,0,0,63,69);
  a.turn('recess',[0,0,0],end,43,36,26);
  a.stock('steel',[[x-32,y-16,y+33,42,z],[x+8,y-31,y+131,60,z],
    [x+91,y+82,y+181,56,z-8],[-32,-122,-39,47,7],[18,-52,2,42,0]],.34);
  a.stock('armor',[[x-54,y+14,y+40,36,z],[x-29,y-9,y+108,56,z],[x+40,y+16,y+182,57,z-13],
    [x+94,y+121,y+169,37,z-11]],.33);
  a.sheet('steel',43,[-82,-42,42,-61,-98],[-6,-73,66,-26,-48],[36,-61,55,-15,-41],[59,-23,46,-29,-53]);
  a.sheet('armor',24,[x-14,z-40,z+51,y+126,y+91],[x+39,z-42,z+44,y+168,y+151],
    [x+102,z-41,z+33,y+178,y+151],[x+114,z-16,z+28,y+148,y+136]);
  a.panel('steel',z+36,24,[[x-25,y+6],[x+34,y+32],[x+68,y+111],[x+33,y+154],[x-15,y+83]]);
  a.panel('armor',z+56,16,[[x-18,y+24],[x+22,y+42],[x+49,y+113],[x+29,y+133],[x-6,y+80]]);
  for(const side of [-1,1]){
    const dz=side*49;
    a.piston([25,-34,dz],[x+39,y+62,z+dz],21);
    a.turn('steel',[36,-28,dz-11],[36,-28,dz+11],26,26,18);
    if(far)continue;
    a.turn('steel',[-21,-59,side*68],[-78,-149,side*68+z*.4],13,10,16);
    a.turn('trim',[-67,-132,side*68+z*.35],[x+27,y+66,z+side*63],7,7,13);
    a.pipe(4,[-48,-14,side*44],[-77,-103,side*67+9],
      [x+61,y+77,z+side*77],[x+19,y+16,z+side*34]);
  }
  if(!far){
    pinLock(a,63,69);
    a.turn('steel',[46,-18,-53],[46,-18,53],21,24,22);
    a.cast('armor',[26,-48,22,47],[63,-52,19,46],[74,-34,-18,39]);
    a.lathe('recess',-23,0,[[66,13],[76,14],[78,10],[74,8]],19);
    a.optic(77,-23,0,8,'light');
    a.pipe(7,[-38,2,-29],[-118,-65,-22],[x-22,y+186,z-13],[x-62,y+27,z-7],[x-49,y-5,z-4]);
    // Carry the knee damper's lower eye on a gusset tied into the
    // calf's front cylinder seat. Leave the rod clear as the leg folds.
    a.panel('blued',z-22,34,[[x+17,y+139],[x+63,y+112],[x+90,y+139],
      [x+84,y+184],[x+72,y+200],[x+56,y+200],[x+40,y+179]]);
    a.turn('steel',[x+64,y+181,z-4],[x+64,y+181,z+21],21,19,18);
    a.turn('recess',[x+64,y+181,z+18],[x+64,y+181,z+28],14,14,14);
    a.turn('steel',[x+77,y+142,z+34],[x+77,y+142,z+65],21,20,22);
    a.turn('titanium',[x+77,y+142,z+58],[x+77,y+142,z+67],16,15,17);
    a.turn('recess',[x+77,y+142,z+66],[x+77,y+142,z+68],11,10,14);
    // Shield the oil service port with a hinged cover and a flush catch.
    a.panel('recess',z+70,5,[[x-4,y+48],[x+19,y+56],[x+34,y+98],[x+17,y+100],[x+3,y+76]]);
    a.panel('blued',z+74,5,[[x-1,y+52],[x+17,y+59],[x+30,y+95],[x+17,y+96],[x+6,y+75]]);
    a.panel('titanium',z+78,3,[[x+6,y+62],[x+16,y+65],[x+18,y+71],[x+8,y+69]]);
    a.turn('steel',[x+15,y+96,z+77],[x+30,y+91,z+77],4,4,10);
    for(const [u,v] of [[-3,38],[29,116],[38,104]])a.bolt(x+u,y+v,z+73,3.5,true);
    a.stock('team',[[x+41,y+154,y+171,29,z-4],[x+57,y+153,y+173,28,z-6]]);
  }
  const shin=a.finish();
  if(!far)shin.add(innerGland(s,true));
  return shin;
}

// A linear damper spans the rear of the knee. The steel barrel and rod
// maintain their lengths, sliding inside each other as the knee flexes.
function kneeRam(parent:T.Group,w:number,s:number,bake:GunCast) {
  function rod(upper:boolean) {
    const q=new T.Group(),a=forge(false,s);
    parent.add(q);
    a.rod('steel',[0,0,-19],[0,0,19],20,20,18);
    a.rod('titanium',[0,0,17],[0,0,22],13,12,16);
    a.rod('recess',[0,0,20],[0,0,23],6,6,10);
    if(upper){
      a.rod('steel',[0,0,0],[157,0,0],15,14,20);
      a.lathe('steel',0,0,[[36,15],[40,20],[130,19],[136,15]],18);
      a.lathe('recess',0,0,[[138,14],[140,19],[153,19],[157,16],[157,11]],20);
      a.rod('brass',[146,0,0],[151,0,0],19,19,18);
      a.pipe(4,[18,0,10],[32,0,24],[102,0,22],[118,0,17]);
    }else{
      // Eye spacing spans 235–307. Even fully extended, retain nearly
      // two rod diameters in the 157-deep sleeve behind the wiper.
      a.rod('trim',[-188,0,0],[0,0,0],10,10,18);
      a.lathe('steel',0,0,[[-33,10],[-32,14],[-20,14],[2,11]],18);
    }
    bake((upper?'barrel':'plunger')+s,a.finish(),q,w,w,w);
    return q;
  }
  const cylinder=rod(true),plunger=rod(false);
  const along=new T.Vector3(1,0,0),v=new T.Vector3();
  return (p:T.Vector3,q:T.Vector3)=>{
    cylinder.position.copy(p);
    plunger.position.copy(q);
    cylinder.quaternion.setFromUnitVectors(along,v.subVectors(q,p).normalize());
    plunger.quaternion.copy(cylinder.quaternion);
  };
}

// Inverse kinematics in the hip-to-ankle plane, with a forward pole
// slightly outboard. Grounded pads counter the simulation translation
// exactly, even during diagonal motion. Clearance is a world Y offset,
// so neither the load transfer nor the ankle angle can bury the toe.
export function titanStride(root:T.Group,carrier:T.Group,w:number,cycle:number,far:boolean,bake:GunCast){
  const unit=w*.001;
  bake('hull',transaxle(far),carrier,w,w,w);
  const legs=[1,-1].map(s=>{
    const anchor=new T.Vector3(-18,axle-titanWaist*1000,s*hip).multiplyScalar(unit);
    const k:Point=[164, -278, 91];
    const end:Point=[-194+32*s,heel-axle-k[1],56];
    const v=([x,y,z]:Point)=>new T.Vector3(x,y,s*z).multiplyScalar(unit);
    const first=v(k),second=v(end),rest=first.clone().add(second).add(anchor);
    rest.y=heel*unit;
    const l2=first.lengthSq(),diff=l2-second.lengthSq();
    const upper=first.clone().normalize(),lower=second.clone().normalize();
    // Independent ankle and knee bearings. The distal loading cylinder
    // extends along an oblique axis, distinct from the shin itself.
    const limb=new T.Group(),thigh=new T.Group(),shin=new T.Group(),pad=new T.Group();
    limb.name='limb';thigh.name='thigh';shin.name='shin';pad.name='shoe';
    limb.userData.links={first,second};
    root.add(limb);limb.add(thigh,shin,pad);
    bake('thigh'+s,femur(far,s,k),thigh,w,w,w);
    bake('shin'+s,crus(far,s,end),shin,w,w,w);
    bake('shoe'+s,loadPad(far,s),pad,w,w,w);
    const ram=far?undefined:kneeRam(limb,w,s,bake);
    const a=v([16,-138,68]),b=v([end[0]+64,end[1]+181,end[2]+34]);
    const pole=new T.Vector3(1,0,.165*s).normalize();
    const axis=new T.Vector3(),bend=new T.Vector3(),last=new T.Vector3(),at=new T.Vector3();
    return (time:number,speed:number,dir:number)=>{
      const phase=time+(s===1?0:.5);
      const p=contactPhase(phase)*speed*cycle;
      // Leave the sole stationary during the weight-bearing half.
      const lift=w*.077*speed*Math.max(0,-Math.sin(phase*2*Math.PI))**2;
      limb.position.set(rest.x+p*Math.cos(dir),rest.y+lift,rest.z+p*Math.sin(dir));
      thigh.position.copy(anchor).add(carrier.position).sub(limb.position);
      axis.copy(thigh.position).negate();
      const span=axis.length(),along=.5*(span+diff/span);
      axis.normalize();
      bend.copy(pole).addScaledVector(axis,-axis.dot(pole)).normalize()
        .multiplyScalar(Math.sqrt(Math.max(0,l2-along*along))).addScaledVector(axis,along);
      shin.position.copy(thigh.position).add(bend);
      thigh.quaternion.setFromUnitVectors(upper,bend.normalize());
      shin.quaternion.setFromUnitVectors(lower,last.copy(shin.position).negate().normalize());
      ram?.(at.copy(a).applyQuaternion(thigh.quaternion).add(thigh.position),
        last.copy(b).applyQuaternion(shin.quaternion).add(shin.position));
    };
  });
  function plant(time:number,speed:number,dir:number){
    const phase=2*Math.PI*time;
    carrier.position.set(-.006*w*speed*Math.sin(phase*2),
      w*(titanWaist-.013*speed*(1+Math.cos(phase*2+.46))),.025*w*speed*Math.sin(phase));
    for(const leg of legs)leg(time,speed,dir);
  }
  plant(0,0,0);
  return plant;
}
