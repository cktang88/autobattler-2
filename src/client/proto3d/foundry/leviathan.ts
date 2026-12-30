import type {Tooling} from './platforms.ts'
import type {Point,Surface} from './hulls.ts'
import {crawler} from './crawlers.ts'

// Leviathan, tracked siege train. The front truck carries the bearing,
// the rear truck carries the two enclosed feed drums. Each magazine feeds
// inside an armored gallery under the turntable. The upper return and
// the folding transfer claws are exposed in the waist between the trucks.
export function leviathan(h:Tooling,far:boolean){
  const length=6/2.754,width=2.7/2.754
  const tool=(s:number)=>crawler(h,far,s,length,width)
  const {cast,sheet,pad,turn}=tool(1)
  cast('steel',[-559,12,99,134],[-461,-59,179,211],[-168,-72,161,236],
    [-71,-67,144,194],[67,-72,149,185],[191,-61,204,267],[346,-31,117,236],[476,7,68,161])
  cast('armor',[12,34,191,174],[93,46,237,277],[244,34,239,298],
    [383,26,151,314],[466,21,85,189],[554,35,61,93])
  // Sleeve well, slew bearing and separate race keepers. The skirt on
  // the saddle bottoms at 356 when travelling. The fixed jaws finish
  // below it and carry their load out into the two front bogies.
  turn('steel',[155,202,0],[155,268,0],335,286,48)
  turn('recess',[155,266,0],[155,297,0],288,261,48)
  turn('steel',[155,294,0],[155,319,0],229,215,48)
  turn('recess',[155,317,0],[155,333,0],203,198,40)
  const radial=(a:number,r:number,y:number):Point=>[155+r*Math.cos(a)/length,y,r*Math.sin(a)/width]
  function sector(tag:Surface,a:number,b:number,contour:[number,number][]){
    const n=far?3:7
    h.shell(tag,Array.from({length:n+1},(_,i)=>contour.map(([r,y]):Point=>{
      const [x,h,z]=radial(a+(b-a)*i/n,r,y)
      return [x*.001,h*.001,z*.001]
    })))
  }
  for(let i=0;i<6;i++){
    const a=(i+.5)*Math.PI/3
    sector('steel',a-.468,a+.468,[[229,245],[322,232],[319,257],[273,318],[236,326],[220,308]])
    if(far)continue
    sector('armor',a-.391,a+.391,[[267,300],[296,284],[271,321],[238,331],[231,323]])
    const k=a-.522
    turn('steel',radial(k,343,219),radial(k,236,316),22,17,12)
    turn('trim',radial(k,287,270),radial(k,255,299),16,16,10)
    for(const p of [a-.292,a+.292]){
      turn('steel',radial(p,255,318),radial(p,255,332),12,12,8)
      turn('trim',radial(p,255,331),radial(p,255,339),8,8,6)
    }
  }
  // The split prow surrounds the recessed recovery winch. A continuous
  // belly skid returns under it, visible through both fairlead slots.
  cast('steel',[303,27,129,247],[465,-33,91,234],[534,-46,38,144],[568,-18,23,102])
  sheet('steel',18,[313,-195,195,174,174],[376,-167,167,158,158],
    [427,-122,122,117,117],[502,-93,93,75,75],[553,-78,78,38,38])
  cast('steel',[286,145,202,69],[322,147,223,118],[365,114,185,111],[402,91,133,89])
  sheet('armor',17,[303,-98,98,211,211],[327,-112,112,225,225],[391,-83,83,152,152])
  cast('recess',[390,75,121,76],[429,61,125,91],[486,31,86,91],[535,22,61,66])
  turn('steel',[448,88,-87],[448,88,87],39,39,20)
  turn('steel',[529,42,-81],[529,42,81],23,23,16)
  if(!far){
    for(let z=-60;z<=60;z+=13)turn('recess',[448,88,z-5],[448,88,z+5],42,42,16)
    turn('steel',[383,152,-99],[383,152,99],14,14,16)
    for(const z of [-63,0,63])turn('trim',[383,152,z-13],[383,152,z+13],15,15,12)
    turn('steel',[448,129,0],[525,63,0],8,8,10)
    turn('trim',[474,107,0],[484,99,0],11,11,10)
    turn('steel',[525,63,0],[544,42,0],12,12,12)
    turn('trim',[544,42,0],[550,11,0],13,13,12)
    turn('recess',[550,12,-23],[550,12,23],14,14,10)
    turn('steel',[508,83,-99],[508,83,99],12,12,16)
    for(const z of [-77,77])turn('steel',[542,21,z],[568,29,z],14,18,12)
  }
  // Engine room, fan tunnel and service lift between the magazine rails.
  cast('steel',[-574,14,141,131],[-487,61,206,231],[-274,41,184,196],[-126,98,147,119])
  cast('armor',[-542,93,217,98],[-454,146,257,141],[-283,134,206,109],[-195,117,139,74])
  cast('steel',[-533,133,215,113],[-508,178,256,128],
    [-398,186,256,129],[-379,173,236,117],[-297,145,235,108],[-271,169,201,96])
  h.grille(-.451,.256,0,.116,.209,1)
  h.grille(-.338,.236,0,.083,.181,1)
  if(far){
    for(const x of [-479,-451,-423])pad('steel',x,260,0,9,12,202)
    pad('steel',-337,239,0,14,13,184)
  }
  // Removable hoist guide over the narrow transfer well, visible
  // between the cylindrical magazines from the tactical camera.
  cast('steel',[-303,133,176,98],[-239,146,211,111],[-122,133,189,106],[8,116,141,71])
  sheet('armor',18,[-227,-85,85,214,214],[-142,-102,102,203,203],[-54,-89,89,168,168])
  turn('steel',[-163,201,0],[-163,218,0],61,57,20)
  turn('recess',[-163,217,0],[-163,223,0],49,47,20)
  if(!far){
    turn('steel',[-163,221,0],[-163,231,0],39,41,20)
    turn('trim',[-175,233,0],[-151,233,0],6,6,8)
    for(const side of [-1,1]){
      const z=side*95
      turn('steel',[-239,211,z],[-126,201,z],11,11,10)
      turn('steel',[-126,201,z],[-46,167,z],10,10,10)
    }
  }
  for(const s of [-1,1]){
    const {cast,sheet,pad,turn,bolt,pipe}=crawler(h,far,s,length,width,true)
    // Tail cheek returns sit proud of the paired cooling ducts.
    cast('steel',[-559,152,190,46,127],[-514,189,256,24,119],
      [-454,193,277,21,125],[-392,171,265,15,117],[-285,165,219,26,119])
    turn('steel',[-512,257,111],[-396,259,111],9,8,9)
    // A torquebox from the race steps over the forward truck. The
    // outer line sweeps around the idler before turning into the bow.
    cast('steel',[42,53,169,69,354],[87,36,237,122,337],
      [263,31,249,134,356],[407,27,173,119,384],[486,21,99,82,383],[535,4,54,29,309])
    cast('armor',[77,91,185,41,436],[153,88,217,73,444],
      [282,78,214,74,435],[382,56,172,81,409],[506,57,129,51,341],[551,7,53,31,239])
    sheet('steel',37,[61,291,409,185,177],[113,244,477,236,202],
      [224,226,514,255,218],[316,176,494,251,205],[447,145,451,201,150],[548,142,312,88,66])
    sheet('armor',24,[84,285,446,229,207],[128,249,476,258,237],[218,237,502,276,246])
    sheet('team',23,[220,235,503,277,246],[267,209,493,271,242])
    sheet('armor',29,[269,210,495,270,241],[326,187,487,258,219],[403,182,449,222,172])
    sheet('armor',32,[406,182,449,222,172],[474,158,381,188,151],[549,117,249,90,76])
    // The exposed ends of the two box spars stand proud of the winch.
    // The longitudinal seam between the nose armor and the ventral
    // stone guard stays visible when the guns traverse away.
    cast('steel',[347,73,157,35,127],[432,-6,159,86,164],[496,-35,113,98,173],
      [563,-27,66,82,152],[597,5,46,39,127])
    sheet('armor',28,[371,101,234,183,179],[450,79,221,166,181],
      [504,82,241,129,146],[568,77,199,82,93],[602,91,167,48,52])
    sheet('steel',21,[466,216,284,173,159],[513,215,282,145,128],
      [565,160,236,105,77],[602,141,178,64,48])
    cast('recess',[443,128,173,21,89],[491,78,138,25,82],[542,14,85,27,75])
    // Outboard reduction drives squeeze against the split race.
    cast('steel',[62,185,244,38,257],[114,156,323,82,306],
      [176,183,316,92,331],[217,203,262,64,334])
    sheet('armor',20,[81,241,324,295,278],[129,234,391,341,315],[185,269,422,328,290],[212,294,407,276,255])
    turn('recess',[152,244,392],[152,244,431],55,54,24)
    turn('steel',[152,244,428],[152,244,452],39,36,20)
    if(!far){
      turn('trim',[152,244,449],[152,244,458],18,18,8)
      for(const x of [107,168])bolt(x,x===107?309:315,322,6)
      pipe(7,[68,245,286],[68,265,341],[97,286,371],[140,287,394])
      turn('steel',[515,71,82],[558,71,82],15,16,12)
      turn('steel',[557,31,69],[557,97,69],14,13,12)
      turn('trim',[557,62,69],[557,95,69],15,15,12)
      turn('steel',[521,24,233],[579,29,191],15,11,10)
      for(const [x,y] of [[490,147],[524,120],[562,92]])bolt(x,y,148,6)
    }
    // Outboard clevises on the four suspension carriers. Access to
    // the idler is from the side, independent of the magazines above.
    for(const front of [true,false]){
      const {cast,sheet,turn,pad,bolt,pipe}=tool(s)
      const a=front?83:-548,b=front?466:-136,z=front?478:527
      const t=front?188:175,scale=front?1:-1
      cast('recess',[a,-3,72,12,z-8],[a+37,-32,t,24,z+12],
        [b-56,-17,t-38,25,z+11],[b,0,88,14,z-6])
      // A swept stone guard on the lead axle steps up over the idler.
      // The rear guard is cut down to free the cartridge return and carries
      // a replaceable hot-air deflector in place of the leading wear shoe.
      const rim=z+44
      if(front){
        sheet('steel',29,[96,393,502,188,159],[161,354,524,221,196],
          [283,387,532,207,178],[364,352,513,163,139],[422,335,479,133,92])
        cast('armor',[a,51,128,9,rim-24],[a+36,-18,171,18,rim-8],
          [a+111,-42,188,18,rim],[a+143,12,192,13,rim+1])
        cast('steel',[a+146,13,189,16,rim+1],[a+168,-38,188,17,rim+5],
          [b-121,-18,158,17,rim+7],[b-68,43,123,13,rim-7],[b-32,57,82,8,rim-38])
        cast('steel',[b-132,-21,43,14,rim-3],[b-98,-32,65,17,rim-3],
          [b-54,-3,94,16,rim-19],[b+12,39,63,7,rim-45])
        if(!far){
          cast('steel',[a+168,83,143,9,rim+16],[a+206,18,143,10,rim+21],
            [b-126,46,119,9,rim+22],[b-93,84,108,6,rim+13])
          cast('armor',[a+179,84,131,6,rim+24],[a+208,35,131,6,rim+29],
            [b-127,54,111,6,rim+30],[b-109,88,105,5,rim+27])
          turn('steel',[a+41,174,rim+8],[a+125,194,rim+13],11,11,9)
          turn('steel',[a+174,188,rim+14],[b-138,168,rim+15],9,9,9)
          for(const x of [a+183,b-135])bolt(x,104,rim+35,6,true)
          for(const x of [a+41,a+54,a+69])pad('steel',x,71,rim+13,7,74,20)
        }
      }else{
        sheet('steel',33,[-545,346,506,153,136],[-491,403,548,235,191],
          [-331,423,574,224,175],[-242,419,562,197,170],[-145,349,532,187,113])
        cast('armor',[a,59,102,11,rim-26],[a+25,39,137,14,rim-7],
          [a+103,-18,165,19,rim+3],[a+128,26,167,15,rim])
        cast('steel',[a+131,27,169,14,rim],[a+152,-24,176,16,rim+1],
          [b-142,-43,168,18,rim+4],[b-123,13,154,15,rim+3])
        cast('steel',[b-120,15,152,14,rim+2],[b-99,-33,143,17,rim+3],
          [b-28,-16,119,16,rim],[b+7,36,75,11,rim-29])
        if(!far){
          cast('recess',[a+16,72,113,9,rim+7],[a+48,39,128,11,rim+19],
            [a+94,19,127,12,rim+23],[a+111,41,126,9,rim+18])
          for(let j=0;j<4;j++){
            const x=a+21+j*19,y=114-j*22
            turn('steel',[x,y,rim+25],[a+101,y+4,rim+35],8,8,8)
          }
          turn('steel',[a+149,176,rim+11],[b-142,168,rim+14],11,11,10)
          turn('steel',[b-102,147,rim+17],[b-36,123,rim+12],10,10,10)
          for(const x of [a+155,b-224,b-156])bolt(x,139,rim+19,7,true)
          cast('armor',[a+153,59,118,7,rim+15],[a+171,17,126,7,rim+18],
            [b-164,7,119,7,rim+21],[b-141,46,110,5,rim+17])
          // Lower access door opens clear of the two load wheels.
          turn('steel',[a+153,6,rim+17],[b-152,-12,rim+20],7,7,8)
          for(const u of [a+185,b-184]){
            pad('recess',u,73,rim+27,28,22,11)
            turn('trim',[u-8,72,rim+32],[u+8,72,rim+32],5,5,8)
          }
        }
      }
      const pin=front?a+112:b-95
      turn('steel',[pin,68,rim+6],[pin,68,rim+28],55,51,20)
      if(!far){
        turn('recess',[pin,68,rim+26],[pin,68,rim+33],39,39,16)
        turn('steel',[pin,68,rim+32],[pin,68,rim+42],31,29,16)
        turn('trim',[pin,68,rim+41],[pin,68,rim+49],14,15,8)
        for(const y of [24,112])bolt(pin,y,rim+28,6,true)
        turn('steel',[pin+12*scale,96,rim+29],[pin+38*scale,147,rim+7],10,8,9)
      }
      if(!far){
        const x=front?123:-172
        pipe(8,[x,158,z-47],[x+37*scale,t+17,z+7],[x+144*scale,t+1,z+21],[x+216*scale,t-71,z+9])
      }
    }
    if(s===1){
      // Protected oblique periscope, inboard of the right fender.
      cast('steel',[307,195,255,56,288],[353,153,294,91,309],
        [384,168,279,99,312],[435,116,191,83,291])
      cast('glass',[382,208,267,89,305],[407,180,251,87,306],[435,166,198,62,286])
      sheet('armor',17,[318,221,368,266,260],[354,209,409,305,292],
        [385,216,412,296,281],[410,223,393,271,253])
      if(!far){
        for(const z of [222,314,393])turn('steel',[400,262,z],[436,188,z-20],8,8,8)
        turn('steel',[362,259,389],[362,259,427],23,23,14)
        turn('trim',[362,259,424],[362,259,431],12,11,8)
        pad('recess',376,285,289,18,14,86)
      }
    }else{
      cast('steel',[327,187,249,36,342],[364,163,266,91,325],
        [409,149,242,106,304],[457,97,181,59,278])
      turn('steel',[373,231,309],[373,265,309],91,86,24)
      turn('recess',[373,263,309],[373,270,309],71,71,24)
      if(!far){
        turn('armor',[373,267,309],[373,278,309],56,50,24)
        turn('steel',[364,281,309],[384,281,309],8,8,10)
        for(const z of [261,347])turn('steel',[401,226,z],[433,217,z-18],14,12,12)
      }
    }
    if(!far){
      for(const z of [178,229]){
        turn('steel',[515,79,z],[549,79,z],24,21,12)
        turn('glass',[548,79,z],[553,79,z],19,17,12)
        turn('light',[553,79,z],[556,79,z],8,8,8)
      }
      for(const x of [154,297])for(const z of [274,463]){
        const y=x===154?257:262
        bolt(x,y-(z>400?26:2),z,7)
      }
      sheet('steel',11,[271,374,481,266,254],[305,367,473,252,238],[333,361,462,245,227])
      for(let j=0;j<7;j++){
        const x=278+j*7
        pad('steel',x,253-3*j,413,3,10,80)
      }
    }
    // A cylindrical transfer case bridges the waist underneath the
    // carousel, with an open upper return to retrieve empty casings.
    cast('steel',[-239,37,198,61,296],[-116,16,181,113,286],
      [4,27,149,99,274],[161,22,199,68,279])
    turn('steel',[-258,132,358],[107,132,358],72,64,20)
    turn('steel',[-208,136,413],[87,136,413],38,37,16)
    for(const x of [-136,-15,49]) {
      turn('armor',[x,132,358],[x+20,132,358],81,82,20)
      if(!far)turn('trim',[x+5,132,358],[x+9,132,358],84,84,18)
    }
    cast('recess',[-443,86,211,99,366],[-268,114,202,106,351],[-163,87,191,124,332],[-17,136,173,55,274])
    for(const z of [208,365]){
      turn('steel',[-326,221,z],[-94,185,z],22,19,12)
      turn('trim',[-102,186,z],[55,167,z-47],11,11,12)
    }
    turn('recess',[-351,225,289],[-91,203,289],76,69,24)
    for(const x of [-335,-278,-221,-164]){
      const y=224-(x+335)*.087
      turn('steel',[x,y,289],[x+46,y-4,289],73,72,18)
      if(far)continue
      turn('brass',[x+39,y-3,289],[x+44,y-4,289],74,73,18)
    }
    cast('steel',[-126,179,298,52,302],[-99,156,306,112,311],[-53,138,299,82,327],[-27,107,174,54,337])
    sheet('armor',26,[-119,239,377,301,287],[-84,177,435,323,301],[-19,169,434,289,234])
    if(!far){
      for(const z of [234,366])bolt(-89,z===234?318:306,z,7)
      turn('steel',[-91,232,411],[-91,232,463],48,48,20)
      turn('recess',[-91,232,458],[-91,232,467],38,35,18)
      turn('trim',[-91,232,465],[-91,232,472],21,21,10)
      turn('steel',[-91,232,471],[-91,232,475],14,14,8)
      pipe(7,[-207,157,439],[-164,207,451],[-132,219,459],[-96,217,448])
      turn('steel',[-98,241,206],[17,207,191],15,13,12)
      turn('trim',[17,207,191],[87,187,185],8,8,10)
      turn('steel',[28,203,175],[28,203,216],22,22,14)
    }
    if(!far){
      // A transverse shoulder and lower hydraulic link prevent the
      // middle from reading as two disconnected locomotives.
      cast('steel',[-152,-12,71,31,348],[-93,-24,93,27,365],
        [26,-31,87,28,364],[119,13,88,34,344])
      turn('steel',[-117,18,385],[-39,9,385],33,31,18)
      turn('armor',[-104,17,385],[-91,16,385],38,38,16)
      turn('trim',[-43,9,385],[92,19,385],19,19,16)
      turn('steel',[71,15,385],[115,17,385],29,29,16)
      pipe(8,[-161,131,413],[-111,72,439],[-7,62,446],[101,119,424])
    }
    // Each carousel slopes down into its own rear truck, keeping its
    // upper surface clear of the other tube's aft depression arc. The
    // exposed magazine mouth faces the return claws up the centreline.
    cast('steel',[-562,41,179,76,311],[-478,32,226,154,324],[-243,46,205,139,349],[-135,87,168,74,373])
    const cy=(x:number)=>149+(x+550)*.329
    const axis=(x:number):Point=>[x,cy(x),318]
    turn('steel',axis(-551),axis(-286),99,116,26)
    turn('recess',axis(-550),axis(-568),96,91,24)
    turn('armor',axis(-563),axis(-575),83,78,22)
    turn('steel',axis(-573),axis(-582),62,58,22)
    turn('recess',axis(-581),axis(-587),49,48,20)
    // The forward roller cage, outer guide and aft compression band
    // are accessible without removing the armored hood over the centre.
    for(const x of [-545,-323]){
      const r=x===-545?109:140
      turn('recess',axis(x),axis(x+23),r,r,26)
      turn('steel',axis(x+3),axis(x+20),r+4,r+4,26)
      if(!far)turn('armor',axis(x+7),axis(x+13),r+6,r+6,26)
    }
    cast('armor',[-562,82,184,39,402],[-494,87,251,77,463],
      [-257,94,249,92,478],[-169,96,223,43,424])
    sheet('steel',26,[-538,344,491,238,176],[-403,371,563,306,252],
      [-281,364,567,300,254],[-176,356,503,252,214])
    sheet('armor',22,[-535,379,488,236,181],[-446,372,535,304,237],[-351,366,565,328,259])
    sheet('armor',21,[-346,377,565,324,259],[-246,371,547,302,257],[-171,367,501,244,213])
    // Split doors meet on a scarf joint. Stagger the starboard door
    // to make room for the handwheel on the port feed distributor.
    const end=s===1?-349:-389
    cast('steel',[-526,163,262,77,316],[-427,201,312,112,314],[end,231,cy(end)+133,98,319])
    sheet('armor',18,[-523,247,377,251,264],[-438,221,376,299,305],
      [end-24,224,395,cy(end)+132,cy(end)+126],[end,249,383,cy(end)+145,cy(end)+133])
    sheet('steel',21,[-529,184,257,208,258],[-440,139,231,221,310],
      [end-27,158,233,243,cy(end)+136],[end,197,257,261,cy(end)+138])
    // The inclined loading ramp terminates under twin hoods at the
    // front of the truck rather than leaving the cylinders freestanding.
    cast('steel',[-306,195,332,86,319],[-273,190,327,117,304],
      [-237,146,301,127,287],[-185,136,226,72,298])
    sheet('armor',17,[-299,227,385,352,355],[-264,192,415,333,308],
      [-232,198,386,300,283],[-209,226,368,278,258])
    sheet('steel',16,[-445,112,153,251,262],[-396,93,151,262,269],
      [-326,91,166,248,258],[-238,117,198,229,262])
    if(s===1){
      // Shielded air intake above the hydraulic gearbox.
      sheet('recess',17,[-471,247,368,288,298],[-394,249,365,330,327])
      if(!far)for(let j=0;j<8;j++){
        const x=-462+j*9
        turn('steel',[x,302+j*4,251],[x,304+j*4,361],5,5,8)
      }
    }else{
      turn('steel',[-446,279,311],[-446,315,311],56,54,20)
      turn('recess',[-446,313,311],[-446,324,311],47,45,20)
      turn('armor',[-446,322,311],[-446,331,311],34,31,18)
      if(!far)for(const z of [291,321])turn('steel',[-455,331,z],[-437,331,z],6,6,8)
    }
    if(far)continue
    for(let i=-2;i<=2;i++){
      const angle=i*.532,z=318+Math.sin(angle)*101
      const p=(x:number):Point=>[x,cy(x)+Math.cos(angle)*102,z]
      turn('armor',p(end-12),p(-292),24,28,12)
      turn('steel',p(-298),p(-284),28,27,10)
      turn('trim',p(-289),p(-282),13,11,8)
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,y=cy(-575)+Math.sin(a)*69,z=318+Math.cos(a)*68
      turn('steel',[-571,y,z],[-581,y-3,z],9,8,8)
    }
    turn('steel',axis(-586),axis(-596),34,32,16)
    turn('trim',axis(-595),axis(-602),17,16,8)
    for(const x of [-480,end-14]){
      const y=cy(x)
      turn('steel',[x,y+97,405],[x,y+133,371],10,10,10)
      turn('steel',[x-7,y+127,368],[x+7,y+132,368],12,12,12)
    }
    pipe(7,[-535,181,426],[-499,243,466],[-384,296,484],[-312,289,497],[-244,239,471])
    pipe(8,[-426,244,151],[-396,270,176],[-302,272,183],[-248,289,211],[-222,267,231])
    for(const x of [-214,-187]){
      turn('steel',[x,272,188],[x,232,335],12,12,10)
      turn('brass',[x,258,227],[x,255,242],14,14,10)
    }
    // Tail stop, coupling socket, stepped exhaust and guarded tail lamps.
    turn('steel',[-519,119,144],[-585,119,144],57,54,20)
    turn('recess',[-583,119,144],[-592,119,144],47,46,20)
    for(let i=0;i<5;i++)pad('steel',-595,83+16*i,144,8,6,64)
    pad('steel',-564,88,432,39,59,83)
    for(const z of [413,454]){
      turn('recess',[-582,119,z],[-588,119,z],18,18,12)
      turn('heat',[-587,119,z],[-590,119,z],10,10,10)
    }
  }
}
