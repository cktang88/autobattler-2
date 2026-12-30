import {Group} from 'three'
import {hinge,slide} from './actuator.ts'
import {siegeReturn} from './batteryHandling.ts'
import {billet,type Carving} from './outriderMill.ts'

// Width between the elevation bearings is dictated by the loading system.
// The outer drive casing moves outboard with a wider cassette.
export function siegeJaw(id:string){
  return id==='mlrs'?438:id==='barrage'?380:id==='firebomb'?326:298
}

// A dished slewing race carries a collector beneath the falling block.
// Keep the aft channel below the fall of the block. Only the forward
// stops stand proud, beyond the swept arc of the elevating loader.
function raceWell(a:Carving,port:number,rack:boolean,handling:Group) {
  const {stock,rod,far}=a
  rod('steel',[0,112,0],[0,121,0],598,598,far?16:38)
  rod('recess',[0,117,0],[0,123,0],552,549,far?16:38)
  const bed=rack?283:port-91
  for(const s of [-1,1]){
    const c=a.sides(s)
    if(far){
      c.stock('steel',[[-436,112,126,134,241],[91,110,127,211,297],[465,110,137,82,173]])
      continue
    }
    // Break the wear plate at the drain. Both halves tuck under the
    // elevation webs, then follow the rim back into the ram foot.
    c.stock('steel',[[-463,112,126,64,184],[-325,110,127,136,227],
      [21,110,127,162,256],[349,111,131,123,227],[501,113,130,37,134]],.12)
    c.stock('armor',[[-432,114,126,52,315],[-266,110,126,107,387],
      [144,109,126,128,389],[347,110,136,88,325],[482,112,140,37,206]],.15)
    c.stock('steel',[[151,121,139,37,bed],[219,118,155,52,bed],[411,118,155,49,bed],
      [485,116,148,43,bed-35],[516,115,139,18,bed-78]],.143)
    c.stock('recess',[[175,143,152,26,bed],[239,147,153,31,bed],[432,143,153,29,bed]],.12)
    c.rod('trim',[176,159,bed],[451,160,bed],14,14,14)
    for(const x of [184,446]){
      c.stock('armor',[[x-42,134,158,33,bed],[x-27,128,188,47,bed],
        [x+21,128,185,47,bed],[x+36,134,151,38,bed]],.19)
      c.rod('steel',[x,162,bed-53],[x,162,bed+54],17,17,10)
      c.rod('trim',[x,184,bed],[x,193,bed],12,11,6)
    }
    // Roller fairleads, flush in the channel of the breech drain.
    c.stock('steel',[[-458,117,127,9,54],[84,116,127,14,68],[282,119,140,18,81]],.11)
    for(const x of [230,323,396]){
      c.rod('steel',[x,126,77],[x,126,bed-48],17,17,10)
      c.rod('trim',[x,126,104],[x,126,bed-67],19,19,12)
    }
    if(rack){
      c.stock('steel',[[-671,217,325,158,bed+83],[-301,174,247,94,bed+92]])
      c.rod('steel',[-635,288,bed+92],[-291,277,bed+98],37,29)
    }
  }
  // The scoop retracts along both rails with the falling block and
  // carries the spent packing clear of the feed. Rocket pods stay open.
  if(far||rack)return
  const scoop=billet(false)
  scoop.stock('steel',[[242,148,159,bed-13],[309,148,164,bed-17],[339,148,169,bed-53]],.15)
  scoop.stock('armor',[[249,149,158,bed-89],[269,149,171,bed-94],[302,149,177,bed-106],
    [337,145,160,bed-131]],.09)
  scoop.rod('steel',[264,161,1-bed],[264,161,bed-1],11,11,12)
  for(const s of [-1,1]){
    const c=scoop.sides(s)
    c.lathe('steel',159,bed,[[231,19],[243,29],[286,27],[299,21]],14)
    c.lathe('brass',159,bed,[[252,30],[265,30]],14)
    c.rod('steel',[271,154,bed-66],[271,177,bed-66],14,13,6)
  }
  handling.add(slide(scoop.finish(),'feed',.092,0,0))
}

export function siegeTraverse(far:boolean,id:string,axis:number){
  const a=billet(far),handling=new Group()
  const port=siegeJaw(id),beam=port+220
  const rack=id==='mlrs',fast=id==='barrage'
  const n=far?16:38
  const {stock,rod}=a
  // The central well takes the breech at maximum elevation and full
  // recoil. Everything outside the race has to clear the periscopes.
  rod('steel',[0,18,0],[0,84,0],711,747,n)
  rod('armor',[0,78,0],[0,119,0],730,681,n)
  raceWell(a,port,rack,handling)
  if(!far){
    rod('trim',[0,64,0],[0,75,0],748,748,n)
    for(let i=0;i<24;i++){
      const t=i*Math.PI/12,x=635*Math.cos(t),z=635*Math.sin(t)
      rod('steel',[x,114,z],[x,134,z],15,14,6)
    }
  }
  // Separated missile pallets vent through the open tail. Tube guns
  // instead receive charges from an armoured transverse magazine.
  if(!rack){
    stock('steel',[[-1412,361,612,447],[-1308,293,748,613],[-1103,225,803,688],[-802,218,699,539]])
    stock('recess',[[-1432,437,622,387],[-1357,378,688,423]])
    stock('armor',[[-1451,455,597,309],[-1439,445,621,368],[-1412,433,645,391]])
    stock('armor',[[-1384,555,722,344],[-1192,685,842,388],[-915,655,873,370],[-792,625,795,281]])
    stock('recess',[[-810,462,734,276],[-731,488,699,242]])
    if(!far){
      for(const s of [-1,1]){
        const z=s*174
        // Lift the two existing covers over the timing gear. The
        // recuperator below each is independent of the barrel slide.
        const hatch=billet(false)
        rod('steel',[-898,827,z-126],[-898,827,z+126],21,21,13)
        rod('steel',[-1335,724,z],[-889,819,z],65,51,14)
        rod('brass',[-1287,742,z],[-1251,748,z],68,65,16)
        hatch.stock('steel',[[-1328,741,772,137,z],[-1197,804,858,140,z],[-864,834,858,108,z]])
        hatch.stock('armor',[[-1316,754,792,119,z],[-1187,848,870,121,z],[-889,853,871,91,z]])
        hatch.rod('steel',[-1355,811,s*280],[-1355,811,s*60],11)
        handling.add(hinge(hatch.finish(),'feed','xy',-.898,.827,-.51))
        for(const x of [-1377,-874])
          rod('trim',[x,716,z],[x,758,z],15,15,6)
        rod('steel',[-1467,511,z],[-1467,581,z],9)
        for(const y of [518,577])rod('trim',[-1477,y,z],[-1441,y,z],11)
      }
      rod('steel',[-1437,423,-360],[-1437,423,360],23)
      for(const z of [-208,208])rod('trim',[-1437,423,z-50],[-1437,423,z+50],28)
    }
  }
  for(const s of [-1,1]){
    const {stock,panel,lathe,rod,vent}=a.sides(s)
    const h=axis
    // Machined webs spread the load into the race at the front and
    // into the ammunition cradle at the rear. Expose the elevation ram.
    stock('steel',[[-1154,278,544,115,beam-19],[-680,229,806,161,beam-36],
      [-293,86,837,154,beam-58],[94,107,860,98,beam-120],[421,149,382,71,beam-101]])
    panel('armor',port+54,132,[[-1032,328],[-368,149],[91,229],[148,621],[167,h+41],
      [31,h+168],[-188,h+189],[-456,h+37],[-762,h+14],[-1042,620]])
    panel('steel',port+181,45,[[-502,241],[-178,169],[107,261],[34,485],
      [-128,642],[-257,726],[-372,687]])
    panel('recess',port+221,18,[[-417,299],[-174,208],[13,261],[-62,476],[-257,612],[-304,592]])
    rod('steel',[0,h,port],[0,h,beam+42],191,211,far?10:28)
    rod('recess',[0,h,beam+39],[0,h,beam+62],192,191,far?10:28)
    rod('armor',[0,h,beam+58],[0,h,beam+105],164,135,far?10:30)
    rod('steel',[0,h,beam+102],[0,h,beam+118],78,74,far?9:22)
    rod('recess',[0,h,beam+116],[0,h,beam+120],37,37,far?8:16)
    // Twin hydraulic accumulators are separate from the elevating
    // recoil rails. A coarse truss still reads under the distant LOD.
    rod('steel',[353,181,beam-41],[94,h-112,beam+69],54,64)
    rod('trim',[294,305,beam-16],[173,h-250,beam+42],66,64)
    rod('armor',[200,h-310,beam+37],[98,h-93,beam+78],82,75)
    rod('steel',[357,193,beam-148],[357,193,beam+76],69,61)
    rod('armor',[357,193,beam+63],[357,193,beam+92],37,34)
    stock('recess',[[-1260,319,697,175,beam+26],[-946,257,798,243,beam+30],
      [-627,247,779,211,beam+45],[-354,329,585,125,beam+48]])
    stock('armor',[[-1332,383,716,137,beam-12],[-1090,310,812,232,beam+53],
      [-828,273,828,242,beam+51],[-742,324,753,239,beam+52]])
    stock('armor',[[-749,301,753,209,beam+66],[-586,285,786,219,beam+56],[-386,352,660,177,beam+71],
      [-234,498,576,82,beam+71]])
    panel('steel',beam+262,43,[[-1186,433],[-1022,350],[-639,359],[-590,477],
      [-696,749],[-1028,787],[-1178,717]])
    panel('armor',beam+301,29,[[-1162,454],[-1016,388],[-723,388],[-669,458],[-747,701],
      [-1043,754],[-1145,704]])
    stock('team',[[-1097,771,817,203,beam+48],[-928,767,829,217,beam+57],
      [-880,765,835,222,beam+51]],.109)
    panel('team',beam+326,6,[[-1090,426],[-976,418],[-909,722],[-1028,739]],0)
    stock('steel',[[-836,705,831,136,beam+42],[-496,716,831,121,beam+41],[-410,668,744,106,beam+16]])
    vent(-665,831,beam+52,261,182)
    if(far)continue
    // Four compact obscurant canisters splay above the azimuth drive.
    // They remain on the turning cheek plate, outside the breech well.
    panel('steel',beam+181,98,[[-641,445],[-459,378],[-257,463],[-337,636],[-581,664]])
    for(let j=0;j<4;j++){
      const x=-574+74*j,y=591-j*27,z=beam+267
      const dx=101+11*j,dy=142-j*7,dz=36+j*5
      rod('steel',[x,y-41,z],[x+dx,y+dy,z+dz],41,42,12)
      rod('armor',[x+dx*.67,y+dy*.63,z+dz*.66],[x+dx,y+dy,z+dz],45,45,12)
      rod('recess',[x+dx,y+dy,z+dz],[x+dx+4,y+dy+5,z+dz+2],31,30,12)
    }
    // Split cheek shroud in front of the angled ram. The relief cut
    // exposes the gear quadrant and the two flexible supply lines.
    panel('armor',beam+24,42,[[-359,311],[-206,193],[-68,189],[-141,372],[-331,464]])
    panel('steel',beam+63,15,[[-308,314],[-198,239],[-128,234],[-181,335],[-288,404]])
    for(const x of [-253,-168]){
      rod('trim',[x,292,beam+73],[x,292,beam+93],15,15,6)
    }
    for(const u of [0,36]){
      rod('steel',[267,216,beam+45+u],[181,372,beam+38+u],15)
      rod('brass',[194,355,beam+37+u],[94,585,beam+31+u],11)
      rod('steel',[94,573,beam+31+u],[42,644,beam+34+u],19)
    }
    // Countersunk spindle bolts, lock ring and retaining strap.
    for(let i=0;i<8;i++){
      const angle=(i+.5)*Math.PI/4
      const x=109*Math.cos(angle),y=h+109*Math.sin(angle)
      rod('steel',[x,y,beam+98],[x,y,beam+110],16,16,8)
      rod('trim',[x,y,beam+109],[x,y,beam+115],9,9,6)
    }
    rod('trim',[0,h,beam+111],[0,h,beam+115],77,77,22)
    for(const [x,y] of [[-268,483],[-124,316]]){
      rod('armor',[x,y,port+221],[x,y,port+253],68,61,14)
      rod('steel',[x,y,port+252],[x,y,port+260],44,41,14)
    }
    rod('steel',[-291,563,port+246],[-117,351,port+250],24)
    rod('brass',[-289,558,port+253],[-187,432,port+254],15)
    for(const x of [-1106,-809]){
      const z=beam+326
      rod('steel',[x,461,z],[x,628,z],10)
      for(const y of [444,627]){
        rod('steel',[x,y,z-17],[x,y,z+24],27,24,8)
        rod('trim',[x,y,z+21],[x,y,z+34],13,13,6)
      }
    }
    rod('steel',[-1240,412,beam+193],[-1103,368,beam+289],13)
    rod('steel',[-1103,368,beam+289],[-663,368,beam+299],13)
    for(const d of [-1,1]){
      const z=beam+44+132*d
      rod('steel',[-1248,758,z],[-1121,814,z],13)
      rod('steel',[-1121,814,z],[-1041,814,z],13)
      rod('trim',[-1150,810,z],[-1074,817,z],15)
    }
    // The two magazine types leave the service side open for rows of
    // cartridges or the back ends of removable sealed missile cassettes.
    const count=rack?2:fast?3:2
    for(let i=0;i<count;i++){
      const y=487+i*111
      lathe('recess',y,beam+6,[[-1359,74],[-1297,81]],12)
      lathe('steel',y,beam+6,[[-1381,43],[-1381,53],[-1351,61],[-1338,62]],16)
      lathe('recess',y,beam+6,[[-1384,34],[-1378,36]],14)
      if(!rack)lathe('brass',y,beam+6,[[-1386,19],[-1383,19]],12)
    }
  }
  // Folding panoramic sight on the command side, radio junction and
  // ranging mast opposite it. Both remain outside the recoil channel.
  const z=beam+35
  stock('steel',[[-635,719,852,104,-z],[-445,712,874,132,-z],[-257,631,790,94,-z]])
  rod('recess',[-439,812,-z],[-439,908,-z],129,132,far?9:22)
  rod('armor',[-439,889,-z],[-439,943,-z],141,123,far?10:22)
  const optic=far?a:billet(false)
  optic.stock('steel',[[-571,927,1031,67,-z],[-485,918,1094,133,-z],[-316,923,1064,115,-z]])
  optic.stock('armor',[[-581,996,1057,79,-z],[-489,1031,1113,139,-z],[-294,1039,1082,131,-z]])
  optic.optic(-313,997,-z-37,52,'light')
  if(!far){
    optic.optic(-298,1013,-z+58,27,'heat')
    optic.optic(-299,949,-z+58,18,'light')
    handling.add(hinge(optic.finish(),'idle','xz',-.439,-z*.001,-.74))
    stock('steel',[[-1163,698,833,84,z+55],[-1061,745,867,77,z+55]])
    rod('steel',[-1113,811,z+50],[-1113,922,z+50],49,41,10)
    rod('rubber',[-1113,912,z+50],[-1123,1004,z+50],30,17,10)
    rod('steel',[-1123,985,z+50],[-1207,1394,z+50],9,4,8)
    rod('steel',[-1094,854,z+51],[-1117,1076,z+51],11,6,8)
  }
  const mount=a.finish()
  if(!far){
    siegeReturn(handling,beam,rack)
    mount.add(handling)
  }
  return mount
}
