import * as T from 'three'
import { millShell } from './bipedShell.ts'
import { monolithBed as keep } from '../../../shared/mountgeo.ts'
import { forge } from './walkingPress.ts'
import { mantleForge } from './mantleForge.ts'
import type { Tooling } from './platforms.ts'

export { keep }

// A narrow, sleeved lumbar drive. The lower seals remain on the pelvis
// while the upper ribs, head and both arms turn with the battery.
export function monolithTub(h:Tooling,far:boolean){
  const {sides}=millShell(h,far,1,1.16)
  const {rod,stock}=sides()
  const n=far?10:32
  rod('steel',[0,-45,0],[0,92,0],108,93,n)
  rod('recess',[0,42,0],[0,143,0],94,93,n)
  rod('steel',[0,99,0],[0,121,0],107,110,n)
  rod('brass',[0,121,0],[0,128,0],99,99,n)
  stock('armor',[[48,-92,-3,76],[92,-104,46,116],[124,-82,63,97],[147,-34,27,61]])
  stock('steel',[[128,-83,23,41],[147,-41,24,53],[157,-38,7,33]])
  for(const s of [-1,1]){
    const f=sides(s)
    f.rod('steel',[-38,-24,104],[-66,82,71],24,26,14)
    f.rod('trim',[-63,67,74],[-68,114,79],14,14,12)
    f.stock('armor',[[-133,-97,2,33,93],[-79,-61,52,47,108],[-26,-24,29,31,91]])
    f.stock('armor',[[9,-41,41,18,101],[64,-57,68,27,116],[113,-51,39,18,107]])
    if(!far){
      for(const y of [28,51,74])f.rod('steel',[2,y,91],[37,y+7,101],12,12)
      f.rod('steel',[90,-28,74],[108,86,71],13,11)
      f.rod('trim',[108,81,71],[86,115,72],7,7)
    }
  }
}

type Mill=ReturnType<typeof mantleForge>

// A raised command helmet. The brow overhangs a continuous inset
// ballistic visor. A dark chin and armored side microphones protect
// the return sweep under the forward rim.
function command(f:Mill,far:boolean){
  const {press,turn}=f
  turn('recess',[12,441,0],[33,565,0],89,60,26)
  turn('steel',[18,482,0],[21,506,0],96,92,28)
  turn('recess',[19,499,0],[20,510,0],94,86,28)
  turn('steel',[23,511,0],[27,526,0],76,74,28)
  press('steel',[516,30,104,45],[555,-25,143,74],[613,-51,151,88,0,11],[646,-16,126,78])
  press('armor',[520,82,123,32],[543,75,152,47,0,12],[571,79,162,68,0,11],[588,79,148,79])
  press('recess',[547,127,161,23],[561,129,173,28],[582,139,169,36])
  press('recess',[577,105,165,58,0,5],[603,86,177,85,0,11],[626,77,173,84,0,9])
  press('glass',[580,142,172,60,0,8],[596,118,181,83,0,11],[613,112,178,85,0,8])
  press('heat',[597,158,183,64,0,8],[603,151,181,73,0,7])
  press('armor',[612,-21,181,91,0,8],[635,-42,168,91,0,5],[661,-26,135,81],[677,2,113,55],[683,20,82,41])
  f.cast('steel',[-26,656,668,22],[0,655,686,31],[84,666,691,21],[121,661,670,17])
  if(!far){
    f.vent(43,688,0,54,26)
    for(let i=0;i<3;i++)f.turn('steel',[174,559+i*7,-18],[174,559+i*7,18],2,2,7)
    f.turn('steel',[-28,584,-75],[-34,715,-77],5,3,8)
    f.turn('steel',[-24,599,76],[-29,681,77],5,4,8)
  }
}

function thorax(f:Mill,far:boolean){
  const {press,turn}=f
  turn('steel',[0,0,0],[0,52,0],112,116,24)
  turn('recess',[0,35,0],[0,78,0],108,97,24)
  press('steel',[45,-58,53,72],[98,-99,69,104],[186,-133,109,118],[241,-144,113,141],[309,-95,119,176])
  // Segmented abdomen. The central column flexes inside overlapping
  // polished scales under a vented cuirass, clear of the hip seals.
  for(let i=0;i<3;i++){
    const y=57+54*i,x=67+20*i
    press('steel',[y,x-37,x+14,64],[y+41,x-17,x+24,78],[y+56,x-31,x+13,71])
    press('armor',[y+9,x+5,x+23,49,0,5],[y+42,x+5,x+38,71,0,8],[y+58,x+6,x+31,69,0,4])
  }
  press('steel',[193,-132,126,101],[257,-177,167,186,0,13],[353,-158,184,248,0,24],[415,-121,149,259,0,34],[473,-103,104,156])
  press('armor',[229,73,147,64],[254,103,179,106],[284,96,189,142,0,17],[319,64,159,145])
  press('recess',[258,146,182,61],[308,131,210,92,0,8],[397,110,209,119,0,9],[428,102,181,89])
  // Finned horizontal heat exchanger. Incandescent metal sits beneath
  // the lip of each louver, keeping the thermal signature directional.
  for(let i=0;i<4;i++){
    const y=307+23*i,z=59+6*i
    f.cast('recess',[171,y-5,y+16,z+8],[221,y-1,y+19,z+6])
    f.cast('heat',[210,y+2,y+10,z-12],[227,y+3,y+9,z-5])
    f.cast('steel',[197,y+12,y+23,z+12],[225,y+13,y+22,z+11],[235,y+12,y+16,z+6])
    if(!far)for(const s of [-1,1])f.turn('steel',[225,y-2,s*(z-18)],[225,y+15,s*(z-18)],3,3,6)
  }
  press('armor',[390,143,205,112,0,11],[418,106,219,122,0,19],[450,96,186,132,0,25],[474,53,116,112])
  press('steel',[392,165,217,21],[417,156,227,38],[461,103,162,25])
  f.turn('steel',[4,395,-296],[4,395,296],92,92,26)
  if(!far){
    f.vent(-139,424,0,81,119)
    for(const z of [-61,61])f.turn('steel',[163,255,z],[199,296,z*1.22],9,9,11)
  }
}

function clavicle(f:Mill,far:boolean){
  const {press,turn}=f
  f.piston([-56,53,87],[-121,262,146],21)
  f.piston([23,71,98],[71,258,153],16)
  f.pipe(11,[-59,5,79],[-84,74,116],[-43,165,129],[-9,231,157])
  press('armor',[183,58,119,27,103],[262,61,176,57,134,7],[318,81,194,73,168,17],[352,58,161,71,192])
  press('steel',[271,108,152,28,90],[319,149,219,25,99],[386,145,226,36,119],[419,128,208,27,134])
  press('armor',[328,103,179,61,185,28],[385,43,214,95,188,41],
    [435,-22,177,91,197,17],[480,-37,131,66,181],[495,-21,78,48,171])
  f.cast('recess',[75,447,481,24,159],[126,426,489,51,168],[171,395,445,45,171],[197,381,418,28,176])
  f.cast('armor',[121,451,487,31,150],[166,411,447,52,165],[207,390,416,37,172],[214,391,403,22,175])
  f.rod('light',[196,386,139],[178,401,199],5,5)
  turn('steel',[34,528,53],[73,604,71],16,13,14)
  f.panel('steel',61,21,[[16,589],[51,529],[93,521],[133,571],[121,601],[46,634]])
  f.panel('armor',80,16,[[51,583],[91,541],[111,561],[109,597],[58,618]])
  turn('steel',[32,594,75],[32,594,104],37,36,24)
  turn('recess',[32,594,102],[32,594,108],30,30,20)
  turn('armor',[32,594,107],[32,594,113],24,23,16)
  // Protected twin condensing stacks tucked behind the shoulder line.
  turn('recess',[-142,197,132],[-209,491,132],62,77,22)
  f.cast('steel',[-295,312,483,43,131],[-225,206,524,85,133],[-126,193,484,74,131],[-86,251,457,38,148])
  press('armor',[181,-196,-125,44,141],[264,-277,-143,81,146],[424,-302,-114,78,156],[488,-266,-153,61,148])
  turn('steel',[-248,447,135],[-257,536,135],73,73,28)
  turn('recess',[-257,532,135],[-258,551,135],65,66,26)
  turn('steel',[-258,538,135],[-259,559,135],60,63,26)
  turn('recess',[-259,555,135],[-260,562,135],53,52,26)
  turn('steel',[-260,561,135],[-260,568,135],21,20,16)
  f.cast('armor',[-351,304,412,24,136],[-315,262,455,51,133],[-249,213,471,67,139])
  f.cast('recess',[-359,322,402,23,138],[-306,294,423,47,138])
  if(!far){
    for(let j=0;j<10;j++){
      const a=j*Math.PI*.2
      turn('steel',[-260+17*Math.cos(a),565,135+17*Math.sin(a)],[-260+50*Math.cos(a+.34),562,135+50*Math.sin(a+.34)],4,5,7)
    }
    for(let j=0;j<5;j++)turn('steel',[-358,330+j*16,114],[-358,330+j*16,160],4,4,7)
    f.pipe(10,[-158,154,93],[-242,226,114],[-289,274,201],[-252,377,222],[-197,469,192])
    f.pipe(8,[46,491,109],[105,501,128],[148,464,177])
    f.bolt(32,594,114,7,true)
    f.bolt(93,565,96,4,true)
    f.bolt(-191,449,219,8,true)
  }
}

function arm(f:Mill,far:boolean,right:boolean){
  const {press,turn}=f
  // The shoulder drum carries the flexors inside a separate swept
  // pauldron. A split shell over the top leaves its service rails open.
  turn('recess',[4,395,193],[4,395,343],111,104,27)
  turn('brass',[4,395,258],[4,395,267],113,112,24)
  f.journal(4,395,341,97,81)
  press('steel',[169,-67,37,61,357],[273,-83,75,68,347],[378,-77,61,79,327],[434,-48,47,51,321])
  press('armor',[241,-68,72,43,399],[287,-98,83,70,387],[364,-76,83,49,363])
  press('steel',[343,-79,74,66,385],[414,-123,135,102,368],[477,-142,107,101,359],[521,-92,57,72,328])
  press('armor',[369,35,136,48,393,13],[431,-26,169,91,373,20],[498,-99,116,103,351,11],[539,-72,63,79,318],[548,-48,32,50,314])
  press('team',[435,68,171,65,371,18],[473,72,145,85,361,12])
  press('armor',[319,-89,-9,37,421],[385,-136,19,70,405],[462,-143,41,63,391],[500,-111,5,57,379])
  f.panel('steel',449,12,[[-113,395],[-54,347],[18,399],[-16,474],[-96,465]])
  f.panel('armor',458,13,[[-97,397],[-57,366],[1,403],[-22,456],[-85,452]])
  f.piston([-57,366,396],[-79,144,407],23)
  f.piston([63,354,382],[24,168,407],26)
  f.journal(-32,128,355,77,75)
  f.cast('steel',[-120,108,177,41,346],[-55,65,232,69,350],[22,88,242,75,365],[69,139,171,43,367])
  f.cast('armor',[-137,111,183,41,356],[-81,119,201,71,361],[-61,149,210,59,379])
  f.cast('steel',[-39,453,518,29,333],[79,457,523,44,336],[128,461,497,25,341])
  f.optic(132,481,345,18,'light')
  if(!far){
    f.sheet('steel',22,[-123,283,387,513,498],[-58,259,389,553,545],[21,263,404,558,541],[77,295,417,531,507])
    f.cast('recess',[-72,530,547,35,338],[-45,538,559,56,333],[26,537,558,51,337],[41,531,542,39,338])
    f.vent(-18,560,337,85,71)
    for(const z of [271,402]){
      f.pipe(6,[-114,518,z],[-51,557,z],[31,557,z],[104,505,z])
      f.bolt(-42,554,z,5)
    }
    f.panel('recess',468,8,[[-74,396],[-53,381],[-20,414],[-40,435],[-69,432]])
    f.turn('steel',[-48,410,469],[-48,410,484],21,21,15)
    f.turn('recess',[-48,410,483],[-48,410,489],15,16,15)
    f.bolt(-48,410,489,9,true)
    f.pipe(9,[-93,427,295],[-124,341,294],[-111,269,292],[-97,192,315])
    f.pipe(8,[-27,417,302],[57,326,283],[87,253,302],[61,206,369])
    f.bolt(-57,390,472,8,true)
    f.bolt(-59,435,473,6,true)
    f.bolt(19,299,451,7,true)
    f.turn('steel',[38,188,424],[53,273,426],13,13,14)
    if(right)f.turn('brass',[36,199,424],[38,212,424],15,15,14)
  }
}

// The magazine and bolt pass between two parallel forearm plates.
// No shaft goes through the gun. Each pivot enters its own receiver lug.
function battery(f:Mill,far:boolean,kind:string){
  const tower=kind==='stormtower'
  const x=(tower?keep.crown:keep.lead)*1000,z=-keep.side*1000,y=keep.axis*1000
  f.cast('steel',[-31,66,176,51,356],[81,76,207,76,358],[179,104,224,84,z],[x-143,122,173,68,z])
  f.cast('armor',[7,113,202,61,348],[78,146,229,92,344],[164,197,235,81,z],[187,183,206,62,z])
  if(tower){
    f.cast('steel',[114,95,181,71,z],[232,126,232,111,z],[353,133,252,105,z],[440,168,216,62,z])
    f.turn('recess',[x,178,z],[x,249,z],124,113,24)
    f.turn('steel',[x,232,z],[x,261,z],119,113,24)
    f.turn('brass',[x,250,z],[x,259,z],118,119,24)
    f.turn('steel',[x,255,z],[x,266,z],98,91,24)
    f.pipe(12,[79,201,415],[182,169,457],[302,191,448],[355,248,411])
    return
  }
  // The forearm arches over the weapon. Only the outboard finger
  // plates continue forward of the recoil path. The gap between them
  // receives the counterweight as the muzzle swings below the wrist.
  f.cast('steel',[17,175,213,58,z],[66,182,258,82,z],[141,169,291,91,z],[185,195,272,87,z])
  f.cast('armor',[35,209,241,54,z],[96,206,292,88,z],[142,221,302,81,z],[177,241,283,68,z])
  f.turn('steel',[121,241,z-95],[121,241,z+98],43,43,21)
  f.turn('recess',[121,241,z+95],[121,241,z+111],38,37,20)
  f.turn('armor',[121,241,z+111],[121,241,z+118],27,26,18)
  f.bolt(121,241,z+119,9,true)
  const compact=kind==='heavyflak'||kind==='cannon'
  const w=compact?83:108
  for(const d of [-1,1]){
    const q=z+w*d
    f.cast('steel',[65,116,195,43,z+d*67],[164,122,258,28,q],[262,173,293,19,q],
      [x-12,139,281,18,q],[x+31,172,227,14,q])
    f.cast('armor',[127,222,257,27,z+d*81],[188,212,299,28,q+d*4],[269,228,322,21,q+d*6],
      [351,231,292,18,q+d*5],[390,203,256,17,q+d*7])
    f.turn('steel',[247,279,q+d*6],[316,260,q+d*6],23,22,14)
    f.piston([167,258,q+d*16],[318,298,q+d*20],12)
    f.turn('steel',[x,y,z+d*(compact?48:64)],[x,y,q+17*d],52,63,24)
    f.piston([41,87,z+d*61],[x-24,157,q+d*8],15)
  }
  f.journal(x,y,z+w,55,19)
  if(!far){
    f.pipe(9,[19,194,376],[124,246,396],[194,197,z+w+26],[273,179,z+w+17],[315,167,z+w+5])
    f.panel('steel',z+w+18,8,[[164,168],[252,176],[315,215],[275,275],[212,263],[166,222]])
    f.panel('armor',z+w+25,11,[[178,188],[261,198],[289,224],[265,257],[214,245],[182,220]])
    f.bolt(194,209,z+w+38,7,true)
    f.bolt(269,225,z+w+38,5,true)
    f.turn('trim',[158,182,z+w+24],[158,229,z+w+24],6,6,9)
    f.vent(116,301,z,63,83)
  }
}

function bracer(f:Mill,far:boolean,wrist:boolean,flak:boolean){
  const {turn,press}=f
  // A protected forward hand. Empty fingers fold around the coupler
  // in transport. With a defense weapon fitted, the forearm extends to
  // the independent slew bearing instead of sprouting a chin turret.
  if(wrist){
    const [x,y,z]=keep.wrist.map(v=>1000*v)
    f.cast('steel',[-16,84,161,42,353],[55,34,161,61,351],[114,29,129,62,z],[192,34,105,41,z])
    f.cast('armor',[22,115,151,44,z],[49,74,182,76,z],[107,97,175,81,z],[153,106,131,49,z])
    f.journal(154,69,z,52,68)
    f.cast('steel',[143,28,82,42,z],[209,6,104,63,z],[280,12,81,59,z],[x+14,y+7,y+60,69,z])
    f.cast('armor',[176,92,116,28,z],[219,67,143,61,z],[274,51,122,74,z],[302,62,91,46,z])
    f.piston([39,75,z+73],[133,39,z+59],17)
    f.piston([119,35,z-55],[x-51,13,z-68],18)
    f.piston([177,93,z+56],[x-35,63,z+59],15)
    f.turn('steel',[305,41,z+47],[305,41,z+83],31,27,15)
    f.bolt(305,41,z+83,8,true)
    f.turn('recess',[x,11,z],[x,41,z],69,74,22)
    f.turn('steel',[x,36,z],[x,58,z],73,62,22)
    turn('steel',[x,y-2,z],[x,y+61,z],67,65,21)
    turn('recess',[x,y-7,z],[x,y+10,z],65,69,21)
    f.pipe(7,[84,117,409],[128,132,442],[226,119,439],[280,82,432],[325,26,421])
  }else{
    press('steel',[-131,44,123,55,367],[-95,12,143,64,363],[26,-38,106,81,354],[127,-96,38,69,352])
    press('armor',[-74,58,157,58,377],[-11,12,152,79,383],[66,-54,119,93,379],[118,-23,74,71,357],[143,24,48,53,351])
    press('steel',[-109,63,141,58,367],[-31,69,172,69,375],[42,58,145,61,383])
    f.piston([-89,132,349],[51,-84,315],21)
    turn('recess',[102,-143,367],[81,-81,367],48,65,20)
    turn('steel',[104,-139,367],[88,-109,367],61,58,19)
    press('steel',[-191,76,153,58,367],[-168,52,163,71,366],[-133,47,133,51,367])
    for(const z of [326,365,404]){
      turn('steel',[146,-164,z],[163,-206,z],19,18,14)
      turn('steel',[163,-206,z],[109,-229,z],18,14,11)
      turn('armor',[144,-169,z],[152,-198,z],21,20,10)
    }
    turn('armor',[74,-168,414],[88,-215,412],25,22,12)
    turn('steel',[88,-215,412],[122,-215,412],16,18,10)
    f.pipe(8,[2,99,428],[58,27,469],[110,-56,443],[108,-111,405])
  }
  if(flak){
    const [x,y,z]=keep.flak.map(v=>v*1000)
    f.cast('steel',[64,385,449,39,371],[155,343,436,67,z],[279,411,508,73,z],[x+17,461,519,51,z])
    f.cast('armor',[128,395,433,47,z],[194,411,451,77,z],[304,481,537,67,z],[384,509,539,39,z])
    f.turn('steel',[x,y-55,z],[x,y,z],61,48,24)
    f.turn('recess',[x,y-17,z],[x,y,z],53,54,24)
    f.piston([29,331,z+44],[x-21,462,z+44],18)
    f.pipe(7,[65,355,z-36],[202,351,z-63],[296,418,z-58],[x,498,z-42])
  }
  if(!far)f.bolt(92,wrist?104:31,wrist?433:461,8,true)
}

// A three-finger clamp turns *with* the wrist. Fold the plates into the
// existing receiver mesh so the slide can recoil through the open palm.
export function monolithGrip(gun:T.Group,far:boolean,aspect:number){
  const f=forge(far,1)
  f.cast('steel',[64,-228,-133,109],[191,-298,-126,218],[348,-261,-101,202],[421,-193,-118,130])
  f.cast('armor',[116,-233,-171,111],[235,-328,-221,174],[346,-293,-193,172],[431,-202,-129,95])
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const x=169+84*i,z=s*(214-22*i)
      f.turn('steel',[x,-171,z*.73],[x+16,-106,z*1.19],47,43,far?7:13)
      f.turn('armor',[x+16,-137,z*1.2],[x+31,42,z*1.19],44,39,far?7:13)
      f.turn('steel',[x+31,42,z*1.19],[x+38,102,z*.87],37,31,far?7:11)
      if(!far){
        f.turn('recess',[x+17,-111,z*1.21],[x+16,-108,z*1.42],34,31,12)
        f.turn('steel',[x+17,-111,z*1.39],[x+16,-108,z*1.48],23,21,10)
      }
    }
  }
  for(const part of [...f.finish().children]){
    if(part instanceof T.Mesh)part.scale.x=aspect
    gun.add(part)
  }
}

export function monolithTurret(kind:string,flak:boolean,far:boolean,wrist=false){
  const main=mantleForge(far)
  thorax(main,far)
  command(main,far)
  const torso=main.finish()
  for(const s of [-1,1]){
    const side=mantleForge(far,s)
    clavicle(side,far)
    arm(side,far,s<0)
    if(s<0&&kind)battery(side,far,kind)
    else bracer(side,far,s>0&&wrist,s>0&&flak)
    torso.add(side.finish())
  }
  return torso
}

// A split trunnion leaves a clear slot for the three low flak tubes.
// The feed case hangs behind the vertical shaft, inside the turning circle.
export function monolithFlakYoke(far:boolean) {
  const f=forge(far,1),x=keep.flakLead*1000,y=keep.flakAxis*1000
  f.turn('recess',[0,-6,0],[0,34,0],193,182,24)
  f.turn('steel',[0,19,0],[0,81,0],174,147,26)
  f.cast('steel',[-362,58,124,72],[-179,37,126,154],[96,18,98,114])
  const group=f.finish()
  for(const s of [-1,1]){
    const arm=forge(far,s)
    arm.cast('steel',[-342,66,126,39,142],[-241,33,188,57,161],
      [-43,23,192,78,155],[x,145,302,43,176],[x+65,213,246,31,171])
    arm.cast('armor',[-282,118,184,38,185],[-78,72,221,46,206],
      [78,108,238,33,193],[196,191,254,24,188])
    arm.turn('steel',[x,y,67],[x,y,216],58,71,20)
    arm.turn('recess',[x,y,207],[x,y,226],57,53,17)
    arm.turn('steel',[x,y,222],[x,y,236],39,34,18)
    if(!far){
      arm.bolt(x,y,236,13,true)
      arm.piston([-105,98,224],[x-36,198,222],17)
      arm.pipe(11,[-271,88,201],[-184,62,215],[-29,58,206],[x-45,176,187])
    }
    group.add(arm.finish())
  }
  return group
}

// This half-shell is part of the local wrist azimuth drive. Its armor
// hangs either side of the pitch axle so it cannot block a downward shot.
export function monolithSling(far:boolean) {
  const back=forge(far,1)
  back.turn('recess',[0,6,0],[0,94,0],316,271,28)
  back.turn('steel',[0,45,0],[0,103,0],312,276,28)
  const group=back.finish()
  for(const side of [-1,1]){
    const f=forge(far,side)
    f.cast('steel',[-396,114,238,41,171],[-233,7,304,101,204],
      [107,1,349,128,201],[283,59,283,77,207],[412,147,211,39,178])
    f.cast('armor',[-339,167,241,46,221],[-217,137,293,81,257],
      [104,251,361,96,248],[243,179,302,91,234],[399,146,224,66,193])
    f.cast('armor',[-152,31,83,42,282],[21,17,184,79,252],
      [199,91,208,83,234],[387,142,177,54,189])
    f.turn('steel',[82,198,163],[82,198,344],139,126,24)
    f.turn('recess',[82,198,324],[82,198,371],99,93,21)
    f.turn('steel',[82,198,366],[82,198,379],51,48,19)
    if(!far){
      f.bolt(82,198,378,19,true)
      f.pipe(15,[-271,186,284],[-152,204,306],[-64,268,299],[161,299,327],[232,203,316])
      f.bolt(272,197,298,18,true)
    }
    group.add(f.finish())
  }
  return group
}
