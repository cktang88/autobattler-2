import type {Tooling} from './platforms.ts'
import {crawler} from './crawlers.ts'

// Leviathan, tracked siege train. The front truck carries the bearing,
// the rear truck carries the two enclosed feed drums. Each magazine feeds
// inside an armored gallery under the turntable. The upper return and
// the folding transfer claws are exposed in the waist between the trucks.
export function leviathan(h:Tooling,far:boolean){
  const tool=(s:number)=>crawler(h,far,s,6/2.754,2.7/2.754)
  const {cast,sheet,pad,turn}=tool(1)
  cast('steel',[-559,12,99,134],[-461,-59,179,211],[-168,-72,161,236],
    [-71,-67,144,194],[67,-72,149,185],[191,-61,204,267],[346,-31,117,236],[476,7,68,161])
  cast('armor',[12,34,191,174],[93,46,237,277],[244,34,239,298],
    [383,26,151,314],[466,21,85,189],[554,35,61,93])
  // A tapered recoil deck with overlapping rolls, tied to the outboard
  // bearings by a ring of inclined shear webs.
  turn('steel',[155,202,0],[155,254,0],325,293,48)
  turn('armor',[155,251,0],[155,268,0],298,279,48)
  turn('recess',[155,266,0],[155,285,0],235,235,40)
  if(!far)for(let i=0;i<24;i++){
    const a=i*Math.PI/12
    const c=Math.cos(a),s=Math.sin(a)
    turn('steel',[155+152*c,199,333*s],[155+128*c,263,283*s],13,9,6)
  }
  // The short, blunt apron between the two fenders doubles as a loading
  // inspection cover. Its rolled lower edge turns inward under the prow.
  cast('steel',[303,39,146,254],[465,-33,83,243],[534,-46,66,114],[584,-19,43,56])
  sheet('armor',34,[321,-236,236,158,158],[434,-208,208,129,129],
    [519,-141,141,99,99],[581,-62,62,49,49])
  sheet('steel',19,[333,-125,125,169,169],[416,-104,104,145,145],[481,-59,59,122,122])
  sheet('armor',13,[346,-96,96,177,177],[426,-88,88,150,150],[463,-52,52,139,139])
  if(!far){
    turn('steel',[343,175,-82],[343,175,82],12,12,14)
    for(const z of [-68,0,68])turn('trim',[343,175,z-11],[343,175,z+11],14,14,12)
    pad('steel',471,117,0,16,25,67)
    pad('recess',476,121,0,14,8,43)
    turn('steel',[578,7,-68],[578,7,68],21,21,12)
    for(const z of [-54,54])turn('trim',[578,7,z-19],[578,7,z+19],23,21,10)
  }
  // Engine room, fan tunnel and service lift between the magazine rails.
  cast('steel',[-574,14,141,131],[-487,61,206,231],[-274,41,184,196],[-126,98,147,119])
  cast('armor',[-542,93,217,98],[-454,146,257,141],[-283,134,206,109],[-195,117,139,74])
  h.grille(-.451,.256,0,.116,.209,1)
  h.grille(-.338,.236,0,.083,.181,1)
  // Removable hoist guide over the narrow transfer well, visible
  // between the cylindrical magazines from the tactical camera.
  cast('steel',[-303,133,176,98],[-239,146,211,111],[-122,133,189,106],[8,116,141,71])
  sheet('armor',18,[-227,-85,85,214,214],[-142,-102,102,203,203],[-54,-89,89,168,168])
  if(!far){
    turn('steel',[-163,201,0],[-163,218,0],61,57,20)
    turn('recess',[-163,217,0],[-163,223,0],49,47,20)
    turn('steel',[-163,221,0],[-163,231,0],39,41,20)
    turn('trim',[-175,233,0],[-151,233,0],6,6,8)
    for(const side of [-1,1]){
      const z=side*95
      turn('steel',[-239,211,z],[-126,201,z],11,11,10)
      turn('steel',[-126,201,z],[-46,167,z],10,10,10)
    }
  }
  for(const s of [-1,1]){
    const {cast,sheet,pad,turn,bolt,pipe}=tool(s)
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
    sheet('armor',29,[269,210,495,270,241],[326,187,487,258,219],[419,175,435,222,168])
    sheet('armor',32,[422,176,434,221,168],[474,158,381,188,151],[564,98,236,95,82])
    sheet('steel',15,[455,171,201,213,201],[505,134,174,162,150],[576,85,142,77,68])
    // Outboard clevises on the four suspension carriers. Access to
    // the idler is from the side, independent of the magazines above.
    for(const front of [true,false]){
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
    if(!far){
      // The compound visor covers two separate glass blocks and an
      // armored shutter. The live sensors sit on the turret itself.
      cast('steel',[326,213,258,58,312],[382,176,252,84,302],[426,129,201,76,283])
      cast('glass',[386,207,242,76,305],[415,174,218,74,291],[429,164,192,58,278])
      sheet('armor',12,[347,244,382,264,248],[386,224,409,259,243],[411,225,376,244,222])
      for(const z of [251,346])turn('steel',[393,239,z],[427,191,z-20],7,7,8)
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
    // The train carries two isolated carousel magazines. Reinforced end
    // rings support the spindle. The forward door leaves the transfer
    // claws visible from above. No bridge tower masks a retreating shot.
    cast('steel',[-564,81,191,51,308],[-478,32,226,154,324],[-243,46,205,139,349],[-135,87,168,74,373])
    turn('steel',[-551,233,318],[-289,233,318],126,116,32)
    turn('recess',[-550,233,318],[-575,233,318],118,107,28)
    turn('armor',[-557,233,318],[-573,233,318],91,88,22)
    turn('steel',[-571,233,318],[-582,233,318],72,67,22)
    turn('recess',[-581,233,318],[-587,233,318],54,54,20)
    for(const x of [-531,-407,-322]){
      turn('recess',[x,233,318],[x+23,233,318],142,142,32)
      turn('armor',[x+3,233,318],[x+20,233,318],145,145,32)
      if(!far)turn('steel',[x+6,233,318],[x+12,233,318],146,146,32)
    }
    cast('armor',[-566,92,223,32,406],[-493,107,299,76,466],
      [-257,94,249,92,478],[-169,96,223,43,424])
    sheet('steel',27,[-524,379,524,327,271],[-423,382,566,316,251],
      [-281,364,567,300,254],[-176,356,503,252,214])
    sheet('armor',21,[-515,379,520,335,282],[-431,399,548,321,261],[-332,381,566,313,260])
    sheet('armor',19,[-327,381,566,313,260],[-246,371,547,302,257],[-171,367,501,244,213])
    if(far)continue
    for(let i=0;i<5;i++){
      const angle=(i-2)*.533,z=318+Math.sin(angle)*103,y=233+Math.cos(angle)*101
      turn('armor',[-539,y,z],[-309,y,z],29,27,10)
      turn('steel',[-553,y,z],[-538,y,z],27,27,10)
      turn('trim',[-555,y,z],[-551,y,z],12,11,8)
    }
    for(let i=0;i<10;i++){
      const angle=i*Math.PI/5,y=233+Math.sin(angle)*93,z=318+Math.cos(angle)*93
      turn('steel',[-570,y,z],[-579,y,z],9,8,8)
    }
    turn('steel',[-590,233,318],[-600,233,318],34,32,16)
    turn('trim',[-598,233,318],[-604,233,318],17,16,8)
    for(const x of [-477,-419]){
      turn('steel',[x,273,461],[x,321,425],9,9,8)
      bolt(x,312,408)
    }
    pipe(8,[-510,258,413],[-489,281,474],[-329,281,492],[-244,221,476])
    // Tail stop, coupling socket, stepped exhaust and guarded tail lamps.
    turn('steel',[-519,119,144],[-585,119,144],57,54,20)
    turn('recess',[-583,119,144],[-592,119,144],47,46,20)
    for(let i=0;i<5;i++)pad('steel',-595,83+16*i,144,8,6,64)
    pad('steel',-566,109,394,39,52,92)
    for(const z of [371,414]){
      turn('recess',[-585,134,z],[-592,134,z],18,18,12)
      turn('heat',[-589,134,z],[-594,134,z],10,10,10)
    }
  }
}
