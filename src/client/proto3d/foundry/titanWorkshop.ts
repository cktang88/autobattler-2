import {crawler} from './crawlers.ts'
import type {Point} from './hulls.ts'
import type {Tooling} from './platforms.ts'
import type {Outrigger} from '../../../shared/outriggers.ts'

export interface Workshop {
  system:string
  outriggers:(Outrigger|undefined)[]
}

// Titan is a mobile recovery shop. Its four drives straddle a suspended
// service passage. A turret hoist lives between two stowed recovery booms.
export function titanWorkshop(h:Tooling,far:boolean,fit:Workshop) {
  const mill=(s:number)=>crawler(h,far,s,9/10.62,8.6/10.62,true)
  const {cast,sheet,turn,pad}=mill(1)
  // Torsion box below the rotating shop floor. The leading edge is
  // forked where the two low stations pass in front of the tracks.
  cast('steel',[-507,-21,57,96],[-434,-54,113,191],[-234,-68,144,268],
    [-88,-57,112,194],[91,-39,168,231],[316,16,134,243],[479,39,98,154])
  cast('steel',[-316,42,144,133],[-151,28,195,227],[-21,18,236,258],
    [174,35,272,287],[296,32,249,265],[469,37,148,161],[518,51,98,107])
  // The revolving shop indexes on a dark bearing sunk between two
  // stationary banks of keeper shoes. Leave the ring gear exposed at
  // the rear for the twin traverse motors, not all around the glacis.
  turn('recess',[202,165,0],[202,264,0],219,180,56)
  turn('steel',[202,252,0],[202,267,0],187,183,56)
  turn('rubber',[202,265,0],[202,281,0],175,166,56)
  turn('steel',[202,279,0],[202,293,0],169,158,56)
  const arc=(a:number,r:number,y:number):Point=>[
    202+Math.cos(a)*r*10.62/9,y,Math.sin(a)*r*10.62/8.6,
  ]
  for(const sign of [-1,1]){
    const {cast,turn,bolt,pipe}=mill(sign)
    for(const [a,b] of [[.046,.603],[.644,1.134],[1.213,1.674],[1.781,2.36]]){
      // Cut down the starboard keepers under the flak station. The
      // inboard tube sweeps this quadrant at low aircraft elevations.
      if(a<1.2 && fit.outriggers.some(p=>p&&!p.down&&Math.sign(p.seat[2])===sign))continue
      const row=(y:number,r:number,d:number,inset:number):Point[]=>{
        const lo=a+inset,hi=b-inset
        const p=(t:number,dist:number):Point=>arc(t,dist,y).map(v=>v*.001) as Point
        return [p(hi,r),p((a+b)*.5,r+4),p(lo,r),p(lo,r-d),p(hi,r-d)]
      }
      h.shell('steel',[row(154,243,61,0),row(218,225,48,0),
        row(253,207,37,.023),row(258,202,28,.044)],sign)
      if(far)continue
      for(const t of [a+.111,b-.111]){
        const [x,y,z]=arc(t,191,257)
        bolt(x,y,z,6)
      }
    }
    // Paired ram and lock block. The starboard foot carries the
    // release valve while the port side houses the grease manifold.
    cast('steel',[94,175,213,38,229],[144,138,243,52,247],
      [224,177,251,39,262],[273,173,217,29,253])
    turn('steel',[87,199,226],[159,239,271],23,18,16)
    turn('trim',[153,236,269],[202,247,278],11,11,14)
    turn('steel',[202,235,248],[202,235,302],24,18,18)
    if(far)continue
    turn('recess',[202,235,301],[202,235,306],13,11,12)
    bolt(202,235,305,8,true)
    if(sign>0){
      turn('steel',[121,212,223],[120,244,224],23,21,18)
      turn('recess',[120,243,224],[120,252,224],16,16,14)
      turn('brass',[120,251,224],[120,259,224],10,10,6)
    }else{
      cast('steel',[59,186,209,29,231],[82,194,241,38,236],[121,216,243,25,228])
      for(const z of [214,236])pipe(5,[108,238,z],[91,254,z],
        [51,247,z-21],[17,218,z-33])
    }
    for(const a of [2.49,2.64,2.79,2.94,3.09])
      turn('steel',arc(a,209,196),arc(a,182,252),8,7,7)
  }
  // Hooded central periscope and the open beak between the chin guns.
  cast('steel',[411,77,192,162],[478,68,158,129],[529,35,94,82],[539,29,61,61])
  sheet('armor',26,[388,-139,139,211,211],[448,-143,143,193,193],
    [484,-94,94,161,161],[511,-87,87,126,126])
  cast('steel',[444,117,181,61],[492,101,158,99],[528,94,136,77],[549,84,124,64])
  cast('glass',[526,103,128,76],[545,87,122,69],[556,84,101,56])
  sheet('armor',13,[474,-73,73,178,178],[512,-94,94,152,152],[563,-72,72,117,117])
  if(!far){
    for(const z of [-51,0,51]){
      turn('steel',[526,109,z],[557,93,z],18,14,12)
      turn('glass',[556,93,z],[562,90,z],12,13,12)
      turn('light',[562,90,z],[564,89,z],6,5,10)
    }
    turn('steel',[477,52,0],[553,54,0],32,24,20)
    turn('recess',[547,54,0],[558,54,0],21,19,18)
    pad('steel',518,31,0,49,13,86)
  }
  // Twin winch bay open to the rear. Guide rollers are wider than the
  // spools, with the cable taken under a fairlead into the recovery lane.
  cast('steel',[-571,7,63,107],[-501,-34,107,173],[-382,-56,114,188],[-216,24,164,161])
  cast('recess',[-486,48,82,123],[-378,77,118,156],[-165,68,133,122])
  turn('steel',[-371,129,-191],[-371,129,191],51,51,24)
  turn('armor',[-371,129,-31],[-371,129,31],72,72,28)
  turn('recess',[-371,129,-21],[-371,129,21],74,74,24)
  turn('steel',[-561,64,-119],[-561,64,119],21,21,18)
  turn('steel',[-561,5,-107],[-561,5,107],14,14,18)
  if(!far){
    for(const x of [-507,-481,-453])turn('steel',[x,91,-102],[x,91,102],16,16,14)
    for(const z of [-133,133])turn('steel',[-558,-6,z],[-558,83,z],18,18,14)
    for(const z of [-58,58]){
      turn('steel',[-381,170,z],[-511,89,z],7,7,8)
      turn('steel',[-510,89,z],[-570,36,z],7,7,8)
      turn('trim',[-560,44,z],[-585,27,z],10,10,8)
    }
  }
  // Split circulation manifold and two pump cages feed the main race.
  cast('steel',[-284,85,128,96],[-213,63,192,156],[-109,92,194,164],[-41,113,229,149],[19,92,217,79])
  sheet('steel',23,[-259,-78,78,182,182],[-183,-127,127,212,212],[-41,-93,93,238,238])
  h.grille(-.149,.226,0,.132,.164,1)
  if(far)for(const x of [-194,-159,-124,-89]){
    turn('steel',[x,234,-72],[x,234,72],9,9,6)
  }
  for(const s of [-1,1]) {
    const {cast,sheet,turn,bolt,pipe,pad}=mill(s)
    const highStation=fit.outriggers.find(p=>p&&!p.down&&Math.sign(p.seat[2])===s)
    // Sloped belly plates shield the axle joints, drain recesses and
    // inspection hatches. Leave the suspension links and return exposed.
    cast('armor',[-451,-53,-23,34,119],[-327,-82,-33,83,119],
      [-173,-79,-38,59,119],[32,-61,-25,52,126],[182,-36,23,33,112])
    cast('steel',[-297,-87,-48,64,108],[-252,-95,-53,61,113],[-186,-84,-54,52,117])
    turn('recess',[-251,-82,117],[-251,-98,117],42,37,18)
    if(!far){
      turn('steel',[-251,-96,117],[-251,-103,117],26,24,14)
      turn('trim',[-251,-101,117],[-251,-108,117],10,11,8)
      for(const x of [-322,-134,16]) {
        const y=x<-300?-81:x<0?-74:-61
        turn('steel',[x,y,36],[x,y-3,182],8,9,8)
        for(const z of [61,151])turn('trim',[x,y-4,z],[x,y-12,z],8,8,6)
      }
      turn('steel',[-372,-64,192],[-195,-71,161],12,11,10)
      turn('steel',[-195,-71,161],[61,-53,154],11,10,10)
    }
    // Reinforcing V below the ring, with two protected work lights.
    cast('steel',[221,-76,3,57,125],[281,-57,42,67,133],
      [399,34,62,42,104],[454,41,67,34,80])
    if(!far){
      turn('steel',[226,-74,152],[361,23,91],12,14,12)
      turn('steel',[361,21,92],[451,48,76],14,13,12)
      turn('recess',[331,2,102],[349,-6,102],14,14,10)
      turn('trim',[347,-5,102],[352,-7,102],7,7,8)
    }
    // The central forging is the actual attachment for both bogies and
    // the idler guards. The exposed span carries the suspension cylinder.
    cast('steel',[-543,11,82,76,333],[-426,-9,149,149,344],[-234,2,154,176,359],
      [-131,-12,118,83,264],[-21,4,111,53,193],[42,4,139,113,351],[238,17,162,173,383],[405,28,103,103,412])
    cast('steel',[-501,54,117,83,249],[-364,63,174,108,243],[-207,68,185,104,225],
      [-48,34,194,99,227],[161,31,191,75,227],[331,69,144,65,219])
    // Each rear machine has its own gear drum and sealed transfer case.
    // Two swivelling guides flank the take-up point for each cable.
    turn('recess',[-371,129,29],[-371,129,161],53,53,22)
    for(const z of [34,153]){
      turn('steel',[-371,129,z-7],[-371,129,z+7],68,68,26)
      turn('armor',[-371,129,z-3],[-371,129,z+3],71,71,26)
    }
    if(!far){
      for(let j=0;j<8;j++){
        const z=41+j*13
        turn('steel',[-371,129,z],[-371,129,z+10],57,57,20)
      }
      turn('steel',[-408,74,178],[-343,194,178],13,13,10)
      turn('steel',[-371,129,157],[-371,129,209],49,42,20)
      turn('armor',[-371,129,189],[-371,129,216],35,37,20)
      turn('trim',[-371,129,213],[-371,129,221],12,14,12)
      pipe(7,[-326,147,219],[-301,178,216],[-239,199,167],[-146,195,171])
      pipe(8,[-214,174,88],[-159,203,121],[-64,213,117],[-21,202,116])
      turn('steel',[-213,198,121],[-102,205,122],12,12,12)
      turn('brass',[-201,198,121],[-192,198,121],15,15,10)
    }
    // A low stepped service wing, broad at its forward bulkhead, tapers
    // toward the recovery sockets to leave the space aft of the winches.
    cast('steel',[-548,19,89,91,351],[-448,49,129,172,387],
      [-256,29,149,186,397],[-163,54,145,112,351],[-126,68,128,61,296])
    sheet('steel',27,[-552,244,422,101,73],[-468,211,519,157,109],
      [-402,226,548,175,134],[-306,211,559,185,147])
    sheet('steel',35,[-301,228,565,185,142],[-221,241,554,192,153],
      [-157,259,473,165,144],[-117,244,386,131,112])
    sheet('armor',21,[-297,235,548,189,151],[-237,272,542,195,159],[-148,274,453,168,134])
    // Swappable charging module or repair tooling rides on this bay.
    cast('steel',[-428,131,169,42,329],[-361,146,202,109,352],[-235,132,193,109,369],[-181,123,172,74,396])
    sheet('armor',21,[-427,317,399,177,157],[-376,284,464,206,186],
      [-268,266,497,217,189],[-195,332,467,196,175])
    h.grille(-.323,.212,.371,.109,.11,s)
    if(far){
      for(const x of [-358,-323,-288])turn('steel',[x,218,322],[x,218,421],9,9,6)
      turn('trim',[-424,161,319],[-366,210,315],7,7,6)
      turn('steel',[-452,166,284],[-445,133,478],15,14,8)
    }
    if(!far) {
      const wing=fit.system==='massdriver'?2:3
      for(let j=0;j<wing;j++) {
        const z=271+j*(156/wing)
        turn('steel',[-249,205,z],[-167,179,z+46],13,11,12)
        turn('trim',[-206,192,z+23],[-184,186,z+35],14,13,10)
      }
      turn('steel',[-389,170,476],[-246,177,498],11,10,12)
      turn('trim',[-248,177,498],[-206,165,503],7,7,10)
    }
    if(!far) {
      cast('steel',[-496,103,135,51,335],[-444,128,164,98,351],[-403,126,179,83,368])
      for(let j=0;j<5;j++){
        const x=-476+j*14,y=138+j*7
        turn('armor',[x,y,255],[x+2,y-21,427],9,9,8)
      }
      turn('steel',[-493,67,334],[-565,67,334],45,38,18)
      turn('recess',[-563,67,334],[-574,67,334],32,32,18)
      for(let j=0;j<4;j++)pad('steel',-577,47+j*13,334,8,6,61)
      pad('steel',-542,53,422,46,67,33)
      pad('heat',-567,68,422,6,11,29)
      turn('steel',[-501,96,212],[-553,54,196],25,19,16)
      turn('recess',[-546,46,176],[-546,46,216],17,17,16)
      turn('trim',[-546,46,167],[-546,46,223],10,10,10)
      pipe(7,[-472,128,484],[-417,142,541],[-302,153,565],[-262,131,547])
    }
    // Outboard bearing and hydraulic equalizer between the two trucks.
    turn('steel',[-19,49,161],[-19,49,466],61,49,22)
    turn('recess',[-19,49,461],[-19,49,494],57,57,20)
    turn('armor',[-19,49,485],[-19,49,506],49,46,18)
    turn('steel',[-19,49,503],[-19,49,518],39,37,18)
    if(!far){
      turn('trim',[-19,49,517],[-19,49,527],14,12,10)
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3
        bolt(-19+36*Math.sin(a),49+31*Math.cos(a),517,4,true)
      }
      turn('steel',[-157,23,513],[-72,-11,518],28,22,16)
      turn('trim',[-72,-11,518],[42,-16,511],14,14,12)
      turn('steel',[-64,-8,512],[-6,43,469],18,22,16)
      pipe(7,[-242,98,536],[-171,136,535],[-134,131,519],[-57,68,483])
    }
    // The rear access leaf drops with the final drive. The front leaf
    // pivots on the armored cable guide and narrows up over the idler.
    cast('steel',[-545,13,47,8,502],[-431,-39,128,21,549],
      [-284,-47,149,23,555],[-154,-48,126,24,544],[-118,23,78,9,507])
    cast('armor',[-535,34,65,8,516],[-474,8,107,13,554],
      [-409,-31,116,19,563],[-332,-24,121,17,567],[-306,4,123,11,561])
    cast('armor',[-299,9,126,9,567],[-282,-25,131,16,572],
      [-206,-35,119,13,565],[-137,-2,81,8,554])
    cast('steel',[39,9,89,16,546],[117,-34,142,17,562],[295,-11,109,21,563],[411,38,67,13,501])
    cast('steel',[47,24,107,12,552],[99,-17,137,16,568],
      [216,-37,126,16,569],[272,-11,104,16,558],[347,21,77,13,549],[421,48,64,7,501])
    if(!far){
      cast('steel',[-481,41,77,9,557],[-433,17,96,8,579],
        [-379,19,99,10,581],[-342,47,99,6,578])
      for(let j=0;j<6;j++){
        const x=-446+16*j
        turn('armor',[x,29,587],[x+16,88,584],6,6,8)
      }
      turn('steel',[-312,92,575],[-224,92,579],17,17,12)
      turn('steel',[-289,29,574],[-182,24,573],10,10,10)
      for(const x of [-269,-211])bolt(x,51,583,7,true)
      cast('steel',[85,59,94,8,576],[146,8,103,14,583],
        [239,-3,77,11,581],[261,23,59,7,574])
      cast('armor',[104,66,88,7,584],[157,23,88,9,590],
        [223,14,69,8,590],[244,31,52,6,587])
      turn('steel',[119,126,562],[219,116,568],8,8,10)
      for(const x of [113,188,226])bolt(x,x===188?42:55,596,6,true)
      cast('steel',[286,58,81,8,513],[338,8,54,9,551],[404,16,46,8,527])
      turn('trim',[315,45,546],[401,36,532],6,6,8)
    }
    // The forward subframes close around the hoist bed. The widening
    // return path remains partly visible through the knuckle aperture.
    cast('steel',[-31,28,116,35,261],[51,23,156,126,334],
      [168,34,179,145,379],[323,29,141,151,381],[419,49,104,83,379])
    sheet('recess',31,[-24,247,298,139,129],[84,199,524,188,155],
      [189,215,564,193,141],[354,185,527,167,102],[454,204,408,128,82])
    sheet('steel',21,[236,263,527,201,155],[347,215,522,184,127],
      [414,201,462,151,108],[464,194,384,132,85])
    if(s===-1&&!highStation) {
      // The port working head is a folded repair manipulator. Three
      // fingers stow against an armored parts locker. Its large inboard
      // drum and two fist-width hoses differ from the long opposite boom.
      cast('steel',[-179,88,162,58,421],[-58,87,187,83,422],[65,118,174,77,431])
      turn('steel',[-107,128,413],[-107,179,413],99,92,34)
      turn('recess',[-107,171,413],[-107,211,413],90,89,32)
      turn('armor',[-107,208,413],[-107,227,413],83,81,30)
      turn('steel',[-107,224,413],[-107,241,413],59,52,24)
      turn('recess',[-107,239,413],[-107,244,413],40,39,24)
      turn('steel',[-107,242,413],[-107,249,413],30,27,16)
      cast('steel',[-143,159,199,24,472],[-67,149,234,56,488],
        [121,157,229,71,467],[217,132,183,62,451])
      sheet('steel',26,[-88,448,536,227,204],[-5,418,555,246,221],
        [115,369,524,244,233],[198,347,476,207,198])
      cast('recess',[-23,132,204,29,383],[27,142,201,49,379],[147,139,194,53,366],[228,156,193,31,349])
      turn('steel',[21,203,356],[137,206,328],29,28,18)
      turn('trim',[123,205,331],[244,179,346],15,16,14)
      turn('steel',[228,173,284],[228,173,531],51,51,24)
      turn('armor',[228,173,512],[228,173,552],56,54,22)
      turn('steel',[228,173,551],[228,173,566],37,33,18)
      sheet('team',27,[153,366,513,242,222],[214,311,492,222,211],[239,318,425,204,197])
      for(const z of [322,393,464]) {
        cast('steel',[213,166,202,28,z],[279,159,228,29,z-8],[404,121,148,24,z-69],[444,83,113,18,z-92])
        cast('armor',[258,187,218,26,z-3],[294,177,222,28,z-13],[372,157,180,21,z-51])
        if(!far){
          turn('steel',[324,193,z-28],[372,147,z-47],9,9,9)
          turn('trim',[370,147,z-45],[433,96,z-94],6,6,8)
          turn('steel',[288,198,z-57],[288,198,z+27],16,16,10)
          bolt(288,198,z+26,7,true)
        }
      }
      sheet('armor',17,[-54,449,512,235,221],[33,427,530,251,231],[104,407,501,246,238])
      if(far){
        turn('steel',[-22,238,474],[116,244,421],12,12,8)
        turn('trim',[-98,249,390],[-98,249,435],9,9,6)
      }
      if(!far){
        turn('trim',[228,173,565],[228,173,576],15,16,10)
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6
          bolt(-107+82*Math.cos(a),228,413+84*Math.sin(a),5)
        }
        turn('steel',[4,230,472],[117,234,421],11,12,12)
        pipe(10,[-161,154,486],[-139,166,524],[-65,149,564],[71,160,568],[137,189,511])
        pipe(9,[-121,137,502],[-83,119,534],[37,114,551],[133,142,523],[171,157,482])
      }
      continue
    }
    if(highStation){
      // An AA package occupies the outboard crane clevis. Keeping the
      // cradle outside the XL sweep restores the forward air-defense arc.
      const [u,v,w]=highStation.seat,x=u*1000,y=v*1000,z=Math.abs(w)*1000/.86
      cast('steel',[-161,89,146,49,388],[-87,87,197,89,422],
        [108,83,183,99,435],[228,77,216,87,467],[316,131,184,67,442])
      cast('armor',[76,133,175,59,443],[176,122,224,69,463],
        [234,135,242,65,469],[311,167,218,59,449])
      sheet('team',23,[38,397,529,205,174],[137,362,541,224,198])
      // The replacement boom carries a gimballed director beyond the
      // front sprocket. Twin webs taper down beneath its slip ring.
      const r=highStation.scale*249
      cast('steel',[167,51,189,67,411],[318,17,161,102,444],
        [402,24,145,93,z-23],[x,59,y-62,r+11,z],[x+44,76,y-63,r-8,z])
      cast('armor',[235,69,156,26,511],[349,26,159,38,517],
        [447,48,132,29,z+55],[x+21,y-89,y-62,23,z+37])
      sheet('armor',23,[253,367,503,199,182],[341,348,527,182,161],
        [419,z-121,z+72,161,136],[x-5,z-63,z+52,y-49,y-67])
      sheet('steel',16,[336,349,423,186,177],[381,359,419,172,154],[x-26,z-78,z-14,y-42,y-54])
      turn('steel',[x,y-78,z],[x,y-27,z],r+14,r+18,24)
      turn('armor',[x,y-46,z],[x,y-28,z],r+19,r+15,26)
      turn('steel',[x,y-28,z],[x,y-12,z],r+7,r,26)
      turn('recess',[x,y-13,z],[x,y+1,z],r,r-4,24)
      turn('steel',[-89,134,339],[-89,134,542],77,65,20)
      turn('armor',[-89,134,529],[-89,134,555],57,51,18)
      turn('recess',[-89,134,554],[-89,134,569],36,34,16)
      cast('steel',[73,165,179,61,421],[165,134,204,86,396],
        [247,144,215,74,396],[312,122,173,39,393])
      turn('steel',[-49,186,457],[96,211,401],37,32,18)
      turn('trim',[91,211,403],[178,219,377],18,18,14)
      turn('steel',[172,198,453],[246,201,462],17,21,14)
      if(!far){
        for(let j=0;j<10;j++) {
          const a=j*Math.PI/5
          bolt(x+(r+10)*Math.cos(a),y-27,z+(r+10)*Math.sin(a),5)
        }
        pipe(9,[-157,144,405],[-119,192,438],[63,165,525],[182,186,512])
        pipe(7,[237,154,539],[329,146,555],[427,109,z+85],[x,109,z+61])
        turn('steel',[358,98,496],[358,98,575],43,41,25)
        turn('recess',[358,98,573],[358,98,581],32,28,23)
        bolt(358,98,579,14,true)
        turn('steel',[273,49,382],[412,76,z-92],19,19,14)
        turn('trim',[399,73,z-92],[x-11,79,z-51],11,10,13)
        for(let j=0;j<6;j++){
          const x=101+j*21
          turn('steel',[x,159+j*5,513],[x+17,115+j*2,538],9,9,8)
        }
      }
      continue
    }
    // Folding sheave bogie and hydraulic boom. The lower beam takes
    // compression. A long ram sits inside the open triangular return.
    cast('steel',[-166,92,161,44,392],[-128,74,176,58,424],
      [-61,109,226,83,459],[28,151,177,53,458])
    turn('steel',[-62,166,328],[-62,166,542],69,69,28)
    turn('recess',[-62,166,521],[-62,166,551],73,72,28)
    turn('armor',[-62,166,548],[-62,166,573],62,58,26)
    turn('steel',[-62,166,571],[-62,166,585],44,43,22)
    if(!far){
      turn('trim',[-62,166,584],[-62,166,592],21,22,10)
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4
        bolt(-62+58*Math.sin(a),166+48*Math.cos(a),576,5,true)
      }
    }
    for(const z of [359,501]) {
      cast('steel',[-93,155,187,19,z],[-68,137,226,25,z],
        [34,164,217,19,z+6],[161,171,194,19,z-4],[339,122,169,24,z-22])
      cast('armor',[-71,148,222,13,z+8],[11,181,243,18,z+19],
        [65,187,235,17,z+17],[129,174,199,18,z+6])
      cast('team',[68,183,235,18,z+19],[108,176,214,19,z+11])
    }
    turn('steel',[-48,188,431],[143,204,429],42,38,24)
    turn('recess',[101,201,430],[151,205,429],41,42,20)
    turn('trim',[142,203,430],[302,182,416],23,22,18)
    turn('armor',[286,183,416],[310,181,415],33,34,20)
    cast('steel',[206,141,184,79,414],[304,108,206,109,401],[367,112,187,89,373],[395,98,151,57,361])
    turn('armor',[331,173,296],[331,173,521],43,41,20)
    sheet('steel',26,[197,327,487,184,165],[305,312,499,221,177],
      [372,296,457,206,163],[436,277,413,143,121])
    sheet('armor',18,[247,338,423,207,181],[312,322,407,228,201],[376,303,378,213,181])
    if(far) {
      turn('trim',[45,234,384],[238,189,361],9,9,7)
      turn('steel',[234,191,384],[301,225,366],16,16,7)
      turn('armor',[303,211,373],[367,192,357],15,14,8)
    }
    if(!far) {
      for(const z of [347,436]){
        turn('steel',[373,121,z],[443,69,z-21],22,17,14)
        turn('steel',[443,69,z-21],[461,72,z-56],16,12,12)
      }
      for(const x of [-20,22,93])turn('steel',[x,195+x*.087,431],[x+11,196+x*.087,431],44,44,16)
      turn('steel',[331,173,501],[331,173,536],35,34,16)
      turn('trim',[331,173,535],[331,173,546],16,17,10)
      sheet('steel',13,[262,368,453,212,189],[301,353,465,225,196],[372,326,419,209,181])
      for(let j=0;j<6;j++) {
        const x=292+j*15
        turn('steel',[x,223-j*2,353-j*4],[x,196-j*3,449-j*6],6,6,8)
      }
      pipe(7,[-44,198,373],[19,218,389],[145,217,383],[228,192,354],[313,199,341])
      pipe(6,[-21,177,506],[139,152,531],[227,137,526],[301,128,504])
    }
  }
  // Swept braces cast a shadow around each remote bay and make the
  // bearing itself a positive part of the outer frame from the front.
  // Chin bearings are suspended from the ends of the forward wing spar.
  // Each outer plate carries the pivot load back to its own bogie link.
  // There is no turret pedestal between the gun and the ground.
  for(const arm of fit.outriggers)if(arm?.down) {
    // The pivot slides on a low extension. Keep the heavy idler block
    // and the tall part of the fairing aft of the XL barrel sweep.
    const [u,v,w]=arm.seat,pin=u*1000,x=627,y=v*1000,z=Math.abs(w)/.86*1000
    const {cast,sheet,turn,bolt,pipe}=mill(Math.sign(w)||1)
    const r=arm.scale*244,offset=w===0?0:52
    cast('steel',[x-356,47,164,91,z+offset],[x-214,32,181,89,z+offset],
      [x-103,19,127,r+22,z+15],[pin-22,y+12,y+78,r+11,z],
      [pin+38,y+14,y+47,r-8,z])
    sheet('steel',31,[x-304,z-49,z+154,223,184],[x-196,z-64,z+169,198,150],
      [x-88,z-56,z+107,153,112],[x+7,z-59,z+81,y+96,y+67],[pin+42,z-36,z+49,y+49,y+39])
    cast('recess',[x-138,y+36,y+94,r+41,z+20],[x-87,y+2,y+82,r+33,z+9],
      [pin-6,y-4,y+56,r+25,z],[pin+49,y+3,y+41,r-1,z])
    turn('steel',[x-118,112,z+52],[x-118,112,z+169],41,44,22)
    turn('armor',[x-118,112,z+157],[x-118,112,z+179],49,46,22)
    turn('recess',[x-118,112,z+176],[x-118,112,z+185],32,34,18)
    turn('steel',[x-118,112,z+182],[x-118,112,z+192],22,24,12)
    turn('steel',[pin,y+12,z],[pin,y+63,z],r+6,r-2,26)
    turn('recess',[pin,y-3,z],[pin,y+17,z],r+2,r+3,26)
    turn('armor',[pin,y+49,z],[pin,y+62,z],r+6,r+4,26)
    sheet('armor',23,[x-246,z-21,z+132,221,181],[x-187,z-28,z+139,207,169],
      [x-137,z-14,z+141,181,151])
    sheet('team',27,[x-135,z-14,z+142,181,152],[x-78,z-37,z+97,157,122])
    cast('steel',[x-214,66,149,29,z+127],[x-117,52,138,36,z+117],
      [x-21,y+32,y+79,19,z+r+7])
    if(!far) {
      turn('steel',[x-227,119,z+157],[x-117,102,z+137],22,22,14)
      turn('trim',[x-119,102,z+137],[x-34,y+66,z+r+21],12,12,12)
      turn('armor',[x-162,123,z+121],[x-162,123,z+167],31,29,16)
      turn('steel',[x-162,123,z+166],[x-162,123,z+174],19,17,14)
      bolt(x-162,123,z+174,8,true)
      pipe(7,[x-228,151,z+139],[x-153,163,z+118],[x-69,107,z+86],[x-43,88,z+47])
      sheet('steel',14,[x-194,z+12,z+92,192,178],[x-101,z-11,z+68,164,142],[x-6,z-21,z+61,109,90])
      for(const k of [-1,1]){
        const a=z+23+k*27
        turn('steel',[x-163,187,a+24],[x-91,157,a+8],9,9,8)
        turn('trim',[x-92,157,a+8],[x-29,118,a],5,5,8)
        turn('steel',[pin+14,y+58,z+k*22],[pin+51,y+38,z+k*21],15,13,12)
        turn('glass',[pin+45,y+41,z+k*21],[pin+56,y+36,z+k*21],12,10,10)
        turn('light',[pin+54,y+37,z+k*21],[pin+58,y+35,z+k*21],6,5,8)
      }
    }
  }
}
