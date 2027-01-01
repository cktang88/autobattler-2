import {crawler} from './crawlers.ts'
import type {Rake} from './crawlers.ts'
import type {Tooling} from './platforms.ts'
import {trucks} from './chassis.ts'

// Assault spearhead. Six short drive cases fit between a low, forward
// bifurcated glacis and the two raised cooling packs. Leave a trench along
// the centreline for the rotary's jacket to depress between the cheeks.
export function warhulk(h:Tooling,far:boolean) {
  const tool=(s:number)=>crawler(h,far,s,4.56/2.9014,3.26/2.9014)
  const {cast,sheet,turn,pad}=tool(1)
  cast('steel',[-553,13,118,186],[-386,-37,171,322],[109,-61,176,329],
    [235,-74,132,271],[372,-89,31,173],[434,-93,-23,92])
  cast('armor',[-477,89,186,213],[-301,126,211,287],[88,117,216,301],[222,32,141,181])
  cast('recess',[96,132,209,98],[191,79,171,105],[282,36,97,134],[377,-22,33,132])
  // A recessed pack under the blast deflector carries the recovery line.
  sheet('steel',24,[244,-118,118,123,123],[398,-146,146,13,13])
  if(!far) {
    for(let j=0;j<8;j++) {
      const x=187+j*13,y=178-j*9.25
      sheet('steel',9,[x,-97,97,y,y],[x+8,-96,96,y-2,y-2])
    }
    turn('recess',[398,-21,-117],[398,-21,117],36,36,20)
    for(let j=-7;j<=7;j++)turn('steel',[398,-21,j*12-5],[398,-21,j*12+5],39,39,12)
    turn('steel',[427,-47,-84],[427,-47,84],16,16,16)
  }
  // A fixed circular seat captured by the six-drive bulkhead. Retain
  // the inner cable gland when the station carries the flame manifold.
  turn('steel',[-34,172,0],[-34,214,0],227,214,40)
  turn('recess',[-34,212,0],[-34,226,0],196,191,40)
  if(!far){
    turn('steel',[-34,211,0],[-34,216,0],219,219,40)
    for(let i=0;i<26;i++){
      const a=i*Math.PI/13,x=-34+Math.cos(a)*132,z=182*Math.sin(a)
      turn('steel',[x,212,z],[x,222,z],12,10,9)
    }
  }
  // Low engine spine and twin axial exhausts below the turret floor.
  cast('steel',[-584,51,181,154],[-508,36,207,195],[-349,67,191,181],[-219,78,208,134])
  cast('armor',[-553,102,196,122],[-471,112,224,131],[-333,117,209,121])
  h.grille(-.429,.222,0,.113,.181,1)
  pad('steel',-543,190,0,28,15,213)
  for(const s of [-1,1]){
    const {cast,sheet,pad,turn,bolt,pipe}=tool(s)
    // Each strake terminates at its own suspension joint. The inboard
    // cheeks overhang the contact patch while the outboard skirts fold
    // down outside the moving end connectors.
    for(const [i,[a,b,span,width]] of trucks.goliath.entries()){
      const x=a*1000,t=b*1000,z=span*1000,outer=z+width*1000
      const rear=i===0, front=i===2, cap=rear?191:front?157:201
      const c=(x+t)*.5
      cast('steel',[x-3,63,108,73,z],[x+37,41,cap-14,114,z-9],
        [t-67,39,cap-20,108,z-8],[t+3,52,97,73,z-4])
      const ridge=outer-79
      // Angled mud scrapers over the sprockets and a separate skirt.
      const leaf=(u:number,y:number,h:number,reach:number):Rake=>[u,ridge-74,outer+reach,y,h]
      sheet('armor',45,leaf(x-1,122,113,-19),leaf(x+49,cap,cap-34,12),
        leaf(t-70,cap-13,cap-46,9),leaf(t+1,118,89,-18))
      if(!front)sheet('armor',24,[x+51,z-26,z+69,cap+11,cap-7],
        [c,z-51,z+96,cap+9,cap-7],[t-55,z-35,z+88,cap-26,cap-34])
      // The blade over the leading sprocket slopes down towards the
      // scraper. The middle and rear leaves are cut to clear the adjacent
      // drive. Their hinge bar bears on the outboard end of the jackshaft.
      cast('steel',[x+4,11,83,13,outer+12],[x+58,-13,117,22,outer+25],
        [t-47,-8,108,23,outer+19],[t-4,24,72,11,outer+11])
      const offset=rear?-47:front?39:0
      const pin=c+offset
      const starts=rear?[x+6,pin+28]:front?[x+22,pin+28]:[x+6,pin+39]
      const ends=rear?[pin-29,t-23]:front?[pin-31,t-9]:[pin-31,t-11]
      for(const k of [0,1]){
        const p=starts[k],q=ends[k],rise=k===0?1:-1
        const sweep=front?-54:rear?36:-5
        const top=(u:number)=>cap-31+sweep*(u-c)/348-12*Math.abs(u-pin)/174
        const sill=(u:number)=>-17+(front?35:rear?-28:18)*(u-c)/174
        const a=p+Math.min(k===0?43:23,(q-p)/4)
        const b=q-Math.min(k===0?23:46,(q-p)/4)
        const face=outer+40
        // A single identification panel above the forward jackshaft
        // remains visible below the gun at any turret bearing.
        const enamel=front&&k===0?'team':'armor'
        cast(enamel,[p,sill(p)+52,top(p)-24,6,face-16],[a,sill(a),top(a),14,face],
          [b,sill(b)+5,top(b),16,face+5*rise],[q,sill(q)+31,top(q)-22,8,face-19])
        if(far)continue
        turn('steel',[a-5,top(a)+4,face],[b+4,top(b)+4,face],10,10,9)
        for(const u of [a,b])bolt(u,top(u)-13,face+15,5,true)
        // Replaceable ceramic appliqué on the exposed leading edge.
        if(q-p>126){
          cast('steel',[a-7,sill(a)+19,top(a)-43,4,face+13],[a+16,sill(a)+12,top(a)-30,7,face+20],
            [b-13,sill(b)+21,top(b)-30,7,face+19],[b+7,sill(b)+36,top(b)-55,3,face+13])
          cast(enamel,[a+12,sill(a)+33,top(a)-46,4,face+25],[b-16,sill(b)+39,top(b)-42,4,face+23])
        }
      }
      if(!far){
        turn('recess',[pin,67,outer-6],[pin,67,outer+45],57,53,20)
        turn('steel',[pin,67,outer+44],[pin,67,outer+57],42,39,18)
        turn('trim',[pin,67,outer+56],[pin,67,outer+61],21,19,12)
        turn('steel',[pin,67,outer+61],[pin,67,outer+68],13,12,6)
        // Two thin stay links sit across the return run, at a different
        // pitch for each wheelbase. No moving shoes penetrate the shield.
        for(const d of [-1,1]){
          const at=pin+d*39
          turn('steel',[pin+d*13,96,outer+47],[at,cap-22,outer+11],12,9,8)
          turn('armor',[at,cap-22,outer-5],[at,cap-22,outer+24],15,13,10)
        }
        pipe(8,[x+25,132,z+17],[x+82,cap-29,z+54],[t-90,cap-38,z+46],[t-24,127,z+13])
      }
    }
    // Dock for the low defensive gun. A deep stringer carries the
    // outer fork. Leave a recess inside the leading fender for the
    // burner's hot breech to turn, including at maximum depression.
    cast('steel',[64,13,162,109,289],[271,-11,164,126,299],
      [411,-24,111,101,294],[518,-29,54,57,287],[579,-37,19,29,270])
    cast('armor',[167,79,182,96,212],[299,59,152,116,241],
      [421,9,117,83,254],[556,-7,71,33,262],[609,-13,26,13,248])
    // Longitudinal knuckle rails capture the secondary arm inboard
    // of its articulation. They also protect the idler when no gun is fitted.
    cast('steel',[178,101,163,42,408],[299,125,184,54,399],
      [411,108,162,64,421],[515,81,131,38,453],[562,73,104,22,456])
    sheet('armor',22,[201,361,435,191,178],[313,354,446,194,184],
      [411,386,469,177,154],[523,431,477,133,109])
    if(!far){
      turn('recess',[356,141,437],[356,141,478],38,35,16)
      turn('steel',[356,141,478],[356,141,482],27,26,16)
      turn('trim',[356,141,482],[356,141,486],14,13,8)
      pipe(7,[257,190,408],[303,203,416],[381,188,434],[479,123,462])
    }
    // The rolled breakwater takes the direct hit. Its lower tooth hooks
    // into the return beam above the winch drum.
    sheet('steel',27,[286,119,283,158,151],[469,192,319,81,72],[585,229,297,39,24],[611,239,275,23,11])
    sheet('armor',19,[308,131,289,164,154],[481,203,318,95,72],[589,237,282,43,31])
    sheet('steel',18,[279,272,407,182,153],[384,257,375,128,125],[511,275,319,88,69])
    sheet('armor',17,[281,291,399,187,169],[371,276,363,143,131],[491,283,335,98,86])
    // A shoulder saddle wraps up at the race and out over the centre
    // bogie. The lacquer band spans the whole shoulder in a single cut.
    cast('steel',[-347,57,177,71,306],[-227,52,202,89,276],[87,103,192,147,276],[288,81,146,103,261])
    const ridge:Rake[]=[[-277,197,366,194,185],[-121,164,387,228,205],
      [76,157,422,213,183],[255,127,399,179,160],[321,138,347,155,138]]
    sheet('steel',28,...ridge)
    sheet('armor',15,[-264,202,354,206,192],[-122,165,375,239,211],[-66,168,382,242,213])
    sheet('armor',19,[-61,169,383,241,213],[78,156,412,221,198],[178,146,408,207,181])
    sheet('team',20,[181,145,409,207,181],[232,137,401,196,171])
    sheet('armor',19,[235,137,398,196,171],[306,144,343,169,152])
    cast('recess',[226,32,110,29,139],[331,5,124,29,136],[486,7,80,17,204],[569,12,52,9,223])
    // Fixed race armor tapers away from the moving lower turret.
    cast('steel',[-243,135,198,86,162],[-161,165,231,91,163],[65,166,227,69,166],[142,172,196,41,163])
    if(!far){
      // A double-ribbed spur turns the exposed upper plate into an edge
      // guard for the recovery crew. Its two end pins are visible from above.
      sheet('steel',11,[315,156,193,163,161],[476,225,251,94,86],[562,242,269,60,53])
      sheet('armor',9,[322,164,184,167,166],[474,229,243,99,93],[553,246,264,65,59])
      turn('steel',[475,82,238],[475,82,265],12,12,10)
      turn('trim',[475,82,265],[475,82,268],6,6,8)
      for(const x of [5,129]){
        bolt(x,x<10?235:214,182)
        bolt(x,x<10?207:185,389)
      }
      for(const x of [340,453]){
        bolt(x,x<400?156:102,x<400?163:222)
        bolt(x,x<400?148:92,268)
      }
      // Angled periscope with a recessed rangefinder. A removable upper
      // visor shelters the optical glass from the muzzle pressure wave.
      cast('steel',[62,181,211,43,302],[121,171,224,54,306],[166,153,191,62,298])
      cast('glass',[117,193,221,51,306],[142,181,213,56,301],[161,170,193,57,299])
      sheet('armor',10,[69,261,342,223,217],[126,249,367,232,226],[145,245,361,223,217])
      for(const z of [266,344])turn('steel',[122,219,z],[164,183,z],4,5,6)
      pipe(5,[39,205,302],[58,214,302],[78,212,302])
      // Service doors in the outer crown protect the final-drive motor.
      pad('recess',-116,215,337,108,8,88)
      for(let j=0;j<8;j++)pad('steel',-162+j*13,222,337,6,8,76)
      pad('steel',-115,227,337,109,7,7)
      for(const x of [-177,-52])for(const z of [292,378]){
        pad('steel',x,210,z,15,17,24)
        bolt(x,226,z,4)
      }
      // An eye and replaceable hardened tip close off each spar.
      turn('steel',[422,-19,92],[422,-19,171],43,48,16)
      turn('trim',[425,-21,151],[425,-21,178],22,21,12)
      turn('steel',[425,-21,176],[425,-21,183],14,13,8)
      cast('steel',[540,1,68,16,281],[565,-12,54,29,274],[601,-15,32,19,253])
      for(const z of [244,269]){
        turn('steel',[576,28,z],[597,29,z],15,13,10)
        turn('glass',[596,30,z],[601,30,z],11,10,10)
        turn('light',[600,30,z],[604,30,z],6,5,8)
      }
    }
    // A pair of canted radiator cassettes. The duct narrows towards the
    // turret to keep clear of the return run of the articulated feed belt.
    // Recess the extraction handles below the rotary's rearward sweep.
    cast('steel',[-566,101,178,76,322],[-501,81,203,132,342],
      [-405,73,198,137,343],[-307,102,194,96,336],[-222,91,173,51,353])
    cast('armor',[-548,93,183,37,443],[-493,113,204,66,451],
      [-395,113,212,59,458],[-298,118,193,46,434],[-242,109,158,19,404])
    const duct=(tag:'armor'|'steel'|'recess',u:number,v:number,l:number,r:number,b:number,t:number)=>{
      const edge=(f:number):Rake=>{
        const x=-517+f*212,top=223-23*f
        return [x,188+f*62+l*(290-f*67),188+f*62+r*(290-f*67),top+t,top+t-12*(r-l)]
      }
      sheet(tag,t-b,edge(u),edge(v))
    }
    duct('steel',0,1,0,1,-69,0)
    duct('recess',.04,.96,.046,.954,-32,4)
    duct('armor',-.03,.055,-.021,1.021,-49,24)
    duct('armor',.951,1.032,-.021,1.021,-52,17)
    for(const z of [.011,.989])duct('armor',.048,.956,z-.039,z+.039,-31,18)
    // Upright cheek webs bolt the cassettes onto the rear drive bed.
    cast('steel',[-535,141,216,23,419],[-481,130,209,31,473],[-379,112,202,22,477])
    cast('armor',[-527,144,202,12,449],[-476,144,203,26,499],[-401,146,191,18,476])
    turn('recess',[-546,103,229],[-587,103,229],61,68,24)
    turn('steel',[-582,103,229],[-593,103,229],72,68,20)
    turn('recess',[-592,103,229],[-598,103,229],56,52,20)
    if(far){
      for(const i of [.23,.51,.79])duct('steel',i,i+.062,.041,.959,2,16)
      continue
    }
    for(let i=0;i<16;i++)duct('steel',.065+i*.055,.089+i*.055,.052,.948,3,13)
    duct('steel',.06,.948,.484,.516,4,18)
    for(const i of [.27,.726])duct('steel',i,i+.027,.041,.959,13,21)
    // Folded locking dogs outside the hot stream and an extraction bar.
    for(const z of [242,414]){
      pad('steel',-526,209,z,21,44,24)
      turn('trim',[-538,249,z],[-535,249,z],8,8,8)
    }
    turn('steel',[-527,253,219],[-527,253,438],8,8,12)
    // Folding braces tie each radiator to the rear truck. Clevis pins
    // and the stepped strut remain visible below the supply louvres.
    for(const [x,y] of [[-518,227],[-405,212]]){
      const d=x< -500?1:-1
      turn('steel',[x,154,509],[x+41*d,y-47,498],16,15,12)
      turn('trim',[x+39*d,y-52,498],[x+57*d,y-13,479],10,9,12)
      turn('steel',[x+56*d,y-16,455],[x+56*d,y-16,493],19,19,12)
      turn('trim',[x+56*d,y-16,491],[x+56*d,y-16,497],9,9,8)
      turn('steel',[x,157,479],[x,157,522],21,18,12)
    }
    pipe(8,[-519,121,493],[-486,183,518],[-365,166,496],[-303,111,459])
    cast('steel',[-567,103,196,33,127],[-509,97,214,54,143],[-451,101,118,31,163])
    for(const z of [51,97]){
      turn('steel',[-574,154,z],[-598,154,z],23,22,12)
      turn('glass',[-597,154,z],[-602,154,z],15,16,12)
      turn('heat',[-601,154,z],[-604,154,z],9,8,10)
    }
    turn('recess',[-375,187,173],[-375,215,173],26,23,16)
    turn('steel',[-375,215,173],[-375,254,173],17,11,12)
    turn('steel',[-375,244,173],[-381,301,173],3,2,6)
  }
}

// The bow-fed flame projector uses the former turret well as a vertical
// heat exchanger. Two pressurized supply vessels sit in separate armored
// saddles. The delivery lines terminate on the forward knuckle rails.
export function warhulkFeed(h:Tooling,far:boolean){
  const tool=(s:number)=>crawler(h,far,s,4.56/2.9014,3.26/2.9014)
  const {cast}=tool(1)
  cast('steel',[-374,121,202,82],[-243,123,272,194],[77,152,274,188],[273,116,195,96])
  cast('armor',[-321,182,262,51],[-239,191,345,84],[79,212,332,69],[264,148,216,39])
  h.grille(-.153,.342,0,.122,.108,1)
  h.grille(-.013,.337,0,.099,.101,1)
  for(const s of [-1,1]){
    const {cast,pad,turn,sheet,bolt,pipe}=tool(s)
    // Recessed pressure vessels sit in a pair of welded cradles. Keep
    // the service gap and the high side of the return visible from above.
    turn('steel',[-301,282,142],[125,282,142],71,70,24)
    cast('armor',[-298,264,332,39,151],[-275,271,361,55,162],
      [-154,275,365,53,172],[-123,278,344,33,182])
    cast('armor',[-71,275,343,37,181],[-32,276,363,58,167],
      [95,272,352,51,173],[144,221,298,29,167])
    sheet('team',18,[-286,115,188,352,345],[-259,107,210,367,354])
    if(!far){
      for(const x of [-251,-182,-21,63]){
        pad('steel',x,352,166,18,14,87)
        bolt(x,361,135,6)
        bolt(x,361,197,6)
      }
      pipe(8,[-294,326,108],[-231,348,94],[-54,347,89],[79,329,96],[141,297,128])
      turn('steel',[117,246,154],[141,313,148],43,35,26)
      turn('trim',[141,313,148],[144,322,148],31,32,20)
      turn('steel',[144,322,148],[146,331,148],24,19,16)
      pipe(14,[146,317,154],[181,309,189],[232,247,257],[283,221,351])
    }
    turn('steel',[-316,282,142],[168,282,142],59,58,24)
    for(const x of [-256,-95,53]){
      turn('armor',[x,282,142],[x+34,282,142],76,74,20)
      if(far)continue
      turn('trim',[x+21,282,142],[x+25,282,142],77,76,18)
      pad('steel',x+16,321,90,19,26,27)
      bolt(x+16,346,93)
    }
    turn('steel',[-310,282,142],[-337,282,142],61,42,20)
    turn('trim',[-337,282,142],[-347,282,142],28,26,12)
    // Slotted shield above the valve with separate rear access panel.
    cast('steel',[-274,205,274,36,218],[-164,187,317,61,239],
      [93,198,302,61,238],[177,158,278,48,198],[256,147,226,24,171])
    sheet('armor',26,[-272,191,235,313,281],[-174,174,295,344,312],[-75,176,298,338,298])
    sheet('armor',25,[-69,176,298,337,297],[86,169,275,321,291],[188,104,235,298,272])
    sheet('team',17,[67,168,286,333,305],[108,151,287,324,295])
    if(far)continue
    for(const z of [113,155]){
      turn('steel',[139,271,z],[171,271,z],18,22,12)
      turn('brass',[168,271,z],[178,271,z],21,19,8)
      pipe(12,[175,271,z],[208,253,z+45],[261,205,z+144],[309,171,z+247])
      const x=z===113?-217:-124
      bolt(x,322,261,6)
    }
    // Small spring-loaded pressure relief cap on the inboard valve bank.
    turn('steel',[95,263,24],[95,329,24],26,26,16)
    turn('trim',[95,323,24],[95,332,24],29,26,16)
    turn('recess',[95,329,24],[95,335,24],20,19,16)
  }
}
