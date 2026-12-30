import {Group} from 'three'
import {projectorWorks,type Projector} from './projectorWorks.ts'
import {outlet} from './rifleWorks.ts'

const signs=[-1,1],pi=Math.PI

// Mounted dimensions in cells. A common drum and bearing on the vehicle
// mate with three different upper works. Neither the servo motors nor
// the magazine move with the slide. The pitch pin is at the origin.
export function riotStation(kind:string,far:boolean,side:number){
  if(kind==='tesla')return {length:1.396,breadth:.846,weapon:inductor(far,side)}
  if(kind==='minigun')return {length:1.59,breadth:.781,weapon:rotary(far,side)}
  if(kind==='concussion')return {length:1.322,breadth:.854,weapon:concussion(far,side)}
}

function yoke(rig:Projector,side:number,length:number){
  const {gun,far,section}=rig
  const m=section(gun)
  m.stock('recess',[[-292,-58,63,97],[-198,-126,114,142],[-23,-143,138,151],[123,-95,121,134],
    [length,-77,82,105]],.31)
  m.rod('steel',[0,0,-223],[0,0,223],104,104,far?8:24)
  m.stock('steel',[[-295,-82,32,111],[-195,-152,-49,144],[-97,-163,-103,142],[117,-124,-72,123],
    [length,-88,-26,92]],.24)
  for(const s of signs){
    const a=m.sides(s)
    a.stock('steel',[[-284,-61,49,39,104],[-191,-123,116,47,136],[-56,-103,152,51,148],
      [138,-91,135,43,142],[length,-82,106,33,110]],.24)
    a.stock('armor',[[-268,-19,87,17,133],[-172,-59,141,42,162],[-29,32,164,37,162],
      [131,-64,137,28,156],[length*.82,-51,111,25,125]],.25)
    if(far)continue
    a.rod('recess',[0,0,213],[0,0,231],85,84,24)
    a.rod('steel',[0,0,221],[0,0,242],76,69,20)
    a.rod('trim',[0,0,236],[0,0,244],44,41,20)
    a.rod('steel',[0,0,242],[0,0,247],33,29,10)
    a.panel('steel',178,17,[[-217,62],[-173,-38],[-89,-49],[-62,19],[-102,88],[-182,108]])
    for(const [x,y] of [[-181,64],[-145,-15],[-100,49]])a.rod('trim',[x,y,190],[x,y,199],8,7,6)
    a.rod('steel',[-279,-12,111],[-147,-98,166],21,19,14)
    a.rod('trim',[-153,-94,163],[-54,-118,147],9)
    a.rod('steel',[63,111,173],[length-21,113,123],17,15,14)
    a.rod('trim',[length-47,117,128],[length+23,93,119],9)
    if(s===side){
      a.stock('team',[[-228,35,107,39,157],[-176,33,128,48,162]],.18)
      m.conduit('rubber',9,[[-261,-7,s*132],[-205,-83,s*178],[-116,-125,s*164],
        [-5,-119,s*187],[129,-74,s*154]])
    }
  }
  m.seal()
}

// Short recoil airburst gun. Three machined baffles joined only by
// the crown and keel bridges. The two side vents are open to the bore.
export function concussion(far:boolean,side=1){
  const rig=projectorWorks(far),{gun,slide,terminal,section}=rig
  gun.name='concussion'
  gun.userData.boreDiameter=.156
  terminal(0,0)
  yoke(rig,side,297)
  const m=section(slide),n=far?22:39
  m.turn('steel',0,0,far?[[54,141],[391,136],[675,109],[728,117],[738,78]]:
    [[31,121],[109,157],[339,155],[415,136],[458,138],[494,124],[562,121],[618,111],
      [664,103],[706,111],[731,103],[738,78],[621,78]],n)
  m.turn('recess',0,0,[[743,78],[587,78],[587,0]],n)
  for(const x of [709,831,953]){
    m.turn('steel',0,0,far?[[x,78],[x,165],[x+47,154],[x+47,78],[x,78]]:
      [[x+4,78],[x,98],[x,148],[x+6,166],[x+14,171],[x+28,171],[x+41,159],
       [x+47,143],[x+47,84],[x+41,78],[x+4,78]],n)
    if(!far)m.band('trim',0,0,x+11,x+17,172,1,34)
  }
  for(const angle of [0,pi]){
    m.casing('steel',0,0,angle,1.61,[[722,104],[722,166],[983,166],[983,103]],0,16)
    if(!far)m.casing('armor',0,0,angle,.79,[[697,147],[723,173],[919,179],[969,168],[965,158],[724,155]],0,8)
  }
  const h=section(slide,[1,0,0,0])
  h.turn('recess',0,0,[[984,79],[993,78],[998,80],[1000,85],[1000,92],[995,92]],n)
  h.seal()
  for(const s of signs){
    const a=m.sides(s)
    m.casing('armor',0,0,s*pi*.5,2.81,[[311,142],[342,169],[415,166],[512,145],[571,123],[392,122]],s*37,18)
    a.rod('trim',[181,73,132],[459,73,132],22,23,far?6:15)
    a.stock('steel',[[407,29,128,41,128],[451,12,124,53,117],[504,-16,88,39,108]],.21)
    if(far)continue
    for(const x of [389,463,538]){
      const z=172-(x-389)*.24
      a.rod('steel',[x,14,z-11],[x,14,z+5],11,10,8)
    }
    m.conduit('trim',8,[[346,109,s*121],[417,111,s*121],[513,99,s*106],[602,76,s*86]])
  }
  if(!far){
    m.band('recess',0,0,596,626,119,2)
    m.band('trim',0,0,606,616,121,2)
    m.band('steel',0,0,669,708,126,4)
    m.band('team',0,0,563,588,127,2)
  }
  m.seal()
  // The lateral drum feeds the next round over the top of the breech.
  // Its chute and retaining shoes stay fixed as the rammer runs.
  const d=section(gun)
  d.stock('steel',[[-368,61,164,113],[-248,84,246,161],[26,109,204,162],[221,74,149,121]],.21)
  for(const s of signs){
    const a=d.sides(s)
    a.lathe('steel',76,139,[[67,44],[178,46],[289,43],[335,29]],far?7:20)
    if(!far){
      a.lathe('trim',76,139,[[283,45],[296,45],[304,40]],18)
      a.lathe('recess',76,139,[[308,35],[328,35]],18)
      a.rod('steel',[-249,226,111],[114,224,108],23,22)
    }
  }
  const az=side*109
  d.turn('steel',179,az,far?[[-345,120],[-298,139],[-63,139],[-33,108]]:
    [[-353,0],[-354,66],[-326,121],[-302,147],[-66,147],[-36,129],[-17,106],[-17,0]],30)
  d.casing('armor',179,az,side*.86,2.89,[[-321,131],[-285,161],[-90,161],[-37,127],[-71,131]],0,17)
  if(!far){
    const outer=d.sides(side)
    // Stepped inspection hatch on the drum's outer shoulder. Its two
    // tension straps retain the sleeve while the feed tray cycles.
    outer.stock('armor',[[-296,211,243,29,224],[-224,207,319,38,206],
      [-119,207,319,38,206],[-66,178,264,31,217]],.14)
    outer.stock('steel',[[-261,236,286,19,232],[-216,224,299,24,231],
      [-133,226,298,21,226],[-74,211,258,17,219]],.18)
    outer.rod('steel',[-284,314,169],[-96,324,159],15,14,14)
    outer.rod('trim',[-217,322,167],[-118,328,160],11,11,14)
    outer.rod('steel',[-243,344,72],[-128,344,72],12,11,14)
    for(const x of [-271,-102]){
      d.band('steel',179,az,x,x+22,169,3,28)
      d.band('trim',179,az,x+7,x+14,172,1,28)
      outer.stock('steel',[[x-6,294,341,43,84],[x+13,283,354,47,88],[x+27,283,346,43,86]],.17)
      outer.rod('trim',[x+9,263,228],[x+9,263,255],10,9,6)
    }
    outer.stock('team',[[-216,273,331,29,169],[-172,271,334,29,168]],.17)
    d.turn('recess',179,az,[[-21,103],[2,92],[2,71],[-12,65]],28)
    d.turn('trim',179,az,[[-13,52],[6,46],[7,36],[-8,33]],24)
    for(let i=0;i<8;i++){
      const a=i*pi/4
      d.rod('steel',[-22,179+Math.sin(a)*79,az+Math.cos(a)*79],
        [7,179+Math.sin(a)*79,az+Math.cos(a)*79],9,8,8)
    }
    d.conduit('steel',12,[[-257,291,side*28],[-231,271,-side*89],[-107,267,-side*113],[128,188,-side*93]])
  }
  d.seal()
  const tray=section(gun,[4,.144,0,0])
  tray.turn('brass',221,-side*62,[[-275,44],[-234,55],[-31,53],[7,45]],22)
  tray.turn('steel',221,-side*62,[[-76,54],[9,53],[46,47],[83,22],[88,0]],20)
  tray.stock('armor',[[-317,146,229,94,-side*62],[-249,147,278,79,-side*73],[-211,197,283,74,-side*72]],.12)
  tray.seal()
  return gun
}

// Six-bore chain drive. The clamps, opening hot liners and central
// shaft share a rotor. Only the bearing sleeve and belt tray stay still.
function rotary(far:boolean,side:number){
  const rig=projectorWorks(far),{gun,slide,section}=rig
  gun.name='minigun'
  gun.userData.boreDiameter=.035
  yoke(rig,side,235)
  const rotor=new Group()
  rotor.name='spin'
  slide.add(rotor)
  const barrel=section(rotor),liner=section(rotor,[1,0,0,0])
  barrel.turn('recess',0,0,[[151,45],[417,49],[893,29],[932,19],[932,0]],18)
  for(let i=0;i<6;i++){
    const a=i*pi/3,y=Math.sin(a)*84,z=Math.cos(a)*84
    outlet(rotor,y,z)
    barrel.turn('steel',y,z,far?[[191,32],[919,26],[984,36],[1000,32],[1000,17.5]]:
      [[167,31],[297,37],[321,31],[526,29],[589,27],[903,26],[931,29],[937,32],
       [969,32],[976,36],[995,36],[1000,32],[1000,23],[995,17.5]],18)
    liner.turn('recess',y,z,[[995,17.5],[909,17.5],[908,0]],18)
    if(far)continue
    for(const x of [408,761])barrel.band('steel',y,z,x,x+21,32,2,16)
    barrel.band('trim',y,z,917,926,30,2,16)
    liner.band('steel',y,z,947,965,33,2,16)
  }
  for(const x of [376,821]){
    // Outer clamps start beyond the tube radius, leaving every bore
    // open even when the muzzle markers rotate through the top sector.
    barrel.turn('steel',0,0,far?[[x,109],[x,127],[x+34,126],[x+34,107]]:
      [[x,105],[x,123],[x+6,133],[x+32,133],[x+39,124],[x+39,107],[x,105]],30)
    if(!far){
      barrel.band('trim',0,0,x+12,x+19,134,2,28)
      for(let i=0;i<6;i++){
        const c=Math.cos((i+.5)*pi/3),s=Math.sin((i+.5)*pi/3)
        barrel.rod('steel',[x+21,c*29,s*29],[x+21,c*129,s*129],18,23,10)
        barrel.rod('trim',[x+21,c*126,s*126],[x+21,c*136,s*136],11,10,8)
      }
    }
  }
  barrel.seal()
  liner.seal()
  const cradle=section(slide)
  cradle.turn('recess',0,0,[[51,137],[163,143],[237,129],[311,132],[311,107]],24)
  cradle.turn('steel',0,0,[[127,148],[137,165],[212,165],[239,148],[242,126]],28)
  if(!far){
    cradle.band('trim',0,0,251,261,137,2,27)
    cradle.band('recess',0,0,272,307,136,5,26)
    for(const s of signs)cradle.sides(s).rod('trim',[92,58,132],[226,46,133],15)
  }
  cradle.seal()
  // A replaceable drive motor sits on the outer cheek. Keep the upper
  // path open behind the nose guard so feed movement is visible above.
  const body=section(gun)
  body.stock('steel',[[-328,18,107,128],[-276,104,211,147],[111,84,197,143],[322,118,154,101]],.2)
  body.stock('armor',[[-333,29,117,131],[-302,110,192,162],[-238,136,233,141],[-173,146,219,136]],.18)
  body.stock('recess',[[-236,162,206,111],[-98,137,209,116],[113,144,181,117]],.11)
  body.stock('armor',[[78,154,211,131],[151,128,239,121],[317,111,178,74],[387,98,146,61]],.11)
  body.turn('steel',89,side*183,[[-195,66],[-112,83],[121,86],[182,46],[188,0]],20)
  body.turn('armor',89,side*183,[[-91,77],[-56,94],[33,94],[74,86]],21)
  for(const s of signs){
    const c=body.sides(s)
    c.stock('steel',[[-224,154,233,32,122],[-172,173,267,28,123],[72,152,235,31,116],[153,114,202,32,117]],.14)
    if(far)continue
    c.rod('trim',[-179,256,115],[124,214,106],8)
    c.rod('steel',[241,122,91],[372,126,44],13,11)
  }
  if(!far){
    body.stock('team',[[197,148,227,108],[241,138,211,96]])
    body.vent(-251,225,0,79,134)
    for(const x of [-136,81,104])body.band('steel',89,side*183,x,x+14,92,2,21)
    body.conduit('steel',12,[[-274,72,side*129],[-245,118,side*189],[-176,111,side*223],[-106,93,side*236]])
    body.conduit('rubber',10,[[146,80,side*221],[212,103,side*176],[219,148,side*114],[172,181,side*90]])
    const belt=section(gun,[4,.041,-.005,0])
    for(let i=0;i<7;i++){
      const x=-201+i*40,y=242-i*4
      belt.rod('steel',[x,y,-117],[x,y,106],17,17,10)
      belt.rod('brass',[x,y,36],[x,y,93],19,19,11)
      belt.rod('trim',[x,y,-42],[x,y,-66],18,18,10)
    }
    belt.seal()
  }
  body.seal()
  return gun
}

// Pulse transformer. The high-voltage bushings are sheltered inside
// braced cheeks. The two tungsten contacts stay exposed and both map
// to actual discharge points on the moving insulating bed.
function inductor(far:boolean,side:number){
  const rig=projectorWorks(far),{gun,slide,section,terminal}=rig
  gun.name='tesla'
  gun.userData.boreDiameter=.055
  gun.userData.electrodes=[[0,-.115],[0,.115]]
  terminal(0,0)
  yoke(rig,side,264)
  const power=section(gun),live=section(slide,[2,0,0,0]),fork=section(slide)
  power.stock('steel',[[-348,54,116,117],[-279,21,213,146],[-116,92,245,163],
    [35,78,226,151],[214,76,154,152]],.21)
  power.stock('recess',[[-272,166,218,129],[-181,169,271,147],[-46,172,248,139],[131,144,217,131]],.1)
  power.stock('armor',[[-338,91,158,118],[-261,147,278,153],[-193,158,296,141],[-164,171,232,129]],.14)
  fork.stock('recess',[[278,-36,84,166],[321,-75,95,193],[527,-81,92,179],[605,-59,77,118]],.17)
  fork.stock('armor',[[403,59,142,144],[484,34,165,142],[568,39,132,126],[648,43,89,103]],.16)
  for(const s of signs){
    const z=115*s,d=power.sides(s),t=fork.sides(s)
    // Alternating laminated steel and copper stacks stand clear of the
    // central pressure duct. The cap slides over the charging bus.
    d.lathe('steel',203,87,[[-226,72],[-186,99],[26,86],[97,58]],far?9:20)
    d.stock('armor',[[-297,151,207,43,129],[-242,126,262,47,155],[-86,94,256,47,174],
      [85,92,207,54,159],[211,88,159,41,137]],.21)
    d.stock('team',[[63,119,225,54,158],[103,111,205,56,156]],.13)
    fork.turn('steel',0,z,far?[[164,96],[372,94],[611,82],[793,49],[971,29]]:
      [[112,83],[236,92],[317,96],[431,92],[491,95],[612,83],[729,59],[767,58],[869,47],[972,34]],24)
    fork.turn('trim',0,z,[[704,58],[728,66],[784,61],[837,52],[857,37]],20)
    fork.turn('steel',0,z,[[829,47],[877,45],[896,39],[933,31],[946,35],[989,31],[1000,19],[1000,0]],26)
    live.turn('ion',0,z,[[966,36],[977,36],[980,31]],18)
    // The coil return follows a tapered cut in the outer rail. Stop it
    // behind the contact surface, clear of ionisation at full throw.
    t.stock('steel',[[132,-73,91,68,126],[238,-112,132,73,151],[536,-76,87,48,176],
      [726,-42,78,36,168],[836,-17,42,14,157]],.24)
    t.stock('armor',[[147,36,128,56,141],[276,42,166,61,166],[407,32,143,45,182],
      [657,-9,109,31,191],[776,-12,41,18,177]],.18)
    if(far)continue
    for(let i=0;i<5;i++){
      power.band('brass',203,s*87,-171+i*43,-147+i*43,99-i*2.5,2,17)
      const x=592+i*44
      fork.band(i===0?'brass':'steel',0,z,x,x+21,99-i*7,3,22)
      fork.band('trim',0,z,x+3,x+9,100-i*7,1,22)
    }
    const cover=section(gun,[3,-.185,.267,.53])
    const shutter=cover.sides(s)
    shutter.stock('steel',[[-235,263,298,18,68],[-181,279,319,26,86],[-64,281,313,22,84],[51,249,284,22,72]],.13)
    shutter.rod('trim',[-151,317,86],[-40,307,84],6)
    cover.seal()
    d.rod('steel',[-192,242,122],[-192,247,57],33,24,14)
    d.rod('steel',[-143,299,129],[57,259,124],13,12,12)
    d.rod('trim',[32,268,124],[164,181,126],8)
    t.rod('steel',[375,143,181],[698,104,186],12,11)
    t.rod('brass',[407,131,176],[681,92,165],8)
    t.rod('trim',[307,165,152],[546,132,161],9)
    fork.conduit('rubber',14,[[156,-83,s*89],[279,-118,s*145],[498,-86,s*167],[659,-44,s*181]])
    power.conduit('steel',11,[[-278,212,s*173],[-184,209,s*213],[16,217,s*191],[152,159,s*157]])
    for(const x of [354,439,524]){
      const y=86-(x-363)*.113
      t.rod('steel',[x,y,189],[x,y,222],18,17,12)
      t.rod('trim',[x,y,219],[x,y,226],8,7,6)
    }
    if(s===side)d.optic(163,174,126,37,'glass')
  }
  if(!far){
    const latch=section(slide,[5,.062,0,0])
    latch.stock('steel',[[241,84,127,51],[301,98,166,67],[407,104,174,49],[486,87,101,23]],.16)
    latch.stock('armor',[[292,109,169,45],[348,109,193,54],[398,139,178,49]],.17)
    latch.rod('light',[345,194,0],[384,182,0],8)
    latch.seal()
    fork.vent(492,161,0,98,134)
    fork.rod('steel',[851,17,-124],[837,12,-152],8)
    fork.rod('steel',[851,17,124],[837,12,152],8)
  }
  power.seal()
  live.seal()
  fork.seal()
  return gun
}
