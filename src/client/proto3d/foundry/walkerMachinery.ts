import type {Group} from 'three'
import {hinge,slide} from './actuator.ts'
import {forge} from './walkingPress.ts'

// All three torsos are forged to the width of their hip casting. These
// mechanisms are added to the same paint buckets as the bearing or body.
// None of their doors or moving valves add an object to the live rig.
const die=(s=1)=>forge(false,s)

// The two return stacks telescope up out of the back of the shoulders.
// Their outer flaps peel away on independent knuckles. The exposed tubes
// run inside sleeves at the rear of the exchanger throughout the stroke.
export function titanExchangers(g:Group,aa:boolean){
  for(const s of [-1,1]){
    const z=aa?133:112,h=aa?345:s>0?405:377
    const rails=die(s),stack=die(s),cover=die(s),plunger=die(s)
    const stroke=aa?29:64
    for(const x of [-222,-167]){
      rails.turn('steel',[x,h-67,z+25],[x,h+18,z+25],11,12,15)
      rails.turn('brass',[x,h+9,z+25],[x,h+18,z+25],13,13,13)
      stack.turn('trim',[x,h-stroke-9,z+25],[x,h+28,z+25],7,7,12)
      stack.turn('steel',[x,h+16,z+25],[x,h+33,z+25],10,10,13)
    }
    stack.cast('recess',[-237,h-44,h+23,34,z],[-213,h-78,h+32,39,z],
      [-165,h-61,h+34,36,z],[-143,h-23,h+15,23,z])
    for(let j=0;j<5;j++){
      const y=h-44+13*j
      stack.cast('steel',[-243,y-4,y+2,31,z],[-217,y,y+8,44,z],[-168,y+3,y+9,39,z])
    }
    stack.sheet('steel',13,[-246,z-29,z+25,h+24,h+21],
      [-210,z-43,z+39,h+37,h+37],[-151,z-34,z+34,h+36,h+32])
    stack.sheet('armor',13,[-237,z-22,z+21,h+29,h+29],
      [-214,z-33,z+33,h+43,h+43],[-164,z-31,z+32,h+44,h+39])
    stack.turn('steel',[-233,h+33,z],[-167,h+42,z],7,6,11)
    // Shoulder-blade louvres hinge outwards from a longitudinal pintle.
    rails.turn('steel',[-237,h-48,z+41],[-152,h-48,z+41],9,9,13)
    cover.cast('armor',[-240,h-41,h+9,9,z+45],[-207,h-53,h+18,12,z+47],
      [-166,h-56,h+17,11,z+46],[-145,h-35,h+3,6,z+39])
    cover.panel('steel',z+54,8,[[-221,h-28],[-182,h-42],[-166,h-11],[-204,h+7]])
    cover.bolt(-189,h-17,z+63,5,true)
    // Two external recoil accumulators are exposed behind the arm.
    rails.turn('steel',[-191,162,z+4],[-247,168,z+4],23,21,18)
    rails.turn('brass',[-236,167,z+4],[-245,168,z+4],23,23,15)
    plunger.turn('trim',[-202,168,z+4],[-267,168,z+4],13,12,13)
    plunger.turn('steel',[-247,168,z+4],[-269,168,z+4],17,19,14)
    plunger.turn('steel',[-266,168,z+4],[-277,168,z+4],22,19,16)
    plunger.turn('recess',[-276,168,z+4],[-279,168,z+4],11,11,13)
    g.add(rails.finish(),slide(stack.finish(),'vent',0,stroke*.001,0),
      hinge(cover.finish(),'load','yz',(h-48)*.001,s*(z+41)*.001,s*.86),
      slide(plunger.finish(),'recoil',-.046,0,0))
  }
  // Idle ranging scan, tucked into the face of the director and well
  // clear of the flak seat. The rotary joint remains on the spine.
  const a=die(),eye=die()
  a.turn('steel',[98,325,4],[98,364,4],18,15,17)
  a.turn('trim',[98,358,4],[98,374,4],13,13,15)
  eye.cast('steel',[66,367,389,19,4],[94,363,408,26,4],[135,374,398,21,4])
  eye.optic(134,388,7,13,'light')
  eye.turn('steel',[75,386,21],[105,399,24],6,6,10)
  const scope=a.finish()
  scope.add(hinge(eye.finish(),'idle','xz',.098,.004,-1.15))
  // On AA the fire director occupies the centreline. Fit its secondary
  // finder on a short post behind the bearing instead.
  if(aa){
    scope.position.set(-.156,-.039,0)
    const post=die()
    post.turn('steel',[-58,250,4],[-58,302,4],27,15,16)
    g.add(post.finish())
  }
  g.add(scope)
}

// A canted bank of twin condensers behind the Monolith's shoulders.
// The raised half-rings uncover real impellers turning below the stacks.
// The forearm exhaust plunger goes backward when the hand weapon fires.
export function monolithPurge(g:Group){
  for(const s of [-1,1]){
    const mount=die(s),fan=die(s),hood=die(s),rod=die(s),intake=die(s)
    for(let i=0;i<9;i++){
      const a=i*2*Math.PI/9
      const p=(r:number,b:number,y:number):[number,number,number]=>[-260+r*Math.cos(a+b),y,135+r*Math.sin(a+b)]
      fan.turn('steel',p(14,0,567),p(46,.44,566),6,9,8)
      fan.turn('trim',p(32,.3,572),p(47,.48,568),4,6,8)
    }
    mount.turn('steel',[-260,562,135],[-260,574,135],16,14,13)
    mount.turn('trim',[-260,572,135],[-260,579,135],9,8,11)
    for(const z of [85,187]){
      mount.turn('steel',[-283,502,z],[-283,557,z],10,11,12)
      hood.turn('trim',[-283,511,z],[-283,585,z],6,6,11)
      hood.turn('steel',[-283,570,z],[-283,592,z],9,9,12)
      hood.bolt(-283,587,z,6)
    }
    // Crescent guard over the fan inlet. Keep the centre clear.
    hood.sheet('steel',16,[-332,105,159,578,579],[-304,77,188,594,595],
      [-281,74,197,594,596],[-259,88,181,589,590])
    hood.sheet('armor',10,[-331,107,161,585,585],[-301,86,188,606,605],
      [-278,89,177,603,603])
    hood.turn('steel',[-296,603,103],[-296,603,170],6,6,12)
    const z=337
    mount.turn('steel',[-113,459,z],[-177,459,z],24,23,17)
    mount.turn('recess',[-161,459,z],[-189,459,z],29,28,17)
    rod.turn('trim',[-127,459,z],[-208,459,z],15,15,14)
    rod.turn('steel',[-194,459,z],[-223,459,z],24,21,16)
    rod.turn('brass',[-214,459,z],[-222,459,z],25,23,16)
    rod.turn('steel',[-222,459,z],[-232,459,z],19,17,14)
    mount.turn('steel',[-305,405,114],[-347,405,114],25,24,14)
    intake.turn('trim',[-326,405,114],[-357,405,114],13,13,11)
    intake.turn('steel',[-351,405,114],[-362,405,114],27,21,12)
    g.add(mount.finish(),hinge(fan.finish(),'spin','xz',-.26,s*.135,s*Math.PI*2),
      slide(hood.finish(),'vent',0,.057,0),slide(rod.finish(),'recoil',-.054,0,0),
      slide(intake.finish(),'idle',-.017,0,0))
  }
}

// Moving top strap and an indexed handwheel on the Lance's asymmetric
// backpack. The doomsday fit indexes the shell carrier itself. The other
// two fits retract the capacitor shields to expose a copper cooling loop.
export function lanceTransfer(g:Group,kind:string){
  const shell=kind==='doomsday',fixed=die()
  if(shell){
    const wheel=die()
    for(let j=0;j<10;j++){
      const a=Math.PI*j*.2,x=-323+126*Math.cos(a),y=409+126*Math.sin(a)
      wheel.turn('steel',[x,y,-59],[x,y,154],12,13,10)
      wheel.turn('brass',[x,y,122],[x,y,139],13,14,11)
    }
    for(let j=0;j<5;j++){
      const a=Math.PI*j*.4
      wheel.turn('steel',[-323,409,198],[-323+67*Math.cos(a),409+67*Math.sin(a),199],11,8,10)
    }
    g.add(hinge(wheel.finish(),'feed','xy',-.323,.409,Math.PI*.8))
  }else{
    for(const d of [-1,1]){
      const z=48+69*d
      const hood=die()
      fixed.turn('steel',[-390,541,z],[-193,529,z],17,16,13)
      fixed.turn('brass',[-383,541,z],[-219,547,z],12,10,15)
      for(let j=0;j<4;j++){
        const x=-351+j*35
        fixed.turn('steel',[x,525,z-27],[x,550,z+27],8,7,10)
      }
      hood.cast('steel',[-401,507,531,27,z],[-352,524,562,41,z],
        [-272,528,579,44,z],[-199,511,564,32,z],[-165,509,527,14,z])
      hood.sheet('armor',15,[-391,z-21,z+27,536,535],[-303,z-36,z+41,587,579],
        [-232,z-31,z+38,587,582],[-174,z-13,z+22,542,535])
      hood.turn('steel',[-326,575,z],[-234,581,z],7,7,12)
      hood.bolt(-309,582,z+22,5)
      fixed.turn('steel',[-359,492,z+29*d],[-205,506,z+29*d],12,12,11)
      hood.turn('trim',[-354,518,z+28*d],[-189,517,z+28*d],7,7,11)
      g.add(slide(hood.finish(),kind==='massdriver'?'feed':'charge',-.043,.026,d*.024))
    }
  }
  // Pneumatic recuperators run along the outside of the left pauldron.
  const shock=die(-1),shield=die(-1)
  fixed.turn('steel',[-262,397,-425],[-97,414,-425],23,26,16)
  fixed.turn('steel',[-246,397,-362],[-246,397,-427],25,31,17)
  fixed.turn('steel',[-248,397,-423],[-279,397,-425],29,30,16)
  shock.turn('trim',[-191,397,425],[-298,397,425],18,17,17)
  shock.turn('steel',[-286,397,425],[-319,397,425],30,32,18)
  shock.turn('recess',[-317,397,425],[-327,397,425],22,21,14)
  shield.sheet('steel',14,[-151,279,361,534,521],[-93,275,367,551,533],[-51,292,363,546,533])
  shield.sheet('armor',9,[-138,281,357,543,529],[-89,289,361,559,543],[-61,295,351,551,542])
  fixed.turn('steel',[-68,534,-356],[-68,534,-287],10,11,11)
  const idle=die()
  fixed.turn('steel',[-274,396,121],[-400,476,119],8,9,12)
  idle.turn('trim',[-363,458,119],[-451,519,119],5,4,11)
  idle.turn('steel',[-441,511,119],[-456,522,119],9,8,10)
  g.add(fixed.finish(),slide(shock.finish(),'recoil',-.079,0,0),
    hinge(shield.finish(),'vent','xy',-.068,.534,-.84),slide(idle.finish(),'idle',-.021,.014,0))
}
