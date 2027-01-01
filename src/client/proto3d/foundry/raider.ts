import type {Leg} from './lightDrive.ts'
import * as T from 'three'
import {mill} from './heavywalker.ts'
import type {Die} from './bipedShell.ts'

// A sprint frame. Two ram-air coolers are swept aft of the open gun
// forks. Their armoured inboard webs form a V around the optical sled.
export function raider({sides,far}:Die){
  const {stock,optic,rod,vent}=sides()
  stock('steel',[[-292,113,244,79],[-211,63,307,144],[-58,48,332,174],[66,27,312,146],[198,57,189,88]],.22)
  // Battery spine, trunk and exchanger lid down the centre of the back.
  stock('recess',[[-367,169,247,73],[-328,119,293,108],[-160,107,341,118],[-56,172,322,102]])
  stock('steel',[[-364,196,262,68],[-326,211,318,107],[-199,258,367,112],[-97,278,381,84],[-56,304,366,57]])
  stock('steel',[[-309,295,329,61],[-201,336,373,62],[-122,345,376,59]],.14)
  vent(-165,375,0,73,100)
  if(!far){
    stock('armor',[[-359,145,182,74],[-335,92,172,111],[-249,94,185,133]])
    for(let i=0;i<5;i++){
      const x=-298+i*17,y=329+i*7
      stock('steel',[[x,y-5,y+6,53],[x+7,y-7,y+3,53]],.13)
    }
  }
  // The low, dark rangefinder projects through the V at the front.
  // Stagger the two optical paths behind separate canted sunshades.
  stock('recess',[[-87,115,324,107],[49,107,329,128],[183,84,297,114],[295,105,245,91],[338,151,230,71]],.2)
  stock('steel',[[93,116,213,81],[223,82,152,81],[321,110,142,82],[379,151,162,47]],.12)
  stock('steel',[[-108,254,358,69],[-11,236,368,108],[79,232,342,119],[201,209,306,87],[258,146,228,74]],.14)
  stock('recess',[[-93,311,359,51],[-29,309,385,56],[56,307,361,64],[194,271,299,39]],.09)
  stock('steel',[[-65,353,383,38],[11,337,391,43],[36,336,379,39]],.13)
  rod('steel',[-24,353,0],[-24,395,0],41,35)
  if(!far){
    rod('trim',[-24,392,0],[-24,399,0],29,26,18)
    rod('recess',[-24,397,0],[-24,405,0],19)
    stock('glass',[[38,352,378,34],[131,313,334,31],[176,296,315,22]],.12)
    stock('steel',[[89,341,357,38],[98,335,355,37]],.1)
  }
  optic(375,210,39,45)
  optic(332,208,-56,30,'light')
  if(!far)optic(340,164,-53,12,'glass')
  for(const s of [-1,1]){
    const {stock,rod,panel,lathe,optic}=sides(s)
    stock('recess',[[-222,96,261,46,150],[-83,66,326,75,186],[94,47,298,94,169],[248,77,181,29,102]],.21)
    stock('steel',[[-161,82,223,47,157],[33,24,223,97,150],[165,39,159,74,129],[249,94,123,32,101]],.22)
    // Forward sloping armour in two scarf-jointed leaves. Inboard
    // edges wrap underneath the sight, outboard edges brace the forks.
    stock('armor',[[-172,126,292,39,194],[-111,148,335,56,187],[-42,131,361,68,192],[21,114,357,53,190]],.15)
    stock('armor',[[31,101,354,59,184],[87,77,332,75,183],[136,62,294,68,172],[235,75,199,44,132],[277,110,155,19,99]],.19)
    // A raked, flush clamp and short external rail hold each lens
    // barrel. The side bridge is cut away below both windows.
    const nose=s>0?368:326, lens=s>0?42:55, diam=s>0?51:36
    lathe('recess',207,lens,[[146,diam+18],[221,diam+9],[nose-11,diam+9]],far?8:16)
    stock('steel',[[54,310,354,43,71],[137,276,344,51,75],[243,243,304,56,66],[nose+39,241,268,diam*.95,lens]],.12)
    stock('armor',[[43,318,356,21,99],[167,273,338,19,112],[255,235,298,14,111],[nose+25,206,268,10,lens+diam]],.13)
    stock('steel',[[279,142,207,12,91],[nose-12,139,182,19,lens+diam],[nose+29,161,185,10,lens+diam-5]],.13)
    if(!far){
      lathe('steel',207,lens,[[nose-49,diam+9],[nose-32,diam+13],[nose-23,diam+11]],18)
      rod('steel',[99,332,90],[197,300,107],11)
      rod('trim',[191,302,106],[284,270,108],6)
      rod('steel',[269,274,108],[302,263,107],10)
      // Rolled lips over the two optical hoods protect a recessed
      // de-icing strip. Their aft clips engage the breech of each lens.
      stock('armor',[[86,336,355,23,78],[145,324,349,31,74],[227,300,321,24,64],[274,288,298,13,lens+9]],.14)
      stock('steel',[[105,348,358,11,78],[169,336,346,17,73],[238,311,319,11,64]],.13)
      rod('trim',[163,340,68],[175,336,79],4,4,8)
      stock('steel',[[nose-54,271,280,diam*.69,lens],[nose-41,269,282,diam*.78,lens]],.14)
    }
    // Shoulder slats bridge the forward air intakes. Each top edge
    // turns down beside the angled cut in the cheek.
    stock('recess',[[204,149,227,29,141],[238,125,193,31,131],[266,124,163,14,110]],.08)
    stock('armor',[[213,116,169,42,140],[240,122,151,38,129],[281,111,130,18,110]],.06)
    stock('steel',[[16,174,268,96,235],[63,178,288,102,247],[113,212,300,97,273],[169,237,282,66,298]],.15)
    if(!far){
      for(let j=0;j<3;j++){
        const x=214+10*j,y=220-10*j,z=141-4*j
        stock('steel',[[x,y-14,y+3,25,z],[x+6,y-6,y,22,z-3]],.08)
      }
      stock('steel',[[67,129,174,14,242],[129,84,133,17,235],[206,86,113,10,175],[235,107,129,6,153]],.1)
      rod('steel',[6,141,226],[95,88,240],14,11)
      rod('trim',[94,89,240],[127,79,232],7)
      for(const x of [51,198]){
        const y=x===51?296:153,z=x===51?249:191
        rod('steel',[x,y,z-10],[x,y,z+3],12)
        rod('trim',[x,y,z+3],[x,y,z+6],7,7,6)
      }
    }
    // A transverse actuator carries the open chin fork. The drive drum,
    // upper clevis and outer locking ring share one shaft, visible in the
    // gap between the sloping intake and the fork.
    stock('steel',[[-304,191,261,42,234],[-221,163,312,67,245],
      [-81,133,339,88,267],[7,149,318,76,295],[103,222,293,49,291]],.21)
    rod('steel',[64,266,201],[64,266,435],77,82,far?9:26)
    rod('steel',[64,266,426],[64,266,456],78,67,far?9:26)
    if(!far){
      rod('recess',[64,266,343],[64,266,441],84,82,26)
      rod('recess',[64,266,454],[64,266,461],55,52,26)
      rod('steel',[64,266,457],[64,266,467],42,37,22)
    }
    // Swept coolant pack. The narrow, turned exhaust and exposed return
    // line follow the spine, leaving a notch inside each shoulder in plan.
    if(far)rod('steel',[-462,244,273],[-212,244,273],47,56,7)
    else{
      lathe('steel',244,273,[[-451,48],[-417,54],[-326,57],[-238,61],[-113,56]],20)
      lathe('recess',244,273,[[-462,37],[-446,48],[-417,53]],20)
    }
    stock('recess',[[-392,221,303,44,306],[-283,188,353,81,322],
      [-161,177,368,85,350],[-48,171,344,83,364],[16,218,294,64,374]],.23)
    stock('steel',[[-379,201,272,25,364],[-267,173,298,42,386],
      [-157,161,301,48,407],[-59,162,266,31,421],[3,204,247,18,421]],.22)
    // The plate breaks on the diagonal at the heat exchanger. The
    // exposed slats and peripheral ribs stay substantial in the distant rig.
    // Carry the recognition colour over the aft cooler lid and down
    // the outer access flap. Keep the vents and hinge frame bare.
    stock('team',[[-419,263,288,32,307],[-372,234,334,57,321],
      [-323,246,367,69,338],[-263,258,360,61,354]],.17)
    stock(far?'team':'steel',[[-328,298,354,53,341],[-232,302,383,78,356],
      [-143,316,396,81,356],[-72,283,359,78,371]],.16)
    stock('recess',[[-275,346,363,46,357],[-163,362,399,58,358],[-117,357,384,52,361]],.14)
    if(!far)for(let j=0;j<6;j++){
      const x=-263+j*20,y=375+(x+263)*.238,z=351+(x+263)*.064
      stock('steel',[[x,y-14,y+1,46,z],[x+11,y-6,y+10,44,z+3]],.18)
    }
    stock('armor',[[-268,321,368,14,415],[-171,288,409,23,432],
      [-93,261,382,26,438],[-31,243,291,12,448]],.14)
    stock('armor',[[-298,304,365,12,289],[-164,311,412,21,281],
      [-97,264,391,16,286],[-39,281,355,11,298]],.13)
    // A small overhead hood shields the rotary drive. Its nose stops
    // behind the rising breech, leaving the gun and both forks readable.
    stock('steel',[[-138,267,383,58,353],[-109,283,403,73,356],
      [-51,307,414,96,356],[39,301,382,85,357],[154,286,317,51,355]],.15)
    // At formation scale the narrow band below is smaller than a pixel.
    // Carry it across its parent shoulder plate, either side of the bore.
    stock(far?'team':'armor',[[-114,343,411,68,349],[-63,317,431,88,352],
      [23,326,404,84,362],[82,301,373,75,369],[143,283,331,58,363],[167,289,303,33,356]],.16)
    stock('team',[[-53,324,431,91,352],[-23,331,423,92,356],[1,330,416,89,361]],.15)
    panel('steel',435,15,[[-138,217],[-95,184],[-54,187],[5,218],[10,294],[-48,358],[-113,337]])
    panel('team',449,12,[[-131,225],[-89,194],[-62,196],[-11,223],[-23,288],[-58,319],[-125,316]])
    // A guarded designator replaces the port inspection hatch. Its
    // objective faces forward and stays visible above the elbow.
    if(s<0){
      stock('steel',[[2,380,410,38,366],[56,359,428,51,368],[127,324,398,41,368],[154,321,381,34,368]],.21)
      stock('armor',[[19,397,424,39,361],[64,390,432,53,368],[143,375,403,45,369],[179,374,384,30,367]],.13)
      rod('steel',[94,351,368],[158,355,368],33,31,far?7:16)
      optic(161,355,367,21,'light')
    }else if(!far){
      stock('steel',[[13,389,409,49,361],[83,357,379,47,369],[131,322,340,38,368]],.11)
      stock('armor',[[19,401,412,40,361],[88,359,375,40,369],[123,337,348,30,368]],.09)
    }
    if(far)continue
    rod('trim',[64,266,465],[64,266,471],26,23,20)
    rod('recess',[64,266,469],[64,266,473],15,12,8)
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4,x=64+61*Math.cos(a),y=266+61*Math.sin(a)
      rod('trim',[x,y,452],[x,y,459],4,4,6)
    }
    // An armored return loop joins the rear cooler to the rotor housing.
    // The clamps land on the seam of the split lower casting.
    rod('recess',[-389,228,353],[-274,181,401],15,17)
    rod('steel',[-288,187,396],[-245,171,412],20,19)
    rod('trim',[-248,172,411],[-151,171,442],12,12)
    rod('steel',[-165,171,438],[-124,183,451],17,16)
    rod('recess',[-128,182,450],[-68,209,442],14,14)
    panel('recess',460,5,[[-117,237],[-91,213],[-69,213],[-37,234],[-47,289],[-111,292]])
    for(let j=0;j<4;j++){
      const x=-105+j*15
      panel('steel',465,6,[[x,235],[x+7,232],[x+3,279],[x-4,280]])
    }
    for(const z of [316,411]){
      rod('steel',[-87,393,z],[-61,427,z+1],7)
      rod('trim',[24,402,z],[28,411,z],4,4,6)
    }
    for(const x of [-418,-397,-344]){
      lathe('steel',244,273,[[x-5,53],[x+2,59],[x+9,57]],16)
    }
    if(s>0){
      rod('steel',[-237,297,281],[-243,394,269],19,16,15)
      rod('recess',[-243,388,269],[-252,413,268],12,10)
      rod('steel',[-252,413,268],[-312,496,259],5,2,7)
    }
  }
}

// Two cast clevis blades run outside the receiver. The pins terminate
// at the trunnions so the recoil slide has a clear path between them.
export function raiderCradle(length:number,width:number,height:number,paired:boolean,far:boolean){
  const group=new T.Group()
  const pin=new T.Vector3(.158*length,.113*height,-.357*width)
  for(const s of paired?[-1,1]:[-1]){
    const fork=new T.Group()
    fork.position.set(pin.x,pin.y,-s*pin.z)
    fork.scale.setScalar(width)
    group.add(fork)
    const a=mill(fork,far,s)
    for(const flank of [-1,1]){
      // Upper yoke shaft at (64,266), lower pitch pin at (203,104).
      // The open triangular braces leave space for the recoiling breech.
      const z=flank*91
      a.casting('steel',[-38,-19,25,z,18],[-4,-53,43,z,25],
        [36,-87,34,z,23],[117,-174,-55,z,24],[163,-175,-98,z,21],[191,-155,-112,z,16])
      a.casting('armor',[3,-47,23,z+flank*16,13],[38,-64,26,z+flank*16,15],
        [119,-125,-58,z+flank*16,13],[150,-119,-90,z+flank*14,9])
      // The tapered stubs reach the narrow missile rail but clear a
      // full-diameter store or laser aperture at maximum toe-in.
      if(far){
        a.ram('steel',[0,0,flank*32],[0,0,flank*128],10,46,8)
        continue
      }
      a.ram('steel',[-139,162,flank*62],[-139,162,flank*113],61,57,18)
      a.ram('steel',[0,0,flank*32],[0,0,flank*65],10,44,16)
      a.ram('recess',[0,0,flank*59],[0,0,flank*116],54,52,20)
      a.ram('steel',[0,0,flank*107],[0,0,flank*128],51,43,20)
      a.ram('recess',[0,0,flank*127],[0,0,flank*132],33,34,18)
      a.ram('steel',[0,0,flank*131],[0,0,flank*137],25,19,14)
      a.ram('trim',[0,0,flank*136],[0,0,flank*139],11,9,8)
      a.ram('steel',[-208,138,z],[-134,57,z],21,18)
      a.ram('recess',[-149,72,z],[-134,56,z],21,20)
      a.ram('trim',[-136,59,z],[-72,-4,z],12)
      a.ram('steel',[-87,9,z],[-29,-13,z],17,16)
      a.pipe([[-185,142,z],[-226,82,z],[-178,16,z],[-114,-21,z],[-38,-21,z]],7)
      a.ram('steel',[-29,52,z+flank*30],[-71,102,z+flank*30],8,7)
    }
  }
  return {group,pin}
}

export function raiderLeg({thigh:a,shin:b,foot:c,length:l,far,pad}:Leg){
  // Narrow, laid-back air scoops on the thigh. The rear tendon and the
  // planetary drives remain exposed for quick replacement in the field.
  a.casting('armor',[-l+82,-15,63,5,61],[-l+138,-33,82,6,68],[-96,-39,91,6,67],[-27,-7,52,5,49])
  a.casting('steel',[-l+86,-19,28,61,14],[-127,-56,54,65,14],[-68,-37,50,61,13])
  a.casting('armor',[-l+111,-26,27,74,10],[-135,-57,51,77,10],[-81,-42,42,72,11])
  // Long shin spring under a short knee cowl. Aft cable stays between
  // its saddles when the knee closes on recovery.
  b.casting('steel',[-91,34,72,1,56],[-43,17,85,1,74],[33,27,78,0,69],[53,22,61,1,54])
  b.casting('armor',[-81,43,80,1,43],[-43,54,105,2,64],[21,39,100,3,59],[71,17,36,2,41])
  b.casting('team',[-42,89,106,25,18],[-22,89,105,25,18])
  b.casting('armor',[-l+29,-38,20,0,46],[-l+78,-61,4,3,71],[-l+133,-67,-21,6,54])
  b.casting('steel',[-l+66,-67,-48,27,28],[-133,-104,-47,38,29],[-83,-119,-61,38,23])
  b.casting('armor',[-l+91,-81,-53,36,25],[-137,-114,-76,39,31],[-86,-131,-94,38,22],[-62,-130,-117,37,13])
  pad(-41,38,144,-44)
  pad(43,43,186,51)
  c.casting('armor',[-48,35,119,47,41],[-11,17,86,36,37],[13,18,46,33,25])
  if(far)return
  a.casting('steel',[-l+113,61,79,4,50],[-l+140,74,87,4,55],[-101,84,94,5,55],[-73,63,82,6,39])
  a.casting('armor',[-l+126,61,84,5,45],[-l+147,74,93,6,49],[-117,84,99,6,45],[-93,77,88,6,39])
  a.casting('steel',[-198,-24,9,83,7],[-137,-36,28,86,5],[-112,-28,22,82,7])
  for(const y of [-177,-157,-137])a.ram('steel',[-26,y,90],[16,y,90],6,6,7)
  a.ram('recess',[41,-98,67],[42,-98,89],10)
  a.ram('trim',[42,-98,89],[42,-98,92],6,6,6)
  b.ram('steel',[-44,-59,66],[-58,-170,75],18)
  b.ram('trim',[-58,-170,75],[-65,-226,79],10)
  b.ram('steel',[-65,-226,79],[-39,-242,45],15)
  b.casting('steel',[-42,98,108,1,39],[-19,96,108,2,39],[16,97,103,2,34])
  for(const z of [-31,31])b.ram('recess',[87,12,z],[105,12,z],6,6,6)
  c.casting('armor',[-68,-122,-65,0,69],[-44,-102,-57,0,65],[-26,-69,-39,0,53])
}
