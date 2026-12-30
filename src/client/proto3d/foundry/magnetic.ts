import type {Group} from 'three'
import {projectorWorks,type Projector} from './projectorWorks.ts'
import {rifle} from './rifleWorks.ts'

type Accelerator='gauss'|'railgun'
const signs=[-1,1]

// Keep the two launchers different in plan as well as in elevation.
// The induction gun has progressively shorter wound sections and a
// turned crown. The rail assembly has a visible slot all the way to
// the last keeper. Both move through the fixed trunnion on recoil.
export function magnetic(kind:Accelerator,far:boolean) {
  const rig=rifle(kind,far)
  barrel(rig,kind)
  return rig.gun
}

// Custom saddles have their own longitudinal and transverse datums.
// Fit the moving group alone and leave the existing yokes, journal,
// elevation and recoil travel alone. fitGun detaches the socket before
// baking the group's scale, so the socket is already in saddle units.
export function fitAccelerator(parent:Group,kind:Accelerator,far:boolean,reach:number,diameter:number) {
  const rig=projectorWorks(far)
  barrel(rig,kind)
  const {gun,slide}=rig
  const s=diameter/gun.userData.boreDiameter
  slide.scale.set(reach,s,s)
  slide.getObjectByName('muzzle')!.position.x=reach
  parent.userData.boreDiameter=diameter
  parent.add(slide)
}

function barrel(rig:Projector,kind:Accelerator){
  const {slide,section,far,gun}=rig
  const induction=kind==='gauss',b=induction?40:42
  gun.userData.boreDiameter=b*.002
  const m=section(slide)
  m.turn('steel',0,0,far?[[81,123],[281,123],[284,72]]:
    [[68,128],[132,128],[139,132],[166,132],[181,122],[239,122],[253,117],[258,97],[263,75],[281,71]],36)
  if(!far){
    m.band('recess',0,0,166,184,133)
    m.band('trim',0,0,184,206,129,3)
    // Armature injector. The clamp closes behind the round before the
    // conductors energise. No part of the collar moves into the bore.
    const charge=section(slide,[5,.034,0,0])
    charge.turn('steel',0,0,[[118,125],[121,151],[128,155],[173,155],[179,147],[179,126]],36)
    charge.band('brass',0,0,143,160,156,3)
    charge.seal()
    for(const s of signs) {
      const a=m.sides(s)
      a.stock('steel',[[78,-116,27,33,113],[202,-97,74,44,123],[269,-77,54,39,119],[361,-46,31,34,107]],.33)
      a.rod('trim',[120,-73,118],[331,-69,105],16,13,14)
      a.rod('recess',[136,-73,118],[175,-73,118],23,22,14)
    }
  }
  m.seal()
  if(induction)coilgun(rig,b)
  else linear(rig,b)
  rig.terminal(0,0)
}

function coilgun({far,section,slide}:Projector,b:number) {
  const m=section(slide)
  m.turn('recess',0,0,[[210,87],[453,76],[809,63],[957,51],[958,b]],32)
  // The return bus and pairs of coolant lines bridge the joints.
  // Leave a sight line between the upper jackets to read them from orbit.
  for(const s of signs){
    const a=m.sides(s)
    a.stock('steel',[[167,-33,31,26,132],[356,-27,36,18,153],
      [659,-29,23,15,124],[819,-21,19,14,102],[901,-12,8,9,74]],.36)
    if(far)continue
    m.conduit('trim',6,[[179,41,s*136],[233,51,s*160],[356,46,s*164],
      [576,40,s*139],[742,35,s*118],[815,27,s*112],[877,18,s*74]],18)
    m.conduit('steel',8,[[209,-54,s*129],[279,-38,s*153],[412,-37,s*151],
      [702,-37,s*117],[842,-27,s*97],[879,-16,s*72]],16)
    a.rod('steel',[211,42,143],[257,51,159],13,12,16)
    a.rod('brass',[254,51,159],[267,51,161],11,11,16)
  }
  for(const [i,[x,len,r]] of [[235,192,149],[439,151,134],[605,124,118],[743,91,102]].entries()){
    const end=x+len,h=r-28
    if(far){
      m.turn('steel',0,0,[[x,h-25],[x,h+6],[end,h+6],[end,h-24]],20)
    }else{
      m.turn('steel',0,0,[[x,67],[x,h+4],[x+6,h+9],[x+18,h+9],[x+21,h-4],
        [end-22,h-4],[end-18,h+8],[end-7,h+8],[end,h],[end,67]],32)
      m.band('trim',0,0,end-14,end-5,h+10)
      // Only expose short sections of winding at the cutbacks.
      const turns=6-i,pitch=(len-41)/turns
      for(let j=0;j<turns;j++){
        const t=x+21+j*pitch
        m.turn('brass',0,0,[[t,h-2],[t+2,h+1],[t+pitch-3,h+1],[t+pitch-1,h-2]],24)
      }
      // Splice the upper turns into a protected terminal channel.
      // Insulators interrupt the copper run at every winding, with one
      // short illuminated contact on the charging end of each stage.
      m.stock('recess',[[x+4,h-8,h+14,29],[x+22,h-4,h+21,32],
        [end-13,h-7,h+17,26],[end-5,h-7,h+9,17]],.21)
      m.stock('brass',[[x+11,h+8,h+21,6,-11],[end-9,h+7,h+18,5,-11]],.12)
      m.rod('steel',[x+7,h+16,9],[end-6,h+12,9],8,7,14)
      const q=x+.43*len
      m.stock('steel',[[q-16,h+4,r-2,22],[q-9,h+4,r+6,24],
        [q+11,h+6,r+5,24],[q+17,h+8,r,21]],.23)
      m.rod('recess',[q,r-4,0],[q,r+7,0],10,10,16)
      m.rod('brass',[q,r+6,0],[q,r+9,0],6,6,6)
      m.stock('light',[[x+12,h+15,h+21,5,-9],[x+27,h+16,h+23,5,-9]])
      m.casing('steel',0,0,-.67,.54,[[x+30,r-12],[x+34,r+3],[q+2,r+7],[q+9,r-6]],8,8)
    }
    for(const s of signs){
      const a=m.sides(s),p=x+len*.43
      m.casing('armor',0,0,.83*s,1.34,
        [[x+14,h+1],[x+19,r-7],[x+30,r+1],[end-39,r-2],[end-25,r-10],[end-23,h+1]],s*(31-i*4),11)
      m.casing('steel',0,0,2.43*s,1.39,
        [[x+15,h],[x+17,r-13],[x+31,r-8],[end-14,r-12],[end-14,h]],-s*15,10)
      if(far)continue
      a.stock('steel',[[p-11,-22,22,11,r+1],[p-5,-34,33,13,r+9],[p+10,-29,30,13,r+8],[p+14,-17,16,9,r]],.24)
      a.rod('recess',[p,-1,r+14],[p,-1,r+25],11,9,12)
      a.rod('trim',[p,-1,r+24],[p,-1,r+26],6,6,6)
      // Flush fasteners on the tilted cover, normal to the skin.
      for(const u of [x+33,end-39]) {
        a.rod('steel',[u,(r-8)*.84,(r-8)*.543],[u,(r+3)*.84,(r+3)*.543],7,6,12)
        a.rod('recess',[u,(r+2)*.84,(r+2)*.543],[u,(r+4)*.84,(r+4)*.543],3,3,6)
      }
    }
  }
  // Machined gas shield and tangential lugs capture the final ceramic tube.
  m.turn('steel',0,0,far?[[839,82],[961,59],[1000,59],[1000,b]]:
    [[824,63],[842,94],[862,94],[886,78],[904,76],[911,62],[948,59],
      [959,67],[979,67],[986,60],[996,60],[1000,57],[1000,b+3],[996,b]],36)
  m.turn('recess',0,0,[[1000,b+3],[996,b],[987,b],[987,0]],36)
  if(!far){
    m.band('steel',0,0,859,881,95)
    m.band('steel',0,0,921,941,63)
    m.band('recess',0,0,963,976,68)
    for(let i=0;i<8;i++){
      const a=i*Math.PI*.25
      m.casing('steel',0,0,a,.31,[[873,91],[887,92],[928,68],[931,57],[897,70]],4,4)
      const y=50*Math.cos(a),z=50*Math.sin(a)
      m.rod('recess',[998,y,z],[1000,y,z],4,3.3,8)
    }
  }
  m.seal()
}

// The two current rails run down the inside faces. With only a low
// tension bridge below the armature path the sky remains visible between
// the pole shoes. A short liner catches light inside the muzzle keeper.
function linear({section,far,slide}:Projector,b:number){
  const m=section(slide)
  m.turn('recess',0,0,[[222,104],[286,93],[296,82],[296,0]],28)
  for(const sign of signs){
    const a=m.sides(sign)
    a.stock('recess',[[213,-91,98,43,105],[406,-78,87,46,93],
      [663,-64,71,34,84],[892,-62,70,31,78],[997,-44,44,26,73]],.22)
    a.stock('trim',[[263,-34,34,9,52],[968,-34,34,9,52],[999,-33,33,7,50]],.11)
    a.stock('steel',[[261,-117,-35,55,113],[371,-101,-44,58,108],[481,-85,-45,44,94],
      [825,-72,-43,27,87],[918,-65,-41,25,95],[987,-49,-28,19,86]],.31)
    a.stock('armor',[[192,19,98,52,102],[256,-9,137,62,112],[356,13,139,64,112],
      [452,27,115,52,102],[531,48,89,29,91]],.178)
    a.stock('armor',[[524,29,84,36,94],[597,37,93,36,94],[817,26,79,25,91],[876,32,63,21,85]],.24)
    // Two long diagonal ribs feed the launcher from each shoulder.
    a.stock('steel',[[192,-69,53,41,135],[283,-49,64,56,139],
      [407,-36,59,47,136],[511,-16,41,24,118]],.27)
    if(!far){
      a.stock('brass',[[318,32,48,6,57],[732,32,48,5,55],[952,31,42,6,53]],.18)
      a.stock('light',[[296,47,56,3,59],[361,51,55,4,59],[465,49,54,3,59]])
      a.stock('steel',[[366,107,137,22,115],[439,85,124,23,112],[497,65,96,14,98]])
      a.stock('recess',[[252,129,137,24,117],[305,132,142,28,114],[356,135,143,23,114]])
      for(let j=0;j<6;j++){
        const x=263+15*j
        a.stock('steel',[[x,134,142,19,114],[x+8,137,146,21,114],[x+10,138,142,21,114]])
      }
      a.panel('armor',167,29,[[269,-41],[355,-38],[421,-12],[386,41],[299,58],[248,39]])
      a.panel('recess',192,6,[[275,-7],[324,-17],[366,0],[345,21],[290,23]])
      a.rod('trim',[315,3,193],[315,3,203],14,12,15)
      a.rod('recess',[315,3,202],[315,3,205],8,8,6)
      a.rod('steel',[248,29,112],[371,12,155],23,15,16)
      m.conduit('steel',12,[[221,-59,sign*157],[327,-52,sign*169],[457,-36,sign*144],
        [592,-37,sign*121],[771,-27,sign*116],[918,-17,sign*127]],18)
      m.conduit('trim',6,[[322,28,sign*171],[408,47,sign*178],[514,17,sign*143],
        [677,17,sign*123],[818,10,sign*116],[896,17,sign*123]],16)
      m.conduit('rubber',9,[[179,-61,sign*149],[248,-85,sign*186],
        [357,-78,sign*168],[409,-49,sign*158],[513,-40,sign*136]],14)
      for(const x of [411,578,802]){
        const z=x===411?153:x===578?136:121
        a.rod('steel',[x,-43,z],[x+12,42,z],11,9,12)
      }
      // The water jacket narrows from the pulse feed to the keeper.
      // Its clamping shoes wrap round the side of the rail, leaving
      // the centre open along the full length of the armature path.
      for(const [x,z,h] of [[517,108,89],[731,96,83],[848,107,64]]){
        a.stock('steel',[[x-27,-51,21,12,z+22],[x-14,-65,h,19,z+17],
          [x+9,-67,h+7,23,z+12],[x+20,-53,h-10,16,z+14]],.29)
        a.rod('recess',[x,h-6,z+9],[x,h+9,z+9],12,11,14)
        a.rod('trim',[x,h+8,z+9],[x,h+12,z+9],8,8,6)
        a.rod('steel',[x,0,z+21],[x,0,z+41],16,14,18)
        a.rod('recess',[x,0,z+39],[x,0,z+45],9,10,9)
      }
      m.conduit('steel',7,[[377,105,sign*129],[437,126,sign*118],[492,107,sign*116],
        [553,92,sign*97],[658,92,sign*98],[737,83,sign*94],[809,77,sign*88],[856,55,sign*95]],24)
      a.rod('brass',[409,123,120],[435,126,118],11,10,14)
      a.rod('steel',[434,126,118],[457,121,117],12,11,16)
      // A pair of shunts draw forward over the side contacts at charge.
      const shunt=section(slide,[5,.045,0,0]),shoe=shunt.sides(sign)
      shoe.stock('steel',[[427,-30,49,24,139],[450,-37,61,26,139],
        [478,-39,47,22,132],[488,-21,24,16,126]],.23)
      shoe.rod('brass',[444,10,153],[449,7,166],14,12,12)
      shoe.rod('steel',[449,7,165],[449,7,169],8,8,6)
      shunt.seal()
    }
    // Tip fairings tie the two channels to the keeper without closing
    // the slot or projecting ahead of the muzzle locator.
    a.stock('steel',[[818,-38,42,29,94],[879,-73,73,42,102],[931,-67,68,39,99],
      [984,-52,49,29,78],[1000,-37,37,15,71]],.23)
    a.stock('armor',[[843,5,41,24,101],[892,21,82,39,103],[926,32,83,34,105],[972,16,52,21,99]],.21)
    if(!far){
      a.stock('recess',[[868,57,72,16,107],[911,55,84,21,109],[946,53,65,19,107]],.15)
      for(let j=0;j<4;j++){
        const x=881+j*12
        a.rod('steel',[x,77,92],[x+3,83,124],4,4,9)
      }
      a.rod('recess',[908,-31,120],[972,-14,102],20,15,15)
      a.rod('trim',[955,-18,108],[974,-13,102],17,13,13)
      a.rod('steel',[972,-13,102],[981,-13,102],12,11,13)
      a.rod('recess',[980,-13,102],[982,-13,102],8,7,13)
      a.panel('recess',134,9,[[878,-37],[919,-27],[939,-12],[915,6],[862,1]])
      for(const x of [880,902]){
        a.rod('trim',[x,-12,141],[x,-12,146],6,6,10)
        a.rod('recess',[x,-12,145],[x,-12,147],3,3,6)
      }
      a.rod('steel',[885,-49,118],[888,25,118],20,16,13)
      a.rod('trim',[965,9,69],[999,9,68],8,7,12)
    }
  }
  for(const x of [336,580,834]){
    const y=x===336?-105:-81
    m.stock('steel',[[x-12,y,-57,109],[x,y-7,-57,112],[x+17,y,-56,113]],.22)
    if(far)continue
    m.rod('recess',[x-11,y+9,-117],[x-11,y+9,117],10,10,12)
    for(const s of signs){
      const a=m.sides(s),h=x===336?127:x===580?81:73
      a.rod('steel',[x+10,y+8,93],[x,h,93],14,12,14)
      a.rod('trim',[x,h-1,93],[x,h+10,93],12,11,14)
      a.rod('recess',[x,h+9,93],[x,h+12,93],7,7,6)
    }
  }
  m.turn('steel',0,0,far?[[941,64],[1000,62],[1000,b]]:
    [[936,57],[949,69],[962,69],[967,61],[992,61],[1000,57],[1000,b+3],[997,b]],32)
  m.turn('recess',0,0,[[1000,b+3],[996,b],[988,b],[988,0]],32)
  m.seal()
}
