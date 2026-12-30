import type {Group} from 'three'
import {hinge, slide} from './actuator.ts'
import {billet,type Carving} from './outriderMill.ts'

// Above the common trunnion each gun has its own ammunition route. Keep
// the moving meshes in the receiver draw. FieldBattery normalises the
// guard's vertices before casting so express its strokes in that space.
export function riotReceiver(base:Carving,id:string,side:number,length:number,breadth:number){
  if(base.far){
    // Distant silhouettes keep the same support, cap and exposed barrel
    // length without an extra vertex attribute on every receiver.
    if(id==='shotgun'){
      base.rod('steel',[-102,175,-154],[-102,175,154],159,159,10)
      base.stock('armor',[[-297,156,232,118],[-202,242,358,137],[-141,284,355,121]])
      base.stock('armor',[[187,109,181,103],[423,104,211,104],[612,74,144,66]])
    }else if(id==='flechette'){
      for(const s of [-1,1])base.sides(s).stock('armor',[[-312,121,247,52,79],
        [-181,149,285,53,78],[284,117,251,49,74],[724,72,109,21,61]])
    }else if(id==='quad20'){
      base.stock('steel',[[-357,148,241,132],[94,167,251,127],[758,82,130,78]])
      base.sides(side).stock('armor',[[-356,159,244,58,94],[-299,182,328,63,104],[-153,158,292,53,117]])
    }else{
      base.stock('armor',[[-371,120,202,101],[-212,163,331,141],[113,96,281,143],[436,52,131,91]])
    }
    return base.finish()
  }
  const parts:Group[]=[]
  function rail(axis:'feed'|'recoil',travel:number,part:Carving,cross=0){
    const group=part.finish()
    for(const piece of group.children)slide(piece,axis,travel*.001/length,0,cross*.001/breadth)
    parts.push(group)
  }
  function louver(sign:number,y:number,z:number,part:Carving){
    const group=part.finish()
    for(const piece of group.children)hinge(piece,'load','yz',y*.001/breadth,z*.001*sign/breadth,.78*sign)
    parts.push(group)
  }
  if(id==='shotgun')scatter(base,rail)
  else if(id==='flechette')dartCassette(base,louver,rail)
  else if(id==='quad20')belt(base,side,rail)
  else grenade(base,rail)
  const shell=base.finish()
  for(const p of parts)shell.add(...p.children)
  return shell
}

type Rail=(axis:'feed'|'recoil',travel:number,part:Carving,cross?:number)=>void
type Louver=(s:number,y:number,z:number,part:Carving)=>void

// Scattergun. Transverse case drum behind a short sliding piston bridge.
// The two inboard thrust rods stay in the guide bores throughout recoil.
function scatter(a:Carving,rail:Rail){
  const {stock,rod}=a
  stock('steel',[[-377,77,154,72],[-281,112,211,121],[113,128,187,123],[372,88,133,74]],.18)
  rod('recess',[-102,175,-142],[-102,175,142],150,150,30)
  for(const s of [-1,1]){
    const {rod,stock,lathe}=a.sides(s)
    rod('steel',[-102,175,83],[-102,175,154],164,161,28)
    rod('armor',[-102,175,153],[-102,175,171],151,129,24)
    stock('steel',[[-304,161,194,28,141],[-186,169,331,29,146],[-93,178,343,29,147],[11,157,290,29,144],[108,123,172,26,133]],.16)
    stock('armor',[[-275,132,204,22,161],[-199,137,309,23,161],[-117,127,286,24,171],[28,107,226,27,164],[94,82,187,17,156]],.17)
    stock('armor',[[-355,84,140,42,108],[-296,91,214,46,112],[-208,144,228,34,94]],.12)
    stock('armor',[[57,102,208,41,99],[124,91,219,39,97],[353,86,143,27,84]],.16)
    lathe('steel',146,62,[[92,44],[269,43],[298,31]],14)
    rod('trim',[273,146,62],[551,146,62],18,18,12)
    rod('recess',[-102,175,169],[-102,175,176],106,102,22)
    rod('steel',[-102,175,173],[-102,175,192],83,71,18)
    rod('trim',[-102,175,188],[-102,175,199],37,33,8)
    for(const ang of [.4,1.4,2.4]){
      const x=-102+Math.cos(ang)*113,y=175+Math.sin(ang)*113
      rod('trim',[x,y,161],[x,y,175],10,9,6)
    }
    lathe('steel',146,62,[[199,43],[222,49],[245,49],[252,42]],14)
    rod('brass',[187,204,82],[269,186,71],8)
    rod('steel',[92,221,88],[201,204,81],10)
    rod('steel',[-263,324,122],[-128,345,122],16)
    rod('trim',[-148,342,122],[-13,344,122],9)
  }
  // A shield rides back over the rear of the receiver for extraction.
  // Leave the path between the front pair of guide rollers visible.
  const gate=billet(false)
  gate.stock('steel',[[-274,214,249,118],[-201,265,344,137],[-143,321,355,131]],.13)
  gate.stock('armor',[[-291,199,257,109],[-216,275,351,136],[-162,309,369,134],[-136,341,354,123]],.12)
  gate.rod('steel',[-154,346,-129],[-154,346,129],18,18,14)
  gate.rod('trim',[-148,353,-73],[-148,353,73],14,14,12)
  gate.stock('recess',[[-253,280,320,69],[-198,326,362,61],[-184,332,355,49]])
  rail('feed',-86,gate)
  // Rounds in the feed window sit crosswise to the loading shuttle.
  for(let i=-1;i<=2;i++){
    const x=-102+Math.sin(.37*i)*147,y=175+Math.cos(.37*i)*147
    rod('steel',[x,y,-98],[x,y,98],24,24,14)
    rod('brass',[x,y,-71],[x,y,-39],26,26,12)
    rod('trim',[x,y,54],[x,y,73],25,25,12)
  }
  const pump=billet(false)
  pump.stock('steel',[[387,83,149,97],[417,81,167,108],[548,75,169,98],[608,72,137,58]],.13)
  pump.stock('armor',[[401,155,188,106],[451,163,216,109],[567,141,194,95],[612,89,152,69]],.11)
  pump.stock('team',[[417,173,204,107],[448,181,220,110]],.1)
  pump.rod('recess',[452,212,0],[553,195,0],16,16,10)
  pump.rod('steel',[459,219,0],[551,204,0],11,11,10)
  for(const s of [-1,1])pump.sides(s).rod('steel',[384,147,62],[438,146,62],33,31,12)
  rail('recoil',-88,pump)
}

// Flechettes feed from a long sealed magazine. Split thermal covers
// open outwards under load, exposing the ram as it cycles under them.
function dartCassette(a:Carving,louver:Louver,rail:Rail){
  const {stock}=a
  stock('armor',[[-362,80,202,112],[-241,125,229,141],[105,122,225,131],[423,117,201,101],[586,88,122,78]],.1)
  stock('recess',[[-307,190,233,108],[-89,209,252,122],[226,191,238,104],[456,124,213,64]],.11)
  const ram=billet(false)
  ram.lathe('steel',236,0,[[-231,28],[-187,36],[267,36],[355,26]],12)
  ram.lathe('trim',236,0,[[172,36],[201,39],[219,39],[228,34]],12)
  rail('feed',-116,ram)
  for(const s of [-1,1]){
    const {stock,rod}=a.sides(s)
    stock('steel',[[304,139,204,33,92],[497,113,193,41,81],[748,80,108,19,51]],.15)
    rod('steel',[-302,224,117],[286,224,117],22,21,14)
    const cap=billet(false)
    const lid=cap.sides(s)
    lid.stock('armor',[[-313,211,236,26,91],[-231,222,283,49,78],[121,219,266,52,77],[389,184,232,36,71]],.12)
    lid.stock('team',[[-237,240,288,48,78],[-186,248,286,49,78]])
    lid.rod('steel',[-132,278,83],[184,260,82],11,11)
    for(let i=0;i<4;i++){
      const x=-88+i*58
      rod('trim',[x,213,115],[x+18,246,119],14,14,8)
    }
    rod('trim',[362,204,84],[626,152,61],14,12)
    stock('steel',[[491,124,174,38,73],[533,114,185,39,73],[579,114,164,38,65]],.12)
    louver(s,224,117,cap)
  }
}

// Grenade launcher. Thick low-velocity rounds arrive as a vertical stack
// from the drum. The retainer shuttles the top round under a fixed lip.
function grenade(a:Carving,rail:Rail){
  const {stock,rod}=a
  stock('armor',[[-392,79,173,116],[-293,107,284,163],[12,137,281,154],[128,82,179,151]],.15)
  stock('recess',[[-311,173,281,126],[-224,239,312,133],[52,201,279,112]],.11)
  stock('armor',[[46,146,274,146],[116,103,282,141],[336,89,167,112],[436,61,126,99]],.14)
  for(const s of [-1,1]){
    const {rod,stock}=a.sides(s)
    stock('steel',[[-297,167,263,39,115],[-227,209,323,47,121],[78,121,255,31,119]],.15)
    rod('steel',[-225,285,122],[84,244,122],25,24,12)
    rod('trim',[127,247,94],[345,133,83],12,9)
  }
  rod('steel',[-321,-84,-84],[-321,-84,84],91,91,16)
  const tray=billet(false)
  tray.lathe('steel',279,0,[[-207,73],[21,68],[73,61],[145,26]],15)
  tray.lathe('brass',279,0,[[-219,71],[-198,78],[-155,78]],15)
  tray.lathe('team',279,0,[[-34,73],[7,71]],15)
  tray.stock('armor',[[-284,215,312,122],[-239,261,358,116],[-211,292,345,89]],.12)
  rail('feed',-92,tray)
}

// AA. Two exposed linked belts entering from the outer ammunition path.
// The central spine below the links carries the four barrel guides.
function belt(a:Carving,side:number,rail:Rail){
  const {stock}=a
  stock('recess',[[-342,123,214,106],[-218,167,235,138],[148,145,235,128],[313,119,207,108]],.1)
  stock('steel',[[155,120,225,137],[294,113,238,127],[486,99,163,112],[757,87,136,63]],.12)
  stock('armor',[[172,159,247,135],[237,171,256,134],[335,147,204,123]],.11)
  a.vent(222,255,0,87,153)
  for(const s of [-1,1]){
    const {rod,stock,lathe}=a.sides(s)
    stock('armor',[[-372,86,207,76,88],[-289,128,269,41,116],[174,112,266,28,114],[312,129,202,28,103]],.15)
    lathe('steel',141,77,[[282,48],[340,51],[663,34],[742,21]],14)
    rod('steel',[586,141,77],[887,126,76],21,14,12)
    lathe('trim',141,77,[[560,41],[578,44],[593,41]],14)
    lathe('steel',141,77,[[674,32],[739,34],[756,27]],14)
    stock('steel',[[781,81,134,32,78],[844,59,147,36,78],[915,73,119,21,71]],.1)
    rod('steel',[-298,267,112],[168,265,116],14,13,10)
    rod('trim',[-323,197,153],[-242,248,136],11,10)
    const chain=billet(false),lane=chain.sides(s)
    for(let i=0;i<3;i++){
      const z=51+i*44
      lane.lathe('steel',241,z,[[-249,20],[-61,20],[-37,14]],10)
      lane.lathe('brass',241,z,[[-231,21],[-159,21]],9)
      lane.lathe('trim',241,z,[[-42,14],[17,13],[63,4]],8)
    }
    rail('feed',0,chain,-28*s)
  }
  // An optical lead tracker sits above the outboard guide where the
  // sight line clears a descending barrel. No third traverse frame.
  const tracker=a.sides(side)
  tracker.stock('steel',[[-368,161,215,76,94],[-299,195,281,64,104],[-172,148,271,53,129]],.09)
  tracker.stock('armor',[[-366,184,256,41,99],[-311,214,327,62,111],[-207,212,338,58,108],[-153,232,292,47,117]],.14)
  tracker.optic(-141,294,108,39,'glass')
  tracker.stock('team',[[-291,271,331,63,109],[-243,265,336,61,108]],.14)
  tracker.rod('steel',[-258,285,156],[-19,219,143],13)
  tracker.rod('trim',[-52,227,146],[161,215,103],8)
  a.rod('steel',[-246,257,-148],[-246,257,148],15,15,10)
  a.rod('steel',[-62,258,-121],[-62,258,121],10,10,10)
}
