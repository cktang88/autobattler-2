import type {Projector} from './projectorWorks.ts'
import {clamps,guides,iris,radial,tau} from './energyWorks.ts'

// A pair of vacuum interrupters feeds separated conducting horns. The
// rounded corona shields are bonded to the bus on three short outriggers.
// The metal behind them is deliberately darker than the polished tips.
export function arcHead(rig:Projector){
  const {far,section,gun,slide}=rig
  const m=section(slide)
  gun.userData.electrodes=[[0,-.102],[0,.102]]
  gun.userData.boreDiameter=.064
  m.turn('steel',0,0,[[153,132],[272,156],[361,142],[414,96],[434,0]],far?19:32)
  m.stock('steel',[[252,-97,101,106],[328,-101,119,148],[407,-85,91,164],[467,-52,64,137]],.31)
  m.stock('armor',[[214,62,107,53],[326,84,167,83],[394,69,156,74],[436,85,106,47]],.29)
  if(!far){
    m.band('steel',0,0,257,283,164,4,30)
    m.band('brass',0,0,284,299,156,3,29)
    m.stock('recess',[[326,142,167,46],[406,121,153,39]])
    for(let j=0;j<5;j++)m.rod('steel',[328+j*16,176-j*4,-38],[333+j*16,174-j*4,38],6,7,9)
  }
  for(const s of [-1,1]){
    const z=s*102,a=s*Math.PI/2
    const q=m.sides(s)
    m.turn('blued',0,z,[[318,65],[435,82],[509,61],[704,51],[760,41],
      [831,55],[889,44],[955,37],[973,25],[973,0]],far?20:27)
    m.turn('copper',0,z,[[671,34],[696,57],[719,57],[732,37]],far?15:24)
    m.turn('titanium',0,z,[[898,31],[912,47],[944,44],[964,35]],far?14:26)
    // The rounded metal contact protrudes through a split ceramic
    // socket. The shallow gap behind it lights as the supply comes up.
    m.turn('machined',0,z,[[971,9],[990,10],[995,13],[1000,9],[1000,0]],far?17:24)
    if(far)m.turn('copper',0,z,[[968,27],[986,20],[986,9]],17)
    q.stock('steel',[[266,-77,58,61,111],[387,-82,96,54,149],
      [548,-57,69,39,161],[681,-28,36,26,153],[819,-13,19,15,129]],.34)
    q.stock('armor',[[309,8,62,27,157],[372,-14,92,37,162],
      [498,-7,78,28,182],[604,11,41,19,175]],.29)
    if(!far){
      // Slotted outer grading shield. Its split halves sit on springs
      // and move away from the two horns on charge, exposing the bus.
      const shield=section(slide,[5,-.058,.012,.023*s])
      const b=shield.sides(s)
      b.stock('steel',[[483,-32,34,17,181],[588,-52,64,26,186],
        [723,-36,56,26,181],[828,-18,32,19,167],[888,-9,12,11,143]],.3)
      b.stock('armor',[[504,19,51,22,175],[586,29,84,29,177],
        [693,14,81,21,167],[817,12,44,16,156]],.28)
      b.panel('composite',194,13,[[533,-26],[634,-42],[767,-21],[697,36],[583,42]])
      b.panel('steel',206,8,[[541,9],[573,-15],[698,-11],[646,23],[557,36]])
      b.rod('trim',[518,45,198],[699,51,186],6,5,10)
      b.rod('steel',[649,41,187],[786,26,177],9,10,13)
      for(let j=0;j<5;j++){
        const x=564+j*22
        b.rod('steel',[x,-17,213],[x+19,23-j*3,213],5,5,9)
      }
      for(const x of [546,689]){
        const r=x===546?185:164
        q.rod('steel',[x,12,r-63],[x,12,r+6],20,20,14)
        q.rod('trim',[x-58,12,r+9],[x+16,12,r+8],9,9,13)
        b.rod('steel',[x,12,r+1],[x,12,r+29],16,15,15)
        b.rod('recess',[x,12,r+24],[x,12,r+34],11,11,14)
        b.rod('trim',[x,12,r+33],[x,12,r+39],7,6,7)
      }
      shield.seal()
      // Partially exposed contact shoe and grounding lead. The pressure
      // collar ends before the insulator stack so the skirts remain legible.
      for(const d of [-1,1]){
        m.conduit('trim',5,[[363,79*d,s*74],[438,78*d,s*116],[512,82*d,s*121],
          [652,72*d,s*119],[713,54*d,s*116],[718,34*d,s*103]])
        m.rod('steel',[547,53*d,104*s],[553,87*d,119*s],10,11,13)
        m.rod('steel',[662,40*d,125*s],[664,77*d,121*s],9,10,12)
        m.casing('steel',0,z,d>0?0:Math.PI,.74,[[413,56],[459,51],[507,68],
          [472,89],[421,89]],3,6)
      }
      m.band('steel',0,z,406,448,86,5,27)
      m.turn('copper',0,z,[[428,67],[444,75],[461,75],[483,54]],26)
      m.turn('ceramic',0,z,[[472,58],[497,64],[655,49],[699,43]],25)
      // Deep ceramic skirts keep a dark break between the light sleeve
      // and the front electrode. Each stack steps down toward the tip.
      for(let j=0;j<5;j++){
        const x=467+j*41,r=81-4*j
        m.turn('ceramic',0,z,[[x,r-18],[x+9,r],[x+19,r],[x+27,r-6],[x+31,r-19]],19)
      }
      m.turn('copper',0,z,[[738,38],[752,48],[841,47],[859,34]],25)
      m.turn('carbide',0,z,[[811,46],[819,58],[855,53],[862,44]],27)
      m.turn('blued',0,z,[[856,36],[863,52],[879,56],[894,54],[903,38]],27)
      m.turn('blued',0,z,[[939,27],[961,37],[973,32],[976,28],[976,9]],28)
      m.turn('carbide',0,z,[[974,26],[988,24],[991,21],[991,19],[980,18],[980,9]],24)
      m.turn('glass',0,z,[[980,19],[986,18],[986,14],[981,10]],24).userData.excited=0x5796ff
      for(let j=0;j<4;j++){
        const angle=a+(j+.5)*tau/4
        m.casing('copper',0,z,angle,1.25,[[968,31],[988,22],[990,23],
          [988,27],[978,34],[971,34]],0,6)
      }
      m.turn('glass',0,z,[[850,53],[852,55],[857,55],[859,52]],23).userData.excited=0x3e6cb1
      // Tubular ring, with open air between ring and porcelain.
      m.turn('titanium',0,z,[[761,65],[765,73],[771,75],[781,73],[786,66],
        [784,60],[779,57],[769,57],[763,59],[761,65]],27)
      for(let j=0;j<4;j++){
        const b=a+j*tau/4,c=Math.cos(b),d=Math.sin(b)
        m.rod('machined',[726,c*37,z+d*37],[774,c*66,z+d*66],7,8,10)
        m.casing('titanium',0,z,b,.86,[[890,42],[934,36],[953,39],[937,49],
          [908,49]],7*s,5)
        m.rod('steel',[924,c*46,z+d*46],[923,c*55,z+d*55],6,5,7)
      }
      q.panel('steel',189,13,[[352,-34],[411,-62],[503,-23],[561,28],[482,44],[369,51]])
      q.panel('recess',198,8,[[378,-23],[417,-36],[493,-9],[523,24],[396,29]])
      q.rod('brass',[419,0,205],[419,0,214],23,19,18)
      q.rod('steel',[419,0,211],[419,0,219],12,11,7)
      m.conduit('rubber',8,[[229,-49,s*144],[301,-93,s*151],[388,-71,s*181],
        [486,-46,s*183],[579,-41,s*175],[689,-22,s*123]])
      m.conduit('trim',5,[[318,-68,s*181],[411,-51,s*198],[473,-37,s*196],
        [638,-8,s*171],[714,14,s*148]])
      q.rod('steel',[554,-54,179],[577,-19,189],10,12,12)
    }
    // Upper and lower knife switches draw apart from the central
    // breaker. The slender forward contacts do not move with them.
    const f=radial(s===1?0:Math.PI)
    const shoe=far?m:section(slide,[5,-.036,.044*s,0])
    const b=s===1?0:Math.PI
    shoe.casing('steel',0,0,b,.83,[[334,102],[475,74],[774,35],[733,54],
      [563,98],[448,148],[368,146]],6,7)
    shoe.casing('armor',0,0,b,.63,[[357,129],[584,77],[636,76],
      [543,119],[428,165],[385,159]],16,7)
    if(far)continue
    shoe.casing('recess',0,0,b,.34,[[412,149],[529,111],[561,118],[445,161]],0,5)
    shoe.rod('trim',f(424,161),f(583,111),6,5,12)
    shoe.rod('copper',f(511,89),f(772,51),18,13,18)
    shoe.rod('steel',f(689,62),f(784,42),22,17,18)
    for(const d of [-1,1]){
      m.rod('steel',f(306,108,51*d),f(457,92,44*d),23,20,17)
      shoe.rod('steel',f(376,129,49*d),f(654,81,31*d),16,9,13)
      shoe.rod('trim',f(638,83,31*d),f(754,51,12*d),8,7,12)
    }
    guides(m,shoe,f,466,101,31,-39,48)
    clamps(shoe,f,414,154,21)
    shoe.seal()
  }
  m.seal()
}

// A Cassegrain-style optical bench. Four long links brace a small
// objective cell at their forward end. The deep gaps between them expose
// the inner tube, adjustable lens carriage and its folded light trap.
export function voidHead(rig:Projector){
  const {far,section,slide}=rig
  const m=section(slide)
  rig.gun.userData.boreDiameter=.116
  m.turn('steel',0,0,[[152,136],[276,155],[411,132],[471,96],[513,68],[869,54],[913,84]],far?21:34)
  m.turn('composite',0,0,[[398,112],[493,79],[755,61],[819,51]],far?17:26)
  m.turn('blued',0,0,[[755,62],[797,92],[861,98],[912,81],[941,83]],far?20:33)
  m.turn('copper',0,0,[[757,58],[796,98],[811,95],[823,88]],far?15:31)
  iris(m,58,far,'voidlance')
  if(!far){
    m.band('steel',0,0,268,295,163,4,33)
    m.band('brass',0,0,297,318,156,4,33)
    m.band('steel',0,0,382,418,149,5,34)
    m.band('trim',0,0,431,444,129,3,33)
    m.band('brass',0,0,484,513,98,3,26)
    m.band('trim',0,0,516,541,89,4,26)
    m.turn('glass',0,0,[[511,79],[602,77],[721,62],[765,59]],29)
    for(let k=0;k<5;k++){
      const x=559+k*39,r=82-k*4
      m.band('steel',0,0,x,x+12,r,2,22)
    }
    m.turn('glass',0,0,[[748,65],[750,68],[760,68],[762,65]],22).userData.excited=0x56159d
    m.band('steel',0,0,829,851,104,3,32)
    m.band('trim',0,0,873,887,99,3,32)
  }
  for(const s of [-1,1]){
    const a=m.sides(s)
    // Lateral steel box beam with a relatively shallow pitch. It turns
    // sharply inward at the nose to meet the two optical bearings.
    a.stock('steel',[[233,-51,66,29,125],[392,-87,84,42,161],
      [565,-47,52,36,166],[786,-42,33,24,137],[938,-23,21,18,74]],.33)
    a.stock('armor',[[286,18,69,28,154],[359,8,112,48,161],
      [487,1,94,39,182],[623,11,61,29,178],[788,19,41,17,129]],.29)
    a.stock('steel',[[469,-69,-23,19,181],[595,-55,-23,24,187],
      [838,-32,3,18,117],[962,-21,5,11,79]],.26)
    if(!far){
      a.panel('recess',190,19,[[315,7],[367,-47],[489,-43],[598,-29],
        [549,21],[432,48],[344,38]])
      a.panel('steel',204,10,[[325,12],[379,-37],[492,-31],[557,-22],
        [507,7],[399,31],[354,33]])
      for(let j=0;j<6;j++){
        const x=376+19*j
        a.rod('steel',[x,-28,215],[x+13,17-j*2,215],6,6,8)
      }
      m.conduit('trim',6,[[229,-69,s*127],[301,-89,s*151],[477,-51,s*193],
        [656,-48,s*165],[819,-23,s*123],[849,-34,s*72]])
      m.conduit('rubber',9,[[228,106,s*115],[333,103,s*134],[422,87,s*174],
        [586,48,s*195],[814,17,s*116]])
      a.rod('steel',[559,-58,179],[578,-29,202],13,14,12)
      a.rod('steel',[708,-59,128],[727,-26,148],11,13,12)
      a.rod('machined',[635,23,198],[841,13,124],12,9,13)
      a.rod('steel',[741,19,166],[846,13,122],14,14,15)
      a.rod('steel',[826,-19,122],[851,23,119],17,16,14)
      a.rod('steel',[839,8,115],[844,7,133],11,11,12)
    }
    // The mobile dorsal and ventral sunscreens slide back to uncover
    // an annular focusing stage. The stage itself travels forward.
    const b=s>0?0:Math.PI,f=radial(b)
    const hood=far?m:section(slide,[5,-.079,.024*s,0])
    hood.casing('steel',0,0,b,1.061,[[279,107],[553,88],[732,92],
      [679,114],[467,158],[331,176]],29*s,7)
    hood.casing('armor',0,0,b,.82,[[311,154],[531,126],[691,103],
      [593,137],[434,188],[337,181]],17,7)
    if(far)continue
    hood.casing('steel',0,0,b,.46,[[327,173],[507,146],[512,164],
      [423,197],[357,193]],12,5)
    hood.casing('recess',0,0,b,.26,[[355,185],[482,168],[456,190],[386,198]],9,5)
    hood.rod('trim',f(404,198),f(623,132),5,4,10)
    guides(m,hood,f,508,129,43,-78,26)
    clamps(hood,f,421,179,42)
    for(const d of [-1,1]){
      const u=d*57
      m.rod('steel',f(344,103,u),f(604,93,u),17,11,16)
      m.rod('trim',f(541,95,u),f(834,93,d*43),8,7,12)
      m.rod('steel',f(781,94,d*44),f(897,71,d*37),13,14,13)
      m.rod('steel',f(811,57,d*39),f(822,103,d*48),11,12,12)
    }
    hood.seal()
  }
  if(!far){
    const lens=section(slide,[5,.047,0,0])
    lens.turn('steel',0,0,[[583,72],[596,101],[636,103],[652,92],[658,72]],30)
    lens.band('brass',0,0,607,621,111,4,31)
    lens.band('trim',0,0,641,650,99,2,29)
    for(let j=0;j<4;j++) {
      const a=tau*(j+.5)/4
      lens.casing('steel',0,0,a,.61,[[561,81],[645,82],[658,102],
        [628,119],[587,116]],9,6)
      clamps(lens,radial(a),612,112,13)
    }
    // Three independent micrometers index the objective against the
    // optical axis. The ends are shrouded where the muzzle is hottest.
    for(let j=0;j<3;j++){
      const a=tau*j/3+Math.PI,f=radial(a)
      m.casing('steel',0,0,a,.93,[[772,83],[879,82],[957,68],[929,103],
        [857,129],[793,127]],17,8)
      m.casing('armor',0,0,a,.73,[[782,113],[867,99],[908,111],
        [841,137],[794,137]],-12,7)
      m.casing('recess',0,0,a,.391,[[793,122],[851,115],[878,127],[815,142]],-7,6)
      m.rod('trim',f(757,106),f(915,119),7,7,12)
      m.rod('steel',f(793,121),f(847,138),15,14,15)
      m.rod('steel',f(805,115),f(816,149),14,13,13)
      m.rod('recess',f(817,145),f(818,154),9,9,12)
      m.rod('trim',f(818,152),f(819,157),6,6,8)
      for(const d of [-1,1]){
        m.rod('steel',f(719,57,27*d),f(799,112,35*d),14,15,13)
        m.rod('brass',f(703,64,27*d),f(775,121,31*d),6,7,12)
        m.rod('steel',f(716,73,26*d),f(746,69,24*d),11,12,12)
      }
      // Long follower rods engage the travelling annular stop. The
      // bush stays on the ring while the rod telescopes into its end.
      m.rod('trim',f(603,102),f(796,95),8,8,12)
      lens.rod('steel',f(616,103),f(689,100),13,12,14)
      lens.rod('steel',f(654,99),f(656,119),14,11,12)
      lens.rod('recess',f(656,117),f(657,123),8,8,10)
      lens.rod('trim',f(656,123),f(657,127),5,4,6)
      clamps(m,f,857,121,32)
    }
    lens.seal()
  }
  m.seal()
}

// A tank bridge has room for walk-up access to the two interrupters.
// Keep these independently fused contactors on the stationary casing.
// The optical installation uses this space for a collimated sight and
// the high pressure bottles that purge the objective after a shot.
export function tankSwitchgear(rig:Projector,arc:boolean){
  const {gun,far,section}=rig
  const m=section(gun)
  if(arc){
    for(const s of [-1,1]){
      const a=m.sides(s)
      a.stock('steel',[[-18,133,167,42,96],[74,175,235,71,105],
        [179,137,219,63,105],[268,94,153,44,126]],.32)
      a.stock('armor',[[12,159,206,47,134],[76,164,251,59,134],
        [169,151,217,44,131],[236,128,172,22,141]],.27)
      a.stock('team',[[97,214,250,32,138],[123,196,237,43,137],[133,195,229,34,134]],.19)
      if(far)continue
      m.turn('recess',193,87*s,[[-38,34],[14,56],[171,51],[233,32]],23)
      m.turn('steel',193,87*s,[[-55,0],[-55,32],[-37,41],[-19,41],[9,53]],26)
      m.turn('trim',193,87*s,[[-58,14],[-56,30],[-48,32]],22)
      m.band('steel',193,87*s,54,89,57,3,23)
      m.band('brass',193,87*s,92,111,55,3,21)
      m.band('steel',193,87*s,115,149,54,3,23)
      a.panel('recess',174,13,[[45,166],[123,119],[191,119],[162,192],[83,226]])
      for(let j=0;j<5;j++){
        const x=82+17*j
        a.rod('steel',[x,166-j*8,187],[x+14,203-j*6,187],6,6,9)
      }
      m.conduit('rubber',10,[[38,147,111*s],[117,191,50*s],[165,228,52*s],
        [239,178,89*s],[287,113,146*s]])
      m.conduit('trim',6,[[34,141,181*s],[105,142,195*s],[187,122,178*s],
        [244,108,185*s],[278,61,181*s]])
      a.rod('steel',[199,116,144],[214,127,184],12,13,11)
    }
  }else{
    m.stock('steel',[[-34,154,199,76],[74,182,265,98],[168,151,241,76],[285,112,171,37]],.26)
    m.stock('armor',[[-16,188,233,42],[62,213,281,69],[125,214,271,68],[159,194,254,59]],.27)
    m.turn('steel',222,0,[[107,49],[162,51],[204,41],[222,29]],far?18:28)
    m.turn('glass',222,0,[[199,34],[222,27],[224,0]],far?16:23)
    if(!far){
      m.band('steel',222,0,188,209,45,3,25)
      m.band('trim',222,0,213,220,36,2,22)
      m.turn('glass',223,0,[[222,12],[225,8],[225,0]],12).userData.aperture=.012
    }
    for(const s of [-1,1]){
      const a=m.sides(s)
      m.turn('steel',133,s*146,[[53,41],[127,57],[184,48],[259,34]],far?15:24)
      if(far)continue
      m.band('trim',133,s*146,114,131,59,4,21)
      m.band('steel',133,s*146,188,203,51,2,25)
      a.stock('steel',[[4,164,211,16,86],[52,187,258,27,84],[154,176,225,16,83]],.26)
      a.rod('steel',[76,226,82],[77,226,122],31,30,16)
      a.rod('recess',[76,226,117],[77,226,131],23,21,15)
      a.rod('trim',[76,226,128],[76,226,137],11,10,7)
      m.conduit('rubber',9,[[107,155,s*136],[168,183,s*113],[213,156,s*113],
        [276,96,s*157],[271,66,s*123]])
    }
  }
  m.seal()
}
