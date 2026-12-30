import { makeShell, type Surface, type Point } from './hulls.ts'
import { forge } from './walkingPress.ts'
import { hinge, slide } from './actuator.ts'

type Forge=ReturnType<typeof forge>

// The main return link is almost vertical. Press its armour down the
// link in horizontal sections so the rim is still thick at the ankle.
// Each folded section gives the height, front surface and inner/outer Z.
type Cut=[number,number,number,number]
export function greave(far:boolean,x:number,y:number,a:number,b:number,front:boolean){
  const {tools,finish}=makeShell(far)
  function form(tag:Surface,side:number,depth:number,...cuts:Cut[]){
    tools.shell(tag,cuts.map(([h,nose,lo,hi])=>{
      const p=(dx:number,z:number):Point=>[(nose-dx)*.001,h*.001,z*.001]
      const w=hi-lo, lip=Math.min(w*.15,depth*.4,7)
      const bevel=Math.min(w*.27,depth*.44)
      return far?[p(depth,lo),p(0,lo),p(bevel,hi),p(depth,hi)]:
        [p(depth,lo+lip),p(depth-lip,lo),p(lip,lo),p(0,lo+lip),
          p(0,hi-bevel),p(bevel,hi),p(depth-lip,hi),p(depth,hi-lip)]
    }),side)
  }
  const kn=x+79,lip=a+36
  // The load path is a deep spar. A narrower exposed wedge beneath
  // the nose carries the counterbalance rod and its wiping collar.
  form('steel',1,61,[y+41,kn-19,-49,49],[y+21,kn+4,-67,67],
    [y-86,x+137,-61,61],[b+402,lip-15,-50,50],
    [b+325,lip+15,-44,44],[b+267,lip+6,-28,28])
  form('recess',1,22,[y+15,kn+12,-41,41],[y-65,x+136,-29,29],
    [b+414,lip-4,-24,24],[b+325,lip+21,-21,21],[b+291,lip+13,-12,12])
  for(const s of [-1,1]){
    // A rolled shoulder, then a separate removable lower splint. Keep
    // the inspection groove visible between their overlapping lips.
    form('armor',s,33,[y+38,kn-6,8,42],[y+23,kn+15,12,68],
      [y-17,x+126,23,71],[y-74,x+160,28,62],
      [y-99,x+164,33,55])
    form('armor',s,33,[y-83,x+151,28,56],[y-109,x+169,19,59],
      [b+420,lip+6,13,56],[b+362,lip+33,11,49],
      [b+320,lip+37,18,40],[b+307,lip+32,22,34])
    // Braking loads pass around the side of the pin to the boot,
    // never through the short, freely rotating ankle shaft itself.
    form('armor',s,31,[b+227,a+63,16,32],[b+191,a+74,9,45],
      [b+123,a+61,12,51],[b+70,a+53,19,41],[b+47,a+46,21,34])
    if(!far)form('steel',s,17,[b+193,a+58,0,21],[b+119,a+55,0,24],[b+81,a+46,0,19])
    if(front){
      form('team',s,10,[y+7,x+111,17,71],[y-15,x+129,23,71])
    }else{
      form('team',s,12,[b+407,lip+16,13,56],[b+390,lip+24,14,54])
    }
  }
  const hub=forge(far,1)
  if(!far)hub.turn('steel',[a+15,b+260,-49],[a+15,b+260,49],34,32,20)
  if(!far)hub.turn('recess',[a+27,b+256,-34],[a+27,b+256,34],30,30,20)
  if(!far)hub.turn('steel',[a+48,b+234,-32],[a+48,b+234,32],18,18,16)
  hub.turn('steel',[x+92,y+8,0],[x+159,y-103,0],16,15,16)
  if(!far)hub.turn('steel',[x+142,y-79,0],[x+160,y-106,0],20,21,14)
  if(!far)hub.turn('trim',[x+156,y-98,0],[lip+13,b+339,0],9,10,14)
  if(!far){
    hub.turn('brass',[x+156,y-101,0],[x+161,y-110,0],17,16,16)
    hub.turn('steel',[lip+8,b+354,0],[lip+19,b+320,0],17,16,16)
    hub.turn('steel',[a+27,b+183,0],[a+55,b+104,0],9,11,14)
    hub.turn('recess',[a+39,b+137,0],[a+44,b+119,0],13,14,12)
    hub.turn('trim',[a+44,b+121,0],[a+48,b+109,0],14,14,8)
    for(const d of [-1,1]){
      hub.pipe(5,[x+100,y,d*49],[x+156,y-79,d*48],
        [lip+5,b+397,d*40],[lip+15,b+323,d*27],[a+23,b+270,d*30])
      hub.turn('steel',[a+33,b+291,d*22],[a+55,b+293,d*22],9,8,10)
      hub.turn('steel',[x+121,y-74,d*48],[x+159,y-48,d*48],9,7,12)
      hub.turn('recess',[x+156,y-50,d*48],[x+161,y-46,d*48],6,5,8)
    }
  }
  const g=finish()
  g.add(hub.finish())
  return g
}

// Front cylinders take the touchdown impulse. The trailing knees
// have finned brakes and sliding bleed valves instead of a second
// row of identical shoulder covers. All parts ride the actual hip IK.
export function knuckle(f:Forge,x:number,y:number,front:boolean,far:boolean){
  const {sheet,turn}=f
  const h=y-21
  sheet('steel',25,[52,-51,59,55,49],[133,-58,63,96,82],
    [x-106,-68,66,y+37,y+18],[x-62,-65,67,y+56,y+43])
  sheet('recess',22,[61,-29,32,67,61],[115,-46,43,105,96],
    [x-162,-35,41,h+55,h+46],[x-109,-27,33,y+38,y+31])
  if(front){
    if(!far)for(const s of [-1,1]){
      const z=49*s
      turn('steel',[83,66,z],[x-91,y+38,z],14,13,14)
      turn('steel',[x-139,y+17,z],[x-110,y+31,z],17,16,14)
      turn('brass',[x-132,y+21,z],[x-124,y+26,z],17,18,12)
    }
    sheet('armor',17,[69,-41,37,83,77],[119,-54,47,117,109],
      [172,-46,39,139,126],[x-126,-22,27,y+53,y+41])
    sheet('team',9,[x-114,-61,57,y+50,y+35],[x-76,-70,70,y+62,y+45])
    if(!far){
      f.pipe(5,[78,76,-47],[128,111,-42],[x-150,y+39,-38],[x-114,y+47,-27])
      f.bolt(125,115,22,5)
      f.bolt(93,99,-25,5)
    }
  }else{
    sheet('armor',22,[69,-53,56,78,66],[118,-60,65,110,100],[138,-52,54,115,108])
    sheet('team',10,[101,-56,59,105,94],[130,-61,61,117,109])
    sheet('armor',21,[x-135,-54,64,y+47,y+26],[x-88,-69,70,y+58,y+47],
      [x-63,-67,67,y+64,y+54])
    if(!far)for(const u of [0,.5,1]){
      const a=145+u*71,b=119+u*36
      turn('steel',[a,b,-46],[a,b,43],9,9,10)
    }
  }
  if(!far)for(const z of [-53,53]){
    turn('steel',[76,71,z],[x-88,y+45,z],7,6,10)
    turn('steel',[x-66,y+49,z],[x-53,y+49,z],7,10,10)
  }
  const moving=forge(far,1)
  if(!far){
    if(front){
      moving.turn('steel',[181,134,0],[x-95,y+57,0],12,10,14)
      moving.turn('trim',[x-126,y+54,0],[x-108,y+60,0],14,15,12)
      return slide(moving.finish(),'travel',.026,.009,0)
    }
    for(let i=0;i<4;i++){
      const a=149+i*21,b=124+i*10
      moving.sheet('steel',8,[a-12,-43,47,b+7,b+4],[a-3,-48,48,b+11,b+7],[a+7,-39,44,b+7,b+5])
    }
    return hinge(moving.finish(),'load','xy',.21,.142,-.24)
  }
}
