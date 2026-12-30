import { projectorWorks, type Projector } from './projectorWorks.ts'

const signs=[-1,1]

// The final annulus is common to each of these centreline bores. End the
// liner exactly on the recoil marker, including the low-detail meshes.
// No disc across the face: the recess terminates inside the tube.
function crown(rig:Projector,r:number,outer:number,throat:number,open=false){
  const {far,section,slide}=rig,h=section(slide,[1,0,0,0])
  h.turn('recess',0,0,open?[[1000,r],[throat,r]]:[[1000,r],[throat,r],[throat,0]],36)
  h.turn('steel',0,0,far?[[948,outer],[1000,outer],[1000,r]]:
    [[942,outer-8],[945,outer-2],[967,outer],[987,outer],[996,outer-6],
      [1000,outer-10],[1000,r],[993,r]],36)
  if(!far)h.band('trim',0,0,967,973,outer+1,1,32)
  h.seal()
}

// Quake. Two recessed blowdown slots open through the liner under the
// flared crown and keel. Side guides extend forward of each port so that
// the passage stays clear, including the low detail brake.
export function pressureBrake(rig:Projector,side:number){
  const {far,section,slide}=rig,m=section(slide)
  if(far){
    // The two windows remain real holes in the tactical mesh. Replace
    // the six overlapping castings with a single wall on each side.
    m.turn('steel',0,0,[[672,111],[712,171],[745,163],[745,78],[696,78]],26)
    m.turn('recess',0,0,[[789,78],[789,148],[861,153],[861,78],[789,78]],26)
    m.turn('steel',0,0,[[913,78],[913,161],[963,139],[963,78]],26)
    for(const s of signs)m.casing('armor',0,0,s>0?0:Math.PI,2.53,
      [[665,111],[719,187],[816,206],[926,182],[968,146],[938,78],[698,78]],s*14,14)
    m.seal()
    crown(rig,78,149,913,true)
    return
  }
  m.turn('steel',0,0,[[672,111],[704,124],[741,131],[745,119],[745,78],[696,78]],30)
  m.turn('recess',0,0,[[789,78],[789,123],[799,137],[847,137],[861,124],[861,78],[789,78]],30)
  m.turn('steel',0,0,[[913,78],[913,121],[927,138],[960,142],[960,78]],30)
  for(const s of signs){
    const cheek=m.sides(s),edge=s===side
    // Set the thick crown and keel back from the hot lip. The upper
    // deflector has a longer rake, easy to distinguish in plan view.
    m.casing('recess',0,0,s>0?0:Math.PI,2.53,[[727,78],[727,115],[932,118],[932,78]],0,18)
    m.casing('steel',0,0,s>0?0:Math.PI,2.39,[[653,104],[686,151],
      [772,197],[917,186],[977,146],[974,127],[915,115],[731,114]],s*18,18)
    m.casing('armor',0,0,s>0?0:Math.PI,1.535,[[647,124],[721,194],
      [816,206],[906,192],[964,157],[918,163],[736,161]],-s*42,14)
    cheek.stock('steel',[[697,-95,106,49,124],[722,-87,121,62,143],
      [737,-64,104,49,161],[745,51,88,33,176]],.26)
    cheek.stock('steel',[[910,-103,-41,35,158],[922,-81,50,61,143],
      [959,-44,74,48,129],[978,-32,38,27,119]],.22)
    for(const y of [-61,59]){
      cheek.stock('steel',[[718,y-21,y+21,29,148],[804,y-19,y+18,31,151],
        [913,y-15,y+13,23,153],[946,y-9,y+10,19,143]],.18)
    }
    cheek.panel('steel',131,44,[[791,-41],[812,-68],[854,-49],[859,24],[845,55],[819,68],[792,21]])
    for(const h of [-59,56])cheek.rod('steel',[778,h,183],[899,h,177],8,7,10)
    cheek.panel('armor',174,34,[[691,42],[707,-72],[739,-53],[753,44],
      [775,105],[739,112]])
    for(const [x,y] of [[741,-30],[761,66]]){
      cheek.rod('steel',[x,y,194],[x,y,218],17,16,13)
      cheek.rod('recess',[x,y,216],[x,y,221],9,8,7)
    }
    if(edge){
      cheek.rod('steel',[752,78,198],[846,83,191],14,12,13)
      cheek.rod('trim',[833,83,191],[914,60,175],8,8,12)
    }
  }
  m.stock('steel',[[659,128,156,52],[747,179,212,76],[867,174,207,67],[922,137,185,48]],.19)
  m.stock('recess',[[742,205,213,41],[818,192,216,46],[867,189,209,29]])
  m.rod('steel',[763,212,0],[851,209,0],12,11,10)
  m.seal()
  crown(rig,78,149,913,true)
}

// The Guard's short choke and recoil sleeve occupy nearly half its
// visible length. Parallel tie rods run back under the moving pump.
function scatter(rig:Projector){
  const {far,section,slide}=rig,m=section(slide)
  if(far){
    m.turn('steel',0,0,[[131,113],[539,99],[619,154],[893,155],[959,124],[966,63]],32)
    for(const s of signs)m.casing('armor',0,0,s*Math.PI/2,1.61,
      [[568,96],[646,157],[792,167],[856,148],[641,134]],-33*s,10)
    m.seal()
    crown(rig,63,129,733)
    return
  }
  m.turn('steel',0,0,
    [[79,118],[183,129],[272,123],[346,102],[619,99],[675,114],[693,108],
      [789,108],[813,129],[862,133],[908,121],[966,118],[970,63]],36)
  m.band('recess',0,0,704,819,121,4,28)
  for(const s of signs){
    const a=m.sides(s)
    m.casing('steel',0,0,s*Math.PI/2,2.477,[[541,96],[568,139],
      [731,151],[828,157],[894,133],[895,99]],19*s,16)
    m.casing('armor',0,0,s*Math.PI/2,1.473,[[603,112],[638,154],
      [786,164],[867,148],[853,121],[655,132]],-33*s,12)
    a.rod('steel',[234,-15,137],[607,-15,137],29,25,15)
    a.rod('trim',[579,-15,137],[693,-15,137],16,16,14)
    a.panel('recess',153,16,[[651,-43],[759,-57],[819,-11],[812,38],
      [704,63],[648,27]])
    for(let i=0;i<4;i++){
      const x=659+34*i
      a.panel('steel',166,14,[[x,-27],[x+14,-34],[x+33,27],[x+22,34]])
    }
    a.rod('steel',[587,38,125],[591,63,157],22,18,12)
    a.rod('trim',[591,56,151],[592,69,166],10,9,7)
  }
  // Three part bayonet around the crown with an open sight groove.
  for(let i=0;i<3;i++){
    const a=(i+.5)*Math.PI*2/3
    m.casing('steel',0,0,a,1.926,[[819,133],[864,155],[906,154],[958,129],[958,116],[851,119]],0,12)
    m.casing('recess',0,0,a,1.618,[[865,153],[867,158],[911,157],[915,151]],0,12)
    for(const shift of [-.47,0,.47])
      m.casing('steel',0,0,a+shift,.179,[[867,155],[872,161],[904,160],[911,155]],0,3)
  }
  m.band('steel',0,0,596,632,159,3,28)
  m.seal()
  crown(rig,63,129,733)
}

// Darts. The carbon liner runs inside an open, tapered bridge. Both
// triangulated webs bear on the rear crosshead and the front bearing.
// Leave light through the webs at the tactical level of detail too.
function accelerator(rig:Projector,side:number){
  const {far,section,slide}=rig,m=section(slide),n=far?10:26
  m.turn('recess',0,0,[[167,65],[369,62],[418,46],[725,41],[786,39],[941,37],[945,28]],n)
  m.turn('steel',0,0,[[304,65],[351,86],[375,84],[401,62],[419,50]],n)
  m.turn('steel',0,0,[[685,44],[708,62],[729,63],[756,49],[772,39]],n)
  m.turn('trim',0,0,[[834,39],[856,48],[874,48],[892,42],[947,41],[969,37]],n)
  for(const s of signs){
    const a=m.sides(s)
    // The inner cheek is cut back for access to the bore guide.
    a.stock('steel',[[181,-75,86,47,96],[321,-87,107,49,95],[377,-78,74,46,87],
      [413,-64,32,29,98],[434,-55,-16,17,98]],.22)
    const z=side===s?109:96
    a.stock('armor',[[334,82,114,24,z],[383,92,145,34,z],[416,97,148,31,z],
      [505,83,107,17,z],[657,55,79,13,88],[703,78,102,19,69],[732,83,117,27,63],
      [756,75,105,23,67],[789,45,68,15,73],[863,29,48,11,63],[896,18,37,10,49]],.18)
    a.stock('steel',[[307,-84,-43,31,z],[427,-74,-43,25,z],[602,-63,-38,17,100],
      [688,-51,-25,14,85],[728,-56,-23,19,78],[782,-52,-31,14,76],[891,-33,-15,11,49]],.17)
    // Cross-braces share a machined pin over the bore. The triangle
    // stays hollow, including the smaller return at the nose.
    a.stock('armor',[[365,61,98,22,z],[393,65,135,28,z],[411,34,133,25,z],
      [452,-56,9,21,z],[475,-63,-36,17,z]],.19)
    a.stock('steel',[[642,-47,-34,15,91],[676,-45,12,15,90],[731,76,105,24,71],[747,89,102,19,64]],.15)
    a.stock('armor',[[725,81,107,21,68],[743,48,99,23,68],[793,-42,4,15,74],[803,-46,-28,14,73]],.2)
    a.rod('steel',[733,44,32],[733,44,99],38,34,far?8:20)
    if(far)continue
    a.rod('trim',[733,44,99],[733,44,106],24,23,16)
    a.rod('recess',[733,44,106],[733,44,109],13,13,8)
    a.rod('steel',[391,92,72],[391,92,z+37],44,41,18)
    a.rod('recess',[391,92,z+37],[391,92,z+43],31,29,14)
    a.rod('trim',[391,92,z+43],[391,92,z+48],18,16,7)
    a.rod('trim',[495,92,z+15],[644,66,102],7,6,9)
    a.rod('steel',[866,2,45],[866,2,85],32,27,14)
    a.rod('trim',[866,2,83],[866,2,91],16,13,8)
    m.conduit('steel',9,[[199,86,s*131],[286,117,s*137],[326,110,s*119],[368,93,s*z]])
  }
  // Each pin seats in a through-bridge. The front pin is above the
  // liner, with a semicircular shoe supporting the sleeve on each side.
  m.stock('armor',[[692,84,93,14],[714,69,116,49],[730,64,123,69],
    [746,62,117,68],[758,68,104,47],[770,76,88,19]],.23)
  m.stock('steel',[[365,95,108,28],[385,94,144,86],[401,103,153,107],
    [414,98,147,103],[439,105,126,60],[452,106,114,29]],.21)
  if(!far){
    m.stock('trim',[[715,107,115,28],[728,120,128,41],[742,116,124,38],[752,105,112,21]],.16)
    m.stock('recess',[[386,132,144,17],[401,150,155,22],[414,143,150,19],[426,136,140,14]],.1)
    m.rod('trim',[401,149,0],[401,158,0],13,11,9)
  }
  // Slotted heat sleeve. The openings expose the liner rather than
  // drawing stripes over a solid casing.
  if(far)m.band('steel',0,0,494,601,58,2,10)
  else{
    for(const [x,b] of [[493,518],[579,605]])
      m.band('steel',0,0,x,b,59,3,25)
    for(const a of [0,Math.PI])
      m.casing('steel',0,0,a,1.51,[[517,46],[517,59],[580,59],[580,45]],0,9)
    for(let j=0;j<3;j++)
      m.band('steel',0,0,528+j*18,537+j*18,59,2,22)
    m.band('trim',0,0,412,424,54,2,22)
    m.band('brass',0,0,693,704,56,2,22)
    m.band('steel',0,0,848,881,62,3,24)
    m.band('brass',0,0,881,895,52,2,24)
    m.band('recess',0,0,915,924,44,2,22)
  }
  m.seal()
  crown(rig,28,50,824)
}

// Barrage. The fixed feed throat ends before the first expansion
// chamber. An exposed recoil tube returns between the two cast runners.
function launcher(rig:Projector){
  const {far,section,slide}=rig,m=section(slide)
  // A low-pressure grenade has little propellant for this much steel.
  // Retain a warm inner liner while the outer sleeve stays gunmetal.
  slide.userData.crownResponse=.105
  m.turn('steel',0,0,far?[[146,144],[506,137],[734,97],[966,103],[966,63]]:
    [[83,113],[164,131],[296,134],[454,157],[497,152],[586,117],[622,128],
      [661,123],[727,97],[809,96],[835,113],[933,109],[969,96],[968,63]],34)
  m.casing('armor',0,0,0,3.71,[[354,113],[417,182],[511,178],[586,127],[552,113]],23,22)
  m.casing('recess',0,0,Math.PI,2.45,[[527,107],[566,154],[752,138],[814,89],[691,78]],0,15)
  for(const s of signs){
    const a=m.sides(s)
    a.stock('steel',[[289,-109,49,38,118],[402,-121,76,49,136],[624,-111,52,36,127],
      [706,-78,22,32,104]],.24)
    a.rod('steel',[391,58,131],[613,58,131],28,23,far?6:15)
    a.rod('trim',[591,58,131],[765,25,111],14,13,far?6:13)
    if(far)continue
    a.rod('steel',[581,-67,133],[607,-54,172],29,25,13)
    a.rod('trim',[607,-54,171],[609,-53,179],13,11,10)
    a.panel('armor',149,31,[[325,27],[357,-47],[477,-84],[541,-46],[493,31]])
    a.panel('steel',177,9,[[372,-15],[432,-49],[501,-38],[462,7]])
  }
  // A split protector bridges the liner and its front reinforcing
  // ring. Leave the upper slot clear so the inner sleeve remains visible.
  for(const s of signs){
    m.casing('armor',0,0,s*1.43,2.07,[[577,128],[635,155],[719,154],[839,122],
      [884,113],[871,104],[738,103],[627,122]],s*43,15)
    if(far)continue
    const a=m.sides(s)
    a.panel('steel',147,9,[[629,11],[657,-26],[738,-21],[696,18],[643,24]])
    a.rod('recess',[653,3,152],[653,3,159],11,11,10)
    a.rod('trim',[653,3,158],[653,3,162],6,5,6)
    m.casing('steel',0,0,s*2.05,.45,[[752,105],[771,138],[819,131],
      [858,115],[857,109],[798,104]],s*12,6)
  }
  if(!far){
    m.band('steel',0,0,667,706,132,4,28)
    m.band('trim',0,0,702,709,129,2,26)
    m.band('steel',0,0,821,856,121,4,36)
    m.band('trim',0,0,874,901,114,3,36)
    for(let i=0;i<4;i++)m.casing('steel',0,0,(i+.5)*Math.PI/2,1.17,
      [[842,105],[861,126],[885,128],[932,127],[951,111],[946,104]],9,10)
    m.band('trim',0,0,934,945,118,3,34)
    m.turn('steel',0,0,[[731,94],[777,99],[822,100],[825,96]],36)
  }
  m.seal()
  crown(rig,63,111,816)
}

export function riotTube(kind:string,far:boolean,side:number){
  if(kind!=='shotgun'&&kind!=='flechette'&&kind!=='grenade')return
  const rig=projectorWorks(far),{gun,terminal,section}=rig
  gun.name=kind
  if(!far && kind==='grenade')gun.userData.countedFeed=true
  gun.userData.boreDiameter=kind==='flechette'?.056:.126
  terminal(0,0)
  const bearing=section(gun)
  bearing.turn('steel',0,0,[[-243,63],[-222,124],[218,144],[313,134],[318,107],[202,107]],28)
  bearing.rod('steel',[0,0,-215],[0,0,215],113,116,far?8:22)
  for(const s of signs){
    const a=bearing.sides(s)
    a.stock('steel',[[-283,-96,24,27,109],[-123,-134,58,58,124],[136,-137,84,42,138],
      [347,-86,45,30,111]],.22)
    if(far)continue
    a.rod('steel',[0,0,171],[0,0,232],88,82,17)
    a.rod('trim',[0,0,231],[0,0,244],58,52,16)
    a.rod('recess',[0,0,243],[0,0,251],32,31,8)
    a.lathe('steel',-99,112,[[-193,34],[-142,41],[133,39],[271,25]],14)
    a.lathe('trim',-99,112,[[197,31],[256,29],[396,22]],13)
  }
  bearing.seal()
  if(kind==='shotgun')scatter(rig)
  else if(kind==='flechette')accelerator(rig,side)
  else launcher(rig)
  return gun
}
