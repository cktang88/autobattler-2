import type {Tooling} from './platforms.ts'
import type {Frame} from './hulls.ts'
import {rotaryTools} from './rotaryTools.ts'
import {shipTools} from './liftShips.ts'
import {crawler} from './crawlers.ts'
import {flightHinge} from './aircraftSkin.ts'
import {thrustRing} from './dreadVanes.ts'

// Marine sections in thousandths of the flight envelope. Along X the
// forward keel ends behind the gun so its ventral breech can turn in
// the channel between both stems. The service decks join amidships.
function shipyard(t:Tooling,far:boolean,side:number){
  return crawler(t,far,side,8/(4.8*.82),1/.82)
}

function deck(t:Tooling,far:boolean){
  const {cast,turn}=shipyard(t,far,1)
  cast('steel',[-449,46,117,53],[-358,-7,159,94],[-276,-19,176,174],
    [-95,-52,161,243],[62,-66,175,263],[218,-77,152,174],[311,-32,111,81])
  cast('recess',[-398,24,66,63],[-288,-21,55,117],
    [-177,-34,41,169],[15,-78,21,176],[178,-98,42,136],[298,-88,25,62])
  cast('armor',[-234,-28,83,81],[-88,-59,84,119],[144,-99,12,97],[268,-116,8,56])
  cast('steel',[-266,112,164,133],[-139,123,228,172],
    [69,115,227,139],[158,86,195,97],[257,86,148,62])
  cast('armor',[-114,154,214,76],[-4,195,253,103],
    [136,143,214,78],[192,89,174,66],[248,79,141,29])
  cast('steel',[171,51,129,91],[223,35,186,109],
    [296,14,193,106],[331,23,151,76],[358,68,109,37])
  // Flush firing director. The horizontal glass is set well back
  // from the peak of the protective brow, out of the spray.
  cast('recess',[272,79,171,103],[332,65,148,69],[362,71,106,42])
  cast('armor',[255,143,182,102],[313,138,197,93],[362,103,149,51],[381,98,112,31])
  turn('steel',[346,88,0],[368,91,0],26,21,18)
  turn('glass',[365,91,0],[372,92,0],18,16,21)
  turn('light',[372,92,0],[374,92,0],8,7,15)
  if(!far){
    t.grille(-.055,.248,0,.071,.113,1)
    for(let j=0;j<8;j++){
      const x=34+j*13,y=247-4*j
      turn('steel',[x,y,-51],[x+2,y,51],6,7,9)
    }
  }
}

// The island rises out of the after deck, offset to port. From above
// the two armoured wings protect an elevated command gallery. The
// narrower director above it can see both bow and stern approaches.
function island(t:Tooling,far:boolean){
  const {cast,sheet,turn,bolt}=shipyard(t,far,1)
  cast('steel',[-393,78,153,43,-51],[-314,75,184,77,-41],
    [-247,75,222,139,-31],[-132,104,235,151,-16],[-57,135,188,91,1])
  cast('armor',[-357,116,174,68,-57],[-239,170,226,134,-57],
    [-141,188,263,152,-37],[-68,159,230,81,-21])
  cast('recess',[-308,146,221,63,-53],[-219,202,255,131,-56],
    [-136,213,268,143,-43],[-82,202,254,114,-25])
  cast('steel',[-303,198,247,60,-72],[-221,216,253,79,-67],
    [-163,240,265,101,-58],[-109,216,267,71,-43])
  cast('armor',[-277,236,258,66,-62],[-209,249,265,76,-65],[-143,253,271,57,-52])
  // Radar is behind the swept volume of the short flak guns.
  cast('steel',[-395,114,212,43,87],[-362,142,213,44,99],
    [-300,162,213,48,83],[-251,177,224,49,24])
  cast('armor',[-401,181,209,39,117],[-369,201,218,30,115],
    [-326,202,221,26,104])
  turn('steel',[-371,204,124],[-389,466,121],18,12,18)
  function sweep(p:Tooling){
    const {cast}=shipyard(p,far,1)
    cast('steel',[-404,434,464,33,121],[-388,434,479,55,121],[-371,438,471,51,121])
    cast('glass',[-373,444,470,43,121],[-367,447,464,49,121])
    if(far)return
    cast('armor',[-398,454,473,49,121],[-388,462,484,57,121],[-366,464,474,51,121])
    cast('recess',[-404,447,466,17,121],[-397,441,469,25,121])
    for(const d of [-1,1])p.block('trim',-.367,.442,.121+d*.048,.004,.023,.004)
  }
  if(far)sweep(t)
  else flightHinge(t,'spin','xz',-.389,.121,2*Math.PI,sweep)
  turn('steel',[-354,213,106],[-355,382,112],9,5,13)
  for(const s of [-1,1]){
    const {cast,turn,pipe}=shipyard(t,far,s)
    const o=-43*s
    cast('glass',[-257,217,256,23,93+o],[-207,235,281,29,126+o],
      [-134,240,279,33,133+o],[-85,224,253,34,103+o])
    cast('armor',[-264,238,272,27,84+o],[-207,274,298,41,119+o],
      [-134,273,295,48,127+o],[-88,249,274,44,97+o])
    cast('armor',[-253,195,221,28,112+o],[-206,209,241,37,124+o],
      [-133,212,245,51,122+o],[-69,185,215,39,103+o])
    cast('steel',[-359,142,191,32,111+o],[-286,100,186,38,139+o],
      [-213,129,204,47,143+o],[-126,128,202,29,154+o])
    if(!far){
      for(let i=0;i<7;i++){
        const x=-215+14*i,z=154+o-Math.max(0,i-5)*3
        turn('steel',[x,233,z],[x+8,282,z+6],5,5,8)
      }
      pipe(5,[-335,180,149+o],[-275,198,174+o],[-215,217,191+o],
        [-153,220,181+o],[-111,211,162+o])
    }
  }
  sheet('armor',19,[-304,8,99,216,157],[-227,78,165,237,201],
    [-151,98,187,221,205],[-77,101,148,191,168])
  if(!far){
    t.grille(-.197,.266,-.056,.043,.077,1)
    t.grille(-.158,.221,.127,.068,.061,1)
    bolt(-244,262,-94)
    bolt(-176,267,-89)
    turn('steel',[-371,198,104],[-384,515,107],5,3,8)
    turn('light',[-384,512,107],[-384,519,107],5,4,8)
    turn('steel',[-218,241,-79],[-227,281,-81],9,6,11)
  }
}

function bow(t:Tooling,far:boolean,s:number){
  const {cast,sheet,turn,bolt,pipe}=shipyard(t,far,s)
  const {pod,jacket,lens}=rotaryTools(t,far)
  const {array,drum}=shipTools(t,far,.6)
  // Two deep ocean-going hulls. The top and bottom belts turn in at
  // different stations. The cutwater remains blunt and near vertical.
  const hull:Frame[]=[[-.414,.013,.143,.049,.203],[-.276,-.017,.179,.096,.231],
    [-.148,-.076,.211,.124,.244],[.004,-.097,.204,.146,.248],
    [.191,-.087,.198,.15,.248],[.329,-.071,.211,.136,.224],
    [.458,-.057,.179,.095,.197],[.504,-.014,.128,.052,.171],
    [.519,.034,.088,.031,.166]]
  pod('steel',hull,s,.574,far?8:20)
  jacket('armor',hull.slice(2,6),2.047,3.514,s,.006,.574)
  jacket('armor',hull.slice(5),1.581,3.733,s,.006,.574)
  jacket('recess',hull.slice(3),.784,1.897,s,.008,.574)
  cast('steel',[-167,21,154,39,312],[-72,8,189,66,335],
    [61,-4,177,67,357],[174,11,159,46,364],[301,31,143,31,332])
  cast('armor',[-145,79,116,41,326],[-31,85,174,72,342],
    [87,74,166,61,369],[156,47,128,29,373])
  cast('armor',[136,54,151,27,369],[239,17,146,45,355],
    [321,18,101,41,333],[463,-14,87,29,254],[507,37,71,16,199])
  // A dark, continuous recess behind the forward sensor belt and
  // shielded cutters above the split throat.
  const narrow:Frame[]=[[.157,.047,.121,.016,.389],[.224,.028,.11,.025,.385],
    [.318,.029,.086,.021,.361],[.433,.019,.099,.022,.289],
    [.489,.038,.111,.017,.244],[.519,.051,.091,.009,.189]]
  array(narrow,s)
  cast('steel',[177,123,214,66,229],[305,86,226,103,225],
    [431,21,149,88,199],[505,14,137,37,176])
  sheet('steel',34,[183,138,388,214,125],[267,118,373,243,154],
    [359,127,342,222,151],[451,108,296,132,98],[509,139,238,127,91])
  sheet('armor',36,[193,138,355,234,172],[276,109,348,267,181],
    [345,113,339,256,181],[389,102,312,225,169])
  sheet('armor',31,[394,109,307,198,168],[451,91,298,141,125],
    [497,117,249,122,105],[532,142,187,112,106])
  sheet('team',18,[399,121,305,203,171],[441,104,290,174,142])
  cast('armor',[284,3,167,26,111],[354,-24,174,37,109],
    [441,-34,132,21,115],[501,17,97,13,132])
  turn('steel',[426,102,173],[519,63,168],28,31,23)
  lens(.522,.063,.168,.026,s,true)
  if(far)return
  // Tightly grouped hatch combs over the bow shoulders leave a
  // continuous armor return along the edges of the loading well.
  cast('recess',[243,193,228,24,234],[268,186,249,66,231],
    [326,187,246,69,219],[351,181,226,28,217])
  for(let j=0;j<4;j++){
    const x=261+j*19,y=254-j
    turn('steel',[x,y,169],[x+9,y-38,286],8,7,9)
    bolt(x,y+2,167,4)
  }
  pipe(7,[128,37,426],[232,12,408],[293,9,396],[427,-5,321],[476,13,267])
  pipe(5,[148,61,422],[236,49,408],[354,26,369],[452,32,291],[482,47,258])
  pipe(5,[227,163,329],[298,194,334],[371,171,325],[435,159,313],[499,126,246])
  pipe(6,[309,96,101],[375,113,65],[432,129,88],[486,106,99])
  drum('steel',.463,.216,[[.109,.027],[.156,.029],[.167,.021]],s,19)
  for(const [x,y,z] of [[460,142,141],[483,133,167],[381,201,241],[248,206,307]])
    bolt(x,y,z)
}

function citadel(t:Tooling,far:boolean,s:number){
  const {cast,sheet,turn,bolt,pipe}=shipyard(t,far,s)
  const {array,drum}=shipTools(t,far,.6)
  cast('steel',[-217,67,156,31,214],[-104,52,204,67,249],
    [18,104,237,111,266],[112,93,253,93,274],[211,93,191,61,247])
  cast('armor',[-112,101,187,41,252],[-51,156,234,63,253],
    [33,166,211,71,263],[153,131,171,36,229])
  // Catwalks and forward cut-outs lead to the secondary barbettes.
  cast('steel',[-59,96,116,27,389],[-16,93,161,31,418],
    [53,69,165,32,426],[128,89,133,19,412])
  cast('recess',[-28,109,145,28,427],[64,95,151,38,434],[121,117,132,16,415])
  sheet('armor',27,[-37,289,413,205,162],[16,314,467,213,166],
    [78,318,466,227,165],[139,277,419,201,134])
  sheet('team',17,[11,325,458,223,183],[62,325,464,235,174])
  const belt:Frame[]=[[-.099,.102,.138,.016,.326],[-.036,.102,.176,.031,.375],
    [.048,.114,.172,.034,.386],[.109,.104,.159,.019,.391],[.166,.097,.144,.017,.374]]
  array(belt,s)
  // Outboard range finders point down the bearing, not into the bow.
  drum('steel',.116,.397,[[.108,.037],[.168,.053],[.188,.037]],s)
  turn('recess',[117,176,398],[141,172,398],28,29,18)
  turn('light',[141,172,398],[146,172,398],11,9,15)
  if(far)return
  t.grille(.133,.221,.229,.059,.092,s)
  for(let j=0;j<7;j++){
    const x=-9+17*j
    turn('steel',[x,96,466],[x+4,143,462],5,5,7)
  }
  for(let k=0;k<3;k++){
    const x=-111+38*k
    turn('steel',[x,209,231],[x+17,228,259],21,19,16)
    bolt(x+17,229,265,7)
  }
  pipe(5,[-122,145,302],[-58,181,338],[-8,174,398],[47,166,431],[123,173,411])
  pipe(6,[159,98,391],[175,111,421],[215,116,412],[257,119,397])
  // Transfer trunks follow the keel above both traversing M weapons.
  cast('steel',[-286,-21,16,23,154],[-91,-96,-41,47,126],
    [32,-118,-53,39,129],[172,-98,-38,21,146])
  pipe(8,[-246,-31,143],[-115,-67,149],[-42,-91,175],[143,-89,196])
  for(const d of [-1,1])
    turn('steel',[-102,-47,238+d*52],[2,-72,247+d*37],12,11,15)
}

// The two independent drive blocks have a pressure duct underneath
// and an aft thrust slot. An exposed waist separates the outer armor
// from the control deck so the exhaust has a path out of the vessel.
function stern(t:Tooling,far:boolean,s:number){
  const {cast,sheet,turn,bolt,pipe}=shipyard(t,far,s)
  const {pod,jacket}=rotaryTools(t,far)
  const {drum}=shipTools(t,far,.6)
  cast('steel',[-434,42,132,49,187],[-348,41,155,68,243],
    [-293,45,166,42,257],[-213,65,183,52,267],[-104,93,154,39,254])
  cast('armor',[-422,75,129,29,224],[-351,94,182,51,259],
    [-322,112,166,41,257],[-236,118,162,32,236])
  // Skin follows the scalloped cooling channel and the tapered stern.
  const billet:Frame[]=[[-.504,.004,.094,.061,.311],[-.472,-.048,.156,.102,.339],
    [-.385,-.06,.187,.131,.358],[-.291,-.068,.221,.139,.364],
    [-.186,-.054,.206,.117,.366],[-.107,-.021,.194,.096,.357],
    [-.059,.054,.143,.061,.329]]
  pod('steel',billet,s,.536,far?8:18)
  jacket('armor',billet.slice(0,3),-.91,1.123,s,.006,.536)
  jacket('armor',billet.slice(2,6),2.036,3.812,s,.006,.536)
  jacket('recess',billet.slice(1,5),1.203,2.066,s,.009,.536)
  sheet('armor',34,[-427,274,422,182,149],[-364,213,482,196,146],
    [-284,237,493,237,176],[-231,274,484,238,179])
  sheet('armor',33,[-221,259,485,241,177],[-168,239,468,241,169],
    [-94,249,446,219,184],[-63,283,399,161,132])
  cast('armor',[-431,27,152,26,435],[-378,43,178,42,459],
    [-251,91,153,33,464],[-101,61,149,21,442])
  cast('recess',[-432,-11,96,18,423],[-358,23,95,36,468],
    [-294,21,121,25,481],[-204,48,97,29,475])
  cast('steel',[-517,8,95,86,323],[-455,-28,141,107,343],[-371,9,91,81,321])
  cast('recess',[-524,14,95,81,324],[-496,5,108,84,331],[-471,27,98,81,329])
  cast('heat',[-527,39,66,57,319],[-522,36,68,63,321])
  cast('steel',[-498,103,143,33,286],[-419,96,195,57,302],[-371,98,174,76,332])
  sheet('team',22,[-405,298,421,187,161],[-365,281,453,196,162])
  // A permanently open diagonal bank of radiator vanes separates
  // the armor runs. The deck above forms the armored access spine.
  cast('recess',[-329,157,192,41,356],[-262,178,232,67,361],
    [-191,169,228,69,354],[-132,163,214,38,344])
  for(let j=0;j<(far?3:8);j++){
    const x=-296+j*(far?56:21),y=249-(j-2)*(j-2)*(far?1:.61)
    turn('steel',[x,y,302],[x+19,y-45,419],far?12:8,far?10:7,far?5:8)
  }
  cast('steel',[-497,56,172,42,128],[-437,76,171,67,148],
    [-359,93,237,43,168],[-301,82,166,19,163])
  cast('armor',[-493,118,177,39,125],[-414,146,193,59,147],
    [-346,169,204,39,142],[-267,125,163,25,154])
  drum('steel',-.438,.153,[[.156,.051],[.184,.051],[.19,.046]],s)
  drum('recess',-.438,.153,[[.187,.044],[.196,.033]],s)
  if(far)return
  for(let j=0;j<8;j++){
    const a=-369+j*19
    turn('steel',[a,39,489],[a+12,103,505],8,7,8)
  }
  for(let j=0;j<4;j++){
    const z=276+j*30
    turn('steel',[-531,23,z],[-531,84,z+6],6,6,9)
  }
  for(let j=0;j<5;j++){
    const x=-238+j*23
    turn('steel',[x,154,221],[x+8,183,299],13,11,12)
  }
  pipe(6,[-473,127,423],[-418,142,461],[-299,174,502],
    [-213,166,493],[-122,137,466],[-41,104,401])
  pipe(7,[-451,32,449],[-364,1,489],[-211,14,486],[-146,36,483])
  pipe(5,[-466,157,138],[-362,200,197],[-266,191,178],[-195,159,193])
  turn('steel',[-406,161,112],[-332,182,136],16,14,16)
  bolt(-432,188,268)
  bolt(-422,187,351)
}

export function skyCruiser(t:Tooling,far:boolean){
  deck(t,far)
  island(t,far)
  for(const side of [-1,1]){
    bow(t,far,side)
    citadel(t,far,side)
    stern(t,far,side)
    thrustRing(t,far,side)
  }
}
