import * as T from 'three'
import {forge} from './walkingPress.ts'

type Mill=ReturnType<typeof forge>

// Make each pressure part to physical dimensions, then normalize X for
// the recoil slide and hot-crown shader. Bearings, bores and journals all
// retain their round section in side view.
function join(parent:T.Group,f:Mill,length:number){
  for(const m of [...f.finish().children]){
    if(!(m instanceof T.Mesh))continue
    m.geometry.scale(1/length,1,1)
    parent.add(m)
  }
}

function outlet(parent:T.Group,z:number){
  const m=new T.Object3D()
  m.name='muzzle'
  m.position.set(1,0,z*.001)
  parent.add(m)
}

// A compact pivoting breech keeps the rear shoulder inside the yoke at
// full elevation. The moving slide runs through its pressure-bearing nose.
function receiver(body:T.Group,far:boolean,length:number,gun:string){
  const twin=gun==='twin120'
  const core=forge(far,1),{cast,turn}=core
  cast('steel',[-217,-119,112,108],[-104,-173,147,193],[147,-169,148,194],
    [427,-114,146,173],[572,-83,116,131])
  cast('recess',[-161,73,163,129],[18,97,197,161],[293,136,199,142],
    [537,62,158,127],[732,63,117,71])
  cast('armor',[-143,113,162,107],[11,123,211,132],[193,151,231,126],
    [501,126,168,107],[707,91,144,72],[846,81,104,41])
  turn('steel',[-201,-91,-68],[-201,-91,68],41,44,17)
  if(!twin){
    turn('steel',[334,0,0],[571,0,0],181,152,23)
    turn('recess',[537,0,0],[614,0,0],164,163,27)
    turn('steel',[590,0,0],[657,0,0],171,151,29)
    if(!far)turn('trim',[613,0,0],[624,0,0],167,165,24)
  }
  join(body,core,length)
  for(const s of [-1,1]){
    const f=forge(far,s)
    f.turn('steel',[0,0,91],[0,0,239],141,122,22)
    f.cast('steel',[-94,-74,119,41,142],[184,-111,173,74,169],
      [478,-83,138,67,161],[717,-61,111,37,151],[866,-14,51,21,139])
    f.cast('armor',[77,91,158,46,159],[211,47,161,56,177],
      [494,24,142,48,168],[728,66,97,31,133])
    f.cast('steel',[109,-131,-91,42,176],[283,-144,-61,51,173],
      [613,-79,-29,44,156],[827,-57,1,33,123])
    f.turn('recess',[202,32,141],[736,28,182],47,41,21)
    f.turn('steel',[239,31,175],[729,28,202],31,26,14)
    if(!far){
      f.piston([262,-75,183],[783,-46,158],22)
      f.pipe(12,[133,74,217],[276,118,236],[542,107,211],[773,56,168])
      for(const x of [111,152,193,234,275])f.turn('steel',[x,172,113],[x+13,197,42],16,18,9)
      for(const x of [179,473])f.bolt(x,93,222,11,true)
    }
    join(body,f,length)
  }
}

function rail(slide:T.Group,far:boolean,L:number){
  const f=forge(far,1),{turn,cast}=f
  turn('steel',[517,0,0],[1119,0,0],137,114,28)
  turn('recess',[962,0,0],[1169,0,0],122,108,28)
  turn('steel',[1092,0,0],[1206,0,0],131,109,22)
  // A shielded acceleration gap remains visible through the separate
  // conducting rails. The tip is the center of the gap at the last shoe.
  cast('recess',[1161,-47,43,86],[1497,-51,42,69],[2423,-49,42,62],[2623,-43,36,48])
  cast('light',[1231,37,55,13],[1591,39,56,18],[2474,38,54,12],[2604,32,44,7])
  cast('armor',[717,81,134,68],[912,92,157,89],[1127,77,131,84],[1439,42,71,38])
  for(const x of [819,1123]){
    turn('steel',[x,0,0],[x+74,0,0],161,148,24)
    if(!far)turn('brass',[x+27,0,0],[x+43,0,0],164,161,26)
  }
  join(slide,f,L/1000)
  for(const s of [-1,1]){
    const a=forge(far,s)
    a.cast('steel',[646,-61,87,47,127],[989,-103,121,67,121],
      [1356,-99,107,48,106],[2314,-86,92,38,94],[L-131,-67,55,31,84],[L,-51,49,19,79])
    a.cast('recess',[1307,-41,56,19,151],[1744,-52,73,17,136],
      [2636,-36,54,12,108],[L-88,-31,41,9,104])
    a.cast('armor',[847,-4,77,26,149],[1223,17,128,36,147],
      [1691,36,95,28,136],[1936,38,67,14,129])
    a.cast('steel',[L-571,-61,51,23,97],[L-324,-76,89,49,104],
      [L-112,-69,85,57,109],[L,-51,49,24,88])
    a.cast('armor',[L-423,36,69,25,132],[L-191,22,96,34,133],[L-61,18,54,23,119])
    a.cast('trim',[1436,-47,43,7,59],[2374,-44,47,8,54],[L,-39,42,6,52])
    if(!far){
      a.turn('steel',[936,-41,172],[2691,-48,119],19,14,13)
      a.turn('trim',[1241,28,154],[2628,31,121],13,9,11)
      a.turn('brass',[1153,11,179],[1341,9,161],21,18,15)
      for(const x of [1374,1823,2421,2886]){
        const z=161-(x-1374)*.013
        a.turn('steel',[x,-68,z],[x+18,75,z],17,12,9)
        a.bolt(x+8,14,z+7,11,true)
      }
    }
    join(slide,a,L/1000)
  }
  outlet(slide,0)
}

function projector(slide:T.Group,far:boolean,L:number,arc:boolean){
  const c=forge(far,1),{turn,lathe}=c
  turn('steel',[478,0,0],[1374,0,0],143,129,27)
  turn('recess',[1051,0,0],[1694,0,0],134,92,24)
  turn('steel',[1411,0,0],[L-138,0,0],104,77,21)
  const count=arc?6:3
  for(let j=0;j<count;j++){
    const x=833+j*(arc?129:244),r=174-j*(arc?7:11)
    turn('steel',[x,0,0],[x+(arc?85:144),0,0],r,r-9,21)
    turn(arc?'brass':'recess',[x+53,0,0],[x+97,0,0],r-4,r-5,20)
    if(!far){
      turn('trim',[x+8,0,0],[x+23,0,0],r+3,r+3,24)
      turn('light',[x+76,0,0],[x+87,0,0],r+1,r+1,19)
    }
  }
  // The luminous throat is recessed well behind a turned return lip.
  // The exit locator is flush with the last, narrowest ring.
  const q=arc?61:78
  lathe('steel',0,0,[[L-302,q+26],[L-248,q+54],[L-177,q+46],
    [L-123,q+57],[L-48,q+47],[L,q+29],[L,q],[L-129,q-9]],far?12:32)
  turn('recess',[L-177,0,0],[L-87,0,0],q+6,q-1,27)
  turn('light',[L-94,0,0],[L-84,0,0],q-11,q-14,18)
  turn('glass',[L-86,0,0],[L-77,0,0],q-29,q-31,16)
  join(slide,c,L/1000)
  if(arc){
    for(let j=0;j<3;j++){
      const a=j*2*Math.PI/3,coil=forge(far,1)
      coil.cast('steel',[1238,93,143,74],[1556,109,224,91],[1781,126,214,69],
        [2086,119,167,53],[L-403,82,174,68],[L-89,68,101,27])
      coil.cast('armor',[1321,113,151,61],[1513,153,237,71],
        [1772,167,232,66],[2048,138,186,47])
      coil.turn('brass',[1851,145,0],[L-196,108,0],41,24,17)
      coil.turn('steel',[L-334,138,0],[L-75,101,0],42,29,19)
      if(!far){
        coil.pipe(13,[1057,122,29],[1372,216,44],[1778,216,29],[1982,165,29],[2221,151,15])
        for(let i=0;i<5;i++)coil.turn('steel',[1398+71*i,205,-73],[1413+71*i,209,71],12,13,9)
      }
      // The branch shape is reused at three clock positions, so the
      // firing center is invariant even when looking down the barrel.
      const group=coil.finish()
      group.children.forEach(m=>{if(m instanceof T.Mesh)m.geometry.scale(1000/L,1,1).rotateX(a)})
      slide.add(...group.children)
    }
  }else for(const s of [-1,1]){
    const f=forge(far,s)
    f.cast('steel',[828,-72,71,32,139],[1219,-97,127,49,178],
      [1672,-106,109,69,186],[2133,-101,81,59,171],[2528,-71,64,39,129],[L-33,-41,28,19,96])
    f.cast('armor',[1066,7,73,42,176],[1348,16,127,62,201],
      [1718,11,141,64,193],[1927,9,112,51,191],[2196,21,79,47,165])
    f.cast('armor',[1665,-97,-56,22,221],[2012,-126,-41,54,188],
      [2386,-86,-36,42,161],[L-101,-56,-12,22,124])
    f.cast('recess',[1373,-63,11,25,224],[1647,-37,62,32,241],
      [1921,-59,24,33,221],[2263,-52,4,14,202])
    f.turn('light',[1591,-19,264],[2027,-29,243],7,6,7)
    f.turn('steel',[1779,21,227],[2457,32,151],24,18,12)
    if(!far){
      for(let j=0;j<6;j++) {
        const x=1502+78*j,z=254-Math.abs(j-2)*6
        f.turn('steel',[x,-57,z],[x+41,52,z],11,11,8)
      }
      f.pipe(13,[1283,96,224],[1644,107,254],[2047,79,214],[2461,53,146])
    }
    join(slide,f,L/1000)
  }
  outlet(slide,0)
}

// Twin rifles share the azimuth and elevation bearings. Each breech has
// its own recuperator and travels along a separate rail when it fires.
function cannon(slide:T.Group,far:boolean,L:number,z:number){
  const f=forge(far,1),{lathe,turn}=f
  turn('steel',[336,0,z],[1177,0,z],89,82,24)
  turn('recess',[1104,0,z],[1329,0,z],82,79,26)
  turn('steel',[1208,0,z],[L-341,0,z],69,56,26)
  lathe('steel',0,z,[[L-501,59],[L-422,78],[L-357,77],[L-312,91],
    [L-89,89],[L-37,93],[L,81],[L,48],[L-204,46]],far?11:29)
  turn('recess',[L-232,0,z],[L-173,0,z],49,48,22)
  turn('steel',[629,0,z],[897,0,z],103,99,23)
  turn('armor',[718,0,z],[834,0,z],108,101,22)
  turn('steel',[1544,0,z],[1667,0,z],77,78,24)
  turn('recess',[1753,0,z],[1782,0,z],73,72,17)
  if(!far){
    turn('trim',[887,0,z],[923,0,z],101,97,22)
    turn('steel',[539,109,z],[1411,94,z],24,19,14)
    turn('trim',[1415,94,z],[1693,83,z],16,13,14)
    turn('steel',[1254,66,z],[1264,107,z],18,21,16)
    for(const x of [L-267,L-211,L-155]){
      for(const d of [-1,1])turn('recess',[x,-16,z+d*87],[x,17,z+d*87],14,16,10)
      turn('steel',[x-7,62,z],[x+27,67,z],32,26,13)
    }
  }
  join(slide,f,L/1000)
  outlet(slide,z)
}

export function monarchRifle(far:boolean,id:string){
  const twin=id==='twin120',railgun=id==='railgun',arc=id==='arclance'
  const L=twin?2810:railgun?3190:arc?2630:2740
  const weapon=new T.Group(),slide=new T.Group()
  weapon.userData.boreDiameter=twin?.096:railgun?.102:arc?.122:.156
  slide.name='recoil'
  weapon.add(slide)
  receiver(weapon,far,L/1000,id)
  if(twin){
    const second=new T.Group()
    second.name='second'
    weapon.add(second)
    cannon(slide,far,L,-107)
    cannon(second,far,L,107)
  }else if(railgun)rail(slide,far,L)
  else projector(slide,far,L,arc)
  return {length:L/1000,breadth:1,weapon}
}
