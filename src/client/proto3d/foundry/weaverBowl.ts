import type { Group } from 'three'
import { forge } from './walkingPress.ts'
import { hinge } from './actuator.ts'

// The roller path is circular. Four forged corner buttresses take the
// overturning load from the rollers out into the hip shafts. Keep the
// service spaces open between them and below the revolving top plates.
export function weaverBowl(far:boolean){
  const core=forge(far,1),{turn}=core
  turn('recess',[26,123,0],[26,214,0],142,162,40)
  if(!far)turn('steel',[26,209,0],[26,238,0],161,173,40)
  turn('recess',[26,236,0],[26,259,0],169,152,40)
  turn('steel',[26,253,0],[26,263,0],151,148,36)
  const group=core.finish()
  for(const s of [-1,1]){
    const f=forge(far,s),{cast,sheet,turn,pipe}=f
    if(!far)cast('steel',[-154,116,184,31,136],[-104,137,214,51,159],
      [-62,167,239,47,157],[22,173,238,38,169],
      [116,148,229,43,171],[175,107,187,47,147],[218,88,138,34,111])
    // The leading web flares toward the leg. The trailing web is
    // relieved for the radiator bank that lives behind that shoulder.
    sheet('armor',26,[-161,54,153,211,174],[-112,65,198,239,196],
      [-68,109,222,248,194],[-35,155,225,239,183])
    sheet('armor',27,[84,160,219,249,192],[123,128,238,242,166],
      [159,98,233,237,143],[198,89,211,191,122],[233,111,179,143,87])
    sheet('steel',28,[-58,152,229,231,189],[-14,151,246,242,179],
      [49,150,251,246,183],[92,144,221,236,166])
    sheet('recess',14,[-42,161,216,241,211],[-11,168,232,244,192],
      [41,172,234,245,200],[91,162,219,241,191])
    if(!far)turn('steel',[-58,229,179],[100,227,178],13,14,16)
    if(!far)turn('steel',[-71,186,227],[94,172,228],13,17,16)
    if(!far)pipe(7,[-157,162,172],[-102,171,206],[-49,164,232],
      [75,149,238],[142,133,229],[202,110,196])
    if(!far){
      turn('brass',[-61,228,187],[92,227,188],6,6,14)
      turn('steel',[-43,193,216],[88,185,224],7,7,14)
      for(let i=0;i<5;i++){
        const x=-38+25*i
        const shutter=forge(false,s)
        shutter.sheet('steel',8,[x,168,225,247,205],[x+13,172,233,249,203],
          [x+22,172,228,240,194])
        shutter.turn('steel',[x+4,242,188],[x+6,204,224],4,5,10)
        group.add(hinge(shutter.finish(),'load','yz',.239,.182*s,-.49*s))
      }
      for(const [x,y,z] of [[-112,231,98],[-73,226,154],[127,215,163],[158,211,127]]){
        f.bolt(x,y,z,5)
      }
      f.piston([131,167,226],[207,102,188],8)
      f.piston([-166,124,173],[-94,191,208],9)
      // An exposed locking dog catches below the roller path.
      f.panel('steel',226,12,[[86,155],[111,145],[137,153],[128,174],[99,190],[89,186]])
      f.bolt(108,168,237,7,true)
    }
    group.add(f.finish())
  }
  return group
}

// These plates are bolted to the rotating cradle, above the narrow
// seal line. The gap at the front remains open for full depression.
export function weaverApron(g:Group,far:boolean,span:number){
  for(const s of [-1,1]){
    const f=forge(far,s),{sheet,cast,turn}=f
    const z=span||26,ear=span+95
    // A continuous shoe bridges the roller path. Its lower edge wraps
    // down in front of the ring outside the travel of the cooling fins.
    cast('steel',[-183,23,52,19,51],[-132,9,74,53,84],[-71,6,74,42,119],
      [39,10,64,42,116],[124,14,59,37,101+span*.43],[171,5,76,41,z+34],
      [217,9,78,36,z+47],[248,14,74,24,ear-24],[276,46,86,14,ear-5])
    sheet('armor',21,[-189,27,71,64,33],[-139,65,126,83,44],
      [-84,97,161,74,24],[-49,114,165,58,18])
    sheet('armor',19,[-42,98,166,61,20],[19,105,169,78,36],
      [89,87+span*.2,167+span*.14,78,35],
      [156,z+7,z+81,82,29],[207,z+14,z+85,77,19])
    // Two diagonal ribs return from the trunnion, with an inspection
    // slit between the lower channel and the overlap of the side armor.
    cast('steel',[151,14,52,13,z+62],[224,15,55,17,ear-1],
      [263,24,72,17,ear+7],[303,82,115,14,ear+12],[333,128,157,8,ear+5])
    sheet('armor',19,[196,z+29,z+91,33,52],[226,ear-40,ear+13,29,45],
      [250,ear-16,ear+25,31,47],[278,ear-11,ear+26,53,68],
      [313,ear-10,ear+17,87,105],[329,ear-5,ear+17,128,137])
    // Feed and return have to run on the inside faces of both ears.
    // The tear-shaped guide rail remains clear of a pitched receiver.
    cast('armor',[156,15,41,27,z-4],[214,13,55,27,z+18],
      [237,25,64,26,ear-45],[263,57,76,13,ear-23])
    if(!far){
      turn('trim',[158,26,z+8],[233,32,ear-51],8,10,14)
      turn('steel',[227,32,ear-51],[269,68,ear-21],12,9,12)
      turn('steel',[-119,52,126],[-61,50,153],11,10,16)
      f.pipe(6,[-143,46,101],[-111,46,139],[-65,34,162],[-18,33,166],[59,47,154])
      f.pipe(5,[72,39,155],[122,33,z+82],[195,33,z+82],[236,38,ear+20],
        [268,54,ear+24],[293,73,ear+22])
      f.piston([163,31,ear-34],[252,51,ear-7],10)
      f.rod('steel',[63,61,115],[84,72,115],12,11)
      f.bolt(69,74,115,6)
      f.bolt(-132,66,99,5)
      f.bolt(201,35,z+78,5)
      f.bolt(266,53,ear+14,5)
    }
    g.add(f.finish())
  }
}

// The fixed top of the ranging head has a central lifting beam and
// separate windows looking forward and down into the firing corridor.
export function weaverProw(g:Group,far:boolean){
  const bridge=forge(far,1)
  bridge.cast('steel',[221,99,171,42],[284,52,148,71],[344,26,107,58],[410,9,58,34])
  if(!far)bridge.cast('recess',[238,123,169,31],[286,98,152,55],[368,37,96,45],[419,15,53,26])
  bridge.cast('armor',[237,155,182,24],[287,137,171,42],[333,112,139,29],[356,101,114,21])
  if(!far)bridge.turn('steel',[331,57,-53],[331,57,53],32,29,21)
  bridge.optic(401,43,0,24,'light')
  if(!far){
    bridge.optic(392,19,28,12)
    bridge.optic(392,19,-28,12)
    bridge.cast('armor',[372,69,88,39],[392,61,82,33],[418,62,69,17])
    bridge.cast('team',[271,158,179,36],[297,149,172,37],[322,130,154,31])
  }
  g.add(bridge.finish())
  for(const s of [-1,1]){
    const f=forge(far,s),{sheet}=f
    sheet('steel',33,[185,61,223,205,134],[234,51,218,173,93],
      [325,41,166,109,46],[392,36,141,61,31],[441,41,82,9,6])
    sheet('armor',19,[161,54,109,232,193],[197,46,135,217,174],
      [248,13,111,189,141],[306,27,82,150,117],[368,35,56,100,86])
    sheet('armor',24,[201,143,227,159,132],[248,119,216,149,99],
      [329,97,177,105,61],[395,67,141,69,30],[443,32,86,27,8])
    sheet('team',9,[259,127,215,142,101],[292,115,198,125,85],[313,114,184,108,69])
    if(!far)f.pipe(7,[214,165,137],[277,121,106],[353,77,68],[400,35,54])
    if(!far){
      f.turn('steel',[196,176,149],[288,113,113],7,8,13)
      f.turn('steel',[332,88,137],[374,60,112],6,6,12)
      f.rod('brass',[351,79,136],[371,65,124],4,4,10)
      f.bolt(223,180,88,5)
      f.bolt(338,92,118,6)
      f.bolt(409,38,83,5)
      f.piston([381,32,134],[436,10,65],8)
    }
    g.add(f.finish())
  }
}
