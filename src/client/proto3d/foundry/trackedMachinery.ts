import type {Group} from 'three'
import {makeShell} from './hulls.ts'
import {crawler} from './crawlers.ts'
import {hinge,slide} from './actuator.ts'

// Both tracked hulls have nonuniform casting axes. Keep the rods round
// in metres and the deployment pivots in the local deck coordinates.
function section(s:number,train=false){
  const {tools,finish}=makeShell(false)
  return {...crawler(tools,false,s,train?6/2.754:4.56/2.9014,train?2.7/2.754:3.26/2.9014),finish}
}

export function trackedMachinery(root:Group,id:string){
  if(id==='goliath')radiators(root)
  else if(id==='leviathan')magazines(root)
}

// The Goliath's two tapered banks are divided into four independently
// hinged blast leaves each. A cut-out in each blade exposes the fine
// fixed mesh below. Stay within the rearward gun's depression envelope.
function radiators(root:Group){
  for(const s of [-1,1]){
    const seat=section(s)
    for(let i=0;i<4;i++){
      const u=i*.22,x=-495+212*u,h=232-u*23,z=214+u*61
      const flap=section(s)
      seat.turn('steel',[x,h,z-16],[x,h-9,473],7,7,12)
      for(const d of [z-7,461]){
        seat.turn('steel',[x,h-16,d],[x,h-2,d],13,12,12)
        seat.turn('trim',[x,h-4,d],[x,h+4,d],7,6,8)
      }
      flap.sheet('steel',8,[x-2,z,464,h+4,h-4],[x+24,z+8,463,h+7,h-1],
        [x+39,z+17,451,h+2,h-6])
      flap.sheet('armor',6,[x+1,z+12,457,h+8,h],[x+16,z+14,457,h+12,h+4],
        [x+21,z+18,434,h+11,h+3])
      flap.turn('steel',[x+8,h+1,335],[x+38,h-1,337],8,6,9)
      if(i===0)flap.turn('trim',[x+26,h+5,z+29],[x+26,h-1,411],3,3,9)
      root.add(hinge(flap.finish(),'vent','xy',x*.001,h*.001,.98-i*.043))
    }
    // Feed strut outside the rear sprocket. The front clevis takes the
    // initial kick; its bright rod withdraws into the fixed cylinder.
    seat.turn('steel',[-497,189,492],[-406,197,487],18,18,16)
    seat.turn('recess',[-423,196,488],[-405,198,487],21,20,16)
    seat.turn('steel',[-374,143,486],[-328,191,485],19,16,13)
    const ram=section(s)
    ram.turn('trim',[-431,197,487],[-323,197,487],11,10,13)
    ram.turn('steel',[-362,197,487],[-316,197,487],17,16,14)
    ram.turn('steel',[-322,197,461],[-322,197,509],22,22,15)
    ram.turn('trim',[-322,197,508],[-322,197,514],11,10,8)
    root.add(slide(ram.finish(),'recoil',-.041,0,0))
    // Low pressure purge caps a pair of independent exhaust headers.
    const vent=section(s)
    seat.turn('steel',[-598,103,229],[-603,103,229],19,19,14)
    vent.turn('trim',[-577,103,229],[-608,103,229],12,12,11)
    vent.turn('steel',[-601,103,229],[-606,103,229],48,42,17)
    vent.turn('recess',[-605,103,229],[-610,103,229],35,28,15)
    vent.turn('steel',[-608,103,229],[-612,103,229],14,12,10)
    root.add(seat.finish(),slide(vent.finish(),'idle',-.017,0,0))
  }
}

// A travelling dog runs between the magazine drums. Both fork tips stay
// on the guide rods, even when the tray is at the limit of its stroke.
// Brake jaws close ahead of the stroke and the scavenge fans never stop.
function magazines(root:Group){
  const fan=section(1,true),ring=section(1,true)
  ring.turn('steel',[-449,251,0],[-449,267,0],103,101,36)
  ring.turn('recess',[-449,266,0],[-449,273,0],92,91,36)
  ring.turn('steel',[-449,269,0],[-449,286,0],23,23,20)
  ring.turn('trim',[-449,285,0],[-449,291,0],16,15,11)
  for(let j=0;j<7;j++){
    const a=j*Math.PI*2/7,c=Math.cos(a),d=Math.sin(a)
    const x=-449+12*c,z=26*d
    fan.turn('steel',[x,276,z],[-449+35*c-6*d,278,78*d+14*c],10,19,9)
    fan.turn('armor',[-449+19*c,284,32*d],[-449+31*c-6*d,285,71*d+14*c],6,10,8)
  }
  // The stamped vanes on the upper deck form a fixed intake grille.
  // Its true fans exhaust along X, whose YZ cross-section is circular.
  root.add(ring.finish(),fan.finish())
  for(const s of [-1,1]){
    const bed=section(s,true),cam=section(s,true),tray=section(s,true)
    // The inboard guides leave a hand's width for the centre inspection
    // cover. The pair retract into housings ahead of the magazine clutch.
    bed.turn('steel',[-291,242,112],[-243,242,112],17,18,14)
    bed.turn('trim',[-254,242,112],[-87,242,112],10,10,13)
    bed.turn('steel',[-103,242,112],[-68,242,112],17,19,14)
    for(const x of [-253,-89]){
      bed.turn('steel',[x,186,109],[x,241,111],16,15,13)
      bed.bolt(x,251,112,8)
    }
    tray.turn('steel',[-224,242,112],[-183,242,112],21,21,17)
    tray.turn('trim',[-197,242,112],[-189,242,112],23,23,13)
    tray.turn('steel',[-209,242,112],[-174,278,75],18,15,14)
    tray.turn('steel',[-176,272,1],[-176,272,97],19,20,14)
    tray.sheet('armor',13,[-195,0,83,284,283],[-168,0,92,297,287],[-148,0,69,278,281])
    tray.turn('trim',[-184,287,65],[-165,295,62],5,5,9)
    tray.bolt(-176,291,43,7)
    root.add(slide(tray.finish(),'feed',.071,0,0))
    // Each brake shaft has a heavy slotted plate and a retaining eye.
    bed.turn('steel',[-229,265,238],[-229,265,386],26,27,19)
    cam.cast('steel',[-272,245,292,42,304],[-236,241,308,71,308],
      [-182,193,244,69,314],[-169,196,218,54,312])
    cam.sheet('armor',14,[-239,254,358,302,306],[-208,254,371,294,291],[-180,267,359,251,243])
    cam.turn('trim',[-222,302,293],[-188,255,296],9,8,10)
    cam.turn('steel',[-222,302,274],[-222,302,324],13,13,11)
    root.add(hinge(cam.finish(),'recoil','xy',-.229,.265,.82))
    const gate=section(s,true)
    // The gun can depress almost level with the tops of these drums
    // while firing aft. Retract the doors down the slope of the carousel
    // on guide rails rather than folding a lid into that swept volume.
    const x=s===1?-349:-389,h=149+(x+550)*.329+146
    for(const z of [274,365]){
      bed.turn('steel',[x-133,h-58,z],[x+13,h-8,z],9,10,11)
      bed.turn('trim',[x-104,h-41,z],[x-4,h-7,z],7,7,11)
      gate.turn('steel',[x-46,h-23,z],[x-9,h-10,z],13,14,12)
    }
    gate.sheet('steel',13,[x-56,245,384,h-15,h-19],[x-25,224,396,h-4,h-9],[x+6,237,387,h+5,h+2])
    gate.sheet('armor',9,[x-49,256,379,h-7,h-11],[x-7,248,379,h+7,h+1])
    gate.turn('trim',[x-26,h-4,274],[x-26,h-7,364],6,6,11)
    root.add(slide(gate.finish(),'vent',-.066,-.022,0))
    const vanes=section(s,true),cap=section(s,true)
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3,c=Math.cos(a),d=Math.sin(a)
      vanes.turn('steel',[-600,119+13*c,144+13*d],
        [-602,119+34*c-7*d,144+34*d+7*c],6,10,8)
    }
    bed.turn('steel',[-591,119,144],[-607,119,144],13,12,12)
    cap.turn('trim',[-600,119,144],[-611,119,144],7,7,11)
    cap.turn('steel',[-608,119,144],[-616,119,144],17,13,13)
    root.add(bed.finish(),hinge(vanes.finish(),'spin','yz',.119,.144*s,s*2*Math.PI),
      slide(cap.finish(),'idle',-.008,0,0))
  }
}
