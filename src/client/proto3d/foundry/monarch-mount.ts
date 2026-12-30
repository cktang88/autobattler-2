import {hinge, slide} from './actuator.ts'
import type {Group} from 'three'
import {forge} from './walkingPress.ts'

type Mill=ReturnType<typeof forge>

// The rear galleries are fixed to the slewing table. The short breech
// pitches between them and a sliding anvil takes the load into the race.
// Keep the barrel channel entirely open, fore and aft of the trunnion.
function flank(f:Mill,far:boolean){
  const {cast,turn,panel,sheet,bolt,pipe}=f
  cast('steel',[-1207,133,197,51,317],[-847,26,318,179,437],
    [-388,12,443,173,452],[-146,37,519,137,433],[51,74,563,137,415],
    [333,77,396,127,393],[631,159,323,79,381],[883,164,234,41,319])
  cast('recess',[-737,124,257,109,462],[-393,113,405,153,517],
    [-113,121,514,156,478],[121,143,458,149,469],[411,109,364,93,434])
  sheet('steel',66,[-762,282,527,374,312],[-471,283,679,486,313],
    [-121,281,681,561,411],[138,282,643,523,413],
    [442,297,576,391,286],[761,292,448,284,199])
  sheet('armor',54,[-623,293,557,421,338],[-331,311,651,525,421],
    [-121,315,627,568,484],[-71,312,621,573,462])
  sheet('armor',66,[-43,302,621,569,471],[114,287,637,556,446],
    [259,307,596,487,346],[437,291,541,371,271])
  sheet('armor',45,[453,286,534,369,284],[591,311,506,336,236],
    [799,276,396,291,193],[922,283,366,248,177])
  cast('steel',[119,123,283,82,547],[297,126,291,111,536],
    [518,147,266,61,494],[793,142,219,56,401],[919,181,217,31,343])
  cast('armor',[96,118,226,56,577],[245,97,229,77,604],
    [379,116,239,58,583],[631,145,199,33,512])
  panel('steel',611,48,[[-574,121],[-354,69],[-177,109],[-103,274],
    [-183,419],[-428,358],[-557,252]])
  panel('armor',649,39,[[-452,143],[-287,107],[-163,134],[-122,278],[-339,313],[-434,261]])
  panel('recess',684,9,[[-333,173],[-227,141],[-165,172],[-151,247],[-309,243]])
  // The tapered web under each cheek carries recoil straight into the
  // annulus. Between the two webs the rifle can depress over the seal.
  cast('steel',[-1037,81,119,26,318],[-733,27,143,104,423],
    [-317,-31,172,145,429],[29,-24,138,169,415],[315,9,142,125,373],[511,91,157,48,346])
  cast('steel',[-974,77,134,43,393],[-766,45,97,84,468],
    [-461,-7,91,71,483],[-176,-6,122,76,512],[103,18,133,57,537])
  if(!far){
    f.piston([-992,123,495],[-451,39,536],32)
    turn('steel',[-529,51,583],[-466,84,594],29,31,16)
    for(let j=0;j<8;j++){
      const a=(j+.6)*Math.PI/8,c=Math.cos(a),s=Math.sin(a)
      turn('steel',[482*c,-95,482*s],[510*c,14,510*s],36,27,12)
    }
  }
  // A full-depth trunnion, indexed reduction gear and pressure cap.
  turn('steel',[0,376,196],[0,376,471],121,158,28)
  turn('recess',[0,376,379],[0,376,646],189,176,31)
  if(!far)turn('armor',[0,376,523],[0,376,643],181,176,28)
  turn('steel',[0,376,612],[0,376,676],166,157,32)
  if(!far)turn('recess',[0,376,663],[0,376,684],131,125,26)
  turn('steel',[0,376,far?665:681],[0,376,703],76,69,24)
  if(far)return
  turn('recess',[0,376,698],[0,376,709],49,44,16)
  bolt(0,376,706,27,true)
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5
    bolt(145*Math.cos(a),376+145*Math.sin(a),674,8,true)
  }
  for(let i=0;i<5;i++)turn('steel',[-304+26*i,173,692],[-273+26*i,243,692],8,8,7)
  f.piston([215,216,607],[634,187,501],34)
  pipe(14,[99,462,574],[271,347,596],[468,286,527],[746,227,445])
  pipe(12,[-793,164,591],[-654,174,658],[-406,205,655],[-252,297,628],[-121,318,601])
  turn('steel',[231,207,572],[231,207,662],42,39,17)
  bolt(231,207,661,22,true)
  for(const x of [-379,-208])bolt(x,143,682,12,true)
}

function bustle(f:Mill,far:boolean,gun:string){
  const {cast,turn,sheet,panel,pipe,vent,bolt}=f
  cast('steel',[-1481,107,212,103,294],[-1337,41,308,139,377],
    [-969,52,384,191,487],[-701,61,343,173,493],[-407,122,296,67,462])
  cast('recess',[-1388,129,253,71,437],[-1267,91,306,153,467],
    [-927,116,354,154,528],[-512,155,285,103,487])
  sheet('steel',54,[-1433,153,453,244,186],[-1154,182,601,332,257],
    [-732,227,683,416,329],[-508,243,615,451,341])
  if(gun==='twin120'){
    // Two separate blow-off leaves over the ready rounds, with oblique
    // extraction rails either side of the loading throat.
    for(const x of [-1361,-1057]){
      sheet('armor',41,[x,233,472,313,265],[x+94,204,576,372,292],
        [x+271,231,631,418,319])
      turn('steel',[x,173,482],[x+203,194,601],81,73,23)
      if(!far) {
        turn('brass',[x-6,171,481],[x+36,176,503],77,77,18)
        turn('recess',[x-17,169,476],[x,173,482],57,58,18)
        pipe(11,[x+61,347,312],[x+63,371,289],[x+244,412,317],[x+243,399,367])
      }
    }
    cast('armor',[-1373,122,202,31,546],[-1254,93,203,59,609],
      [-927,112,244,53,667],[-637,184,274,19,642])
    return
  }
  const coil=gun==='arclance'
  // Swappable power cartridges are shielded from above but can be
  // drawn straight back, without lifting the whole turret off its seat.
  sheet('armor',64,[-1374,271,451,276,217],[-1236,222,538,347,287],
    [-892,274,588,434,362],[-587,292,553,471,383])
  cast('steel',[-1353,106,216,61,476],[-1078,74,224,118,578],
    [-729,116,283,122,602],[-512,148,261,72,574])
  if(coil){
    turn('steel',[-1236,269,484],[-596,343,571],114,83,22)
    for(let j=0;j<6;j++){
      const x=-1214+j*96,y=273+j*11,z=487+j*13
      if(!far)turn('recess',[x,y,z],[x+58,y+7,z+7],131-j*6,127-j*6,16)
      turn('brass',[x+18,y,z+3],[x+38,y+4,z+5],134-j*6,131-j*6,16)
    }
    cast('armor',[-1313,173,251,48,519],[-1052,113,216,31,671],
      [-791,153,252,33,702],[-553,189,345,21,652])
  }else{
    const n=far?3:gun==='railgun'?7:4
    const pitch=461/n
    for(let j=0;j<n;j++){
      const x=-1173+j*pitch,y=264+j*78/n,z=477+j*76/n
      turn('steel',[x,y,z],[x+7,y+101,z+62],pitch*.51,pitch*.48,14)
      if(!far)turn('trim',[x+5,y+83,z+51],[x+8,y+93,z+62],pitch*.52,pitch*.54,13)
    }
    sheet('armor',51,[-1267,496,599,284,214],[-999,582,716,332,268],
      [-735,618,736,361,329],[-563,556,659,368,314])
    panel('steel',654,45,[[-1097,122],[-966,101],[-637,152],[-673,302],[-904,292],[-1111,221]])
    panel('recess',696,26,[[-992,143],[-697,181],[-714,235],[-968,212]])
    if(!far) {
      for(let i=0;i<6;i++)turn('steel',[-984+43*i,161+i*4,722],[-961+43*i,211+i*4,722],12,11,7)
      for(const x of [-1024,-803])bolt(x,251,708,12,true)
    }
  }
  sheet('team',12,[-949,263,589,437,361],[-868,271,589,451,373])
  if(far)return
  f.piston([-1352,173,462],[-1086,212,603],31)
  pipe(14,[-1298,276,401],[-1173,349,372],[-832,423,426],[-642,421,432],[-523,371,483])
  turn('steel',[-1414,207,337],[-1390,211,411],34,28,15)
  vent(-1177,319,287,96,94)
}

// A panoramic sight occupies the port brow. The opposite crescent houses
// a lower ranging head. Neither enters the swept volume of the receiver.
function director(base:Mill,far:boolean,deck:Group){
  base.turn('steel',[-361,411,459],[-361,495,459],146,127,22)
  if(!far)base.turn('recess',[-361,482,459],[-361,533,459],121,117,24)
  const f=forge(far,-1)
  const {cast,turn}=f
  cast('steel',[-493,496,546,73,466],[-374,508,618,103,471],[-238,512,597,86,477])
  cast('recess',[-305,529,605,101,478],[-194,518,578,89,481])
  cast('armor',[-477,532,569,69,466],[-347,587,633,106,471],[-212,578,604,104,483],[-169,568,589,91,481])
  f.optic(-187,549,513,32)
  if(!far)f.optic(-187,549,447,19,'light')
  if(!far){
    f.pipe(9,[-456,521,482],[-427,545,564],[-361,549,579],[-308,551,562])
    turn('steel',[-478,527,415],[-439,554,397],19,17)
  }
  const head=f.finish()
  deck.add(far?head:hinge(head,'idle','xz',-.361,-.459,-.36))
}

// Twin-gun racks ram a pair of rounds down the central rails. An energy
// mount uses the same guides for the sliding contactor, with a separate
// set of shoes that clamps onto the charged bus before the shot.
function backplane(deck:Group,system:string){
  const twin=system==='twin120'
  const fixed=forge(false,1),shuttle=forge(false,1)
  fixed.cast('recess',[-1202,274,349,123],[-957,283,366,161],
    [-711,251,359,158],[-519,223,309,127])
  for(const s of [-1,1]){
    const rail=forge(false,s),shoe=forge(false,s),rod=forge(false,s)
    rail.turn('steel',[-1192,359,133],[-555,362,133],23,22,19)
    rail.turn('steel',[-1126,337,117],[-1118,396,129],39,31,20)
    rail.turn('steel',[-609,298,132],[-617,379,132],28,24,14)
    rail.turn('trim',[-1139,391,128],[-591,385,128],11,11,14)
    rail.pipe(10,[-1189,354,133],[-1215,358,184],[-1200,335,231],[-1132,332,296])
    rail.cast('steel',[-1173,316,362,33,169],[-1003,314,411,38,172],
      [-821,344,405,31,181],[-694,291,362,21,148])
    // The twin brake cylinders have their own short, rapid stroke.
    rail.turn('steel',[-1046,389,175],[-821,392,175],29,23,17)
    rail.turn('brass',[-854,392,175],[-826,392,175],25,27,18)
    rod.turn('trim',[-860,391,175],[-672,397,175],15,15,16)
    rod.cast('steel',[-704,353,414,22,174],[-673,345,427,34,169],[-644,351,401,26,171])
    rod.bolt(-674,417,170,13)
    deck.add(rail.finish(),slide(rod.finish(),'recoil',-.099,0,0))
    if(twin){
      shuttle.turn('steel',[-1062,393,s*53],[-823,393,s*53],31,31,17)
      shuttle.turn('brass',[-1046,393,s*53],[-1027,393,s*53],33,33,17)
      shuttle.turn('steel',[-824,393,s*53],[-764,393,s*53],31,9,17)
    }else{
      fixed.turn('brass',[-1123,369,s*67],[-634,369,s*67],19,18,15)
      shuttle.turn('steel',[-999,390,s*55],[-833,390,s*55],28,28,16)
      shuttle.turn('brass',[-875,390,s*55],[-844,390,s*55],31,32,17)
      shoe.cast('steel',[-795,384,402,24,105],[-762,372,444,38,98],[-673,381,426,27,104])
      shoe.turn('trim',[-739,424,70],[-739,424,118],15,16,14)
      shoe.bolt(-765,433,103,9)
      deck.add(hinge(shoe.finish(),'charge','xz',-.767,.131*s,-s*.45))
    }
  }
  shuttle.cast('steel',[-1091,359,419,85],[-1057,349,448,142],[-975,354,416,127])
  shuttle.cast('armor',[-1084,401,423,82],[-1045,412,459,117],[-958,397,428,83])
  shuttle.turn('steel',[-1042,452,-73],[-1042,452,73],15,15,14)
  deck.add(fixed.finish(),slide(shuttle.finish(),'feed',twin?.153:.096,0,0))
}

export function monarchMount(far:boolean,system:string){
  const root=forge(far,1),{turn,cast}=root
  // The lift spigot remains inside the stationary armored well at full
  // stroke. The rotating seal and carrier plate rise as one assembly.
  turn('steel',[0,-498,0],[0,8,0],424,439,38)
  if(!far)turn('recess',[0,-355,0],[0,-317,0],445,445,37)
  if(!far){
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,c=Math.cos(a),s=Math.sin(a)
      turn('steel',[421*c,-411,421*s],[444*c,-132,444*s],38,34,10)
      turn('recess',[431*c,-294,431*s],[433*c,-263,433*s],42,42,12)
    }
  }
  if(!far)turn('recess',[0,-201,0],[0,-166,0],439,441,36)
  turn('steel',[0,-163,0],[0,-117,0],463,481,41)
  turn('recess',[0,-102,0],[0,-11,0],526,537,41)
  turn('steel',[0,-41,0],[0,3,0],557,489,47)
  cast('steel',[-1462,81,157,159],[-1127,33,212,331],[-519,27,224,391],
    [-245,14,118,394],[116,-4,83,374],[312,-19,45,357],[457,-16,14,239])
  cast('recess',[-1347,121,241,138],[-1037,101,326,264],[-675,101,391,262],[-421,121,264,144])
  cast('armor',[-1277,138,254,156],[-1123,209,313,197],[-794,237,351,182],[-491,161,257,132])
  if(far||!system)root.vent(-894,348,0,234,264)
  const deck=root.finish()
  if(!far && system)backplane(deck,system)
  for(const s of [-1,1]){
    const f=forge(far,s)
    flank(f,far)
    bustle(f,far,system)
    if(s<0)director(f,far,deck)
    else {
      f.cast('steel',[271,217,325,66,479],[391,241,377,81,464],
        [516,206,309,73,451],[573,221,283,42,454])
      f.optic(561,266,477,39)
      if(!far)f.optic(565,249,414,19,'light')
    }
    deck.add(f.finish())
  }
  return deck
}
