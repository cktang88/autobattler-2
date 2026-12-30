import {Group,Vector3} from 'three'
import {forge} from './walkingPress.ts'

// Direct-fire Longarms use a separate chassis from the howitzer. Build
// in thousandths of the vertical datum on *all* axes. A 3x2 footprint
// must not turn a round knee journal into an oval as the leg pitches.
const sides=[-1,1]
// Drop the shoulder boxes into the side rails and shorten the lower
// stroke by the same amount. This preserves the pad track and clears
// a depressed gun even when the opposite pair of feet is airborne.
const socketDrop=.038
const knee=new Vector3(.214,.112,0), ankle=new Vector3(.299,-.166+socketDrop,0)

function foot(far:boolean,cant:number){
  const f=forge(far,1)
  f.cast('steel',[219,-224,-208,29],[246,-218,-179,51],[303,-207,-145,56],[359,-216,-197,47])
  f.turn('recess',[299,-166,-52],[299,-166,52],37,37,16)
  f.turn('steel',[299,-166,-26],[299,-166,26],41,41,16)
  f.cast('rubber',[208,-233,-226,26],[225,-233,-212,48],[257,-233,-211,43])
  f.cast('armor',[204,-222,-217,24],[224,-228,-199,43],[263,-222,-192,42],[277,-211,-181,26])
  const g=f.finish()
  for(const s of sides){
    const toe=forge(far,s)
    toe.cast('rubber',[311,-233,-208,28,31],[364,-233,-206,34,42],[397,-233,-224,16,54])
    toe.cast('steel',[289,-204,-178,21,23],[333,-224,-174,34,37],
      [378,-227,-198,29,49],[407,-231,-218,13,57])
    toe.cast('armor',[315,-194,-165,17,28],[341,-196,-176,26,39],
      [377,-215,-193,23,51],[393,-221,-211,17,54])
    toe.turn('steel',[299,-166,48],[299,-166,62],32,29,far?9:18)
    if(!far){
      toe.turn('trim',[299,-166,61],[299,-166,66],21,18,16)
      toe.turn('steel',[299,-166,65],[299,-166,71],13,12,8)
      toe.turn('steel',[332,-189,57],[332,-189,71],13,12,13)
      toe.turn('trim',[332,-189,68],[332,-189,75],7,7,8)
      for(const x of [316,334,352]){
        const z=30+(x-316)*.32
        toe.turn('steel',[x,-222,z+23],[x+6,-226,z+35],6,6,9)
      }
      toe.panel('steel',49,7,[[221,-225],[227,-210],[249,-206],[247,-218]])
    }
    g.add(toe.finish())
  }
  // Keep the toe combs parallel to the gun while the leg splays
  // outwards. Yaw the contact pad about the ankle, not the hip.
  const shoe=new Group()
  g.rotation.y=cant
  g.position.copy(ankle).sub(new Vector3(.299,-.166,0).applyQuaternion(g.quaternion))
  shoe.add(g)
  shoe.name='shoe'
  return shoe
}

function lower(far:boolean){
  const f=forge(far,1)
  // The lower ram runs outboard of the fork. A socket around the
  // return shaft keeps open daylight between the ram and load link.
  f.turn('steel',[214,112,0],[262,-43,0],43,32,18)
  f.turn('steel',[248,-23,0],[299,-128,0],34,25,18)
  f.cast('armor',[211,32,79,26],[229,-7,101,54],[267,-65,77,62],
    [298,-74,2,48],[311,-64,-27,32])
  f.cast('steel',[250,-70,-22,29],[264,-93,-18,39],[302,-110,-51,36],[321,-98,-68,24])
  f.turn('recess',[214,112,-44],[214,112,44],51,51,18)
  f.cast('team',[251,-56,82,62],[265,-66,78,63])
  f.piston([254,69,0],[322,-79,0],21)
  const g=f.finish()
  for(const s of sides){
    const skin=forge(far,s)
    skin.panel('steel',37,12,[[220,77],[218,44],[245,-52],[268,-57],[295,-28],[264,44]])
    skin.turn('steel',[274,-56,22],[303,-115,27],13,12,10)
    if(!far){
      skin.panel('armor',53,14,[[237,46],[252,65],[273,43],[291,-19],[269,-44],[249,-27]])
      skin.panel('recess',65,5,[[248,39],[255,44],[276,-11],[266,-16]])
      skin.pipe(5,[202,77,43],[200,29,48],[228,-44,51],[263,-91,43],[276,-106,29])
      skin.piston([222,73,42],[262,-64,52],8)
      skin.turn('steel',[259,-69,36],[259,-69,56],13,12,13)
      skin.bolt(259,-69,55,6,true)
      for(const p of [[260,47],[277,-16],[257,-25]])skin.bolt(p[0],p[1],68,3,true)
    }
    g.add(skin.finish())
  }
  g.name='shin'
  return g
}

function upper(far:boolean,forward:boolean){
  const f=forge(far,1)
  f.turn('steel',[0,0,-61],[0,0,61],49,49,16)
  f.cast('steel',[-34,-21,26,34],[5,-42,64,54],[157,32,133,55],[216,76,153,40])
  f.cast('armor',[15,34,56,53],[76,35,111,65],[148,66,139,62],[196,103,151,41])
  f.cast('steel',[174,104,154,42],[210,128,167,56],[248,118,155,38])
  if(forward)f.sheet('armor',16,[146,-47,47,148,148],[185,-55,55,170,170],
    [224,-41,41,177,177],[266,-27,27,139,139])
  if(!far){
    f.sheet('steel',9,[51,-16,16,102,102],[81,-23,23,119,119],[148,-21,21,145,145])
    for(const x of [82,101,120])f.turn('steel',[x,87+x*.396,-18],[x,87+x*.396,18],5,5,8)
  }
  const boom=f.finish()
  for(const s of sides){
    const flange=forge(far,s)
    flange.turn('steel',[214,112,41],[214,112,68],53,48,20)
    flange.turn('armor',[214,112,65],[214,112,75],42,37,19)
    flange.panel('armor',43,16,[[116,89],[164,125],[211,154],[242,121],[235,88],[207,69],[159,51]])
    if(!far){
      flange.turn('recess',[214,112,72],[214,112,78],30,29,21)
      flange.turn('brass',[214,112,77],[214,112,81],24,24,20)
      flange.turn('steel',[214,112,80],[214,112,84],22,19,16)
      flange.turn('recess',[214,112,82],[214,112,86],11,10,9)
      flange.panel('steel',62,8,[[69,87],[86,97],[134,115],[142,102],[105,75],[81,68]])
      flange.turn('steel',[0,0,47],[0,0,76],34,31,19)
      flange.turn('trim',[0,0,74],[0,0,83],23,22,16)
      flange.piston([16,3,73],[166,86,72],13)
      flange.pipe(6,[3,-21,56],[53,0,59],[134,39,59],[193,79,62])
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3
        flange.bolt(214+35*Math.cos(a),112+35*Math.sin(a),74,3,true)
      }
    }
    boom.add(flange.finish())
  }
  return boom
}

export function batterySpider(far:boolean){
  const sub=forge(far,1)
  sub.cast('steel',[-453,-12,32,113],[-316,-64,71,162],[306,-61,64,147],[431,-28,12,96])
  const gear=sub.finish(),cant=.405
  for(const s of sides)for(const d of sides){
    const x=d*329,seat=forge(far,s)
    seat.turn('steel',[x,0,69],[x,0,348],72,63,15)
    seat.turn('steel',[x,-65,331],[x,31,331],67,79,18)
    seat.turn('recess',[x,-54,331],[x,-69,331],52,47,16)
    seat.cast('steel',[x-83,-14,15,33,266],[x-44,-48,47,89,266],
      [x+41,-45,42,82,267],[x+87,-12,14,25,243])
    if(!far){
      seat.piston([x-169*d,-34,161],[x,-31,296],22)
      seat.turn('trim',[x,-66,331],[x,-71,331],28,28,13)
      seat.pipe(8,[x-117*d,-6,182],[x-86*d,9,273],[x-64*d,18,345])
    }
    const limb=upper(far,d===1)
    limb.name='limb'
    limb.position.set(x*.001,-socketDrop,s*.331)
    limb.rotation.y=(d<0?Math.PI:0)-s*d*cant
    limb.userData.knee=knee
    limb.userData.ankle=ankle
    limb.add(lower(far),foot(far,s*d*cant))
    const box=seat.finish()
    box.position.y=-socketDrop
    gear.add(box,limb)
  }
  return gear
}
