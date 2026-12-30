import {Group} from 'three'
import {forge} from './walkingPress.ts'
import {hinge,slide} from './actuator.ts'

// The hull uses thousandths of the original envelope and the bearing
// uses thousandths of its own width. Keep each actuator on the casting
// it belongs to. These temporary groups vanish in the normal paint bake.
const die=(side=1)=>forge(false,side)

// Warden. A paired stack of folding shutters on top of the power pack.
// Pressurised exhaust plugs breathe at idle. The transfer plunger on the
// back of the gun follows the shot independently of engine ventilation.
export function wardenPack(){
  const g=new Group()
  for(const s of [-1,1]){
    const fixed=die(s),valves=die(s)
    for(let j=0;j<3;j++){
      const x=-405+j*46,flap=die(s)
      fixed.turn('steel',[x,237,32],[x,237,232],6,6,10)
      flap.sheet('steel',9,[x-36,47,209,247,247],[x-21,37,223,252,254],[x+3,41,219,244,244])
      flap.sheet('armor',5,[x-31,63,192,253,253],[x-6,54,206,252,253])
      flap.turn('steel',[x-26,255,103],[x-26,255,155],4,4,8)
      g.add(hinge(flap.finish(),'vent','xy',x*.001,.237,-1.09+.11*j))
    }
    for(const z of [99,225]){
      fixed.turn('steel',[-506,94,z],[-536,94,z],36,32,13)
      valves.turn('trim',[-511,94,z],[-552,94,z],12,13,11)
      valves.turn('steel',[-543,94,z],[-559,94,z],28,25,12)
      valves.turn('recess',[-556,94,z],[-562,94,z],17,16,11)
    }
    g.add(fixed.finish(),slide(valves.finish(),'idle',-.019,0,0))
  }
  return g
}

export function wardenMagazine(tail:number,cheek:number,coil:boolean){
  const g=new Group(),x=tail*1000,z=cheek*1000
  for(const s of [-1,1]){
    const bed=die(s),carrier=die(s),ram=die(s)
    bed.turn('steel',[x+124,323,124],[x-39,323,124],36,39,15)
    bed.turn('brass',[x-32,323,124],[x-45,323,124],41,40,13)
    ram.turn('trim',[x+56,323,124],[x-69,323,124],20,19,13)
    ram.turn('steel',[x-56,323,124],[x-81,323,124],32,31,14)
    ram.turn('recess',[x-79,323,124],[x-88,323,124],24,19,13)
    // A stepped copper stack rises through the insulated jacket on the
    // coil fit. The ballistic version has an ammunition pickup shoe.
    if(coil){
      for(const u of [x+89,x+179]){
        bed.turn('steel',[u,422,z-29],[u,494,z-29],40,41,15)
        carrier.turn('recess',[u,394,z-29],[u,513,z-29],32,31,15)
        for(const y of [451,478,504])carrier.turn('brass',[u,y,z-29],[u,y+8,z-29],34,35,13)
      }
      carrier.cast('armor',[x+37,496,504,29,z-26],[x+84,492,531,47,z-26],
        [x+175,492,534,42,z-26],[x+222,499,512,22,z-23])
      carrier.turn('steel',[x+71,527,z-26],[x+181,531,z-26],9,9,11)
      g.add(slide(carrier.finish(),'charge',0,.086,0))
    }else{
      const k=z+188
      // The pickup needs to clear the lip of the side magazine, even
      // on the short automatic mount. Seat both rails into the coaming.
      for(const u of [x+98,-151])bed.turn('steel',[u,424,k+13],[u,505,k+13],19,16,11)
      bed.turn('steel',[x+68,495,k+33],[-123,495,k+33],12,13,12)
      bed.turn('trim',[x+83,499,k-19],[-136,499,k-19],9,9,11)
      carrier.turn('steel',[x+119,495,k+33],[x+205,495,k+33],22,21,13)
      carrier.turn('brass',[x+137,495,k+33],[x+151,495,k+33],23,23,12)
      carrier.cast('steel',[x+101,498,517,21,k+5],[x+139,484,542,47,k+5],
        [x+189,489,536,43,k+6],[x+210,499,516,27,k+6])
      carrier.panel('armor',k+47,15,[[x+114,503],[x+148,539],[x+191,531],[x+197,494],[x+132,484]])
      g.add(slide(carrier.finish(),'feed',Math.min(.162,-tail-.39),0,0))
    }
    g.add(bed.finish(),slide(ram.finish(),coil?'load':'recoil',-.068,0,0))
  }
  return g
}

// Aegis. Twin service arms tuck along the workshop while under way,
// opening out from their pivot shoes as the tender comes to a halt.
// A powered cable reel in each rear access door turns at idle.
export function serviceArms(){
  const g=new Group()
  for(const s of [-1,1]){
    const anchor=die(s),arm=die(s),reel=die(s),head=die(s)
    const pivot=-394,z=497
    anchor.cast('steel',[-454,276,323,48,467],[-395,264,359,56,484],[-351,276,324,34,478])
    anchor.turn('steel',[pivot,312,z],[pivot,365,z],47,42,16)
    anchor.turn('brass',[pivot,352,z],[pivot,367,z],34,35,16)
    arm.turn('steel',[pivot,363,z],[pivot,392,z],39,32,14)
    arm.cast('steel',[-417,365,384,27,488],[-363,355,395,39,493],
      [-286,363,389,25,504],[-215,363,382,27,492],[-171,347,366,21,492])
    arm.sheet('armor',14,[-376,472,532,398,398],[-334,472,536,403,402],[-275,483,534,391,389])
    arm.turn('trim',[-369,369,534],[-217,371,537],7,7,10)
    arm.turn('steel',[-345,369,534],[-291,369,534],11,11,10)
    arm.turn('steel',[-211,354,492],[-211,392,492],34,33,14)
    arm.turn('recess',[-211,389,492],[-211,397,492],24,22,13)
    arm.turn('steel',[-217,373,483],[-156,309,508],17,16,12)
    arm.turn('steel',[-165,315,508],[-133,314,508],25,26,13)
    arm.turn('light',[-151,319,523],[-149,317,538],10,10,12)
    for(const y of [297,331]){
      arm.turn('steel',[-143,y,508],[-114,y,517],8,7,10)
      arm.turn('trim',[-118,y,515],[-107,y+(y===297?7:-7),516],7,6,10)
    }
    // The walkaround reels are recessed in a steel backing plate. The
    // exposed cable guide is the only element that travels sideways.
    const k=176
    anchor.turn('steel',[-518,122,k],[-543,122,k],66,63,19)
    anchor.turn('recess',[-539,122,k],[-549,122,k],59,58,17)
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4
      reel.turn('steel',[-548,122,k],[-552,122+49*Math.cos(a),k+49*Math.sin(a)],9,7,9)
    }
    reel.turn('steel',[-541,122,k],[-558,122,k],21,17,13)
    anchor.turn('steel',[-551,192,k-51],[-551,192,k+51],7,7,10)
    head.turn('trim',[-552,192,k-48],[-552,192,k-14],11,11,10)
    head.turn('steel',[-553,191,k-28],[-554,170,k-28],11,9,11)
    // Geometry is authored stowed against the belt guard. Pre-open
    // only the boom inside the bearing, so full travel folds it back
    // onto those seats without turning the fixed hydraulic pedestal.
    const sled=new Group(),joint=new Group(),boom=arm.finish()
    sled.position.set(-.394,0,s*.497)
    joint.rotation.y=-s*.54
    boom.position.set(.394,0,-s*.497)
    joint.add(boom)
    sled.add(joint)
    g.add(anchor.finish(),hinge(sled,'travel','xz',0,0,-s*.54),
      hinge(reel.finish(),'spin','yz',.122,s*.176,s*Math.PI*2),
      slide(head.finish(),'idle',0,0,s*.059))
  }
  return g
}

export function sentryDrive(cheek:number,kind:string){
  const energy=kind!=='twin30'&&kind!=='hmg'
  // The beam holds its firing state. EMP and disarm shots instead
  // cycle a pair of induction slugs during their reload stroke.
  const beam=kind==='slowbeam'
  const fixed=die(-1),lock=die(-1),feed=die(-1),ram=die(-1)
  const z=cheek*1000
  fixed.turn('steel',[-249,342,z],[-249,435,z],64,61,19)
  fixed.turn('recess',[-249,423,z],[-249,448,z],52,55,17)
  fixed.turn('steel',[-329,421,z-57],[-329,421,z+68],11,12,12)
  lock.cast('steel',[-343,418,445,42,z],[-267,413,468,83,z],[-184,419,464,67,z],[-145,413,433,46,z])
  lock.sheet('armor',14,[-331,z-42,z+59,448,443],[-234,z-53,z+60,483,481],[-167,z-34,z+27,469,463])
  lock.turn('steel',[-287,473,z+19],[-209,479,z+19],9,9,11)
  if(energy){
    for(const x of [-263,-211]){
      fixed.turn('brass',[x,416,z-37],[x,416,z+49],11,11,12)
      feed.turn('steel',[x,347,z],[x,441,z],29,27,12)
      feed.turn('trim',[x,435,z],[x,446,z],24,23,12)
    }
  }else{
    for(const x of [-281,-242,-204]){
      feed.turn('brass',[x,417,z-39],[x,417,z+39],13,14,11)
      feed.turn('steel',[x,417,z+32],[x,417,z+64],15,7,11)
    }
  }
  fixed.turn('steel',[-237,293,z+66],[-394,293,z+66],29,31,14)
  fixed.turn('brass',[-382,293,z+66],[-403,293,z+66],34,32,13)
  ram.turn('trim',[-302,293,z+66],[-423,293,z+66],19,18,13)
  ram.turn('steel',[-415,293,z+66],[-446,293,z+66],24,27,16)
  ram.turn('recess',[-438,293,z+66],[-451,293,z+66],22,18,13)
  const group=fixed.finish()
  group.add(hinge(lock.finish(),beam?'vent':'feed','xy',-.329,.421,.84),
    slide(feed.finish(),beam?'charge':'feed',0,beam?.043:.058,0),
    slide(ram.finish(),beam?'load':'recoil',-.073,0,0))
  return group
}

// Gun Carriage. The two intake doors roll back down the return slope
// clear of the traversing gun. A small camera beneath the brow tracks
// the road ahead while the gunner uses the sight on the opposite cheek.
export function carriageIntakes(){
  const fixed=die(),camera=die()
  fixed.turn('steel',[362,152,0],[362,191,0],28,26,16)
  camera.cast('steel',[329,168,193,16],[348,164,211,35],[382,166,204,29],[401,171,197,21])
  camera.turn('recess',[379,187,0],[403,187,0],16,18,14)
  camera.turn('glass',[401,187,0],[408,187,0],13,12,13)
  const g=fixed.finish()
  g.add(hinge(camera.finish(),'idle','xz',.362,0,-.86))
  for(const s of [-1,1]){
    const tracks=die(s),hood=die(s)
    for(const z of [145,315]){
      tracks.turn('steel',[-470,229,z],[-343,273,z],8,10,11)
      tracks.turn('trim',[-451,242,z],[-359,274,z],5,6,11)
      hood.turn('steel',[-396,260,z],[-364,271,z],10,10,12)
    }
    hood.sheet('steel',11,[-417,164,303,259,258],[-385,137,321,284,278],[-342,155,306,289,283])
    hood.sheet('armor',9,[-411,183,282,274,271],[-378,158,309,291,288],[-351,174,282,294,293])
    hood.turn('steel',[-383,289,189],[-383,288,268],5,5,10)
    g.add(tracks.finish(),slide(hood.finish(),'vent',-.049,-.017,0))
  }
  return g
}

export function carriageFeed(cheek:number,pod:boolean){
  const g=new Group(),z=cheek*1000
  for(const s of [-1,1]){
    const fixed=die(s),shock=die(s)
    fixed.turn('steel',[-244,309,z-24],[-463,309,z-24],29,32,14)
    fixed.turn('steel',[-449,309,z-24],[-485,309,z-24],39,38,14)
    fixed.turn('brass',[-476,309,z-24],[-489,309,z-24],36,33,14)
    shock.turn('trim',[-337,309,z-24],[-511,309,z-24],21,20,13)
    shock.turn('steel',[-504,309,z-24],[-536,309,z-24],27,29,13)
    shock.turn('recess',[-532,309,z-24],[-543,309,z-24],21,18,12)
    if(pod){
      // Gas-relief scuppers open at launch. The guide rods are captive
      // inside the venturi even when the rear plugs are fully out.
      for(const x of [-389,-333,-277]){
        const leaf=die(s)
        fixed.turn('steel',[x,428,z+9],[x,459,z+9],13,14,11)
        fixed.turn('steel',[x,426,z+121],[x,459,z+121],12,13,11)
        fixed.turn('steel',[x,454,z+7],[x,454,z+126],11,11,11)
        leaf.sheet('steel',12,[x-47,z+25,z+94,493,488],[x-23,z+17,z+110,498,495],[x+5,z+19,z+108,460,458])
        leaf.turn('trim',[x-41,491,z+23],[x-41,488,z+101],8,8,11)
        g.add(hinge(leaf.finish(),'vent','xy',x*.001,.454,-.91))
      }
    }else if(s<0){
      // Port loading bridge. The round travels forward inside the
      // side rails. The narrow door rises as the loader picks it up.
      const lid=die(s),round=die(s)
      for(const w of [z+14,z+111]){
        fixed.turn('steel',[-456,429,w],[-101,446,w],11,11,12)
        fixed.turn('trim',[-392,438,w],[-145,452,w],7,7,11)
        round.turn('steel',[-344,443,w],[-301,446,w],15,14,12)
      }
      fixed.turn('steel',[-124,449,z+18],[-124,449,z+105],14,13,11)
      round.turn('steel',[-393,455,z+62],[-262,459,z+62],29,27,14)
      round.turn('brass',[-389,455,z+62],[-371,456,z+62],31,32,14)
      round.turn('brass',[-275,459,z+62],[-263,459,z+62],28,28,14)
      round.turn('steel',[-264,459,z+62],[-201,462,z+62],27,7,14)
      lid.sheet('steel',13,[-348,z+23,z+96,489,485],[-284,z+4,z+117,506,506],
        [-185,z+14,z+111,495,496],[-117,z+25,z+92,452,451])
      lid.sheet('armor',12,[-321,z+29,z+97,508,506],[-231,z+21,z+101,519,517],[-155,z+21,z+93,493,493])
      lid.turn('steel',[-267,517,z+34],[-233,516,z+35],8,8,11)
      g.add(hinge(lid.finish(),'feed','xy',-.124,.449,-.76),
        slide(round.finish(),'feed',.106,.006,0))
    }
    g.add(fixed.finish(),slide(shock.finish(),pod?'charge':'recoil',-.089,0,0))
  }
  return g
}

// Juggernaut. Twin rear stacks under the tank shoulders separate to
// spill heat away from the pressure vessel. The exhaust nozzles breathe
// through independently driven pintles even when parked.
export function purgeStacks(){
  const g=new Group()
  for(const s of [-1,1]){
    const rail=die(s),fin=die(s),plug=die(s)
    for(const x of [-392,-334]){
      rail.turn('steel',[x,155,91],[x,172,246],12,13,13)
      rail.turn('trim',[x,179,124],[x,188,227],7,8,12)
      fin.turn('steel',[x,177,152],[x,183,187],14,14,11)
    }
    fin.sheet('steel',16,[-436,85,175,178,163],[-391,78,198,204,199],
      [-332,77,182,208,204],[-292,94,155,181,168])
    fin.sheet('armor',12,[-416,95,173,201,189],[-374,92,185,216,213],
      [-334,94,179,218,213],[-304,102,146,190,184])
    fin.turn('steel',[-392,213,106],[-329,216,105],7,8,11)
    rail.turn('steel',[-475,78,88],[-543,78,88],24,26,16)
    plug.turn('trim',[-488,78,88],[-558,78,88],13,13,13)
    plug.turn('steel',[-548,78,88],[-564,78,88],31,32,15)
    plug.turn('recess',[-559,78,88],[-567,78,88],23,21,14)
    g.add(rail.finish(),slide(fin.finish(),'vent',0,.004,s*.064),
      slide(plug.finish(),'idle',-.026,0,0))
  }
  return g
}
