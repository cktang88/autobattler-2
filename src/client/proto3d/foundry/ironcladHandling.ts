import type { Group } from 'three'
import { hinge, slide } from './actuator.ts'
import { forge } from './walkingPress.ts'

// Low chevron coolers between the rear trucks. The road-speed shutters
// over the bogies are separate: these relief doors open after firing.
// The hinge is forward, so the hot exhaust is directed over the tail.
export function bridgeCoolers(hull:Group){
  for(const s of [-1,1]){
    const sill=forge(false,s),lid=forge(false,s)
    sill.cast('steel',[-2138,-21,112,123,332],[-1949,76,214,237,391],
      [-1743,136,256,297,422],[-1494,142,286,268,466],[-1304,157,282,131,488])
    sill.sheet('recess',21,[-2087,214,464,134,127],[-1932,162,647,226,217],
      [-1746,187,664,266,261],[-1483,242,657,293,287])
    for(let j=0;j<6;j++){
      const x=-1991+74*j,h=221+13*j
      sill.turn('steel',[x,h,218],[x,h-6,592+j*9],16,16,9)
      sill.turn('steel',[x-22,h-8,244],[x-22,h-11,513],9,10,8)
    }
    sill.turn('steel',[-1514,295,177],[-1514,295,698],33,31,14)
    sill.turn('trim',[-1514,295,621],[-1514,295,642],34,34,12)
    sill.pipe(19,[-1352,261,572],[-1477,287,716],[-1756,252,719],
      [-1961,184,578],[-2097,112,501])
    sill.turn('steel',[-2117,102,316],[-2189,53,316],64,56,15)
    sill.turn('recess',[-2182,59,316],[-2203,46,316],45,44,13)
    // The motor access joint sits on the raised trailing truck, well
    // outside the cooler's sweep. Keep the tie rod clear of the intake.
    sill.sheet('recess',14,[-1368,993,1255,263,261],[-1162,936,1274,305,304],
      [-917,974,1297,319,314],[-819,1038,1239,324,320])
    sill.sheet('armor',17,[-1342,1013,1182,272,271],[-1158,953,1224,316,314],
      [-903,1006,1253,329,324],[-845,1077,1216,333,331])
    sill.pipe(12,[-1293,267,1268],[-1261,296,1264],[-1109,327,1279],
      [-944,335,1298],[-910,311,1285])
    for(const [x,h] of [[-1176,313],[-992,323]]){
      sill.turn('steel',[x,h-26,1111],[x,h+11,1111],46,44,16)
      sill.turn('recess',[x,h+9,1111],[x,h+18,1111],34,31,15)
      sill.turn('steel',[x,h+16,1111],[x,h+27,1111],21,19,6)
    }
    for(const z of [234,615]){
      sill.turn('steel',[-1549,233,z],[-1514,295,z],34,29,12)
      sill.turn('steel',[-1514,295,z-22],[-1514,295,z+24],39,39,13)
    }
    lid.sheet('steel',26,[-2072,228,451,188,181],[-1964,178,576,248,237],
      [-1793,193,633,286,278],[-1558,247,601,315,309],[-1491,277,561,305,301])
    lid.sheet('armor',24,[-2026,238,432,224,211],[-1943,212,542,266,259],
      [-1778,243,603,307,299],[-1611,273,584,324,318])
    lid.sheet('steel',16,[-1919,297,428,283,276],[-1824,311,482,309,301],
      [-1667,336,454,324,321])
    lid.turn('steel',[-1827,261,224],[-1514,295,294],22,21,12)
    // Limit the far end of the door to an 80 mm opening. At full
    // reverse depression the lower autocannon passes right above it.
    hull.add(sill.finish(),hinge(lid.finish(),'vent','xy',-1.514,.295,-.143))
  }
}

// A sprung pressure piston above each transverse magazine drives its
// transfer shoe. The outer ratchet works one tooth against a fixed dog.
// The two outer guards remain fixed; the service spine opens between them.
export function transferHead(deck:Group,s:number,p:number){
  const carrier=forge(false,s),servo=forge(false,s),spine=forge(false,s)
  const x=-1116,y=497
  carrier.turn('steel',[-842,726,p-157],[-842,726,p+157],44,44,15)
  carrier.turn('recess',[-1319,770,p],[-1023,881,p],71,65,14)
  carrier.turn('steel',[-1041,877,p],[-855,755,p],63,54,12)
  carrier.turn('steel',[-983,807,p],[-1379,792,p],47,48,14)
  carrier.turn('brass',[-1365,793,p],[-1382,792,p],54,55,14)
  servo.turn('trim',[-1108,802,p],[-1451,789,p],33,33,14)
  servo.turn('steel',[-1414,790,p],[-1489,787,p],53,49,14)
  servo.turn('recess',[-1487,787,p],[-1497,786,p],39,34,14)
  servo.turn('steel',[-1493,785,p],[-1490,783,p],27,24,12)
  spine.cast('steel',[-1437,644,718,67,p],[-1191,814,901,91,p],[-983,781,878,72,p],[-797,636,714,57,p])
  spine.sheet('armor',30,[-1437,p-55,p+55,720,718],[-1328,p-112,p+112,829,831],
    [-1177,p-93,p+93,927,925],[-975,p-109,p+109,905,901],[-843,p-69,p+69,747,745])
  spine.sheet('recess',13,[-1269,p-59,p+59,877,878],[-1196,p-68,p+68,929,930],
    [-1026,p-51,p+51,917,916])
  for(let i=0;i<4;i++){
    const u=-1196+i*41
    spine.cast('steel',[u,891,930-i*3,58,p],[u+17,891,941-i*4,58,p])
  }
  const dog=forge(false,s)
  // Axle face, keyed bell crank and three bronze rollers all index
  // around the same centre, in the windows left in the fixed guard.
  dog.turn('brass',[x,y,p+388],[x,y,p+401],121,119,28)
  dog.turn('steel',[x,y,p+399],[x,y,p+432],109,87,24)
  dog.turn('recess',[x,y,p+428],[x,y,p+439],57,51,12)
  dog.panel('steel',p+399,44,[[-1334,438],[-1287,400],[-1092,463],[-1074,522],[-1137,581],[-1299,508]])
  dog.turn('steel',[-1287,453,p+427],[-1287,453,p+472],38,31,12)
  dog.turn('trim',[-1287,453,p+471],[-1287,453,p+482],17,15,9)
  for(const j of [-1,0,1]){
    const u=x-356*Math.cos(j*.287),v=y+356*Math.sin(j*.287)
    dog.turn('steel',[u,v,p-149],[u,v,p+113],39)
    dog.turn('brass',[u,v,p-118],[u,v,p+81],42)
  }
  deck.add(carrier.finish(),slide(servo.finish(),'recoil',-.153,-.006,0),
    hinge(spine.finish(),'feed','xy',-.842,.726,-.337),
    hinge(dog.finish(),'feed','xy',x*.001,y*.001,.287))
}
