import {Group, Object3D} from 'three'
import {projectorWorks,type Projector} from './projectorWorks.ts'

// Striker carries the receiver between two cheeks of the moving fork.
// The six liners and both clamps slide with the spinning shaft. The
// armored drive, feed window and trunnion covers stay on the pitch frame.
export function strikerRotary(far:boolean,side:number){
  const rig=projectorWorks(far)
  rig.gun.name='minigun'
  rig.gun.userData.boreDiameter=.048
  rotor(rig)
  carriage(rig,side)
  return rig.gun
}

function rotor({far,slide,section}:Projector){
  const axle=new Group()
  axle.name='spin'
  slide.add(axle)
  const a=section(axle)
  a.turn('carbide',0,0,[[116,117],[205,124],[228,114],[231,43],[491,46],[882,29],[908,0]],18)
  for(let i=0;i<6;i++){
    const theta=i*Math.PI/3,y=103*Math.sin(theta),z=103*Math.cos(theta)
    const tip=new Object3D()
    tip.name='muzzle'
    tip.position.set(1,y*.001,z*.001)
    axle.add(tip)
    a.turn('blued',y,z,far?[[197,32],[921,30],[995,34],[1000,25]]:
      [[196,35],[369,34],[415,31],[545,29],[857,28],[919,29],
       [944,34],[982,34],[986,32],[995,32],[1000,28],[1000,24]],18)
    a.turn('recess',y,z,[[1000,24],[900,24],[900,0]],18)
    if(far)continue
    a.band('titanium',y,z,932,946,34,2,16)
    a.band('steel',y,z,518,537,34,3,14)
    a.turn('carbide',y,z,[[212,37],[223,41],[282,39],[293,34]],14)
  }

  // Relieved barrel spiders. The angular key on one outer rim makes the
  // direction of rotation legible even between adjacent trigger events.
  for(const x of [469,846]){
    a.turn('blued',0,0,far?[[x,126],[x,142],[x+39,142],[x+39,126]]:
      [[x,124],[x,137],[x+4,142],[x+31,142],[x+41,136],[x+41,124],[x,124]],36)
    if(far)continue
    a.band('titanium',0,0,x+23,x+29,143,1,36)
    a.casing('brass',0,0,Math.PI/2,.48,[[x+3,139],[x+7,147],[x+18,147],[x+22,139]],0,5)
    for(let i=0;i<6;i++){
      const theta=(i+.5)*Math.PI/3,c=Math.cos(theta),s=Math.sin(theta)
      a.rod('blued',[x+19,26*c,26*s],[x+19,135*c,135*s],17,22,9)
      a.rod('steel',[x+27,122*c,122*s],[x+46,122*c,122*s],13,10,8)
    }
  }
  a.seal()
}

function carriage({far,gun,section}:Projector,side:number){
  const c=section(gun)
  const outer=c.sides(side)
  // The radial socket surrounds the arbor with a gap for the rear seal
  // and recoil stroke. The spine under the tray is also the recoil guide.
  c.stock('steel',[[-135,-54,37,72],[-101,-117,92,131],[-63,-156,148,158],
    [37,-152,147,157],[59,-93,119,101]],.22)
  c.rod('blued',[0,0,-219],[0,0,219],63,63,far?9:26)
  c.turn('blued',0,0,[[6,105],[36,166],[123,183],[172,173],[211,163],[211,154],[62,154],[51,81],[6,105]],34)
  c.stock('armor',[[-133,-35,67,99],[-112,6,148,134],[-87,103,203,159],
    [-72,129,202,134],[-58,129,158,103]],.2)
  for(const s of [-1,1]){
    const cheek=c.sides(s)
    cheek.stock('armor',[[-118,-84,39,32,113],[-81,-81,126,45,142],
      [-42,-123,99,43,137],[64,-75,32,24,139]],.22)
    cheek.stock('composite',[[-87,57,162,27,122],[71,122,182,32,134],[193,123,153,23,125]],.18)
    if(!far){
      cheek.rod('titanium',[0,0,169],[0,0,181],90,85,24)
      cheek.rod('carbide',[0,0,177],[0,0,214],68,59,18)
      cheek.rod('blued',[-99,158,109],[124,191,127],17,14,14)
      cheek.rod('titanium',[-69,178,115],[93,198,124],9,10,10)
    }
  }

  // A tapered half jacket shields the supply side. The opposite side
  // stays open so the arbor has a clean silhouette over the center bay.
  c.casing('steel',0,0,side*.66,2.65,[[89,154],[91,185],[223,199],[392,179],[486,172],[467,163]],-side*72,15)
  c.casing('armor',0,0,side*.42,1.57,[[137,177],[185,215],[312,207],[497,177],[516,158],[325,174]],-side*72,12)
  c.stock('armor',[[84,154,199,131],[152,153,243,142],[244,159,251,101],[356,159,211,52]],.17)
  // The motor projects outboard, away from the central sight. Its hose
  // returns to the trunnion so the pair can converge independently.
  c.turn('blued',93,side*205,[[73,44],[104,67],[219,68],[271,59],[285,38],[285,0]],24)
  outer.stock('steel',[[66,-44,72,25,184],[116,-26,117,31,191],[235,-14,78,25,188]],.19)
  if(!far){
    c.turn('titanium',93,side*205,[[186,66],[190,73],[199,73],[203,66]],24)
    c.turn('steel',93,side*205,[[261,57],[268,64],[286,49],[289,32],[292,0]],22)
    c.turn('recess',93,side*205,[[289,27],[294,27],[294,0]],18)
    c.conduit('rubber',11,[[133,88,side*256],[85,137,side*225],[23,147,side*188],[-51,112,side*161]])
    c.conduit('titanium',8,[[382,149,side*103],[316,183,side*125],[288,174,side*141],[251,118,side*201]])
    c.band('blued',0,0,218,241,160,3,32)
    c.band('titanium',0,0,244,255,154,2,32)
    c.casing('composite',0,0,side*.42,1.11,[[337,185],[374,204],[466,188],[473,157]],-side*68,11)
    for(let i=0;i<4;i++){
      const x=357+i*25,r=198-4*i
      c.casing('steel',0,0,side*.42,1.13,[[x,r-14],[x,r+9],[x+10,r+9],[x+17,r-12]],-side*68,9)
    }
    outer.panel('composite',157,18,[[-120,34],[-94,-49],[-38,-66],[-27,14],[-51,122],[-102,119]])
    outer.panel('steel',174,10,[[-109,33],[-87,-26],[-54,-38],[-45,14],[-58,96],[-95,96]])
    for(const x of [-92,-62])outer.rod('titanium',[x,46,183],[x,46,191],13,11,7)
    // Index a four-round carrier through a window between the guides.
    c.stock('recess',[[-107,132,172,125],[-97,127,179,124],[79,153,188,128]],.12)
    const belt=section(gun,[4,0,0,-side*.054])
    for(let i=0;i<5;i++){
      const z=side*(i*54-81)
      belt.turn('titanium',194,z,[[-93,0],[-93,24],[-11,24],[2,19],[2,0]],12)
      belt.turn('brass',194,z,[[-9,23],[-2,25],[26,25],[39,21],[39,0]],14)
      belt.turn('blued',194,z,[[36,21],[59,20],[83,8],[83,0]],12)
    }
    belt.seal()
    c.stock('team',[[135,207,235,119],[160,211,248,135],[189,222,250,121]],.14)
    for(const sign of [-1,1]){
      const cheek=c.sides(sign)
      cheek.stock('blued',[[-99,152,214,12,132],[-73,155,236,15,143],[77,153,232,14,141],[111,154,201,12,129]],.22)
      cheek.rod('machined',[-97,213,139],[98,212,141],9,10,12)
    }
    c.vent(-92,208,0,48,131)
    // A sprung heat shield over the rear bearing lifts after a burst.
    const vent=section(gun,[3,-.115,.18,.33])
    vent.stock('composite',[[-123,169,201,116],[-103,188,221,109],[-67,194,223,102]],.18)
    vent.stock('armor',[[-114,186,211,98],[-91,211,238,84],[-54,221,238,75]],.17)
    vent.seal()
  }
  c.seal()
}
