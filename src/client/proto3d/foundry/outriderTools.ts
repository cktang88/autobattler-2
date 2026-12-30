import * as T from 'three'
import type {Turret} from '../weapons3d.ts'
import {billet,type Carving,type CastPart} from './outriderMill.ts'

// A sealed twin actuator. On the opening strike a second stage extends
// to cover the gap before the driver has reached its final stand-off.
function gland(far:boolean) {
  const a=billet(far)
  a.stock('recess',[[-354,-49,17,51],[-263,-92,79,94],[-85,-101,103,113],[63,-65,86,107],[192,-31,51,85]],.19)
  a.stock('steel',[[-333,-17,54,67],[-241,11,102,89],[-48,40,128,106],[93,37,113,85],[211,25,64,67]],.17)
  a.stock('armor',[[-255,49,90,84],[-184,78,126,98],[-88,57,130,103],[-56,64,128,91]],.15)
  a.stock('armor',[[-54,54,128,99],[41,53,131,96],[159,41,96,73],[211,54,67,52]],.15)
  a.stock('team',[[-65,52,133,108],[-14,47,136,107]],.15)
  a.stock('steel',[[-145,-63,-19,87],[-38,-132,-39,98],[47,-95,-21,93],[149,-44,-27,68]],.19)
  if(!far){
    a.stock('recess',[[-221,94,117,62],[-134,105,131,67],[-91,116,133,54]],.12)
    for(let j=0;j<5;j++){
      const x=-206+j*22,y=120+j*3
      a.stock('steel',[[x,y-9,y+2,47],[x+11,y-5,y+7,53]],.09)
    }
    a.stock('steel',[[21,91,135,46],[96,77,122,53],[205,52,83,29]],.15)
    a.stock('armor',[[42,119,137,33],[104,102,125,41],[174,85,93,22]],.15)
  }
  for(const s of [-1,1]){
    const {lathe,rod,panel}=a.sides(s)
    lathe('steel',0,51,[[47,41],[169,47],[228,41]],far?7:16)
    rod('steel',[0,0,71],[0,0,137],61,55,far?7:18)
    if(far)continue
    lathe('recess',0,51,[[178,46],[213,46],[226,41]],14)
    lathe('trim',0,51,[[213,45],[222,45]],14)
    lathe('steel',0,51,[[219,44],[236,39],[238,30]],16)
    panel('armor',77,29,[[-272,-32],[-232,-78],[-115,-72],[-64,-53],[-78,40],[-173,63],[-252,46]])
    panel('steel',104,11,[[-229,-39],[-183,-51],[-91,-34],[-119,21],[-201,12]])
    rod('steel',[-167,-13,114],[-167,-13,124],12)
    rod('trim',[-167,-13,124],[-167,-13,128],7,7,6)
    rod('steel',[49,43,102],[121,52,92],12)
    rod('trim',[113,51,93],[184,31,83],7)
    rod('steel',[176,34,84],[191,14,72],11)
  }
  return a.finish()
}

function ram(a:Carving) {
  const {far,stock}=a
  for(const s of [-1,1]){
    const {lathe,rod}=a.sides(s)
    lathe('trim',0,51,[[-318,21],[351,21]],far?7:14)
    lathe('steel',0,51,[[298,34],[381,41]],far?7:14)
    if(far)continue
    lathe('recess',0,51,[[289,27],[309,28]],12)
    lathe('trim',0,51,[[309,34],[317,34]],12)
    rod('steel',[319,7,60],[359,26,96],13)
    rod('trim',[359,26,96],[408,38,101],7)
  }
  stock('steel',[[301,-26,35,76],[341,-68,57,99],[422,-72,67,103],[480,-41,37,72]],.14)
}

const pitchRadius=.084, teeth=12
function chain(a:Carving,t:Turret,index:number,bake:CastPart) {
  const {stock,far,rod}=a
  // Thick reduction case and one guide bar. Its upper edge encloses
  // the returning strand, the lower run cuts toward the drive sprocket.
  stock('steel',[[332,-76,47,58],[386,-99,84,83],[466,-65,82,73],[542,-47,41,51]],.14)
  stock('recess',[[415,-87,83,46],[512,-88,83,43],[744,-88,81,43],[788,-80,72,38]],.15)
  stock('steel',[[443,-66,65,49],[657,-72,77,48],[760,-59,65,43],[785,-33,34,37]],.1)
  stock('steel',[[333,31,94,58],[430,45,126,76],[631,54,109,53],[758,57,91,42]],.16)
  stock('armor',[[304,43,68,54],[371,73,139,81],[491,84,147,77],[552,84,121,65]],.15)
  stock('armor',[[563,84,120,63],[676,76,114,56],[774,71,94,44]],.13)
  for(const s of [-1,1]){
    const {panel,rod}=a.sides(s)
    rod('steel',[403,0,59],[403,0,116],72,67,far?7:20)
    panel('armor',41,21,[[469,-41],[635,-54],[752,-29],[768,22],[561,48],[484,37]])
    if(far)continue
    rod('recess',[403,0,114],[403,0,126],52,48,16)
    rod('trim',[403,0,126],[403,0,131],41,36,14)
    rod('steel',[403,0,131],[403,0,137],23,20,6)
    panel('steel',59,10,[[514,-19],[671,-36],[718,-16],[568,13],[512,7]])
    panel('recess',66,7,[[538,-13],[669,-29],[684,-20],[563,1]])
    for(const x of [496,733]){
      rod('steel',[x,0,58],[x,0,71],11)
      rod('trim',[x,0,71],[x,0,75],6,6,6)
    }
    rod('steel',[452,52,73],[641,73,52],9)
    rod('trim',[628,72,53],[746,64,41],5)
    rod('steel',[391,118,48],[392,143,48],10)
    rod('trim',[392,143,48],[392,146,48],6,6,6)
    rod('steel',[568,88,42],[696,79,42],11)
  }
  // Fixed axle and free sprocket. The handle lives in a group whose X
  // axis points out of the page, so the usual drive turns in the XY plane.
  rod('steel',[783,0,-68],[783,0,68],25,25,far?8:16)
  const axle=new T.Group(),spin=new T.Group(),gear=billet(far)
  axle.position.x=.783
  axle.rotation.y=Math.PI/2
  t.recoil.add(axle)
  axle.add(spin)
  t.spin=spin
  t.idleSpin=t.spinV=3.2
  gear.lathe('steel',0,0,[[-46,66],[-32,80],[32,80],[46,66]],far?10:24)
  if(!far){
    for(const s of [-1,1]){
      gear.rod('recess',[s*42,0,0],[s*49,0,0],58,54,20)
      gear.rod('steel',[s*48,0,0],[s*54,0,0],36,30,14)
      gear.rod('trim',[s*54,0,0],[s*62,0,0],24,20,8)
    }
  }
  // Keep a corresponding action mesh at distance, otherwise the batch
  // falls back to all nine moving links even on a subpixel cutting edge.
  const track=billet(far),pitch=pitchRadius*2*Math.PI/teeth
  t.chain={radius:pitchRadius,teeth}
  t.action=new T.Group()
  t.recoil.add(t.action)
  if(far)track.stock('steel',[[413,-102,-81,27],[789,-102,-78,28]],0)
  else for(let j=0;j<9;j++){
    const x=425+j*pitch*1000
    track.stock('steel',[[x,-98,-75,28],[x+23,-98,-74,31],[x+35,-89,-76,30]],.07)
    track.stock('trim',[[x-4,-108,-91,27],[x+8,-107,-87,27],[x+23,-96,-87,26]],0)
  }
  bake(index+'action',track.finish(),t.action)
  const wheel=gear.finish()
  for(let i=0;i<(far?6:teeth);i++){
    const tooth=billet(far)
    tooth.stock('steel',[[-18,74,87,34],[-1,69,100,32],[13,75,97,29]],.11)
    if(!far)tooth.stock('trim',[[-9,88,99,24],[16,91,107,28],[19,95,108,26]],0)
    const g=tooth.finish()
    g.rotation.set(-i*2*Math.PI/(far?6:teeth),-Math.PI/2,0)
    wheel.add(g)
  }
  bake(index+'rotary',wheel,spin)
  return new T.Vector3(.889,0,0)
}

function shear(a:Carving) {
  const {stock,far,rod}=a
  // Split induction head. A wide hooked conductor and a shorter upper
  // shoe hold the cutting arc at a recessed, replaceable ceramic edge.
  stock('recess',[[316,-24,39,76],[378,-101,99,106],[452,-79,89,92],[546,-42,63,59]],.19)
  stock('armor',[[289,26,62,49],[361,53,132,87],[417,29,119,106],[530,33,78,73],[588,27,51,41]],.14)
  stock('blued',[[405,-69,42,68],[534,-77,51,63],[707,-91,29,38],[840,-54,-6,16],[893,-21,-14,5]],.11)
  stock('carbide',[[457,-82,-62,46],[560,-101,-57,42],[711,-112,-74,32],[825,-83,-46,22],[894,-26,-13,6]],.09)
  stock('titanium',[[482,8,68,55],[547,43,103,67],[713,57,85,34],[809,34,41,14]],.13)
  stock('carbide',[[532,26,65,29],[629,45,64,22],[734,45,58,19],[803,29,38,11]],.13)
  // The line of plasma runs under a split wear shoe. Keep the spine,
  // return anode and hard point solid even at maximum current.
  const filament=billet(far)
  filament.stock('glass',[[503,-96,-85,18],[586,-113,-96,17],[697,-127,-105,14],
    [786,-107,-90,11],[828,-87,-74,7],[884,-32,-26,3]],.22)
  if(!far)filament.stock('glass',[[572,32,43,18],[706,41,56,16],[785,29,43,10]],.11)
  if(!far)for(const s of [-1,1]){
    const windows=filament.sides(s)
    windows.rod('glass',[560,-57,55],[624,-38,55],4.4)
    windows.rod('glass',[629,-37,54],[672,-25,47],4.4,3)
    windows.rod('glass',[683,-29,42],[766,-32,27],3,2)
    const {rod}=a.sides(s)
    rod('carbide',[549,-52,54],[624,-30,55],5)
    rod('carbide',[629,-30,53],[667,-19,48],5,3)
    rod('titanium',[552,-64,51],[624,-45,53],4)
    rod('blued',[620,-46,58],[616,-25,57],5,5,7)
  }
  const active=filament.finish()
  for(const o of active.children)o.userData.excited=0xff6523
  a.attach(active)
  stock('machined',[[821,-84,-68,12],[859,-64,-39,13],[895,-24,-15,4]],.11)
  for(const s of [-1,1]){
    const {stock,panel,rod}=a.sides(s)
    stock('armor',[[335,-63,34,28,79],[417,-76,64,37,78],[482,-25,64,27,69],[534,-7,34,13,62]],.14)
    panel('titanium',51,17,[[479,-46],[543,-58],[601,-37],[646,-23],[658,-6],[489,27]])
    stock('ceramic',[[547,-81,-70,8,41],[622,-98,-73,11,38],[715,-106,-81,8,29],[797,-79,-66,6,21]],.21)
    if(far)continue
    // Scarfed joints allow each insert to be unbolted separately.
    stock('carbide',[[544,-97,-83,12,37],[615,-110,-93,9,33],[647,-111,-95,6,31]],.14)
    stock('carbide',[[653,-112,-93,8,31],[704,-118,-98,9,25],[766,-103,-88,6,21]],.15)
    stock('carbide',[[771,-102,-85,6,20],[819,-86,-67,6,17],[858,-61,-50,4,13]],.16)
    for(const [x,y,z] of [[589,-83,49],[690,-92,41],[767,-79,31]]){
      rod('blued',[x,y,z-7],[x,y,z+2],7,6,12)
      rod('machined',[x,y,z+2],[x,y,z+4],4,4,6)
    }
    rod('copper',[471,-52,54],[559,-68,48],6)
    rod('copper',[559,-68,48],[693,-77,36],6,4)
    rod('copper',[693,-77,36],[810,-56,22],4,3)
    panel('blued',32,9,[[585,51],[728,46],[761,50],[645,66],[585,68]])
    rod('copper',[555,37,51],[692,53,42],5,4)
    rod('machined',[680,52,43],[700,54,41],7,6)
    rod('copper',[700,54,41],[777,40,19],4,3)
    rod('steel',[404,-16,99],[404,-16,119],40,37,16)
    rod('trim',[404,-16,119],[404,-16,122],30,27,14)
    rod('recess',[404,-16,122],[404,-16,126],19,17,8)
    rod('brass',[464,33,75],[613,-26,66],9)
    rod('steel',[603,-23,66],[648,-39,56],12)
    for(let i=0;i<4;i++){
      const x=489+i*23,y=-4-i*9
      rod('steel',[x,y-16,63],[x+17,y+19,76],10)
    }
    stock('armor',[[538,69,102,28,46],[608,67,109,28,41],[719,64,82,11,27]],.15)
    rod('steel',[573,70,37],[574,110,37],10)
    rod('trim',[574,110,37],[574,116,37],6,6,6)
  }
  rod('steel',[338,71,0],[486,66,0],12)
  return new T.Vector3(.895,-.021,0)
}

export function mountCutter(id:string,t:Turret,index:number,far:boolean,bake:CastPart){
  bake(index+'receiver',gland(far),t.pitch)
  // Toe both guides in toward the target's tapered nose. At full throw
  // the motors still straddle the midline and the rods remain captured.
  t.pitch.rotation.y=Math.sign(t.pitch.position.z)*.054
  t.cutterDip=t.pitch.rotation.z=id==='chainsaw'?-.322:-.291
  t.thrust=id==='chainsaw'?.233:.24
  const sleeve=billet(far)
  for(const s of [-1,1]){
    const {lathe}=sleeve.sides(s)
    lathe('steel',0,51,[[-323,29],[253,29],[276,33]],far?7:16)
    if(far)continue
    lathe('trim',0,51,[[251,34],[261,34]],16)
    lathe('recess',0,51,[[269,32],[281,29],[283,23]],16)
  }
  t.second=new T.Group()
  t.pitch.add(t.second)
  bake(index+'second',sleeve.finish(),t.second)
  const head=billet(far)
  ram(head)
  if(id==='plasmablade')t.poweredContact=true
  const contact=id==='chainsaw'?chain(head,t,index,bake):shear(head)
  bake(index+'slide',head.finish(),t.recoil)
  const tip=new T.Object3D()
  tip.position.copy(contact)
  t.recoil.add(tip)
  t.muzzles.push(tip)
}
