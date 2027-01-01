import {titanExchangers} from './walkerMachinery.ts'
import * as T from 'three';
import {forge} from './walkingPress.ts';
import {makeShell,type Point,type Surface} from './hulls.ts';
import {TITAN_AXES} from '../../../shared/titanJoints.ts';

type Mill=ReturnType<typeof forge>;

// Castings meet on machined faces. Cable runs come out of the backs of
// sockets and are bent round the outside of the moving clevis.
function umbilical(g:T.Group,s:number,label:Surface,r:number,...line:Point[]){
  const path=new T.CatmullRomCurve3(line.map(([x,y,z])=>new T.Vector3(x,y,z*s).multiplyScalar(.001)));
  const mesh=new T.Mesh(new T.TubeGeometry(path,line.length*3,r*.001,9,false));
  mesh.name=label;g.add(mesh);
}

// Two heat exchangers above the shoulder blades. Inboard return pipes
// curve into the spine, leaving a good view of the radiators from behind.
function exchanger(g:T.Group,m:Mill,s:number,far:boolean,aa:boolean) {
  const z=aa?133:112,h=aa?345:s>0?405:377;
  m.stock('steel',[[-233,128,274,36,z],[-197,97,h-41,46,z],[-153,109,h-19,44,z],[-101,151,291,27,z]],.24);
  m.stock('recess',[[-238,181,h-14,32,z],[-191,179,h,41,z],[-151,211,h-3,39,z]],.21);
  m.stock('armor',[[-237,h-31,h-17,28,z],[-207,h-19,h+9,41,z],[-165,h-14,h+12,37,z],[-138,h-40,h-19,29,z]]);
  m.stock('armor',[[-249,118,193,25,z],[-213,114,209,39,z],[-138,91,227,50,z]]);
  m.rod('brass',[-228,201,z+33],[-224,h-23,z+34],7,8,far?5:14);
  if(far)return;
  for(let j=0;j<10;j++){
    const y=213+j*(h-241)/9;
    m.stock('steel',[[-241,y-3,y+3,28,z],[-207,y+2,y+8,33,z],[-155,y+1,y+4,40,z]],.08);
    m.rod('steel',[-229,y+3,z+36],[-166,y+3,z+39],3,3,8);
  }
  m.rod('steel',[-182,215,z+46],[-178,h-25,z+47],6,7,12);
  m.stock('steel',[[-233,h-19,h-5,10,z],[-209,h-1,h+13,10,z],[-152,h-5,h+2,10,z]]);
  m.vent(-183,h+11,z,43,37);
  for(const sign of [-1,1]){
    umbilical(g,s,'brass',5,[-232,203,z+sign*28],[-244,188,z+sign*29],[-243,145,z+sign*29],[-213,123,z+sign*23]);
    m.bolt(-161,h+10,z+sign*26,3);
  }
  umbilical(g,s,'rubber',10,[-159,h-23,z],[-118,h-34,z-13],[-115,296,z-43],[-109,256,29]);
  m.rod('steel',[-214,156,z],[-249,156,z],19,16,20);
  m.rod('recess',[-247,156,z],[-251,156,z],13,12,19);
  m.rod('trim',[-239,156,z],[-249,156,z],17,17,19);
}

function breastplate(m:Mill,far:boolean) {
  // A swept rib descends to the narrow armored keel. The visor sits
  // behind the projecting upper lip instead of on a separate turret.
  m.stock('recess',[[-95,91,242,95],[43,73,276,159],[147,163,285,165],[214,189,263,124],[240,202,243,97]],.43);
  m.stock('steel',[[-45,188,304,94],[95,176,318,149],[178,217,295,143],[212,223,280,124]],.41);
  m.stock('glass',[[134,213,300,129],[214,219,291,114],[241,232,267,96],[243,242,262,84]],.32);
  m.stock('armor',[[-119,261,291,81],[-30,265,342,117],[71,284,346,129],[157,269,329,138],
    [224,264,301,129],[251,264,278,102]],.38);
  m.stock('armor',[[91,151,217,88],[139,101,219,122],[191,156,222,128],[231,192,236,98],[245,214,228,80]],.37);
  m.stock('steel',[[22,42,151,61],[92,29,158,64],[144,89,195,71],[187,131,203,52]],.35);
  m.stock('armor',[[87,34,132,38],[125,7,181,36],[153,43,183,30],[197,129,194,25],[211,169,189,21]],.39);
  m.stock('armor',[[156,312,326,39],[206,294,309,74],[234,279,289,56]],.24);
  for(const s of [-1,1]){
    m.rod('light',[242,246,64*s],[244,246,64*s],far?6:4,4,12);
    if(far)continue;
    m.rod('steel',[242,238,s*81],[244,270,s*92],4,5,12);
    m.rod('recess',[239,242,s*71],[244,242,s*71],8,8,14);
    m.rod('heat',[244,243,s*71],[245,243,s*71],5,4,16);
    m.rod('light',[244,246,s*32],[244,246,s*58],1.6,1.6,11);
    m.optic(241,219,s*59,9,'glass');
    m.stock('trim',[[227,219,227,22,s*45],[244,221,228,19,s*45]]);
    for(let i=0;i<4;i++){
      const z=s*(47+i*8);
      m.rod('recess',[228,181+i*3,z],[235,216,z],2,3,8);
    }
  }
  if(far)return;
  m.stock('armor',[[-34,318,350,63],[29,334,358,66],[109,331,345,41],[164,317,327,19]],.24);
  m.stock('steel',[[-11,344,358,26],[34,347,365,22],[81,339,357,19]]);
  m.lathe('recess',351,0,[[65,13],[89,10],[91,6],[82,6]],22);
  m.optic(89,351,0,7,'glass');
  m.rod('steel',[244,243,-25],[244,243,25],5,5,14);
  m.rod('trim',[244,246,-22],[244,246,22],1,1,9);
  m.rod('recess',[247,242,-24],[247,242,24],3,3,9);
  m.stock('steel',[[135,42,113,30],[162,74,125,24],[191,124,159,27]],.31);
  m.rod('steel',[149,58,-30],[149,58,30],14,14,22);
  for(const j of [-1,0,1])m.stock('recess',[[147,54,64,3,j*13],[188,115,129,3,j*13]]);
}

// Two overlapping shells bridge the recessed shoulder drives. The cover
// moves with the torso, the outboard disk is still visible in the slot.
function collar(g:T.Group,m:Mill,s:number,far:boolean,aa:boolean) {
  const dy=s<0?0:12;
  m.sheet('steel',40,[-128,71,158,298,303],[-61,107,231,340,318+dy],
    [35,95,270,339,332+dy],[84,112,259,317,307+dy],[130,108,188,302,271+dy]);
  m.sheet('armor',28,[-116,78,147,311,327],[-76,82,233,334,357+dy],
    [-4,100,265,348,371+dy],[50,105,252,343,356+dy],[116,121,216,313,295+dy],[153,116,159,293,273]);
  m.sheet('steel',17,[-95,147,205,333,347+dy],[-52,135,209,346,363+dy],
    [3,147,205,361,373+dy],[43,145,198,352,365+dy],[83,158,183,332,330+dy]);
  m.sheet('team',10,[-85,215,220,356+dy,358+dy],[-37,219,239,368+dy,374+dy],
    [23,231,256,365+dy,370+dy],[57,222,241,347+dy,351+dy],[105,199,213,305+dy,306+dy]);
  // A pulley housing below the pauldron carries one brace into the
  // rotating lumbar race. It stays radially inside both elbows.
  m.turn('recess',[23,14,76],[34,139,159],33,42,16);
  m.turn('steel',[25,18,68],[49,103,127],32,26,20);
  m.turn('trim',[45,95,119],[57,164,172],18,18,18);
  m.panel('armor',87,29,[[-58,61],[-23,16],[13,23],[46,107],[75,156],[41,148],[-27,131]]);
  m.sheet('armor',52,[69,8,79,87,133],[104,17,99,73,132],[129,13,94,97,140],[153,13,67,143,176]);
  m.stock('steel',[[183,210,252,25,119],[214,222,247,22,113],[232,228,251,16,95]],.22);
  m.stock('glass',[[196,227,256,25,120],[225,228,265,20,111],[243,234,263,13,88]],.23);
  m.optic(242,247,85,12,'light');
  if(far){
    m.sheet('recess',13,[-65,151,186,350+dy,356+dy],[-19,142,194,366+dy,379+dy],[28,152,188,363+dy,371+dy]);
    if(!aa)m.sheet('steel',22,[7,76,113,355,349],[72,71,136,361,353],[154,68,119,334,325],[211,63,89,308,302]);
    return;
  }
  m.journal(49,145,146,24,23);
  m.stock('recess',[[-87,342,350+dy,21,179],[-25,350,364+dy,24,178],[35,345,359+dy,17,179]],.13);
  // Shielded intakes. Individual transverse vanes project from each slot.
  for(let j=0;j<6;j++){
    const x=-67+18*j,y=362+dy-Math.abs(x+3)*.185;
    m.sheet('steel',10,[x,152,193,y-2,y+5],[x+8,153,194,y+4,y+11],[x+12,154,193,y+3,y+9]);
  }
  for(const [x,y,z] of [[-66,351,222],[-9,365,244],[61,338,219],[94,311,175]])m.bolt(x,y+dy,z,4);
  for(const j of [-1,1]){
    const dz=j*21;
    m.piston([-36+dz,39,77],[-56+dz,158,164],14);
    m.turn('brass',[91,124,98+dz],[133,177,120+dz],6,6,12);
    umbilical(g,s,'steel',5,[-72,253,92+dz],[-98,269,154+dz],[-95,270,244+dz],[-61,301,289+dz]);
  }
  m.turn('steel',[68,252,171],[71,263,254],12,13,16);
  m.turn('trim',[69,256,186],[70,261,232],9,10,13);
  m.pipe(5,[127,245,156],[107,252,212],[48,193,189],[-6,185,152]);
  m.optic(228,244,109,9,s<0?'heat':'glass');
  m.optic(221,238,127,6,'glass');
  if(aa)return;
  m.stock('recess',[[7,329,345,21,82],[61,325,353,29,86],[118,316,336,17,81],[155,314,328,13,77]],.35);
  m.sheet('armor',19,[12,74,104,343,344],[51,71,132,358,351],
    [104,76,134,353,336],[165,66,117,336,320],[208,57,95,307,304]);
  m.sheet('steel',10,[17,47,71,347,350],[74,49,72,357,358],
    [134,49,71,339,341],[188,43,61,317,322],[202,47,56,305,308]);
  m.pipe(3,[110,340,87],[130,347,89],[175,327,83],[181,318,81]);
  m.bolt(96,342,118,4);
}

// The commander's optic retracts into a recess beneath the AA ring.
// Its glass faces forward under a visor, with a second lateral finder.
function director(m:Mill,far:boolean) {
  m.stock('steel',[[-111,285,312,32],[-55,313,357,61],[21,337,362,53],[82,331,352,43],[147,322,337,26]],.32);
  m.stock('recess',[[-63,335,353,41],[-21,341,369,44],[88,346,359,29],[136,328,341,18]],.22);
  m.stock('armor',[[-54,340,359,32],[-24,354,378,38],[54,354,371,28],[131,334,348,21],[168,321,329,10]],.28);
  m.turn('steel',[1,355,-5],[1,376,-5],42,38,24);
  m.turn('recess',[1,374,-5],[1,381,-5],35,33,28);
  m.turn('armor',[1,378,-5],[1,392,-5],31,28,28);
  m.optic(41,380,-6,15,'glass');
  if(far)return;
  m.optic(34,379,17,9,'light');
  m.stock('armor',[[-23,382,395,19],[-7,388,399,25],[21,385,398,24],[44,391,394,18]],.31);
  m.rod('steel',[-26,392,-5],[-26,410,-5],4,4,11);
  m.rod('trim',[-26,407,-5],[-35,453,-5],1.6,.9,7);
  m.turn('recess',[-71,315,44],[-71,324,44],30,32,22);
  m.turn('armor',[-71,323,44],[-71,329,44],29,28,22);
  m.pipe(3,[-82,326,51],[-81,336,49],[-63,336,49],[-64,326,51]);
  for(const s of [-1,1]){
    m.rod('steel',[62,362,s*21],[118,343,s*15],3,4,11);
    m.rod('recess',[71,359,s*21],[91,352,s*19],4,4,11);
    m.bolt(139,345,s*11,3);
  }
}

export const titanShoulderX=-.051;
export function titanShoulderY(side:number){return side<0?.297:.284}
// The shoe travels on a sector centered just ahead of the trunnions.
// Keep the full .113 W sweep of the open breech ahead of the shoe.
export const titanChinFork=.150;
export const titanChinOrbit=-.046;
export function titanHalfAxle(slot:number){return slot===0?.117:.111}

// Sliding the back of the fork under the visor cuts the cannon's muzzle
// sweep without taking any traverse away from the gunner.
function chinTrack(far:boolean){
  const {tools,finish}=makeShell(far);
  const center=TITAN_AXES.chin[0]-titanChinOrbit, radius=titanChinFork-titanChinOrbit;
  const n=far?8:20;
  function rail(tag:Surface,w:number,y:number,h:number){
    tools.shell(tag,Array.from({length:n+1},(_,i)=>{
      const a=.96*(i/n-.5),c=Math.cos(a),s=Math.sin(a);
      const at=(r:number,v:number):Point=>[center-r*c,v,r*s];
      return [at(radius-w,y),at(radius-w,y+h),at(radius+w,y+h),at(radius+w,y)];
    }));
  }
  rail('steel',.024,.153,.016);
  rail('recess',.020,.148,.008);
  if(!far)rail('trim',.016,.147,.003);
  return finish();
}

function shoulder(g:T.Group,m:Mill,s:number,far:boolean){
  const z=Math.abs((s<0?TITAN_AXES.right:TITAN_AXES.left)[2])*1000;
  const hub=titanShoulderY(s)*1000;
  m.turn('steel',[5,hub,99],[5,hub,z],66,69,28);
  m.turn('recess',[5,hub,164],[5,hub,312],80,74,26);
  m.turn('armor',[5,hub,199],[5,hub,255],85,83,30);
  m.turn('steel',[5,hub,246],[5,hub,262],85,84,30);
  m.turn('recess',[5,hub,260],[5,hub,273],82,81,30);
  m.turn('steel',[5,hub,286],[5,hub,317],83,84,30);
  m.journal(5,hub,z,79,69);
  m.sheet('steel',38,[-92,z-47,z+38,hub+37,hub+21],[-52,z-66,z+69,hub+95,hub+81],
    [30,z-71,z+78,hub+103,hub+92],[86,z-44,z+48,hub+71,hub+49]);
  m.sheet('armor',30,[-94,z-55,z+51,hub+51,hub+35],[-62,z-75,z+69,hub+106,hub+95],
    [8,z-67,z+78,hub+121,hub+102],[64,z-51,z+68,hub+97,hub+86],[87,z-17,z+37,hub+78,hub+63]);
  // A double lip protects the ram purge port. Its outboard half
  // stays open so the eye can follow the shoulder's circular race.
  m.sheet('recess',14,[-51,z-41,z+31,hub+111,hub+104],[-9,z-41,z+29,hub+124,hub+115],[38,z-35,z+19,hub+113,hub+108]);
  m.sheet('armor',13,[-62,z+16,z+43,hub+105,hub+98],[-14,z+24,z+62,hub+119,hub+111],[33,z+13,z+59,hub+112,hub+104],[70,z-2,z+34,hub+95,hub+81]);
  m.sheet('steel',10,[-42,z-34,z+21,hub+113,hub+107],[-12,z-29,z+14,hub+128,hub+124],[24,z-27,z+2,hub+120,hub+116]);
  if(!far){
    for(let j=0;j<5;j++) {
      const x=-35+j*13,y=hub+121-Math.abs(x+10)*.26;
      m.sheet('steel',11,[x,z-25,z+22,y+4,y-2],[x+6,z-25,z+22,y+12,y+4]);
    }
    for(let j=0;j<9;j++){
      const a=(j-.5)*Math.PI*2/9;
      const x=5+80*Math.cos(a),y=hub+80*Math.sin(a);
      m.rod('steel',[x,y,270],[x,y,292],5,5,10);
      m.bolt(x,y,292,3,true);
    }
    m.sheet('team',11,[-67,z-50,z+52,hub+102,hub+99],[-43,z-54,z+64,hub+119,hub+105]);
    m.rod('trim',[8,hub,186],[8,hub,193],82,82,28);
    m.rod('steel',[8,hub,264],[8,hub,269],85,86,28);
    m.rod('brass',[8,hub,273],[8,hub,281],79,79,26);
    m.rod('recess',[8,hub,311],[8,hub,317],84,84,26);
    m.piston([-104,177,112],[-39,213,z],17);

    m.stock('steel',[[-22,hub+95,hub+127,9,z-45],[47,hub+79,hub+109,10,z-50]]);
    for(const j of [-1,1]){
      m.bolt(9,hub+112,z+j*49,5);
      m.rod('steel',[-14,hub+83,z+j*60],[45,hub+85,z+j*58],7,8,11);
      umbilical(g,s,'rubber',8,[-77,hub-37,158+j*12],[-120,hub-99,232+j*16],
        [-115,hub-81,z+j*21],[-62,hub+11,z+j*19]);
    }
    m.optic(74,hub+56,z+16,11,'light');
    m.optic(67,hub+55,z+40,7,'glass');
  }
}

// The shoulder rotor carries a deep, tapered box beam. Its cross-pin
// spreads the load to the two sides of the gun, clear of the returning
// breech. The split between the shroud and lower spar exposes the lift ram.
export function titanUpper(far:boolean,s:number,length:number,width:number) {
  const g=new T.Group(),m=forge(far,s);
  const l=length*1000,w=width*1000;
  m.turn('recess',[0,-6,0],[-6,-l,0],56,40,22);
  m.stock('steel',[[-68,-l+88,-82,27],[-42,-l+16,-32,55],[7,-l+14,-17,52],[31,-l+85,-65,31]],.34);
  m.panel('armor',35,28,[[-57,-48],[-67,-149],[-39,-l+81],[-2,-l+60],[21,-162],[28,-44]]);
  m.sheet('armor',82,[-68,-35,46,-86,-71],[-44,-57,64,-47,-37],
    [13,-53,65,-56,-41],[39,-40,47,-104,-78]);
  m.panel('steel',59,9,[[-64,-86],[-66,-145],[-46,-206],[-24,-203],[-10,-119],[-36,-84]]);
  m.panel('team',61,10,[[-59,-90],[-61,-121],[-13,-153],[-9,-116]]);
  // Fork casting and the common oil bath at the elbow.
  m.turn('steel',[0,-l,-w],[0,-l,w],38,39,22);
  m.journal(0,-l,0,52,w-13);
  m.turn('recess',[0,-l,-w+11],[0,-l,-w-10],45,41,20);
  m.turn('steel',[0,-l,-w-7],[0,-l,-w-18],33,30,20);
  m.piston([39,-91,5],[22,-l+17,5],18);
  if(!far){
    m.rod('steel',[35,-92,-23],[35,-92,31],22,19,18);
    m.bolt(35,-92,31,9,true);
    m.rod('trim',[-34,-181,61],[-13,-l+30,55],6,5,13);
    m.panel('armor',47,14,[[-28,-l+31],[-12,-l+52],[10,-l+39],[21,-178],[-9,-213]]);
    for(const side of [-1,1]){
      m.turn('brass',[-49,-128,side*46],[-27,-l+32,side*43],5,5,12);
      m.turn('steel',[0,-l,side*69],[0,-l,side*81],53,50,23);
      umbilical(g,s,'rubber',8,[-33,-22,side*42],[-80,-94,side*50],[-78,-180,side*45],
        [-61,-l+28,side*57],[-34,-l,side*70]);
      m.bolt(-46,-92,side*62,4,true);
    }
    m.pipe(5,[-55,-148,56],[-68,-166,44],[-63,-202,39],[-42,-l+21,47]);
    for(let i=0;i<3;i++)m.bolt(-49+i*17,-134-i*11,68,3,true);
  }
  g.add(m.finish());
  return g;
}

// Split telescoping cheeks. Arms pivot at the shoulder on a transverse
// pin and independently run in/out at the elbow as the receiver slews.
// The guides overlap at full extension. No joint or jack is scaled.
export function titanRam(far:boolean,side:number,distal:boolean,heavy:boolean) {
  const g=new T.Group(),m=forge(far,side);
  const reach=heavy?253:261;
  if(!distal) {
    m.stock('recess',[[-19,-28,24,17],[51,-49,39,24],[157,-43,31,22],[reach,-36,24,18]],.29);
    m.panel('steel',5,15,[[-23,-18],[27,-55],[118,-47],[reach,-36],[reach,21],[126,35],[33,42]]);
    m.panel('armor',17,12,[[22,-32],[54,-57],[164,-43],[202,-20],[128,19],[51,32]]);
    m.panel('team',29,4,[[46,-28],[62,-41],[83,-36],[62,23],[49,26]]);
    m.turn('steel',[51,25,0],[reach-12,13,0],18,17,14);
    m.sheet('armor',17,[86,-21,18,40,44],[159,-25,24,41,39],[211,-21,21,29,35],[reach-9,-17,17,24,29]);
    m.turn('steel',[reach-44,-16,0],[reach,-16,0],22,21,17);
    m.turn('recess',[reach-8,-16,0],[reach+2,-16,0],22,19,17);
    m.panel('steel',20,7,[[reach-57,-30],[reach,-37],[reach+4,-23],[reach+2,23],[reach-22,29],[reach-35,3]]);
    m.turn('steel',[0,0,5],[0,0,31],35,36,20);
    m.turn('recess',[0,0,29],[0,0,35],30,28,22);
    m.turn('steel',[0,0,33],[0,0,39],19,15,15);
    if(!far){
      m.turn('steel',[0,0,34],[0,0,37],25,24,20);
      m.turn('brass',[0,0,37],[0,0,38],18,17,20);
      m.bolt(0,0,37,5,true);
      m.bolt(reach-12,-22,27,4,true);
      m.bolt(reach-12,11,27,4,true);
      m.rod('trim',[23,36,12],[140,24,15],4,4,10);
      m.pipe(4,[6,-26,17],[51,-54,14],[157,-45,15],[211,-33,11],[227,-23,8]);
      m.panel('recess',28,5,[[82,-25],[123,-24],[142,-14],[123,-3],[79,8]]);
      for(const x of [87,98,109,120])m.rod('steel',[x,-24,34],[x+8,(90-x)*.14,34],3,3,8);
      m.bolt(38,9,29,4,true); m.bolt(149,-28,30,4,true);
      m.turn('steel',[157,13,5],[168,12,5],17,17,17);
    }
  } else {
    // Rod, retainer, forked eye and cheek at the gun's true pitch axis.
    m.stock('recess',[[-281,-29,19,9],[-83,-32,23,10],[-32,-31,28,13]],.22);
    m.turn('trim',[-281,-16,0],[-53,-16,0],14,14,far?7:15);
    m.turn('steel',[-273,12,0],[-36,12,0],13,15,far?6:13);
    m.stock('steel',[[-142,-35,19,15],[-81,-46,33,20],[-41,-44,35,20],[-7,-25,18,17]],.26);
    m.panel('armor',11,14,[[-124,-36],[-87,-49],[-31,-45],[-9,-25],[-12,21],[-39,46],[-69,37],[-94,0]]);
    m.panel('steel',19,8,[[-142,-26],[-119,-38],[-79,-33],[-46,-12],[-65,17],[-116,26],[-138,12]]);
    if(!far){
      m.turn('brass',[-150,-16,0],[-145,-16,0],16,16,16);
      m.turn('steel',[-144,12,0],[-69,12,0],16,18,15);
      m.turn('trim',[-248,15,8],[-119,15,8],5,5,10);
      m.pipe(4,[-129,-30,18],[-92,-47,20],[-55,-49,21],[-25,-36,18]);
      m.bolt(-69,4,27,5,true);m.bolt(-112,-12,27,4,true);
    }
  }
  g.add(m.finish());
  return g;
}

// Separate cheek journals leave a clear central tunnel at every elevation.
export function titanAxle(far:boolean,half:number) {
  const g=new T.Group(),z=half*1000;
  for(const side of [-1,1]){
    const m=forge(far,side);
    m.turn('steel',[0,0,z-43],[0,0,z+25],31,32,23);
    m.turn('recess',[0,0,z-15],[0,0,z+28],46,47,23);
    m.turn('steel',[0,0,z+25],[0,0,z+32],42,40,22);
    m.turn('recess',[0,0,z+30],[0,0,z+37],29,26,20);
    m.turn('trim',[0,0,z+35],[0,0,z+39],13,11,16);
    m.turn('recess',[0,0,z-25],[0,0,z-16],48,49,24);
    m.turn('steel',[0,0,z-17],[0,0,z-8],46,42,24);
    m.panel('steel',z-32,11,[[-78,-21],[-44,-44],[39,-37],[89,-4],[58,22],[6,43],[-49,31]]);
    if(!far) {
      m.turn('brass',[0,0,z-9],[0,0,z-5],36,35,23);
      m.bolt(-55,-8,z-21,6,true);
      m.bolt(55,-9,z-21,6,true);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        m.bolt(34*Math.cos(a),34*Math.sin(a),z+32,3,true);
      }
    }
    g.add(m.finish());
  }
  return g;
}

export function titanClaw(far:boolean) {
  const m=forge(far,1);
  m.stock('steel',[[-55,-24,26,45],[6,-41,49,61],[35,-37,50,48]],.28);
  m.journal(0,0,0,39,72);
  for(const sign of [-1,1]) {
    m.rod('steel',[17,0,sign*31],[48,6,sign*37],27,18,17);
    m.panel('steel',sign*39-11,22,[[28,6],[52,-46],[108,-52],[73,6],[41,26]]);
    m.turn('steel',[88,-42,sign*38],[91,-87,sign*19],15,9,12);
    m.rod('rubber',[91,-87,sign*19],[84,-94,sign*11],10,8,13);
  }
  return m.finish();
}


export function titanFrame(far:boolean,chin:boolean,aa:boolean) {
  const g=new T.Group(),m=forge(far,1);
  m.turn('steel',[0,-2,0],[0,66,0],98,81,35);
  m.turn('recess',[0,28,0],[0,171,0],68,90,32);
  m.stock('steel',[[-173,97,174,41],[-129,61,255,133],[-54,76,288,169],[107,118,280,163],
    [171,168,268,103]],.4);
  m.stock('armor',[[-196,133,204,63],[-176,113,260,92],[-142,114,281,141],[-102,107,261,128]],.29);
  breastplate(m,far);
  if(!aa)director(m,far);
  if(chin){
    const x=1000*(TITAN_AXES.chin[0]-titanChinFork);
    m.stock('steel',[[97,91,149,48],[165,123,167,55],[x-24,151,181,84],[x+14,157,172,84]],.24);
    g.add(chinTrack(far));
    if(!far)for(const side of [-1,1]){
      m.rod('steel',[x+28,161,side*83],[x+45,161,side*83],9,8,14);
      m.rod('trim',[x+44,161,side*83],[x+48,161,side*83],4,4,8);
    }
  }
  if(aa){
    m.stock('steel',[[-28,275,345,55],[48,311,381,80],[137,305,399,61],[189,337,386,49]],.31);
    m.turn('steel',[164,353,0],[164,414,0],66,54,30);
    m.turn('recess',[164,394,0],[164,427,0],55,44,26);
    m.turn('trim',[164,398,0],[164,405,0],55,55,24);
  }
  if(!far) {
    m.turn('brass',[0,23,0],[0,34,0],93,89,32);
    m.turn('steel',[0,28,0],[0,42,0],93,95,32);
    m.stock('steel',[[-259,141,205,47],[-234,114,239,61],[-176,98,245,67]]);
    m.stock('recess',[[-225,211,276,54],[-148,208,281,68]]);
    m.vent(-182,278,0,73,87);
    for(let j=0;j<7;j++){
      const z=(j-3)*11;
      m.rod('trim',[-244,163,z],[-261,173,z],3,3,8);
    }
  }
  g.add(m.finish());
  for(const s of [-1,1]){
    const h=forge(far,s);
    h.piston([-82,39,43],[-106,171,97],19);
    h.piston([42,48,79],[72,142,137],15);
    // The undercut between the ribs exposes pressure couplings and
    // the elastic loom feeding each arm through the lumbar turntable.
    h.sheet('steel',34,[-123,112,133,179,157],[-3,80,157,141,137],
      [106,64,160,165,126],[164,61,115,171,164]);
    h.panel('steel',136,39,[[-76,184],[-62,207],[74,262],[164,219],[114,160],[28,137]]);
    h.stock('armor',[[-67,222,293,31,124],[15,198,329,46,131],
      [117,187,303,49,148],[201,215,281,16,124]],.44);
    h.sheet('armor',42,[32,97,179,177,170],[131,67,194,205,182],
      [183,76,158,227,194],[235,65,99,223,213]);
    if(!far){
      h.panel('recess',172,6,[[26,211],[70,282],[146,261],[167,223],[89,202]]);
      h.panel('armor',179,9,[[34,217],[73,271],[131,257],[144,231],[85,210]]);
      h.rod('recess',[101,243,179],[101,243,194],17,17,15);
      h.bolt(101,243,194,9,true);
      for(let j=0;j<5;j++){
        const y=135-j*10;
        h.rod('steel',[-54,y,115-j*6],[74,y+24,133-j*6],7,7,9);
      }
      h.rod('steel',[81,101,106],[116,202,151],9,7,13);
      h.rod('steel',[107,93,73],[169,196,115],9,13,14);
      h.rod('brass',[139,144,94],[151,160,100],12,12,15);
      h.optic(214,220,121,9);
      h.optic(213,205,117,6,'light');
      h.optic(204,206,133,6,'glass');
      // Workshop access and articulated recovery jacks under the pack.
      h.turn('steel',[-167,71,66],[-192,189,59],23,31,19);
      h.turn('recess',[-159,54,66],[-184,126,59],18,18,15);
      h.turn('trim',[-168,89,66],[-174,99,66],21,21,16);
      h.rod('steel',[-189,97,28],[-189,97,77],25,24,21);
      h.bolt(-189,97,78,9,true);
      h.panel('armor',97,17,[[-212,104],[-172,98],[-122,159],[-126,231],[-188,215]]);
      umbilical(g,s,'rubber',12,[-169,194,53],[-147,98,75],[-99,57,92],[-44,41,71]);
      umbilical(g,s,'brass',6,[-172,193,76],[-156,89,84],[-111,58,97],[-59,28,67]);
      umbilical(g,s,'steel',6,[73,47,39],[116,91,87],[104,151,126],[128,191,150]);
    }
    const rotor=new T.Group(),bearing=forge(far,s);
    shoulder(rotor,bearing,s,far);
    rotor.add(bearing.finish());
    rotor.position.x=titanShoulderX-.005;
    g.add(rotor);
    collar(g,h,s,far,aa);
    exchanger(g,h,s,far,aa);
    g.add(h.finish());
  }
  if(!far)titanExchangers(g,aa)
  return g;
}

// The chin's sliding block drops below the chamber. Seat the cradle on
// two stub axles so the entire channel behind and below the gun is open.
export function titanChinCuff(far:boolean){
  const g=new T.Group();
  for(const s of [-1,1]){
    const m=forge(far,s);
    m.turn('steel',[0,0,23],[0,0,54],16,19,22);
    m.turn('recess',[0,0,37],[0,0,46],25,24,22);
    m.panel('steel',34,8,[[-62,-12],[-28,-25],[19,-20],[37,1],[11,26],[-43,21]]);
    m.panel('armor',39,7,[[-58,-6],[-36,-19],[-13,-12],[-22,18],[-43,23]]);
    if(!far){
      m.turn('brass',[0,0,45],[0,0,48],19,19,23);
      m.bolt(-45,9,46,4,true);
      m.bolt(-29,-9,46,3,true);
    }
    g.add(m.finish());
  }
  return g;
}

// The roof flak station uses a compact split ball race.
export function titanCuff(far:boolean){
  const g=new T.Group();
  const m=forge(far,1);
  m.turn('steel',[-69,0,-74],[-69,0,74],56,56,26);
  m.stock('recess',[[-159,-41,39,46],[-106,-83,71,69],[-29,-68,62,73],[-12,-33,41,57]],.32);
  m.stock('armor',[[-166,-28,28,41],[-132,-47,49,68],[-71,-14,81,69],[-15,39,72,53]],.32);
  g.add(m.finish());
  for(const s of [-1,1]){
    const a=forge(far,s);
    a.journal(-31,0,87,56,22);
    a.panel('steel',75,14,[[-111,-51],[-7,-67],[60,-49],[86,12],[15,71],[-54,56],[-107,-18]]);
    a.panel('armor',89,11,[[-125,4],[-99,-41],[-58,-25],[-37,35],[-54,72],[-106,38]]);
    if(!far){
      a.panel('team',99,5,[[-103,16],[-95,-22],[-82,-15],[-79,31]]);
      a.rod('trim',[-85,-67,73],[64,-47,84],7,9,13);
      a.bolt(-64,53,99,4,true);
      a.bolt(46,-27,89,5,true);
      a.stock('steel',[[-98,59,75,18,31],[-47,69,85,13,79],[24,61,78,9,86]]);
    }
    g.add(a.finish());
  }
  g.scale.setScalar(.452);
  return g;
}

// Swivel fork between the auxiliary station and its pitch journals.
export function titanClevis(far:boolean,lead:number,chin:boolean){
  const g=new T.Group(),x=lead*1000,d=chin?62:48;
  if(chin){
    const shoe=forge(far,1);
    shoe.turn('steel',[0,0,0],[0,29,0],21,17,23);
    shoe.turn('brass',[0,25,0],[0,30,0],19,19,23);
    shoe.turn('recess',[0,30,0],[0,35,0],21,21,23);
    g.add(shoe.finish());
  }
  for(const s of [-1,1]){
    const m=forge(far,s);
    m.turn('steel',[0,0,8],[0,0,d],d*.37,d*.45,18);
    m.panel('steel',d-13,23,[[-16,-22],[x-11,-28],[x+8,-13],[x+12,13],[x-12,22],[9,27],[-16,12]]);
    m.panel('armor',d+7,13,[[-9,-20],[x*.61,-19],[x-16,7],[x*.44,25],[3,27],[-14,12]]);
    m.turn('steel',[x,0,d-13],[x,0,d+17],21,23,20);
    m.turn('recess',[x,0,d+15],[x,0,d+21],18,15,20);
    m.turn('trim',[x,0,d+19],[x,0,d+23],9,6,16);
    if(!far){
      m.pipe(3,[0,0,d+8],[26,-19,d+19],[x-22,-21,d+21],[x-5,-17,d+16]);
      m.bolt(9,7,d+21,4,true);
      m.bolt(x-31,1,d+21,3,true);
      m.rod('steel',[x-51,13,d+23],[x-29,18,d+21],4,4,9);
    }
    g.add(m.finish());
  }
  return g;
}
