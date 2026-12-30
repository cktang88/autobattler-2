import type {Group} from 'three'
import {hinge,slide} from './actuator.ts'
import {forge} from './walkingPress.ts'

// Only the near castings receive these mechanisms. The press uses
// thousandths of hip span, and the motion lives on each baked vertex.
const die=(s=1)=>forge(false,s)

// Warlord runs its ammunition over the rear arm pivot. Index the ratchet
// and the visible arc of live rounds together. The projector fit replaces
// that whole installation with a twin piston charging pump.
export function warlordDrives(g:Group,plasma:boolean,paired:boolean){
  for(const s of [-1,1]){
    if(s===1&&!paired)continue
    const z=286,fixed=die(s),roof=die(s),shock=die(s),idle=die(s)
    if(plasma){
      const pair=die(s)
      for(const c of [z-41,z+41]){
        pair.turn('trim',[-287,184,c],[-376,184,c],13,14,14)
        pair.turn('steel',[-373,184,c],[-402,184,c],25,24,17)
        pair.turn('recess',[-401,184,c],[-412,184,c],21,17,14)
        pair.turn('brass',[-407,184,c],[-413,184,c],13,9,15)
      }
      pair.turn('steel',[-385,191,z-44],[-385,191,z+44],11,10,13)
      pair.turn('steel',[-385,183,z-36],[-385,183,z+36],9,9,13)
      g.add(slide(pair.finish(),'charge',-.053,0,0))
    }else{
      const wheel=die(s),rounds=die(s)
      for(let i=0;i<7;i++){
        const a=-1.4+i*.22,u=-132+76*Math.cos(a),v=239+54*Math.sin(a)
        rounds.turn('brass',[u,v,z-36],[u+1,v,z+22],7,8,8)
        rounds.turn('steel',[u,v,z+15],[u,v,z+32],10,10,8)
      }
      for(let i=0;i<5;i++){
        const a=2*Math.PI*i/5,x=-236+51*Math.cos(a),y=193+51*Math.sin(a)
        wheel.turn('steel',[-236,193,z+131],[x,y,z+132],10,7,11)
        wheel.turn('steel',[x,y,z+119],[x,y,z+135],12,11,11)
        wheel.bolt(x,y,z+135,6,true)
      }
      wheel.turn('steel',[-236,193,z+127],[-236,193,z+141],20,14,13)
      wheel.turn('brass',[-236,193,z+141],[-236,193,z+145],9,8,8)
      g.add(hinge(wheel.finish(),'feed','xy',-.236,.193,Math.PI*.8),
        hinge(rounds.finish(),'feed','xy',-.132,.239,.40))
    }
    // The top panel opens over either the coolant fins or the drive.
    fixed.turn('steel',[-201,308,z-61],[-201,308,z+58],11,10,14)
    roof.sheet('steel',14,[-329,z-16,z+22,277,271],[-288,z-51,z+51,322,313],
      [-243,z-62,z+64,337,324],[-197,z-36,z+47,316,310])
    roof.sheet('armor',11,[-321,z-14,z+13,292,287],[-274,z-44,z+41,341,329],
      [-231,z-39,z+45,343,335],[-209,z-29,z+29,329,319])
    roof.turn('steel',[-286,334,z],[-223,339,z],6,6,10)
    for(const c of [z-37,z+36])roof.turn('steel',[-202,310,c],[-231,333,c],10,10,12)
    // Outer arm recuperator and the low lifting pressure valve.
    fixed.turn('steel',[-33,162,447],[-141,162,447],16,17,14)
    fixed.turn('steel',[-128,162,447],[-156,162,447],22,21,17)
    fixed.turn('brass',[-151,162,447],[-159,162,447],19,18,15)
    shock.turn('trim',[-84,162,447],[-178,162,447],10,11,13)
    shock.turn('steel',[-169,162,447],[-188,162,447],20,17,16)
    fixed.turn('steel',[-248,215,z+70],[-248,257,z+70],14,12,13)
    idle.turn('trim',[-248,238,z+70],[-248,282,z+70],7,7,11)
    idle.turn('steel',[-248,274,z+70],[-248,286,z+70],18,16,12)
    g.add(fixed.finish(),hinge(roof.finish(),'vent','xy',-.201,.308,-.84),
      slide(shock.finish(),'recoil',-.059,0,0),slide(idle.finish(),'idle',0,.017,0))
  }
}

// Citadel has a common reactor, but each inverted carriage can cool
// and compress independently. A narrow vent bridge between the shoulders
// must remain under the crossing bores even at full opening.
export function citadelReturn(g:Group){
  const fixed=die(),scope=die()
  fixed.turn('steel',[-111,240,0],[-111,254,0],38,32,19)
  fixed.turn('trim',[-111,249,0],[-111,256,0],32,33,21)
  scope.cast('steel',[-143,255,267,21],[-124,252,278,28],[-97,253,281,23],[-68,256,271,17])
  scope.optic(-70,265,0,10,'glass')
  scope.turn('steel',[-111,268,0],[-111,282,0],12,11,13)
  g.add(fixed.finish(),hinge(scope.finish(),'idle','xz',-.111,0,1.84))
  for(const s of [-1,1]){
    const frame=die(s),leaf=die(s)
    frame.turn('steel',[-44,232,56],[78,232,56],8,8,11)
    leaf.sheet('steel',12,[-41,12,56,245,239],[-11,3,62,251,242],[43,3,60,245,240],[74,13,46,238,237])
    leaf.sheet('armor',9,[-32,17,48,251,244],[1,11,50,261,250],[48,11,51,251,246],[67,21,37,246,242])
    for(const x of [-22,17,53])leaf.turn('steel',[x,235,56],[x,249,25],5,6,10)
    g.add(frame.finish(),hinge(leaf.finish(),'vent','yz',.232,s*.056,s*.83))
  }
}

export function citadelRecuperators(g:Group){
  for(const s of [-1,1]){
    const fixed=die(s),crown=die(s),chambers=die(s)
    // Slide the two shield halves rearward on captured rails to expose
    // the actual dorsal radiator. A slide avoids stretching the hinges
    // on the narrow twin journal variant.
    fixed.turn('steel',[-324,268,55],[-108,273,55],11,11,14)
    fixed.turn('trim',[-303,281,55],[-124,281,55],8,8,13)
    crown.sheet('steel',14,[-278,24,61,279,275],[-221,7,71,295,288],[-172,2,78,298,287],[-110,13,46,279,274])
    crown.sheet('armor',11,[-258,23,57,294,287],[-203,14,63,308,301],[-155,13,67,306,295],[-118,29,46,287,281])
    crown.turn('steel',[-252,290,57],[-143,291,57],6,7,10)
    for(const x of [-219,-161])crown.bolt(x,303,41,5)
    // Rear ram shoes and synchroniser. The inner ends stay engaged
    // in the guide tubes even on the longest mass-driver stroke.
    for(const z of [85,129]){
      fixed.turn('steel',[-217,238,z],[-336,238,z],21,21,17)
      fixed.turn('steel',[-315,238,z],[-347,238,z],25,24,16)
      fixed.turn('brass',[-339,238,z],[-347,238,z],25,24,15)
      chambers.turn('trim',[-246,238,z],[-384,238,z],14,15,14)
      chambers.turn('steel',[-363,238,z],[-397,238,z],21,21,15)
      chambers.turn('recess',[-393,238,z],[-401,238,z],16,15,13)
    }
    chambers.turn('steel',[-380,238,85],[-380,238,129],11,11,15)
    chambers.sheet('armor',14,[-407,86,132,244,244],[-388,69,147,264,260],[-364,75,142,260,255])
    g.add(fixed.finish(),slide(crown.finish(),'vent',-.09,.014,s*.021),
      slide(chambers.finish(),'recoil',-.081,0,0))
  }
}

// Arachne's rear wings breathe through a succession of overlapping
// blades. Follow the real slope of each exchanger. The pins and bronze
// collector stay fixed as the leaves stand up into the air stream.
export function weaverGills(g:Group){
  for(const s of [-1,1]){
    const fixed=die(s),rebound=die(s),feeler=die(s)
    for(let i=0;i<6;i++){
      const x=-365+i*22,y=86+i*10,z=171-i*7
      const leaf=die(s)
      fixed.turn('steel',[x,y,z-7],[x+6,y-31,z+84],8,8,11)
      leaf.sheet('steel',8,[x-23,z+7,z+64,y+7,y-17],
        [x-12,z-1,z+79,y+15,y-16],[x+4,z,z+74,y+4,y-23])
      leaf.sheet('armor',6,[x-19,z+7,z+65,y+16,y-10],[x-7,z+7,z+64,y+19,y-8],[x+1,z+8,z+63,y+8,y-16])
      leaf.bolt(x-10,y+13,z+17,4)
      g.add(hinge(leaf.finish(),'vent','xy',x*.001,y*.001,-.9-.1*i))
    }
    // A hydraulic counterweight follows the low gun's recoil along the
    // underside of the radiator. Inboard, a probe tracks duct pressure.
    fixed.turn('steel',[-258,28,248],[-391,-10,239],19,18,17)
    fixed.turn('steel',[-367,-2,238],[-402,-13,239],23,22,15)
    fixed.turn('brass',[-394,-11,238],[-401,-13,239],22,21,16)
    rebound.turn('trim',[-289,20,245],[-428,-19,237],11,11,14)
    rebound.turn('steel',[-416,-17,237],[-442,-23,237],18,19,15)
    rebound.turn('recess',[-439,-23,237],[-449,-25,237],16,13,12)
    fixed.turn('steel',[-344,32,175],[-365,40,167],15,14,15)
    feeler.turn('trim',[-348,34,173],[-398,51,154],8,7,12)
    feeler.turn('steel',[-387,47,158],[-412,55,149],16,14,12)
    g.add(fixed.finish(),slide(rebound.finish(),'recoil',-.057,-.013,-.002*s),
      slide(feeler.finish(),'idle',-.024,.008,-.009*s))
  }
}

// The dorsal pair has its own fire-control head and vents. Unlike the
// keel coolers these respond only to the traversing upper carriage.
export function weaverDirector(g:Group,span:number){
  const scope=die()
  scope.cast('steel',[6,179,193,12],[28,177,204,25],[53,178,205,26],[88,182,196,13])
  scope.sheet('armor',7,[14,-13,13,199,199],[42,-24,24,212,212],[76,-15,16,204,204])
  scope.optic(87,190,3,10,'light')
  scope.turn('steel',[22,188,-25],[58,192,-28],6,6,10)
  g.add(hinge(scope.finish(),'idle','xz',.041,0,1.73))
  for(const s of [-1,1]){
    const h=(span||26)+6,rails=die(s)
    for(let i=0;i<6;i++){
      const x=-82+i*17,y=147-i*3
      const blade=die(s)
      rails.turn('steel',[x,y,h-8],[x+4,y-9,h+27],5,5,9)
      blade.sheet('steel',8,[x-17,h-5,h+24,y+8,y+1],
        [x-8,h-7,h+31,y+13,y+5],[x+4,h-8,h+26,y+5,y-3])
      blade.turn('trim',[x-13,y+10,h-2],[x-11,y+4,h+25],3,3,8)
      g.add(hinge(blade.finish(),'vent','xy',.001*x,.001*y,-1.18))
    }
    g.add(rails.finish())
  }
}
